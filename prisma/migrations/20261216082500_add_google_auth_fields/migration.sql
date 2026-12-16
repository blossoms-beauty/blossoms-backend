-- Add Google OAuth subject identifier and profile avatar URL to User.
ALTER TABLE "User"
  ADD COLUMN "googleId" TEXT,
  ADD COLUMN "avatar" TEXT;

CREATE UNIQUE INDEX "User_googleId_key" ON "User"("googleId");
