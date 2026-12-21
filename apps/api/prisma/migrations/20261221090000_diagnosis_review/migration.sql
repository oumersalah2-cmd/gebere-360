CREATE TABLE "crop_diagnosis_reviews" (
  "id" TEXT PRIMARY KEY,
  "userId" TEXT REFERENCES "user_profiles"("id") ON UPDATE CASCADE ON DELETE CASCADE,
  "guestReceiptHash" TEXT UNIQUE,
  "crop" TEXT NOT NULL,
  "region" TEXT,
  "zone" TEXT,
  "observedSymptoms" TEXT,
  "photo" BYTEA,
  "reason" TEXT NOT NULL CHECK ("reason" IN ('model_uncertain', 'inconclusive', 'analysis_unavailable')),
  "status" TEXT NOT NULL DEFAULT 'pending_review' CHECK ("status" IN ('pending_review', 'approved', 'needs_new_photo', 'expired')),
  "assessmentStatus" TEXT CHECK ("assessmentStatus" IN ('healthy', 'disease_detected')),
  "diseaseName" TEXT,
  "reviewerNote" TEXT,
  "reviewerId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "reviewedAt" TIMESTAMP(3),
  CONSTRAINT "diagnosis_review_owner_or_receipt" CHECK (("userId" IS NOT NULL) <> ("guestReceiptHash" IS NOT NULL))
);
CREATE INDEX "crop_diagnosis_reviews_userId_createdAt_idx" ON "crop_diagnosis_reviews" ("userId", "createdAt");
CREATE INDEX "crop_diagnosis_reviews_status_createdAt_idx" ON "crop_diagnosis_reviews" ("status", "createdAt");
CREATE INDEX "crop_diagnosis_reviews_status_expiresAt_idx" ON "crop_diagnosis_reviews" ("status", "expiresAt");
ALTER TABLE "crop_diagnosis_reviews" ENABLE ROW LEVEL SECURITY;
