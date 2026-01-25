// Domain Entities
export interface User {
  id: string;
  username: string;
  email: string;
  passwordHash: string;
  displayName: string;
  avatarUrl?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Room {
  id: string;
  name: string;
  type: 'individual' | 'group';
  creatorId: string;
  avatarUrl?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface RoomMember {
  roomId: string;
  userId: string;
  role: 'owner' | 'admin' | 'member';
  joinedAt: Date;
}

export enum MessageContentType {
  TEXT = 'text',
  HYPERTEXT = 'hypertext',
  MARKDOWN = 'markdown',
  HTML = 'html',
}

export interface Message {
  id: string;
  roomId: string;
  senderId: string;
  content: string;
  contentType: MessageContentType;
  isEdited: boolean;
  editedAt?: Date;
  createdAt: Date;
  replyToMessageId?: string;
  readCount?: number;
}

export interface MessageEditHistory {
  messageId: string;
  content: string;
  contentType: MessageContentType;
  editedAt: Date;
  version: number;
}

export interface MessageRead {
  messageId: string;
  userId: string;
  readAt: Date;
}

export interface Presence {
  userId: string;
  status: 'online' | 'offline' | 'away';
  socketIds: string[];
  lastSeen: Date;
}

export interface Notification {
  id: string;
  userId: string;
  type: 'message' | 'mention' | 'room_invite';
  title: string;
  body: string;
  data: Record<string, any>;
  read: boolean;
  createdAt: Date;
}
