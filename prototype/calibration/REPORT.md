# Calibration on the synthetic data files (5 December 2026, HERizon file updated to v3)

**Both data files are synthetic.** Every coefficient below shows that the pipeline works. None of them are real effect sizes. Re-run `fit_models.py` on the real NHANES and NHATS extracts before anyone relies on the numbers.

```
python3 fit_models.py HERizon_SYNTHETIC_women65plus_N3000_v3.csv NHATS_synthetic_women65_frailty10y.csv
```

## What v3 changed

v3 has the same 3,000 women, the same 49 columns and the same falls, ages and survey answers as the first file. Only the osteoporosis-related columns changed (185 osteoporosis labels, plus hip fracture age group, osteoporosis medicine, fall injury, age at last period and gestational diabetes). So:
- The **falls model** is unchanged (largest coefficient shift 0.025).
- The **osteoporosis model** now includes COPD and hormone use, and BMI has a much stronger effect (see item 6).
- The **frailty model** uses NHATS and is unchanged.
- Still not fixed: 772 women are over 80 (ages up to 99), though NHANES records everyone 80+ as 80; there are still no 10-year follow-up columns, so osteoporosis is still a current diagnosis evaluated at age + 10.

## NHANES-side models replaced by the team's script (5 December 2026)

Falls, osteoporosis and the new chronic-conditions metric now come from `herizon_prediction_models.py` (team script, unchanged), fitted on the v3 baseline plus the year-1 and year-10 follow-up files, and exported to `prototype/models/nhanes_prediction.js` by `export_js.py` (median imputer, scaler and L2 logistic coefficients). `verify.py` checks the JS against the script's `predict_one` on 300 people: largest difference 0.05 percentage points (`predict_one` rounds to 0.1). Results are in `herizon_model_performance.csv` and `herizon_model_top_predictors.csv`.

| Outcome (logistic, 5-fold CV) | n | Event rate | AUC | Brier (no model) |
|---|---|---|---|---|
| Fall in 12 months before year 1 | 2,920 | 30.2% | 0.714 | 0.186 (0.211) |
| New osteoporosis by year 10 (no osteoporosis at start) | 1,623 | 18.0% | 0.692 | 0.135 (0.148) |
| 2+ new chronic conditions by year 10 | 2,002 | 22.3% | 0.624 | 0.168 (0.173) |

Inconsistencies and notes:
- `predict_one` fails with a KeyError if a field is absent (for example `osteoporosis_medicine` for a woman without osteoporosis). Pass every field, using NaN for blanks; the website does.
- Height, weight, weight a year ago and BMI are all inputs together, so their individual odds ratios are not interpretable (e.g. weight a year ago OR 1.23 per SD, BMI 0.91 for falls).
- Some synthetic effects have no published basis: high cholesterol (0.83) and difficulty eating (0.85) appear protective for osteoporosis.
- All 10-year outcomes are among survivors (33% died by year 10), so they describe women who live 10 years.
- Ages run 65–99, so the site caps age at 99 for these models (not 80 as before). Real NHANES top-codes at 80.
- Unanswered optional women's health items are filled with medians: birth control Yes, ever pregnant Yes, age at last period 50.
- The falls, osteoporosis and past-fall OR constants from `fit_models.py` below are no longer used by the site.

## Frailty model replaced by the team's NHATS model (5 December 2026)

The calculator's frailty estimate now comes from `prototype/models/nhats_prediction.js` (team file, unchanged): logistic regression on the synthetic NHATS file, held-out AUROC 0.778 (0.749–0.807), Brier 0.187. Outcome: frailty status at year 10 (score 3+). The FRAIL coefficients below are kept only for comparison. Differences from our own fit:
- Smoking is included (current OR 1.73), so the survey now asks about it.
- BMI is linear (OR 1.18 per 5 units), so underweight women get a lower risk, not the U-shape (OR 1.89 under 18.5) in our fit and in Fried's "shrinking" sign.
- No age cap in the file; the calculator passes min(age, 90).
- Chair cut-offs are <11.2 / <13.7 / <16.7 s, rounded from SPPB's 11.19 / 13.69 / 16.69 s; only times between those values (e.g. 11.195 s) differ by one point.

## Models now used in the prototype

All three are logistic regressions. Each was checked on a 30% held-out sample and for calibration by decile: predicted and observed rates agree within about 3 points in every decile.

