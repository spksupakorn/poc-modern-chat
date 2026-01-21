import { injectable, inject } from 'inversify';
import { Pool, PoolClient } from 'pg';
import { TYPES } from '@shared/types';
import { Config } from '@infrastructure/config/Config';
import { Logger } from '@infrastructure/logging/Logger';

@injectable()
export class PostgresClient {
  private pool: Pool;

  constructor(
    @inject(TYPES.Config) private config: Config,
    @inject(TYPES.Logger) private logger: Logger
  ) {
    this.pool = new Pool({
      host: this.config.postgresHost,
      port: this.config.postgresPort,
      database: this.config.postgresDb,
      user: this.config.postgresUser,
      password: this.config.postgresPassword,
      max: 20,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 2000,
    });

    this.setupEventHandlers();
  }

  private setupEventHandlers(): void {
    this.pool.on('connect', () => {
      this.logger.info('PostgreSQL client connected');
    });

    this.pool.on('error', (error) => {
      this.logger.error('PostgreSQL client error', error);
    });
  }

  getPool(): Pool {
    return this.pool;
  }

  async query<T = any>(text: string, params?: any[]): Promise<T[]> {
    const result = await this.pool.query(text, params);
    return result.rows;
  }

  async queryOne<T = any>(text: string, params?: any[]): Promise<T | null> {
    const result = await this.pool.query(text, params);
    return result.rows[0] || null;
  }

  async transaction<T>(callback: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await callback(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async disconnect(): Promise<void> {
    await this.pool.end();
    this.logger.info('PostgreSQL client disconnected');
  }
}
