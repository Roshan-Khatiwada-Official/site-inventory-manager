-- AlterTable
ALTER TABLE "approved_pay_rates" ADD COLUMN     "vendorRate" DOUBLE PRECISION NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "worker_payouts" ADD COLUMN     "subtractRejected" BOOLEAN NOT NULL DEFAULT false;
