# Reproduction and deployment runbook

## Inspect the prebuilt demo

Install Python 3.11+ (tested 3.12.16), extract the repository, and from its root:

```bash
python scripts/prepare_site.py
python -m http.server 8000 --directory dist
```

Open http://localhost:8000. HTTP is required because frontend fetches JSON assets. Stop the server with Ctrl+C.

## Reproduce the results

Use an isolated environment, install requirements and run:

```bash
python analysis.py
python scripts/run_sql.py
python scripts/generate_figures.py
python -m unittest discover -s tests -v
node verify_model.cjs
node verify_planner.cjs
python scripts/prepare_site.py
```

Python training is CPU-only and deterministic for the pinned scikit-learn version, subject to platform floating-point differences. `analysis.py` will download the UCI archive if the provided source CSV is missing. It regenerates model/data JSON and the predictions CSV. Do not change the chronological split or choose a model using test outcomes.

## Public GitHub Pages deployment

The published demo is available at https://srijato2005.github.io/CampaignIQ-Bank-Marketing-Intelligence/. GitHub Pages is configured to deploy the static site via GitHub Actions. To reproduce the deployment in another owned public repository:

1. Open repository Settings → Pages → Build and deployment → Source → GitHub Actions.
2. Run the **Deploy dashboard to GitHub Pages** workflow (Actions tab), or push to the main branch.
3. Wait for successful deployment and use the actual Pages URL shown by GitHub. Verify the page anonymously before placing it on your CV.

The workflow assembles downloadable copies and uses the `dist/` directory. No service credentials are needed to run the static site. GitHub account permissions and Pages availability depend on account/repository settings.

## Browser inference and planner

`dist/model.js` mirrors preprocessing and fitted estimator. The planner reads only scored test records, filters by channel/previous outcome/contact cap, sorts score descending and source row ascending, selects floor(budget / cost) records, and computes observed results afterward. A saved draft is localStorage only. It cannot contact actual customers.

## Troubleshooting

- Blank dashboard: serve through HTTP, not double-clicking index.html; verify both JSON files exist in dist/.
- Python import failure: activate environment and install requirements.
- Missing site downloads: rerun scripts/prepare_site.py.
- Failures in test scores: rebuild using the pinned scikit-learn stack; inspect split and exported model parameters.
- Pages not deployed: enable GitHub Actions as the source in Settings → Pages; inspect workflow logs.
