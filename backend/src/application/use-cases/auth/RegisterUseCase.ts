import { injectable, inject } from 'inversify';
import { TYPES } from '@shared/types';
import { AuthService } from '@application/services/AuthService';

@injectable()
export class RegisterUseCase {
  constructor(
    @inject(TYPES.AuthService) private authService: AuthService
  ) {}

  async execute(data: { username: string; email: string; password: string; displayName: string }) {
    const user = await this.authService.register(data);

    return {
      id: user.id,
      username: user.username,
      email: user.email,
      displayName: user.displayName,
      avatarUrl: user.avatarUrl,
    };
  }
}
