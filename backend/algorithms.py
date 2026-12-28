from collections import Counter, defaultdict, deque
from itertools import combinations
from math import log
from time import perf_counter_ns
import heapq


class Trace:
    def __init__(self, enabled=False, cap=1500):
        self.enabled, self.cap, self.steps, self.capped = enabled, cap, [], False

    @property
    def active(self):
        if self.enabled and len(self.steps) >= self.cap:
            self.capped = True
        return self.enabled and not self.capped

    def emit(
        self, operation, nodes=(), variables=None, explanation="", edges=(), removed=()
    ):
        if self.active:
            self.steps.append(
                dict(
                    step=len(self.steps) + 1,
                    operation=operation,
                    activeNodes=list(nodes),
                    variables=variables or {},
                    explanation=explanation,
                    activeEdges=list(edges),
                    removedNodes=list(removed),
                )
            )


def threshold_percent(threshold):
    p = round(threshold * 100)
    if not 1 <= p <= 100 or abs(threshold * 100 - p) > 1e-8:
        raise ValueError("Jaccard prag mora biti 0.01–1.00 s najviše dvije decimale.")
    return p


def ceildiv(a, b):
    return (a + b - 1) // b


def jaccard(a, b):
    if len(a) > len(b):
        a, b = b, a
    common = sum(x in b for x in a)
    union = len(a) + len(b) - common
    return dict(common=common, union=union, similarity=common / union if union else 0)


def pair_key(a, b):
    return (a, b) if a < b else (b, a)


def similarity_join(
    sets, *, method="naive", threshold=0.5, min_common=2, positional=True, trace=False
):
    p = threshold_percent(threshold)
    if (
        method not in ("naive", "indexed", "prefix")
        or not isinstance(min_common, int)
        or min_common < 1
    ):
        raise ValueError("Neispravna metoda ili minimalni presjek.")
    ids = sorted(sets)
    if len(ids) > 3000:
        raise ValueError("Previše aktivnih IP adresa.")
    t = Trace(trace)
    edges = []
    counts = dict(
        possible=len(ids) * (len(ids) - 1) // 2,
        candidates=0,
        verifications=0,
        postingUpdates=0,
        lengthRejected=0,
        positionRejected=0,
    )
    start = perf_counter_ns()

    def check(a, b, c, already_known=False):
        a, b = pair_key(a, b)
        x, y = sets[a], sets[b]
        counts["verifications"] += not already_known
        union = len(x) + len(y) - c
        accepted = c >= min_common and 100 * c >= p * union
        if t.active:
            t.emit(
                "VERIFY_CANDIDATE",
                [a, b],
                dict(
                    a=sorted(x),
                    b=sorted(y),
                    common=c,
                    union=union,
                    similarity=c / union if union else 0,
                    threshold=threshold,
                    minCommon=min_common,
                    accepted=accepted,
                ),
                (
                    "Par zadovoljava oba kriterija."
                    if accepted
                    else "Par ne zadovoljava kriterije."
                ),
            )
        if accepted:
            e = dict(source=a, target=b, common=c, union=union, similarity=c / union)
            edges.append(e)
            if len(edges) > 750_000:
                raise ValueError(
                    "Graf je pregust za lokalni prikaz; povećajte prag ili smanjite vremenski prozor."
                )
            t.emit("ADD_EDGE", [a, b], e, "Dodana grana u graf sličnosti.", [(a, b)])

    if method == "naive":
        for a, b in combinations(ids, 2):
            counts["candidates"] += 1
            check(a, b, jaccard(sets[a], sets[b])["common"])
    elif method == "indexed":
        posting = defaultdict(list)
        overlap = Counter()
        for a in ids:
            for user in sorted(sets[a]):
                posting[user].append(a)
        for user, ips in posting.items():
            t.emit(
                "POSTING_LIST",
                ips,
                dict(user=user, ips=ips),
                "Obrada posting liste jednog računa.",
            )
            for a, b in combinations(ips, 2):
                key = (a, b)
                overlap[key] += 1
                counts["postingUpdates"] += 1
                if len(overlap) > 1_500_000:
                    raise ValueError(
                        "Previše kandidata u indeksu. Smanjite prozor ili broj IP adresa."
                    )
                if t.active:
                    t.emit(
                        "UPDATE_COUNTER",
                        key,
                        dict(user=user, pair=key, common=overlap[key]),
                        "Zajednički račun povećava presjek para.",
                    )
        counts["candidates"] = len(overlap)
        for (a, b), c in overlap.items():
            check(a, b, c, True)
    else:
        frequency = Counter(u for values in sets.values() for u in values)
        order = {
            u: i
            for i, u in enumerate(sorted(frequency, key=lambda u: (frequency[u], u)))
        }
        ordered = {v: sorted(sets[v], key=order.__getitem__) for v in ids}
        posting = defaultdict(list)
        for a in ids:
            x = ordered[a]
            prefix = x[: len(x) - ceildiv(p * len(x), 100) + 1]
            if t.active:
                t.emit(
                    "PREFIX",
                    [a],
                    dict(
                        set=x,
                        prefix=prefix,
                        frequency={u: frequency[u] for u in prefix},
                    ),
                    "Rijetki računi se indeksiraju prvi.",
                )
            candidates = set()
            for u in prefix:
                for b in posting[u]:
                    counts["postingUpdates"] += 1
                    candidates.add(b)
            counts["candidates"] += len(candidates)
            for b in sorted(candidates) if t.active else candidates:
                y = ordered[b]
                if 100 * min(len(x), len(y)) < p * max(len(x), len(y)):
                    counts["lengthRejected"] += 1
                    t.emit(
                        "LENGTH_REJECT",
                        [a, b],
                        dict(a=len(x), b=len(y), threshold=threshold),
                        "Omjer veličina ne može dosegnuti prag.",
                    )
                    continue
                if positional:
                    ia = ib = c = 0
                    required = max(min_common, ceildiv(p * (len(x) + len(y)), 100 + p))
                    while ia < len(x) and ib < len(y):
                        if c + min(len(x) - ia, len(y) - ib) < required:
                            break
                        d = order[x[ia]] - order[y[ib]]
                        if d == 0:
                            ia += 1
                            ib += 1
                            c += 1
                        elif d < 0:
                            ia += 1
                        else:
                            ib += 1
                    if c < required:
                        counts["positionRejected"] += 1
                        counts["verifications"] += 1
                        t.emit(
                            "POSITION_REJECT",
                            [a, b],
                            dict(
                                common=c,
                                required=required,
                                remainingA=len(x) - ia,
                                remainingB=len(y) - ib,
                                maxPossible=c + min(len(x) - ia, len(y) - ib),
                            ),
                            "Gornja granica presjeka je premala.",
                        )
                        continue
                else:
                    c = jaccard(sets[a], sets[b])["common"]
                check(a, b, c)
            for u in prefix:
                posting[u].append(a)
    edges.sort(key=lambda e: (e["source"], e["target"]))
    return dict(
        edges=edges,
        counts=counts,
        ms=(perf_counter_ns() - start) / 1e6,
        steps=t.steps,
        capped=t.capped,
    )


