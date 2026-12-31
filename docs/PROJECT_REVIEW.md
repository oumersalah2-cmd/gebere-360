# Gebere 360 | Project review

[Start with the public sample plot](https://gebere360.pro.et/demo) · [Presenter guide and current checks](KAMA_DEMO.md)

23 December 2026 · Historical signed-in baseline [b02d80c](https://github.com/oumersalah2-cmd/gebere-360/commit/b02d80c)

**Ready for a demonstration using fictional records.** The workflow connects a field measurement to reviewed input quantities, a cooperative receipt and a harvest. Field effectiveness, affordability and adoption remain research questions.

## Earlier signed-in walkthrough

Use the existing demo account for saved plots. The EABC dashboard requires staff access. Leave the demo records unchanged during review.

1. [Farmer dashboard](https://gebere360.pro.et/dashboard) and [Land Calculator](https://gebere360.pro.et/land-calculator) — open the one-hectare mapped Teff plot named `KAMA QA 21DEC TEST`. The comparison plot remains separate.
2. [Soil Guide](https://gebere360.pro.et/soil) — select the same plot. The simulated Jimma boundary selects a real 250 m map cell. Its estimated topsoil pH is 6.06. The fictional test reads 5.10, a difference of −0.96. The recorded test fee is 90 ETB. See the [map source and method](../apps/web/public/ethiosis/SOURCE.txt).
3. [Input Planning](https://gebere360.pro.et/planning) — open Advice and receipt. The fictional review specifies 50 kg of fertilizer at 40 ETB/kg and 20 kg of lime at 5 ETB/kg. The receipt matches the 2,100 ETB total. These quantities must never be applied to a real field.
4. Open EABC dashboard on the same page. Check the three measures below. Switch between English, Afaan Oromoo and Amharic to review the labels.
5. [Vision AI](https://gebere360.pro.et/gebere-vision-ai) — select Maize and choose a labeled crop photo. A result is preliminary. Uncertain cases can enter private review with consent. See [review safeguards](VISION_VERIFICATION.md).

## Read the figures correctly

| Pilot question | Demonstration result | Evidence still needed |
|---|---|---|
| Can farmers afford testing? | 1 of 1 respondents answered yes | Actual fees, travel costs, nonresponses and reasons for declining testing |
| Do purchases match advice? | 1 of 1 reviewed receipts matched both inputs | Independent receipts, stock availability, substitutions and farmer decisions |
| How do harvests compare? | 2,450 versus 2,000 kg/ha, one fictional plot per group | Comparable plots, verified area and harvest weights, sample sizes and uncertainty |

The 450 kg/ha difference is 22.5% of the comparison yield. It illustrates the calculation. It cannot establish a causal yield gain. A receipt records a purchase and does not establish application in the field.

## What has been checked

- The signed-in live rehearsal used existing simulated records. It verified map loading, test values, product quantities, costs, receipt matching and the group comparison. Automated tests exercised record changes and stock deductions separately.
- Three labeled uploaded maize photos and five simulated camera inputs matched their labels in earlier live checks. These development examples overlap. They provide no independent accuracy estimate. Physical camera capture through the live browser remains unverified.
- The application also includes farm records, expenses, harvest tracking, profit calculation and marketplace listings. These were outside the final KAMA rehearsal.
- External laboratory, payment, SMS and inventory services require separate partner configuration and validation. The demonstration does not establish a live EABC partnership.

## Next research decisions

1. **Define the pilot.** Agree on participating cooperatives, crops, seasons, eligibility, consent, location privacy, data retention and who may review records. Separate research data from demo accounts.
2. **Check the soil map.** Pair independent georeferenced samples with map cells. Record sampling depth, date and lab method. Report bias, absolute error and missing cells by district. Have qualified agronomists review proposed rates.
3. **Measure the purchase pathway.** Follow every eligible farmer through testing, advice, ordering, purchase and actual application. Predefine how partial orders and substitutions count. Report denominators and missing outcomes at each stage.
4. **Design the yield comparison before enrollment.** Choose allocation and comparison methods, estimate sample size and record baseline yield, rainfall, variety and management. Standardize harvest weight and plot area. Report uncertainty and net returns after costs.
5. **Evaluate crop diagnosis separately.** Use independent local field photos with expert labels. Keep farms separate across development and evaluation. Measure per-disease errors, inconclusive cases, time to result and first-attempt camera success on actual devices.

## Reproduce the software checks

Follow the [setup instructions](../README.md). Run `npm test`, `npm run lint` and `npm run build` at the repository root. For the model-dependent tests, set `MAIZE_MODEL_PATH` to the verified model specified in the [API Dockerfile](../apps/api/Dockerfile). Check the skipped count. Review [deployment safeguards](DEPLOYMENT_READINESS_GUIDE.md) before connecting any field data.
