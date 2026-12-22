# Algoritamska dokumentacija

## Model

Svaki neuspješan događaj daje par (p,u) unutar nepoklapajućeg prozora [t,t+Δ). Skup S(p) sadrži jedinstvena korisnička imena. U neusmjereni graf sličnosti dodaje se grana (p,q) kada je |S(p)∩S(q)| ≥ c_min i Jaccard ≥ τ, gdje je τ u (0,1]. Prag se interno tretira kao cjelobrojni procenat (dva decimalna mjesta). Izolovani IP čvorovi ostaju u grafu. Sumnjiva grupa je povezana komponenta nakon odabranog kriterija (BFS, DSU ili fiksni k-core + BFS) veličine najmanje g_min.

## Pseudokod

```text
NAIVE:
    for svaki neuređeni par p,q:
        c = |S(p) ∩ S(q)|
        if c >= min_common and c / (|S(p)|+|S(q)|-c) >= threshold:
            emit edge

INVERTED:
    index = user -> IP list
    for each user:
        for each unordered pair in index[user]:
            count[p,q] += 1
    for each pair in count:
        verify Jaccard using known exact intersection

PREFIX:
    sort all sets by global ascending token frequency, tie by token
    for each set S:
        prefix length = |S| - ceil(threshold*|S|) + 1
        collect unique prior candidates via prefix posting lists
        eliminate length-incompatible pairs
        verify exact Jaccard; optional early positional upper bound
        insert S's prefix in index

BFS:
    for each unseen vertex:
        mark seen and enqueue
        while queue not empty:
            visit, discover unseen neighbors
        emit component

K-CORE:
    degrees = adjacency degrees
    enqueue all vertices with degree < k
    while queue:
        remove vertex
        decrement remaining neighbors' degrees
        enqueue neighbors when degree falls below k
    return induced graph of remaining vertices
```

Puna k-core dekompozicija koristi degree buckets, niz pozicija i niz čvorova. Uklanjaju se susjedi višeg trenutnog stepena u prethodni bucket konstantnim zamjenama. Union-Find koristi spajanje po veličini i path compression. FRAUDAR-inspired metoda koristi min-heap i uklanja čvor najmanjeg zbira težina preostalih grana; čuva podgraf najveće vrijednosti |E(S)|/|S| (po izboru s fiksnim težinama).

## Složenosti

- F: relevantni događaji; n: IP čvorovi; u: računi; r: jedinstvene bipartitne grane; m: grane similarity grafa; s: maksimalna veličina skupa; C: različiti kandidati; d_x: dužina posting liste računa x; p_x: dužina prefiksne posting liste.
- V0: O(F+n), dodatna memorija O(n).
- V1: O(n²s), izlaz i strukture O(r+n+m).
- V2: O(r + Σ C(d_x,2) + C), memorija O(r+C+m+n). U najgorem slučaju popularni račun daje O(n²) parova.
- V3: O(r log s + u log u + Σ C(p_x,2) + trošak egzaktne verifikacije), memorija O(r+C+m+n) kao sigurna gornja granica. Prefix i length filter ne mijenjaju rezultat, uz isti poredak i prag.
- BFS: O(n+m).
- DSU: O((n+m)α(n)) uz union-by-size i kompresiju putanje.
- Fiksni i puni k-core: O(n+m) algoritamsko jezgro, dodatna memorija O(n); izrada induciranog izlaza O(n+m).
- Greedy peeling: heap operacije O((n+u+r) log(n+u+r)); naša demonstracijska varijanta čuva najbolji skup eksplicitnim kopiranjem, pa ukupna najgora granica uključuje i trošak tih kopija.

Vrijeme vizualizacije/trace-a se ne uključuje u benchmarking similarity join metoda. Uključena je jednaka reprezentacija i sortiranje izlaznih grana. Ne porediti kriterij kvaliteta k-core s egzaktno istovjetnim optimizacijama konstrukcije grafa.

## Literatura

1. Javed & Paxson, Detecting Stealthy, Distributed SSH Brute-Forcing, CCS 2013. https://web.lums.edu.pk/~mobin/publications/2013/SSH_CCS13.pdf — sigurnosni problem.
2. Beutel et al., CopyCatch, WWW 2013. https://archives.iw3c2.org/www2013/proceedings/p119.pdf — vremenski bipartitni graf.
3. Hooi et al., FRAUDAR, KDD 2016. https://bhooi.github.io/papers/fraudar_kdd16.pdf — greedy peeling, pojednostavljena varijanta.
4. Mann et al., An Empirical Evaluation of Set Similarity Join Techniques, PVLDB 2016. https://www.vldb.org/pvldb/vol9/p636-mann.pdf — evaluacija join algoritama.
5. Xiao et al., Efficient Similarity Joins for Near Duplicate Detection, WWW 2008. https://cgi.cse.unsw.edu.au/~lxue/WWW08.pdf — prefix i positional filtering; naš join je pojednostavljen, nije potpuna PPJoin+ reprodukcija.
6. Yao et al., Identifying Similar-Bicliques in Bipartite Graphs, VLDB Journal 2024. https://doi.org/10.1007/s00778-023-00834-9 — teorijski kontekst strožije kohezije; potpuna MSBE enumeracija nije implementirana.
7. Batagelj & Zaveršnik, An O(m) Algorithm for Cores Decomposition of Networks, arXiv 2003. https://arxiv.org/abs/cs/0310049 — bucket-based core decomposition.

## Ograničenja

K-core ne garantuje clique niti uklanjanje svih mostova. Sličnost IP adresa nije dokaz incidenta. Više korisnika ili servisa može dijeliti isti izvor; javni dataset nema oznake koordinisanih grupa. Precision, recall, F1 i FPR prikazuju se samo kada dataset ima odvojene sintetičke oznake. Uparivanje grupa koristi greedy jednoznačno uparivanje po Jaccardu (nije optimalno maksimalno težinsko uparivanje). Fiksne vremenske oznake grupnih logova su aproksimacija uz eksplicitnu napomenu.
