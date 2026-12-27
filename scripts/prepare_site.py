"""Prepare a complete static release (no external dependencies or credentials)."""
from pathlib import Path
import shutil
from zipfile import ZipFile, ZIP_DEFLATED

ROOT=Path(__file__).resolve().parents[1]
DIST=ROOT/"dist"
DOWNLOADS=DIST/"downloads"
DOWNLOADS.mkdir(parents=True,exist_ok=True)
for source in (ROOT/"README.md", ROOT/"analysis.py",ROOT/"data/bank-additional-full.csv"):
    shutil.copy2(source,DOWNLOADS/source.name)
# Keep existing model predictions and core SQL exported by analysis.py.
for filename in ("index.html","app.js","style.css","model.js","planner.js","data.json","model.json","downloads/holdout_predictions.csv","downloads/queries.sql"):
    if not (DIST/filename).is_file():
        raise FileNotFoundError(f"Missing dashboard asset: {filename}")
excluded={".git",".venv","__pycache__",".ipynb_checkpoints",".pytest_cache"}
roots=["README.md","analysis.py","requirements.txt","verify_model.cjs","verify_planner.cjs",".gitignore",".github","data","docs","notebooks","scripts","sql","tests","dist"]
zip_path=DOWNLOADS/"CampaignIQ-source.zip"
with ZipFile(zip_path,"w",ZIP_DEFLATED,compresslevel=6) as z:
    for name in roots:
        p=ROOT/name
        for f in ([p] if p.is_file() else sorted(p.rglob("*"))):
            if (not f.is_file() or f==zip_path or excluded.intersection(f.relative_to(ROOT).parts)
                or f.name.startswith(".env") or f.suffix in {".pem",".key",".pyc"}):continue
            z.write(f,Path("CampaignIQ")/f.relative_to(ROOT))
print(f"Static release ready: {DIST} ({zip_path.stat().st_size:,} bytes in source ZIP)")
