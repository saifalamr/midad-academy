-- AlterTable
ALTER TABLE "Course" ADD COLUMN     "bankTransferEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "bankTransferInstructions" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "format" TEXT NOT NULL DEFAULT 'UNSPECIFIED',
ADD COLUMN     "onlinePaymentEnabled" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "CourseApplication" ADD COLUMN     "bankTransferReference" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "bankTransferSubmittedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "PlacementQuestion" (
    "id" TEXT NOT NULL,
    "prompt" TEXT NOT NULL,
    "stimulus" TEXT,
    "choices" JSONB NOT NULL,
    "images" JSONB,
    "position" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlacementQuestion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlacementAttempt" (
    "id" TEXT NOT NULL,
    "parentId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "courseId" TEXT,
    "answers" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'SUBMITTED',
    "recommendedLevel" TEXT,
    "teacherNote" TEXT NOT NULL DEFAULT '',
    "reviewerId" TEXT,
    "assignedTeacherId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedAt" TIMESTAMP(3),

    CONSTRAINT "PlacementAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TeacherAssessmentSlot" (
    "id" TEXT NOT NULL,
    "teacherId" TEXT NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "durationMinutes" INTEGER NOT NULL,
    "parentId" TEXT,
    "studentId" TEXT,
    "attemptId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TeacherAssessmentSlot_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PlacementQuestion_active_position_idx" ON "PlacementQuestion"("active", "position");

-- CreateIndex
CREATE INDEX "PlacementAttempt_parentId_createdAt_idx" ON "PlacementAttempt"("parentId", "createdAt");

-- CreateIndex
CREATE INDEX "PlacementAttempt_studentId_createdAt_idx" ON "PlacementAttempt"("studentId", "createdAt");

-- CreateIndex
CREATE INDEX "TeacherAssessmentSlot_startsAt_studentId_idx" ON "TeacherAssessmentSlot"("startsAt", "studentId");

-- CreateIndex
CREATE UNIQUE INDEX "TeacherAssessmentSlot_teacherId_startsAt_key" ON "TeacherAssessmentSlot"("teacherId", "startsAt");

-- AddForeignKey
ALTER TABLE "PlacementAttempt" ADD CONSTRAINT "PlacementAttempt_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "ParentProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlacementAttempt" ADD CONSTRAINT "PlacementAttempt_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "StudentProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlacementAttempt" ADD CONSTRAINT "PlacementAttempt_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlacementAttempt" ADD CONSTRAINT "PlacementAttempt_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlacementAttempt" ADD CONSTRAINT "PlacementAttempt_assignedTeacherId_fkey" FOREIGN KEY ("assignedTeacherId") REFERENCES "TeacherProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeacherAssessmentSlot" ADD CONSTRAINT "TeacherAssessmentSlot_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "TeacherProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeacherAssessmentSlot" ADD CONSTRAINT "TeacherAssessmentSlot_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "ParentProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeacherAssessmentSlot" ADD CONSTRAINT "TeacherAssessmentSlot_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "StudentProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeacherAssessmentSlot" ADD CONSTRAINT "TeacherAssessmentSlot_attemptId_fkey" FOREIGN KEY ("attemptId") REFERENCES "PlacementAttempt"("id") ON DELETE SET NULL ON UPDATE CASCADE;
