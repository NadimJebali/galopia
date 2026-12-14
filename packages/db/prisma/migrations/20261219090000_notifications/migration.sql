-- CreateEnum
CREATE TYPE "NotificationKind" AS ENUM ('GATE_PASSED', 'OUT', 'FINISHED', 'RESULTS', 'RESULTS_CORRECTED');

-- AlterTable
ALTER TABLE "Competition" ADD COLUMN     "resultsNotifiedAt" TIMESTAMPTZ;

-- CreateTable
CREATE TABLE "HorseMoment" (
    "id" UUID NOT NULL,
    "competitionId" UUID NOT NULL,
    "entryId" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HorseMoment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" UUID NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" "NotificationKind" NOT NULL,
    "competitionId" UUID NOT NULL,
    "entryId" UUID,
    "gateId" UUID,
    "reason" "OutReason",
    "position" INTEGER,
    "placings" JSONB,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NotificationSettings" (
    "userId" TEXT NOT NULL,
    "gatePassed" BOOLEAN NOT NULL DEFAULT true,
    "out" BOOLEAN NOT NULL DEFAULT true,
    "finished" BOOLEAN NOT NULL DEFAULT true,
    "results" BOOLEAN NOT NULL DEFAULT true,
    "readUpTo" TIMESTAMPTZ(3),

    CONSTRAINT "NotificationSettings_pkey" PRIMARY KEY ("userId")
);

-- CreateIndex
CREATE INDEX "HorseMoment_competitionId_idx" ON "HorseMoment"("competitionId");

-- CreateIndex
CREATE UNIQUE INDEX "HorseMoment_entryId_key_key" ON "HorseMoment"("entryId", "key");

-- CreateIndex
CREATE INDEX "Notification_userId_createdAt_id_idx" ON "Notification"("userId", "createdAt" DESC, "id" DESC);

-- AddForeignKey
ALTER TABLE "HorseMoment" ADD CONSTRAINT "HorseMoment_competitionId_fkey" FOREIGN KEY ("competitionId") REFERENCES "Competition"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HorseMoment" ADD CONSTRAINT "HorseMoment_entryId_fkey" FOREIGN KEY ("entryId") REFERENCES "Entry"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_competitionId_fkey" FOREIGN KEY ("competitionId") REFERENCES "Competition"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_entryId_fkey" FOREIGN KEY ("entryId") REFERENCES "Entry"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_gateId_fkey" FOREIGN KEY ("gateId") REFERENCES "Gate"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NotificationSettings" ADD CONSTRAINT "NotificationSettings_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Results already closed were announced, if at all, before notifications existed.
UPDATE "Competition" SET "resultsNotifiedAt" = "closedAt" WHERE status = 'CLOSED';
