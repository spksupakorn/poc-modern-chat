import { injectable, inject } from 'inversify';
import { TYPES } from '@shared/types';
import { RedisClient } from '@infrastructure/database/redis/RedisClient';
import { IPresenceRepository } from '@domain/repositories';

@injectable()
export class PresenceRepository implements IPresenceRepository {
  private readonly PRESENCE_PREFIX = 'presence:';
  private readonly ONLINE_USERS_SET = 'online_users';
  private readonly USER_SOCKETS_PREFIX = 'user_sockets:';

  constructor(
    @inject(TYPES.RedisClient) private redis: RedisClient
  ) {}

  async setOnline(userId: string, socketId: string): Promise<void> {
    const client = this.redis.getClient();
    const presenceKey = `${this.PRESENCE_PREFIX}${userId}`;
    const socketSetKey = `${this.USER_SOCKETS_PREFIX}${userId}`;

    const pipeline = client.pipeline();
    pipeline.hset(presenceKey, {
      status: 'online',
      lastSeen: new Date().toISOString(),
    });
    pipeline.sadd(socketSetKey, socketId);
    pipeline.sadd(this.ONLINE_USERS_SET, userId);
    pipeline.expire(presenceKey, 3600); // 1 hour TTL
    pipeline.expire(socketSetKey, 3600);

    await pipeline.exec();
  }

  async setOffline(userId: string, socketId: string): Promise<void> {
    const client = this.redis.getClient();
    const socketSetKey = `${this.USER_SOCKETS_PREFIX}${userId}`;

    // Remove socket ID
    await client.srem(socketSetKey, socketId);

    // Check if user has any other active sockets
    const remainingSockets = await client.scard(socketSetKey);

    if (remainingSockets === 0) {
      // No more active connections, set user offline
      const presenceKey = `${this.PRESENCE_PREFIX}${userId}`;
      const pipeline = client.pipeline();
      pipeline.hset(presenceKey, {
        status: 'offline',
        lastSeen: new Date().toISOString(),
      });
      pipeline.srem(this.ONLINE_USERS_SET, userId);
      pipeline.del(socketSetKey);
      pipeline.expire(presenceKey, 86400); // Keep offline status for 24 hours

      await pipeline.exec();
    }
  }

  async getPresence(userId: string): Promise<{ status: string; socketIds: string[]; lastSeen: Date } | null> {
    const client = this.redis.getClient();
    const presenceKey = `${this.PRESENCE_PREFIX}${userId}`;
    const socketSetKey = `${this.USER_SOCKETS_PREFIX}${userId}`;

    const [presenceData, socketIds] = await Promise.all([
      client.hgetall(presenceKey),
      client.smembers(socketSetKey),
    ]);

    if (!presenceData || !presenceData.status) {
      return null;
    }

    return {
      status: presenceData.status,
      socketIds,
      lastSeen: new Date(presenceData.lastSeen),
    };
  }

  async getOnlineUsers(): Promise<string[]> {
    const client = this.redis.getClient();
    return client.smembers(this.ONLINE_USERS_SET);
  }

  async getOnlineCount(): Promise<number> {
    const client = this.redis.getClient();
    return client.scard(this.ONLINE_USERS_SET);
  }

  async addSocketId(userId: string, socketId: string): Promise<void> {
    const client = this.redis.getClient();
    const socketSetKey = `${this.USER_SOCKETS_PREFIX}${userId}`;
    await client.sadd(socketSetKey, socketId);
    await client.expire(socketSetKey, 3600);
  }

  async removeSocketId(userId: string, socketId: string): Promise<void> {
    const client = this.redis.getClient();
    const socketSetKey = `${this.USER_SOCKETS_PREFIX}${userId}`;
    await client.srem(socketSetKey, socketId);
  }
}
