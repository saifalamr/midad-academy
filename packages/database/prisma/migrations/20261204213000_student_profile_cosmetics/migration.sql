CREATE TYPE "StudentCosmeticKind" AS ENUM ('FRAME', 'TITLE', 'AVATAR');

ALTER TABLE "StudentProfile"
  ADD COLUMN "uiLanguage" TEXT NOT NULL DEFAULT 'ar',
  ADD COLUMN "uiTheme" TEXT NOT NULL DEFAULT 'light',
  ADD COLUMN "autoSpeak" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE "StudentCosmeticItem" (
  "id" TEXT NOT NULL,
  "kind" "StudentCosmeticKind" NOT NULL,
  "name" TEXT NOT NULL,
  "imageUrl" TEXT,
  "approved" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "StudentCosmeticItem_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "StudentCosmeticItem_kind_approved_idx" ON "StudentCosmeticItem"("kind", "approved");

CREATE TABLE "StudentCosmeticOwnership" (
  "studentId" TEXT NOT NULL,
  "itemId" TEXT NOT NULL,
  "grantedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "StudentCosmeticOwnership_pkey" PRIMARY KEY ("studentId", "itemId")
);
CREATE INDEX "StudentCosmeticOwnership_itemId_idx" ON "StudentCosmeticOwnership"("itemId");
ALTER TABLE "StudentCosmeticOwnership" ADD CONSTRAINT "StudentCosmeticOwnership_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "StudentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "StudentCosmeticOwnership" ADD CONSTRAINT "StudentCosmeticOwnership_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "StudentCosmeticItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "StudentCosmeticSelection" (
  "studentId" TEXT NOT NULL,
  "kind" "StudentCosmeticKind" NOT NULL,
  "itemId" TEXT NOT NULL,
  "selectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "StudentCosmeticSelection_pkey" PRIMARY KEY ("studentId", "kind")
);
CREATE INDEX "StudentCosmeticSelection_itemId_idx" ON "StudentCosmeticSelection"("itemId");
ALTER TABLE "StudentCosmeticSelection" ADD CONSTRAINT "StudentCosmeticSelection_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "StudentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "StudentCosmeticSelection" ADD CONSTRAINT "StudentCosmeticSelection_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "StudentCosmeticItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- These are server-owned application tables, not browser Data API resources.
DO $$
DECLARE
  app_table text;
  api_role text;
BEGIN
  FOREACH app_table IN ARRAY ARRAY['StudentCosmeticItem', 'StudentCosmeticOwnership', 'StudentCosmeticSelection'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', app_table);
    FOREACH api_role IN ARRAY ARRAY['anon', 'authenticated', 'service_role'] LOOP
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = api_role) THEN
        EXECUTE format('REVOKE ALL ON TABLE public.%I FROM %I', app_table, api_role);
      END IF;
    END LOOP;
  END LOOP;
END $$;
