-- DropIndex
DROP INDEX "public"."AuditLog_action_idx";

-- DropIndex
DROP INDEX "public"."AuditLog_createdAt_idx";

-- DropIndex
DROP INDEX "public"."AuditLog_userId_idx";

-- DropIndex
DROP INDEX "public"."Order_createdAt_desc_idx";

-- DropIndex
DROP INDEX "public"."Order_userId_idx";

-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "attachments" JSONB,
ADD COLUMN     "brand" TEXT,
ADD COLUMN     "categoryPath" JSONB,
ADD COLUMN     "compareAtPrice" INTEGER,
ADD COLUMN     "detailBlocks" JSONB,
ADD COLUMN     "detailHtml" TEXT,
ADD COLUMN     "dimensions" JSONB,
ADD COLUMN     "gallery" JSONB,
ADD COLUMN     "mainImage" TEXT,
ADD COLUMN     "metaDescription" TEXT,
ADD COLUMN     "metaTitle" TEXT,
ADD COLUMN     "shippingClass" TEXT,
ADD COLUMN     "slug" TEXT,
ADD COLUMN     "status" TEXT,
ADD COLUMN     "subtitle" TEXT,
ADD COLUMN     "tags" JSONB,
ADD COLUMN     "unit" TEXT,
ADD COLUMN     "videoUrl" TEXT,
ADD COLUMN     "visibility" JSONB,
ADD COLUMN     "weight" DOUBLE PRECISION;

-- AlterTable
ALTER TABLE "ProductSku" ADD COLUMN     "attributes" JSONB,
ADD COLUMN     "barcode" TEXT,
ADD COLUMN     "compareAtPrice" INTEGER,
ADD COLUMN     "dimensions" JSONB,
ADD COLUMN     "images" JSONB,
ADD COLUMN     "leadTimeDays" INTEGER,
ADD COLUMN     "safetyStock" INTEGER,
ADD COLUMN     "weight" DOUBLE PRECISION;
