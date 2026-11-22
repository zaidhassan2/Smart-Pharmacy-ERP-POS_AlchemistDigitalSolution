-- AlterTable
ALTER TABLE "medicines" ADD COLUMN     "default_mrp" DECIMAL(14,2) NOT NULL DEFAULT 0,
ADD COLUMN     "default_purchase_price" DECIMAL(14,2) NOT NULL DEFAULT 0,
ADD COLUMN     "dosage" TEXT;
