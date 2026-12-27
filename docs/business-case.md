# Business case | Marketing contact prioritization

## Problem statement

A bank's marketing team must decide which records to prioritize under finite outreach capacity. The analysis asks whether historical response patterns and pre-contact propensity ranking can improve identification of likely subscribers compared with uniform random selection.

## Stakeholders and decision workflow

- Marketing analyst: validate data, report response patterns, monitor cohorts.
- Campaign manager: choose budget, contact frequency policy and eligibility; export a historical worklist.
- Model owner: select model using a validation window, monitor calibration and drift.
- Compliance and operations: enforce consent, channel restrictions, deduplication and human review in a prospective pilot.

## KPI definitions

| KPI | Definition |
|---|---|
| Conversion rate | count(y = yes) / count(records) in selected cohort |
| Precision at k | actual positives among highest-scored k / k |
| Capture at k | actual positives among highest-scored k / all eligible positives |
| Lift at k | precision at k / eligible cohort prevalence |
| Random expected hits | k × eligible cohort prevalence |
| Illustrative contact cost | chosen records × user-entered cost per record |
| Illustrative contribution less contact cost | historical positives × assumed contribution per subscription − illustrative contact cost |

The last two are scenario arithmetic, not measured financial results.

## Findings (entire dataset)

| Segment | Records | Subscriptions | Conversion |
|---|---:|---:|---:|
| Cellular | 26,144 | 3,853 | 14.74% |
| Telephone | 15,044 | 787 | 5.23% |
| Previous outcome: success | 1,373 | 894 | 65.11% |
| Previous outcome: failure | 4,252 | 605 | 14.23% |
| Previous outcome: nonexistent | 35,563 | 3,141 | 8.83% |

Frequency rates: 1 contact 13.04%; 2–3 contacts 11.22%; 4–5 contacts 8.68%; 6+ contacts 5.49%.

## Recommended next experiment

1. Validate actual consent and eligibility, deduplicate customer-level records, and refresh with recent data.
2. Compare model ranking against random assignment within the same eligible pool, with the same contact budget.
3. Set primary outcomes (incremental subscriptions / contact cost) and guardrails (complaints, opt-outs, fairness, contact caps).
4. Randomize at customer level and measure uplift with uncertainty intervals.
5. Roll out only if the experiment supports incremental value and governance controls.

The historical analysis cannot establish causality: channel, contact frequency and prior outcome are associated with conversion but may be confounded by targeting strategy and economic conditions.
