-- CreateEnum
CREATE TYPE "FenceType" AS ENUM ('VERTICAL', 'OXER', 'TRIPLE_BAR', 'WATER');

-- CreateEnum
CREATE TYPE "JumpingRoundKind" AS ENUM ('ROUND_1', 'JUMP_OFF');

-- CreateEnum
CREATE TYPE "JumpingOutcome" AS ENUM ('COMPLETED', 'ELIMINATED', 'RETIRED', 'WITHDRAWN');

-- CreateEnum
CREATE TYPE "EliminationReason" AS ENUM ('FALL', 'SECOND_DISOBEDIENCE', 'TIME_LIMIT', 'WRONG_COURSE', 'OTHER');

-- AlterEnum
ALTER TYPE "ChangeAction" ADD VALUE 'DELETED';

-- AlterEnum
ALTER TYPE "ChangeSubject" ADD VALUE 'JUMPING_ROUND';

-- AlterTable
ALTER TABLE "Competition" ADD COLUMN     "arenaLengthM" INTEGER NOT NULL DEFAULT 80,
ADD COLUMN     "arenaWidthM" INTEGER NOT NULL DEFAULT 60,
ADD COLUMN     "jumpOffTimeAllowedS" INTEGER,
ADD COLUMN     "timeAllowedS" INTEGER;

-- AlterTable
ALTER TABLE "Entry" ADD COLUMN     "startOrder" INTEGER;

-- CreateTable
CREATE TABLE "Fence" (
    "id" UUID NOT NULL,
    "competitionId" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "number" TEXT NOT NULL,
    "type" "FenceType" NOT NULL,
    "inJumpOff" BOOLEAN NOT NULL DEFAULT false,
    "x" DOUBLE PRECISION,
    "y" DOUBLE PRECISION,
    "angle" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "Fence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JumpingRound" (
    "id" UUID NOT NULL,
    "competitionId" UUID NOT NULL,
    "entryId" UUID NOT NULL,
    "round" "JumpingRoundKind" NOT NULL,
    "outcome" "JumpingOutcome" NOT NULL,
    "reason" "EliminationReason",
    "knocked" UUID[],
    "disobediences" INTEGER NOT NULL DEFAULT 0,
    "timeCs" INTEGER,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "JumpingRound_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JumpingResult" (
    "id" UUID NOT NULL,
    "competitionId" UUID NOT NULL,
    "entryId" UUID NOT NULL,
    "position" INTEGER,
    "outcome" "JumpingOutcome" NOT NULL,
    "penalties" INTEGER,
    "timeCs" INTEGER,
    "jumpOff" BOOLEAN NOT NULL,

    CONSTRAINT "JumpingResult_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Fence_competitionId_position_idx" ON "Fence"("competitionId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "Fence_competitionId_number_key" ON "Fence"("competitionId", "number");

-- CreateIndex
CREATE INDEX "JumpingRound_competitionId_idx" ON "JumpingRound"("competitionId");

-- CreateIndex
CREATE UNIQUE INDEX "JumpingRound_entryId_round_key" ON "JumpingRound"("entryId", "round");

-- CreateIndex
CREATE UNIQUE INDEX "JumpingResult_entryId_key" ON "JumpingResult"("entryId");

-- CreateIndex
CREATE INDEX "JumpingResult_competitionId_position_idx" ON "JumpingResult"("competitionId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "Entry_competitionId_startOrder_key" ON "Entry"("competitionId", "startOrder");

-- AddForeignKey
ALTER TABLE "Fence" ADD CONSTRAINT "Fence_competitionId_fkey" FOREIGN KEY ("competitionId") REFERENCES "Competition"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JumpingRound" ADD CONSTRAINT "JumpingRound_competitionId_fkey" FOREIGN KEY ("competitionId") REFERENCES "Competition"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JumpingRound" ADD CONSTRAINT "JumpingRound_entryId_fkey" FOREIGN KEY ("entryId") REFERENCES "Entry"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JumpingResult" ADD CONSTRAINT "JumpingResult_competitionId_fkey" FOREIGN KEY ("competitionId") REFERENCES "Competition"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JumpingResult" ADD CONSTRAINT "JumpingResult_entryId_fkey" FOREIGN KEY ("entryId") REFERENCES "Entry"("id") ON DELETE CASCADE ON UPDATE CASCADE;

