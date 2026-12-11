-- CreateEnum
CREATE TYPE "ChangeSubject" AS ENUM ('EVENT', 'COMPETITION', 'ENTRY', 'GATE_RECORD');

-- CreateEnum
CREATE TYPE "ChangeAction" AS ENUM ('CREATED', 'UPDATED', 'CORRECTED', 'STARTED', 'CLOSED', 'REOPENED');

-- AlterTable
ALTER TABLE "GateRecord" ADD COLUMN     "note" TEXT,
ADD COLUMN     "supersedesId" UUID,
ADD COLUMN     "void" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "Change" (
    "id" UUID NOT NULL,
    "eventId" UUID NOT NULL,
    "at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actorId" TEXT NOT NULL,
    "subject" "ChangeSubject" NOT NULL,
    "subjectId" UUID NOT NULL,
    "action" "ChangeAction" NOT NULL,
    "before" JSONB,
    "after" JSONB,

    CONSTRAINT "Change_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Change_eventId_at_idx" ON "Change"("eventId", "at");

-- CreateIndex
CREATE UNIQUE INDEX "GateRecord_supersedesId_key" ON "GateRecord"("supersedesId");

-- AddForeignKey
ALTER TABLE "GateRecord" ADD CONSTRAINT "GateRecord_supersedesId_fkey" FOREIGN KEY ("supersedesId") REFERENCES "GateRecord"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Change" ADD CONSTRAINT "Change_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Change" ADD CONSTRAINT "Change_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

