import { injectable } from 'inversify';
import * as dotenv from 'dotenv';

dotenv.config();

@injectable()
export class Config {
  // Server
  readonly nodeEnv = process.env.NODE_ENV || 'development';
  readonly port = parseInt(process.env.PORT || '3001', 10);
  readonly host = process.env.HOST || '0.0.0.0';
  readonly clusterEnabled = process.env.CLUSTER_ENABLED === 'true';
  readonly clusterWorkers = parseInt(process.env.CLUSTER_WORKERS || '4', 10);

  // JWT
  readonly jwtSecret = process.env.JWT_SECRET || 'default-secret-change-me';
  readonly jwtExpiration = process.env.JWT_EXPIRATION || '7d';

  // Redis
  readonly redisHost = process.env.REDIS_HOST || 'localhost';
  readonly redisPort = parseInt(process.env.REDIS_PORT || '6379', 10);
  readonly redisPassword = process.env.REDIS_PASSWORD || '';
  readonly redisDb = parseInt(process.env.REDIS_DB || '0', 10);

  // PostgreSQL
  readonly postgresHost = process.env.POSTGRES_HOST || 'localhost';
  readonly postgresPort = parseInt(process.env.POSTGRES_PORT || '5432', 10);
  readonly postgresDb = process.env.POSTGRES_DB || 'chat_db';
  readonly postgresUser = process.env.POSTGRES_USER || 'postgres';
  readonly postgresPassword = process.env.POSTGRES_PASSWORD || 'postgres';

  // ScyllaDB
  readonly scyllaHosts = (process.env.SCYLLA_HOSTS || 'localhost').split(',');
  readonly scyllaPort = parseInt(process.env.SCYLLA_PORT || '9042', 10);
  readonly scyllaKeyspace = process.env.SCYLLA_KEYSPACE || 'chat_keyspace';
  readonly scyllaUsername = process.env.SCYLLA_USERNAME || '';
  readonly scyllaPassword = process.env.SCYLLA_PASSWORD || '';
  readonly scyllaDatacenter = process.env.SCYLLA_DATACENTER || 'datacenter1';

  // Kafka
  readonly kafkaBrokers = (process.env.KAFKA_BROKERS || 'localhost:9092').split(',');
  readonly kafkaClientId = process.env.KAFKA_CLIENT_ID || 'chat-backend';
  readonly kafkaGroupId = process.env.KAFKA_GROUP_ID || 'chat-consumers';

  // Socket.IO
  readonly socketPath = process.env.SOCKET_PATH || '/socket.io';
  readonly socketPingTimeout = parseInt(process.env.SOCKET_PING_TIMEOUT || '60000', 10);
  readonly socketPingInterval = parseInt(process.env.SOCKET_PING_INTERVAL || '25000', 10);
  readonly socketMaxHttpBufferSize = parseInt(process.env.SOCKET_MAX_HTTP_BUFFER_SIZE || '1048576', 10);
  readonly connectionStateRecoveryTimeout = parseInt(process.env.CONNECTION_STATE_RECOVERY_TIMEOUT || '120000', 10);

  // CORS
  readonly corsOrigin = process.env.CORS_ORIGIN || 'http://localhost:3000';

  // Logging
  readonly logLevel = process.env.LOG_LEVEL || 'info';

  get isDevelopment(): boolean {
    return this.nodeEnv === 'development';
  }

  get isProduction(): boolean {
    return this.nodeEnv === 'production';
  }
}
