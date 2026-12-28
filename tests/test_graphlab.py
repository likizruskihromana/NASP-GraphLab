import asyncio
import hashlib
import importlib.util
import json
from pathlib import Path
import unittest

from backend.data import parse_log, parse_csv, generate, target_sets, windows
from backend.algorithms import (
    similarity_join,
    jaccard,
    adjacency,
    bfs,
    dsu,
    kcore,
    core_numbers,
    greedy_peeling,
    similar_bicliques,
)
from backend.analysis import analyze, benchmark, edge_signature
from backend.main import app

ROOT = Path(__file__).resolve().parents[1]


class DataTests(unittest.TestCase):
    def test_original(self):
        path = ROOT / "data/raw/OpenSSH_2k.log"
        raw = path.read_text(encoding="utf-8")
        self.assertEqual(
            hashlib.sha256(path.read_bytes()).hexdigest(),
            "1e4912727fa88245113d41b16a0cd25ceadba7f931e1c406542885b91254264f",
        )
        self.assertEqual(
            parse_log(raw)["stats"],
            dict(
                raw=2000,
                accepted=520,
                service=1479,
                unrecognized=1,
                failed=527,
                success=1,
                ips=24,
                accounts=63,
            ),
        )

    def test_explicit_repeat_service_and_timezone(self):
        raw = "\n".join(
            [
                "Dec 10 06:55:46 LabSZ sshd[1]: Invalid user guest from 192.0.2.1",
                "Dec 10 06:55:46 LabSZ sshd[1]: pam_unix(sshd:auth): authentication failure",
                "Dec 10 06:55:48 LabSZ sshd[1]: Failed password for invalid user guest from 192.0.2.1 port 38926 ssh2",
                "Dec 10 06:55:50 LabSZ sshd[1]: message repeated 5 times: [ Failed password for invalid user guest from 192.0.2.1 port 38926 ssh2]",
                "Dec 10 06:55:51 LabSZ sshd[1]: Accepted publickey for guest from 192.0.2.1 port 12345 ssh2",
                "unknown",
            ]
        )
        r = parse_log(raw, 2020, 60)
        self.assertEqual(len(r["events"]), 3)
        self.assertEqual(r["stats"]["failed"], 6)
        self.assertEqual(r["stats"]["service"], 2)
        self.assertEqual(r["stats"]["unrecognized"], 1)
        self.assertEqual(r["events"][0]["timestamp"], "2020-12-10T05:55:48.000Z")
        self.assertEqual(target_sets(r["events"]), {"192.0.2.1": {"guest"}})

    def test_csv_ipv6_windows_and_invalid(self):
        s = 'timestamp,ip_address,username,login_status,event_count\n2026-12-16T10:00:00Z,192.0.2.1,"a,b",FAILED,2\n2026-12-16T10:05:00Z,2001:db8::1,c,SUCCESS,1\n2026-12-16T10:07:00Z,no-ip,c,FAILED,2\n2026-12-16T10:07:00,c,blank,FAILED,1'
        r = parse_csv(s)
        self.assertEqual(len(r["events"]), 2)
        self.assertEqual(r["events"][0]["username"], "a,b")
        self.assertEqual(len(windows(r["events"], 300)), 2)
        self.assertEqual(r["stats"]["unrecognized"], 2)

    def test_duplicate_events(self):
        d = generate({"scenario": "simple"})
        ev = d["events"][0]
        self.assertEqual(target_sets([ev, ev]), target_sets([ev]))
        self.assertEqual(windows([ev, ev], 300)[0]["failed"], 2 * ev["event_count"])


