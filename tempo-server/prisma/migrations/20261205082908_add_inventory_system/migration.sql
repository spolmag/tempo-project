-- CreateEnum
CREATE TYPE "SerialTrackingMode" AS ENUM ('NONE', 'AT_SALE', 'ALWAYS');

-- CreateEnum
CREATE TYPE "StockPurpose" AS ENUM ('FOR_SALE', 'EQUIPMENT');

-- CreateEnum
CREATE TYPE "SerialItemStatus" AS ENUM ('IN_STOCK', 'IN_TRANSIT', 'SOLD', 'WRITTEN_OFF');

-- CreateEnum
CREATE TYPE "MovementType" AS ENUM ('RECEIVE', 'INTERNAL_MOVE', 'TRANSFER_OUT', 'TRANSFER_IN', 'SALE', 'ADJUSTMENT');

-- CreateEnum
CREATE TYPE "TransferRequestStatus" AS ENUM ('PENDING_APPROVAL', 'APPROVED', 'COMPLETED', 'REJECTED', 'CANCELLED');

-- AlterTable
ALTER TABLE "products" ADD COLUMN     "serialTracking" "SerialTrackingMode" NOT NULL DEFAULT 'NONE';

-- CreateTable
CREATE TABLE "inventory_stocks" (
    "id" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "zoneId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "purpose" "StockPurpose" NOT NULL DEFAULT 'FOR_SALE',
    "quantity" INTEGER NOT NULL DEFAULT 0,
    "reservedQty" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "inventory_stocks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inventory_serial_items" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "serialNumber" TEXT NOT NULL,
    "status" "SerialItemStatus" NOT NULL DEFAULT 'IN_STOCK',
    "purpose" "StockPurpose" NOT NULL DEFAULT 'FOR_SALE',
    "branchId" TEXT,
    "zoneId" TEXT,
    "unitCost" DECIMAL(10,2),
    "soldAt" TIMESTAMP(3),
    "warrantyExpAt" TIMESTAMP(3),
    "note" TEXT,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "inventory_serial_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inventory_movements" (
    "id" TEXT NOT NULL,
    "type" "MovementType" NOT NULL,
    "productId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "serialNumbers" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "fromBranchId" TEXT,
    "fromZoneId" TEXT,
    "fromPurpose" "StockPurpose",
    "toBranchId" TEXT,
    "toZoneId" TEXT,
    "toPurpose" "StockPurpose",
    "unitCost" DECIMAL(10,2) NOT NULL,
    "referenceCode" TEXT,
    "note" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "inventory_movements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_transfer_requests" (
    "id" TEXT NOT NULL,
    "requestNo" TEXT NOT NULL,
    "status" "TransferRequestStatus" NOT NULL DEFAULT 'PENDING_APPROVAL',
    "productId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "serialNumbers" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "sourceBranchId" TEXT NOT NULL,
    "sourceZoneId" TEXT,
    "sourcePurpose" "StockPurpose" NOT NULL DEFAULT 'FOR_SALE',
    "targetBranchId" TEXT NOT NULL,
    "targetZoneId" TEXT NOT NULL,
    "targetPurpose" "StockPurpose" NOT NULL DEFAULT 'FOR_SALE',
    "reason" TEXT,
    "rejectReason" TEXT,
    "requestedById" TEXT NOT NULL,
    "targetApprovedById" TEXT,
    "targetApprovedAt" TIMESTAMP(3),
    "sourceApprovedById" TEXT,
    "sourceApprovedAt" TIMESTAMP(3),
    "completedById" TEXT,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "stock_transfer_requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "inventory_stocks_branchId_productId_idx" ON "inventory_stocks"("branchId", "productId");

-- CreateIndex
CREATE INDEX "inventory_stocks_zoneId_idx" ON "inventory_stocks"("zoneId");

-- CreateIndex
CREATE UNIQUE INDEX "inventory_stocks_branchId_zoneId_productId_purpose_key" ON "inventory_stocks"("branchId", "zoneId", "productId", "purpose");

-- CreateIndex
CREATE INDEX "inventory_serial_items_serialNumber_idx" ON "inventory_serial_items"("serialNumber");

-- CreateIndex
CREATE INDEX "inventory_serial_items_branchId_productId_status_idx" ON "inventory_serial_items"("branchId", "productId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "inventory_serial_items_productId_serialNumber_key" ON "inventory_serial_items"("productId", "serialNumber");

-- CreateIndex
CREATE INDEX "inventory_movements_productId_createdAt_idx" ON "inventory_movements"("productId", "createdAt");

-- CreateIndex
CREATE INDEX "inventory_movements_fromBranchId_createdAt_idx" ON "inventory_movements"("fromBranchId", "createdAt");

-- CreateIndex
CREATE INDEX "inventory_movements_toBranchId_createdAt_idx" ON "inventory_movements"("toBranchId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "stock_transfer_requests_requestNo_key" ON "stock_transfer_requests"("requestNo");

-- CreateIndex
CREATE INDEX "stock_transfer_requests_sourceBranchId_status_idx" ON "stock_transfer_requests"("sourceBranchId", "status");

-- CreateIndex
CREATE INDEX "stock_transfer_requests_targetBranchId_status_idx" ON "stock_transfer_requests"("targetBranchId", "status");

-- CreateIndex
CREATE INDEX "stock_transfer_requests_productId_idx" ON "stock_transfer_requests"("productId");

-- AddForeignKey
ALTER TABLE "inventory_stocks" ADD CONSTRAINT "inventory_stocks_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_stocks" ADD CONSTRAINT "inventory_stocks_zoneId_fkey" FOREIGN KEY ("zoneId") REFERENCES "zones"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_stocks" ADD CONSTRAINT "inventory_stocks_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_serial_items" ADD CONSTRAINT "inventory_serial_items_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_serial_items" ADD CONSTRAINT "inventory_serial_items_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_serial_items" ADD CONSTRAINT "inventory_serial_items_zoneId_fkey" FOREIGN KEY ("zoneId") REFERENCES "zones"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_movements" ADD CONSTRAINT "inventory_movements_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_movements" ADD CONSTRAINT "inventory_movements_fromBranchId_fkey" FOREIGN KEY ("fromBranchId") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_movements" ADD CONSTRAINT "inventory_movements_fromZoneId_fkey" FOREIGN KEY ("fromZoneId") REFERENCES "zones"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_movements" ADD CONSTRAINT "inventory_movements_toBranchId_fkey" FOREIGN KEY ("toBranchId") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_movements" ADD CONSTRAINT "inventory_movements_toZoneId_fkey" FOREIGN KEY ("toZoneId") REFERENCES "zones"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_transfer_requests" ADD CONSTRAINT "stock_transfer_requests_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_transfer_requests" ADD CONSTRAINT "stock_transfer_requests_sourceBranchId_fkey" FOREIGN KEY ("sourceBranchId") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_transfer_requests" ADD CONSTRAINT "stock_transfer_requests_sourceZoneId_fkey" FOREIGN KEY ("sourceZoneId") REFERENCES "zones"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_transfer_requests" ADD CONSTRAINT "stock_transfer_requests_targetBranchId_fkey" FOREIGN KEY ("targetBranchId") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_transfer_requests" ADD CONSTRAINT "stock_transfer_requests_targetZoneId_fkey" FOREIGN KEY ("targetZoneId") REFERENCES "zones"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
