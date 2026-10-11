import bcrypt from 'bcryptjs';

/** @description Port for one-way password hashing. */
export interface PasswordHasher {
  /** @returns A salted hash of `plain`. */
  hash(plain: string): Promise<string>;
  /** @returns `true` when `plain` matches `hash`. */
  verify(plain: string, hash: string): Promise<boolean>;
}

/**
 * @description bcrypt implementation of {@link PasswordHasher}.
 * The cost factor doubles the work per increment; 10 is a sensible default
 * for an API (~60-100 ms per hash) and can be lowered in tests.
 */
export class BcryptPasswordHasher implements PasswordHasher {
  constructor(private readonly rounds = 10) {}

  hash(plain: string): Promise<string> {
    return bcrypt.hash(plain, this.rounds);
  }

  verify(plain: string, hash: string): Promise<boolean> {
    return bcrypt.compare(plain, hash);
  }
}
