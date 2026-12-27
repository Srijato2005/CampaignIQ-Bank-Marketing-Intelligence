# Data dictionary and quality

Original table: `campaigns` (UCI bank-additional-full.csv).

| Field | Type | Description | Model role |
|---|---|---|---|
| age | integer | Customer age | EDA only |
| job | category | Occupation | EDA only |
| marital | category | Marital status | EDA only |
| education | category | Education category | EDA only |
| default | category | Credit in default status | EDA only |
| housing | category | Housing loan status | EDA only |
| loan | category | Personal loan status | EDA only |
| contact | category | Historical contact channel | Input |
| month | category | Month of contact | Input |
| day_of_week | category | Day of contact | Input |
| duration | integer | Last contact duration in seconds | Excluded: post-contact leakage |
| campaign | integer | Contacts during current campaign, including latest contact | Input, interpreted as contact count available at planned contact |
| pdays | integer | Days since prior campaign contact; 999 means no prior contact | Engineered into two features |
| previous | integer | Number of contacts before this campaign | Input |
| poutcome | category | Previous campaign outcome | Input |
| emp.var.rate | float | Employment variation rate | Input |
| cons.price.idx | float | Consumer price index | Input |
| cons.conf.idx | float | Consumer confidence index | Input |
| euribor3m | float | Three-month Euribor indicator | Input |
| nr.employed | float | Employment indicator | Input |
| y | categorical | Yes/no subscription outcome | Target |

Derived features:
- `prior_contacted = 1 if pdays != 999 else 0`
- `days_since_previous = pdays if pdays != 999 else -1`
- `holdout_score`: model output only on final test records; never an input to training.
- `source_row` in export: 1-based source observation position; not a customer identifier.

## Quality audit

| Check | Result | Decision |
|---|---:|---|
| Observations | 41,188 | All preserved |
| Source columns | 21 | All preserved for EDA |
| True null values | 0 | No null imputation |
| Exactly duplicate observations | 12 | Retained due to lack of customer ID |
| Prior-contact sentinel (999) | 39,673 | Engineer indicator and separate sentinel |

Explicit `unknown` counts (not nulls): job 330; marital 80; education 1,731; default 8,597; housing 990; loan 990. Categories retained rather than silently dropping rows. The age and other household fields are not used for targeting.

The table is historically ordered but does not supply exact timestamps per row, customer IDs, campaign IDs, cost, revenue or consent. See [dataset source](../data/README.md).
