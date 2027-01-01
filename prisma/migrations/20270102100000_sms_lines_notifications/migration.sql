-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "PaymentKind" ADD VALUE 'PANEL_TOPUP';
ALTER TYPE "PaymentKind" ADD VALUE 'SMS_NUMBER';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "SmsKind" ADD VALUE 'GIFT';
ALTER TYPE "SmsKind" ADD VALUE 'BOOKING_ALERT';
ALTER TYPE "SmsKind" ADD VALUE 'CUSTOM';

-- AlterTable
ALTER TABLE "SmsAccount" ADD COLUMN     "autoLine" TEXT NOT NULL DEFAULT 'VIP',
ADD COLUMN     "dedicatedNumber" TEXT,
ADD COLUMN     "manualLine" TEXT NOT NULL DEFAULT 'VIP',
ADD COLUMN     "panelKeyEnc" TEXT,
ADD COLUMN     "panelNote" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "panelRequestedAt" TIMESTAMP(3),
ADD COLUMN     "panelStatus" TEXT NOT NULL DEFAULT 'NONE';

-- AlterTable
ALTER TABLE "SmsMessage" ADD COLUMN     "line" TEXT NOT NULL DEFAULT 'VIP',
ADD COLUMN     "viaPanel" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "SmsScenario" ADD COLUMN     "pendingTemplate" TEXT,
ADD COLUMN     "reviewNote" TEXT NOT NULL DEFAULT '';

-- CreateTable
CREATE TABLE "SmsCustomScenario" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "trigger" TEXT NOT NULL,
    "offset" INTEGER NOT NULL,
    "template" TEXT,
    "pendingTemplate" TEXT,
    "reviewNote" TEXT NOT NULL DEFAULT '',
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SmsCustomScenario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SmsPanelOrder" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "paymentId" TEXT NOT NULL,
    "paid" INTEGER NOT NULL,
    "credit" INTEGER NOT NULL,
    "transferredAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SmsPanelOrder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SmsNumberRequest" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "digits" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'REQUESTED',
    "offers" JSONB NOT NULL DEFAULT '[]',
    "number" TEXT,
    "price" INTEGER NOT NULL DEFAULT 0,
    "note" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SmsNumberRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SmsNumberDoc" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SmsNumberDoc_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "userId" TEXT,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "href" TEXT NOT NULL DEFAULT '',
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PushSubscription" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "endpoint" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PushSubscription_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SmsCustomScenario_tenantId_idx" ON "SmsCustomScenario"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "SmsPanelOrder_paymentId_key" ON "SmsPanelOrder"("paymentId");

-- CreateIndex
CREATE INDEX "SmsPanelOrder_tenantId_idx" ON "SmsPanelOrder"("tenantId");

-- CreateIndex
CREATE INDEX "SmsNumberRequest_tenantId_idx" ON "SmsNumberRequest"("tenantId");

-- CreateIndex
CREATE INDEX "SmsNumberDoc_requestId_idx" ON "SmsNumberDoc"("requestId");

-- CreateIndex
CREATE INDEX "Notification_tenantId_createdAt_idx" ON "Notification"("tenantId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "PushSubscription_endpoint_key" ON "PushSubscription"("endpoint");

-- CreateIndex
CREATE INDEX "PushSubscription_tenantId_userId_idx" ON "PushSubscription"("tenantId", "userId");

-- AddForeignKey
ALTER TABLE "SmsNumberDoc" ADD CONSTRAINT "SmsNumberDoc_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "SmsNumberRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Payouts of a staff member's share
ALTER TABLE "Expense" ADD COLUMN "payeeStaffId" TEXT;