class GraphTests(unittest.TestCase):
    def test_jaccard(self):
        self.assertEqual(jaccard({1, 2}, {2, 3})["similarity"], 1 / 3)
        self.assertEqual(jaccard(set(), set())["similarity"], 0)
        self.assertEqual(
            similarity_join({"a": {"x"}, "b": {"x"}}, threshold=1, min_common=1)[
                "edges"
            ][0]["similarity"],
            1,
        )
        with self.assertRaises(ValueError):
            similarity_join({}, threshold=0.555)

    def test_equivalence(self):
        for seed in range(16):
            sets = target_sets(
                generate(
                    dict(
                        scenario="random",
                        ips=30,
                        accounts=25,
                        events=240,
                        seed=seed,
                        popularity=seed / 20,
                    )
                )["events"]
            )
            for tau in (0.1, 0.25, 0.5, 0.67, 0.9, 1):
                for minimum in (1, 2, 3):
                    ref = edge_signature(
                        similarity_join(
                            sets, method="naive", threshold=tau, min_common=minimum
                        )
                    )
                    for method, position in [
                        ("indexed", True),
                        ("prefix", True),
                        ("prefix", False),
                    ]:
                        self.assertEqual(
                            ref,
                            edge_signature(
                                similarity_join(
                                    sets,
                                    method=method,
                                    threshold=tau,
                                    min_common=minimum,
                                    positional=position,
                                )
                            ),
                            (seed, tau, minimum, method, position),
                        )

    def test_chain(self):
        d = generate({"scenario": "chain"})
        a = analyze(d["events"], d["truth"], trace=True)
        self.assertEqual(len(a["ids"]), 7)
        self.assertEqual(len(a["edges"]), 5)
        self.assertEqual(a["counts"]["candidates"], 7)
        self.assertEqual(a["components"]["bfs"], a["components"]["dsu"])
        self.assertEqual(a["groups"][0]["members"], d["truth"][0])
        self.assertEqual(a["metrics"]["f1"], 1)
        self.assertEqual(len(a["removed"]), 4)
        self.assertTrue(a["steps"]["join"])
        self.assertTrue(a["steps"]["kcore"])

    def test_core_fixed(self):
        for seed in range(10):
            sets = target_sets(
                generate(
                    dict(scenario="random", ips=30, accounts=15, events=250, seed=seed)
                )["events"]
            )
            e = similarity_join(sets, method="naive", threshold=0.2, min_common=1)[
                "edges"
            ]
            a = adjacency(sets, e)
            cn = core_numbers(a)["numbers"]
            for k in range(10):
                self.assertEqual(
                    set(kcore(a, k)["core"]), {v for v in cn if cn[v] >= k}
                )
            self.assertEqual(bfs(a)["components"], dsu(sets, e)["components"])

    def test_empty_clique_and_isolated(self):
        self.assertEqual(core_numbers({})["numbers"], {})
        self.assertEqual(analyze([], [])["groups"], [])
        ids = list("abcd")
        edges = [
            dict(source=a, target=b) for i, a in enumerate(ids) for b in ids[i + 1 :]
        ]
        a = adjacency(ids + ["z"], edges)
        self.assertEqual(
            core_numbers(a)["numbers"], {"a": 3, "b": 3, "c": 3, "d": 3, "z": 0}
        )
        self.assertEqual(kcore(a, 4)["core"], {})
        self.assertEqual(len(bfs(a)["components"]), 2)

    def test_peeling_bicliques(self):
        d = generate({"scenario": "chain"})
        sets = target_sets(d["events"])
        p = greedy_peeling(sets, True)
        self.assertGreater(p["best"], 0)
        self.assertTrue(p["steps"])
        b = similar_bicliques(sets, 0.5, 2, 2, True)
        self.assertTrue(b["results"])
        self.assertFalse(b["limited"])
        self.assertTrue(b["steps"])
        for g in b["results"]:
            self.assertTrue(all(set(g["right"]) <= sets[v] for v in g["left"]))

    def test_cross_language_fixtures(self):
        for fixture in json.loads(
            (ROOT / "tests/fixtures/js_reference.json").read_text(encoding="utf-8-sig")
        ):
            d = generate(fixture["spec"])
            self.assertEqual(d["events"], fixture["events"])
            self.assertEqual(d["truth"], fixture["truth"])
            self.assertEqual(d["stats"], fixture["stats"])
            for method in ("naive", "indexed", "prefix"):
                a = analyze(
                    d["events"],
                    d["truth"],
                    threshold=fixture["threshold"],
                    method=method,
                )
                self.assertEqual(edge_signature(a), edge_signature(fixture))
                self.assertEqual(a["coreNumbers"], fixture["coreNumbers"])
                for k in ("bfs", "dsu", "kcore"):
                    self.assertEqual(
                        sorted(map(sorted, a["components"][k])),
                        sorted(map(sorted, fixture["components"][k])),
                    )
                expected = sorted(tuple(g["members"]) for g in fixture["groups"])
                self.assertEqual(
                    sorted(tuple(g["members"]) for g in a["groups"]), expected
                )

    @unittest.skipUnless(
        importlib.util.find_spec("networkx"),
        "NetworkX nije instaliran; opcionalna nezavisna provjera.",
    )
    def test_networkx(self):
        import networkx as nx

        for seed in range(5):
            sets = target_sets(
                generate(
                    dict(scenario="random", ips=30, accounts=15, events=250, seed=seed)
                )["events"]
            )
            e = similarity_join(sets, method="naive", threshold=0.2, min_common=1)[
                "edges"
            ]
            a = adjacency(sets, e)
            g = nx.Graph()
            g.add_nodes_from(sets)
            g.add_edges_from((x["source"], x["target"]) for x in e)
            self.assertEqual(core_numbers(a)["numbers"], nx.core_number(g))
            self.assertEqual(
                bfs(a)["components"],
                sorted(sorted(c) for c in nx.connected_components(g)),
            )

    def test_benchmark(self):
        d = generate({"scenario": "chain"})
        b = benchmark(d["events"], d["truth"], repeats=3)
        self.assertEqual(len(b["results"]), 3)
        self.assertTrue(
            all(
                r["equivalent"] and r["median"] >= 0 and r["peakBytes"] > 0
                for r in b["results"]
            )
        )
        self.assertTrue(b["quality"])


