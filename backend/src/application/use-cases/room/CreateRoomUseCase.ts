import { injectable, inject } from 'inversify';
import { TYPES } from '@shared/types';
import { RoomService } from '@application/services/RoomService';

@injectable()
export class CreateRoomUseCase {
  constructor(
    @inject(TYPES.RoomService) private roomService: RoomService
  ) {}

  async execute(data: { name: string; type: 'individual' | 'group'; creatorId: string; memberIds?: string[] }) {
    const room = await this.roomService.createRoom({
      name: data.name,
      type: data.type,
      creatorId: data.creatorId,
    });

    // Add additional members if provided
    if (data.memberIds && data.memberIds.length > 0) {
      for (const memberId of data.memberIds) {
        if (memberId !== data.creatorId) {
          await this.roomService.addMemberToRoom(room.id, memberId, 'member');
        }
      }
    }

    return room;
  }
}
