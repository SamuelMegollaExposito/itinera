import { randomUUID } from 'node:crypto';
import type { CreateUserData, User } from '../../src/modules/users/user.entity';
import type { UserRepository } from '../../src/modules/users/user.repository';
import type { PasswordHasher } from '../../src/modules/auth/password-hasher';

/** @description Test double that stores users in a Map instead of PostgreSQL. */
export class InMemoryUserRepository implements UserRepository {
  readonly users = new Map<string, User>();

  async findById(id: string): Promise<User | null> {
    return this.users.get(id) ?? null;
  }

  async findByEmail(email: string): Promise<User | null> {
    return [...this.users.values()].find((user) => user.email === email) ?? null;
  }

  async findByUsername(username: string): Promise<User | null> {
    return [...this.users.values()].find((user) => user.username === username) ?? null;
  }

  async create(data: CreateUserData): Promise<User> {
    const now = new Date();
    const user: User = {
      id: randomUUID(),
      email: data.email,
      username: data.username,
      passwordHash: data.passwordHash,
      displayName: data.displayName,
      avatarUrl: data.avatarUrl ?? null,
      bio: data.bio ?? null,
      homeCity: data.homeCity ?? null,
      createdAt: now,
      updatedAt: now,
    };
    this.users.set(user.id, user);
    return user;
  }
}

/** @description Fast, deterministic hasher so tests do not pay bcrypt's cost. */
export class FakePasswordHasher implements PasswordHasher {
  async hash(plain: string): Promise<string> {
    return `hashed:${plain}`;
  }

  async verify(plain: string, hash: string): Promise<boolean> {
    return hash === `hashed:${plain}`;
  }
}
