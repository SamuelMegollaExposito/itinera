import type { FastifyInstance } from 'fastify';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { buildApp } from '../src/app';
import { InMemoryCache } from '../src/shared/cache/cache';
import { FakePasswordHasher, InMemoryUserRepository } from './helpers/in-memory-user.repository';

describe('Auth routes', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildApp({
      env: {
        NODE_ENV: 'test',
        JWT_SECRET: 'test-secret-that-is-long-enough-123456',
        JWT_EXPIRES_IN: '1h',
        CORS_ORIGIN: 'http://localhost:5173',
      },
      // Prisma connects lazily: this client is never used because auth runs on the fake repository.
      prisma: new PrismaClient({
        datasources: { db: { url: 'postgresql://u:p@localhost:1/none' } },
      }),
      cache: new InMemoryCache(),
      userRepository: new InMemoryUserRepository(),
      passwordHasher: new FakePasswordHasher(),
      healthProbes: { database: async () => true },
    });
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  const credentials = {
    email: 'Leo@Example.com',
    username: 'Leo_Travels',
    password: 'Password123!',
    displayName: 'Leo Park',
  };

  it('GET /api/health reports the probes', async () => {
    const response = await request(app.server).get('/api/health');
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok', services: { database: 'up' } });
  });

  it('POST /api/auth/register creates an account and normalises identifiers', async () => {
    const response = await request(app.server).post('/api/auth/register').send(credentials);

    expect(response.status).toBe(201);
    expect(response.body.token).toEqual(expect.any(String));
    expect(response.body.user).toMatchObject({ email: 'leo@example.com', username: 'leo_travels' });
  });

  it('POST /api/auth/register returns 409 for a duplicated email', async () => {
    const response = await request(app.server).post('/api/auth/register').send(credentials);
    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('EMAIL_TAKEN');
  });

  it('POST /api/auth/register returns 400 with validation details', async () => {
    const response = await request(app.server)
      .post('/api/auth/register')
      .send({ email: 'not-an-email', username: 'x', password: 'short', displayName: '' });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details.length).toBeGreaterThanOrEqual(4);
  });

  it('POST /api/auth/login + GET /api/auth/me round-trip', async () => {
    const login = await request(app.server)
      .post('/api/auth/login')
      .send({ email: credentials.email, password: credentials.password });
    expect(login.status).toBe(200);

    const me = await request(app.server)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${login.body.token}`);
    expect(me.status).toBe(200);
    expect(me.body.user.username).toBe('leo_travels');
  });

  it('GET /api/auth/me rejects requests without a valid token', async () => {
    const missing = await request(app.server).get('/api/auth/me');
    const forged = await request(app.server)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer not.a.valid.token');

    expect(missing.status).toBe(401);
    expect(forged.status).toBe(401);
    expect(forged.body.error.code).toBe('UNAUTHORIZED');
  });
});
