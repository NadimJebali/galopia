-- CreateEnum
CREATE TYPE "Discipline" AS ENUM ('ENDURANCE', 'SHOW_JUMPING', 'RACING');

-- CreateEnum
CREATE TYPE "EventStatus" AS ENUM ('ENTRIES_OPEN', 'START_LISTS_OUT', 'LIVE', 'FINISHED');

-- CreateTable
CREATE TABLE "Event" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "name" JSONB NOT NULL,
    "venue" JSONB NOT NULL,
    "governorate" TEXT NOT NULL,
    "discipline" "Discipline" NOT NULL,
    "level" JSONB NOT NULL,
    "detail" JSONB NOT NULL,
    "startsAt" TIMESTAMPTZ NOT NULL,
    "endsAt" TIMESTAMPTZ,
    "status" "EventStatus" NOT NULL,
    "isSample" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "Event_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Event_slug_key" ON "Event"("slug");

-- CreateIndex
CREATE INDEX "Event_startsAt_idx" ON "Event"("startsAt");
