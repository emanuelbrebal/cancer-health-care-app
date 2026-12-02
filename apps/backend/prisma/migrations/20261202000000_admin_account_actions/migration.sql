-- CreateEnum
CREATE TYPE "AdminActionType" AS ENUM ('SUSPEND', 'REACTIVATE', 'DELETE');

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "suspendedByAdmin" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "suspensionReason" VARCHAR(500);

-- CreateTable
CREATE TABLE "admin_action_logs" (
    "id" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "action" "AdminActionType" NOT NULL,
    "targetRef" TEXT NOT NULL,
    "reason" VARCHAR(500),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admin_action_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "admin_action_logs_targetRef_idx" ON "admin_action_logs"("targetRef");

-- CreateIndex
CREATE INDEX "admin_action_logs_createdAt_idx" ON "admin_action_logs"("createdAt");
