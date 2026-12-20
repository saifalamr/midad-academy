CREATE TABLE "AcademySettings" (
  "id" TEXT NOT NULL PRIMARY KEY DEFAULT 'academy',
  "nameArabic" TEXT NOT NULL DEFAULT 'أكاديمية مداد لتعليم العربية',
  "timeZone" TEXT NOT NULL DEFAULT 'Asia/Riyadh',
  "defaultLanguage" TEXT NOT NULL DEFAULT 'ar',
  "version" INTEGER NOT NULL DEFAULT 1,
  "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE TABLE "AdminAnnouncement" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "audience" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "href" TEXT NOT NULL DEFAULT '',
  "status" TEXT NOT NULL DEFAULT 'DRAFT',
  "recipientCount" INTEGER NOT NULL DEFAULT 0,
  "createdById" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "publishedAt" TIMESTAMP(3)
);
CREATE INDEX "AdminAnnouncement_createdAt_idx" ON "AdminAnnouncement"("createdAt");
ALTER TABLE "AdminAnnouncement" ADD CONSTRAINT "AdminAnnouncement_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "AdminAnnouncement" ADD CONSTRAINT "AdminAnnouncement_status_check" CHECK ("status" IN ('DRAFT','PUBLISHED'));
ALTER TABLE "AdminAnnouncement" ADD CONSTRAINT "AdminAnnouncement_audience_check" CHECK ("audience" IN ('ACTIVE_PARENTS','TEACHERS','GROUP_PARENTS'));
CREATE TABLE "AdminNotificationTemplate" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "key" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "channel" TEXT NOT NULL DEFAULT 'IN_APP',
  "active" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE UNIQUE INDEX "AdminNotificationTemplate_key_key" ON "AdminNotificationTemplate"("key");
ALTER TABLE "AdminNotificationTemplate" ADD CONSTRAINT "AdminNotificationTemplate_channel_check" CHECK ("channel" = 'IN_APP');
ALTER TABLE "AcademySettings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AdminAnnouncement" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AdminNotificationTemplate" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON "AcademySettings", "AdminAnnouncement", "AdminNotificationTemplate" FROM PUBLIC;
DO $$ BEGIN
 IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN REVOKE ALL ON "AcademySettings", "AdminAnnouncement", "AdminNotificationTemplate" FROM anon; END IF;
 IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN REVOKE ALL ON "AcademySettings", "AdminAnnouncement", "AdminNotificationTemplate" FROM authenticated; END IF;
 IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN REVOKE ALL ON "AcademySettings", "AdminAnnouncement", "AdminNotificationTemplate" FROM service_role; END IF;
END $$;
