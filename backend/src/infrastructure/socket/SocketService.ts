import { injectable, inject } from 'inversify';
import { Server as SocketIOServer, Socket } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import { Server as HTTPServer } from 'http';
import { TYPES } from '@shared/types';
import { Config } from '@infrastructure/config/Config';
import { RedisClient } from '@infrastructure/database/redis/RedisClient';
import { Logger } from '@infrastructure/logging/Logger';

@injectable()
export class SocketService {
  private io: SocketIOServer | null = null;

  constructor(
    @inject(TYPES.Config) private config: Config,
    @inject(TYPES.RedisClient) private redisClient: RedisClient,
    @inject(TYPES.Logger) private logger: Logger
  ) {}

  initialize(httpServer: HTTPServer): SocketIOServer {
    this.io = new SocketIOServer(httpServer, {
      path: this.config.socketPath,
      cors: {
        origin: this.config.corsOrigin,
        credentials: true,
      },
      pingTimeout: this.config.socketPingTimeout,
      pingInterval: this.config.socketPingInterval,
      maxHttpBufferSize: this.config.socketMaxHttpBufferSize,
      transports: ['websocket', 'polling'],
      connectionStateRecovery: {
        maxDisconnectionDuration: this.config.connectionStateRecoveryTimeout,
        skipMiddlewares: true,
      },
    });

    // Set up Redis adapter for clustering
    const pubClient = this.redisClient.getPublisher();
    const subClient = this.redisClient.getSubscriber();
    this.io.adapter(createAdapter(pubClient, subClient));

    this.logger.info('Socket.IO server initialized with Redis adapter');

    return this.io;
  }

  getIO(): SocketIOServer {
    if (!this.io) {
      throw new Error('Socket.IO not initialized. Call initialize() first.');
    }
    return this.io;
  }

  // Emit to specific user (all their sockets across all servers)
  async emitToUser(userId: string, event: string, data: any): Promise<void> {
    if (!this.io) return;
    
    const roomName = `user:${userId}`;
    this.io.to(roomName).emit(event, data);
  }

  // Emit to specific room
  async emitToRoom(roomId: string, event: string, data: any): Promise<void> {
    if (!this.io) return;
    
    this.io.to(`room:${roomId}`).emit(event, data);
  }

  // Join user to their personal room (for multi-device support)
  joinUserRoom(socket: Socket, userId: string): void {
    socket.join(`user:${userId}`);
  }

  // Join chat room
  joinChatRoom(socket: Socket, roomId: string): void {
    socket.join(`room:${roomId}`);
  }

  // Leave chat room
  leaveChatRoom(socket: Socket, roomId: string): void {
    socket.leave(`room:${roomId}`);
  }

  // Get all sockets in a room
  async getSocketsInRoom(roomId: string): Promise<Set<string>> {
    if (!this.io) return new Set();
    
    const sockets = await this.io.in(`room:${roomId}`).fetchSockets();
    return new Set(sockets.map(s => s.id));
  }

  // Check if user is online (has any connected sockets)
  async isUserOnline(userId: string): Promise<boolean> {
    if (!this.io) return false;
    
    const sockets = await this.io.in(`user:${userId}`).fetchSockets();
    return sockets.length > 0;
  }

  // Join all sockets of a user to a room (across all devices/tabs)
  async joinUserToRoom(userId: string, roomId: string): Promise<void> {
    if (!this.io) return;
    this.io.in(`user:${userId}`).socketsJoin(`room:${roomId}`);
  }

  // Broadcast to all connected clients
  broadcast(event: string, data: any): void {
    if (!this.io) return;
    this.io.emit(event, data);
  }
}
