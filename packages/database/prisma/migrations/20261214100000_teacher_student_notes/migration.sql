CREATE TABLE "TeacherStudentNote" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "teacherId" TEXT NOT NULL,
  "studentId" TEXT NOT NULL,
  "courseId" TEXT NOT NULL,
  "authorId" TEXT NOT NULL,
  "body" VARCHAR(3000) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "TeacherStudentNote_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "TeacherProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "TeacherStudentNote_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "StudentProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "TeacherStudentNote_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "TeacherStudentNote_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "TeacherStudentNote_body_check" CHECK (length(trim("body")) BETWEEN 1 AND 3000)
);
CREATE INDEX "TeacherStudentNote_teacherId_studentId_createdAt_idx" ON "TeacherStudentNote"("teacherId", "studentId", "createdAt");
CREATE INDEX "TeacherStudentNote_courseId_createdAt_idx" ON "TeacherStudentNote"("courseId", "createdAt");
ALTER TABLE "TeacherStudentNote" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "TeacherStudentNote" FROM PUBLIC;
DO $$ BEGIN
 IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN REVOKE ALL ON TABLE "TeacherStudentNote" FROM anon; END IF;
 IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN REVOKE ALL ON TABLE "TeacherStudentNote" FROM authenticated; END IF;
 IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN REVOKE ALL ON TABLE "TeacherStudentNote" FROM service_role; END IF;
END $$;
