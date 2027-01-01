CREATE TABLE "StudentRoom" (
  "studentId" TEXT PRIMARY KEY REFERENCES "StudentProfile"("id") ON UPDATE CASCADE ON DELETE CASCADE,
  "layout" JSONB NOT NULL CHECK(jsonb_typeof("layout")='object')
);
ALTER TABLE "StudentRoom" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "StudentRoom" FROM PUBLIC;
DO $$
DECLARE api_role TEXT;
BEGIN
  FOREACH api_role IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = api_role) THEN
      EXECUTE format('REVOKE ALL ON TABLE public."StudentRoom" FROM %I', api_role);
    END IF;
  END LOOP;
END $$;
