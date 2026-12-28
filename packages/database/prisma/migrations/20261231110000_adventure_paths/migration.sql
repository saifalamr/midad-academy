-- AlterTable
ALTER TABLE "EducationalGameVersion" ADD COLUMN     "stageOnly" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "EducationalGameAttempt" ADD COLUMN     "stageId" TEXT;

-- AlterTable
ALTER TABLE "StudentGameTimeInterval" ADD COLUMN     "lastActivity" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "AdventurePath" (
    "id" TEXT NOT NULL,
    "worldId" TEXT NOT NULL,
    "revision" INTEGER NOT NULL,
    "metadata" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AdventurePath_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AdventureStage" (
    "id" TEXT NOT NULL,
    "pathId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "versionId" TEXT NOT NULL,
    "settings" JSONB NOT NULL,

    CONSTRAINT "AdventureStage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AdventureMilestone" (
    "studentId" TEXT NOT NULL,
    "worldId" TEXT NOT NULL,
    "scope" TEXT NOT NULL,
    "revision" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AdventureMilestone_pkey" PRIMARY KEY ("studentId","worldId","scope")
);

-- CreateIndex
CREATE UNIQUE INDEX "AdventurePath_worldId_revision_key" ON "AdventurePath"("worldId", "revision");

-- CreateIndex
CREATE INDEX "AdventureStage_versionId_idx" ON "AdventureStage"("versionId");

-- CreateIndex
CREATE UNIQUE INDEX "AdventureStage_pathId_key_key" ON "AdventureStage"("pathId", "key");

-- CreateIndex
CREATE INDEX "AdventureMilestone_worldId_scope_idx" ON "AdventureMilestone"("worldId", "scope");

-- CreateIndex
CREATE INDEX "EducationalGameAttempt_studentId_stageId_status_idx" ON "EducationalGameAttempt"("studentId", "stageId", "status");

-- AddForeignKey
ALTER TABLE "EducationalGameAttempt" ADD CONSTRAINT "EducationalGameAttempt_stageId_fkey" FOREIGN KEY ("stageId") REFERENCES "AdventureStage"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdventurePath" ADD CONSTRAINT "AdventurePath_worldId_fkey" FOREIGN KEY ("worldId") REFERENCES "EducationalGameWorld"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdventureStage" ADD CONSTRAINT "AdventureStage_pathId_fkey" FOREIGN KEY ("pathId") REFERENCES "AdventurePath"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdventureStage" ADD CONSTRAINT "AdventureStage_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "EducationalGameVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdventureMilestone" ADD CONSTRAINT "AdventureMilestone_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "StudentProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdventureMilestone" ADD CONSTRAINT "AdventureMilestone_worldId_fkey" FOREIGN KEY ("worldId") REFERENCES "EducationalGameWorld"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "AdventurePath" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AdventureStage" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AdventureMilestone" ENABLE ROW LEVEL SECURITY;
