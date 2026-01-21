import { injectable, inject } from 'inversify';
import { TYPES } from '@shared/types';
import { IPresenceRepository } from '@domain/repositories';

@injectable()
export class PresenceService {
  constructor(
    @inject(TYPES.PresenceRepository) private presenceRepository: IPresenceRepository
  ) {}

  async setUserOnline(userId: string, socketId: string): Promise<void> {
    await this.presenceRepository.setOnline(userId, socketId);
  }

  async setUserOffline(userId: string, socketId: string): Promise<void> {
    await this.presenceRepository.setOffline(userId, socketId);
  }

  async getUserPresence(userId: string): Promise<{ status: string; socketIds: string[]; lastSeen: Date } | null> {
    return this.presenceRepository.getPresence(userId);
  }

  async getOnlineUsers(): Promise<string[]> {
    return this.presenceRepository.getOnlineUsers();
  }

  async getOnlineCount(): Promise<number> {
    return this.presenceRepository.getOnlineCount();
  }

  async addSocketId(userId: string, socketId: string): Promise<void> {
    await this.presenceRepository.addSocketId(userId, socketId);
  }

  async removeSocketId(userId: string, socketId: string): Promise<void> {
    await this.presenceRepository.removeSocketId(userId, socketId);
  }
}
