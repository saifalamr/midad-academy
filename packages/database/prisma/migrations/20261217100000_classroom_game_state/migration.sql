ALTER TABLE "TeacherGameAssignment"
  ADD COLUMN "versionId" TEXT,
  ADD COLUMN "presentation" JSONB,
  ADD COLUMN "questionIndex" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "revealedAt" TIMESTAMP(3),
  ADD COLUMN "pausedAt" TIMESTAMP(3);

ALTER TABLE "TeacherGameAssignment" DROP CONSTRAINT "TeacherGameAssignment_mode_check";
ALTER TABLE "TeacherGameAssignment" ADD CONSTRAINT "TeacherGameAssignment_mode_check"
  CHECK ("mode" IN ('CLASSROOM', 'CLASSROOM_INDIVIDUAL', 'CLASSROOM_GROUP', 'HOMEWORK'));

ALTER TABLE "EducationalGameAttempt" ADD COLUMN "classroomAssignmentId" TEXT;
CREATE UNIQUE INDEX "EducationalGameAttempt_classroomAssignmentId_studentId_key"
  ON "EducationalGameAttempt"("classroomAssignmentId", "studentId");
ALTER TABLE "EducationalGameAttempt" ADD CONSTRAINT "EducationalGameAttempt_classroomAssignmentId_fkey"
  FOREIGN KEY ("classroomAssignmentId") REFERENCES "TeacherGameAssignment"("id") ON DELETE SET NULL ON UPDATE CASCADE;
