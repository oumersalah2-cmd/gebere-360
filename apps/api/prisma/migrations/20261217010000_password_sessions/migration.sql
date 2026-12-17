CREATE TABLE "Credential" (
  "userId" TEXT PRIMARY KEY REFERENCES "user_profiles"("id") ON UPDATE CASCADE ON DELETE CASCADE,
  "passwordHash" TEXT NOT NULL,
  "resetHash" TEXT UNIQUE,
  "resetExpires" TIMESTAMP(3)
);
CREATE TABLE "AuthSession" (
  id TEXT PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES "Credential"("userId") ON UPDATE CASCADE ON DELETE CASCADE,
  "refreshHash" TEXT NOT NULL UNIQUE,
  "expiresAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "AuthSession_userId_idx" ON "AuthSession"("userId");
