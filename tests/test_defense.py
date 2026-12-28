from unittest import TestCase
from backend.algorithms import greedy_peeling, similar_bicliques
from backend.data import generate, target_sets


class DefenseExamples(TestCase):
    def setUp(self):
        self.sets = target_sets(generate({"scenario": "simple"})["events"])

    def test_replay_peeling(self):
        for weighted in (True, False):
            result = greedy_peeling(self.sets, trace=True, weighted=weighted)
            nodes = set(result["vertices"])
            for i, step in enumerate(result["steps"], 1):
                nodes.remove(step["variables"]["removed"])
                total = sum(
                    e["weight"]
                    for e in result["edges"]
                    if {e["source"], e["target"]} <= nodes
                )
                self.assertAlmostEqual(
                    total / len(nodes) if nodes else 0, result["scores"][i]
                )
                if i == result["bestStep"]:
                    self.assertEqual(sorted(nodes), result["bestSet"])
            self.assertAlmostEqual(result["best"], max(result["scores"]))
            self.assertEqual(result["bestStep"], 2)

    def test_biclique_filter(self):
        for threshold, expected in ((0.5, 2), (0.8, 1)):
            result = similar_bicliques(self.sets, threshold)
            self.assertEqual(len(result["results"]), expected)
            self.assertEqual(result["examined"], 11)
            self.assertEqual(sum(result["rejected"].values()) + expected, 11)
            for group in result["results"]:
                for ip in group["left"]:
                    self.assertTrue(set(group["right"]) <= self.sets[ip])

    def test_empty_and_limit(self):
        self.assertEqual(greedy_peeling({})["bestStep"], 0)
        self.assertTrue(
            similar_bicliques({str(i): set() for i in range(13)})["limited"]
        )
