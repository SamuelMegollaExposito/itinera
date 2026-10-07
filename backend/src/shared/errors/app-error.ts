/**
 * @description Base class for every expected (domain) error raised by the API.
 * The central error handler maps it to an HTTP response using `statusCode`
 * and `code`, so services never need to know about HTTP details.
 */
export class AppError extends Error {
  /**
   * @param statusCode - HTTP status code to return to the client.
   * @param code - Stable, machine readable error identifier (e.g. `EMAIL_TAKEN`).
   * @param message - Human readable description.
   * @param details - Optional structured payload (validation issues, etc.).
   */
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = new.target.name;
  }
}

/** 400 - The request payload is syntactically valid but semantically wrong. */
export class BadRequestError extends AppError {
  constructor(message = 'Bad request', details?: unknown) {
    super(400, 'BAD_REQUEST', message, details);
  }
}

/** 401 - Missing or invalid credentials. */
export class UnauthorizedError extends AppError {
  constructor(message = 'Authentication required') {
    super(401, 'UNAUTHORIZED', message);
  }
}

/** 403 - Authenticated, but not allowed to perform the action. */
export class ForbiddenError extends AppError {
  constructor(message = 'You do not have permission to perform this action') {
    super(403, 'FORBIDDEN', message);
  }
}

/** 404 - The requested resource does not exist (or is not visible to the caller). */
export class NotFoundError extends AppError {
  constructor(resource = 'Resource') {
    super(404, 'NOT_FOUND', `${resource} not found`);
  }
}

/** 409 - The request conflicts with the current state (duplicates, etc.). */
export class ConflictError extends AppError {
  constructor(code: string, message: string) {
    super(409, code, message);
  }
}
