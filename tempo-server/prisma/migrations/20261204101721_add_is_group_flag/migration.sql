-- AlterTable
ALTER TABLE "courses" ADD COLUMN     "is_group" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "products" ADD COLUMN     "is_group" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "zones" ADD COLUMN     "is_group" BOOLEAN NOT NULL DEFAULT false;
