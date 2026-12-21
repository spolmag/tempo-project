-- AlterTable
ALTER TABLE "inventory_serial_items" ADD COLUMN     "lotId" TEXT;

-- CreateTable
CREATE TABLE "inventory_lots" (
    "id" TEXT NOT NULL,
    "stockId" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "zoneId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "purpose" "StockPurpose" NOT NULL DEFAULT 'FOR_SALE',
    "lotCode" TEXT,
    "unitCost" DECIMAL(10,2) NOT NULL,
    "initialQty" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 0,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "inventory_lots_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "inventory_lots_stockId_receivedAt_idx" ON "inventory_lots"("stockId", "receivedAt");

-- CreateIndex
CREATE INDEX "inventory_lots_branchId_zoneId_productId_purpose_idx" ON "inventory_lots"("branchId", "zoneId", "productId", "purpose");

-- CreateIndex
CREATE INDEX "inventory_serial_items_lotId_idx" ON "inventory_serial_items"("lotId");

-- AddForeignKey
ALTER TABLE "inventory_lots" ADD CONSTRAINT "inventory_lots_stockId_fkey" FOREIGN KEY ("stockId") REFERENCES "inventory_stocks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_lots" ADD CONSTRAINT "inventory_lots_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_lots" ADD CONSTRAINT "inventory_lots_zoneId_fkey" FOREIGN KEY ("zoneId") REFERENCES "zones"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_lots" ADD CONSTRAINT "inventory_lots_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_serial_items" ADD CONSTRAINT "inventory_serial_items_lotId_fkey" FOREIGN KEY ("lotId") REFERENCES "inventory_lots"("id") ON DELETE SET NULL ON UPDATE CASCADE;
