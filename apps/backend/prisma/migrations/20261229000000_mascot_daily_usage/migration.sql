-- Aditiva. Rollback: DROP TABLE "mascot_daily_usage"; DROP INDEX "PatientSupportLog_userId_createdAt_idx";
CREATE TABLE "mascot_daily_usage" (
    "userRef" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "mascot_daily_usage_pkey" PRIMARY KEY ("userRef","day")
);

CREATE INDEX "PatientSupportLog_userId_createdAt_idx" ON "PatientSupportLog"("userId", "createdAt");
