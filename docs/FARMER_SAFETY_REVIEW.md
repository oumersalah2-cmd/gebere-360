# Gebere 360 farmer safety and quality review

31 December 2026 · Local production build based on b3fcaae · Live checks were read-only

**Decision**  The reviewed build is suitable for a supervised demonstration with clearly labelled test records. Field accuracy, message delivery and readiness for unsupervised agricultural decisions remain unverified. The live checks in this report were performed before deployment. No real customer was created, charged or used to produce these results.

## Findings in priority order

1. **Farmer safety.** Short or contradictory descriptions could suggest a disease and lead to unsupported product advice. A possible cause now requires a compatible crop and multiple signs or an accepted photo result. The API ignores free-form model treatment suggestions, rejects malformed or contradictory outputs and defers inconclusive checks. The screen explains uncertainty and suggests consulting a local farm adviser. A model result does not establish severity or a chemical choice.
2. **Privacy and failed submissions.** Guest checks no longer create routine history. External photo processing receives a re-encoded image and crop name without original file metadata, location, account details or notes. Staff review requires a separate opt-in. A private receipt is masked and the shorter case number cannot retrieve a decision. Public seller results exclude account IDs, licence numbers, email addresses, notes and precise stock counts. The business phone and approximate location are public by design.
3. **Reliability and honest status.** The client bounds waiting time, checks service readiness, retries only a failed readiness check before photo upload and avoids replaying an uncertain photo submission. Screens distinguish a failed load from an empty list. Unverified dealer claims and false inquiry success messages were removed. The catalogue now offers direct calls when a telephone number is usable. An unavailable field visit or order inquiry must not be treated as a booking.
4. **Access and mobile use.** Private records stay hidden during sign-in checks and outages. A farmer cannot access administrator review. Larger controls, optional location, a deliberate crop choice, clearer error messages and a mobile expense filter reduce input mistakes. Changing the harvest unit clears the unit price. Missing or negative amounts do not produce a valid profit estimate.
5. **Language.** Standardized 25 inconsistent English-to-Oromo mappings across the extracted text. The automated checks cover 927 catalogue entries, literal display calls, symptom examples and expense categories. The [offline review list](afaan-oromoo-review.html) contains 1,300 unique English–Oromo pairs including inline text. Its 156 flagged pairs are a first review pass. It includes some stored but unused text. It excludes some dynamically assembled strings, outside bot replies and user-written notes. This is a technical and editorial review. Native-speaker approval is outstanding.

## What passed

| Evidence | Scope | Result |
| --- | --- | --- |
| API tests | Access, farms, crops, finance, activity, market inquiries, photo screening, review ownership, lab tracking, order validation, simulated providers and messaging adapters | 108 passed |
| Shared tests | Area and unit conversions, expenses, financial calculations and other shared rules | 26 passed |
| Web tests | Navigation, photo handling, state isolation, connection handling, translations, metrics and case numbers | 48 passed |
| PostgreSQL integration | Account sessions and recovery with simulated providers, private review and an agricultural pilot using separate test accounts | 3 passed |
| Build quality | Production web build, API build, type checking, lint and whitespace validation | Passed |

**185 automated tests passed.** Browser checks are separate. No count here measures farmer uptake, diagnosis accuracy in Ethiopia or agronomic impact.

### Browser and workflow checks

- Local Chrome at 360 CSS pixels blocked guests on all seven private routes. A new farmer registered in Afaan Oromoo, retained the selected language and could not enter the private photo queue. A simulated connection failure kept the page private. Retrying restored access.
- A North Wollo farm was created through the local API. The farmer expense form rejected a negative amount. A valid expense was saved, reloaded and verified in Afaan Oromoo. Fifteen Oromo routes and five Amharic screens were checked for page-level horizontal overflow. Opening a screen does not test every interaction on it.
- Camera denial left photo selection available. Offline mode prevented upload. A connection reset did not cause an automatic duplicate submission. A severely blurred leaf, a screen capture and a phone graphic received no diagnosis. API checks also covered dark, small, corrupt and mismatched image formats. There is no guarantee the classifier can reject every unrelated image.
- Two similar maize cases were visible in the administrator queue. The guest and administrator matched a short case number. The administrator asked for a clearer photo and the guest retrieved that response using the full private receipt. Separate database checks covered approval, access denial, expiry, repeat decisions and removal of reviewed images.
- The isolated database pilot saved plots, published a lab offer, applied a subsidy, tracked a sample through collection, transit, receipt, analysis, reporting and verification, and withheld the unverified result. It linked approved fertilizer advice to one cooperative receipt, rejected duplicate fulfilment, deducted stock once and compared separate advised and control harvests. These are synthetic records. No laboratory work, payment, fertilizer delivery or yield gain occurred.

### Photo evidence

Each of 16 pre-existing PlantVillage development images was submitted once through the picker and once through a simulated camera stream. Both paths agreed with 15 reference labels and deferred the same remaining image, number 6. Each submission made one diagnosis request. The two paths reuse the same leaves. This is a regression check on a known set. Physical camera behavior, other field conditions and independent accuracy remain unknown.

