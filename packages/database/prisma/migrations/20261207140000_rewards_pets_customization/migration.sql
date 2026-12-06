-- CreateEnum
CREATE TYPE "StudentPetSource" AS ENUM ('STARTER', 'PURCHASE', 'GRANT');

-- CreateEnum
CREATE TYPE "StudentPetInteractionKind" AS ENUM ('PET', 'PLAY');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "StudentCosmeticKind" ADD VALUE 'BACKGROUND';
ALTER TYPE "StudentCosmeticKind" ADD VALUE 'NAME_EFFECT';

-- AlterEnum
ALTER TYPE "RewardStoreKind" ADD VALUE 'NAME_EFFECT';

-- AlterTable
ALTER TABLE "StudentCosmeticItem" ADD COLUMN     "colorHex" TEXT;

-- CreateTable
CREATE TABLE "PetDefinition" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "imageUrl" TEXT NOT NULL,
    "habitatUrl" TEXT,
    "starterEligible" BOOLEAN NOT NULL DEFAULT false,
    "published" BOOLEAN NOT NULL DEFAULT false,
    "storeItemId" TEXT,
    "evolutionRules" JSONB NOT NULL DEFAULT '[]',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PetDefinition_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StudentPet" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "definitionId" TEXT NOT NULL,
    "source" "StudentPetSource" NOT NULL,
    "purchaseId" TEXT,
    "grantedById" TEXT,
    "name" TEXT NOT NULL,
    "selected" BOOLEAN NOT NULL DEFAULT false,
    "stage" INTEGER NOT NULL DEFAULT 1,
    "progressSnapshot" JSONB NOT NULL DEFAULT '{}',
    "revokedAt" TIMESTAMP(3),
    "acquiredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StudentPet_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StudentPetStarterClaim" (
    "studentId" TEXT NOT NULL,
    "petId" TEXT NOT NULL,
    "claimedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StudentPetStarterClaim_pkey" PRIMARY KEY ("studentId")
);

-- CreateTable
CREATE TABLE "StudentPetInteraction" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "petId" TEXT NOT NULL,
    "kind" "StudentPetInteractionKind" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StudentPetInteraction_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PetDefinition_storeItemId_key" ON "PetDefinition"("storeItemId");

-- CreateIndex
CREATE INDEX "StudentPet_studentId_selected_idx" ON "StudentPet"("studentId", "selected");

-- CreateIndex
CREATE UNIQUE INDEX "StudentPet_studentId_definitionId_key" ON "StudentPet"("studentId", "definitionId");

-- CreateIndex
CREATE UNIQUE INDEX "StudentPetStarterClaim_petId_key" ON "StudentPetStarterClaim"("petId");

-- CreateIndex
CREATE INDEX "StudentPetInteraction_studentId_createdAt_idx" ON "StudentPetInteraction"("studentId", "createdAt");

-- AddForeignKey
ALTER TABLE "PetDefinition" ADD CONSTRAINT "PetDefinition_storeItemId_fkey" FOREIGN KEY ("storeItemId") REFERENCES "RewardStoreItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentPet" ADD CONSTRAINT "StudentPet_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "StudentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentPet" ADD CONSTRAINT "StudentPet_definitionId_fkey" FOREIGN KEY ("definitionId") REFERENCES "PetDefinition"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentPetStarterClaim" ADD CONSTRAINT "StudentPetStarterClaim_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "StudentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentPetStarterClaim" ADD CONSTRAINT "StudentPetStarterClaim_petId_fkey" FOREIGN KEY ("petId") REFERENCES "StudentPet"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentPetInteraction" ADD CONSTRAINT "StudentPetInteraction_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "StudentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentPetInteraction" ADD CONSTRAINT "StudentPetInteraction_petId_fkey" FOREIGN KEY ("petId") REFERENCES "StudentPet"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- One active companion per student, even under concurrent selections.
CREATE UNIQUE INDEX "StudentPet_one_selected_per_student" ON "StudentPet"("studentId") WHERE "selected" = true AND "revokedAt" IS NULL;

-- Pet and customization data stays behind authenticated API authorization.
DO $$
DECLARE app_table text; api_role text;
BEGIN
  FOREACH app_table IN ARRAY ARRAY['PetDefinition', 'StudentPet', 'StudentPetStarterClaim', 'StudentPetInteraction'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', app_table);
    FOREACH api_role IN ARRAY ARRAY['anon', 'authenticated', 'service_role'] LOOP
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = api_role) THEN
        EXECUTE format('REVOKE ALL ON TABLE public.%I FROM %I', app_table, api_role);
      END IF;
    END LOOP;
  END LOOP;
END $$;
