ALTER TABLE "AcademyCoupon"
 ALTER COLUMN value TYPE DECIMAL(14,4),
 ADD COLUMN active BOOLEAN NOT NULL DEFAULT false,
 ADD COLUMN "courseIds" TEXT[] NOT NULL DEFAULT '{}',
 ADD COLUMN "perAccount" INTEGER CHECK ("perAccount">0),
 ADD COLUMN "perStudent" INTEGER CHECK ("perStudent">0),
 ADD COLUMN "allowNew" BOOLEAN NOT NULL DEFAULT true,
 ADD COLUMN "allowRenewal" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "CourseApplication"
 ADD COLUMN "originalAmount" DECIMAL(20,4),
 ADD COLUMN "discountAmount" DECIMAL(20,4),
 ADD COLUMN pricing JSONB,
 ADD COLUMN "couponId" TEXT REFERENCES "AcademyCoupon"(id) ON DELETE RESTRICT ON UPDATE CASCADE,
 ADD COLUMN "couponState" TEXT,
 ADD CHECK (("couponId" IS NULL AND "couponState" IS NULL) OR
 ("couponId" IS NOT NULL AND "couponState" IS NOT NULL AND "couponState" IN ('RESERVED','CONFIRMED','RELEASED'))),
 ADD CHECK ("discountAmount" BETWEEN 0 AND "originalAmount");
CREATE INDEX "CourseApplication_couponId_couponState_parentId_studentId_idx"
 ON "CourseApplication"("couponId","couponState","parentId","studentId");
CREATE TABLE "SiblingRule" (
 id TEXT PRIMARY KEY, enabled BOOLEAN NOT NULL, percent DECIMAL(5,2) NOT NULL CHECK(percent>0 AND percent<=100),
 minimum INTEGER NOT NULL CHECK(minimum>0), "courseIds" TEXT[] NOT NULL, statuses TEXT[] NOT NULL,
 "paidOnly" BOOLEAN NOT NULL, "allowNew" BOOLEAN NOT NULL, "allowRenewal" BOOLEAN NOT NULL,
 "startsAt" TIMESTAMP(3), "endsAt" TIMESTAMP(3), "updatedAt" TIMESTAMP(3) NOT NULL
);
ALTER TABLE "SiblingRule" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON "SiblingRule" FROM PUBLIC;
DO $$ DECLARE r text; BEGIN
FOREACH r IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
 IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname=r) THEN EXECUTE format('REVOKE ALL ON "SiblingRule" FROM %I',r); END IF;
END LOOP; END $$;
CREATE FUNCTION protect_completed_pricing() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF (OLD."couponState"='CONFIRMED' OR (OLD.pricing IS NOT NULL AND
 (OLD.status='APPROVED' OR OLD."paymentStatus" IN ('PAID','REFUNDED','PROMOTIONAL'))))
 AND ROW(NEW.pricing,NEW."couponId",NEW."couponState",NEW."originalAmount",NEW."discountAmount",NEW."quotedAmount",NEW.currency)
 IS DISTINCT FROM ROW(OLD.pricing,OLD."couponId",OLD."couponState",OLD."originalAmount",OLD."discountAmount",OLD."quotedAmount",OLD.currency)
 THEN RAISE EXCEPTION 'Completed pricing is immutable'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER protect_completed_pricing BEFORE UPDATE ON "CourseApplication"
 FOR EACH ROW EXECUTE FUNCTION protect_completed_pricing();
