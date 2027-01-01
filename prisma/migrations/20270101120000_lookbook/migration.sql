CREATE TABLE "ServiceStyle" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "serviceId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "mediaId" TEXT NOT NULL,
    "priceDelta" INTEGER NOT NULL DEFAULT 0,
    "durationDelta" INTEGER NOT NULL DEFAULT 0,
    "archivedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ServiceStyle_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ServiceStyle_tenantId_serviceId_idx" ON "ServiceStyle"("tenantId", "serviceId");

CREATE TABLE "AppointmentStyle" (
    "appointmentId" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "title" TEXT NOT NULL DEFAULT '',
    "priceDelta" INTEGER NOT NULL DEFAULT 0,
    "mediaId" TEXT,
    "imageId" TEXT,
    "link" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AppointmentStyle_pkey" PRIMARY KEY ("appointmentId")
);
CREATE INDEX "AppointmentStyle_tenantId_idx" ON "AppointmentStyle"("tenantId");

CREATE TABLE "BookingImage" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "BookingImage_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "BookingImage_tenantId_createdAt_idx" ON "BookingImage"("tenantId", "createdAt");
