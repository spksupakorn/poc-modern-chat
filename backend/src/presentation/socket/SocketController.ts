import { injectable, inject } from 'inversify';
import { Socket } from 'socket.io';
import { TYPES } from '@shared/types';
import { SocketService } from '@infrastructure/socket/SocketService';
import { PresenceService } from '@application/services/PresenceService';
import { MessageService } from '@application/services/MessageService';
import { RoomService } from '@application/services/RoomService';
import { NotificationService } from '@application/services/NotificationService';
import { UserService } from '@application/services/UserService';
import { Logger } from '@infrastructure/logging/Logger';
import { MessageContentType } from '@domain/entities';

export interface AuthenticatedSocket extends Socket {
  userId?: string;
  user?: {
    id: string;
    username: string;
    email: string;
  };
}

@injectable()
export class SocketController {
  constructor(
    @inject(TYPES.SocketService) private socketService: SocketService,
    @inject(TYPES.PresenceService) private presenceService: PresenceService,
    @inject(TYPES.MessageService) private messageService: MessageService,
    @inject(TYPES.RoomService) private roomService: RoomService,
    @inject(TYPES.NotificationService) private notificationService: NotificationService,
    @inject(TYPES.UserService) private userService: UserService,
    @inject(TYPES.Logger) private logger: Logger
  ) {}

  handleConnection(socket: AuthenticatedSocket): void {
    const userId = socket.userId;
    if (!userId) {
      this.logger.warn('Socket connected without userId', { socketId: socket.id });
      socket.disconnect();
      return;
    }

    this.logger.info('User connected', { userId, socketId: socket.id });

    // Join user's personal room (for multi-device support)
    this.socketService.joinUserRoom(socket, userId);

    // Set user online and add socket ID
    this.presenceService.setUserOnline(userId, socket.id).catch(error => {
      this.logger.error('Failed to set user online', error);
    });

    // // Load user's rooms and join them
    // this.loadUserRooms(socket, userId);

    // Set up event handlers
    this.setupEventHandlers(socket);

    // Broadcast online status update
    this.broadcastOnlineCount();
  }

