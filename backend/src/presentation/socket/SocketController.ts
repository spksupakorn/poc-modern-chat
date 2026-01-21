import { injectable, inject } from 'inversify';
import { Socket } from 'socket.io';
import { TYPES } from '@shared/types';
import { SocketService } from '@infrastructure/socket/SocketService';
import { PresenceService } from '@application/services/PresenceService';
import { MessageService } from '@application/services/MessageService';
import { RoomService } from '@application/services/RoomService';
import { NotificationService } from '@application/services/NotificationService';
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

    // Load user's rooms and join them
    this.loadUserRooms(socket, userId);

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

        // Acknowledge to sender
        if (callback) {
          callback({ success: true, message });
        }

        // Emit to room
        this.socketService.emitToRoom(data.roomId, 'message:new', message);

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

        // Broadcast edit to room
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

    // Mark message as read
    socket.on('message:read', async (data) => {
      try {
        await this.messageService.markMessageAsRead(data.messageId, userId);

        const readCount = await this.messageService.getMessageReadCount(data.messageId);

        // Broadcast read status to room
        const message = await this.messageService.getMessages(data.roomId, userId, 1);
        if (message.length > 0) {
          this.socketService.emitToRoom(data.roomId, 'message:read', {
            messageId: data.messageId,
            userId,
            readCount,
          });
        }
      } catch (error) {
        this.logger.error('Failed to mark message as read', error);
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

        this.socketService.joinChatRoom(socket, data.roomId);

        if (callback) {
          callback({ success: true });
        }

        this.logger.info('User joined room', { userId, roomId: data.roomId });
      } catch (error) {
        this.logger.error('Failed to join room', error);
        if (callback) {
          callback({ success: false, error: (error as Error).message });
        }
      }
    });

    // Leave room
    socket.on('room:leave', (data) => {
      this.socketService.leaveChatRoom(socket, data.roomId);
      this.logger.info('User left room', { userId, roomId: data.roomId });
    });

    // Typing indicator
    socket.on('typing:start', (data) => {
      socket.to(`room:${data.roomId}`).emit('typing:start', {
        roomId: data.roomId,
        userId,
      });
    });

    socket.on('typing:stop', (data) => {
      socket.to(`room:${data.roomId}`).emit('typing:stop', {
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
