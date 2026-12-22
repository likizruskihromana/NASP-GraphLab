# Algoritamski model i složenosti

## Model

Normalizirani događaj je `(timestamp, ip_address, username, login_status, event_count)`. Vrijeme je ISO UTC. U nepoklapajućem prozoru `[t,t+Δ)` čuvaju se svi relevantni zapisi. Za graf koristimo samo FAILED događaje. Skup `S(p)` sadrži jedinstvena ciljana korisnička imena IP adrese `p`. Brojanje V0 koristi `event_count`, dok multiplicitet ne povećava veličinu skupa.

Bipartitni graf `G_B=(P∪U,E_B)`: grana `(p,u)` postoji ako je `u∈S(p)`. Jednostavan neusmjeren graf sličnosti `G=(P,E)` ima granu `(p,q)` ako:

```
c = |S(p) ∩ S(q)|
u = |S(p)| + |S(q)| - c
c >= min_common AND 100*c >= tau_percent*u
```

`tau_percent` je cijeli broj od 1 do 100. Odluka je egzaktna, bez zaokruživanja Jaccardove sličnosti. Definiramo J(∅,∅)=0. Izolovani aktivni IP čvorovi ostaju u grafu. Grupa znači povezana komponenta od najmanje `minGroup` članova, nakon izabrane metode grupisanja. Sličnost nije dokaz napada.

## V0 – Threshold counting

```
counts := prazna mapa
for event in window:
    if FAILED: counts[event.ip] += event.event_count
return IP sa counts[ip] >= limit
```

O(F+n) vrijeme i O(n) dodatna memorija, F je broj normaliziranih događaja, n broj IP adresa. Ne modelira međusobne veze.

## V1 – Naive Jaccard join

```
for svaki neuređeni IP par (p,q):
    c := broj elemenata manjeg skupa u većem (hash lookup)
    if edge_predicate(c, |S(p)|, |S(q)|): emit edge
```

Broj parova n(n-1)/2. Za najduži skup veličine s, očekivano O(n²s) uz prosječno konstantan hash lookup. Memorija za ulaz O(r), izlaz O(m), gdje je r broj bipartitnih grana, m broj similarity grana. Pomoćna memorija mimo ulaza/izlaza O(n) za sortirane IP identitete, plus sortiranje izlaza u ovoj implementaciji O(m log m).

## V2 – Inverted Index

```
posting[u] := lista svih p za koje u ∈ S(p)
for u, ips in posting:
    for unordered (p,q) in ips:
        intersection[p,q] += 1
for (p,q), c in intersection: verify edge_predicate
```

Tačnost: svaki zajednički račun doprinosi tačno jednom brojaču; nijedan par koji nema zajednički račun ne može proći `min_common>=1`. Brojač predstavlja egzaktan presjek, pa se ne provodi ponovni pregled oba skupa. `candidates` je broj različitih kandidata, `postingUpdates` zbir svih ažuriranja, `verifications` broj detaljnih pregleda skupova (V2 ih nema, i dalje postoji provjera matematičkog praga).

O(r + Σ_u C(d_u,2) + C) očekivano vrijeme, gdje je d_u dužina posting liste, C broj različitih kandidata. Sortiranje tokena po IP radi determinističkog trace-a ima dodatni O(r log s); sortiranje grana O(m log m). Memorija O(r+C+m+n). Jedan popularan račun može generirati Θ(n²) kandidata.

## V3 – Prefix + Length + Positional Filtering

```
global_order := tokens po učestalosti, zatim leksikografski
for IP u fiksnom redoslijedu:
    sort S(p) po global_order
    prefix_len := |S(p)| - ceil(tau*|S(p)|) + 1
    candidates := unija prethodnih posting lista prefixa
    for q in candidates:
        if 100*min(|S(p)|,|S(q)|) < tau_percent*max(...): reject
        required := max(min_common, ceil(tau_percent*(|S(p)|+|S(q)|)/(100+tau_percent)))
        merge scan sortiranih skupova; tokom skeniranja:
            if common + min(remainingA, remainingB) < required: reject
        provjeri egzaktan presjek/prag
    dodaj prefix u inverted index
```

**Sigurnost filtera.** Jaccard≥τ zahtijeva presjek≥ceil(τ·max(a,b)), pa prvi zajednički element u zajedničkom globalnom poretku mora ležati unutar oba prefiksa: ako bi bio izvan prefiksa jednog skupa, u njegovom sufiksu bi ostalo manje od ceil(τ·|S|) elemenata. Length filter je siguran jer je najveći mogući Jaccard `min(a,b)/max(a,b)`. Iz c/(a+b−c)≥τ slijedi `c≥ceil(τ(a+b)/(1+τ))`. U merge scanu najviše `min(remainingA,remainingB)` novih pogodaka može nastati, što daje sigurnu gornju granicu. Filteri ne mijenjaju kriterij. To je pojednostavljeni exact join inspirisan literaturom, ne puna implementacija PPJoin+.

