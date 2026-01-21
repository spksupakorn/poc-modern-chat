import 'reflect-metadata';
import Fastify, { FastifyInstance } from 'fastify';
import fastifyCors from '@fastify/cors';
import fastifyJwt from '@fastify/jwt';
import fastifyCookie from '@fastify/cookie';
import { container } from '@shared/container';
import { TYPES } from '@shared/types';
import { Config } from '@infrastructure/config/Config';
import { Logger } from '@infrastructure/logging/Logger';
import { SocketService } from '@infrastructure/socket/SocketService';
import { SocketController, AuthenticatedSocket } from '@presentation/socket/SocketController';
import { AuthController } from '@presentation/http/controllers/AuthController';
import { RoomController } from '@presentation/http/controllers/RoomController';
import { MessageController } from '@presentation/http/controllers/MessageController';
import { UserController } from '@presentation/http/controllers/UserController';
import { PostgresClient } from '@infrastructure/database/postgres/PostgresClient';
import { RedisClient } from '@infrastructure/database/redis/RedisClient';
import { ScyllaClient } from '@infrastructure/database/scylla/ScyllaClient';
import { KafkaProducer } from '@infrastructure/messaging/kafka/KafkaProducer';

class Application {
  private fastify: FastifyInstance;
  private config: Config;
  private logger: Logger;
  private socketService: SocketService;
  private socketController: SocketController;

  constructor() {
    this.config = container.get<Config>(TYPES.Config);
    this.logger = container.get<Logger>(TYPES.Logger);
    this.socketService = container.get<SocketService>(TYPES.SocketService);
    this.socketController = container.get<SocketController>(TYPES.SocketController);

    this.fastify = Fastify({
      logger: false, // Using custom pino logger
      trustProxy: true,
    });
  }

  async initialize(): Promise<void> {
    try {
      // Initialize database connections
      await this.initializeDatabases();

      // Initialize Kafka
      await this.initializeKafka();

      // Register plugins
      await this.registerPlugins();

      // Register routes
      await this.registerRoutes();

      // Initialize Socket.IO
      this.initializeSocket();

      this.logger.info('Application initialized successfully');
    } catch (error) {
      this.logger.error('Failed to initialize application', error);
      throw error;
    }
  }

  private async initializeDatabases(): Promise<void> {
    const postgresClient = container.get<PostgresClient>(TYPES.PostgresClient);
    const redisClient = container.get<RedisClient>(TYPES.RedisClient);
    const scyllaClient = container.get<ScyllaClient>(TYPES.ScyllaClient);

    // Test connections (clients auto-connect in their constructors)
    try {
      // Verify PostgreSQL
      await postgresClient.query('SELECT 1');
      this.logger.info('PostgreSQL connection verified');

      // Verify Redis
      await redisClient.ping();
      this.logger.info('Redis connection verified');

      // Verify ScyllaDB
      await scyllaClient.execute('SELECT now() FROM system.local');
      this.logger.info('ScyllaDB connection verified');
    } catch (error) {
      this.logger.error('Database connection verification failed', error);
      throw error;
    }

    this.logger.info('All database connections initialized and verified');
  }

  private async initializeKafka(): Promise<void> {
    const kafkaProducer = container.get<KafkaProducer>(TYPES.KafkaProducer);
    await kafkaProducer.connect();
    this.logger.info('Kafka producer initialized');
  }

  private async registerPlugins(): Promise<void> {
    // CORS
    await this.fastify.register(fastifyCors, {
      origin: this.config.corsOrigin,
      credentials: true,
    });

    // JWT
    await this.fastify.register(fastifyJwt, {
      secret: this.config.jwtSecret,
      cookie: {
        cookieName: 'token',
        signed: false,
      },
    });

    // Cookie
    await this.fastify.register(fastifyCookie);

    // JWT Authentication decorator
    this.fastify.decorate('authenticate', async (request: any, reply: any) => {
      try {
        await request.jwtVerify();
      } catch (error) {
        reply.status(401).send({ success: false, error: 'Unauthorized' });
      }
    });

    this.logger.info('Plugins registered');
  }

