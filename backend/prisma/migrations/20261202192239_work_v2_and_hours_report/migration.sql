-- CreateTable
CREATE TABLE "work_assignments_v2" (
    "id" TEXT NOT NULL,
    "siteId" TEXT NOT NULL,
    "siteName" TEXT NOT NULL DEFAULT '',
    "collectorId" TEXT NOT NULL,
    "collectorName" TEXT NOT NULL DEFAULT '',
    "createdAt" TEXT NOT NULL,
    "updatedAt" TEXT NOT NULL,

    CONSTRAINT "work_assignments_v2_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "work_tasks_v2" (
    "id" TEXT NOT NULL,
    "assignmentId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "task" TEXT NOT NULL,
    "createdAt" TEXT NOT NULL,

    CONSTRAINT "work_tasks_v2_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hours_report_rows" (
    "id" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "itemCode" TEXT NOT NULL DEFAULT '',
    "itemName" TEXT NOT NULL DEFAULT '',
    "personId" TEXT NOT NULL,
    "personName" TEXT NOT NULL DEFAULT '',
    "hoursCollected" DOUBLE PRECISION,
    "hoursApproved" DOUBLE PRECISION,
    "approvedAt" TEXT,
    "approvedBy" TEXT,
    "createdAt" TEXT NOT NULL,
    "updatedAt" TEXT NOT NULL,

    CONSTRAINT "hours_report_rows_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "hours_report_rows_date_itemId_personId_key" ON "hours_report_rows"("date", "itemId", "personId");

-- AddForeignKey
ALTER TABLE "work_tasks_v2" ADD CONSTRAINT "work_tasks_v2_assignmentId_fkey" FOREIGN KEY ("assignmentId") REFERENCES "work_assignments_v2"("id") ON DELETE CASCADE ON UPDATE CASCADE;
