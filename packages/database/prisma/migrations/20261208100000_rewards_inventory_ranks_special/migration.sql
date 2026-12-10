-- CreateEnum
CREATE TYPE "SpecialRewardSource" AS ENUM ('ADMIN', 'EDUCATIONAL');

-- CreateTable
CREATE TABLE "EducationalRank" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "minimumXp" INTEGER NOT NULL,
    "published" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EducationalRank_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SpecialRewardDefinition" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "imageUrl" TEXT,
    "xp" INTEGER NOT NULL DEFAULT 0,
    "coins" INTEGER NOT NULL DEFAULT 0,
    "minimumXp" INTEGER,
    "minimumLessons" INTEGER,
    "minimumGames" INTEGER,
    "requiredBadgeIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "published" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SpecialRewardDefinition_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StudentSpecialReward" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "definitionId" TEXT NOT NULL,
    "source" "SpecialRewardSource" NOT NULL,
    "name" TEXT NOT NULL,
    "grantedById" TEXT,
    "xp" INTEGER NOT NULL,
    "coins" INTEGER NOT NULL,
    "claimedAt" TIMESTAMP(3),
    "awardEventId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StudentSpecialReward_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StudentStoreSelection" (
    "studentId" TEXT NOT NULL,
    "kind" "RewardStoreKind" NOT NULL,
    "itemId" TEXT NOT NULL,
    "selectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StudentStoreSelection_pkey" PRIMARY KEY ("studentId","kind")
);

-- CreateIndex
CREATE UNIQUE INDEX "EducationalRank_minimumXp_key" ON "EducationalRank"("minimumXp");

-- CreateIndex
CREATE INDEX "EducationalRank_published_minimumXp_idx" ON "EducationalRank"("published", "minimumXp");

-- CreateIndex
CREATE UNIQUE INDEX "StudentSpecialReward_awardEventId_key" ON "StudentSpecialReward"("awardEventId");

-- CreateIndex
CREATE INDEX "StudentSpecialReward_studentId_createdAt_idx" ON "StudentSpecialReward"("studentId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "StudentSpecialReward_studentId_definitionId_key" ON "StudentSpecialReward"("studentId", "definitionId");

-- AddForeignKey
ALTER TABLE "StudentSpecialReward" ADD CONSTRAINT "StudentSpecialReward_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "StudentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentSpecialReward" ADD CONSTRAINT "StudentSpecialReward_definitionId_fkey" FOREIGN KEY ("definitionId") REFERENCES "SpecialRewardDefinition"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentStoreSelection" ADD CONSTRAINT "StudentStoreSelection_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "StudentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentStoreSelection" ADD CONSTRAINT "StudentStoreSelection_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "RewardStoreItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Configured thresholds and awards cannot be negative.
ALTER TABLE "EducationalRank" ADD CONSTRAINT "EducationalRank_valid_threshold" CHECK ("minimumXp" >= 0);
ALTER TABLE "SpecialRewardDefinition" ADD CONSTRAINT "SpecialRewardDefinition_valid_values" CHECK (
  "xp" >= 0 AND "coins" >= 0 AND ("xp" > 0 OR "coins" > 0) AND
  ("minimumXp" IS NULL OR "minimumXp" > 0) AND
  ("minimumLessons" IS NULL OR "minimumLessons" > 0) AND
  ("minimumGames" IS NULL OR "minimumGames" > 0)
);
ALTER TABLE "StudentSpecialReward" ADD CONSTRAINT "StudentSpecialReward_valid_award" CHECK ("xp" >= 0 AND "coins" >= 0 AND ("xp" > 0 OR "coins" > 0));

-- Public data API roles cannot bypass authenticated student and administrator routes.
DO $$
DECLARE app_table text; api_role text;
BEGIN
  FOREACH app_table IN ARRAY ARRAY['EducationalRank', 'SpecialRewardDefinition', 'StudentSpecialReward', 'StudentStoreSelection'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', app_table);
    FOREACH api_role IN ARRAY ARRAY['anon', 'authenticated', 'service_role'] LOOP
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = api_role) THEN
        EXECUTE format('REVOKE ALL ON TABLE public.%I FROM %I', app_table, api_role);
      END IF;
    END LOOP;
  END LOOP;
END $$;
