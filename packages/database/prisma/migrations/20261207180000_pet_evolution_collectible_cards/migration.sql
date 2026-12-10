-- CreateEnum
CREATE TYPE "StudentCardSource" AS ENUM ('PURCHASE', 'ACHIEVEMENT', 'GRANT');

-- CreateTable
CREATE TABLE "PetEvolutionStage" (
    "id" TEXT NOT NULL,
    "definitionId" TEXT NOT NULL,
    "stage" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "imageUrl" TEXT NOT NULL,
    "minimumXp" INTEGER,
    "minimumLessons" INTEGER,
    "minimumGames" INTEGER,
    "requiredBadgeIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "rewardCoins" INTEGER NOT NULL DEFAULT 0,
    "rewardCosmeticItemId" TEXT,
    "published" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PetEvolutionStage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StudentPetEvolution" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "petId" TEXT NOT NULL,
    "stageId" TEXT NOT NULL,
    "fromStage" INTEGER NOT NULL,
    "toStage" INTEGER NOT NULL,
    "rewardEventId" TEXT,
    "rewardCoins" INTEGER NOT NULL DEFAULT 0,
    "rewardCosmeticItemId" TEXT,
    "progressSnapshot" JSONB NOT NULL,
    "evolvedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StudentPetEvolution_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CollectibleCard" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "rarity" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "imageUrl" TEXT NOT NULL,
    "audioUrl" TEXT,
    "audioVerified" BOOLEAN NOT NULL DEFAULT false,
    "minimumXp" INTEGER,
    "minimumLessons" INTEGER,
    "minimumGames" INTEGER,
    "requiredBadgeIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "published" BOOLEAN NOT NULL DEFAULT false,
    "storeItemId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CollectibleCard_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StudentCollectibleCard" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "cardId" TEXT NOT NULL,
    "source" "StudentCardSource" NOT NULL,
    "purchaseId" TEXT,
    "grantedById" TEXT,
    "acquiredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revokedAt" TIMESTAMP(3),

    CONSTRAINT "StudentCollectibleCard_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PetEvolutionStage_definitionId_stage_key" ON "PetEvolutionStage"("definitionId", "stage");

-- CreateIndex
CREATE UNIQUE INDEX "StudentPetEvolution_rewardEventId_key" ON "StudentPetEvolution"("rewardEventId");

-- CreateIndex
CREATE INDEX "StudentPetEvolution_studentId_evolvedAt_idx" ON "StudentPetEvolution"("studentId", "evolvedAt");

-- CreateIndex
CREATE UNIQUE INDEX "StudentPetEvolution_petId_toStage_key" ON "StudentPetEvolution"("petId", "toStage");

-- CreateIndex
CREATE UNIQUE INDEX "CollectibleCard_storeItemId_key" ON "CollectibleCard"("storeItemId");

-- CreateIndex
CREATE INDEX "CollectibleCard_published_category_idx" ON "CollectibleCard"("published", "category");

-- CreateIndex
CREATE INDEX "StudentCollectibleCard_studentId_acquiredAt_idx" ON "StudentCollectibleCard"("studentId", "acquiredAt");

-- CreateIndex
CREATE UNIQUE INDEX "StudentCollectibleCard_studentId_cardId_key" ON "StudentCollectibleCard"("studentId", "cardId");

-- AddForeignKey
ALTER TABLE "PetEvolutionStage" ADD CONSTRAINT "PetEvolutionStage_definitionId_fkey" FOREIGN KEY ("definitionId") REFERENCES "PetDefinition"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentPetEvolution" ADD CONSTRAINT "StudentPetEvolution_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "StudentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentPetEvolution" ADD CONSTRAINT "StudentPetEvolution_petId_fkey" FOREIGN KEY ("petId") REFERENCES "StudentPet"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentPetEvolution" ADD CONSTRAINT "StudentPetEvolution_stageId_fkey" FOREIGN KEY ("stageId") REFERENCES "PetEvolutionStage"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CollectibleCard" ADD CONSTRAINT "CollectibleCard_storeItemId_fkey" FOREIGN KEY ("storeItemId") REFERENCES "RewardStoreItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentCollectibleCard" ADD CONSTRAINT "StudentCollectibleCard_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "StudentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentCollectibleCard" ADD CONSTRAINT "StudentCollectibleCard_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "CollectibleCard"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Configured targets and rewards must never be negative.
ALTER TABLE "PetEvolutionStage" ADD CONSTRAINT "PetEvolutionStage_valid_values" CHECK (
  "stage" >= 2 AND "rewardCoins" >= 0 AND
  ("minimumXp" IS NULL OR "minimumXp" > 0) AND
  ("minimumLessons" IS NULL OR "minimumLessons" > 0) AND
  ("minimumGames" IS NULL OR "minimumGames" > 0)
);
ALTER TABLE "CollectibleCard" ADD CONSTRAINT "CollectibleCard_valid_targets" CHECK (
  ("minimumXp" IS NULL OR "minimumXp" > 0) AND
  ("minimumLessons" IS NULL OR "minimumLessons" > 0) AND
  ("minimumGames" IS NULL OR "minimumGames" > 0)
);

-- Data API roles cannot access student economy and progression records directly.
DO $$
DECLARE app_table text; api_role text;
BEGIN
  FOREACH app_table IN ARRAY ARRAY['PetEvolutionStage', 'StudentPetEvolution', 'CollectibleCard', 'StudentCollectibleCard'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', app_table);
    FOREACH api_role IN ARRAY ARRAY['anon', 'authenticated', 'service_role'] LOOP
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = api_role) THEN
        EXECUTE format('REVOKE ALL ON TABLE public.%I FROM %I', app_table, api_role);
      END IF;
    END LOOP;
  END LOOP;
END $$;
