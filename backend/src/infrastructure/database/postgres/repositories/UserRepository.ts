import { injectable, inject } from 'inversify';
import { v4 as uuidv4 } from 'uuid';
import { TYPES } from '@shared/types';
import { PostgresClient } from '@infrastructure/database/postgres/PostgresClient';
import { IUserRepository } from '@domain/repositories';
import { User } from '@domain/entities';

@injectable()
export class UserRepository implements IUserRepository {
  constructor(
    @inject(TYPES.PostgresClient) private db: PostgresClient
  ) {}

  async create(user: Omit<User, 'id' | 'createdAt' | 'updatedAt'>): Promise<User> {
    const query = `
      INSERT INTO users (id, username, email, password_hash, display_name, avatar_url)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING id, username, email, password_hash as "passwordHash", 
                display_name as "displayName", avatar_url as "avatarUrl",
                created_at as "createdAt", updated_at as "updatedAt"
    `;
    
    const id = uuidv4();
    const result = await this.db.queryOne<User>(query, [
      id,
      user.username,
      user.email,
      user.passwordHash,
      user.displayName,
      user.avatarUrl || null,
    ]);
    
    return result!;
  }

  async findById(id: string): Promise<User | null> {
    const query = `
      SELECT id, username, email, password_hash as "passwordHash", 
             display_name as "displayName", avatar_url as "avatarUrl",
             created_at as "createdAt", updated_at as "updatedAt"
      FROM users WHERE id = $1
    `;
    
    return this.db.queryOne<User>(query, [id]);
  }

  async findByEmail(email: string): Promise<User | null> {
    const query = `
      SELECT id, username, email, password_hash as "passwordHash", 
             display_name as "displayName", avatar_url as "avatarUrl",
             created_at as "createdAt", updated_at as "updatedAt"
      FROM users WHERE email = $1
    `;
    
    return this.db.queryOne<User>(query, [email]);
  }

  async findByUsername(username: string): Promise<User | null> {
    const query = `
      SELECT id, username, email, password_hash as "passwordHash", 
             display_name as "displayName", avatar_url as "avatarUrl",
             created_at as "createdAt", updated_at as "updatedAt"
      FROM users WHERE username = $1
    `;
    
    return this.db.queryOne<User>(query, [username]);
  }

  async update(id: string, data: Partial<User>): Promise<User> {
    const fields: string[] = [];
    const values: any[] = [];
    let paramCount = 1;

    if (data.displayName !== undefined) {
      fields.push(`display_name = $${paramCount++}`);
      values.push(data.displayName);
    }
    if (data.avatarUrl !== undefined) {
      fields.push(`avatar_url = $${paramCount++}`);
      values.push(data.avatarUrl);
    }
    if (data.passwordHash !== undefined) {
      fields.push(`password_hash = $${paramCount++}`);
      values.push(data.passwordHash);
    }

    values.push(id);

    const query = `
      UPDATE users 
      SET ${fields.join(', ')}
      WHERE id = $${paramCount}
      RETURNING id, username, email, password_hash as "passwordHash", 
                display_name as "displayName", avatar_url as "avatarUrl",
                created_at as "createdAt", updated_at as "updatedAt"
    `;

    const result = await this.db.queryOne<User>(query, values);
    return result!;
  }

  async findAll(): Promise<User[]> {
    const query = `
      SELECT id, username, email, password_hash as "passwordHash", 
             display_name as "displayName", avatar_url as "avatarUrl",
             created_at as "createdAt", updated_at as "updatedAt"
      FROM users
      ORDER BY username ASC
    `;
    
    return this.db.query<User>(query);
  }
}
