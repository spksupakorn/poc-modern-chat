import { injectable, inject } from 'inversify';
import { Kafka, Producer, ProducerRecord } from 'kafkajs';
import { TYPES } from '@shared/types';
import { Config } from '@infrastructure/config/Config';
import { Logger } from '@infrastructure/logging/Logger';

@injectable()
export class KafkaProducer {
  private kafka: Kafka;
  private producer: Producer;
  private connected: boolean = false;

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

    this.producer = this.kafka.producer();
  }

  async connect(): Promise<void> {
    if (this.connected) return;

    try {
      await this.producer.connect();
      this.connected = true;
      this.logger.info('Kafka producer connected');
    } catch (error) {
      this.logger.error('Failed to connect Kafka producer', error);
      throw error;
    }
  }

  async send(record: ProducerRecord): Promise<void> {
    if (!this.connected) {
      await this.connect();
    }

    try {
      await this.producer.send(record);
    } catch (error) {
      this.logger.error('Failed to send message to Kafka', error);
      throw error;
    }
  }

  async disconnect(): Promise<void> {
    if (!this.connected) return;

    try {
      await this.producer.disconnect();
      this.connected = false;
      this.logger.info('Kafka producer disconnected');
    } catch (error) {
      this.logger.error('Failed to disconnect Kafka producer', error);
    }
  }
}
