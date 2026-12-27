ALTER TABLE "CourseApplication" ADD COLUMN "renewalEnrollmentId" TEXT;
CREATE INDEX "CourseApplication_renewalEnrollmentId_idx" ON "CourseApplication"("renewalEnrollmentId");
ALTER TABLE "CourseApplication" ADD CONSTRAINT "CourseApplication_renewalEnrollmentId_fkey"
 FOREIGN KEY ("renewalEnrollmentId") REFERENCES "Enrollment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
