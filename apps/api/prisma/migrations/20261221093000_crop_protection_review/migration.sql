-- No legacy verification claim is evidence of a completed independent review.
ALTER TABLE "crop_protection_products"
  ALTER COLUMN "isVerified" SET DEFAULT false,
  ADD COLUMN "registrySourceRef" TEXT,
  ADD COLUMN "registryReviewerId" TEXT,
  ADD COLUMN "registryReviewedAt" TIMESTAMP(3);
UPDATE "crop_protection_products" SET "isVerified" = false;
ALTER TABLE "crop_protection_products" ADD CONSTRAINT "reviewed_product_evidence"
  CHECK (NOT "isVerified" OR ("registrySourceRef" IS NOT NULL AND "registryReviewerId" IS NOT NULL AND "registryReviewedAt" IS NOT NULL AND "registrationStatus" = 'registered' AND NOT "isSampleData"));
ALTER TABLE "crop_protection_listings"
  ADD COLUMN "dealerReviewStatus" TEXT NOT NULL DEFAULT 'pending' CHECK ("dealerReviewStatus" IN ('pending','approved','rejected')),
  ADD COLUMN "dealerReviewerId" TEXT,
  ADD COLUMN "dealerReviewedAt" TIMESTAMP(3),
  ADD COLUMN "dealerReviewNote" TEXT,
  ADD COLUMN "dealerEvidenceRef" TEXT;
UPDATE "crop_protection_listings" SET "isVerifiedDealer" = false;
ALTER TABLE "crop_protection_listings" ADD CONSTRAINT "reviewed_dealer_evidence"
  CHECK (("dealerReviewStatus" = 'approved') = "isVerifiedDealer" AND (NOT "isVerifiedDealer" OR ("dealerReviewerId" IS NOT NULL AND "dealerReviewedAt" IS NOT NULL AND "dealerEvidenceRef" IS NOT NULL AND "licenseNumber" IS NOT NULL AND "dealerReviewerId" <> "supplierId")));
CREATE TABLE "crop_protection_inquiries" (
  "id" TEXT PRIMARY KEY,
  "listingId" TEXT NOT NULL REFERENCES "crop_protection_listings"("id") ON UPDATE CASCADE ON DELETE CASCADE,
  "senderId" TEXT NOT NULL REFERENCES "user_profiles"("id") ON UPDATE CASCADE ON DELETE CASCADE,
  "senderName" TEXT NOT NULL,
  "senderPhone" TEXT NOT NULL,
  "senderEmail" TEXT,
  "message" TEXT NOT NULL,
  "quantityRequested" INTEGER CHECK ("quantityRequested" > 0),
  "status" TEXT NOT NULL DEFAULT 'pending' CHECK ("status" IN ('pending','read','responded')),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "crop_protection_inquiries_listingId_createdAt_idx" ON "crop_protection_inquiries"("listingId","createdAt");
CREATE INDEX "crop_protection_inquiries_senderId_createdAt_idx" ON "crop_protection_inquiries"("senderId","createdAt");
ALTER TABLE "crop_protection_inquiries" ENABLE ROW LEVEL SECURITY;
