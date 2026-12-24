-- AlterTable
ALTER TABLE "stock_transfer_requests" ADD COLUMN     "discrepancyAction" TEXT,
ADD COLUMN     "discrepancyNote" TEXT,
ADD COLUMN     "receivedQty" INTEGER;