def adjacency(ids, edges):
    graph = {v: set() for v in ids}
    for e in edges:
        a, b = e["source"], e["target"]
        if a != b:
            graph[a].add(b)
            graph[b].add(a)
    return graph


def bfs(adj, trace=False):
    t = Trace(trace)
    seen = set()
    components = []
    for root in adj:
        if root in seen:
            continue
        seen.add(root)
        q = deque([root])
        component = []
        while q:
            v = q.popleft()
            component.append(v)
            for u in sorted(adj[v]) if t.active else adj[v]:
                if u not in seen:
                    seen.add(u)
                    q.append(u)
            if t.active:
                t.emit(
                    "VISIT_NODE",
                    [v],
                    dict(
                        queue=list(q), visited=sorted(seen), component=list(component)
                    ),
                    "Posjeti čvor i dodaj neposjećene susjede u red.",
                )
        component.sort()
        components.append(component)
        t.emit(
            "COMPONENT",
            component,
            dict(component=component),
            "Povezana komponenta je završena.",
        )
    return dict(components=sorted(components), steps=t.steps)


class UnionFind:
    def __init__(self, ids):
        self.parent = {v: v for v in ids}
        self.size = {v: 1 for v in ids}

    def find(self, v):
        root = v
        while self.parent[root] != root:
            root = self.parent[root]
        while self.parent[v] != v:
            nxt = self.parent[v]
            self.parent[v] = root
            v = nxt
        return root

    def union(self, a, b):
        x, y = self.find(a), self.find(b)
        if x != y:
            if self.size[x] < self.size[y]:
                x, y = y, x
            self.parent[y] = x
            self.size[x] += self.size[y]
        return x


