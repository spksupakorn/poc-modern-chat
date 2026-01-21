import { injectable, inject } from 'inversify';
import { TYPES } from '@shared/types';
import { IRoomRepository } from '@domain/repositories';
import { Room, RoomMember } from '@domain/entities';

@injectable()
export class RoomService {
  constructor(
    @inject(TYPES.RoomRepository) private roomRepository: IRoomRepository
  ) {}

  async createRoom(data: { name: string; type: 'individual' | 'group'; creatorId: string }): Promise<Room> {
    return this.roomRepository.create(data);
  }

  async getRoomById(roomId: string): Promise<Room | null> {
    return this.roomRepository.findById(roomId);
  }

  async getUserRooms(userId: string): Promise<Room[]> {
    return this.roomRepository.findByUserId(userId);
  }

  async addMemberToRoom(roomId: string, userId: string, role: 'owner' | 'admin' | 'member' = 'member'): Promise<void> {
    const member: RoomMember = {
      roomId,
      userId,
      role,
      joinedAt: new Date(),
    };
    await this.roomRepository.addMember(member);
  }

  async removeMemberFromRoom(roomId: string, userId: string): Promise<void> {
    await this.roomRepository.removeMember(roomId, userId);
  }

  async getRoomMembers(roomId: string): Promise<RoomMember[]> {
    return this.roomRepository.getMembers(roomId);
  }

  async isUserMemberOfRoom(roomId: string, userId: string): Promise<boolean> {
    return this.roomRepository.isMember(roomId, userId);
  }

  async updateRoom(roomId: string, data: Partial<Room>): Promise<Room> {
    return this.roomRepository.update(roomId, data);
  }
}
