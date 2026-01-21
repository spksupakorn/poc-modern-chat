import { injectable, inject } from 'inversify';
import { TYPES } from '@shared/types';
import { KafkaProducer } from '@infrastructure/messaging/kafka/KafkaProducer';
import { Logger } from '@infrastructure/logging/Logger';

export interface PushNotification {
  userId: string;
  title: string;
  body: string;
  data?: Record<string, any>;
}

@injectable()
export class NotificationService {
  constructor(
    @inject(TYPES.KafkaProducer) private kafkaProducer: KafkaProducer,
    @inject(TYPES.Logger) private logger: Logger
  ) {}

  async sendPushNotification(notification: PushNotification): Promise<void> {
    try {
      await this.kafkaProducer.send({
        topic: 'push-notifications',
        messages: [{
          key: notification.userId,
          value: JSON.stringify(notification),
        }],
      });

      this.logger.info('Push notification queued', { userId: notification.userId });
    } catch (error) {
      this.logger.error('Failed to queue push notification', error);
      throw error;
    }
  }

  async sendOfflineMessage(userId: string, message: any): Promise<void> {
    const notification: PushNotification = {
      userId,
      title: 'New Message',
      body: message.content.substring(0, 100),
      data: {
        roomId: message.roomId,
        messageId: message.id,
        senderId: message.senderId,
      },
    };

    await this.sendPushNotification(notification);
  }
}
