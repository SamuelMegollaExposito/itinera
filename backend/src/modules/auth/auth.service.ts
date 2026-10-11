import { ConflictError, NotFoundError, UnauthorizedError } from '../../shared/errors/app-error';
import type { AccountDto } from '../users/user.entity';
import { toAccountDto } from '../users/user.entity';
import type { UserRepository } from '../users/user.repository';
import type { LoginInput, RegisterInput } from './auth.schemas';
import type { PasswordHasher } from './password-hasher';

/** Claims stored inside the JWT. `sub` (subject) is the user id. */
export interface TokenPayload {
  sub: string;
  username: string;
}

/** @description Port for issuing signed access tokens. */
export interface TokenIssuer {
  /** @returns A signed JWT containing `payload`. */
  issue(payload: TokenPayload): string;
}

/** Successful authentication result. */
export interface AuthResult {
  token: string;
  user: AccountDto;
}

/**
 * @description Authentication use cases: registration, login and session lookup.
 * Depends only on abstractions (repository, hasher, token issuer), which keeps
 * it free of HTTP and database details.
 */
export class AuthService {
  constructor(
    private readonly users: UserRepository,
    private readonly hasher: PasswordHasher,
    private readonly tokens: TokenIssuer,
  ) {}

  /**
   * @description Creates a new account and returns a session token.
   * @param input - Validated registration data (email/username already normalised).
   * @returns The access token and the created account.
   * @throws {ConflictError} `EMAIL_TAKEN` or `USERNAME_TAKEN` when the identifiers already exist.
   */
  async register(input: RegisterInput): Promise<AuthResult> {
    if (await this.users.findByEmail(input.email)) {
      throw new ConflictError('EMAIL_TAKEN', 'An account with this email already exists');
    }
    if (await this.users.findByUsername(input.username)) {
      throw new ConflictError('USERNAME_TAKEN', 'This username is already taken');
    }

    const passwordHash = await this.hasher.hash(input.password);
    const user = await this.users.create({
      email: input.email,
      username: input.username,
      displayName: input.displayName,
      passwordHash,
    });

    return this.buildResult(user.id, user.username, toAccountDto(user));
  }

  /**
   * @description Verifies credentials and returns a session token.
   * The same error is returned for an unknown email and a wrong password so
   * attackers cannot discover which emails are registered (user enumeration).
   * @param input - Validated login data.
   * @returns The access token and the account.
   * @throws {UnauthorizedError} When the credentials are invalid.
   */
  async login(input: LoginInput): Promise<AuthResult> {
    const user = await this.users.findByEmail(input.email);
    const valid = user ? await this.hasher.verify(input.password, user.passwordHash) : false;
    if (!user || !valid) {
      throw new UnauthorizedError('Invalid email or password');
    }
    return this.buildResult(user.id, user.username, toAccountDto(user));
  }

  /**
   * @description Resolves the account behind an authenticated request.
   * @param userId - The `sub` claim of a verified token.
   * @returns The account DTO.
   * @throws {NotFoundError} When the user was deleted after the token was issued.
   */
  async getAccount(userId: string): Promise<AccountDto> {
    const user = await this.users.findById(userId);
    if (!user) throw new NotFoundError('User');
    return toAccountDto(user);
  }

  private buildResult(id: string, username: string, user: AccountDto): AuthResult {
    return { token: this.tokens.issue({ sub: id, username }), user };
  }
}
