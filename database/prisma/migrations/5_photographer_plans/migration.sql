-- Photographer packages (Basic / Advanced / Luxury) in INR, custom-booking terms, and
-- the package or custom request recorded on each booking.
-- AlterTable
ALTER TABLE "Profile" ADD COLUMN     "customBookingNote" TEXT,
ADD COLUMN     "customMinPriceInr" INTEGER;

-- AlterTable
ALTER TABLE "Booking" ADD COLUMN     "packageDetails" JSONB,
ADD COLUMN     "planTier" TEXT,
ADD COLUMN     "priceInr" INTEGER;

-- CreateTable
CREATE TABLE "PhotographerPlan" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tier" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "priceInr" INTEGER,
    "description" TEXT,
    "coverageHours" INTEGER,
    "photos" INTEGER,
    "videos" INTEGER,
    "editedPhotos" INTEGER,
    "rawPhotos" INTEGER,
    "rawVideos" INTEGER,
    "deliveryDays" INTEGER,
    "extras" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PhotographerPlan_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PhotographerPlan_userId_tier_key" ON "PhotographerPlan"("userId", "tier");

-- AddForeignKey
ALTER TABLE "PhotographerPlan" ADD CONSTRAINT "PhotographerPlan_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

