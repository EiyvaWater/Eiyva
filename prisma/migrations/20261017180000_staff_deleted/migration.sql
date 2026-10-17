-- AlterTable
ALTER TABLE "staff" ADD COLUMN     "deletedAt" TIMESTAMPTZ(3);

-- Видалений співробітник не може бути активним
ALTER TABLE "staff"
  ADD CONSTRAINT "staff_deleted_inactive" CHECK ("deletedAt" IS NULL OR NOT "isActive");
