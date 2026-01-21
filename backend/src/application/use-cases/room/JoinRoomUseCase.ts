import { injectable, inject } from 'inversify';
import { TYPES } from '@shared/types';
import { RoomService } from '@application/services/RoomService';

@injectable()
export class JoinRoomUseCase {
  constructor(
    @inject(TYPES.RoomService) private roomService: RoomService
  ) {}

  async execute(roomId: string, userId: string) {
    await this.roomService.addMemberToRoom(roomId, userId, 'member');
    return { success: true };
  }
}
