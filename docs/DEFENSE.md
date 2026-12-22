# Demonstracija i odbrana

## Druga laboratorijska vježba (do 5 min)

1. **0:00–0:35** — Pregled: pokaži razliku broja pokušaja i strukture grafa. Objasni zašto IP koja nije prešla prag može pripadati sumnjivoj grupi.
2. **0:35–1:30** — Literatura: SSH rad motiviše problem, CopyCatch bipartitnu reprezentaciju, similarity join radovi optimizacije, Batagelj–Zaveršnik k-core. Ne tvrditi da su svi originalni algoritmi reproducirani.
3. **1:30–2:20** — Podaci: učitaj lokalni OpenSSH i očisti. Objasni 2.000 redova, 520 prihvaćenih zapisa, 527 neuspjelih pokušaja (multiplicitet). Prateće PAM poruke ne brojiti dvaput.
4. **2:20–3:25** — Generator: učitaj chain (7 IP), bipartitni graf, Jaccard i grafe sličnosti. Objasni presjek/uniju i minimalni presjek.
5. **3:25–4:40** — Algoritamska laboratorija: Inverted Index, klik po koracima i BFS; pokaži k-core uklanjanje čvora. Plan narednih eksperimenata.

## Treća vježba

- U istom chain scenariju uporedi V1/V2/V3, kandidat vs. posting updates vs. detaljne verifikacije.
- Pokaži globalni poredak, prefix i sigurni positional filter, te ekvivalentnost grana.
- Pokaži BFS red i Union-Find parent stabla; ista particija.
- Pokreni Eksperimenti → Skalabilnost. Pored vremena prikaži vršne Python alokacije i tačan broj kandidata. V2/V3 ne moraju uvijek biti brži, npr. popularni račun ili mali ulaz.
- Promijeni Jaccard prag na random 36-IP preset: 0.4, 0.5 i 0.6. Objasni trade-off između propuštenih grupa i lažnih nalaza. K-core ne uklanja svaki most.

## Finalna odbrana

Koristi Vođenu demonstraciju i Sigurnosnu arhitekturu; najviše vremena posveti algoritamskoj odluci i rezultatima. Produkcijski log collector/SSHD/SIEM prikazani su kao hipotetičke komponente. GraphLab je offline detektor nalaza za ljudsku analizu.

## Pitanja koja oba studenta trebaju razumjeti

1. Šta IP i username čvor predstavljaju? IP je izvor, username ciljani račun.
2. Zašto dva grafa? Bipartitni opisuje izvor–nalog, similarity graf poredi izvore.
3. Šta predstavlja grana? Isti vremenski prozor, Jaccard i minimalni presjek.
4. Zašto koristiti set? Ne brojimo duplikate korisničkih imena u presjeku.
5. Šta radi event_count? Čuva multiplicitet kod brojanja, ne dodaje više tokena.
6. Zašto nije svaki log autentifikacija? Prateće poruke mogu opisivati isti pokušaj.
7. Zašto je godina pretpostavljena? Syslog je ne sadrži u uzorku.
8. Koliko parova V1 pregleda? n(n−1)/2.
9. Zašto V2 ne gubi grane? Svaki validan par ima zajednički račun, posting ga generiše.
10. Šta ako korisnički račun cilja svaka IP? Jedna posting lista generiše kvadratni broj parova.
11. Zašto prefix mora koristiti zajednički globalni poredak? Dokaz susreta prefiksa zavisi od istog redoslijeda.
12. Šta length filter provjerava? Maksimalni mogući Jaccard prema omjeru veličina.
13. Kako positional filter može odbaciti bez završetka? Presjek + najviše preostalih pogodaka ne dostiže obavezni presjek.
14. Zašto egzaktna verifikacija? Filteri generišu nadskup mogućih grana, ne finalni rezultat.
15. BFS vremenska složenost? O(n+m) jezgro adjacency listi.
16. Union-Find? Parent, size i path compression; ista particija, druga struktura.
17. Šta je k-core? Maksimalni inducirani podgraf s minimalnim stepenom ≥k.
18. Zašto iterativno uklanjanje? Uklanjanje jednog čvora smanjuje stepene susjeda.
19. Šta je core number? Najveći k za koji čvor pripada k-core.
20. Je li k-core clique? Ne. Nije nužno ni jedna povezana komponenta.
21. Rješava li sve tranzitivne mostove? Ne; dovoljno visok stepen može zadržati most.
22. Zašto V4 nije isto što i V2/V3? V4 mijenja kriterij grupa; V2/V3 čuvaju graf.
23. Šta precision mjeri? TP/(TP+FP), udio detektovanih članova koji jesu označeni.
24. Šta recall mjeri? TP/(TP+FN), udio označenih članova koji su detektovani.
25. Kako računamo F1? 2TP/(2TP+FP+FN), N/A ako nema relevantnih ni predviđenih članova.
26. Zašto na realnom logu nema F1? Nema pouzdanog ground trutha.
27. Zašto seed? Reproducibilan izbor slučajnih vrijednosti i kontrolirani scenariji.
28. Zašto median, ne jedan rezultat? Smanjuje utjecaj pojedinačnog sporog mjerenja.
29. Šta znači peak memorija? Vrh Python alokacija u posebnom tracemalloc pozivu, ne ukupni RSS procesa.
30. Zašto trace nije dio benchmarka? Kopiranje i animiranje koraka dodaje nealgoritamske troškove.
31. Je li FRAUDAR u potpunosti implementiran? Ne, edukativni greedy peeling s jednostavnom funkcijom cilja.
32. Je li Similar-Biclique originalni MSBE? Ne, ograničena iscrpna ilustracija za male grafove.
33. Šta je stvarni doprinos? Jednako tačna konstrukcija similarity grafa uz optimizaciju kandidata, eksperimentalna analiza i grafovsko grupisanje.

## AI izjava

U izvještaju studenti trebaju tačno navesti korištene modele i svrhu (priprema prompta, implementacija/migracija, testovi i pomoć pri dokumentovanju). Ne navoditi neprovjeren naziv ili verziju modela. Oba studenta razumiju i odgovaraju za kod, rezultate, literaturu i zaključke. Ova dokumentacija nije finalni akademski izvještaj od 10–20 stranica.
