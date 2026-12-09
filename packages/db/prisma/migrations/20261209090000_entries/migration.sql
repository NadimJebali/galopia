-- CreateEnum
CREATE TYPE "EntryStatus" AS ENUM ('ENTERED', 'WITHDRAWN');

-- CreateTable
CREATE TABLE "Club" (
    "id" UUID NOT NULL,
    "name" JSONB NOT NULL,
    "nameKey" TEXT NOT NULL,
    "isSample" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "Club_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Rider" (
    "id" UUID NOT NULL,
    "name" JSONB NOT NULL,
    "nameKey" TEXT NOT NULL,
    "feiId" TEXT,
    "licence" TEXT,
    "clubId" UUID,
    "isSample" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "Rider_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Horse" (
    "id" UUID NOT NULL,
    "name" JSONB NOT NULL,
    "nameKey" TEXT NOT NULL,
    "feiId" TEXT,
    "passport" TEXT,
    "clubId" UUID,
    "isSample" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "Horse_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Entry" (
    "id" UUID NOT NULL,
    "competitionId" UUID NOT NULL,
    "bib" INTEGER,
    "riderId" UUID NOT NULL,
    "horseId" UUID NOT NULL,
    "clubId" UUID,
    "status" "EntryStatus" NOT NULL DEFAULT 'ENTERED',
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Entry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Club_nameKey_key" ON "Club"("nameKey");

-- CreateIndex
CREATE UNIQUE INDEX "Rider_feiId_key" ON "Rider"("feiId");

-- CreateIndex
CREATE UNIQUE INDEX "Rider_licence_key" ON "Rider"("licence");

-- CreateIndex
CREATE INDEX "Rider_nameKey_idx" ON "Rider"("nameKey");

-- CreateIndex
CREATE UNIQUE INDEX "Horse_feiId_key" ON "Horse"("feiId");

-- CreateIndex
CREATE UNIQUE INDEX "Horse_passport_key" ON "Horse"("passport");

-- CreateIndex
CREATE INDEX "Horse_nameKey_idx" ON "Horse"("nameKey");

-- CreateIndex
CREATE UNIQUE INDEX "Entry_competitionId_bib_key" ON "Entry"("competitionId", "bib");

-- CreateIndex
CREATE UNIQUE INDEX "Entry_competitionId_riderId_key" ON "Entry"("competitionId", "riderId");

-- CreateIndex
CREATE UNIQUE INDEX "Entry_competitionId_horseId_key" ON "Entry"("competitionId", "horseId");

-- AddForeignKey
ALTER TABLE "Rider" ADD CONSTRAINT "Rider_clubId_fkey" FOREIGN KEY ("clubId") REFERENCES "Club"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Horse" ADD CONSTRAINT "Horse_clubId_fkey" FOREIGN KEY ("clubId") REFERENCES "Club"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Entry" ADD CONSTRAINT "Entry_competitionId_fkey" FOREIGN KEY ("competitionId") REFERENCES "Competition"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Entry" ADD CONSTRAINT "Entry_riderId_fkey" FOREIGN KEY ("riderId") REFERENCES "Rider"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Entry" ADD CONSTRAINT "Entry_horseId_fkey" FOREIGN KEY ("horseId") REFERENCES "Horse"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Entry" ADD CONSTRAINT "Entry_clubId_fkey" FOREIGN KEY ("clubId") REFERENCES "Club"("id") ON DELETE SET NULL ON UPDATE CASCADE;

