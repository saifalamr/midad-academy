-- Existing Batch A records have no presentations; the object default keeps this additive.
ALTER TABLE "EducationalGameAttempt" ADD COLUMN "presentation" JSONB NOT NULL DEFAULT '{}'::jsonb;