O(r log s + u log u + Σ_u C(p_u,2) + C·s + m log m), uz u jedinstvenih računa i p_u dužinu prefiksne posting liste. Kandidati se čuvaju po trenutnom skupu, pa nema globalnog brojača svih parova kao V2. U najgorem gustom slučaju kvadratni broj kandidata ostaje moguć. Positional filter je uključiv/isključiv; oba režima daju isti izlaz.

## BFS i Union-Find

BFS posjećuje susjede pomoću `deque`; čvor označava pri dodavanju u red. Za svaki neposjećen izvor dobije jednu komponentu. Jezgro O(n+m), pomoćna memorija O(n). Kanonsko sortiranje komponenti dodatno O(n log n). U trace režimu se susjedi sortiraju i kopiraju stanja; to nije predmet poređenja vremena.

Union-Find koristi `parent`, `size`, kompresiju putanje i spajanje manjeg stabla s većim. Obradom svake grane spaja skupove; na kraju grupiše IP po korijenu. O((n+m)α(n)) amortizirano i O(n) memorija + sortiranje izlaza. BFS i DSU vraćaju istu particiju, ali BFS koristi susjedstva, a DSU niz spajanja.

## K-core

Fiksni k-core:

```
degree[v] := |adj[v]|
queue := svi v sa degree[v] < k
while queue:
    ukloni v
    za svakog preostalog susjeda u: degree[u] -= 1
    ako degree[u] == k-1: enqueue(u)
return graf induciran preostalim čvorovima
```

Svaka grana se posmatra najviše konstantan broj puta. O(n+m) jezgro, O(n) dodatna memorija, plus O(n+m) ako se kopira inducirani graf. Puna dekompozicija Batagelj–Zaveršnik koristi niz `buckets`, `vert`, mapu `pos` i trenutne stepene; pomjera susjede u prethodni bucket konstantnim zamjenama. Core number v je najveći k za koji v pripada k-core. Jezgro O(n+m), dodatno O(n) jer maksimalni stepen≤n−1. K-core ne garantuje clique i može zadržati most između gustih grupa. V4 mijenja kriterij detekcije, nije optimizacija koja čuva V1 rezultat grupa.

## Dodatne edukativne metode

`greedy_peeling`: bipartitni graf i score ukupne težine unutrašnjih grana / broj preostalih čvorova. Min-heap uklanja najmanji doprinos, lazy stale-entry provjera, ažurira susjede. Fiksne težine 1 ili 1/log(frequency+5). O((n+u+r) log(n+u+r)) heap dio; kopiranje najboljeg skupa može povećati ukupni trošak. Inspirisano FRAUDAR-om, ne potpuno izvorno rješenje.

`similar_bicliques`: enumeracija podskupova ≤12 IP adresa od većih prema manjim; zajednički računi su presjek svih lijevih skupova, svi parovi lijevo moraju doseći prag. Eksponencijalna enumeracija, nije MSBE i ne koristi se za osnovnu detekciju.

## Literatura — odabrani izvori za izvještaj

1. *Detecting Stealthy, Distributed SSH Brute-Forcing* (2013), [PDF](https://web.lums.edu.pk/~mobin/publications/2013/SSH_CCS13.pdf) — motivacija.
2. *CopyCatch: Stopping Group Attacks by Spotting Lockstep Behavior in Social Networks* (2013), [rad](https://ai.meta.com/research/publications/copycatch-stopping-group-attacks-by-spotting-lockstep-behavior-in-social-networks/) — vremenski bipartitni grafovi.
3. *FRAUDAR: Bounding Graph Fraud in the Face of Camouflage* (2016), [PDF](https://www.cs.cmu.edu/~christos/PUBLICATIONS/kdd16-fraudar.pdf) — greedy peeling.
4. *An Empirical Evaluation of Set Similarity Join Techniques* (2016), [PDF](https://www.vldb.org/pvldb/vol9/p636-mann.pdf) — evaluacija joinova.
5. *Efficient Similarity Joins for Near Duplicate Detection* (2008), [DOI](https://doi.org/10.1145/1367497.1367516) — sigurni filteri i prefix/index.
6. *Identifying Similar-Bicliques in Bipartite Graphs* (2024), [DOI](https://doi.org/10.1007/s00778-023-00834-9) — kohezivne strukture.
7. *An O(m) Algorithm for Cores Decomposition of Networks* (2003), [arXiv](https://arxiv.org/abs/cs/0310049) — bucket-based decomposition.

Ovo je mapa ranije odabrane literature, ne nova potpuna recenzija radova. Za akademski izvještaj studenti trebaju provjeriti pun tekst, autore, venue, DOI, odjeljke i tačnost tvrdnji. Ne pripisivati vlastite optimizacije originalnim radovima.
