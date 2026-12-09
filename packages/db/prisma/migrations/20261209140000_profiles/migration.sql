-- CreateEnum
CREATE TYPE "HorseBreed" AS ENUM ('PUREBRED_ARABIAN', 'ANGLO_ARAB', 'ARAB_BARB', 'BARB', 'SELLE_FRANCAIS', 'KWPN');

-- CreateEnum
CREATE TYPE "HorseSex" AS ENUM ('MARE', 'GELDING', 'STALLION');

-- CreateEnum
CREATE TYPE "HorseColour" AS ENUM ('GREY', 'BAY', 'DARK_BAY', 'CHESTNUT', 'BLACK');

-- AlterTable
ALTER TABLE "Horse" ADD COLUMN     "bornYear" INTEGER,
ADD COLUMN     "breed" "HorseBreed",
ADD COLUMN     "colour" "HorseColour",
ADD COLUMN     "discipline" "Discipline",
ADD COLUMN     "governorate" TEXT,
ADD COLUMN     "owner" JSONB,
ADD COLUMN     "sex" "HorseSex";

-- AlterTable
ALTER TABLE "Rider" ADD COLUMN     "bornYear" INTEGER,
ADD COLUMN     "governorate" TEXT;

