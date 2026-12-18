CREATE TABLE "WhiteboardUpdate" (
  "id" BIGSERIAL PRIMARY KEY,
  "courseId" TEXT NOT NULL,
  "state" BYTEA NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "WhiteboardUpdate_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "WhiteboardUpdate_courseId_id_idx" ON "WhiteboardUpdate"("courseId", "id");
ALTER TABLE "WhiteboardUpdate" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "ClassSession" ADD COLUMN "cameraVersion" INTEGER NOT NULL DEFAULT 0;
CREATE TABLE "SessionCameraRestriction" (
  "sessionId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  CONSTRAINT "SessionCameraRestriction_pkey" PRIMARY KEY ("sessionId", "userId"),
  CONSTRAINT "SessionCameraRestriction_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "ClassSession"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "SessionCameraRestriction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "SessionCameraRestriction_userId_idx" ON "SessionCameraRestriction"("userId");
ALTER TABLE "SessionCameraRestriction" ENABLE ROW LEVEL SECURITY;
