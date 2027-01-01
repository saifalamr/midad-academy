ALTER TABLE "StudentCosmeticOwnership"
  DROP CONSTRAINT "StudentCosmeticOwnership_adventureSlot_check",
  ADD CONSTRAINT "StudentCosmeticOwnership_adventureSlot_check"
    CHECK ("adventureSlot" IN ('pin','scarf','hair','hat','shirt','jacket','outfit','trousers','shoes','pack','accent'));
-- Keep existing pet selections. A separate collar can coexist with the legacy badge.
ALTER TABLE "StudentStoreOwnership" ADD COLUMN "petSlot" TEXT CHECK ("petSlot"='collar');
CREATE UNIQUE INDEX "StudentStoreOwnership_studentId_petSlot_key" ON "StudentStoreOwnership" ("studentId","petSlot");
