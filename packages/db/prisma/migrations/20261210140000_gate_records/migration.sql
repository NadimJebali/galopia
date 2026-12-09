-- CreateEnum
CREATE TYPE "GateRecordKind" AS ENUM ('ARRIVAL', 'PRESENTATION', 'HEART_RATE', 'RESULT', 'DEPARTURE');

-- CreateEnum
CREATE TYPE "GateResult" AS ENUM ('PASS', 'OUT');

-- CreateEnum
CREATE TYPE "OutReason" AS ENUM ('GA', 'ME', 'GA_ME', 'RET', 'FTC', 'OT', 'DSQ');

-- CreateTable
CREATE TABLE "GateRecord" (
    "id" UUID NOT NULL,
    "competitionId" UUID NOT NULL,
    "gateId" UUID NOT NULL,
    "entryId" UUID NOT NULL,
    "kind" "GateRecordKind" NOT NULL,
    "officialTime" TIMESTAMPTZ(3) NOT NULL,
    "deviceTime" TIMESTAMPTZ(3) NOT NULL,
    "clockOffsetMs" INTEGER NOT NULL,
    "handTyped" BOOLEAN NOT NULL DEFAULT false,
    "heartRate" INTEGER,
    "result" "GateResult",
    "reason" "OutReason",
    "recordedById" TEXT NOT NULL,
    "receivedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GateRecord_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "GateRecord_competitionId_officialTime_idx" ON "GateRecord"("competitionId", "officialTime");

-- CreateIndex
CREATE INDEX "GateRecord_entryId_idx" ON "GateRecord"("entryId");

-- AddForeignKey
ALTER TABLE "GateRecord" ADD CONSTRAINT "GateRecord_competitionId_fkey" FOREIGN KEY ("competitionId") REFERENCES "Competition"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GateRecord" ADD CONSTRAINT "GateRecord_gateId_fkey" FOREIGN KEY ("gateId") REFERENCES "Gate"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GateRecord" ADD CONSTRAINT "GateRecord_entryId_fkey" FOREIGN KEY ("entryId") REFERENCES "Entry"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GateRecord" ADD CONSTRAINT "GateRecord_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

