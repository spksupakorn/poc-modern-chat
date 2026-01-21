import { injectable, inject } from 'inversify';
import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { TYPES } from '@shared/types';
import { GetMessagesUseCase } from '@application/use-cases/message/GetMessagesUseCase';
import { MessageService } from '@application/services/MessageService';
import { RoomService } from '@application/services/RoomService';

@injectable()
export class MessageController {
  constructor(
    @inject(TYPES.GetMessagesUseCase) private getMessagesUseCase: GetMessagesUseCase,
    @inject(TYPES.MessageService) private messageService: MessageService,
    @inject(TYPES.RoomService) private roomService: RoomService
  ) {}

  async register(fastify: FastifyInstance): Promise<void> {
    // Get messages for a room
    fastify.get('/api/rooms/:roomId/messages', {
      onRequest: [fastify.authenticate],
    }, async (request: any, reply: FastifyReply) => {
      try {
        const { roomId } = request.params;
        const { limit = 50, offset } = request.query;

        const isMember = await this.roomService.isUserMemberOfRoom(roomId, request.user.id);
        if (!isMember) {
          return reply.status(403).send({
            success: false,
            error: 'Access denied',
          });
        }

        const messages = await this.getMessagesUseCase.execute(
          roomId,
          request.user.id,
          parseInt(limit as string, 10),
          offset as string | undefined
        );

        return reply.send({
          success: true,
          data: messages,
        });
      } catch (error) {
        return reply.status(500).send({
          success: false,
          error: (error as Error).message,
        });
      }
    });

    // Get message edit history
    fastify.get('/api/messages/:messageId/history', {
      onRequest: [fastify.authenticate],
    }, async (request: any, reply: FastifyReply) => {
      try {
        const { messageId } = request.params;

        const history = await this.messageService.getMessageEditHistory(messageId);

        return reply.send({
          success: true,
          data: history,
        });
      } catch (error) {
        return reply.status(500).send({
          success: false,
          error: (error as Error).message,
        });
      }
    });

    // Get message read count
    fastify.get('/api/messages/:messageId/reads', {
      onRequest: [fastify.authenticate],
    }, async (request: any, reply: FastifyReply) => {
      try {
        const { messageId } = request.params;

        const count = await this.messageService.getMessageReadCount(messageId);

        return reply.send({
          success: true,
          data: { count },
        });
      } catch (error) {
        return reply.status(500).send({
          success: false,
          error: (error as Error).message,
        });
      }
    });
  }
}
