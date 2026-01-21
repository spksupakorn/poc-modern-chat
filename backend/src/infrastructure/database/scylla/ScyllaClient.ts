import { injectable, inject } from 'inversify';
import { Client } from 'cassandra-driver';
import { TYPES } from '@shared/types';
import { Config } from '@infrastructure/config/Config';
import { Logger } from '@infrastructure/logging/Logger';

@injectable()
export class ScyllaClient {
  private client: Client;

  constructor(
    @inject(TYPES.Config) private config: Config,
    @inject(TYPES.Logger) private logger: Logger
  ) {
    this.client = new Client({
      contactPoints: this.config.scyllaHosts,
      localDataCenter: this.config.scyllaDatacenter,
      keyspace: this.config.scyllaKeyspace,
      credentials: this.config.scyllaUsername && this.config.scyllaPassword ? {
        username: this.config.scyllaUsername,
        password: this.config.scyllaPassword,
      } : undefined,
      pooling: {
        coreConnectionsPerHost: {
          [Client.prototype.constructor.name]: 2,
        },
      },
    });

    this.connect();
  }

  private async connect(): Promise<void> {
    try {
      await this.client.connect();
      this.logger.info('ScyllaDB client connected');
    } catch (error) {
      this.logger.error('ScyllaDB connection error', error);
      throw error;
    }
  }

  getClient(): Client {
    return this.client;
  }

  async execute(query: string, params?: any[], options?: any): Promise<any> {
    return this.client.execute(query, params, options);
  }

  async disconnect(): Promise<void> {
    await this.client.shutdown();
    this.logger.info('ScyllaDB client disconnected');
  }
}
