# Gebere 360 · KAMA demonstration

[Open the sample plot](https://gebere360.pro.et/demo) · [EABC Challenge 02](https://apply.kama.et/enterprises/ethiopian-agricultural-business-corporation) · [Earlier signed-in rehearsal](FARMER_SAFETY_REVIEW.md)

Show how one farmer can check the price of a soil test, compare a cooperative receipt with advice, and follow the harvest. The public demonstration uses a real map and fictional farm records. It runs without signing in, sending an order or changing a dashboard. Only the language preference may persist.

## Three-minute walkthrough

| Time | Action | What to explain |
| --- | --- | --- |
| 0:00 | Choose English, Afaan Oromoo or Amharic. Open the Jimma example. | A 250 m map cell estimates pH 6.06. An illustrative one-hectare teff plot has a sample result of 5.10. A qualified adviser still needs the plot test and local guidance to decide on inputs. |
| 0:35 | Select **Follow this plot**. Turn the subsidy off and on. | Testing, collection and transport cost 130 birr in this example. A 40 birr subsidy leaves 90 birr. Changing the quote clears the affordability answer. Ask again before counting it. |
| 1:10 | Choose an answer. Remove lime from the receipt. | The sample receipt falls from 2,100 to 2,000 birr. The quantities no longer match. A change in price alone cannot establish whether the right items were supplied. |
| 1:50 | Restore lime. Change the advised harvest from 2,450 to 2,000 kg. Clear it, then enter zero. | The two one-hectare plots now have equal yields at 2,000 kg. A missing harvest means no comparison. Zero is a measured harvest. |
| 2:25 | Select **Reset example** and point to the three charts. | The sample shows affordability among respondents, matching purchases including lime, and yield by group. The initial 22.5% difference comes from one fictional plot per group. It cannot establish impact. |

## When showing real workflows

- Keep personal information and the administrator queue off a shared screen. For an authorized account, open [Soil Guide](https://gebere360.pro.et/soil) and select an owned plot. Open soil testing to see the quote, a pending sample or a verified result. An available offer is required to request a new test.
- Only an authorized reviewer can approve a result and advise on quantities. A verified sample can start a plan for the same plot. The cooperative enters delivered weights and checks differences before confirming. Recording a sale changes stock. Use the public example during a presentation.
- A receipt records a purchase. Confirm field application separately. The dashboard depends on sample coverage, responses, itemized receipts and comparable crop, season and location groups.
- For the optional photo check, open [Gebere Vision AI](https://gebere360.pro.et/gebere-vision-ai) ahead of time. Use a public sample photo. Explain that similar marks can cause a wrong suggestion. Obtain permission before sending a private photo for human review. Leave treatment decisions to a local adviser.
- If the map tile cannot load, the example identifies the saved reference value. Keep the loaded page open during a weak connection. New pages, sign-in and real submissions still require internet.

## Release checks · 31 December 2026

The shared, web and API suites passed 26, 59 and 112 checks respectively. Five additional integration workflows passed against disposable PostgreSQL. These included separate farmer, comparison farmer and administrator roles, a verified lab result, an itemized cooperative receipt, stock and the yield comparison. Local component checks covered the three languages, reset, changed costs, missing data, warning and cancellation at sale, and recovery from a failed planning read. These checks do not validate a physical camera, real Google consent or a fresh signed-in sale in production.

The live crop API saw 16 previously used PlantVillage maize images and a JPEG quality 85 version of each. No review or farmer record was submitted.

| Input | Same class as reference | Review requested by service | Different class |
| --- | ---: | ---: | ---: |
| Original images | 14 | 2 | 0 |
| Re-encoded copies | 14 | 1 | 1 |

Images 1 and 6 needed review in the original set. The re-encoded image 6 was labelled northern corn leaf blight instead of gray leaf spot. The web screen now highlights both possibilities and asks for adviser confirmation. The model itself is unchanged. These are repeated development checks on 16 images, with no independent field accuracy estimate. The first request took 17.4 seconds. Blurred and blank images prompted a retake and an empty submission was rejected.

The first public walkthrough release passed 89 live checks, including 21 pages and 15 signed-out private data requests. A separate negative test found that the maize service classified a map as common rust. A new image detail check runs before web uploads, with the same check in the API source. Local checks rejected four sizes of the map and accepted all 32 maize submissions. The check is a heuristic. A detailed non-crop photo may still pass, and some real photos may need a retake. Direct API clients require deployment of the new Azure image before they inherit this protection.

Run `node scripts/check-kama.mjs` against the deployed version for public pages, site assets, database readiness, signed-out access, location lists, map tiles and a non-persistent land calculation. The script uses no accounts. The separate `node scripts/check-vision.mjs` sends a repository coffee photo for a live check.

Before a pilot, ask an Ethiopian agronomist to verify the advice rules and disease descriptions, a native speaker to review the Afaan Oromoo terminology, and farmers to try a low-bandwidth phone session. Confirm actual lab prices, partner consent, review staffing and field outcomes before making claims.
