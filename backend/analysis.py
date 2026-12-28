from time import perf_counter_ns
from statistics import median
from platform import platform, python_version, processor
import tracemalloc
from .data import target_sets, windows, generate
from .algorithms import (
    similarity_join,
    adjacency,
    bfs,
    dsu,
    kcore,
    core_numbers,
    baseline,
    greedy_peeling,
    similar_bicliques,
    group_metrics,
    jaccard,
)


def pick_window(events, seconds, start):
    buckets = windows(events, seconds)
    return buckets, next(
        (b for b in buckets if b["start"] == start),
        max(buckets, key=lambda b: b["failed"], default=None),
    )


def analyze(
    events,
    truth=None,
    windowSeconds=300,
    windowStart=None,
    method="indexed",
    groupMethod="kcore",
    threshold=0.5,
    minCommon=2,
    k=2,
    minGroup=3,
    limit=5,
    trace=False,
    positional=True,
    weighted=False,
):
    if len(events) > 50000:
        raise ValueError("Maksimalno 50.000 normaliziranih zapisa.")
    if not 0 <= k <= 3000 or minGroup < 1 or groupMethod not in ("kcore", "dsu", "bfs"):
        raise ValueError("Neispravan kriterij grupisanja.")
    start = perf_counter_ns()
    buckets, active = pick_window(events, windowSeconds, windowStart)
    items = active["items"] if active else []
    sets = target_sets(items)
    ids = sorted(sets)
    prep = (perf_counter_ns() - start) / 1e6
    if len(ids) > 3000:
        raise ValueError("Previše aktivnih IP adresa; smanjite prozor.")
    tracing = trace and len(ids) <= 40
    join = similarity_join(
        sets,
        method=method,
        threshold=threshold,
        min_common=minCommon,
        positional=positional,
        trace=tracing,
    )
    start = perf_counter_ns()
    adj = adjacency(ids, join["edges"])
    bt = bfs(adj, tracing)
    dt = dsu(ids, join["edges"], tracing)
    ct = core_numbers(adj, tracing)
    fixed = kcore(adj, k, tracing)
    core_comps = bfs(fixed["core"])["components"]
    components = (
        core_comps
        if groupMethod == "kcore"
        else dt["components"] if groupMethod == "dsu" else bt["components"]
    )
    groups = []
    for members in components:
        if len(members) < minGroup:
            continue
        vset = set(members)
        count = sum(len(adj[v] & vset) for v in members) // 2
        groups.append(
            dict(
                id=len(groups) + 1,
                members=members,
                edges=count,
                density=(
                    2 * count / (len(members) * (len(members) - 1))
                    if len(members) > 1
                    else 0
                ),
                shared=sorted(set.intersection(*(sets[v] for v in members))),
                coreNumbers={v: ct["numbers"][v] for v in members},
            )
        )
    grouping = (perf_counter_ns() - start) / 1e6
    accounts = sorted({u for us in sets.values() for u in us})
    bipartite = dict(
        nodes=[dict(id="ip:" + v, label=v, type="ip") for v in ids]
        + [dict(id="user:" + u, label=u, type="user") for u in accounts],
        edges=[
            dict(source="ip:" + v, target="user:" + u)
            for v in ids
            for u in sorted(sets[v])
        ],
    )
    result = dict(
        windows=[{k: v for k, v in b.items() if k != "items"} for b in buckets],
        activeWindow={key: active[key] for key in ("start", "end")} if active else None,
        ids=ids,
        accounts=accounts,
        sets={v: sorted(sets[v]) for v in ids},
        bipartite=bipartite,
        edges=join["edges"],
        counts=join["counts"],
        runtime=join["ms"],
        preparationMs=prep,
        groupingMs=grouping,
        coreNumbers=ct["numbers"],
        removed=fixed["removed"],
        groups=groups,
        metrics=group_metrics([g["members"] for g in groups], truth, ids),
        baseline=baseline(items, limit, tracing),
        components=dict(bfs=bt["components"], dsu=dt["components"], kcore=core_comps),
        traceEnabled=tracing,
        traceCapped=join["capped"],
        steps=(
            dict(
                join=join["steps"],
                bfs=bt["steps"],
                dsu=dt["steps"],
                kcore=fixed["steps"],
                core=ct["steps"],
            )
            if tracing
            else {}
        ),
    )
    if tracing:
        result["peeling"] = greedy_peeling(sets, True, weighted)
        result["bicliques"] = similar_bicliques(sets, threshold, 2, 2, True)
        if len(ids) <= 12:
            result["matrix"] = [
                [jaccard(sets[a], sets[b])["similarity"] for b in ids] for a in ids
            ]
    return result


def edge_signature(result):
    return [
        (e["source"], e["target"], e["common"], e["union"]) for e in result["edges"]
    ]


