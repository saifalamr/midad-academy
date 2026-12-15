CREATE TABLE "StaffMfa" (
  "userId" TEXT NOT NULL PRIMARY KEY,
  "encryptedSecret" TEXT NOT NULL,
  "enabledAt" TIMESTAMP(3),
  "pendingExpiresAt" TIMESTAMP(3),
  "lastUsedStep" INTEGER NOT NULL DEFAULT -1,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "StaffMfa_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE TABLE "StaffRecoveryCode" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "userId" TEXT NOT NULL,
  "codeHash" TEXT NOT NULL,
  "usedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "StaffRecoveryCode_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "StaffRecoveryCode_userId_codeHash_key" ON "StaffRecoveryCode"("userId", "codeHash");
CREATE INDEX "StaffRecoveryCode_userId_usedAt_idx" ON "StaffRecoveryCode"("userId", "usedAt");
ALTER TABLE "StaffMfa" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "StaffRecoveryCode" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "StaffMfa", "StaffRecoveryCode" FROM PUBLIC;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN REVOKE ALL ON TABLE "StaffMfa", "StaffRecoveryCode" FROM anon; END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN REVOKE ALL ON TABLE "StaffMfa", "StaffRecoveryCode" FROM authenticated; END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN REVOKE ALL ON TABLE "StaffMfa", "StaffRecoveryCode" FROM service_role; END IF;
END $$;
ALTER TABLE "ParentTeacherMessage" ADD COLUMN "teacherReadAt" TIMESTAMP(3);
CREATE TABLE "TeacherProgressReport" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "studentId" TEXT NOT NULL,
  "courseId" TEXT NOT NULL,
  "teacherId" TEXT NOT NULL,
  "title" VARCHAR(160) NOT NULL,
  "note" VARCHAR(3000) NOT NULL DEFAULT '',
  "snapshot" JSONB NOT NULL,
  "publishedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "TeacherProgressReport_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "StudentProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "TeacherProgressReport_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "TeacherProgressReport_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "TeacherProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "TeacherProgressReport_teacherId_createdAt_idx" ON "TeacherProgressReport"("teacherId", "createdAt");
CREATE INDEX "TeacherProgressReport_studentId_publishedAt_idx" ON "TeacherProgressReport"("studentId", "publishedAt");
ALTER TABLE "TeacherProgressReport" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "TeacherProgressReport" FROM PUBLIC;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN REVOKE ALL ON TABLE "TeacherProgressReport" FROM anon; END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN REVOKE ALL ON TABLE "TeacherProgressReport" FROM authenticated; END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN REVOKE ALL ON TABLE "TeacherProgressReport" FROM service_role; END IF;
END $$;
