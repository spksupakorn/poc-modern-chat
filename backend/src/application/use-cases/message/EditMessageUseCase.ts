import { injectable, inject } from 'inversify';
import { TYPES } from '@shared/types';
import { MessageService } from '@application/services/MessageService';
import { MessageContentType } from '@domain/entities';

@injectable()
export class EditMessageUseCase {
  constructor(
    @inject(TYPES.MessageService) private messageService: MessageService
  ) {}

  async execute(messageId: string, userId: string, content: string, contentType: MessageContentType) {
    return this.messageService.editMessage(messageId, userId, content, contentType);
  }
}
