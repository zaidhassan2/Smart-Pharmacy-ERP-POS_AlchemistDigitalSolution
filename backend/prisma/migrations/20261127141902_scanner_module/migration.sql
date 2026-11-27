-- AlterTable
ALTER TABLE "medicine_batches" ADD COLUMN     "serial_number" TEXT;

-- AlterTable
ALTER TABLE "medicines" ADD COLUMN     "active_ingredient" TEXT,
ADD COLUMN     "gtin" TEXT,
ADD COLUMN     "registration_number" TEXT,
ADD COLUMN     "strength" TEXT;

-- CreateTable
CREATE TABLE "scan_events" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "symbology" TEXT,
    "raw_payload" TEXT NOT NULL,
    "gtin" TEXT,
    "parsed_fields" JSONB,
    "lookup_source" TEXT,
    "matched_medicine_id" TEXT,
    "medicine_id" TEXT,
    "batch_id" TEXT,
    "status" TEXT NOT NULL DEFAULT 'SCANNED',
    "error" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "confirmed_at" TIMESTAMP(3),

    CONSTRAINT "scan_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "scan_events_user_id_created_at_idx" ON "scan_events"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "scan_events_gtin_idx" ON "scan_events"("gtin");

-- CreateIndex
CREATE INDEX "medicines_gtin_idx" ON "medicines"("gtin");

-- AddForeignKey
ALTER TABLE "scan_events" ADD CONSTRAINT "scan_events_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scan_events" ADD CONSTRAINT "scan_events_matched_medicine_id_fkey" FOREIGN KEY ("matched_medicine_id") REFERENCES "medicines"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scan_events" ADD CONSTRAINT "scan_events_medicine_id_fkey" FOREIGN KEY ("medicine_id") REFERENCES "medicines"("id") ON DELETE SET NULL ON UPDATE CASCADE;
