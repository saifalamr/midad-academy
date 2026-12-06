-- CreateEnum
CREATE TYPE "RewardStoreKind" AS ENUM ('AVATAR', 'FRAME', 'TITLE', 'BACKGROUND', 'CELEBRATION', 'PET', 'PET_ACCESSORY', 'CARD');

-- CreateTable
CREATE TABLE "RewardStoreItem" (
    "id" TEXT NOT NULL,
    "kind" "RewardStoreKind" NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "imageUrl" TEXT,
    "priceCoins" INTEGER,
    "allowedLevels" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "published" BOOLEAN NOT NULL DEFAULT false,
    "cosmeticItemId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RewardStoreItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StudentStorePurchase" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "priceCoins" INTEGER NOT NULL,
    "debitEventId" TEXT NOT NULL,
    "refundEventId" TEXT,
    "refundedAt" TIMESTAMP(3),
    "refundedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StudentStorePurchase_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StudentStoreOwnership" (
    "studentId" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "purchaseId" TEXT,
    "acquiredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StudentStoreOwnership_pkey" PRIMARY KEY ("studentId","itemId")
);

-- CreateIndex
CREATE INDEX "RewardStoreItem_published_kind_idx" ON "RewardStoreItem"("published", "kind");

-- CreateIndex
CREATE UNIQUE INDEX "StudentStorePurchase_debitEventId_key" ON "StudentStorePurchase"("debitEventId");

-- CreateIndex
CREATE UNIQUE INDEX "StudentStorePurchase_refundEventId_key" ON "StudentStorePurchase"("refundEventId");

-- CreateIndex
CREATE INDEX "StudentStorePurchase_studentId_createdAt_idx" ON "StudentStorePurchase"("studentId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "StudentStorePurchase_studentId_idempotencyKey_key" ON "StudentStorePurchase"("studentId", "idempotencyKey");

-- CreateIndex
CREATE INDEX "StudentStoreOwnership_itemId_idx" ON "StudentStoreOwnership"("itemId");

-- AddForeignKey
ALTER TABLE "RewardStoreItem" ADD CONSTRAINT "RewardStoreItem_cosmeticItemId_fkey" FOREIGN KEY ("cosmeticItemId") REFERENCES "StudentCosmeticItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentStorePurchase" ADD CONSTRAINT "StudentStorePurchase_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "StudentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentStorePurchase" ADD CONSTRAINT "StudentStorePurchase_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "RewardStoreItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentStoreOwnership" ADD CONSTRAINT "StudentStoreOwnership_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "StudentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentStoreOwnership" ADD CONSTRAINT "StudentStoreOwnership_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "RewardStoreItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "RewardStoreItem" ADD CONSTRAINT "RewardStoreItem_positive_price" CHECK ("priceCoins" IS NULL OR "priceCoins" > 0);
ALTER TABLE "StudentStorePurchase" ADD CONSTRAINT "StudentStorePurchase_positive_price" CHECK ("priceCoins" > 0);

-- Keep store catalog, purchases, and ownership private to authenticated API routes.
DO $$
DECLARE app_table text; api_role text;
BEGIN
  FOREACH app_table IN ARRAY ARRAY['RewardStoreItem', 'StudentStorePurchase', 'StudentStoreOwnership'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', app_table);
    FOREACH api_role IN ARRAY ARRAY['anon', 'authenticated', 'service_role'] LOOP
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = api_role) THEN
        EXECUTE format('REVOKE ALL ON TABLE public.%I FROM %I', app_table, api_role);
      END IF;
    END LOOP;
  END LOOP;
END $$;
