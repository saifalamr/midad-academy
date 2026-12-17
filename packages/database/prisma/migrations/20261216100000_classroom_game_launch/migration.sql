ALTER TABLE "TeacherGameAssignment"
  ADD COLUMN "launchedAt" TIMESTAMP(3),
  ADD COLUMN "endedAt" TIMESTAMP(3);

CREATE INDEX "TeacherGameAssignment_sessionId_launchedAt_endedAt_idx"
  ON "TeacherGameAssignment"("sessionId", "launchedAt", "endedAt");
