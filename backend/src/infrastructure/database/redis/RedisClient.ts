import { injectable, inject } from 'inversify';
import Redis from 'ioredis';
import { TYPES } from '@shared/types';
import { Config } from '@infrastructure/config/Config';
import { Logger } from '@infrastructure/logging/Logger';

@injectable()
export class RedisClient {
  private client: Redis;
  private publisher: Redis;
  private subscriber: Redis;

  constructor(
    @inject(TYPES.Config) private config: Config,
    @inject(TYPES.Logger) private logger: Logger
  ) {
    const options = {
      host: this.config.redisHost,
      port: this.config.redisPort,
      password: this.config.redisPassword || undefined,
      db: this.config.redisDb,
      retryStrategy: (times: number) => {
        const delay = Math.min(times * 50, 2000);
        return delay;
      },
      maxRetriesPerRequest: 3,
    };

    this.client = new Redis(options);
    this.publisher = new Redis(options);
    this.subscriber = new Redis(options);

    this.setupEventHandlers();
  }

  private setupEventHandlers(): void {
    this.client.on('connect', () => {
      this.logger.info('Redis client connected');
    });

    this.client.on('error', (error) => {
      this.logger.error('Redis client error', error);
    });

    this.publisher.on('connect', () => {
      this.logger.info('Redis publisher connected');
    });

    this.subscriber.on('connect', () => {
      this.logger.info('Redis subscriber connected');
    });
  }

  getClient(): Redis {
    return this.client;
  }

  getPublisher(): Redis {
    return this.publisher;
  }

  getSubscriber(): Redis {
    return this.subscriber;
  }

  async ping(): Promise<string> {
    try {
      const result = await this.client.ping();
      this.logger.info(`Redis ping response: ${result}`);
      return result;
    } catch (error) {
      this.logger.error('Redis ping failed', error);
      throw error;
    }
  }

  async disconnect(): Promise<void> {
    await Promise.all([
      this.client.quit(),
      this.publisher.quit(),
      this.subscriber.quit(),
    ]);
    this.logger.info('Redis clients disconnected');
  }
}
