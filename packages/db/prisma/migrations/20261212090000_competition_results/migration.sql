-- CreateEnum
CREATE TYPE "CompetitionStatus" AS ENUM ('SCHEDULED', 'LIVE', 'CLOSED');

-- CreateEnum
CREATE TYPE "EnduranceOutcome" AS ENUM ('FINISHED', 'OUT');

-- AlterTable
ALTER TABLE "Competition" ADD COLUMN     "closedAt" TIMESTAMPTZ,
ADD COLUMN     "startedAt" TIMESTAMPTZ,
ADD COLUMN     "status" "CompetitionStatus" NOT NULL DEFAULT 'SCHEDULED';

-- CreateTable
CREATE TABLE "EnduranceResult" (
    "id" UUID NOT NULL,
    "competitionId" UUID NOT NULL,
    "entryId" UUID NOT NULL,
    "position" INTEGER,
    "outcome" "EnduranceOutcome" NOT NULL,
    "reason" "OutReason",
    "distanceKm" DOUBLE PRECISION NOT NULL,
    "rideTimeMs" INTEGER,
    "averageSpeedKmh" DOUBLE PRECISION,

    CONSTRAINT "EnduranceResult_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "EnduranceResult_entryId_key" ON "EnduranceResult"("entryId");

-- CreateIndex
CREATE INDEX "EnduranceResult_competitionId_position_idx" ON "EnduranceResult"("competitionId", "position");

-- AddForeignKey
ALTER TABLE "EnduranceResult" ADD CONSTRAINT "EnduranceResult_competitionId_fkey" FOREIGN KEY ("competitionId") REFERENCES "Competition"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EnduranceResult" ADD CONSTRAINT "EnduranceResult_entryId_fkey" FOREIGN KEY ("entryId") REFERENCES "Entry"("id") ON DELETE CASCADE ON UPDATE CASCADE;