| Result | Data and outcome | Predictors | Held-out AUC |
|---|---|---|---|
| Frailty within 10 years (age capped at 90) | NHATS synthetic, 4,925 women 65+; frail = 3+ of 5 Fried criteria at 10 years (42%) | Age, BMI under 18.5, BMI 30+, PHQ-2, SPPB chair score (0–4), self-rated health | 0.78 |
| Fall in the next year (age capped at 80) | HERizon synthetic, 3,000 women 65+; any fall in the past 12 months (29%) | Age, BMI groups, ADLs with difficulty, quarter-mile walking, special equipment, PHQ-2, memory, hospital stay, condition count, osteoporosis, hip fracture after 50, unintentional weight loss, arthritis, stroke, diabetes | 0.67 |
| Osteoporosis within 10 years (age capped at 80) | HERizon synthetic v3; osteoporosis diagnosed by a doctor (22%), model evaluated at age + 10 | Age, BMI (per 5 units), hip fracture after 50, COPD, ever used female hormones, any ADL difficulty, much difficulty walking | 0.73 |
| Frailty scale level | HERizon Frailty Scoring rules (draft, 7-point CFS) | As in the spreadsheet | (rule-based) |

The chair test's time maps to the SPPB chair score: 11.19 s or less → 4, up to 13.69 → 3, up to 16.69 → 2, up to 60 → 1, skipped → 0. A past fall is applied with the published pooled OR 3.22 (Li et al., Front Med 2023, PMC9853191). The adjustment is split so that the average yearly fall rate stays where the model puts it.

## Data checks (both files)

The internal checks found no inconsistencies:
- No duplicate IDs.
- BMI, weight change %, PHQ-2 totals and the condition count all recompute exactly.
- Skip patterns are consistent:
  - The osteoporosis medicine question appears only when osteoporosis = yes.
  - Injury appears only after a fall.
  - Special equipment always means quarter-mile walking = "unable".
  - Gestational diabetes appears only when ever pregnant = yes.
  - Hip fracture age group always matches.
- Codes to note:
  - Diabetes uses 2 = borderline, and borderline is not counted as a condition.
  - Women's health items use 9 = don't know.
  - Quarter-mile walking uses 4 = do not do.

## Conflicts and inconsistencies

### Between the files and real NHANES / NHATS
1. **Ages over 80.** The HERizon file has 772 women over 80, with ages up to 99. Real NHANES top-codes age at 80, so a real-data model cannot use exact ages above 80.
   - **Fixed (update):** the falls and osteoporosis models now cap age at 80 when fitting and when scoring. The frailty model caps age at 90, the oldest group in NHATS.
   - **Age limit:** the age box accepts 65 to 122. 122 is the oldest verified age of any person: Jeanne Calment, 122 years 164 days (Guinness World Records).
   - **Side effect:** the osteoporosis model is evaluated at age + 10, so with the cap it gives the same age term to every woman aged 70 or over. The new 10-year synthetic data should replace this approximation.
2. **Falls.** The HERizon file has falls for every age. The variable plan notes that NHANES 2021–2023 asked about falls only at ages 20–69. A real NHANES falls model for women 65+ would therefore cover only ages 65–69. Falls for older women need another source, such as NHATS or BRFSS.
3. **NHATS 10-year outcome has no deaths or dropouts.** 42% are frail at 10 years, including women who start at age 104. Real NHATS will lose many people to death, so the model needs a competing-risk or survivors-only definition.

### Between the two files
4. **Little overlap.** Only age, height, weight and PHQ-2 appear in both files:
   - NHATS has self-rated health and smoking, which are not in the variable plan, and an SPPB chair score rather than a time.
   - The HERizon file has no chair stand data at all, so the camera test only feeds the frailty model and the frailty level, not falls or osteoporosis.
5. **Three different definitions of frailty:**
   - NHATS: Fried phenotype, 3+ of 5.
   - Scoring sheet: 7-point CFS rules.
   - Main calculator: 30-item frailty index.

   The headline percentage (Fried) and the level (CFS) can disagree. For example, a woman who skips the chair test but reports very good health gets 46% and "Mildly frail".

