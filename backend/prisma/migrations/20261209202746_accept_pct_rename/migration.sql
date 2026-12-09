/*
  Warnings:

  - You are about to drop the column `easyRejectPct` on the `approved_pay_rates` table. All the data in the column will be lost.
  - You are about to drop the column `hardRejectPct` on the `approved_pay_rates` table. All the data in the column will be lost.
  - You are about to drop the column `mediumRejectPct` on the `approved_pay_rates` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "approved_pay_rates" DROP COLUMN "easyRejectPct",
DROP COLUMN "hardRejectPct",
DROP COLUMN "mediumRejectPct",
ADD COLUMN     "easyAcceptPct" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "hardAcceptPct" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "mediumAcceptPct" DOUBLE PRECISION NOT NULL DEFAULT 0;
