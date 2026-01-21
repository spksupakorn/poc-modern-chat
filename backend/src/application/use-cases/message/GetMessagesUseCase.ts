import { injectable, inject } from 'inversify';
import { TYPES } from '@shared/types';
import { MessageService } from '@application/services/MessageService';

@injectable()
export class GetMessagesUseCase {
  constructor(
    @inject(TYPES.MessageService) private messageService: MessageService
  ) {}

  async execute(roomId: string, userId: string, limit: number = 50, offset?: string) {
    return this.messageService.getMessages(roomId, userId, limit, offset);
  }
}
