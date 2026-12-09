-- CreateEnum
CREATE TYPE "GateKind" AS ENUM ('CHECKPOINT', 'VET_GATE', 'FINISH');

-- AlterTable
ALTER TABLE "Competition" ADD COLUMN     "heartRateLimit" INTEGER NOT NULL DEFAULT 64,
ADD COLUMN     "presentationMinutes" INTEGER NOT NULL DEFAULT 15;

-- CreateTable
CREATE TABLE "Loop" (
    "id" UUID NOT NULL,
    "competitionId" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "distanceKm" DOUBLE PRECISION NOT NULL,
    "restMinutes" INTEGER NOT NULL,

    CONSTRAINT "Loop_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Gate" (
    "id" UUID NOT NULL,
    "competitionId" UUID NOT NULL,
    "kind" "GateKind" NOT NULL,
    "distanceKm" DOUBLE PRECISION NOT NULL,
    "loopId" UUID,

    CONSTRAINT "Gate_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Loop_competitionId_position_idx" ON "Loop"("competitionId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "Gate_loopId_key" ON "Gate"("loopId");

-- CreateIndex
CREATE INDEX "Gate_competitionId_distanceKm_idx" ON "Gate"("competitionId", "distanceKm");

-- AddForeignKey
ALTER TABLE "Loop" ADD CONSTRAINT "Loop_competitionId_fkey" FOREIGN KEY ("competitionId") REFERENCES "Competition"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Gate" ADD CONSTRAINT "Gate_competitionId_fkey" FOREIGN KEY ("competitionId") REFERENCES "Competition"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Gate" ADD CONSTRAINT "Gate_loopId_fkey" FOREIGN KEY ("loopId") REFERENCES "Loop"("id") ON DELETE CASCADE ON UPDATE CASCADE;

