-- AlterTable
ALTER TABLE "hours_report_rows" ADD COLUMN     "hoursEasy" DOUBLE PRECISION,
ADD COLUMN     "hoursHard" DOUBLE PRECISION,
ADD COLUMN     "hoursMedium" DOUBLE PRECISION,
ADD COLUMN     "hoursRaw" DOUBLE PRECISION,
ADD COLUMN     "hoursUploaded" DOUBLE PRECISION;

-- AlterTable
ALTER TABLE "worker_payouts" ADD COLUMN     "amountReleasedApproved" DOUBLE PRECISION NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "approved_pay_rates" (
    "id" TEXT NOT NULL DEFAULT 'global',
    "easyRate" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "mediumRate" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "hardRate" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "updatedAt" TEXT NOT NULL,

    CONSTRAINT "approved_pay_rates_pkey" PRIMARY KEY ("id")
);
