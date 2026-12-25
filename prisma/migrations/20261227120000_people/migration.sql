-- AlterEnum
ALTER TYPE "SmsKind" ADD VALUE 'OCCASION';

-- CreateTable
CREATE TABLE "StaffProfile" (
    "staffId" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "birthDate" DATE,
    "startDate" DATE,
    "instagram" TEXT NOT NULL DEFAULT '',
    "nationalId" TEXT NOT NULL DEFAULT '',
    "emergencyPhone" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "StaffProfile_pkey" PRIMARY KEY ("staffId")
);

-- CreateTable
CREATE TABLE "StaffDocument" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "staffId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StaffDocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StaffContract" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "staffId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "hash" TEXT NOT NULL,
    "ownerName" TEXT NOT NULL,
    "signedName" TEXT,
    "signature" TEXT,
    "signedAt" TIMESTAMP(3),
    "signedIp" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StaffContract_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Occasion" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "jm" INTEGER NOT NULL,
    "jd" INTEGER NOT NULL,
    "jy" INTEGER,
    "color" TEXT NOT NULL DEFAULT '',
    "smsOwner" BOOLEAN NOT NULL DEFAULT false,
    "smsStaff" BOOLEAN NOT NULL DEFAULT false,
    "smsCustomers" BOOLEAN NOT NULL DEFAULT false,
    "message" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "Occasion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PeopleConfig" (
    "tenantId" TEXT NOT NULL,
    "birthdayStaff" BOOLEAN NOT NULL DEFAULT false,
    "birthdayOwner" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "PeopleConfig_pkey" PRIMARY KEY ("tenantId")
);

-- CreateIndex
CREATE INDEX "StaffProfile_tenantId_idx" ON "StaffProfile"("tenantId");

-- CreateIndex
CREATE INDEX "StaffDocument_tenantId_staffId_idx" ON "StaffDocument"("tenantId", "staffId");

-- CreateIndex
CREATE INDEX "StaffContract_tenantId_staffId_idx" ON "StaffContract"("tenantId", "staffId");

-- CreateIndex
CREATE INDEX "Occasion_tenantId_idx" ON "Occasion"("tenantId");

