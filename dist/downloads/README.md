# CampaignIQ | Bank Marketing Intelligence

**A data analytics and machine learning portfolio project by Srijato Banerjee.**

CampaignIQ is an end-to-end analytics workspace for a retail bank's term-deposit outreach campaign. It combines exploratory data analysis, SQL business intelligence, leakage-aware propensity modeling, and a browser-based campaign planner that translates historical model scores into ranked outreach worklists.

[Existing hosted dashboard (owner access required)](https://campaigniq-srijato.keenlapis1024.chatgpt.site) · [Business case study](docs/business-case.md) · [Model card](docs/model-card.md) · [Data dictionary](docs/data-dictionary.md) · [EDA notebook](notebooks/01_exploratory_analysis.ipynb)

> **Recruiter quick start:** The complete dashboard is included, with precomputed results. Run `python scripts/prepare_site.py` and `python -m http.server 8000 --directory dist`, then open http://localhost:8000. No credentials, databases, or model retraining required.

## Executive summary

| 41,188 records | 21 original columns | 4,640 subscriptions | 11.27% conversion |
|:---:|:---:|:---:|:---:|
| Real historical observations | 20 predictors + binary target | Original positive outcomes | Full dataset |

**Decision question:** Given a limited outreach budget, which historical records would a bank prioritize to maximize the number of observed subscriptions identified?

In the final 8,238-record chronological holdout, the validation-selected gradient boosting model identified **988 actual subscribers within its highest-ranked 1,648 records** (top 20%). Random selection of the same number would identify about 508 subscribers in expectation. The resulting **1.94× retrospective targeting lift** and **38.9% share of all observed holdout subscriptions captured** measure ranking effectiveness, not a causal uplift or future revenue guarantee.

![Executive analytics summary with real channel, prior outcome, contact frequency, and ranked holdout results](docs/assets/analysis-summary.png)

## Business insights

| Finding | Evidence | Operational hypothesis |
|---|---|---|
| Channel efficiency | Cellular 14.74% vs telephone 5.23% conversion | Test channel allocation while controlling for campaign and customer mix |
| Prior campaign response | Previous success 65.11% vs no prior outcome 8.83% | Prior-response features are useful candidates for prioritization |
| Contact frequency | One contact 13.04% vs six or more 5.49% | Test frequency caps; repeated calls may reflect initial reluctance |
| Population shift | 4.81% training vs 30.83% final test base rate | Monitor drift and recalibrate before prospective rollout |

All figures above are descriptive or retrospective. See the [business case](docs/business-case.md) for methodology and next steps.

## Product experience

The six views are designed around a marketing analyst's workflow:

| Workspace | What a reviewer can do |
|---|---|
| Executive overview | Monitor conversion KPIs, channel performance, campaign history and contact frequency |
| Campaign & segments | Filter observations and inspect weekday/month heatmaps and descriptive demographic segments |
| Campaign planner | Configure a historical budget, cost assumptions, eligibility and frequency cap; compare ranked vs random cohorts; save a local draft and export a CSV worklist |
| Predictive modeling | Inspect chronological evaluation, ROC/PR curves, confusion matrices, feature permutation importance, gains, thresholds and real browser inference |
| Data explorer | Search, filter, sort and export all source observations |
| Methodology & SQL | Audit data quality, inspect executed SQL and download reproducible source artifacts |

## Data and architecture

The [UCI Bank Marketing dataset](https://archive.ics.uci.edu/dataset/222/bank+marketing) describes direct marketing phone calls from a Portuguese bank (May 2008–November 2010). The full additional dataset contains 41,188 observations ordered by date. It has no unique customer identifier or exact contact date per row.

```mermaid
flowchart LR
    A["Original UCI CSV"] --> B["Pandas: quality audit and feature engineering"]
    B --> C["SQLite: KPI and segment analysis"]
    B --> D["Scikit-learn: temporal split and model selection"]
    D --> E["Holdout scores + fitted model JSON"]
    C --> F["Interactive dashboard"]
    E --> F
    E --> G["Budget planner and ranked worklist"]
    G --> F
```

**Stack:** Python, Pandas, NumPy, SQLite, scikit-learn, Matplotlib, JavaScript, HTML, CSS, GitHub Actions.

## Machine learning and evaluation

- **Objective:** binary subscription classification; the operating use case is ranking observations before outreach.
- **Preprocessing:** numeric standardization, categorical one-hot encoding, explicit prior-contact sentinel engineering. Unknown categories retained; identical observations retained due to missing customer identifiers.
- **Leakage prevention:** current call duration is excluded because it is not available until after contact. Age, job, marital status, education, credit default, and housing/personal-loan fields are excluded from the model and used only for descriptive analysis.
- **Split:** chronological 60% / 20% / 20%; train 24,712, validation 8,238, test 8,238. Select by validation average precision, refit on first 80%, evaluate on final 20%.
- **Models:** logistic regression baseline; gradient boosted trees (120 estimators, depth 3, learning rate 0.07, subsample 0.85).

| Estimator | Validation AP | Test ROC-AUC | Test AP | Test Brier score |
|---|---:|---:|---:|---:|
| Logistic regression | 0.100 | **0.747** | **0.522** | **0.194** |
| Gradient boosted trees (validation-selected) | **0.129** | 0.645 | 0.457 | 0.244 |

The validation-selected estimator did **not** outperform logistic regression on the final holdout. The split shows substantial temporal drift. Selection by validation AP avoids retroactively choosing based on test performance. The validation-set threshold transfers poorly; a default threshold is not a production decision rule.

![Model ranking and drift diagnostics using original held-out scores and model metrics](docs/assets/model-evaluation.png)

| Top 20% retrospective budget benchmark | Value |
|---|---:|
| Holdout records | 8,238 |
| Model-ranked contact records | 1,648 |
| Actual subscriptions in selected records | 988 |
| Random-selection expected subscriptions | 508.1 |
| Precision in selected records | 59.95% |
| Share of all actual test subscriptions captured | 38.90% |
| Targeting lift vs expected random selection | 1.94× |

For the full model specification, confusion matrix, drift, calibration limitations and deployment controls, see the [model card](docs/model-card.md).

## Quick start

**Python 3.11+** (tested with 3.12) and **Node.js 18+** are recommended. The static dashboard works without a backend or credentials.

```bash
# From the repository root, prepare complete dashboard downloads
python scripts/prepare_site.py
python -m http.server 8000 --directory dist
```

Visit **http://localhost:8000**. Start with Executive overview and then open Campaign planner. To reproduce the analytics:

```bash
python -m venv .venv
# Activate .venv: Windows PowerShell: .venv\Scripts\Activate.ps1
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt

python analysis.py                   # train/evaluate/export models
python scripts/run_sql.py             # execute reporting queries
python scripts/generate_figures.py    # recreate README charts
python -m unittest discover -s tests -v
node verify_model.cjs                # verify 8,238 Python-to-JS predictions
node verify_planner.cjs              # check rank, budget and leakage guards
python scripts/prepare_site.py       # assemble dashboard downloads
```

The original CSV and fitted artifacts are included so the dashboard can be examined immediately. Training will regenerate the JSON artifacts and holdout predictions. See [runbook](docs/runbook.md) for more details.

## Repository map

```text
CampaignIQ/
├── README.md
├── analysis.py                  # Reproducible training pipeline
├── requirements.txt
├── data/                        # Original dataset and attribution
├── notebooks/                   # Executed EDA notebook
├── sql/                         # Business queries and SQLite results
├── docs/                        # Case study, data dictionary, model card
│   └── assets/                  # Reproducible data visualizations
├── scripts/                     # Reporting, figures and site preparation
├── tests/                       # Python data/model artifact checks
├── verify_model.cjs             # Browser inference parity test
├── verify_planner.cjs           # Campaign worklist integrity test
├── dist/                        # Deployable frontend and fitted artifacts
└── .github/workflows/           # CI checks and optional GitHub Pages deployment
```

## Reliability, limitations and responsible use

- Original data integrity is checked using a SHA-256 digest; source rows and exported model scores are retained.
- Python model output and JavaScript inference match on all 8,238 held-out observations.
- Planner eligibility and budget are applied before outcomes are revealed; ties use the source row order.
- Historical observations may repeat clients. No customer-level split, exact date, consent records, actual contact cost, or randomized exposure is available.
- Model scores are not calibrated live probabilities. Financial assumptions in the planner are editable hypothetical inputs, not measured acquisition cost or profit.
- Do not use this system for real customer outreach without current validation, consent checks and a randomized pilot, or for lending/credit eligibility decisions.

## Documentation

- [Business case and findings](docs/business-case.md)
- [Data dictionary and quality assessment](docs/data-dictionary.md)
- [Model card and evaluation protocol](docs/model-card.md)
- [Local setup, testing and deployment runbook](docs/runbook.md)
- [Interview walkthrough](docs/interview-guide.md)
- [Dataset attribution](data/README.md)

## Attribution

Moro, S., Cortez, P. & Rita, P. (2014). *A data-driven approach to predict the success of bank telemarketing*. Decision Support Systems, 62, 22–31. DOI: 10.1016/j.dss.2014.03.001. Dataset: UCI Bank Marketing, DOI 10.24432/C5K306, CC BY 4.0 (see [data/README.md](data/README.md)).

Portfolio project of [Srijato Banerjee](https://github.com/Srijato2005). AI-assisted development; verify the methodology and limitations when presenting this project.
