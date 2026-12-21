# Gebere Vision AI — reliability checks

## Maize screening regression

The pinned PlantVillage MobileNetV2 model is a preliminary local screen, not a calibrated diagnosis. The three comparison images in `apps/api/maize-references/` are reference fixtures used by the application; **do not use them for an independent accuracy estimate**.

With the original center-view acceptance rule the pinned model labeled `Common1.jpg` correctly, abstained on `Cercospora2.jpg`, and incorrectly accepted gray leaf spot for `Northern0.jpg`. The revised acceptance rule additionally requires support from both aligned center orientations and both wider views. It classified the rust reference and abstained on the gray-spot and northern-blight references. For the human-review pilot, configured maize-model abstentions now go directly to a pending review when permission is granted; otherwise the API returns an honest inconclusive error. The general provider continues assessing other crops, and its uncertain or unavailable results enter the same review queue with permission. This avoids a speculative second diagnosis and may increase the number of staff reviews.

Run regression checks with the exact model pinned and checksum-verified by `apps/api/Dockerfile`:

```sh
ONNXRUNTIME_NODE_INSTALL=skip npm ci
npm run build:shared
npm run build:api
MAIZE_MODEL_PATH=/absolute/path/to/maize.onnx node --test apps/api/src/tests/maize-model.test.cjs
```

The Docker build runs these model tests automatically. The local model test uses the genuine ONNX weights; the abstention test verifies no second provider call and the provider-uncertainty test uses a mock without sending images externally. The remaining API suite uses an in-memory store, not a production database.

## Before production rollout

- Evaluate an independent, labeled field-image set including healthy plants, mixed symptoms, background objects, low light, common rust, gray leaf spot and northern leaf blight. Exclude bundled comparison images and training duplicates. Report correct classifications and abstention separately; measure latency for local and fallback paths independently.
- Verify on staging with Gemini configured and permitted synthetic/test photos. Confirm no result is fabricated on quota or provider failure; the photo is never automatically resubmitted after a rejected login.
- Register two test farmers in a separate PostgreSQL instance; verify that each account's history contains only its records, a guest never reads protected history, and a session rotation keeps the current page while switching accounts clears its state. Test late history and crop-protection responses.
- Exercise mobile native capture, desktop webcam permission/cancellation, and JPG/PNG/WebP upload and drag/drop in real browsers. Verify on slow and intermittent networks. Neither browser camera helper tests nor a successful Next.js build proves physical camera behavior.

## Human review pilot

1. In a test deployment, apply `apps/api/prisma/migrations/20261221090000_diagnosis_review/migration.sql` using `prisma migrate deploy` after confirming the database and backup. The new table has RLS enabled without public policies; serve it only via the API's trusted database credentials. Never reset the production database.
2. A farmer or guest uploads a photo in Gebere Vision AI and explicitly allows private review during the pilot. If the model cannot make a supported assessment, the API returns HTTP 202 and a `pending_review` case, not a guess. Invalid images are rejected. The review stores a resized, metadata-stripped JPEG and crop/location/notes only. Signed-in farmers see their case statuses; guests receive a high-entropy private receipt to copy and use for status checks. Only the hash of that receipt is stored; it is never put in a URL.
3. A verified staff administrator, promoted through the existing database role-management process, opens **Profile → Crop diagnosis review queue** (`/admin/diagnosis-reviews`). The administrator inspects the private image and notes, then confirms the assessment with a qualified agricultural advisor and approves it or requests a new photo. An approved result is labeled human-reviewed; it is not a guarantee of field diagnosis or treatment effectiveness. The API checks the server role on every staff request, rejects duplicate decisions and records reviewer identity plus timestamp. A signed-in owner receives a server notification record and can refresh the review-status list; guests use their receipt.
4. The review photo and original free-text notes are removed when the case is decided, or when expiration cleanup runs after 30 days. Pending storage is capped; configure a scheduled database cleanup before production so cases expire even when the app has no traffic (the API also cleans up on review activity). Retained records include the decision and reviewer note. Do not use review photos or notes for training unless a separate, informed opt-in and data-governance process is implemented. This pilot does not train a model.
5. Run the real persistence/role integration test only against a disposable migrated PostgreSQL database: `TEST_DATABASE_URL=<isolated-url> node --test apps/api/src/tests/diagnosis-review.integration.cjs`. This is additional to the default in-memory API suite. All six migration SQL files were replayed locally in a disposable PGlite PostgreSQL WASM database and the Prisma integration test passed through its socket server. Repeat on the actual staging PostgreSQL service before release; no production database was accessed.
