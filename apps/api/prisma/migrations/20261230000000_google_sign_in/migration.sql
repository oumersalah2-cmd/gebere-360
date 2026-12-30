ALTER TABLE "Credential" ALTER COLUMN "passwordHash" DROP NOT NULL;
ALTER TABLE "Credential" ADD COLUMN IF NOT EXISTS "googleSubject" TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS "Credential_googleSubject_key" ON "Credential"("googleSubject");

CREATE TABLE IF NOT EXISTS "GoogleSignInChallenge" (
  "id" TEXT PRIMARY KEY,
  "nonce" TEXT NOT NULL,
  "userId" TEXT,
  "expiresAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX IF NOT EXISTS "GoogleSignInChallenge_expiresAt_idx" ON "GoogleSignInChallenge"("expiresAt");
ALTER TABLE "GoogleSignInChallenge" ENABLE ROW LEVEL SECURITY;