  private setupEventHandlers(socket: AuthenticatedSocket): void {
    const userId = socket.userId!;

    // Send message
    socket.on('message:send', async (data, callback) => {
      try {
        const message = await this.messageService.sendMessage({
          roomId: data.roomId,
          senderId: userId,
          content: data.content,
          contentType: data.contentType || MessageContentType.TEXT,
          replyToMessageId: data.replyToMessageId,
        });

        // Calculate initial read count (should be 0 for new messages)
        const readCount = await this.messageService.calculateReadCount(
          data.roomId,
          message.id,
          message.createdAt
        );

        // Acknowledge to sender with read count
        if (callback) {
          callback({ success: true, message: { ...message, readCount } });
        }

        // Log who's in the room before emitting
        const socketsInRoom = await this.socketService.getSocketsInRoom(data.roomId);
        this.logger.info('Emitting message:new to room', { 
          roomId: data.roomId, 
          messageId: message.id,
          readCount,
          socketsInRoom: Array.from(socketsInRoom)
        });

        // Emit to room with read count (includes all users in the room, including sender's all tabs)
        this.socketService.emitToRoom(data.roomId, 'message:new', { ...message, readCount });

        // Get room members to emit inbox update
        const members = await this.roomService.getRoomMembers(data.roomId);
        const senderInfo = await this.userService.getUserById(userId);
        
        // Emit inbox update to all room members
        for (const member of members) {
          this.socketService.emitToUser(member.userId, 'inbox:update', {
            roomId: data.roomId,
            latestMessage: {
              content: message.content,
              senderId: message.senderId,
              senderName: senderInfo?.username || 'Unknown',
              createdAt: message.createdAt,
            },
          });
        }

        // Check if recipients are online, send push notification if offline
        this.checkAndNotifyOfflineUsers(data.roomId, userId, message);

        this.logger.info('Message sent', { messageId: message.id, roomId: data.roomId });
      } catch (error) {
        this.logger.error('Failed to send message', error);
        if (callback) {
          callback({ success: false, error: (error as Error).message });
        }
      }
    });

    // Edit message
    socket.on('message:edit', async (data, callback) => {
      try {
        const message = await this.messageService.editMessage(
          data.messageId,
          userId,
          data.content,
          data.contentType || MessageContentType.TEXT
        );

        // Acknowledge to sender
        if (callback) {
          callback({ success: true, message });
        }

        // Broadcast edit to room (includes sender's all tabs)
        const originalMessage = await this.messageService.getMessages(message.roomId, userId, 1);
        if (originalMessage.length > 0) {
          this.socketService.emitToRoom(message.roomId, 'message:edited', message);
        }

        this.logger.info('Message edited', { messageId: message.id });
      } catch (error) {
        this.logger.error('Failed to edit message', error);
        if (callback) {
          callback({ success: false, error: (error as Error).message });
        }
      }
    });

    // Mark message as read - NEW APPROACH: update last read message
    socket.on('message:read', async (data) => {
      try {
        this.logger.info('message:read event received', { roomId: data.roomId, userId, messageId: data.messageId });
        
        // Get the message first to know its timestamp
        const message = await this.messageService.getMessageById(data.messageId);
        if (!message) {
          this.logger.warn('Message not found for read event', { messageId: data.messageId });
          return;
        }

        // Update user's last read message in the room with the message timestamp
        await this.messageService.updateLastReadMessage(data.roomId, userId, data.messageId, message.createdAt);

        // Get all messages in the room to recalculate read counts for older messages
        const allMessages = await this.messageService.getMessages(data.roomId, userId, 100);
        
        this.logger.info('Recalculating read counts for messages', { roomId: data.roomId, messageCount: allMessages.length });
        
        // Broadcast updated read counts for all messages that are <= the message just read
        for (const msg of allMessages) {
          if (msg.createdAt <= message.createdAt) {
            const readCount = await this.messageService.calculateReadCount(data.roomId, msg.id, msg.createdAt);
            
            this.logger.info('Broadcasting read count', { messageId: msg.id, readCount });
            
            this.socketService.emitToRoom(data.roomId, 'message:read', {
              messageId: msg.id,
              userId,
              readCount,
            });
          }
        }

        this.logger.info('Last read message updated', { roomId: data.roomId, userId, messageId: data.messageId });
      } catch (error) {
        this.logger.error('Failed to update last read message', error);
      }
    });

    // Join room
    socket.on('room:join', async (data, callback) => {
      try {
        const isMember = await this.roomService.isUserMemberOfRoom(data.roomId, userId);
        
        if (!isMember) {
          if (callback) {
            callback({ success: false, error: 'Not a member of this room' });
          }
          return;
        }

        // Get all members of the room
        const members = await this.roomService.getRoomMembers(data.roomId);

        // Join all members' sockets to the room
        for (const member of members) {
          await this.socketService.joinUserToRoom(member.userId, data.roomId);
        }

        if (callback) {
          callback({ success: true });
        }

        this.logger.info('All room members joined', { roomId: data.roomId, memberCount: members.length });
      } catch (error) {
        this.logger.error('Failed to join room', error);
        if (callback) {
          callback({ success: false, error: (error as Error).message });
        }
      }
    });

    // Leave room
    socket.on('room:leave', (data) => {
      this.logger.info('User leaving room - BEFORE', { userId, roomId: data.roomId, socketId: socket.id });
      this.socketService.leaveChatRoom(socket, data.roomId);
      this.logger.info('User left room - AFTER', { userId, roomId: data.roomId, socketId: socket.id });
    });

    // Typing indicator
    socket.on('typing:start', (data) => {
      // Broadcast to room but exclude all sockets of the typing user
      socket.to(`room:${data.roomId}`).except(`user:${userId}`).emit('typing:start', {
        roomId: data.roomId,
        userId,
      });
    });

    socket.on('typing:stop', (data) => {
      // Broadcast to room but exclude all sockets of the typing user
      socket.to(`room:${data.roomId}`).except(`user:${userId}`).emit('typing:stop', {
        roomId: data.roomId,
        userId,
      });
    });

    // Disconnection
    socket.on('disconnect', async () => {
      this.logger.info('User disconnected', { userId, socketId: socket.id });

      // Set user offline (will only set offline if no other sockets)
      await this.presenceService.setUserOffline(userId, socket.id);

      // Broadcast online count update
      this.broadcastOnlineCount();
    });
  }

  private async loadUserRooms(socket: AuthenticatedSocket, userId: string): Promise<void> {
    try {
      const rooms = await this.roomService.getUserRooms(userId);
      
      for (const room of rooms) {
        this.socketService.joinChatRoom(socket, room.id);
      }

      this.logger.info('User rooms loaded', { userId, roomCount: rooms.length });
    } catch (error) {
      this.logger.error('Failed to load user rooms', error);
    }
  }

  private async checkAndNotifyOfflineUsers(roomId: string, senderId: string, message: any): Promise<void> {
    try {
      const members = await this.roomService.getRoomMembers(roomId);
      
      for (const member of members) {
        if (member.userId === senderId) continue;

        const isOnline = await this.socketService.isUserOnline(member.userId);
        if (!isOnline) {
          // User is offline, send push notification
          await this.notificationService.sendOfflineMessage(member.userId, message);
        }
      }
    } catch (error) {
      this.logger.error('Failed to check offline users', error);
    }
  }

  private async broadcastOnlineCount(): Promise<void> {
    try {
      const count = await this.presenceService.getOnlineCount();
      this.socketService.broadcast('online:count', { count });
    } catch (error) {
      this.logger.error('Failed to broadcast online count', error);
    }
  }
}
