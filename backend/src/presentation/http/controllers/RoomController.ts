import { injectable, inject } from 'inversify';
import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { TYPES } from '@shared/types';
import { CreateRoomUseCase } from '@application/use-cases/room/CreateRoomUseCase';
import { GetRoomsUseCase } from '@application/use-cases/room/GetRoomsUseCase';
import { JoinRoomUseCase } from '@application/use-cases/room/JoinRoomUseCase';
import { RoomService } from '@application/services/RoomService';
import { SocketService } from '@infrastructure/socket/SocketService';
import { z } from 'zod';

const createRoomSchema = z.object({
  name: z.string().min(1).max(255),
  type: z.enum(['individual', 'group']),
  memberIds: z.array(z.string().uuid()).optional(),
});

@injectable()
export class RoomController {
  constructor(
    @inject(TYPES.CreateRoomUseCase) private createRoomUseCase: CreateRoomUseCase,
    @inject(TYPES.GetRoomsUseCase) private getRoomsUseCase: GetRoomsUseCase,
    @inject(TYPES.JoinRoomUseCase) private joinRoomUseCase: JoinRoomUseCase,
    @inject(TYPES.RoomService) private roomService: RoomService,
    @inject(TYPES.SocketService) private socketService: SocketService
  ) {}

  async register(fastify: FastifyInstance): Promise<void> {
    // Create room
    fastify.post('/api/rooms', {
      onRequest: [fastify.authenticate],
    }, async (request: any, reply: FastifyReply) => {
      try {
        const body = createRoomSchema.parse(request.body);
        const room = await this.createRoomUseCase.execute({
          ...body,
          creatorId: request.user.id,
        });

        return reply.status(201).send({
          success: true,
          data: room,
        });
      } catch (error) {
        return reply.status(400).send({
          success: false,
          error: (error as Error).message,
        });
      }
    });

    // Get user's rooms
    fastify.get('/api/rooms', {
      onRequest: [fastify.authenticate],
    }, async (request: any, reply: FastifyReply) => {
      try {
        const rooms = await this.getRoomsUseCase.execute(request.user.id);

        return reply.send({
          success: true,
          data: rooms,
        });
      } catch (error) {
        return reply.status(500).send({
          success: false,
          error: (error as Error).message,
        });
      }
    });

    // Get room by ID
    fastify.get('/api/rooms/:roomId', {
      onRequest: [fastify.authenticate],
    }, async (request: any, reply: FastifyReply) => {
      try {
        const { roomId } = request.params;
        const room = await this.roomService.getRoomById(roomId);

        if (!room) {
          return reply.status(404).send({
            success: false,
            error: 'Room not found',
          });
        }

        // Check if user is member
        const isMember = await this.roomService.isUserMemberOfRoom(roomId, request.user.id);
        if (!isMember) {
          return reply.status(403).send({
            success: false,
            error: 'Access denied',
          });
        }

        return reply.send({
          success: true,
          data: room,
        });
      } catch (error) {
        return reply.status(500).send({
          success: false,
          error: (error as Error).message,
        });
      }
    });

    // Get room members
    fastify.get('/api/rooms/:roomId/members', {
      onRequest: [fastify.authenticate],
    }, async (request: any, reply: FastifyReply) => {
      try {
        const { roomId } = request.params;
        
        const isMember = await this.roomService.isUserMemberOfRoom(roomId, request.user.id);
        if (!isMember) {
          return reply.status(403).send({
            success: false,
            error: 'Access denied',
          });
        }

        const members = await this.roomService.getRoomMembers(roomId);

        return reply.send({
          success: true,
          data: members,
        });
      } catch (error) {
        return reply.status(500).send({
          success: false,
          error: (error as Error).message,
        });
      }
    });

    // Add member to room
    fastify.post('/api/rooms/:roomId/members', {
      onRequest: [fastify.authenticate],
    }, async (request: any, reply: FastifyReply) => {
      try {
        const { roomId } = request.params;
        const { userId } = request.body as { userId: string };

        await this.joinRoomUseCase.execute(roomId, userId);

        // Get room details to send to the new member
        const room = await this.roomService.getRoomById(roomId);
        
        if (room) {
          // Emit to the invited user that they've been added to a new room
          this.socketService.emitToUser(userId, 'room:invited', {
            room,
            invitedBy: request.user.id,
          });
        }

        return reply.status(201).send({
          success: true,
        });
      } catch (error) {
        return reply.status(400).send({
          success: false,
          error: (error as Error).message,
        });
      }
    });
  }
}
