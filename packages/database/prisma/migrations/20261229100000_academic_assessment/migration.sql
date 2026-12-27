ALTER TABLE "SessionHomework" ADD COLUMN "deadlineMode" TEXT,
  ADD COLUMN "deadlineZone" TEXT,
  ADD COLUMN "latePolicy" TEXT NOT NULL DEFAULT 'ACCEPT' CHECK ("latePolicy" IN ('ACCEPT','REJECT'));
ALTER TABLE "HomeworkSubmission" ADD COLUMN "late" BOOLEAN,
  ADD COLUMN "submissionDeadline" TIMESTAMP(3);
