import type { FastifyError, FastifyReply, FastifyRequest } from 'fastify';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
import { AppError } from './app-error';

/** Shape of every error body returned by the API. */
export interface ErrorResponseBody {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

/**
 * @description Centralised Fastify error handler. Translates known error types
 * into a consistent JSON envelope and hides internals for unexpected failures.
 * @param error - Error thrown by a route, hook or plugin.
 * @param request - Current request (used for logging).
 * @param reply - Reply used to send the error response.
 * @returns The reply, already sent.
 */
export function errorHandler(
  error: FastifyError | Error,
  request: FastifyRequest,
  reply: FastifyReply,
): FastifyReply {
  if (error instanceof AppError) {
    return reply.status(error.statusCode).send(toBody(error.code, error.message, error.details));
  }

  if (error instanceof ZodError) {
    return reply.status(400).send(
      toBody(
        'VALIDATION_ERROR',
        'Request validation failed',
        error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })),
      ),
    );
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    // P2002: unique constraint violated (e.g. two concurrent sign-ups with the same email).
    if (error.code === 'P2002') {
      return reply.status(409).send(toBody('CONFLICT', 'Resource already exists'));
    }
    // P2025: record to update/delete was not found (e.g. deleted concurrently).
    if (error.code === 'P2025') {
      return reply.status(404).send(toBody('NOT_FOUND', 'Resource not found'));
    }
  }

  const fastifyError = error as FastifyError;
  if (fastifyError.statusCode && fastifyError.statusCode < 500) {
    return reply
      .status(fastifyError.statusCode)
      .send(toBody(fastifyError.code ?? 'BAD_REQUEST', fastifyError.message));
  }

  request.log.error({ err: error }, 'Unhandled error');
  return reply.status(500).send(toBody('INTERNAL_SERVER_ERROR', 'Something went wrong'));
}

function toBody(code: string, message: string, details?: unknown): ErrorResponseBody {
  return { error: details === undefined ? { code, message } : { code, message, details } };
}
