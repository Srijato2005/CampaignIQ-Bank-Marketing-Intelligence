# Interview guide

## 30-second explanation

CampaignIQ is a bank marketing decision-support case study. It transforms 41,188 real ordered campaign observations into SQL metrics, an interactive dashboard, and leakage-aware subscription propensity ranking. It compares logistic regression and gradient boosted trees using chronological validation; the selected model identifies 988 actual subscribers in the highest-ranked 20% of a final holdout versus 508 expected at random. Its campaign planner operationalizes the ranking under configurable assumptions. Historical lift is not causal and model calibration degrades under temporal drift.

## Questions to prepare

**Why not random train/test split?** Source observations are ordered by date and the subscription rate changes by period. Random splits can mix future information into training and hide distribution shift.

**Why exclude duration?** The duration of the current contact is only known after making it. Pre-contact prioritization cannot use that information.

**Why average precision over accuracy?** Subscription is uncommon overall and the decision is to prioritize a small outreach budget. Accuracy can reward an always-negative classifier. AP, precision at k, capture and lift are more relevant to ranking.

**Why was gradient boosting selected even though logistic regression had better test AP?** Model selection happened on validation AP. Switching after seeing test performance contaminates the test set.

**What does 1.94× lift mean?** The selected top quintile has 59.95% actual subscription prevalence vs 30.83% in the eligible held-out pool. It does not imply 1.94× incremental revenue or conversions in future outreach.

**What would you improve?** Recent customer-level data, consent checks, stable policy-defined features, time-window cross-validation, calibration, drift monitoring, subgroup performance audits, and randomized experimentation.

## Resume wording (after reviewing and understanding the work)

- Built an interactive bank marketing analytics platform processing 41K+ historical observations using Python, SQL and JavaScript, with drill-down KPIs and segmentation.
- Evaluated leakage-aware logistic regression and gradient boosting through chronological validation; validation-selected model achieved 1.94× top-quintile retrospective lift across 8,238 held-out observations.
- Developed a browser-based campaign planner with budget constraints, scored cohort export, model diagnostics and reproducible parity tests.

Avoid claims of incremental profit, production readiness, client-level deduplication, or future prediction accuracy.
