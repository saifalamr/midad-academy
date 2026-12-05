-- CreateEnum
CREATE TYPE "EducationalGameType" AS ENUM ('LETTER_RECOGNITION', 'LISTENING_SOUND', 'WORD_MATCHING', 'SENTENCE_BUILDING', 'VOWEL_MADD', 'MEMORY_MATCHING');

-- CreateEnum
CREATE TYPE "EducationalGameAttemptStatus" AS ENUM ('IN_PROGRESS', 'COMPLETE', 'ABANDONED');

-- CreateEnum
CREATE TYPE "EducationalGameChallengeCadence" AS ENUM ('DAILY', 'WEEKLY');

-- CreateEnum
CREATE TYPE "EducationalGameChallengeMetric" AS ENUM ('GAMES_COMPLETED', 'EARNED_XP');

-- CreateTable
CREATE TABLE "GameCitySettings" (
    "id" TEXT NOT NULL DEFAULT 'academy',
    "timeZone" TEXT,

    CONSTRAINT "GameCitySettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EducationalGameWorld" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "imageUrl" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "allowedLevels" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "publishedAt" TIMESTAMP(3),

    CONSTRAINT "EducationalGameWorld_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EducationalGameWorldCourse" (
    "worldId" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,

    CONSTRAINT "EducationalGameWorldCourse_pkey" PRIMARY KEY ("worldId","courseId")
);

-- CreateTable
CREATE TABLE "EducationalGame" (
    "id" TEXT NOT NULL,
    "worldId" TEXT NOT NULL,
    "type" "EducationalGameType" NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "imageUrl" TEXT,
    "difficulty" TEXT,
    "instructions" TEXT NOT NULL,
    "instructionAudioUrl" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EducationalGame_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EducationalGameAudioAsset" (
    "id" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "uploadedById" TEXT NOT NULL,
    "verifiedById" TEXT,
    "verifiedAt" TIMESTAMP(3),

    CONSTRAINT "EducationalGameAudioAsset_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EducationalGameVersion" (
    "id" TEXT NOT NULL,
    "gameId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "content" JSONB NOT NULL,
    "rewardXp" INTEGER,
    "rewardCoins" INTEGER,
    "rewardCoursePoints" INTEGER,
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EducationalGameVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EducationalGameAssignment" (
    "gameId" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "assignedById" TEXT NOT NULL,
    "assignedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EducationalGameAssignment_pkey" PRIMARY KEY ("gameId","courseId")
);

-- CreateTable
CREATE TABLE "EducationalGameAttempt" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "versionId" TEXT NOT NULL,
    "status" "EducationalGameAttemptStatus" NOT NULL DEFAULT 'IN_PROGRESS',
    "score" INTEGER NOT NULL DEFAULT 0,
    "maxScore" INTEGER NOT NULL DEFAULT 0,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "EducationalGameAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EducationalGameAnswer" (
    "attemptId" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "response" JSONB NOT NULL,
    "correct" BOOLEAN NOT NULL,
    "points" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "EducationalGameAnswer_pkey" PRIMARY KEY ("attemptId","itemId")
);

-- CreateTable
CREATE TABLE "StudentLeaderboardConsent" (
    "studentId" TEXT NOT NULL,
    "parentUserId" TEXT NOT NULL,
    "consentedAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StudentLeaderboardConsent_pkey" PRIMARY KEY ("studentId")
);

-- CreateTable
CREATE TABLE "EducationalGameChallenge" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "cadence" "EducationalGameChallengeCadence" NOT NULL,
    "metric" "EducationalGameChallengeMetric" NOT NULL,
    "target" INTEGER NOT NULL,
    "rewardRuleEvent" TEXT,
    "worldId" TEXT,
    "activeFrom" TIMESTAMP(3) NOT NULL,
    "activeUntil" TIMESTAMP(3) NOT NULL,
    "publishedAt" TIMESTAMP(3),

    CONSTRAINT "EducationalGameChallenge_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "EducationalGameWorld_slug_key" ON "EducationalGameWorld"("slug");

-- CreateIndex
CREATE INDEX "EducationalGameWorld_publishedAt_sortOrder_idx" ON "EducationalGameWorld"("publishedAt", "sortOrder");

-- CreateIndex
CREATE INDEX "EducationalGameWorldCourse_courseId_idx" ON "EducationalGameWorldCourse"("courseId");

-- CreateIndex
CREATE INDEX "EducationalGame_worldId_type_idx" ON "EducationalGame"("worldId", "type");

-- CreateIndex
CREATE UNIQUE INDEX "EducationalGameAudioAsset_url_key" ON "EducationalGameAudioAsset"("url");

-- CreateIndex
CREATE INDEX "EducationalGameVersion_gameId_publishedAt_idx" ON "EducationalGameVersion"("gameId", "publishedAt");

-- CreateIndex
CREATE UNIQUE INDEX "EducationalGameVersion_gameId_version_key" ON "EducationalGameVersion"("gameId", "version");

-- CreateIndex
CREATE INDEX "EducationalGameAssignment_courseId_idx" ON "EducationalGameAssignment"("courseId");

-- CreateIndex
CREATE INDEX "EducationalGameAttempt_studentId_startedAt_idx" ON "EducationalGameAttempt"("studentId", "startedAt");

-- CreateIndex
CREATE INDEX "EducationalGameAttempt_courseId_completedAt_idx" ON "EducationalGameAttempt"("courseId", "completedAt");

-- CreateIndex
CREATE INDEX "EducationalGameChallenge_publishedAt_activeFrom_activeUntil_idx" ON "EducationalGameChallenge"("publishedAt", "activeFrom", "activeUntil");

-- AddForeignKey
ALTER TABLE "EducationalGameWorldCourse" ADD CONSTRAINT "EducationalGameWorldCourse_worldId_fkey" FOREIGN KEY ("worldId") REFERENCES "EducationalGameWorld"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EducationalGameWorldCourse" ADD CONSTRAINT "EducationalGameWorldCourse_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EducationalGame" ADD CONSTRAINT "EducationalGame_worldId_fkey" FOREIGN KEY ("worldId") REFERENCES "EducationalGameWorld"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EducationalGame" ADD CONSTRAINT "EducationalGame_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EducationalGameAudioAsset" ADD CONSTRAINT "EducationalGameAudioAsset_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EducationalGameAudioAsset" ADD CONSTRAINT "EducationalGameAudioAsset_verifiedById_fkey" FOREIGN KEY ("verifiedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EducationalGameVersion" ADD CONSTRAINT "EducationalGameVersion_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "EducationalGame"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EducationalGameAssignment" ADD CONSTRAINT "EducationalGameAssignment_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "EducationalGame"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EducationalGameAssignment" ADD CONSTRAINT "EducationalGameAssignment_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EducationalGameAssignment" ADD CONSTRAINT "EducationalGameAssignment_assignedById_fkey" FOREIGN KEY ("assignedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EducationalGameAttempt" ADD CONSTRAINT "EducationalGameAttempt_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "StudentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EducationalGameAttempt" ADD CONSTRAINT "EducationalGameAttempt_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EducationalGameAttempt" ADD CONSTRAINT "EducationalGameAttempt_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "EducationalGameVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EducationalGameAnswer" ADD CONSTRAINT "EducationalGameAnswer_attemptId_fkey" FOREIGN KEY ("attemptId") REFERENCES "EducationalGameAttempt"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentLeaderboardConsent" ADD CONSTRAINT "StudentLeaderboardConsent_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "StudentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentLeaderboardConsent" ADD CONSTRAINT "StudentLeaderboardConsent_parentUserId_fkey" FOREIGN KEY ("parentUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EducationalGameChallenge" ADD CONSTRAINT "EducationalGameChallenge_worldId_fkey" FOREIGN KEY ("worldId") REFERENCES "EducationalGameWorld"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Private game, challenge and consent records are accessible through the authenticated API only.
DO $$
DECLARE app_table text; api_role text;
BEGIN
  FOREACH app_table IN ARRAY ARRAY[
    'GameCitySettings', 'EducationalGameWorld', 'EducationalGameWorldCourse',
    'EducationalGame', 'EducationalGameAudioAsset', 'EducationalGameVersion',
    'EducationalGameAssignment', 'EducationalGameAttempt', 'EducationalGameAnswer',
    'StudentLeaderboardConsent', 'EducationalGameChallenge'
  ] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', app_table);
    FOREACH api_role IN ARRAY ARRAY['anon', 'authenticated', 'service_role'] LOOP
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = api_role) THEN
        EXECUTE format('REVOKE ALL ON TABLE public.%I FROM %I', app_table, api_role);
      END IF;
    END LOOP;
  END LOOP;
END $$;
