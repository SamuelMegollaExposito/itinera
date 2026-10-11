/**
 * @description Domain representation of a user as stored in the database.
 * Contains the password hash, so it must never be sent to clients directly.
 */
export interface User {
  id: string;
  email: string;
  username: string;
  passwordHash: string;
  displayName: string;
  avatarUrl: string | null;
  bio: string | null;
  homeCity: string | null;
  createdAt: Date;
  updatedAt: Date;
}

/** Data required to persist a new user. */
export interface CreateUserData {
  email: string;
  username: string;
  passwordHash: string;
  displayName: string;
  avatarUrl?: string | null;
  bio?: string | null;
  homeCity?: string | null;
}

/** Safe DTO for the authenticated user viewing their own account. */
export interface AccountDto {
  id: string;
  email: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  bio: string | null;
  homeCity: string | null;
  createdAt: string;
}

/**
 * @description Maps a {@link User} entity to an {@link AccountDto},
 * stripping sensitive fields such as the password hash.
 * @param user - Domain user.
 * @returns Serializable account DTO.
 */
export function toAccountDto(user: User): AccountDto {
  return {
    id: user.id,
    email: user.email,
    username: user.username,
    displayName: user.displayName,
    avatarUrl: user.avatarUrl,
    bio: user.bio,
    homeCity: user.homeCity,
    createdAt: user.createdAt.toISOString(),
  };
}
