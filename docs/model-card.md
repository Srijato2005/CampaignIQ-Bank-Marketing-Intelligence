# Model card | CampaignIQ propensity ranking

**Purpose:** retrospective ranking of historical campaign observations by subscription propensity. Educational decision-support demonstration. Not suitable for customer-level deployment, credit eligibility, or underwriting.

## Data and split

| Partition | Records | Positive records | Prevalence |
|---|---:|---:|---:|
| First 60% training | 24,712 | 1,188 | 4.81% |
| Next 20% validation | 8,238 | 912 | 11.07% |
| Final 20% test | 8,238 | 2,540 | 30.83% |

The ordered split follows source order (not exact timestamps). Rows can represent repeated clients; customer-level independence cannot be verified.

## Pipeline

- Numeric standardized features: campaign, previous, prior_contacted, days_since_previous, employment variation, consumer price/confidence, Euribor, employment index.
- Categorical one-hot features: contact, month, weekday, previous campaign outcome. Unknown categories ignored at transform.
- LogisticRegression(max_iter=2000, random_state=42) vs GradientBoostingClassifier(n_estimators=120, max_depth=3, learning_rate=0.07, subsample=0.85, random_state=42).
- Select on validation average precision; threshold selected by validation F1. Refit on training + validation before scoring final holdout.
- Current duration is excluded; demographic and household-financial attributes are EDA-only.

## Evaluation

| Metric | Logistic regression | Gradient boosted trees (selected) |
|---|---:|---:|
| Validation AP | 0.0997 | 0.1293 |
| Validation ROC-AUC | 0.4816 | 0.5141 |
| Test ROC-AUC | 0.7466 | 0.6452 |
| Test AP | 0.5221 | 0.4569 |
| Brier loss | 0.1941 | 0.2444 |
| Validation-derived threshold | 0.000006906 | 0.024006 |
| Test accuracy at that threshold | 0.3083 | 0.3407 |
| Test precision at that threshold | 0.3083 | 0.3157 |
| Test recall at that threshold | 1.0000 | 0.9748 |
| Test F1 at that threshold | 0.4713 | 0.4769 |

Selected-model confusion matrix on test at the validation-derived threshold:

| | Predicted negative | Predicted positive |
|---|---:|---:|
| Actual negative | 331 | 5,367 |
| Actual positive | 64 | 2,476 |

The always-negative test accuracy baseline is 69.17%; prevalence AP baseline is 30.83%. The validation-optimal F1 threshold predicts nearly everyone positive on the shifted final window. The selected boosted model is **not** a production-ready classifier; the useful result is rank-based lift. Logistic regression has stronger holdout ranking in this experiment but is not selected retroactively.

## Ranking and model export

The final selected-model scores rank all 8,238 held-out records. Ties use original source order. At 20% (ceil(8238 × 0.20) = 1,648), 988 actual positives are selected; precision 59.95%, capture 38.90%, lift 1.944×. Expected random hits = 1,648 × 2,540/8,238 ≈ 508.1. This is a retrospective association, not incremental effect.

The fitted scaler, categories and tree arrays are exported to `dist/model.json`. The frontend implements the same transform and tree traversal. `verify_model.cjs` compares every scored test row with the Python scores and verifies threshold confusion counts.

## Limitations and controls

- Major temporal base-rate and feature drift; retrain/recalibrate with current observations and an independent test window.
- No unique client ID, exact date, consent, campaign cost or revenue field.
- No causal guarantee; randomized pilot required.
- Unseen category handling is technical, not proof of out-of-distribution reliability.
- Feature permutation importance is diagnostic, not causal.
- No subgroup fairness claims were evaluated; assess fairness, consent, capacity and contact-policy controls before use.
- No protected/demographic inputs are used for individual model ranking. Economic context and prior history can still correlate with sensitive characteristics.
- Do not use predicted scores for eligibility, lending, underwriting, or adverse decisions.
