"""Execute project SQL files against the original data using SQLite."""
from pathlib import Path
import csv
import json
import sqlite3

ROOT = Path(__file__).resolve().parents[1]
NUMERIC_TYPES = {"age":"INTEGER", "duration":"INTEGER", "campaign":"INTEGER", "pdays":"INTEGER",
                 "previous":"INTEGER", "emp.var.rate":"REAL", "cons.price.idx":"REAL",
                 "cons.conf.idx":"REAL", "euribor3m":"REAL", "nr.employed":"REAL"}

def main():
    with (ROOT / "data/bank-additional-full.csv").open(newline="", encoding="utf-8") as f:
        reader = csv.DictReader(f, delimiter=";")
        columns = reader.fieldnames
        records = [(i, *[r[col] for col in columns]) for i, r in enumerate(reader, 1)]
    conn = sqlite3.connect(":memory:")
    schema = ", ".join(f'"{col}" {NUMERIC_TYPES.get(col, "TEXT")}' for col in columns)
    conn.execute(f"CREATE TABLE campaigns (source_row INTEGER PRIMARY KEY, {schema})")
    conn.executemany("INSERT INTO campaigns VALUES (" + ",".join(["?"] * (len(columns)+1)) + ")", records)
    assert conn.execute("SELECT COUNT(*) FROM campaigns").fetchone()[0] == 41188
    results = {}
    for sqlfile in sorted((ROOT / "sql").glob("*.sql")):
        statements = []
        for stmt in sqlfile.read_text(encoding="utf-8").split(";"):
            stmt = stmt.strip()
            if not stmt or not any(line.strip() and not line.strip().startswith("--") for line in stmt.splitlines()):
                continue
            cursor = conn.execute(stmt)
            statements.append({"query": stmt+";", "columns": [x[0] for x in cursor.description], "rows": cursor.fetchall()})
        results[sqlfile.name] = statements
    (ROOT / "sql/results.json").write_text(json.dumps(results, indent=2), encoding="utf-8")
    print(f"Executed {sum(len(x) for x in results.values())} SQL queries on {len(records):,} records.")

if __name__ == "__main__":
    main()
