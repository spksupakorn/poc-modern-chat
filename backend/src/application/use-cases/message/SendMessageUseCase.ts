import { injectable, inject } from 'inversify';
import { TYPES } from '@shared/types';
import { MessageService } from '@application/services/MessageService';
import { MessageContentType } from '@domain/entities';

@injectable()
export class SendMessageUseCase {
  constructor(
    @inject(TYPES.MessageService) private messageService: MessageService
  ) {}

  async execute(data: {
    roomId: string;
    senderId: string;
    content: string;
    contentType: MessageContentType;
    replyToMessageId?: string;
  }) {
    return this.messageService.sendMessage(data);
  }
}