def benchmark(
    events,
    truth=None,
    windowSeconds=300,
    windowStart=None,
    threshold=0.5,
    minCommon=2,
    repeats=3,
    seed=42,
    scale=False,
    popularity=False,
    methods=None,
    positional=True,
    k=2,
    minGroup=3,
    maxSeconds=90,
):
    methods = methods or ["naive", "indexed", "prefix"]
    repeats = max(1, min(5, int(repeats)))
    prepstart = perf_counter_ns()
    _, active = pick_window(events, windowSeconds, windowStart)
    original = target_sets(active["items"] if active else [])
    prep = (perf_counter_ns() - prepstart) / 1e6

    def make_case(name, config):
        d = generate({"scenario": "random", "seed": seed, **config})
        return name, target_sets(d["events"]), len(d["events"])

    if popularity:
        cases = [
            make_case(
                f"Popularnost {p:.2f}",
                dict(ips=250, accounts=250, events=1750, popularity=p),
            )
            for p in (0.05, 0.3, 0.6, 0.9)
        ]
    elif scale:
        cases = [
            make_case(f"{n} IP", dict(ips=n, accounts=max(100, n), events=n * 7))
            for n in (50, 150, 400, 800)
        ]
    else:
        cases = [("Odabrani prozor", original, len(active["items"]) if active else 0)]
    from .algorithms import threshold_percent

    threshold_percent(threshold)
    results = []
    begin = perf_counter_ns()
    truncated = False

    def expired():
        return (perf_counter_ns() - begin) / 1e9 > maxSeconds

    for name, sets, event_count in cases:
        if len(sets) > 1500:
            raise ValueError("Benchmark je ograničen na 1.500 aktivnih IP adresa.")
        if expired():
            truncated = True
            break
        ref = edge_signature(
            similarity_join(
                sets, method="naive", threshold=threshold, min_common=minCommon
            )
        )
        for method in methods:
            if expired():
                truncated = True
                break
            opts = dict(
                method=method,
                threshold=threshold,
                min_common=minCommon,
                positional=positional,
            )
            similarity_join(sets, **opts)
            durations = []
            result = None
            for _ in range(repeats):
                if expired():
                    break
                start = perf_counter_ns()
                result = similarity_join(sets, **opts)
                durations.append((perf_counter_ns() - start) / 1e6)
            if len(durations) < repeats:
                truncated = True
                break
            equivalent = edge_signature(result) == ref
            start = perf_counter_ns()
            tracemalloc.start()
            try:
                measured = similarity_join(sets, **opts)
                _, peak = tracemalloc.get_traced_memory()
            finally:
                tracemalloc.stop()
            equivalent = equivalent and edge_signature(measured) == ref
            n = len(sets)
            edge_count = len(result["edges"])
            results.append(
                dict(
                    case=name,
                    ips=n,
                    accounts=len({u for v in sets.values() for u in v}),
                    events=event_count,
                    method=method,
                    median=median(durations),
                    minMs=min(durations),
                    maxMs=max(durations),
                    samples=durations,
                    peakBytes=peak,
                    edges=edge_count,
                    density=2 * edge_count / (n * (n - 1)) if n > 1 else 0,
                    **result["counts"],
                    equivalent=equivalent,
                    threshold=threshold,
                    minCommon=minCommon,
                    seed=seed,
                    repeats=repeats,
                    positional=positional,
                )
            )
        if truncated:
            break
    for r in results:
        siblings = [x for x in results if x["case"] == r["case"]]
        base = next((x for x in siblings if x["method"] == "naive"), None)
        r["speedup"] = (
            base["median"] / r["median"]
            if base and r["median"] and all(x["equivalent"] for x in siblings)
            else None
        )
    quality = None
    if truth is not None and len(original) <= 1000 and not expired():
        ids = sorted(original)

        def score(tau, kval):
            j = similarity_join(
                original, method="indexed", threshold=tau, min_common=minCommon
            )
            c = kcore(adjacency(ids, j["edges"]), kval)["core"]
            return group_metrics(
                [g for g in bfs(c)["components"] if len(g) >= minGroup], truth, ids
            )

        quality = dict(
            thresholds=[
                dict(tau=tau, **score(tau, k)) for tau in (0.2, 0.4, 0.5, 0.6, 0.8, 1)
            ],
            cores=[dict(k=i, **score(threshold, i)) for i in range(5)],
        )
    return dict(
        results=results,
        repeats=repeats,
        quality=quality,
        memoryNote="Vrh Python alokacija (tracemalloc), odvojeno od mjerenja vremena; nije RSS procesa.",
        seed=seed,
        preparationMs=prep,
        truncated=truncated,
        environment=dict(python=python_version(), os=platform(), cpu=processor()),
        timeLimitNote="Budžet se provjerava između poziva; već pokrenut algoritam završava prije prekida.",
    )
