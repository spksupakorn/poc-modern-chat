import { injectable, inject } from 'inversify';
import { Kafka, Consumer, EachMessagePayload } from 'kafkajs';
import { TYPES } from '@shared/types';
import { Config } from '@infrastructure/config/Config';
import { Logger } from '@infrastructure/logging/Logger';

type MessageHandler = (payload: EachMessagePayload) => Promise<void>;

@injectable()
export class KafkaConsumer {
  private kafka: Kafka;
  private consumer: Consumer;
  private connected: boolean = false;
  private handlers: Map<string, MessageHandler> = new Map();

  constructor(
    @inject(TYPES.Config) private config: Config,
    @inject(TYPES.Logger) private logger: Logger
  ) {
    this.kafka = new Kafka({
      clientId: this.config.kafkaClientId,
      brokers: this.config.kafkaBrokers,
      retry: {
        initialRetryTime: 100,
        retries: 8,
      },
    });

    this.consumer = this.kafka.consumer({ groupId: this.config.kafkaGroupId });
  }

  async connect(): Promise<void> {
    if (this.connected) return;

    try {
      await this.consumer.connect();
      this.connected = true;
      this.logger.info('Kafka consumer connected');
    } catch (error) {
      this.logger.error('Failed to connect Kafka consumer', error);
      throw error;
    }
  }

  async subscribe(topics: string[], handler: MessageHandler): Promise<void> {
    if (!this.connected) {
      await this.connect();
    }

    try {
      await this.consumer.subscribe({ topics, fromBeginning: false });

      topics.forEach(topic => {
        this.handlers.set(topic, handler);
      });

      await this.consumer.run({
        eachMessage: async (payload: EachMessagePayload) => {
          const handler = this.handlers.get(payload.topic);
          if (handler) {
            try {
              await handler(payload);
            } catch (error) {
              this.logger.error(`Error processing message from topic ${payload.topic}`, error);
            }
          }
        },
      });

      this.logger.info('Kafka consumer subscribed to topics', { topics });
    } catch (error) {
      this.logger.error('Failed to subscribe to Kafka topics', error);
      throw error;
    }
  }

  async disconnect(): Promise<void> {
    if (!this.connected) return;

    try {
      await this.consumer.disconnect();
      this.connected = false;
      this.logger.info('Kafka consumer disconnected');
    } catch (error) {
      this.logger.error('Failed to disconnect Kafka consumer', error);
    }
  }
}
