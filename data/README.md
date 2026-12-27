# Dataset and attribution

The included `bank-additional-full.csv` is the original UCI Bank Marketing dataset (additional full variant), not a fabricated or sampled dataset.

- Source: https://archive.ics.uci.edu/dataset/222/bank+marketing
- Original archive: https://archive.ics.uci.edu/static/public/222/bank+marketing.zip
- Dataset DOI: [10.24432/C5K306](https://doi.org/10.24432/C5K306)
- License: Creative Commons Attribution 4.0 International ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)), as specified by UCI.
- Citation: Bank Marketing [Dataset]. UCI Machine Learning Repository. Moro, Cortez and Rita (2014).
- Shape: 41,188 rows × 21 columns; semicolon-separated.
- SHA-256: `74adfc578bf77a7ff4bb1ba4a9f8709d9e3c6907342959c2c8416847e0afb4d8`.

The original CSV is unchanged. The derived frontend JSON preserves all 21 original fields and adds a model score for the final holdout only. The analysis creates two derived prior-contact fields. No real customer identifiers are present.

The dataset license covers the source data, not a separate license for the project software. No software redistribution license has been assumed.
