ALTER TABLE "SessionHomework" ADD COLUMN "maxAttempts" INTEGER NOT NULL DEFAULT 1 CHECK ("maxAttempts" >= 1);
ALTER TABLE "TeacherGameAssignment" ADD COLUMN "maxAttempts" INTEGER NOT NULL DEFAULT 1 CHECK ("maxAttempts" >= 1);
ALTER TABLE "TeacherGameAssignment" ADD COLUMN "assessed" BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE "TeacherGameAssignment" ADD COLUMN "dueAt" TIMESTAMP(3);
ALTER TABLE "TeacherGameAssignment" ADD COLUMN "deadlineZone" TEXT;
ALTER TABLE "TeacherGameAssignment" ADD COLUMN "deadlineMode" TEXT;
ALTER TABLE "TeacherGameAssignment" ADD COLUMN "latePolicy" TEXT NOT NULL DEFAULT 'ACCEPT' CHECK ("latePolicy" IN ('ACCEPT','REJECT'));
ALTER TABLE "HomeworkSubmission" ADD COLUMN "attemptNo" INTEGER NOT NULL DEFAULT 1 CHECK ("attemptNo" >= 1);
CREATE UNIQUE INDEX "HomeworkSubmission_attempt_key" ON "HomeworkSubmission" ("sessionId", "studentId", "attemptNo");
DROP INDEX "HomeworkSubmission_sessionId_studentId_key";
ALTER TABLE "HomeworkSubmission" ADD COLUMN "accepted" BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE "HomeworkAudio" ADD COLUMN "attemptNo" INTEGER NOT NULL DEFAULT 1 CHECK ("attemptNo" >= 1);
CREATE UNIQUE INDEX "HomeworkAudio_attempt_key" ON "HomeworkAudio" ("sessionId", "studentId", "questionId", "attemptNo");
DROP INDEX "HomeworkAudio_sessionId_studentId_questionId_key";
ALTER TABLE "EducationalGameAttempt" ADD COLUMN "attemptNo" INTEGER NOT NULL DEFAULT 1 CHECK ("attemptNo" >= 1);
CREATE UNIQUE INDEX "EducationalGameAttempt_attempt_key" ON "EducationalGameAttempt" ("classroomAssignmentId", "studentId", "attemptNo");
DROP INDEX "EducationalGameAttempt_classroomAssignmentId_studentId_key";
ALTER TABLE "EducationalGameAttempt" ADD COLUMN "accepted" BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE "EducationalGameAttempt" ADD COLUMN "publishedAt" TIMESTAMP(3);
ALTER TABLE "EducationalGameAttempt" ADD COLUMN "academicFeedback" TEXT;
ALTER TABLE "EducationalGameAttempt" ADD COLUMN "late" BOOLEAN;
ALTER TABLE "EducationalGameAttempt" ADD COLUMN "submissionDeadline" TIMESTAMP(3);

CREATE UNIQUE INDEX "one_selected_homework" ON "HomeworkSubmission" ("sessionId","studentId") WHERE accepted;
CREATE UNIQUE INDEX "one_selected_game" ON "EducationalGameAttempt" ("classroomAssignmentId","studentId") WHERE accepted;
CREATE TABLE "AcademicPermission" (
 id TEXT PRIMARY KEY,
 "sessionId" TEXT REFERENCES "SessionHomework"("sessionId") ON DELETE CASCADE ON UPDATE CASCADE,
 "assignmentId" TEXT REFERENCES "TeacherGameAssignment"(id) ON DELETE CASCADE ON UPDATE CASCADE,
 "studentId" TEXT NOT NULL REFERENCES "StudentProfile"(id) ON DELETE CASCADE ON UPDATE CASCADE,
 "dueAt" TIMESTAMP(3), "deadlineZone" TEXT, "deadlineMode" TEXT,
 "allowedThrough" INTEGER NOT NULL DEFAULT 1 CHECK ("allowedThrough" >= 1),
 "expiresAt" TIMESTAMP(3),
 CHECK (("sessionId" IS NULL) <> ("assignmentId" IS NULL))
);
CREATE UNIQUE INDEX "AcademicPermission_sessionId_studentId_key" ON "AcademicPermission" ("sessionId","studentId");
CREATE UNIQUE INDEX "AcademicPermission_assignmentId_studentId_key" ON "AcademicPermission" ("assignmentId","studentId");
CREATE INDEX "AcademicPermission_studentId_idx" ON "AcademicPermission" ("studentId");
ALTER TABLE "AcademicPermission" ENABLE ROW LEVEL SECURITY;
