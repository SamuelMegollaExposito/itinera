import { PrismaClient } from '@prisma/client';
import type { Prisma } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { deepCopyTrip } from '../../modules/trips/fork.service';
import { refreshTripAggregates } from '../../modules/trips/trip-aggregates';
import {
  DEMO_PASSWORD,
  seedComments,
  seedFavorites,
  seedFollows,
  seedForks,
  seedLikes,
  seedTrips,
  seedUsers,
} from './seed-data';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * @description Populates an empty database with demo users, trips, social graph and interactions.
 *
 * Behaviour:
 * - If users already exist and `--reset` is not passed, it exits without touching data
 *   (safe to run on every container start).
 * - With `--reset`, it wipes all tables first.
 *
 * @param prisma - Prisma client connected to the target database.
 * @param options - `reset` wipes existing data before seeding.
 * @returns `true` when data was inserted, `false` when skipped.
 */
export async function seed(prisma: PrismaClient, options: { reset: boolean }): Promise<boolean> {
  if (!options.reset && (await prisma.user.count()) > 0) {
    console.info('[seed] Database already contains data - skipping.');
    return false;
  }

  await prisma.$transaction(
    async (tx) => {
      if (options.reset) await wipe(tx);

      // 1. Users (one bcrypt hash shared by all demo accounts keeps the seed fast).
      const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
      const userIds = new Map<string, string>();
      for (const user of seedUsers) {
        const created = await tx.user.create({ data: { ...user, passwordHash } });
        userIds.set(user.username, created.id);
      }
      const userId = (username: string): string => mustGet(userIds, username, 'user');

      // 2. Social graph.
      await tx.follow.createMany({
        data: seedFollows.map(([follower, following]) => ({
          followerId: userId(follower),
          followingId: userId(following),
        })),
      });

      // 3. Trips with nested days and activities (one nested write per trip).
      const tripIds = new Map<string, string>();
      for (const [index, trip] of seedTrips.entries()) {
        const ownerId = userId(trip.owner);
        const created = await tx.trip.create({
          data: {
            ownerId,
            // Stagger publication dates (2 days apart) so the feed has a natural order.
            createdAt: new Date(Date.now() - (seedTrips.length - index + 1) * 2 * DAY_MS),
            title: trip.title,
            summary: trip.summary,
            destination: trip.destination,
            country: trip.country,
            coverImageUrl: trip.coverImageUrl,
            startDate: new Date(trip.startDate),
            targetBudget: trip.targetBudget,
            visibility: trip.visibility,
            tags: trip.tags,
            collaborators: {
              create: [
                { userId: ownerId, role: 'OWNER' },
                ...(trip.collaborators ?? []).map((c) => ({
                  userId: userId(c.username),
                  role: c.role,
                })),
              ],
            },
            days: {
              create: trip.days.map((day, dayIndex) => ({
                dayNumber: dayIndex + 1,
                title: day.title,
                notes: day.notes,
                activities: {
                  create: day.activities.map((activity, position) => ({ ...activity, position })),
                },
              })),
            },
          },
        });
        await refreshTripAggregates(tx, created.id);
        tripIds.set(trip.key, created.id);
      }
      const tripId = (key: string): string => mustGet(tripIds, key, 'trip');

      // 4. Forks: same deep-copy routine as the API's fork use case.
      for (const [forker, sourceKey, title] of seedForks) {
        await deepCopyTrip(tx, tripId(sourceKey), userId(forker), { title, visibility: 'PUBLIC' });
      }

      // 5. Likes, favourites and comments + denormalised counters.
      await tx.like.createMany({
        data: seedLikes.map(([user, trip]) => ({ userId: userId(user), tripId: tripId(trip) })),
      });
      await tx.favorite.createMany({
        data: seedFavorites.map(([user, trip]) => ({ userId: userId(user), tripId: tripId(trip) })),
      });
      for (const [index, comment] of seedComments.entries()) {
        await tx.comment.create({
          data: {
            authorId: userId(comment.author),
            tripId: tripId(comment.trip),
            body: comment.body,
            // Spread comments over time so they render in a natural order.
            createdAt: new Date(Date.now() - (seedComments.length - index) * 3_600_000),
          },
        });
      }
      for (const id of tripIds.values()) {
        const [likesCount, commentsCount] = await Promise.all([
          tx.like.count({ where: { tripId: id } }),
          tx.comment.count({ where: { tripId: id } }),
        ]);
        await tx.trip.update({ where: { id }, data: { likesCount, commentsCount } });
      }
    },
    { timeout: 60_000 },
  );

  console.info(
    `[seed] Inserted ${seedUsers.length} users and ${seedTrips.length + seedForks.length} trips.`,
  );
  return true;
}

/** Deletes all rows, children first, to respect foreign keys. */
async function wipe(tx: Prisma.TransactionClient): Promise<void> {
  await tx.comment.deleteMany();
  await tx.like.deleteMany();
  await tx.favorite.deleteMany();
  await tx.activity.deleteMany();
  await tx.tripDay.deleteMany();
  await tx.tripCollaborator.deleteMany();
  await tx.trip.deleteMany();
  await tx.follow.deleteMany();
  await tx.user.deleteMany();
}

function mustGet(map: Map<string, string>, key: string, kind: string): string {
  const value = map.get(key);
  if (!value) throw new Error(`[seed] Unknown ${kind} "${key}"`);
  return value;
}

// Run only when executed directly (`tsx .../seed.ts` or `node dist/.../seed.js`).
if (require.main === module) {
  const prisma = new PrismaClient();
  seed(prisma, { reset: process.argv.includes('--reset') })
    .catch((error: unknown) => {
      console.error('[seed] Failed:', error);
      process.exitCode = 1;
    })
    .finally(() => void prisma.$disconnect());
}
