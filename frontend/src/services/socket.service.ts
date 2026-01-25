import { io, Socket } from 'socket.io-client';
import { authService } from './auth.service';
import { Message } from './api.service';

const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:3001';

export interface SendMessageData {
  roomId: string;
  content: string;
  contentType?: 'text' | 'hypertext' | 'markdown' | 'html';
  replyToMessageId?: string;
}

export interface EditMessageData {
  messageId: string;
  roomId: string;
  content: string;
  contentType?: 'text' | 'hypertext' | 'markdown' | 'html';
}

export interface MessageReadData {
  messageId: string;
  roomId: string;
}

export interface RoomJoinData {
  roomId: string;
}

export interface TypingData {
  roomId: string;
}

class SocketService {
  private socket: Socket | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;

  connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      // If already connected, resolve immediately
      if (this.socket && this.socket.connected) {
        console.log('Socket already connected');
        resolve();
        return;
      }

      const token = authService.getToken();

      if (!token) {
        console.error('No authentication token found');
        reject(new Error('No authentication token'));
        return;
      }

      // If socket exists but disconnected, clean it up and create new one
      if (this.socket && !this.socket.connected) {
        console.log('Cleaning up old disconnected socket...');
        this.socket.removeAllListeners();
        this.socket.disconnect();
        this.socket = null;
      }

      console.log('Connecting to socket server:', SOCKET_URL);
      console.log('Using token:', token ? `${token.substring(0, 20)}...` : 'NO TOKEN');

      this.socket = io(SOCKET_URL, {
        auth: { token },
        transports: ['websocket'],  // WebSocket only - allows round-robin load balancing
        // transports: ['websocket', 'polling'], // Fallback to polling if websocket fails
        reconnection: true,
        reconnectionDelay: 1000,
        reconnectionDelayMax: 5000,
        reconnectionAttempts: this.maxReconnectAttempts,
        timeout: 20000,
        autoConnect: true,
      });

      let isResolved = false;

      this.socket.on('connect', () => {
        console.log('✅ Socket connected successfully');
        console.log('Socket ID:', this.socket?.id);
        this.reconnectAttempts = 0;
        if (!isResolved) {
          isResolved = true;
          resolve();
        }
      });

      this.socket.on('connect_error', (error) => {
        console.error('❌ Socket connection error:', error.message);
        console.error('Error details:', error);
        this.reconnectAttempts++;
        
        if (this.reconnectAttempts >= this.maxReconnectAttempts) {
          console.error('Max reconnection attempts reached');
          if (!isResolved) {
            isResolved = true;
            reject(new Error('Failed to connect to server. Please try again later.'));
          }
        }
      });

      this.socket.on('error', (error) => {
        console.error('Socket error:', error);
      });

      this.socket.on('disconnect', (reason) => {
        console.log('Socket disconnected:', reason);
      });

      // Longer timeout to allow connection to establish
      setTimeout(() => {
        if (!isResolved) {
          if (this.socket?.connected) {
            isResolved = true;
            console.log('Socket connected (via timeout check)');
            resolve();
          } else {
            isResolved = true;
            console.error('Socket connection timeout');
            reject(new Error('Connection timeout. Please check if the backend server is running.'));
          }
        }
      }, 5000);
    });
  }

  disconnect(): void {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
  }

  isConnected(): boolean {
    return this.socket?.connected || false;
  }

  // Send message with acknowledgement and retry
  sendMessage(data: SendMessageData): Promise<Message> {
    return new Promise((resolve, reject) => {
      console.log('Attempting to send message:', { 
        connected: this.socket?.connected,
        hasSocket: !!this.socket,
        data 
      });

      if (!this.socket || !this.socket.connected) {
        const error = new Error('Socket not connected. Please check your connection.');
        console.error('Send message failed:', error);
        reject(error);
        return;
      }

      let acknowledged = false;
      const timeoutId = setTimeout(() => {
        if (!acknowledged) {
          clearTimeout(timeoutId);
          const timeoutError = new Error('Message send timeout. Please try again.');
          console.error('Send message timeout');
          reject(timeoutError);
        }
      }, 10000);

      console.log('Emitting message:send event...');
      this.socket.emit('message:send', data, (response: any) => {
        acknowledged = true;
        clearTimeout(timeoutId);

        console.log('Received message:send response:', response);

        if (response && response.success) {
          console.log('Message sent successfully:', response.message);
          resolve(response.message);
        } else {
          const error = new Error(response?.error || 'Failed to send message');
          console.error('Message send failed:', error);
          reject(error);
        }
      });
    });
  }

  editMessage(data: EditMessageData): Promise<Message> {
    return new Promise((resolve, reject) => {
      if (!this.socket) {
        reject(new Error('Socket not connected'));
        return;
      }

      this.socket.emit('message:edit', data, (response: any) => {
        if (response.success) {
          resolve(response.message);
        } else {
          reject(new Error(response.error));
        }
      });
    });
  }

  markAsRead(data: MessageReadData): void {
    if (!this.socket) return;
    this.socket.emit('message:read', data);
  }

  joinRoom(data: RoomJoinData): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!this.socket) {
        reject(new Error('Socket not connected'));
        return;
      }

      this.socket.emit('room:join', data, (response: any) => {
        if (response.success) {
          resolve();
        } else {
          reject(new Error(response.error));
        }
      });
    });
  }

  leaveRoom(data: RoomJoinData): void {
    if (!this.socket) return;
    this.socket.emit('room:leave', data);
  }

  startTyping(data: TypingData): void {
    if (!this.socket) return;
    this.socket.emit('typing:start', data);
  }

  stopTyping(data: TypingData): void {
    if (!this.socket) return;
    this.socket.emit('typing:stop', data);
  }

  // Event listeners
  onNewMessage(callback: (message: Message) => void): void {
    if (!this.socket) return;
    this.socket.on('message:new', callback);
  }

  onMessageEdited(callback: (message: Message) => void): void {
    if (!this.socket) return;
    this.socket.on('message:edited', callback);
  }

  onMessageRead(callback: (data: { messageId: string; userId: string; readCount: number }) => void): void {
    if (!this.socket) return;
    this.socket.on('message:read', callback);
  }

  onOnlineCountUpdate(callback: (data: { count: number }) => void): void {
    if (!this.socket) return;
    this.socket.on('online:count', callback);
  }

  onTypingStart(callback: (data: { roomId: string; userId: string }) => void): void {
    if (!this.socket) return;
    this.socket.on('typing:start', callback);
  }

  onTypingStop(callback: (data: { roomId: string; userId: string }) => void): void {
    if (!this.socket) return;
    this.socket.on('typing:stop', callback);
  }

  onInboxUpdate(callback: (data: any) => void): void {
    if (!this.socket) return;
    this.socket.on('inbox:update', callback);
  }

  onRoomInvited(callback: (data: any) => void): void {
    if (!this.socket) return;
    this.socket.on('room:invited', callback);
  }

  // Remove listeners
  off(event: string, callback?: any): void {
    if (!this.socket) return;
    this.socket.off(event, callback);
  }
}

export const socketService = new SocketService();
