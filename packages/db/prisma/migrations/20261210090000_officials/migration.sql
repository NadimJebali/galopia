-- CreateEnum
CREATE TYPE "AssignmentStatus" AS ENUM ('INVITED', 'ACCEPTED');

-- CreateTable
CREATE TABLE "OfficialAssignment" (
    "id" UUID NOT NULL,
    "competitionId" UUID NOT NULL,
    "gateId" UUID NOT NULL,
    "phoneNumber" TEXT NOT NULL,
    "status" "AssignmentStatus" NOT NULL DEFAULT 'INVITED',
    "userId" TEXT,
    "invitedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "acceptedAt" TIMESTAMPTZ,

    CONSTRAINT "OfficialAssignment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "OfficialAssignment_phoneNumber_idx" ON "OfficialAssignment"("phoneNumber");

-- CreateIndex
CREATE INDEX "OfficialAssignment_userId_idx" ON "OfficialAssignment"("userId");

-- CreateIndex
CREATE INDEX "OfficialAssignment_gateId_idx" ON "OfficialAssignment"("gateId");

-- CreateIndex
CREATE UNIQUE INDEX "OfficialAssignment_competitionId_phoneNumber_key" ON "OfficialAssignment"("competitionId", "phoneNumber");

-- AddForeignKey
ALTER TABLE "OfficialAssignment" ADD CONSTRAINT "OfficialAssignment_competitionId_fkey" FOREIGN KEY ("competitionId") REFERENCES "Competition"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OfficialAssignment" ADD CONSTRAINT "OfficialAssignment_gateId_fkey" FOREIGN KEY ("gateId") REFERENCES "Gate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OfficialAssignment" ADD CONSTRAINT "OfficialAssignment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
