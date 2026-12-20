ALTER TABLE "Course" ADD COLUMN "curriculumId" TEXT, ADD COLUMN "publicationStatus" TEXT NOT NULL DEFAULT 'PUBLISHED';
ALTER TABLE "PlacementRubric" ADD COLUMN "weights" JSONB, ADD COLUMN "thresholds" JSONB;

CREATE TABLE "CurriculumProgram" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "title" TEXT NOT NULL,
  "description" TEXT NOT NULL DEFAULT '',
  "audience" TEXT NOT NULL DEFAULT 'ALL',
  "status" TEXT NOT NULL DEFAULT 'DRAFT',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL
);

CREATE TABLE "CurriculumNode" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "programId" TEXT NOT NULL,
  "parentId" TEXT,
  "kind" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT NOT NULL DEFAULT '',
  "position" INTEGER NOT NULL,
  "requirements" JSONB NOT NULL DEFAULT '{}',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CurriculumNode_programId_fkey" FOREIGN KEY ("programId") REFERENCES "CurriculumProgram"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "CurriculumNode_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "CurriculumNode"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "CurriculumNode_programId_parentId_position_idx" ON "CurriculumNode"("programId", "parentId", "position");

CREATE TABLE "EducationalAsset" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "title" TEXT NOT NULL,
  "description" TEXT NOT NULL DEFAULT '',
  "type" "ContentType" NOT NULL,
  "url" TEXT NOT NULL,
  "approved" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "Course_curriculumId_idx" ON "Course"("curriculumId");
ALTER TABLE "Course" ADD CONSTRAINT "Course_curriculumId_fkey" FOREIGN KEY ("curriculumId") REFERENCES "CurriculumProgram"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "CurriculumProgram" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CurriculumNode" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "EducationalAsset" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON "CurriculumProgram", "CurriculumNode", "EducationalAsset" FROM PUBLIC;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN REVOKE ALL ON "CurriculumProgram", "CurriculumNode", "EducationalAsset" FROM anon; END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN REVOKE ALL ON "CurriculumProgram", "CurriculumNode", "EducationalAsset" FROM authenticated; END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN REVOKE ALL ON "CurriculumProgram", "CurriculumNode", "EducationalAsset" FROM service_role; END IF;
END $$;
