-- FEI Endurance result codes replace the first, shorter list. Existing values map to their
-- FEI equivalents; the old "OT" meant a late presentation, which the FEI disqualifies (DSQ-LP).
ALTER TYPE "OutReason" RENAME TO "OutReason_old";

CREATE TYPE "OutReason" AS ENUM ('FTQ_GA', 'FTQ_ME', 'FTQ_GA_ME', 'FTQ_MI', 'FTQ_SI_MUSCU', 'FTQ_SI_META', 'FTQ_CI', 'FTQ_SP', 'FTQ_OT', 'FTQ_FTC', 'RET', 'DSQ_LP', 'DSQ_HA', 'DSQ_HYPO', 'DSQ_UW', 'DSQ_HNP');

ALTER TABLE "GateRecord" ALTER COLUMN "reason" TYPE "OutReason" USING (
  CASE "reason"::text
    WHEN 'GA' THEN 'FTQ_GA'
    WHEN 'ME' THEN 'FTQ_ME'
    WHEN 'GA_ME' THEN 'FTQ_GA_ME'
    WHEN 'RET' THEN 'RET'
    WHEN 'FTC' THEN 'FTQ_FTC'
    WHEN 'OT' THEN 'DSQ_LP'
    WHEN 'DSQ' THEN 'DSQ_HNP'
  END
)::"OutReason";

ALTER TABLE "EnduranceResult" ALTER COLUMN "reason" TYPE "OutReason" USING (
  CASE "reason"::text
    WHEN 'GA' THEN 'FTQ_GA'
    WHEN 'ME' THEN 'FTQ_ME'
    WHEN 'GA_ME' THEN 'FTQ_GA_ME'
    WHEN 'RET' THEN 'RET'
    WHEN 'FTC' THEN 'FTQ_FTC'
    WHEN 'OT' THEN 'DSQ_LP'
    WHEN 'DSQ' THEN 'DSQ_HNP'
  END
)::"OutReason";

DROP TYPE "OutReason_old";

-- AlterTable
ALTER TABLE "Competition" ADD COLUMN     "finalPresentationMinutes" INTEGER NOT NULL DEFAULT 20,
ADD COLUMN     "maxSpeedKmh" DOUBLE PRECISION,
ADD COLUMN     "timeLimitMinutes" INTEGER;
