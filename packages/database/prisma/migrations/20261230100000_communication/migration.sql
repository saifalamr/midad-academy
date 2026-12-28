ALTER TABLE "User" ADD COLUMN communication JSONB;
ALTER TABLE "WhatsAppNotification"
 ALTER COLUMN "studentId" DROP NOT NULL,
 ADD COLUMN channel TEXT NOT NULL DEFAULT 'WHATSAPP' CHECK(channel IN ('WHATSAPP','EMAIL')),
 ADD COLUMN context JSONB,
 ADD COLUMN "deliveredAt" TIMESTAMP(3),
 ADD COLUMN retryable BOOLEAN NOT NULL DEFAULT FALSE;
CREATE INDEX "WhatsAppNotification_channel_providerId_idx" ON "WhatsAppNotification"(channel,"providerId");
ALTER TABLE "AcademyNotice" ADD COLUMN "eventKey" TEXT;
CREATE UNIQUE INDEX "AcademyNotice_eventKey_key" ON "AcademyNotice" ("eventKey");
ALTER TABLE "StudentNotification" ADD COLUMN "eventKey" TEXT;
CREATE UNIQUE INDEX "StudentNotification_eventKey_key" ON "StudentNotification" ("eventKey");
CREATE TABLE "CommunicationRule" (kind TEXT PRIMARY KEY, settings JSONB NOT NULL, "updatedAt" TIMESTAMP(3) NOT NULL);
ALTER TABLE "CommunicationRule" ENABLE ROW LEVEL SECURITY;
