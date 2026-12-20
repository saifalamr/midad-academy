CREATE TABLE "AcademyCoupon" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "code" TEXT NOT NULL,
  "description" TEXT NOT NULL DEFAULT '',
  "kind" TEXT NOT NULL,
  "value" DECIMAL(12,2) NOT NULL,
  "currency" TEXT,
  "courseId" TEXT,
  "startsAt" TIMESTAMP(3),
  "endsAt" TIMESTAMP(3),
  "maxRedemptions" INTEGER,
  "published" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL
);
ALTER TABLE "AcademyCoupon" ADD CONSTRAINT "AcademyCoupon_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE UNIQUE INDEX "AcademyCoupon_code_key" ON "AcademyCoupon"("code");
CREATE INDEX "AcademyCoupon_published_startsAt_endsAt_idx" ON "AcademyCoupon"("published", "startsAt", "endsAt");
ALTER TABLE "AcademyCoupon" ADD CONSTRAINT "AcademyCoupon_value_check" CHECK ("value" > 0);
ALTER TABLE "AcademyCoupon" ADD CONSTRAINT "AcademyCoupon_kind_check" CHECK ("kind" IN ('PERCENT', 'FIXED'));
ALTER TABLE "AcademyCoupon" ADD CONSTRAINT "AcademyCoupon_percent_check" CHECK ("kind" <> 'PERCENT' OR "value" <= 100);
ALTER TABLE "AcademyCoupon" ADD CONSTRAINT "AcademyCoupon_limit_check" CHECK ("maxRedemptions" IS NULL OR "maxRedemptions" > 0);
ALTER TABLE "AcademyCoupon" ADD CONSTRAINT "AcademyCoupon_dates_check" CHECK ("endsAt" IS NULL OR "startsAt" IS NULL OR "endsAt" > "startsAt");
ALTER TABLE "AcademyCoupon" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON "AcademyCoupon" FROM PUBLIC;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN REVOKE ALL ON "AcademyCoupon" FROM anon; END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN REVOKE ALL ON "AcademyCoupon" FROM authenticated; END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN REVOKE ALL ON "AcademyCoupon" FROM service_role; END IF;
END $$;
