/*
  Warnings:

  - You are about to drop the column `items` on the `Order` table. All the data in the column will be lost.

*/
-- DropIndex
DROP INDEX IF EXISTS public."AuditLog_action_idx";

-- DropIndex
DROP INDEX IF EXISTS public."AuditLog_createdAt_idx";

-- DropIndex
DROP INDEX IF EXISTS public."AuditLog_userId_idx";

-- DropIndex
DROP INDEX IF EXISTS public."Order_createdAt_desc_idx";

-- DropIndex
DROP INDEX IF EXISTS public."Order_userId_idx";

-- AlterTable
ALTER TABLE "Order" DROP COLUMN "items";
