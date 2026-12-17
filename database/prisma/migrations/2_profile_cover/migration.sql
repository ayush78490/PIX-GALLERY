-- Photographers can choose a photo from their Drive portfolio as the profile background.
ALTER TABLE "Profile" ADD COLUMN "coverDriveFileId" TEXT;
