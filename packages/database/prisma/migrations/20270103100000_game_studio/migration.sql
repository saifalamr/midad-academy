-- CreateTable
CREATE TABLE "GameStudioRevision" (
    "id" TEXT NOT NULL,
    "family" TEXT NOT NULL,
    "revision" INTEGER NOT NULL,
    "kind" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "metadata" JSONB NOT NULL,
    "payload" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "authorId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "versionId" TEXT,

    CONSTRAINT "GameStudioRevision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GameStudioUse" (
    "sourceId" TEXT NOT NULL,
    "consumerId" TEXT NOT NULL,

    CONSTRAINT "GameStudioUse_pkey" PRIMARY KEY ("sourceId","consumerId")
);

-- CreateTable
CREATE TABLE "GameStudioDecision" (
    "id" TEXT NOT NULL,
    "revisionId" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "feedback" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GameStudioDecision_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "GameStudioRevision_versionId_key" ON "GameStudioRevision"("versionId");

-- CreateIndex
CREATE INDEX "GameStudioRevision_kind_status_category_idx" ON "GameStudioRevision"("kind", "status", "category");

-- CreateIndex
CREATE UNIQUE INDEX "GameStudioRevision_family_revision_key" ON "GameStudioRevision"("family", "revision");

-- CreateIndex
CREATE INDEX "GameStudioUse_consumerId_idx" ON "GameStudioUse"("consumerId");

-- CreateIndex
CREATE INDEX "GameStudioDecision_revisionId_createdAt_idx" ON "GameStudioDecision"("revisionId", "createdAt");

-- AddForeignKey
ALTER TABLE "GameStudioRevision" ADD CONSTRAINT "GameStudioRevision_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GameStudioRevision" ADD CONSTRAINT "GameStudioRevision_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "EducationalGameVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GameStudioUse" ADD CONSTRAINT "GameStudioUse_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "GameStudioRevision"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GameStudioUse" ADD CONSTRAINT "GameStudioUse_consumerId_fkey" FOREIGN KEY ("consumerId") REFERENCES "GameStudioRevision"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GameStudioDecision" ADD CONSTRAINT "GameStudioDecision_revisionId_fkey" FOREIGN KEY ("revisionId") REFERENCES "GameStudioRevision"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GameStudioDecision" ADD CONSTRAINT "GameStudioDecision_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "GameStudioRevision" ENABLE ROW LEVEL SECURITY; REVOKE ALL ON "GameStudioRevision" FROM PUBLIC;
ALTER TABLE "GameStudioUse" ENABLE ROW LEVEL SECURITY; REVOKE ALL ON "GameStudioUse" FROM PUBLIC;
ALTER TABLE "GameStudioDecision" ENABLE ROW LEVEL SECURITY; REVOKE ALL ON "GameStudioDecision" FROM PUBLIC;