def dsu(ids, edges, trace=False):
    uf = UnionFind(ids)
    t = Trace(trace)
    for edge in edges:
        a, b = edge["source"], edge["target"]
        root = uf.union(a, b)
        if t.active:
            t.emit(
                "UNION",
                [a, b],
                dict(pair=[a, b], parent=uf.parent.copy(), root=root),
                "Spajanje po veličini uz kompresiju putanje.",
            )
    groups = defaultdict(list)
    for v in ids:
        groups[uf.find(v)].append(v)
    return dict(components=sorted(sorted(g) for g in groups.values()), steps=t.steps)


def kcore(adj, k, trace=False):
    if not isinstance(k, int) or k < 0:
        raise ValueError("k mora biti nenegativan cijeli broj.")
    t = Trace(trace)
    degree = {v: len(neighbors) for v, neighbors in adj.items()}
    q = deque(v for v in adj if degree[v] < k)
    removed = set()
    order = []
    while q:
        v = q.popleft()
        if v in removed:
            continue
        removed.add(v)
        order.append(v)
        for u in sorted(adj[v]) if t.active else adj[v]:
            if u not in removed:
                degree[u] -= 1
                if degree[u] == k - 1:
                    q.append(u)
        if t.active:
            t.emit(
                "REMOVE_NODE",
                [v],
                dict(
                    k=k,
                    degree=degree.copy(),
                    queue=list(q),
                    remaining=len(adj) - len(removed),
                ),
                "Stepen je manji od k; uklanjamo čvor i ažuriramo susjede.",
                removed=order,
            )
    return dict(
        core={v: ns - removed for v, ns in adj.items() if v not in removed},
        removed=order,
        steps=t.steps,
    )


def core_numbers(adj, trace=False):
    if not adj:
        return dict(numbers={}, steps=[])
    t = Trace(trace)
    degree = {v: len(ns) for v, ns in adj.items()}
    buckets = [0] * (max(degree.values()) + 1)
    for d in degree.values():
        buckets[d] += 1
    start = 0
    for d, num in enumerate(buckets):
        buckets[d] = start
        start += num
    vert = [None] * len(adj)
    pos = {}
    for v, d in degree.items():
        p = buckets[d]
        pos[v] = p
        vert[p] = v
        buckets[d] += 1
    for d in range(len(buckets) - 1, 0, -1):
        buckets[d] = buckets[d - 1]
    buckets[0] = 0
    for i in range(len(vert)):
        v = vert[i]
        for u in adj[v]:
            if degree[u] > degree[v]:
                du = degree[u]
                pu, pw = pos[u], buckets[du]
                w = vert[pw]
                if u != w:
                    vert[pu], vert[pw] = w, u
                    pos[u], pos[w] = pw, pu
                buckets[du] += 1
                degree[u] -= 1
        if t.active:
            t.emit(
                "CORE_NUMBER",
                [v],
                dict(
                    vertex=v,
                    core=degree[v],
                    degree=degree.copy(),
                    order=vert.copy(),
                    bucketStart=buckets.copy(),
                ),
                "Obrada najmanjeg stepena; premještanje susjeda u prethodni bucket.",
            )
    return dict(numbers=degree, steps=t.steps)


def baseline(events, limit=5, trace=False):
    counts = Counter()
    t = Trace(trace)
    for e in events:
        if e["login_status"] == "FAILED":
            v = e["ip_address"]
            counts[v] += e["event_count"]
            t.emit(
                "COUNT",
                [v],
                dict(ip=v, count=counts[v], limit=limit),
                "Povećanje broja neuspješnih događaja.",
            )
    return dict(
        counts=dict(counts),
        flagged=sorted(v for v, c in counts.items() if c >= limit),
        steps=t.steps,
    )


