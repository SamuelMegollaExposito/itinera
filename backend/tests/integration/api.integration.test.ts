import { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app';
import { BcryptPasswordHasher } from '../../src/modules/auth/password-hasher';
import { deepCopyTrip } from '../../src/modules/trips/fork.service';
import { InMemoryCache } from '../../src/shared/cache/cache';

const databaseUrl = process.env.TEST_DATABASE_URL;

/**
 * End-to-end API tests against a real PostgreSQL database (transactions,
 * constraints and cascades cannot be faked faithfully).
 * Run with: TEST_DATABASE_URL=postgresql://... npm test
 */
describe.skipIf(!databaseUrl)('API integration (PostgreSQL)', () => {
  let app: FastifyInstance;
  let prisma: PrismaClient;
  const tokens: Record<string, string> = {};

  const api = () => request(app.server);
  const auth = (user: string) => ({ Authorization: `Bearer ${tokens[user]}` });

  /** Shared state built up by the ordered tests below. */
  const state = {
    tripId: '',
    dayIds: [] as string[],
    activityIds: [] as string[],
    forkId: '',
  };

  beforeAll(async () => {
    prisma = new PrismaClient({ datasources: { db: { url: databaseUrl } } });
    app = await buildApp({
      env: {
        NODE_ENV: 'test',
        JWT_SECRET: 'integration-secret-that-is-long-enough',
        JWT_EXPIRES_IN: '1h',
        CORS_ORIGIN: 'http://localhost:5173',
      },
      prisma,
      cache: new InMemoryCache(),
      passwordHasher: new BcryptPasswordHasher(4),
    });
    await app.ready();

    for (const name of ['ana', 'ben', 'cleo', 'dan']) {
      const response = await api()
        .post('/api/auth/register')
        .send({
          email: `${name}@test.dev`,
          username: name,
          password: 'Password123!',
          displayName: name.toUpperCase(),
        });
      tokens[name] = response.body.token;
    }
  });

  afterAll(async () => {
    await app?.close();
    await prisma?.$disconnect();
  });

  describe('trip planner', () => {
    it('creates a private trip with empty days owned by the creator', async () => {
      const response = await api()
        .post('/api/trips')
        .set(auth('ana'))
        .send({
          title: 'Porto Weekend',
          destination: 'Porto',
          country: 'Portugal',
          coverImageUrl: 'https://images.unsplash.com/photo-1555881400-74d7acaacd8b',
          targetBudget: 500,
          dayCount: 3,
          tags: ['City', 'Food'],
        });

      expect(response.status).toBe(201);
      expect(response.body).toMatchObject({
        visibility: 'PRIVATE',
        durationDays: 3,
        tags: ['city', 'food'],
        viewer: { role: 'OWNER', canEdit: true, canManage: true },
      });
      expect(response.body.days.map((d: { dayNumber: number }) => d.dayNumber)).toEqual([1, 2, 3]);
      state.tripId = response.body.id;
      state.dayIds = response.body.days.map((d: { id: string }) => d.id);
    });

    it('hides a private trip from strangers and anonymous users (404)', async () => {
      expect((await api().get(`/api/trips/${state.tripId}`).set(auth('ben'))).status).toBe(404);
      expect((await api().get(`/api/trips/${state.tripId}`)).status).toBe(404);
    });

    it('adds activities and keeps the aggregates in sync', async () => {
      const [day1] = state.dayIds;
      const activities = [
        { title: 'Flight', category: 'FLIGHTS', estimatedCost: 300, actualCost: 340 },
        { title: 'Hotel', category: 'ACCOMMODATION', estimatedCost: 200 },
        { title: 'Francesinha', category: 'FOOD', estimatedCost: 15.5, startTime: '20:00' },
      ];
      for (const activity of activities) {
        const response = await api()
          .post(`/api/trips/${state.tripId}/days/${day1}/activities`)
          .set(auth('ana'))
          .send({ ...activity, latitude: 41.1496, longitude: -8.611 });
        expect(response.status).toBe(201);
        state.activityIds.push(response.body.id);
      }

      const trip = await api().get(`/api/trips/${state.tripId}`).set(auth('ana'));
      expect(trip.body.estimatedTotal).toBe(515.5);
      expect(trip.body.days[0].activities.map((a: { position: number }) => a.position)).toEqual([
        0, 1, 2,
      ]);
    });

    it('rejects an activity whose end time is before its start time', async () => {
      const response = await api()
        .post(`/api/trips/${state.tripId}/days/${state.dayIds[0]}/activities`)
        .set(auth('ana'))
        .send({
          title: 'Bad',
          category: 'FOOD',
          latitude: 0,
          longitude: 0,
          startTime: '18:00',
          endTime: '17:00',
        });
      expect(response.status).toBe(400);
    });

    it('computes the budget summary with alerts', async () => {
      const response = await api().get(`/api/trips/${state.tripId}/budget`).set(auth('ana'));
      expect(response.status).toBe(200);
      expect(response.body.status).toBe('OVER_BUDGET');
      expect(response.body.totals).toMatchObject({
        estimated: 515.5,
        actual: 340,
        projected: 555.5,
      });
      expect(response.body.alerts.map((a: { code: string }) => a.code)).toEqual([
        'OVER_BUDGET',
        'CATEGORY_OVERRUN',
      ]);
    });

    it('persists a drag & drop reorder and validates the id list', async () => {
      const reversed = [...state.activityIds].reverse();
      const response = await api()
        .put(`/api/trips/${state.tripId}/days/${state.dayIds[0]}/activities/order`)
        .set(auth('ana'))
        .send({ activityIds: reversed });
      expect(response.status).toBe(200);
      expect(response.body.map((a: { id: string }) => a.id)).toEqual(reversed);

      const incomplete = await api()
        .put(`/api/trips/${state.tripId}/days/${state.dayIds[0]}/activities/order`)
        .set(auth('ana'))
        .send({ activityIds: reversed.slice(1) });
      expect(incomplete.status).toBe(400);
    });

    it('moves an activity to another day and compacts both days', async () => {
      const [first] = state.activityIds; // currently last on day 1
      const response = await api()
        .post(`/api/trips/${state.tripId}/activities/${first}/move`)
        .set(auth('ana'))
        .send({ targetDayId: state.dayIds[1], position: 99 });
      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({ dayId: state.dayIds[1], position: 0 });

      const trip = await api().get(`/api/trips/${state.tripId}`).set(auth('ana'));
      expect(trip.body.days[0].activities.map((a: { position: number }) => a.position)).toEqual([
        0, 1,
      ]);
      expect(trip.body.days[1].activities).toHaveLength(1);
    });

    it('deletes a day and renumbers the following ones', async () => {
      const response = await api()
        .delete(`/api/trips/${state.tripId}/days/${state.dayIds[0]}`)
        .set(auth('ana'));
      expect(response.status).toBe(204);

      const trip = await api().get(`/api/trips/${state.tripId}`).set(auth('ana'));
      expect(trip.body.days.map((d: { dayNumber: number }) => d.dayNumber)).toEqual([1, 2]);
      expect(trip.body.durationDays).toBe(2);
      expect(trip.body.estimatedTotal).toBe(300);
      state.dayIds = trip.body.days.map((d: { id: string }) => d.id);
    });
  });

  describe('collaboration and permissions', () => {
    it('lets the owner invite an editor and a viewer', async () => {
      const editor = await api()
        .post(`/api/trips/${state.tripId}/collaborators`)
        .set(auth('ana'))
        .send({ username: 'ben', role: 'EDITOR' });
      const viewer = await api()
        .post(`/api/trips/${state.tripId}/collaborators`)
        .set(auth('ana'))
        .send({ username: 'cleo', role: 'VIEWER' });
      expect(editor.status).toBe(201);
      expect(viewer.status).toBe(201);

      const duplicate = await api()
        .post(`/api/trips/${state.tripId}/collaborators`)
        .set(auth('ana'))
        .send({ username: 'ben', role: 'VIEWER' });
      expect(duplicate.status).toBe(409);
    });

    it('allows editors to edit the itinerary but not to manage the trip', async () => {
      const add = await api()
        .post(`/api/trips/${state.tripId}/days`)
        .set(auth('ben'))
        .send({ title: 'Douro Valley' });
      expect(add.status).toBe(201);

      const publish = await api()
        .patch(`/api/trips/${state.tripId}`)
        .set(auth('ben'))
        .send({ visibility: 'PUBLIC' });
      expect(publish.status).toBe(403);

      const invite = await api()
        .post(`/api/trips/${state.tripId}/collaborators`)
        .set(auth('ben'))
        .send({ username: 'dan', role: 'VIEWER' });
      expect(invite.status).toBe(403);
    });

    it('lets viewers read but not write', async () => {
      expect((await api().get(`/api/trips/${state.tripId}`).set(auth('cleo'))).status).toBe(200);
      const write = await api()
        .patch(`/api/trips/${state.tripId}`)
        .set(auth('cleo'))
        .send({ title: 'Hacked' });
      expect(write.status).toBe(403);
    });

    it('lists the trip under "my trips" for collaborators with their role', async () => {
      const response = await api().get('/api/trips/mine').set(auth('ben'));
      expect(response.body.items).toEqual([
        expect.objectContaining({ id: state.tripId, role: 'EDITOR' }),
      ]);
    });
  });

  describe('social layer and feeds', () => {
    it('publishes the trip and shows it in the explore feed with filters', async () => {
      const publish = await api()
        .patch(`/api/trips/${state.tripId}`)
        .set(auth('ana'))
        .send({ visibility: 'PUBLIC' });
      expect(publish.status).toBe(200);

      const match = await api().get('/api/feed/explore').query({ q: 'porto', minDays: 2 });
      expect(match.body.items.map((t: { id: string }) => t.id)).toEqual([state.tripId]);

      const noMatch = await api().get('/api/feed/explore').query({ q: 'porto', minDays: 5 });
      expect(noMatch.body.items).toEqual([]);
    });

    it('reflects updates immediately despite the feed cache', async () => {
      await api().get('/api/feed/explore'); // warm the cache
      await api()
        .patch(`/api/trips/${state.tripId}`)
        .set(auth('ana'))
        .send({ title: 'Porto & Douro' });
      const response = await api().get('/api/feed/explore');
      expect(response.body.items[0].title).toBe('Porto & Douro');
    });

    it('makes likes idempotent and keeps the counter exact', async () => {
      await api().post(`/api/trips/${state.tripId}/like`).set(auth('dan'));
      const second = await api().post(`/api/trips/${state.tripId}/like`).set(auth('dan'));
      expect(second.body).toEqual({ liked: true, likesCount: 1 });

      const feed = await api().get('/api/feed/explore').set(auth('dan'));
      expect(feed.body.items[0].viewer).toEqual({ liked: true, favorited: false });

      const unlike = await api().delete(`/api/trips/${state.tripId}/like`).set(auth('dan'));
      expect(unlike.body).toEqual({ liked: false, likesCount: 0 });
    });

    it('saves favourites', async () => {
      await api().post(`/api/trips/${state.tripId}/favorite`).set(auth('dan'));
      const response = await api().get('/api/users/me/favorites').set(auth('dan'));
      expect(response.body.items.map((t: { id: string }) => t.id)).toEqual([state.tripId]);
    });

    it('handles comments and their counter', async () => {
      const created = await api()
        .post(`/api/trips/${state.tripId}/comments`)
        .set(auth('dan'))
        .send({ body: 'Great plan!' });
      expect(created.status).toBe(201);

      const forbidden = await api()
        .delete(`/api/trips/${state.tripId}/comments/${created.body.id}`)
        .set(auth('cleo'));
      expect(forbidden.status).toBe(403);

      const list = await api().get(`/api/trips/${state.tripId}/comments`);
      expect(list.body.items).toHaveLength(1);
      expect(
        (await prisma.trip.findUniqueOrThrow({ where: { id: state.tripId } })).commentsCount,
      ).toBe(1);

      // The trip owner can moderate.
      const removed = await api()
        .delete(`/api/trips/${state.tripId}/comments/${created.body.id}`)
        .set(auth('ana'));
      expect(removed.status).toBe(204);
    });

    it('follows users and builds the following feed', async () => {
      expect((await api().post('/api/users/dan/follow').set(auth('dan'))).status).toBe(400);

      const follow = await api().post('/api/users/ana/follow').set(auth('dan'));
      expect(follow.body).toEqual({ following: true, followersCount: 1 });

      const feed = await api().get('/api/feed/following').set(auth('dan'));
      expect(feed.body.items.map((t: { id: string }) => t.id)).toEqual([state.tripId]);

      const profile = await api().get('/api/users/ana').set(auth('dan'));
      expect(profile.body).toMatchObject({
        stats: { followers: 1, following: 0, publishedTrips: 1 },
        viewer: { isSelf: false, isFollowing: true },
      });
    });

    it('paginates the explore feed with a cursor without duplicates', async () => {
      for (const n of [1, 2, 3]) {
        await api()
          .post('/api/trips')
          .set(auth('cleo'))
          .send({
            title: `Cleo trip ${n}`,
            destination: 'Madrid',
            country: 'Spain',
            coverImageUrl: 'https://images.unsplash.com/photo-1539037116277-4db20889f2d4',
            targetBudget: 100,
            visibility: 'PUBLIC',
          });
      }
      const seen: string[] = [];
      let cursor: string | undefined;
      do {
        const page = await api().get('/api/feed/explore').query({ limit: 2, cursor });
        seen.push(...page.body.items.map((t: { id: string }) => t.id));
        cursor = page.body.nextCursor ?? undefined;
      } while (cursor);

      expect(seen).toHaveLength(4);
      expect(new Set(seen).size).toBe(4);
    });
  });

  describe('fork (ACID transaction)', () => {
    it('deep-copies a public trip into the forker account', async () => {
      const response = await api()
        .post(`/api/trips/${state.tripId}/fork`)
        .set(auth('ben'))
        .send({ title: "Ben's Porto" });
      expect(response.status).toBe(201);

      const source = await api().get(`/api/trips/${state.tripId}`);
      expect(response.body).toMatchObject({
        title: "Ben's Porto",
        visibility: 'PRIVATE',
        owner: { username: 'ben' },
        originalAuthor: { username: 'ana' },
        forkedFrom: { id: state.tripId },
        durationDays: source.body.durationDays,
        estimatedTotal: source.body.estimatedTotal,
        likesCount: 0,
        viewer: { role: 'OWNER' },
      });
      const allActivities = response.body.days.flatMap(
        (d: { activities: { actualCost: number | null }[] }) => d.activities,
      );
      expect(allActivities.length).toBeGreaterThan(0);
      expect(allActivities.every((a: { actualCost: number | null }) => a.actualCost === null)).toBe(
        true,
      );
      expect(source.body.forksCount).toBe(1);
      state.forkId = response.body.id;
    });

    it('keeps the original author across a fork of a fork', async () => {
      await api()
        .patch(`/api/trips/${state.forkId}`)
        .set(auth('ben'))
        .send({ visibility: 'PUBLIC' });
      const response = await api().post(`/api/trips/${state.forkId}/fork`).set(auth('dan'));
      expect(response.body.originalAuthor.username).toBe('ana');
      expect(response.body.forkedFrom.id).toBe(state.forkId);
    });

    it('refuses to fork your own trip', async () => {
      const response = await api().post(`/api/trips/${state.tripId}/fork`).set(auth('ana'));
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('CANNOT_FORK_OWN_TRIP');
    });

    it('rolls back every row when the transaction fails half-way', async () => {
      const ben = await prisma.user.findUniqueOrThrow({ where: { username: 'ben' } });
      const countRows = () =>
        Promise.all([prisma.trip.count(), prisma.tripDay.count(), prisma.activity.count()]);
      const before = await countRows();

      await expect(
        prisma.$transaction(async (tx) => {
          await deepCopyTrip(tx, state.tripId, ben.id);
          throw new Error('Simulated crash after copying');
        }),
      ).rejects.toThrow('Simulated crash');

      expect(await countRows()).toEqual(before);
    });
  });
});
