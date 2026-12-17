-- Photographers choose which Drive photo is the cover of an event gallery.
ALTER TABLE "Event" ADD COLUMN "coverDriveFileId" TEXT;
