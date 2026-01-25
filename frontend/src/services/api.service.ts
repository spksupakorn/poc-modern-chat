import axios from 'axios';
import { authService } from './auth.service';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

export interface Room {
  id: string;
  name: string;
  type: 'individual' | 'group';
  creatorId: string;
  avatarUrl?: string;
  createdAt: string;
  updatedAt: string;
  latestMessage?: string;
  latestMessageSender?: string;
  latestMessageTime?: string;
}

export interface User {
  id: string;
  username: string;
  email: string;
  displayName?: string;
  avatarUrl?: string;
  createdAt: string;
}

export interface RoomMember {
  roomId: string;
  userId: string;
  role: 'owner' | 'admin' | 'member';
  joinedAt: string;
  user?: User;
}

export interface Message {
  id: string;
  roomId: string;
  senderId: string;
  content: string;
  contentType: 'text' | 'hypertext' | 'markdown' | 'html';
  isEdited: boolean;
  editedAt?: string;
  createdAt: string;
  replyToMessageId?: string;
  readCount?: number;
}

export interface CreateRoomRequest {
  name: string;
  type: 'individual' | 'group';
  memberIds?: string[];
}

class ApiService {
  private getHeaders() {
    const token = authService.getToken();
    return {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
    };
  }

  // Rooms
  async getRooms(): Promise<Room[]> {
    const response = await axios.get(`${API_URL}/api/rooms`, {
      headers: this.getHeaders(),
    });
    return response.data.data;
  }

  async createRoom(data: CreateRoomRequest): Promise<Room> {
    const response = await axios.post(`${API_URL}/api/rooms`, data, {
      headers: this.getHeaders(),
    });
    return response.data.data;
  }

  async getRoomById(roomId: string): Promise<Room> {
    const response = await axios.get(`${API_URL}/api/rooms/${roomId}`, {
      headers: this.getHeaders(),
    });
    return response.data.data;
  }

  // Messages
  async getMessages(roomId: string, limit: number = 50, offset?: string): Promise<Message[]> {
    const params = new URLSearchParams({ limit: limit.toString() });
    if (offset) params.append('offset', offset);

    const response = await axios.get(`${API_URL}/api/rooms/${roomId}/messages?${params}`, {
      headers: this.getHeaders(),
    });
    return response.data.data;
  }

  async getMessageEditHistory(messageId: string): Promise<any[]> {
    const response = await axios.get(`${API_URL}/api/messages/${messageId}/history`, {
      headers: this.getHeaders(),
    });
    return response.data.data;
  }

  async getMessageReadCount(messageId: string): Promise<number> {
    const response = await axios.get(`${API_URL}/api/messages/${messageId}/reads`, {
      headers: this.getHeaders(),
    });
    return response.data.data.count;
  }

  // Users
  async getAllUsers(): Promise<User[]> {
    const response = await axios.get(`${API_URL}/api/users`, {
      headers: this.getHeaders(),
    });
    return response.data.data;
  }

  async getOnlineUsers(): Promise<{ count: number; userIds: string[] }> {
    const response = await axios.get(`${API_URL}/api/users/online`, {
      headers: this.getHeaders(),
    });
    return response.data.data;
  }

  // Room Members
  async getRoomMembers(roomId: string): Promise<RoomMember[]> {
    const response = await axios.get(`${API_URL}/api/rooms/${roomId}/members`, {
      headers: this.getHeaders(),
    });
    return response.data.data;
  }

  async addRoomMember(roomId: string, userId: string): Promise<void> {
    await axios.post(`${API_URL}/api/rooms/${roomId}/members`, 
      { userId },
      { headers: this.getHeaders() }
    );
  }
}

export const apiService = new ApiService();
