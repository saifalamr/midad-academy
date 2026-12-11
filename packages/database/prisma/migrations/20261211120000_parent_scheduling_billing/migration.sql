-- AlterTable
ALTER TABLE "Course" ADD COLUMN     "renewalCourseId" TEXT,
ADD COLUMN     "renewalOpenAt" TIMESTAMP(3),
ADD COLUMN     "subscriptionEndsAt" TIMESTAMP(3),
ADD COLUMN     "includedLessons" INTEGER;

-- AlterTable
ALTER TABLE "ClassSession" ADD COLUMN     "individualStudentId" TEXT;

-- CreateTable
CREATE TABLE "TeacherLessonSlot" (
    "id" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "teacherId" TEXT NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "durationMinutes" INTEGER NOT NULL,
    "proposedById" TEXT NOT NULL,
    "approvedAt" TIMESTAMP(3),
    "approvedById" TEXT,
    "canceledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TeacherLessonSlot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ParentLessonBooking" (
    "id" TEXT NOT NULL,
    "parentId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "slotId" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "requestKey" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'CONFIRMED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ParentLessonBooking_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ParentScheduleRequest" (
    "id" TEXT NOT NULL,
    "parentId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "originalSessionId" TEXT NOT NULL,
    "requestedSlotId" TEXT,
    "replacementSessionId" TEXT,
    "kind" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "requestKey" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "response" TEXT NOT NULL DEFAULT '',
    "decidedById" TEXT,
    "decidedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ParentScheduleRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ParentRenewalConsent" (
    "id" TEXT NOT NULL,
    "parentId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "renewalCourseId" TEXT NOT NULL,
    "priceSnapshot" DOUBLE PRECISION NOT NULL,
    "currencySnapshot" TEXT NOT NULL,
    "termsSnapshot" TEXT NOT NULL,
    "consentedAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ParentRenewalConsent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ParentPaymentInvoice" (
    "id" TEXT NOT NULL,
    "paymentId" TEXT NOT NULL,
    "invoiceNumber" TEXT NOT NULL,
    "pdf" BYTEA NOT NULL,
    "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "issuedById" TEXT NOT NULL,

    CONSTRAINT "ParentPaymentInvoice_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TeacherLessonSlot_courseId_approvedAt_startsAt_idx" ON "TeacherLessonSlot"("courseId", "approvedAt", "startsAt");

-- CreateIndex
CREATE UNIQUE INDEX "TeacherLessonSlot_teacherId_startsAt_key" ON "TeacherLessonSlot"("teacherId", "startsAt");

-- CreateIndex
CREATE UNIQUE INDEX "ParentLessonBooking_slotId_key" ON "ParentLessonBooking"("slotId");

-- CreateIndex
CREATE UNIQUE INDEX "ParentLessonBooking_sessionId_key" ON "ParentLessonBooking"("sessionId");

-- CreateIndex
CREATE INDEX "ParentLessonBooking_studentId_createdAt_idx" ON "ParentLessonBooking"("studentId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ParentLessonBooking_parentId_requestKey_key" ON "ParentLessonBooking"("parentId", "requestKey");

-- CreateIndex
CREATE UNIQUE INDEX "ParentScheduleRequest_replacementSessionId_key" ON "ParentScheduleRequest"("replacementSessionId");

-- CreateIndex
CREATE INDEX "ParentScheduleRequest_studentId_createdAt_idx" ON "ParentScheduleRequest"("studentId", "createdAt");

-- CreateIndex
CREATE INDEX "ParentScheduleRequest_status_createdAt_idx" ON "ParentScheduleRequest"("status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ParentScheduleRequest_parentId_requestKey_key" ON "ParentScheduleRequest"("parentId", "requestKey");

-- CreateIndex
CREATE UNIQUE INDEX "ParentRenewalConsent_parentId_studentId_courseId_key" ON "ParentRenewalConsent"("parentId", "studentId", "courseId");

-- CreateIndex
CREATE UNIQUE INDEX "ParentPaymentInvoice_paymentId_key" ON "ParentPaymentInvoice"("paymentId");

-- CreateIndex
CREATE UNIQUE INDEX "ParentPaymentInvoice_invoiceNumber_key" ON "ParentPaymentInvoice"("invoiceNumber");

-- CreateIndex
CREATE INDEX "ClassSession_individualStudentId_scheduledAt_idx" ON "ClassSession"("individualStudentId", "scheduledAt");

-- AddForeignKey
ALTER TABLE "Course" ADD CONSTRAINT "Course_renewalCourseId_fkey" FOREIGN KEY ("renewalCourseId") REFERENCES "Course"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClassSession" ADD CONSTRAINT "ClassSession_individualStudentId_fkey" FOREIGN KEY ("individualStudentId") REFERENCES "StudentProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeacherLessonSlot" ADD CONSTRAINT "TeacherLessonSlot_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeacherLessonSlot" ADD CONSTRAINT "TeacherLessonSlot_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "TeacherProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ParentLessonBooking" ADD CONSTRAINT "ParentLessonBooking_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "ParentProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ParentLessonBooking" ADD CONSTRAINT "ParentLessonBooking_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "StudentProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ParentLessonBooking" ADD CONSTRAINT "ParentLessonBooking_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ParentLessonBooking" ADD CONSTRAINT "ParentLessonBooking_slotId_fkey" FOREIGN KEY ("slotId") REFERENCES "TeacherLessonSlot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ParentLessonBooking" ADD CONSTRAINT "ParentLessonBooking_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "ClassSession"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ParentScheduleRequest" ADD CONSTRAINT "ParentScheduleRequest_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "ParentProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ParentScheduleRequest" ADD CONSTRAINT "ParentScheduleRequest_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "StudentProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ParentScheduleRequest" ADD CONSTRAINT "ParentScheduleRequest_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ParentScheduleRequest" ADD CONSTRAINT "ParentScheduleRequest_originalSessionId_fkey" FOREIGN KEY ("originalSessionId") REFERENCES "ClassSession"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ParentScheduleRequest" ADD CONSTRAINT "ParentScheduleRequest_replacementSessionId_fkey" FOREIGN KEY ("replacementSessionId") REFERENCES "ClassSession"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ParentScheduleRequest" ADD CONSTRAINT "ParentScheduleRequest_requestedSlotId_fkey" FOREIGN KEY ("requestedSlotId") REFERENCES "TeacherLessonSlot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ParentRenewalConsent" ADD CONSTRAINT "ParentRenewalConsent_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "ParentProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ParentRenewalConsent" ADD CONSTRAINT "ParentRenewalConsent_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "StudentProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ParentRenewalConsent" ADD CONSTRAINT "ParentRenewalConsent_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ParentPaymentInvoice" ADD CONSTRAINT "ParentPaymentInvoice_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "Payment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ParentPaymentInvoice" ADD CONSTRAINT "ParentPaymentInvoice_issuedById_fkey" FOREIGN KEY ("issuedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Preserve existing rows; validate only new scheduling and consent records.
ALTER TABLE "TeacherLessonSlot" ADD CONSTRAINT "TeacherLessonSlot_duration_positive" CHECK ("durationMinutes" BETWEEN 15 AND 240);
ALTER TABLE "ParentLessonBooking" ADD CONSTRAINT "ParentLessonBooking_status_valid" CHECK ("status" IN ('CONFIRMED', 'REPLACED', 'CANCELLED'));
ALTER TABLE "ParentScheduleRequest" ADD CONSTRAINT "ParentScheduleRequest_kind_status_valid" CHECK ("kind" IN ('RESCHEDULE', 'MAKEUP') AND "status" IN ('PENDING', 'APPROVED', 'DECLINED'));
ALTER TABLE "Course" ADD CONSTRAINT "Course_renewal_open_before_end" CHECK ("renewalOpenAt" IS NULL OR "subscriptionEndsAt" IS NULL OR "renewalOpenAt" <= "subscriptionEndsAt");
ALTER TABLE "Course" ADD CONSTRAINT "Course_included_lessons_nonnegative" CHECK ("includedLessons" IS NULL OR "includedLessons" BETWEEN 0 AND 1000);

-- New sensitive tables remain API-only even on hosted database platforms with
-- broad default table grants. The existing application owner retains access.
DO $$
DECLARE app_table text; api_role text;
BEGIN
  FOREACH app_table IN ARRAY ARRAY['TeacherLessonSlot', 'ParentLessonBooking', 'ParentScheduleRequest', 'ParentRenewalConsent', 'ParentPaymentInvoice'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', app_table);
    FOREACH api_role IN ARRAY ARRAY['anon', 'authenticated', 'service_role'] LOOP
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = api_role) THEN
        EXECUTE format('REVOKE ALL ON TABLE public.%I FROM %I', app_table, api_role);
      END IF;
    END LOOP;
  END LOOP;
END $$;
