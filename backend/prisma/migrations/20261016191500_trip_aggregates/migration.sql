-- AlterTable
ALTER TABLE "trips" ADD COLUMN     "duration_days" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "estimated_total" DECIMAL(10,2) NOT NULL DEFAULT 0;

-- CreateIndex
CREATE INDEX "trips_visibility_likes_count_idx" ON "trips"("visibility", "likes_count" DESC);

-- Backfill the denormalised aggregates for trips created before this migration.
UPDATE "trips" t
SET "duration_days" = (SELECT COUNT(*) FROM "trip_days" d WHERE d."trip_id" = t."id"),
    "estimated_total" = COALESCE((
      SELECT SUM(a."estimated_cost")
      FROM "activities" a
      JOIN "trip_days" d ON d."id" = a."day_id"
      WHERE d."trip_id" = t."id"
    ), 0);
