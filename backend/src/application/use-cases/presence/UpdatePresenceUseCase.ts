import { injectable, inject } from 'inversify';
import { TYPES } from '@shared/types';
import { PresenceService } from '@application/services/PresenceService';

@injectable()
export class UpdatePresenceUseCase {
  constructor(
    @inject(TYPES.PresenceService) private presenceService: PresenceService
  ) {}

  async execute(userId: string, socketId: string, status: 'online' | 'offline') {
    if (status === 'online') {
      await this.presenceService.setUserOnline(userId, socketId);
    } else {
      await this.presenceService.setUserOffline(userId, socketId);
    }
  }
}