def greedy_peeling(sets, trace=False, weighted=False):
    t = Trace(trace)
    freq = Counter(u for us in sets.values() for u in us)
    adj = defaultdict(dict)
    edges = []
    for ip, us in sets.items():
        a = "ip:" + ip
        adj[a]
        for u in sorted(us):
            b = "user:" + u
            w = 1 / log(freq[u] + 5) if weighted else 1
            adj[a][b] = w
            adj[b][a] = w
            edges.append(dict(source=a, target=b, weight=w))
    degree = {v: sum(ns.values()) for v, ns in adj.items()}
    remaining = set(adj)
    total = sum(e["weight"] for e in edges)
    heap = [(d, v) for v, d in degree.items()]
    heapq.heapify(heap)
    best = total / len(remaining) if remaining else 0
    best_set = sorted(remaining)
    scores = [best]
    removed = []
    while remaining and heap:
        d, v = heapq.heappop(heap)
        if v not in remaining or abs(d - degree[v]) > 1e-8:
            continue
        remaining.remove(v)
        removed.append(v)
        total -= d
        for u, w in adj[v].items():
            if u in remaining:
                degree[u] -= w
                heapq.heappush(heap, (degree[u], u))
        score = max(0, total / len(remaining)) if remaining else 0
        scores.append(score)
        if score > best + 1e-9:
            best = score
            best_set = sorted(remaining)
        t.emit(
            "PEEL",
            [v],
            dict(
                removed=v,
                contribution=d,
                score=score,
                best=best,
                remaining=len(remaining),
            ),
            "Uklanja se čvor najmanjeg težinskog doprinosa.",
            removed=removed,
        )
    return dict(
        best=best,
        bestSet=best_set,
        bestStep=len(adj) - len(best_set),
        scores=scores,
        vertices=list(adj),
        edges=edges,
        steps=t.steps,
    )


def similar_bicliques(sets, threshold=0.5, min_left=2, min_right=2, trace=False):
    ids = sorted(sets)
    t = Trace(trace, 300)
    examined = 0
    results = []
    p = threshold_percent(threshold)
    rejected = dict(targets=0, similarity=0, contained=0)
    if len(ids) > 12:
        return dict(limited=True, results=[], steps=[], examined=0)
    for size in range(len(ids), min_left - 1, -1):
        for left in combinations(ids, size):
            examined += 1
            right = set.intersection(*(sets[v] for v in left))
            if len(right) < min_right:
                rejected["targets"] += 1
                continue
            if any(
                100 * (j := jaccard(sets[a], sets[b]))["common"] < p * j["union"]
                for a, b in combinations(left, 2)
            ):
                rejected["similarity"] += 1
                continue
            if any(
                set(left).issubset(r["left"]) and right.issubset(r["right"])
                for r in results
            ):
                rejected["contained"] += 1
                continue
            result = dict(left=list(left), right=sorted(right))
            results.append(result)
            t.emit(
                "SIMILAR_BICLIQUE",
                ["ip:" + v for v in left] + ["user:" + u for u in sorted(right)],
                dict(**result, edges=len(left) * len(right), threshold=threshold),
                "Potpun bipartitni podgraf uz sličnost lijevih čvorova.",
            )
    return dict(
        limited=False,
        results=results,
        steps=t.steps,
        examined=examined,
        rejected=rejected,
    )


def group_metrics(groups, truth, ids):
    if truth is None:
        return None
    active = set(ids)
    actual = {v for group in truth for v in group} & active
    pred = {v for group in groups for v in group} & active
    tp = len(pred & actual)
    fp = len(pred - actual)
    fn = len(actual - pred)
    tn = len(active - (pred | actual))
    precision = tp / (tp + fp) if tp + fp else None
    recall = tp / (tp + fn) if tp + fn else None
    f1 = 2 * tp / (2 * tp + fp + fn) if 2 * tp + fp + fn else None
    pairs = sorted(
        (
            dict(i=i, j=j, similarity=jaccard(set(g), set(h) & active)["similarity"])
            for i, g in enumerate(groups)
            for j, h in enumerate(truth)
        ),
        key=lambda x: -x["similarity"],
    )
    gseen = set()
    hseen = set()
    matches = []
    for pair in pairs:
        if pair["similarity"] > 0 and pair["i"] not in gseen and pair["j"] not in hseen:
            gseen.add(pair["i"])
            hseen.add(pair["j"])
            matches.append(pair)
    return dict(
        tp=tp,
        fp=fp,
        fn=fn,
        tn=tn,
        precision=precision,
        recall=recall,
        f1=f1,
        fpr=fp / (fp + tn) if fp + tn else None,
        matches=matches,
        matchingMethod="Greedy jednoznačno uparivanje po Jaccardu; aktivne IP adrese",
    )
