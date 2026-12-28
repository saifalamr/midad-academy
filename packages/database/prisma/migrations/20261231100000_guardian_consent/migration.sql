-- Returning to a former guardian must not reactivate an earlier opt-in.
CREATE FUNCTION invalidate_board_consent() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD."parentId" IS DISTINCT FROM NEW."parentId" THEN
    UPDATE "StudentLeaderboardConsent" SET "consentedAt"=NULL, "updatedAt"=CURRENT_TIMESTAMP
      WHERE "studentId"=NEW.id AND "consentedAt" IS NOT NULL;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER guardian_changed AFTER UPDATE OF "parentId" ON "StudentProfile"
FOR EACH ROW EXECUTE FUNCTION invalidate_board_consent();