  private async registerRoutes(): Promise<void> {
    // Health check
    this.fastify.get('/health', async () => {
      return { status: 'ok', timestamp: new Date().toISOString() };
    });

    // Register controllers
    const authController = container.get<AuthController>(TYPES.AuthController);
    const roomController = container.get<RoomController>(TYPES.RoomController);
    const messageController = container.get<MessageController>(TYPES.MessageController);
    const userController = container.get<UserController>(TYPES.UserController);

    await authController.register(this.fastify);
    await roomController.register(this.fastify);
    await messageController.register(this.fastify);
    await userController.register(this.fastify);

    this.logger.info('Routes registered');
  }

  private initializeSocket(): void {
    // Use Fastify's underlying HTTP server
    const io = this.socketService.initialize(this.fastify.server);

    // Socket.IO authentication middleware
    io.use(async (socket: AuthenticatedSocket, next) => {
      try {
        const token = socket.handshake.auth.token || socket.handshake.headers.authorization?.replace('Bearer ', '');
        
        this.logger.info(`Socket connection attempt from ${socket.handshake.address}`);
        
        if (!token) {
          this.logger.error('Socket connection rejected: No token provided');
          return next(new Error('Authentication error: No token provided'));
        }

        // Verify JWT token
        const decoded = this.fastify.jwt.verify(token) as any;
        socket.userId = decoded.id;
        socket.user = {
          id: decoded.id,
          username: decoded.username,
          email: decoded.email,
        };

        this.logger.info(`Socket authenticated for user: ${decoded.username} (${decoded.id})`);
        next();
      } catch (error) {
        this.logger.error('Socket authentication failed', error);
        next(new Error('Authentication error'));
      }
    });

    // Handle socket connections
    io.on('connection', (socket: AuthenticatedSocket) => {
      this.logger.info(`Socket connected: ${socket.id} for user ${socket.userId}`);
      this.socketController.handleConnection(socket);
    });

    this.logger.info('Socket.IO initialized');
  }

  async start(): Promise<void> {
    try {
      await this.fastify.listen({
        port: this.config.port,
        host: this.config.host,
      });

      this.logger.info(`Server listening on ${this.config.host}:${this.config.port}`);
      this.logger.info(`Environment: ${this.config.nodeEnv}`);
    } catch (error) {
      this.logger.error('Failed to start server', error);
      throw error;
    }
  }

  async shutdown(): Promise<void> {
    this.logger.info('Shutting down gracefully...');

    try {
      // Close Fastify server
      await this.fastify.close();

      // Close database connections
      const postgresClient = container.get<PostgresClient>(TYPES.PostgresClient);
      const redisClient = container.get<RedisClient>(TYPES.RedisClient);
      const scyllaClient = container.get<ScyllaClient>(TYPES.ScyllaClient);
      const kafkaProducer = container.get<KafkaProducer>(TYPES.KafkaProducer);

      await Promise.all([
        postgresClient.disconnect(),
        redisClient.disconnect(),
        scyllaClient.disconnect(),
        kafkaProducer.disconnect(),
      ]);

      this.logger.info('Shutdown complete');
      process.exit(0);
    } catch (error) {
      this.logger.error('Error during shutdown', error);
      process.exit(1);
    }
  }
}

// Bootstrap application
async function bootstrap() {
  const app = new Application();

  // Handle uncaught exceptions
  process.on('uncaughtException', (error) => {
    console.error('Uncaught Exception:', error);
    app.shutdown();
  });

  process.on('unhandledRejection', (reason, promise) => {
    console.error('Unhandled Rejection at:', promise, 'reason:', reason);
    app.shutdown();
  });

  // Handle shutdown signals
  process.on('SIGTERM', () => app.shutdown());
  process.on('SIGINT', () => app.shutdown());

  try {
    await app.initialize();
    await app.start();
  } catch (error) {
    console.error('Failed to start application:', error);
    process.exit(1);
  }
}

bootstrap();
