import { injectable, inject } from 'inversify';
import { v4 as uuidv4 } from 'uuid';
import { TYPES } from '@shared/types';
import { IMessageRepository, IRoomRepository } from '@domain/repositories';
import { Message, MessageContentType, MessageEditHistory } from '@domain/entities';

@injectable()
export class MessageService {
  constructor(
    @inject(TYPES.MessageRepository) private messageRepository: IMessageRepository,
    @inject(TYPES.RoomRepository) private roomRepository: IRoomRepository
  ) {}

  async sendMessage(data: {
    roomId: string;
    senderId: string;
    content: string;
    contentType: MessageContentType;
    replyToMessageId?: string;
  }): Promise<Message> {
    // Verify user is member of room
    const isMember = await this.roomRepository.isMember(data.roomId, data.senderId);
    if (!isMember) {
      throw new Error('User is not a member of this room');
    }

    const message: Omit<Message, 'createdAt'> = {
      id: uuidv4(),
      roomId: data.roomId,
      senderId: data.senderId,
      content: data.content,
      contentType: data.contentType,
      isEdited: false,
      replyToMessageId: data.replyToMessageId,
    };

    return this.messageRepository.create(message);
  }

  async editMessage(messageId: string, userId: string, content: string, contentType: MessageContentType): Promise<Message> {
    // Get original message
    const originalMessage = await this.messageRepository.findById(messageId);
    if (!originalMessage) {
      throw new Error('Message not found');
    }

    // Verify user is the sender
    if (originalMessage.senderId !== userId) {
      throw new Error('You can only edit your own messages');
    }

    // Get current edit history to determine version number
    const editHistory = await this.messageRepository.getEditHistory(messageId);
    const version = editHistory.length + 1;

    // Save current content to edit history
    const historyEntry: MessageEditHistory = {
      messageId,
      content: originalMessage.content,
      contentType: originalMessage.contentType,
      editedAt: new Date(),
      version,
    };

    await this.messageRepository.addEditHistory(historyEntry);

    // Update message
    return this.messageRepository.update(messageId, content, contentType);
  }

  async getMessages(roomId: string, userId: string, limit: number = 50, offset?: string): Promise<Message[]> {
    // Verify user is member of room
    const isMember = await this.roomRepository.isMember(roomId, userId);
    if (!isMember) {
      throw new Error('User is not a member of this room');
    }

    const messages = await this.messageRepository.findByRoomId(roomId, limit, offset);
    
    // Calculate read count for each message based on last read positions
    const messagesWithReadCount = await Promise.all(
      messages.map(async (message) => {
        const readCount = await this.messageRepository.calculateReadCount(
          roomId,
          message.id,
          message.createdAt
        );
        return {
          ...message,
          readCount,
        };
      })
    );

    return messagesWithReadCount;
  }

  async getMessageEditHistory(messageId: string): Promise<MessageEditHistory[]> {
    return this.messageRepository.getEditHistory(messageId);
  }

  async markMessageAsRead(messageId: string, userId: string): Promise<void> {
    await this.messageRepository.markAsRead(messageId, userId);
  }

  async getMessageReadCount(messageId: string): Promise<number> {
    return this.messageRepository.getReadCount(messageId);
  }

  // New methods for last read tracking
  async updateLastReadMessage(roomId: string, userId: string, messageId: string, messageTimestamp: Date): Promise<void> {
    await this.messageRepository.updateLastReadMessage(roomId, userId, messageId, messageTimestamp);
  }

  async getLastReadMessages(roomId: string): Promise<Array<{ userId: string; lastReadMessageId: string; lastReadAt: Date }>> {
    return this.messageRepository.getLastReadMessages(roomId);
  }

  async calculateReadCount(roomId: string, messageId: string, messageCreatedAt: Date): Promise<number> {
    return this.messageRepository.calculateReadCount(roomId, messageId, messageCreatedAt);
  }

  async getMessageById(messageId: string): Promise<Message | null> {
    return this.messageRepository.findById(messageId);
  }
}
