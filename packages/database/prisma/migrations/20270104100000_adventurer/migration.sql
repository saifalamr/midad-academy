ALTER TABLE "StudentProfile" ADD COLUMN "adventurer" TEXT CHECK ("adventurer" IN ('boy','girl'));
ALTER TABLE "StudentCosmeticOwnership" ADD COLUMN "adventureSlot" TEXT CHECK ("adventureSlot" IN ('pin','scarf'));
CREATE UNIQUE INDEX "StudentCosmeticOwnership_studentId_adventureSlot_key"
  ON "StudentCosmeticOwnership" ("studentId","adventureSlot");

-- Retain the one legacy attachment without changing the portrait or issuing ownership.
UPDATE "StudentCosmeticOwnership" o SET "adventureSlot"='pin'
FROM "StudentCosmeticSelection" s JOIN "StudentCosmeticItem" i ON i.id=s."itemId"
WHERE s."studentId"=o."studentId" AND s."itemId"=o."itemId" AND s.kind='AVATAR'
  AND i.kind='AVATAR' AND i.approved AND i."imageUrl"='/game-art/v1/travel-badge.webp';
