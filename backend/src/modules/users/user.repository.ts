import type { PrismaClient } from '@prisma/client';
import type { CreateUserData, User } from './user.entity';

/**
 * @description Persistence port for users (Dependency Inversion Principle):
 * services depend on this interface, not on Prisma, so they can be unit
 * tested with an in-memory implementation.
 */
export interface UserRepository {
  /** @returns The user with the given id, or `null`. */
  findById(id: string): Promise<User | null>;
  /** @returns The user with the given (lower-cased) email, or `null`. */
  findByEmail(email: string): Promise<User | null>;
  /** @returns The user with the given (lower-cased) username, or `null`. */
  findByUsername(username: string): Promise<User | null>;
  /**
   * @param data - Fields of the new user (password already hashed).
   * @returns The created user.
   */
  create(data: CreateUserData): Promise<User>;
}

/** @description PostgreSQL implementation of {@link UserRepository} backed by Prisma. */
export class PrismaUserRepository implements UserRepository {
  constructor(private readonly prisma: PrismaClient) {}

  findById(id: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { id } });
  }

  findByEmail(email: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { email } });
  }

  findByUsername(username: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { username } });
  }

  create(data: CreateUserData): Promise<User> {
    return this.prisma.user.create({ data });
  }
}
