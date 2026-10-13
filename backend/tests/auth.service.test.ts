import { beforeEach, describe, expect, it } from 'vitest';
import { AuthService } from '../src/modules/auth/auth.service';
import { ConflictError, UnauthorizedError } from '../src/shared/errors/app-error';
import { FakePasswordHasher, InMemoryUserRepository } from './helpers/in-memory-user.repository';

describe('AuthService', () => {
  let users: InMemoryUserRepository;
  let service: AuthService;

  const input = {
    email: 'ana@example.com',
    username: 'ana',
    password: 'Password123!',
    displayName: 'Ana Silva',
  };

  beforeEach(() => {
    users = new InMemoryUserRepository();
    service = new AuthService(users, new FakePasswordHasher(), {
      issue: (payload) => `token-for-${payload.sub}`,
    });
  });

  it('registers a user, hashes the password and returns a token', async () => {
    const result = await service.register(input);

    expect(result.user).toMatchObject({ email: input.email, username: input.username });
    expect(result.token).toBe(`token-for-${result.user.id}`);
    const stored = await users.findById(result.user.id);
    expect(stored?.passwordHash).toBe('hashed:Password123!');
    expect(result.user).not.toHaveProperty('passwordHash');
  });

  it('rejects a duplicated email', async () => {
    await service.register(input);
    await expect(service.register({ ...input, username: 'other' })).rejects.toBeInstanceOf(
      ConflictError,
    );
  });

  it('rejects a duplicated username', async () => {
    await service.register(input);
    await expect(service.register({ ...input, email: 'other@example.com' })).rejects.toMatchObject({
      code: 'USERNAME_TAKEN',
    });
  });

  it('logs in with valid credentials', async () => {
    await service.register(input);
    const result = await service.login({ email: input.email, password: input.password });
    expect(result.user.username).toBe('ana');
  });

  it('returns the same error for unknown email and wrong password', async () => {
    await service.register(input);
    const wrongPassword = service.login({ email: input.email, password: 'nope-nope' });
    const unknownEmail = service.login({ email: 'ghost@example.com', password: 'whatever' });

    await expect(wrongPassword).rejects.toBeInstanceOf(UnauthorizedError);
    await expect(unknownEmail).rejects.toThrow('Invalid email or password');
  });
});
