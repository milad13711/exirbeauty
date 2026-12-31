-- Money received on a voided invoice is owed back to the customer until it is returned.
CREATE TABLE "Refund" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "saleId" TEXT NOT NULL,
    "customerId" TEXT,
    "customerName" TEXT NOT NULL DEFAULT '',
    "amount" INTEGER NOT NULL,
    "fromAccountId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "paidDate" DATE,
    "method" "PayMethod",
    "paidAccountId" TEXT,
    CONSTRAINT "Refund_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Refund_tenantId_paidDate_idx" ON "Refund"("tenantId", "paidDate");
CREATE INDEX "Refund_saleId_idx" ON "Refund"("saleId");
ALTER TABLE "Refund" ADD CONSTRAINT "Refund_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "Sale"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Invoices voided before this: list their money as still owed, so nothing is lost silently.
INSERT INTO "Refund" ("id", "tenantId", "saleId", "customerId", "customerName", "amount", "fromAccountId", "createdAt")
SELECT 'rf_' || p."id", s."tenantId", s."id", s."customerId", s."customerName", p."amount", p."accountId", COALESCE(s."voidedAt", CURRENT_TIMESTAMP)
FROM "Sale" s JOIN "SalePayment" p ON p."saleId" = s."id"
WHERE s."status" = 'VOID' AND p."method" IN ('CASH', 'CARD', 'ONLINE');
