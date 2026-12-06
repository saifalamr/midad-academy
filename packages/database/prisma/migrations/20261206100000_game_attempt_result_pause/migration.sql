ALTER TABLE "EducationalGameAttempt"
  ADD COLUMN "earnedXp" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "earnedCoins" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "earnedCoursePoints" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "pausedAt" TIMESTAMP(3);

-- Preserve previously earned completion rewards on the first completed attempt
-- for each student and game. Replay attempts did not earn them.
WITH first_completions AS (
  SELECT a."id", a."studentId", v."gameId",
         row_number() OVER (PARTITION BY a."studentId", v."gameId" ORDER BY a."completedAt" ASC NULLS LAST, a."id") AS award_order
  FROM "EducationalGameAttempt" a
  JOIN "EducationalGameVersion" v ON v."id" = a."versionId"
  WHERE a."status" = 'COMPLETE'
)
UPDATE "EducationalGameAttempt" a
SET "earnedXp" = r."xp", "earnedCoins" = r."coins", "earnedCoursePoints" = r."coursePoints"
FROM first_completions f
JOIN "StudentRewardEvent" r
  ON r."sourceKey" = 'game_complete:' || f."studentId" || ':' || f."gameId"
WHERE a."id" = f."id" AND f.award_order = 1;