| Demo image | Reference label | Picker | Simulated camera |
| --- | --- | --- | --- |
| leaf-01.jpg | Gray leaf spot | Possible gray leaf spot | Possible gray leaf spot |
| leaf-02.jpg | Common rust | Possible common rust | Possible common rust |
| leaf-03.jpg | Gray leaf spot | Possible gray leaf spot | Possible gray leaf spot |
| leaf-04.jpg | Common rust | Possible common rust | Possible common rust |
| leaf-05.jpg | Healthy | No visible signs | No visible signs |
| leaf-06.jpg | Gray leaf spot | Review needed | Review needed |
| leaf-07.jpg | Common rust | Possible common rust | Possible common rust |
| leaf-08.jpg | Common rust | Possible common rust | Possible common rust |
| leaf-09.jpg | Gray leaf spot | Possible gray leaf spot | Possible gray leaf spot |
| leaf-10.jpg | Healthy | No visible signs | No visible signs |
| leaf-11.jpg | Common rust | Possible common rust | Possible common rust |
| leaf-12.jpg | Gray leaf spot | Possible gray leaf spot | Possible gray leaf spot |
| leaf-13.jpg | Northern corn leaf blight | Possible northern corn leaf blight | Possible northern corn leaf blight |
| leaf-14.jpg | Northern corn leaf blight | Possible northern corn leaf blight | Possible northern corn leaf blight |
| leaf-15.jpg | Northern corn leaf blight | Possible northern corn leaf blight | Possible northern corn leaf blight |
| leaf-16.jpg | Northern corn leaf blight | Possible northern corn leaf blight | Possible northern corn leaf blight |

A review-required response leaves the farmer in control. Only the separate consented submission created a review in the workflow test.

## What still fails or needs verification

- **Live service.** The [homepage](https://gebere360.pro.et/) and [Vision AI](https://gebere360.pro.et/gebere-vision-ai) opened. Signed-out requests for farms, financial summaries, lab records and the review queue returned 401. An initial service outage and intermittent connection timeouts were observed. Later health and status checks succeeded. The exact cause and first-request reliability are unresolved.
- **Accounts.** The live service reports recovery disabled. A working sender and a real inbox delivery, expiry and reuse test are still required. The site returns a public Google client ID. Complete a real Google sign-in and account-linking check before claiming it works in production. No live admin account or production data was changed.
- **Telegram and WhatsApp.** The separate Telegram implementation examined has its own assessment path. No working WhatsApp delivery path was verified. The old public bot status can report active without delivery evidence. The new build reports unverified. Private adapters were tested with simulated calls, including separate credentials and consent. Real webhooks, opt-in, media download, private delivery and review follow-up have not been demonstrated.
- **Operations.** Photo and note expiry is enforced on review activity. A scheduled purge is needed for a firm wall-clock deletion guarantee during inactivity. Confirm backup retention, access logging, reviewer qualifications, language coverage, response times and who is on duty. The short case number is a display aid. Never request a farmer’s full private receipt in a group chat.
- **Coverage gaps.** External image-provider responses, email and identity were simulated during automated checks. Listing calls, real purchases, SMS, GPS, national soil-map coverage, real connectivity on farms, physical camera permission prompts and every secondary UI path remain unverified end to end. Safety checks may reject usable pictures, miss unfamiliar symptoms or mistake non-crop textures for leaves.

## Required human review

| Reviewer | Review before a field pilot |
| --- | --- |
| Agronomist and laboratory lead | Validate crop signs, escalation criteria, lab methods, units, local fertilizer rates, soil-map limitations and the difference between a map estimate and a tested sample. Evaluate unseen Ethiopian farm images with independent labels across districts, devices and growing stages. Report wrong labels, missed disease, false reassurance and deferrals separately for each crop. |
| Native Afaan Oromoo speaker and extension worker | Check regional wording for *waagii*, *tuqaa daalacha baala boqqolloo irratti*, *gubaa baala boqqolloo kaabaa*, *saaphana*, *deeggarsa*, sample tracking, private receipt versus case number and advised versus comparison plots. Ask readers to explain what is uncertain, who can see a photo and how much the farmer owes. |
| Farmers with different literacy levels | Observe first-time use on shared Android phones in sunlight and weak coverage. Ask them to pick a crop, retake a rejected image, decline or accept review, find a reply, enter an expense and explain a purchase request versus a paid receipt. Record confusion, assistance needed, double taps and whether users recover after an interruption. |

## Messaging handoff for the engineering team

The new server-to-server endpoints are `POST /api/v1/crop-health/channels/telegram/photo` and `POST /api/v1/crop-health/channels/whatsapp/photo`. They are not public bot webhooks. A trusted bridge must verify its platform event, check that the conversation is private, explain image processing and ask for separate review consent before transmitting any media. Send the channel-specific key in `X-Bot-Api-Key`. The request accepts only `crop`, `language`, `imageUrl` as an inline supported image, `privateChat: true`, `analysisConsent: true` and an explicit boolean `reviewIfUncertain`. Never send chat IDs, names or arbitrary download URLs.

A successful preliminary response returns curated text. A 202 response means a review is pending. Deliver the receipt only in the original private conversation and keep it out of logs. A retake or service error is never a diagnosis. Verify the same case in the administrator queue and on the guest status page before enabling either channel in production.