### Between the synthetic data and published studies (osteoporosis)
6. **Fixed in synthetic v3 (HERizon_SYNTHETIC_women65plus_N3000_v3.csv).** The first file showed no link between osteoporosis and underweight, COPD or hormone use. In v3 (185 osteoporosis labels changed, everything else the same):
   - BMI: osteoporosis in 39.7% under 18.5, 34.3% at 18.5–25, 23.8% at 25–30, 11.9% at 30+. OR 0.59 per 5 BMI units.
   - COPD: 38.2% vs 19.9%, adjusted OR 2.79 (published: 2–5 times, Li 2022).
   - Ever used female hormones: adjusted OR 0.80 (published: hormone therapy lowers fracture risk, WHI, PMC9568435).

   These three are now in the osteoporosis model. Still inconsistent with published studies: early menopause has no effect (OR 0.90, CI crosses 1), and arthritis looks protective (OR 0.76), so both stay out. Calibration is weaker at the low end (predicted 5% vs observed 0% in the lowest decile).
7. **Different outcomes:**
   - Osteoporosis is a prevalent diagnosis, not 10-year incidence. Evaluating at age + 10 is an approximation.
   - Falls are reported for the past 12 months, not the next 12.
8. **Baseline rates mostly agree with published figures:**
   - Any fall: 29.2% vs 29.1% in BRFSS 2018 for women 65+. By age group, 24.5 / 31.7 / 43.3% vs 25.9 / 28.5 / 33.8%. The synthetic file is steeper at 85+.
   - Osteoporosis: 23% in the synthetic file vs 27.1% in NHANES 2017–18 for women 65+.

### In the scoring spreadsheet
9. **The multimorbidity flag fires for most women.** 67.5% of the synthetic women have 3+ of the 16 conditions, so the flag fires for most of them, and any second flag gives level 4. The sheet's own note 8 says the same.

   | Frailty scale level | Spreadsheet as written (chair 10 s) | With 5+ conditions as the cut-off |
   |---|---|---|
   | 1 | 1.5% | 1.5% |
   | 3 | 34.6% | 43.8% |
   | 4 | 31.9% | 22.7% |
   | 5 | 29.6% | 29.6% |
   | 6 | 2.2% | 2.2% |
   | 7 | 0.2% | 0.2% |

   Level 2 needs zero conditions, so almost no one (1.5%) can reach it.
   - **Decided (Kevin, 5 December):** the warning sign now needs 5 or more of the 16 conditions.
10. **Skipping the chair test counts as "unable to complete 5 chair stands"** (rule 5). Anyone who skips gets level 5 or higher, which fits the skip button's wording.
11. **Estimated time is over the target.** The plan's own estimates sum to about 175 s for the survey plus 30 s for the chair test, about 3.4 minutes. The target is 1 to 3 minutes. Self-rated health adds about 5 s.

## Survey changes made to the prototype
- **Replaced** the 30-item frailty index survey with the variable plan items 1–36, using plan wording, response options and skip logic:
  - medicine only if osteoporosis
  - hip fracture age only if hip fracture
  - injury only if fallen
  - quarter-mile walking hidden when special equipment is needed
  - gestational diabetes only if ever pregnant
  - weight-change intent only if the weight changed
- **Units:** inches and pounds, as in the plan. The main calculator still uses cm and kg and the old 30 questions; it is unchanged.
- **Kept self-rated health** (Excellent to Poor), because the NHATS frailty model needs it. It is not in the plan; consider adding it as NHANES HUQ010.
- **Dropped** the memory rating, bathing, toileting, IADLs, sleep and loneliness items, because they are not in the plan. The CFS rules use the plan's ADLs instead.
- **Age** must be 65 or older.
- **Collected but not used by any model yet:** fall injury, osteoporosis medicine, and the women's health items (hormones, birth control, pregnancy, gestational diabetes, age at last period). Hormone use is now used by the osteoporosis model (v3); early menopause still has no effect.
- **Typed "other conditions"** are shown on the results page but no longer change the numbers. The fitted models only know the 16 plan conditions.

## Worked examples (prototype, headless Chrome)

| Case | Frailty (10 y) | Level | Fall (1 y) | Osteoporosis (10 y) |
|---|---|---|---|---|
| 66, BMI 24, chair 9 s, no conditions, very good health | 8% | 1 Very fit | 9% | 23% |
| 70, BMI 17.8, chair skipped, unable to do 3 ADLs, equipment, PHQ-2 4, fair health, 1–2 falls, 3 conditions | 81% | 7 Severely frail | 79% | 44% |
| 78, BMI 31, chair 14 s, 4 conditions, some difficulty walking, 15 lb unintentional loss, good health | 53% | 4 Apparently vulnerable | 23% | 23% |
| 72, osteoporosis diagnosed, chair 12 s, good health | 21% | 3 Well, treated disease | 13% | not shown (already diagnosed) |
