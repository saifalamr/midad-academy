-- Optional fields preserve every existing child and login record.
ALTER TABLE "StudentProfile"
  ADD COLUMN "dateOfBirth" DATE,
  ADD COLUMN "homeLanguage" TEXT,
  ADD COLUMN "learningPreferences" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
