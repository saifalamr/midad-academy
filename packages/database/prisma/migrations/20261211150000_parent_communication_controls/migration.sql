CREATE TABLE "ParentSecurity" (
  "parentId" TEXT NOT NULL PRIMARY KEY,
  "pinHash" TEXT NOT NULL,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ParentSecurity_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "ParentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE TABLE "ParentChildControl" (
  "studentId" TEXT NOT NULL PRIMARY KEY,
  "dailyGameMinutes" INTEGER,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ParentChildControl_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "StudentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "ParentChildControl_dailyGameMinutes_check" CHECK ("dailyGameMinutes" IS NULL OR "dailyGameMinutes" BETWEEN 1 AND 1440)
);
CREATE TABLE "ParentTeacherMessage" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "parentId" TEXT NOT NULL,
  "studentId" TEXT NOT NULL,
  "courseId" TEXT NOT NULL,
  "teacherId" TEXT NOT NULL,
  "senderId" TEXT NOT NULL,
  "body" VARCHAR(2000) NOT NULL,
  "attachmentUrl" TEXT,
  "attachmentName" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ParentTeacherMessage_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "ParentProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "ParentTeacherMessage_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "StudentProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "ParentTeacherMessage_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "ParentTeacherMessage_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "TeacherProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "ParentTeacherMessage_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "ParentTeacherMessage_body_check" CHECK (length(trim("body")) BETWEEN 1 AND 2000)
);
CREATE INDEX "ParentTeacherMessage_parentId_studentId_courseId_createdAt_idx" ON "ParentTeacherMessage"("parentId", "studentId", "courseId", "createdAt");
CREATE INDEX "ParentTeacherMessage_teacherId_createdAt_idx" ON "ParentTeacherMessage"("teacherId", "createdAt");
CREATE TABLE "ParentSupportTicket" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "parentId" TEXT NOT NULL,
  "senderId" TEXT NOT NULL,
  "subject" VARCHAR(160) NOT NULL,
  "body" VARCHAR(4000) NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'OPEN',
  "response" VARCHAR(4000),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ParentSupportTicket_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "ParentProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "ParentSupportTicket_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "ParentSupportTicket_status_check" CHECK ("status" IN ('OPEN','RESOLVED'))
);
CREATE INDEX "ParentSupportTicket_parentId_createdAt_idx" ON "ParentSupportTicket"("parentId", "createdAt");
CREATE INDEX "ParentSupportTicket_status_createdAt_idx" ON "ParentSupportTicket"("status", "createdAt");

CREATE TABLE "StudentGameTimeInterval" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "attemptId" TEXT NOT NULL,
  "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "endedAt" TIMESTAMP(3),
  CONSTRAINT "StudentGameTimeInterval_attemptId_fkey" FOREIGN KEY ("attemptId") REFERENCES "EducationalGameAttempt"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "StudentGameTimeInterval" ("id", "attemptId", "startedAt", "endedAt")
-- Legacy unfinished attempts have no reliable active-play clock. Close their
-- historical interval; the API opens a new one on the next verified action.
SELECT 'legacy:' || id, id, "startedAt", COALESCE("completedAt", "pausedAt", "startedAt") FROM "EducationalGameAttempt";
CREATE INDEX "StudentGameTimeInterval_attemptId_endedAt_idx" ON "StudentGameTimeInterval"("attemptId", "endedAt");
CREATE INDEX "StudentGameTimeInterval_startedAt_endedAt_idx" ON "StudentGameTimeInterval"("startedAt", "endedAt");
CREATE UNIQUE INDEX "StudentGameTimeInterval_one_open_idx" ON "StudentGameTimeInterval"("attemptId") WHERE "endedAt" IS NULL;

ALTER TABLE "ParentSecurity" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ParentChildControl" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ParentTeacherMessage" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ParentSupportTicket" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "StudentGameTimeInterval" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON "ParentSecurity", "ParentChildControl", "ParentTeacherMessage", "ParentSupportTicket", "StudentGameTimeInterval" FROM PUBLIC;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN REVOKE ALL ON "ParentSecurity", "ParentChildControl", "ParentTeacherMessage", "ParentSupportTicket", "StudentGameTimeInterval" FROM anon; END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN REVOKE ALL ON "ParentSecurity", "ParentChildControl", "ParentTeacherMessage", "ParentSupportTicket", "StudentGameTimeInterval" FROM authenticated; END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN REVOKE ALL ON "ParentSecurity", "ParentChildControl", "ParentTeacherMessage", "ParentSupportTicket", "StudentGameTimeInterval" FROM service_role; END IF;
END $$;
