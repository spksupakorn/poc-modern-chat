import { injectable, inject } from 'inversify';
import { TYPES } from '@shared/types';
import { AuthService } from '@application/services/AuthService';

@injectable()
export class LoginUseCase {
  constructor(
    @inject(TYPES.AuthService) private authService: AuthService
  ) {}

  async execute(email: string, password: string) {
    const user = await this.authService.validateUser(email, password);
    if (!user) {
      throw new Error('Invalid credentials');
    }

    return {
      id: user.id,
      username: user.username,
      email: user.email,
      displayName: user.displayName,
      avatarUrl: user.avatarUrl,
    };
  }
}
