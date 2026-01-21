import { injectable, inject } from 'inversify';
import { TYPES } from '@shared/types';
import { PresenceService } from '@application/services/PresenceService';

@injectable()
export class GetOnlineUsersUseCase {
  constructor(
    @inject(TYPES.PresenceService) private presenceService: PresenceService
  ) {}

  async execute() {
    const count = await this.presenceService.getOnlineCount();
    const userIds = await this.presenceService.getOnlineUsers();
    
    return {
      count,
      userIds,
    };
  }
}
