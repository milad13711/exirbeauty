-- Cash boxes and bank accounts, so every payment says where the money landed.
CREATE TYPE "AccountKind" AS ENUM ('CASHBOX', 'BANK', 'PERSONAL');

CREATE TABLE "FinAccount" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "kind" "AccountKind" NOT NULL,
    "name" TEXT NOT NULL,
    "staffId" TEXT,
    "cardLast4" TEXT NOT NULL DEFAULT '',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "FinAccount_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "FinAccount_tenantId_idx" ON "FinAccount"("tenantId");

ALTER TABLE "SalePayment" ADD COLUMN "accountId" TEXT;
ALTER TABLE "DebtPayment" ADD COLUMN "accountId" TEXT;
ALTER TABLE "Expense" ADD COLUMN "accountId" TEXT;
