-- CreateTable
CREATE TABLE "medicine_identifiers" (
    "id" TEXT NOT NULL,
    "medicine_id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "source" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "medicine_identifiers_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "medicine_identifiers_value_key" ON "medicine_identifiers"("value");

-- CreateIndex
CREATE INDEX "medicine_identifiers_medicine_id_idx" ON "medicine_identifiers"("medicine_id");

-- AddForeignKey
ALTER TABLE "medicine_identifiers" ADD CONSTRAINT "medicine_identifiers_medicine_id_fkey" FOREIGN KEY ("medicine_id") REFERENCES "medicines"("id") ON DELETE CASCADE ON UPDATE CASCADE;
