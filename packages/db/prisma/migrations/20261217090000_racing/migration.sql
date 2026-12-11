-- CreateEnum
CREATE TYPE "Going" AS ENUM ('HEAVY', 'SOFT', 'GOOD_TO_SOFT', 'GOOD', 'GOOD_TO_FIRM', 'FIRM');

-- CreateEnum
CREATE TYPE "SilkPattern" AS ENUM ('PLAIN', 'HOOP', 'SASH', 'QUARTERS', 'STRIPES');

-- CreateEnum
CREATE TYPE "RaceOutcome" AS ENUM ('FINISHED', 'PULLED_UP', 'FELL', 'UNSEATED', 'BROUGHT_DOWN', 'REFUSED', 'DISQUALIFIED', 'NON_RUNNER');

-- CreateEnum
CREATE TYPE "Margin" AS ENUM ('DEAD_HEAT', 'NOSE', 'SHORT_HEAD', 'HEAD', 'SHORT_NECK', 'NECK', 'LENGTHS', 'DISTANCE');

-- AlterEnum
ALTER TYPE "ChangeSubject" ADD VALUE 'RACE_RESULT';

-- AlterTable
ALTER TABLE "Competition" ADD COLUMN     "distanceM" INTEGER,
ADD COLUMN     "going" "Going";

-- AlterTable
ALTER TABLE "Entry" ADD COLUMN     "draw" INTEGER,
ADD COLUMN     "rating" INTEGER,
ADD COLUMN     "silkColour" TEXT,
ADD COLUMN     "silkPattern" "SilkPattern",
ADD COLUMN     "silkSecondColour" TEXT,
ADD COLUMN     "trainer" TEXT,
ADD COLUMN     "weightKg" DOUBLE PRECISION;

-- CreateTable
CREATE TABLE "RaceResult" (
    "id" UUID NOT NULL,
    "competitionId" UUID NOT NULL,
    "entryId" UUID NOT NULL,
    "outcome" "RaceOutcome" NOT NULL,
    "finishOrder" INTEGER,
    "position" INTEGER,
    "margin" "Margin",
    "lengths" DOUBLE PRECISION,
    "timeCs" INTEGER,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "RaceResult_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "RaceResult_entryId_key" ON "RaceResult"("entryId");

-- CreateIndex
CREATE INDEX "RaceResult_competitionId_position_idx" ON "RaceResult"("competitionId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "RaceResult_competitionId_finishOrder_key" ON "RaceResult"("competitionId", "finishOrder");

-- CreateIndex
CREATE UNIQUE INDEX "Entry_competitionId_draw_key" ON "Entry"("competitionId", "draw");

-- AddForeignKey
ALTER TABLE "RaceResult" ADD CONSTRAINT "RaceResult_competitionId_fkey" FOREIGN KEY ("competitionId") REFERENCES "Competition"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RaceResult" ADD CONSTRAINT "RaceResult_entryId_fkey" FOREIGN KEY ("entryId") REFERENCES "Entry"("id") ON DELETE CASCADE ON UPDATE CASCADE;

