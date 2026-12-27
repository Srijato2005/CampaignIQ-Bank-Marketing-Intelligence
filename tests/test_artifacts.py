"""Tests of original dataset, exported prediction artifacts and split integrity."""
import csv
import hashlib
import json
import math
import unittest
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]

class ArtifactChecks(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data_file=ROOT/"data/bank-additional-full.csv"
        cls.model=json.loads((ROOT/"dist/model.json").read_text())
        cls.data=json.loads((ROOT/"dist/data.json").read_text())
        cls.rows=cls.data["rows"]
        cls.cols=cls.data["columns"]
        cls.y=cls.cols.index("y")
        cls.score=cls.cols.index("holdout_score")

    def test_source_integrity(self):
        digest=hashlib.sha256(self.data_file.read_bytes()).hexdigest()
        self.assertEqual(digest,"74adfc578bf77a7ff4bb1ba4a9f8709d9e3c6907342959c2c8416847e0afb4d8")
        with self.data_file.open(newline="") as f:
            r=csv.DictReader(f,delimiter=";")
            self.assertEqual(len(r.fieldnames),21)
            records=list(r)
        self.assertEqual(len(records),41188)
        self.assertEqual(sum(row["y"]=="yes" for row in records),4640)

    def test_chronological_holdout(self):
        b=self.model["test_start"]
        self.assertEqual(b,32950)
        self.assertEqual(len(self.rows),41188)
        self.assertEqual(len(self.rows)-b,8238)
        self.assertTrue(all(row[self.score] is None for row in self.rows[:b]))
        self.assertTrue(all(isinstance(row[self.score],(int,float)) and 0<=row[self.score]<=1 for row in self.rows[b:]))
        self.assertEqual(sum(row[self.y]=="yes" for row in self.rows[b:]),2540)

    def test_leakage_guard(self):
        excluded={"y","duration","age","job","marital","education","default","housing","loan","holdout_score"}
        self.assertFalse(excluded.intersection(self.model["features"]))
        self.assertEqual(len(self.model["features"]),13)

    def test_lift(self):
        test=self.rows[self.model["test_start"]:]
        n=math.ceil(len(test)*.2)
        ordered=sorted(enumerate(test),key=lambda x:(-x[1][self.score],x[0]))
        hits=sum(row[self.y]=="yes" for _,row in ordered[:n])
        self.assertEqual((n,hits),(1648,988))
        self.assertAlmostEqual((hits/n)/(2540/8238),1.9444098310526716,places=10)

if __name__=="__main__":
    unittest.main()
