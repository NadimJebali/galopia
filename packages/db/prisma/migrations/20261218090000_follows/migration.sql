-- CreateTable
CREATE TABLE "Follow" (
    "id" UUID NOT NULL,
    "userId" TEXT NOT NULL,
    "eventId" UUID,
    "horseId" UUID,
    "riderId" UUID,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Follow_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Follow_eventId_idx" ON "Follow"("eventId");

-- CreateIndex
CREATE INDEX "Follow_horseId_idx" ON "Follow"("horseId");

-- CreateIndex
CREATE INDEX "Follow_riderId_idx" ON "Follow"("riderId");

-- CreateIndex
CREATE UNIQUE INDEX "Follow_userId_eventId_key" ON "Follow"("userId", "eventId");

-- CreateIndex
CREATE UNIQUE INDEX "Follow_userId_horseId_key" ON "Follow"("userId", "horseId");

-- CreateIndex
CREATE UNIQUE INDEX "Follow_userId_riderId_key" ON "Follow"("userId", "riderId");

-- AddForeignKey
ALTER TABLE "Follow" ADD CONSTRAINT "Follow_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Follow" ADD CONSTRAINT "Follow_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Follow" ADD CONSTRAINT "Follow_horseId_fkey" FOREIGN KEY ("horseId") REFERENCES "Horse"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Follow" ADD CONSTRAINT "Follow_riderId_fkey" FOREIGN KEY ("riderId") REFERENCES "Rider"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- A follow is of exactly one thing.
ALTER TABLE "Follow" ADD CONSTRAINT "Follow_one_target" CHECK (num_nonnulls("eventId", "horseId", "riderId") = 1);
