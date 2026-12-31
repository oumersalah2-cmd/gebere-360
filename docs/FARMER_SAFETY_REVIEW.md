# Gebere 360 farmer safety and quality review

31 December 2026 · [Live site](https://gebere360.pro.et/) · [Web release](https://github.com/oumersalah2-cmd/gebere-360/commit/596483edc9dc8c806b9c8c158cbed0637c263ac7) · [API release](https://github.com/oumersalah2-cmd/gebere-360/commit/b427cf119f2e1d13ca98dd71f685fb811f9209ec) · [Backend build and database checks](https://github.com/oumersalah2-cmd/gebere-360/actions/runs/52948187228)

**KAMA demo decision**  The core workflow passed with clearly labelled synthetic data. Use a supervised demonstration, a password account and saved maize photos. Open the website before presenting because the server can take time to wake. Do not describe the test figures as pilot outcomes, field accuracy, verified agronomic advice or evidence of a partnership.

## What the live release demonstrated

The signed-in checks used the production service at gebere360.pro.et with two temporary farmers and one temporary administrator. The live browser checks covered the photo picker, camera fallback, language selection and account options. The full farmer and administrator sequence used the live API. A separate local browser run covered mobile screens and interrupted connections.

| Check | Observed result |
| --- | --- |
| Access | All 19 page addresses returned the site. Eleven private data requests rejected signed-out access. All three test accounts registered and signed in. One farmer could not open another farmer’s plot or perform staff reviews. Logout invalidated the tested sessions. |
| Farm and soil map | Two one-hectare North Wollo plots and one Humera boundary saved and reloaded. Live map tiles returned estimates at both sample locations. Three additional map readings matched reference pixels. Tile readings do not establish soil conditions on a farm. |
| Soil test affordability | The sample advanced from request through collection, transit, lab receipt, analysis, reporting and verification. The unverified result stayed hidden. Testing, collection and transport totalled 130 birr. An 80 birr subsidy left 50 birr due. The three-day turnaround was a test estimate. |
| Fertilizer advice and cooperative purchase | A changed pH value in the submitted form could not replace the verified sample. A staff review reached the farmer. The test order failed without stock, then succeeded with a simulated 400 birr receipt. Stock fell from 20 to 10 kg and a repeat fulfilment was rejected. |
| EABC measurements | One recorded affordability response and one itemized receipt matching the advice were added to their respective measures. The yield comparison showed the two entered values of 1,200 and 1,000 kg/ha in the same district, season and crop. These inputs were chosen to test the arithmetic. |
| Finance | A negative expense was rejected. A test harvest worth 1,000 birr and a 152.75 birr expense produced an estimated 847.25 birr profit. The other farmer could not see those expenses. |
| Private review | With separate consent, photo 6 reached the temporary administrator. The farmer received a request for a clearer photo. The stored photo was removed, a second decision was rejected, and the other farmer could not see the review. |
| Cleanup | After logout, cleanup was restricted to the three test IDs with matching test emails and names, the test lab, and the unique test stock. Two checks found zero matching records across 14 tables. All three sign-ins failed after deletion. No real order, payment, external message or delivery occurred. |

### Fixes found during deployment

- Incomplete account forms returned a server error because the API and shared form library used different copies of the validation library. Both are now recognized. Invalid registration, login and recovery requests returned a validation error on the live site. Interrupted JSON uploads get a safe error without echoing submitted data.
- An embedded browser could leave a camera prompt waiting indefinitely. A saved photo is now available immediately. After 20 seconds without a permission response, the page returned to the picker and explained how to open a camera-enabled browser. A late stream was closed in the local test.
- A readiness request now allows 25 seconds for startup. The interface asks the farmer to keep the page open after five seconds. A delayed upload was sent once in the browser test. Hosting scale settings were unchanged.

## Findings in priority order

1. **Farmer safety.** Short or contradictory descriptions could suggest a disease and lead to unsupported product advice. A possible cause now requires a compatible crop and multiple signs or an accepted photo result. The API ignores free-form model treatment suggestions, rejects malformed or contradictory outputs and defers inconclusive checks. The screen explains uncertainty and suggests consulting a local farm adviser. A model result does not establish severity or a chemical choice.
2. **Privacy and failed submissions.** Guest checks no longer create routine history. External photo processing receives a re-encoded image and crop name without original file metadata, location, account details or notes. Staff review requires a separate opt-in. A private receipt is masked and the shorter case number cannot retrieve a decision. Public seller results exclude account IDs, licence numbers, email addresses, notes and precise stock counts. The business phone and approximate location are public by design.
3. **Reliability and honest status.** The client bounds waiting time, checks service readiness, retries only a failed readiness check before photo upload and avoids replaying an uncertain photo submission. Screens distinguish a failed load from an empty list. Unverified dealer claims and false inquiry success messages were removed. The catalogue now offers direct calls when a telephone number is usable. An unavailable field visit or order inquiry must not be treated as a booking.
4. **Access and mobile use.** Private records stay hidden during sign-in checks and outages. A farmer cannot access administrator review. Larger controls, optional location, a deliberate crop choice, clearer error messages and a mobile expense filter reduce input mistakes. Changing the harvest unit clears the unit price. Missing or negative amounts do not produce a valid profit estimate.
5. **Language.** Standardized 25 inconsistent English-to-Oromo mappings across the extracted text. The automated checks cover 955 catalogue entries, literal display calls, symptom examples and expense categories. The [offline review list](afaan-oromoo-review.html) contains 1,331 unique English–Oromo pairs including inline text. Its 187 flagged pairs are a first review pass. It includes some stored but unused text. It excludes some dynamically assembled strings, outside bot replies and user-written notes. This is a technical and editorial review. Native-speaker approval is outstanding.

## What passed

| Evidence | Scope | Result |
| --- | --- | --- |
| API tests | Access, farms, crops, finance, activity, market inquiries, photo screening, review ownership, lab tracking, order validation, simulated providers and messaging adapters | 110 passed |
| Shared tests | Area and unit conversions, expenses, financial calculations and other shared rules | 26 passed |
| Web tests | Navigation, photo handling, state isolation, connection handling, translations, metrics and case numbers | 49 passed |
| PostgreSQL integration | Account sessions and recovery with simulated providers, private review and an agricultural pilot using separate test accounts | 3 passed |
| Build quality | Production web build, API build, type checking, lint and whitespace validation | Passed |

**188 automated tests passed for the original demo release.** Browser checks are separate. No count here measures farmer uptake, diagnosis accuracy in Ethiopia or agronomic impact.

### Account recovery follow-up

A later run on 31 December passed 111 API checks, 4 database integration tests, 26 shared checks and 51 web tests. The 192 checks include earlier coverage. In an isolated browser at 360 pixels wide, an account recovered its password, signed in with the new password, connected Google, reloaded, signed out and signed in again. A simulated inbox received a single-use reset link. Opening the link in the original tab worked, and reuse from a signed-in page failed. The browser also checked recovery in Afaan Oromoo and Amharic. The identity provider and mail delivery were simulated locally. These checks do not establish real Google consent or external inbox delivery.

### Google connection follow-up

The live login page showed an expired sign-in after the page sat idle. The revised page retires an idle button without showing a failure. Returning to the page or requesting a new button starts a fresh check. The profile checks that the connection was saved before showing success. A name on the Google button alone does not confirm this.

All 54 web tests and both isolated account integration tests passed. The local mobile browser test used a simulated Google identity and a temporary administrator. It verified rejection of a different address, recovery from an interrupted confirmation, persistence after reload and a fresh sign-in to the same administrator account.

### Live Google sign-in on 31 December 2026

After the owner connected Google, both sign-ins on [gebere360.pro.et](https://gebere360.pro.et/) passed on the first attempt using the real Google account chooser and [web release b4db41e](https://github.com/oumersalah2-cmd/gebere-360/commit/b4db41e187574907495f2ba52027f098237e0c0e). The test browser started signed out.

| Route | Observed result |
| --- | --- |
| Protected profile → sign in | Google returned to the original profile. The matching account, saved Google connection and administrator-only review link remained visible after a full reload. |
| Standard sign-in after logout | Google opened My farms. Opening Profile confirmed the same linked administrator account. |
| Sign-out and privacy | Both test sessions ended. Back navigation and a fresh profile visit required sign-in. The number of active sessions returned to its starting value. |

These checks covered one existing linked account. They do not establish first-time Google registration, real Google password recovery or automated email delivery.

### Brevo preparation on 31 December 2026

- Before activation, the live recovery page offered Google and indicated that email was unavailable. A malformed address returned a validation error (400). A properly formatted test address returned mail unavailable (503). No email was sent.
- In an isolated database with simulated Brevo responses, a rejected message left no usable reset link. An accepted message contained a 15-minute link for the configured site. It worked once, revoked the prior session and allowed sign-in with the new password only. Unknown addresses received the same public reply without triggering a send.
- Live delivery still requires a verified sender, a private Azure secret and the [controlled inbox test](DEPLOYMENT_READINESS_GUIDE.md#enable-reset-email-on-gebere360proet).

### Browser and workflow checks

- Local Chrome at 360 CSS pixels blocked guests on all seven private routes. A new farmer registered in Afaan Oromoo, retained the selected language and could not enter the private photo queue. A simulated connection failure kept the page private. Retrying restored access.
- A North Wollo farm was created through the local API. The farmer expense form rejected a negative amount. A valid expense was saved, reloaded and verified in Afaan Oromoo. Fifteen Oromo routes and five Amharic screens were checked for page-level horizontal overflow. Opening a screen does not test every interaction on it.
- Camera denial left photo selection available. Offline mode prevented upload. A connection reset did not cause an automatic duplicate submission. A severely blurred leaf, a screen capture and a phone graphic received no diagnosis. API checks also covered dark, small, corrupt and mismatched image formats. There is no guarantee the classifier can reject every unrelated image.
- Two similar maize cases were visible in the administrator queue. The guest and administrator matched a short case number. The administrator asked for a clearer photo and the guest retrieved that response using the full private receipt. Separate database checks covered approval, access denial, expiry, repeat decisions and removal of reviewed images.
- The isolated database pilot saved plots, published a lab offer, applied a subsidy, tracked a sample through collection, transit, receipt, analysis, reporting and verification, and withheld the unverified result. It linked approved fertilizer advice to one cooperative receipt, rejected duplicate fulfilment, deducted stock once and compared separate advised and control harvests. These are synthetic records. No laboratory work, payment, fertilizer delivery or yield gain occurred.

### Photo evidence

The live browser picker processed all 16 PlantVillage development images. Fifteen results agreed with the reference labels. Number 6 produced a request for better evidence in Afaan Oromoo. The English common rust and Amharic gray leaf spot examples both described a possible cause and advised local confirmation. A blurred leaf and a non-crop graphic received no diagnosis.

A separate local browser run submitted each image once through each input path. The same 32 prepared requests were also checked against the live API. The picker and simulated camera each agreed with 15 labels and deferred number 6. Median live response time with the service already awake was about 0.8 seconds for these requests. Sending the 16 original files directly without browser preparation produced 14 matching labels and two deferrals, numbers 1 and 6. Image preparation can change the outcome. Repeated submissions of the same leaves are not independent field evidence. No physical camera stream was available in the embedded browser.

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

- **Live service.** One health check took about 19 seconds after idle. A sleeping server or weak connection can still delay a first check. A short response time cannot be promised. The marketplace and crop protection services returned empty lists during the check. A real seller transaction remains unverified.
- **Accounts.** [Google recovery and reset email support](https://github.com/oumersalah2-cmd/gebere-360/commit/78cb4a5c2718d7bd83eee98c8f8c21b85c2ca731) were added after the demo run. The live API advertised Google recovery, rejected invalid Google proofs and reset links, and refused linking while signed out. The live Google sign-in checks above passed. Automatic reset emails remain disabled until a sender is verified and configured. Follow the [sender setup and inbox checks](DEPLOYMENT_READINESS_GUIDE.md#enable-reset-email-on-gebere360proet) before offering email recovery to farmers.
- **Telegram and WhatsApp.** Production reported both channels as unverified and refused unauthenticated adapter requests. Private adapters passed simulated checks. The separate Telegram implementation has its own assessment path. Real incoming photos, consent, private replies and review follow-up have not been verified across either messaging service.
- **Operations.** Photo and note expiry is enforced on review activity. A scheduled purge is needed for a firm wall-clock deletion guarantee during inactivity. Confirm backup retention, access logging, reviewer qualifications, language coverage, response times and who is on duty. The short case number is a display aid. Never request a farmer’s full private receipt in a group chat.
- **Coverage gaps.** External image-provider responses, email and identity were simulated during automated checks. Listing calls, real purchases, SMS, GPS, nationwide soil-map completeness, real connectivity on farms, physical camera permission prompts and every secondary UI path remain unverified end to end. Safety checks may reject usable pictures, miss unfamiliar symptoms or mistake non-crop textures for leaves.

## Required human review

| Reviewer | Review before a field pilot |
| --- | --- |
| Agronomist and laboratory lead | Validate crop signs, escalation criteria, lab methods, units, local fertilizer rates, soil-map limitations and the difference between a map estimate and a tested sample. Evaluate unseen Ethiopian farm images with independent labels across districts, devices and growing stages. Report wrong labels, missed disease, false reassurance and deferrals separately for each crop. |
| Native Afaan Oromoo speaker and extension worker | Check regional wording for *waagii*, *tuqaa daalacha baala boqqolloo irratti*, *gubaa baala boqqolloo kaabaa*, *saaphana*, *deeggarsa*, sample tracking, private receipt versus case number and advised versus comparison plots. Ask readers to explain what is uncertain, who can see a photo and how much the farmer owes. |
| Farmers with different literacy levels | Observe first-time use on shared Android phones in sunlight and weak coverage. Ask them to pick a crop, retake a rejected image, decline or accept review, find a reply, enter an expense and explain a purchase request versus a paid receipt. Record confusion, assistance needed, double taps and whether users recover after an interruption. |

## Messaging handoff for the engineering team

The new server-to-server endpoints are `POST /api/v1/crop-health/channels/telegram/photo` and `POST /api/v1/crop-health/channels/whatsapp/photo`. They are not public bot webhooks. A trusted bridge must verify its platform event, check that the conversation is private, explain image processing and ask for separate review consent before transmitting any media. Send the channel-specific key in `X-Bot-Api-Key`. The request accepts only `crop`, `language`, `imageUrl` as an inline supported image, `privateChat: true`, `analysisConsent: true` and an explicit boolean `reviewIfUncertain`. Never send chat IDs, names or arbitrary download URLs.

A successful preliminary response returns curated text. A 202 response means a review is pending. Deliver the receipt only in the original private conversation and keep it out of logs. A retake or service error is never a diagnosis. Verify the same case in the administrator queue and on the guest status page before enabling either channel in production.
