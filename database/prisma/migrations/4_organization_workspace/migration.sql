-- Event companies ("organization" role): public workspace, facilities, instruments,
-- workflow, pricing plans, and photographer hiring via invites.
-- AlterTable
ALTER TABLE "Organization" ADD COLUMN     "city" TEXT,
ADD COLUMN     "contactEmail" TEXT,
ADD COLUMN     "contactPhone" TEXT,
ADD COLUMN     "coverDriveFileId" TEXT,
ADD COLUMN     "description" TEXT,
ADD COLUMN     "eventTypes" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "foundedYear" INTEGER,
ADD COLUMN     "logo" TEXT,
ADD COLUMN     "portfolioDriveFolderId" TEXT,
ADD COLUMN     "tagline" TEXT,
ADD COLUMN     "visibility" TEXT NOT NULL DEFAULT 'public';

-- AlterTable
ALTER TABLE "PhotographerOrganization" ADD COLUMN     "message" TEXT,
ADD COLUMN     "status" TEXT NOT NULL DEFAULT 'active',
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- CreateTable
CREATE TABLE "OrgFacility" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "OrgFacility_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrgEquipment" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT,
    "description" TEXT,
    "quantity" INTEGER,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "OrgEquipment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrgWorkflowStep" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "duration" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "OrgWorkflowStep_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrgPricingPlan" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "price" TEXT,
    "priceUnit" TEXT,
    "description" TEXT,
    "features" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "highlighted" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "OrgPricingPlan_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "OrgFacility_organizationId_idx" ON "OrgFacility"("organizationId");

-- CreateIndex
CREATE INDEX "OrgEquipment_organizationId_idx" ON "OrgEquipment"("organizationId");

-- CreateIndex
CREATE INDEX "OrgWorkflowStep_organizationId_idx" ON "OrgWorkflowStep"("organizationId");

-- CreateIndex
CREATE INDEX "OrgPricingPlan_organizationId_idx" ON "OrgPricingPlan"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "PhotographerOrganization_photographerUserId_organizationId_key" ON "PhotographerOrganization"("photographerUserId", "organizationId");

-- AddForeignKey
ALTER TABLE "OrgFacility" ADD CONSTRAINT "OrgFacility_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrgEquipment" ADD CONSTRAINT "OrgEquipment_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrgWorkflowStep" ADD CONSTRAINT "OrgWorkflowStep_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrgPricingPlan" ADD CONSTRAINT "OrgPricingPlan_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

