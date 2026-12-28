import csv
import json
from itertools import product
from pathlib import Path
from statistics import median

from backend.algorithms import (
    adjacency,
    baseline,
    bfs,
    group_metrics,
    kcore,
    similarity_join,
)
from backend.analysis import benchmark
from backend.data import generate, target_sets, windows

ROOT = Path(__file__).resolve().parent
SEEDS = [7, 19, 42, 71, 103]
CONFIG = dict(
    scenario="random",
    ips=100,
    accounts=200,
    events=1600,
    duration=300,
    groups=3,
    groupSize=5,
    overlap=0.9,
    background=0.15,
)


def predictions(data, seconds):
    found = {
        name: set() for name in ("IP 10", "IP 15", "IP 20", "BFS", "2-core", "3-core")
    }
    for window in windows(data["events"], seconds):
        events = window["items"]
        for limit in (10, 15, 20):
            found[f"IP {limit}"].update(baseline(events, limit)["flagged"])
        sets = target_sets(events)
        for tau in (0.2, 0.4, 0.6):
            edges = similarity_join(sets, method="prefix", threshold=tau, min_common=2)[
                "edges"
            ]
            graph = adjacency(sorted(sets), edges)
            for k, name in [(0, "BFS"), (2, "2-core"), (3, "3-core")]:
                sub = kcore(graph, k)["core"] if k else graph
                for component in bfs(sub)["components"]:
                    if len(component) >= 3:
                        found.setdefault((name, tau), set()).update(component)
    return found


def evaluate(data, seconds):
    flags = predictions(data, seconds)
    ids = sorted(target_sets(data["events"]))
    for name in ("IP 10", "IP 15", "IP 20", "BFS", "2-core", "3-core"):
        for tau in ([None] if name.startswith("IP") else [0.2, 0.4, 0.6]):
            selected = flags.get(name if tau is None else (name, tau), set())
            metrics = group_metrics(
                [sorted(selected)] if selected else [], data["truth"], ids
            )
            yield dict(
                seconds=seconds,
                method=name,
                tau=tau,
                **{
                    key: metrics[key]
                    for key in ("tp", "fp", "fn", "tn", "precision", "recall", "f1")
                },
            )


def write_csv(name, rows):
    with (ROOT / "results" / name).open("w", encoding="utf8", newline="") as file:
        writer = csv.DictWriter(file, fieldnames=list(rows[0]), lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)


def main():
    rows = []
    times = []
    for seed, pop in product(SEEDS, [0.05, 0.6]):
        data = generate(dict(CONFIG, seed=seed, popularity=pop))
        for seconds in (60, 150, 300):
            rows.extend(dict(seed=seed, pop=pop, **r) for r in evaluate(data, seconds))
        for n in (50, 200, 500):
            sample = generate(
                dict(CONFIG, seed=seed, popularity=pop, ips=n, events=n * 10)
            )
            run = benchmark(sample["events"], threshold=0.4, seed=seed, repeats=3)
            if (
                run["truncated"]
                or len(run["results"]) != 3
                or not all(r["equivalent"] for r in run["results"])
            ):
                raise RuntimeError((seed, pop, n))
            times.extend(dict(pop=pop, n=n, **r) for r in run["results"])
    write_csv("detection.csv", rows)
    write_csv("construction.csv", times)
    perf = []
    for pop, n, method in product(
        [0.05, 0.6], [50, 200, 500], ["naive", "indexed", "prefix"]
    ):
        group = [
            r for r in times if (r["pop"], r["n"], r["method"]) == (pop, n, method)
        ]
        perf.append(
            dict(
                pop=pop,
                n=n,
                method=method,
                **{
                    key: median(r[key] for r in group)
                    for key in ("median", "peakBytes", "edges", "candidates", "density")
                },
            )
        )
    summary = []
    for seconds, pop, method, tau in sorted(
        set((r["seconds"], r["pop"], r["method"], r["tau"]) for r in rows)
    ):
        group = [
            r
            for r in rows
            if (r["seconds"], r["pop"], r["method"], r["tau"])
            == (seconds, pop, method, tau)
        ]
        summary.append(
            dict(
                seconds=seconds,
                pop=pop,
                method=method,
                tau=tau,
                **{key: sum(r[key] for r in group) for key in ("tp", "fp", "fn", "tn")},
            )
        )
    (ROOT / "frontend/src/study.json").write_text(
        json.dumps(
            dict(
                config=CONFIG,
                seeds=SEEDS,
                performance=perf,
                scores=summary,
                environment=run["environment"],
            ),
            indent=2,
        )
        + "\n",
        encoding="utf8",
    )


if __name__ == "__main__":
    main()
