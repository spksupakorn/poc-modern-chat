import { User, Room, RoomMember, Message, MessageEditHistory, MessageRead } from '@domain/entities';

export interface IUserRepository {
  create(user: Omit<User, 'id' | 'createdAt' | 'updatedAt'>): Promise<User>;
  findById(id: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  findByUsername(username: string): Promise<User | null>;
  findAll(): Promise<User[]>;
  update(id: string, data: Partial<User>): Promise<User>;
}

export interface IRoomRepository {
  create(room: Omit<Room, 'id' | 'createdAt' | 'updatedAt'>): Promise<Room>;
  findById(id: string): Promise<Room | null>;
  findByUserId(userId: string): Promise<Room[]>;
  update(id: string, data: Partial<Room>): Promise<Room>;
  addMember(member: RoomMember): Promise<void>;
  removeMember(roomId: string, userId: string): Promise<void>;
  getMembers(roomId: string): Promise<RoomMember[]>;
  isMember(roomId: string, userId: string): Promise<boolean>;
}

export interface IMessageRepository {
  create(message: Omit<Message, 'createdAt'>): Promise<Message>;
  findById(messageId: string): Promise<Message | null>;
  findByRoomId(roomId: string, limit: number, offset?: string): Promise<Message[]>;
  update(messageId: string, content: string, contentType: string): Promise<Message>;
  addEditHistory(history: MessageEditHistory): Promise<void>;
  getEditHistory(messageId: string): Promise<MessageEditHistory[]>;
  markAsRead(messageId: string, userId: string): Promise<void>;
  getReadCount(messageId: string): Promise<number>;
  getReadStatus(messageId: string): Promise<MessageRead[]>;
  // New methods for last read tracking
  updateLastReadMessage(roomId: string, userId: string, messageId: string, messageTimestamp: Date): Promise<void>;
  getLastReadMessages(roomId: string): Promise<Array<{ userId: string; lastReadMessageId: string; lastReadAt: Date }>>;
  calculateReadCount(roomId: string, messageId: string, messageCreatedAt: Date): Promise<number>;
}

export interface IPresenceRepository {
  setOnline(userId: string, socketId: string): Promise<void>;
  setOffline(userId: string, socketId: string): Promise<void>;
  getPresence(userId: string): Promise<{ status: string; socketIds: string[]; lastSeen: Date } | null>;
  getOnlineUsers(): Promise<string[]>;
  getOnlineCount(): Promise<number>;
  addSocketId(userId: string, socketId: string): Promise<void>;
  removeSocketId(userId: string, socketId: string): Promise<void>;
}
