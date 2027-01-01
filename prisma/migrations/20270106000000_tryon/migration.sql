-- Colours a salon offers in the camera try-on.
CREATE TABLE "TryOnShade" (
  "id" TEXT NOT NULL,
  "tenantId" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "color" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "TryOnShade_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "TryOnShade_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "TryOnShade_tenantId_kind_idx" ON "TryOnShade"("tenantId", "kind");
