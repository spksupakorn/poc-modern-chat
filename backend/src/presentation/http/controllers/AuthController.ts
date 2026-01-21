import { injectable, inject } from 'inversify';
import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { TYPES } from '@shared/types';
import { LoginUseCase } from '@application/use-cases/auth/LoginUseCase';
import { RegisterUseCase } from '@application/use-cases/auth/RegisterUseCase';
import { Config } from '@infrastructure/config/Config';
import { z } from 'zod';

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

const registerSchema = z.object({
  username: z.string().min(3).max(50),
  email: z.string().email(),
  password: z.string().min(6),
  displayName: z.string().min(1).max(100),
});

@injectable()
export class AuthController {
  constructor(
    @inject(TYPES.LoginUseCase) private loginUseCase: LoginUseCase,
    @inject(TYPES.RegisterUseCase) private registerUseCase: RegisterUseCase,
    @inject(TYPES.Config) private config: Config
  ) {}

  async register(fastify: FastifyInstance): Promise<void> {
    fastify.post('/api/auth/login', async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const body = loginSchema.parse(request.body);
        const user = await this.loginUseCase.execute(body.email, body.password);

        const token = fastify.jwt.sign(
          { id: user.id, email: user.email, username: user.username },
          { expiresIn: this.config.jwtExpiration }
        );

        return reply.send({
          success: true,
          data: {
            user,
            token,
          },
        });
      } catch (error) {
        return reply.status(401).send({
          success: false,
          error: (error as Error).message,
        });
      }
    });

    fastify.post('/api/auth/register', async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const body = registerSchema.parse(request.body);
        const user = await this.registerUseCase.execute(body);

        const token = fastify.jwt.sign(
          { id: user.id, email: user.email, username: user.username },
          { expiresIn: this.config.jwtExpiration }
        );

        return reply.status(201).send({
          success: true,
          data: {
            user,
            token,
          },
        });
      } catch (error) {
        return reply.status(400).send({
          success: false,
          error: (error as Error).message,
        });
      }
    });

    fastify.get('/api/auth/me', {
      onRequest: [fastify.authenticate],
    }, async (request: any, reply: FastifyReply) => {
      return reply.send({
        success: true,
        data: request.user,
      });
    });
  }
}
