import { injectable, inject } from 'inversify';
import { v4 as uuidv4 } from 'uuid';
import { TYPES } from '@shared/types';
import { PostgresClient } from '@infrastructure/database/postgres/PostgresClient';
import { IRoomRepository } from '@domain/repositories';
import { Room, RoomMember } from '@domain/entities';

@injectable()
export class RoomRepository implements IRoomRepository {
  constructor(
    @inject(TYPES.PostgresClient) private db: PostgresClient
  ) {}

  async create(room: Omit<Room, 'id' | 'createdAt' | 'updatedAt'>): Promise<Room> {
    return this.db.transaction(async (client) => {
      const id = uuidv4();
      
      // Create room
      const roomQuery = `
        INSERT INTO rooms (id, name, type, creator_id, avatar_url)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING id, name, type, creator_id as "creatorId", avatar_url as "avatarUrl",
                  created_at as "createdAt", updated_at as "updatedAt"
      `;
      
      const roomResult = await client.query(roomQuery, [
        id,
        room.name,
        room.type,
        room.creatorId,
        room.avatarUrl || null,
      ]);

      // Add creator as owner
      const memberQuery = `
        INSERT INTO room_members (room_id, user_id, role)
        VALUES ($1, $2, $3)
      `;
      
      await client.query(memberQuery, [id, room.creatorId, 'owner']);

      return roomResult.rows[0];
    });
  }

  async findById(id: string): Promise<Room | null> {
    const query = `
      SELECT id, name, type, creator_id as "creatorId", avatar_url as "avatarUrl",
             created_at as "createdAt", updated_at as "updatedAt"
      FROM rooms WHERE id = $1
    `;
    
    return this.db.queryOne<Room>(query, [id]);
  }

  async findByUserId(userId: string): Promise<Room[]> {
    const query = `
      SELECT r.id, r.name, r.type, r.creator_id as "creatorId", r.avatar_url as "avatarUrl",
             r.created_at as "createdAt", r.updated_at as "updatedAt"
      FROM rooms r
      INNER JOIN room_members rm ON r.id = rm.room_id
      WHERE rm.user_id = $1
      ORDER BY r.updated_at DESC
    `;
    
    return this.db.query<Room>(query, [userId]);
  }

  async update(id: string, data: Partial<Room>): Promise<Room> {
    const fields: string[] = [];
    const values: any[] = [];
    let paramCount = 1;

    if (data.name !== undefined) {
      fields.push(`name = $${paramCount++}`);
      values.push(data.name);
    }
    if (data.avatarUrl !== undefined) {
      fields.push(`avatar_url = $${paramCount++}`);
      values.push(data.avatarUrl);
    }

    values.push(id);

    const query = `
      UPDATE rooms 
      SET ${fields.join(', ')}
      WHERE id = $${paramCount}
      RETURNING id, name, type, creator_id as "creatorId", avatar_url as "avatarUrl",
                created_at as "createdAt", updated_at as "updatedAt"
    `;

    const result = await this.db.queryOne<Room>(query, values);
    return result!;
  }

  async addMember(member: RoomMember): Promise<void> {
    const query = `
      INSERT INTO room_members (room_id, user_id, role)
      VALUES ($1, $2, $3)
      ON CONFLICT (room_id, user_id) DO NOTHING
    `;
    
    await this.db.query(query, [member.roomId, member.userId, member.role]);
  }

  async removeMember(roomId: string, userId: string): Promise<void> {
    const query = `DELETE FROM room_members WHERE room_id = $1 AND user_id = $2`;
    await this.db.query(query, [roomId, userId]);
  }

  async getMembers(roomId: string): Promise<RoomMember[]> {
    const query = `
      SELECT 
        rm.room_id as "roomId", 
        rm.user_id as "userId", 
        rm.role, 
        rm.joined_at as "joinedAt",
        json_build_object(
          'id', u.id,
          'username', u.username,
          'email', u.email,
          'displayName', u.display_name,
          'avatarUrl', u.avatar_url
        ) as user
      FROM room_members rm
      LEFT JOIN users u ON rm.user_id = u.id
      WHERE rm.room_id = $1
      ORDER BY rm.joined_at ASC
    `;
    
    return this.db.query<RoomMember>(query, [roomId]);
  }

  async isMember(roomId: string, userId: string): Promise<boolean> {
    const query = `
      SELECT COUNT(*) as count
      FROM room_members
      WHERE room_id = $1 AND user_id = $2
    `;
    
    const result = await this.db.queryOne<{ count: string }>(query, [roomId, userId]);
    return result ? parseInt(result.count, 10) > 0 : false;
  }
}
