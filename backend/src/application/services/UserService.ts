import { injectable, inject } from 'inversify';
import { TYPES } from '@shared/types';
import { IUserRepository } from '@domain/repositories';
import { User } from '@domain/entities';

@injectable()
export class UserService {
  constructor(
    @inject(TYPES.UserRepository) private userRepository: IUserRepository
  ) {}

  async getUserById(userId: string): Promise<User | null> {
    return this.userRepository.findById(userId);
  }

  async getUserByEmail(email: string): Promise<User | null> {
    return this.userRepository.findByEmail(email);
  }

  async getAllUsers(): Promise<User[]> {
    return this.userRepository.findAll();
  }

  async updateUser(userId: string, data: Partial<User>): Promise<User> {
    return this.userRepository.update(userId, data);
  }
}
