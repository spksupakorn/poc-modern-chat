import { injectable, inject } from 'inversify';
import { TYPES } from '@shared/types';
import { RoomService } from '@application/services/RoomService';

@injectable()
export class GetRoomsUseCase {
  constructor(
    @inject(TYPES.RoomService) private roomService: RoomService
  ) {}

  async execute(userId: string) {
    return this.roomService.getUserRooms(userId);
  }
}
