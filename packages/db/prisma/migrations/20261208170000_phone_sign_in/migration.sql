-- AlterTable
ALTER TABLE "User" ADD COLUMN     "phoneNumber" TEXT,
ADD COLUMN     "phoneNumberVerified" BOOLEAN;

-- CreateTable
CREATE TABLE "PhoneCodeRequest" (
    "id" UUID NOT NULL,
    "phoneNumber" TEXT NOT NULL,
    "ip" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PhoneCodeRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PhoneCodeRequest_phoneNumber_createdAt_idx" ON "PhoneCodeRequest"("phoneNumber", "createdAt");

-- CreateIndex
CREATE INDEX "PhoneCodeRequest_ip_createdAt_idx" ON "PhoneCodeRequest"("ip", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "User_phoneNumber_key" ON "User"("phoneNumber");

