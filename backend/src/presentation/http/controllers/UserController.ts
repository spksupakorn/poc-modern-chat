import { injectable, inject } from 'inversify';
import { FastifyInstance, FastifyReply } from 'fastify';
import { TYPES } from '@shared/types';
import { GetOnlineUsersUseCase } from '@application/use-cases/presence/GetOnlineUsersUseCase';
import { UserService } from '@application/services/UserService';

@injectable()
export class UserController {
  constructor(
    @inject(TYPES.GetOnlineUsersUseCase) private getOnlineUsersUseCase: GetOnlineUsersUseCase,
    @inject(TYPES.UserService) private userService: UserService
  ) {}

  async register(fastify: FastifyInstance): Promise<void> {
    // Get all users
    fastify.get('/api/users', {
      onRequest: [fastify.authenticate],
    }, async (request: any, reply: FastifyReply) => {
      try {
        const users = await this.userService.getAllUsers();

        return reply.send({
          success: true,
          data: users,
        });
      } catch (error) {
        return reply.status(500).send({
          success: false,
          error: (error as Error).message,
        });
      }
    });

    // Get online users
    fastify.get('/api/users/online', {
      onRequest: [fastify.authenticate],
    }, async (request: any, reply: FastifyReply) => {
      try {
        const data = await this.getOnlineUsersUseCase.execute();

        return reply.send({
          success: true,
          data,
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
