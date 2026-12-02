-- CreateTable
CREATE TABLE "worker_payouts" (
    "id" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "hourlyRate" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "amountReleased" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "updatedAt" TEXT NOT NULL,

    CONSTRAINT "worker_payouts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "worker_payouts_personId_key" ON "worker_payouts"("personId");