async def asgi_request(method, path, body=None):
    payload = json.dumps(body).encode() if body is not None else b""
    messages = []
    sent = False
    done = asyncio.Event()
    scope = dict(
        type="http",
        asgi={"version": "3.0", "spec_version": "2.4"},
        http_version="1.1",
        method=method,
        scheme="http",
        path=path,
        raw_path=path.encode(),
        query_string=b"",
        root_path="",
        server=("127.0.0.1", 8767),
        client=("127.0.0.1", 12345),
        headers=[
            (b"content-type", b"application/json"),
            (b"content-length", str(len(payload)).encode()),
        ],
    )

    async def receive():
        nonlocal sent
        if not sent:
            sent = True
            return {"type": "http.request", "body": payload, "more_body": False}
        await done.wait()
        return {"type": "http.disconnect"}

    async def send(message):
        messages.append(message)
        if message["type"] == "http.response.body" and not message.get("more_body"):
            done.set()

    await app(scope, receive, send)
    status = next(m["status"] for m in messages if m["type"] == "http.response.start")
    raw = b"".join(
        m.get("body", b"") for m in messages if m["type"] == "http.response.body"
    )
    return status, raw


class ApiTests(unittest.TestCase):
    def request(self, method, path, body=None):
        status, raw = asyncio.run(asgi_request(method, path, body))
        return status, json.loads(raw)

    def test_health_and_unknown(self):
        status, r = self.request("GET", "/api/health")
        self.assertEqual(status, 200)
        self.assertEqual(r["status"], "ok")
        self.assertEqual(self.request("GET", "/api/not-found")[0], 404)

    def test_parse_generate_analyze_benchmark(self):
        status, log = self.request("GET", "/api/local-log")
        self.assertEqual(status, 200)
        status, d = self.request(
            "POST", "/api/parse", {"raw": log["raw"], "name": log["name"]}
        )
        self.assertEqual(status, 200)
        self.assertEqual(d["stats"]["accepted"], 520)
        status, d = self.request("POST", "/api/generate", {"scenario": "chain"})
        self.assertEqual(status, 200)
        payload = dict(events=d["events"], truth=d["truth"])
        status, a = self.request("POST", "/api/analyze", payload)
        self.assertEqual(status, 200)
        self.assertEqual(len(a["edges"]), 5)
        status, b = self.request("POST", "/api/benchmark", {**payload, "repeats": 3})
        self.assertEqual(status, 200)
        self.assertTrue(all(r["equivalent"] for r in b["results"]))
        self.assertEqual(
            self.request("POST", "/api/analyze", {**payload, "threshold": 0.333})[0],
            422,
        )
        self.assertEqual(self.request("POST", "/api/generate", {"ips": -1})[0], 422)

    def test_single_origin(self):
        status, raw = asyncio.run(asgi_request("GET", "/"))
        self.assertEqual(status, 200)
        self.assertIn(b"GraphLab", raw)


if __name__ == "__main__":
    unittest.main()
