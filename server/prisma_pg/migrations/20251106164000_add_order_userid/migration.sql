-- AlterTable: add userId column to Order and index
ALTER TABLE "Order" ADD COLUMN "userId" TEXT;

-- CreateIndex: speed up mine=true queries
CREATE INDEX IF NOT EXISTS "Order_userId_idx" ON "Order"("userId");