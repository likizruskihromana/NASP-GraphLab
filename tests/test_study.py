import csv
import json
from unittest import TestCase
from backend.data import generate
from study import ROOT, evaluate


class StudyTests(TestCase):
    def test_repeated_windows(self):
        sample = generate({"scenario": "simple"})
        sample["events"] += [
            dict(event, timestamp="2026-12-16T10:01:02Z") for event in sample["events"]
        ]
        rows = list(evaluate(sample, 60))
        self.assertEqual(len(rows), 12)
        for row in rows:
            self.assertEqual(row["tp"] + row["fn"], 3)
            self.assertEqual(row["tn"] + row["fp"], 1)
            self.assertEqual(row["tp"], 3 if row["method"] in ("BFS", "2-core") else 0)

    def test_no_coordination(self):
        for row in evaluate(generate({"scenario": "popular"}), 300):
            self.assertEqual(row["fp"], 0)
            self.assertIsNone(row["recall"])

    def test_published_scores(self):
        study = json.loads(
            (ROOT / "frontend/src/study.json").read_text(encoding="utf8")
        )
        with (ROOT / "results/detection.csv").open(encoding="utf8") as f:
            rows = list(csv.DictReader(f))
        self.assertEqual(len(rows), 360)
        self.assertEqual(len(study["scores"]), 72)
        for score in study["scores"]:
            matches = [
                r
                for r in rows
                if r["method"] == score["method"]
                and int(r["seconds"]) == score["seconds"]
                and float(r["pop"]) == score["pop"]
                and (float(r["tau"]) if r["tau"] else None) == score["tau"]
            ]
            self.assertEqual(sorted(int(r["seed"]) for r in matches), study["seeds"])
            for key in ("tp", "fp", "fn", "tn"):
                self.assertEqual(sum(int(r[key]) for r in matches), score[key])

    def test_construction(self):
        with (ROOT / "results/construction.csv").open(encoding="utf8") as f:
            rows = list(csv.DictReader(f))
        self.assertEqual(len(rows), 90)
        self.assertTrue(all(r["equivalent"] == "True" for r in rows))
        for r in rows:
            same = [s for s in rows if all(s[k] == r[k] for k in ("n", "pop", "seed"))]
            self.assertEqual(
                {s["method"] for s in same}, {"naive", "indexed", "prefix"}
            )
            self.assertEqual({s["edges"] for s in same}, {r["edges"]})
