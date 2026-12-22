# GraphLab — NASP

**Otkrivanje koordinisanih pokušaja prijavljivanja pomoću grafova**

Elektrotehnički fakultet Univerziteta u Sarajevu — Napredni algoritmi i strukture podataka.

## Pokretanje

Najjednostavnije: otvori **GraphLab.html** dvostrukim klikom u browseru. Ova samostalna verzija koristi iste algoritme, radi potpuno offline i sadrži javno dostupni OpenSSH primjer. Na stranici Podaci klikni Lokalni OpenSSH, postavi pretpostavljenu godinu i UTC pomak i klikni Očisti podatke.

Za razvojni server, u PowerShellu iz ovog foldera:

```powershell
node backend/server.mjs
```

Otvori `http://127.0.0.1:8765`. Ili pokreni `./start.ps1`. Potreban je Node.js 20 ili noviji. Ne postoje instalacijske zavisnosti.

Za ponovnu izgradnju samostalne verzije nakon promjene izvornog koda:

```powershell
npm run offline
npm test
```

## Tehnološka odluka i ograničenja

Traženi Python/FastAPI i React/Cytoscape stack nije bilo moguće instalirati: na lokalnom računaru nije bila dostupna funkcionalna Python instalacija, a npm registry nije bio dostupan iz izvršnog okruženja. Zamjena je samostalni JavaScript algoritamski modul, Node.js HTTP server i nativni HTML/CSS/Canvas, bez zavisnosti. Offline izgradnja uključuje iste algoritme i lokalnu zamjenu za REST pozive. Ne koristi se ML niti AI detektor.

Vršna memorija nije izmjerena; benchmark prikazuje promjenu zauzete JS heap memorije nakon poziva, kada je ta metrika dostupna. Rezultati Node i browser runtimea nisu direktno poredivi. Ograničenja za lokalnu analizu: 50.000 normaliziranih zapisa, 3.000 IP adresa po prozoru; benchmark do 1.500 aktivnih IP adresa, najviše 5 ponavljanja. Vizualizacija velikih grafova prikazuje filtrirani podgraf, a rezultat se računa na cijelom odabranom prozoru. Trace se generiše na malim grafovima (do 40 aktivnih IP adresa), do 1.500 zabilježenih operacija.

## Struktura

| Datoteka | Odgovornost |
|---|---|
| backend/data.mjs | Parser OpenSSH i CSV, klasifikacija, normalizacija, vremenski prozori, sintetički generator |
| backend/algorithms.mjs | Jaccard, tri egzaktna similarity joina, BFS, DSU, k-core, heap peeling i metrike |
| backend/analysis.mjs | Orkestracija analize, grupe, benchmark |
| backend/server.mjs | Lokalni HTTP API i statičke datoteke |
| frontend/app.js | Interakcije, stranice, trace kontrole, konfiguracija |
| frontend/graph.js | Interaktivni Canvas graf; zoom, drag, odabir čvora i grane |
| frontend/styles.css | Vizualni identitet i prilagodljivi raspored |
| build-offline.mjs | Generiše samostalnu HTML verziju iz istog izvornog koda |
| tests/algorithms.test.mjs | Unit i integracijski testovi, ekvivalentnost |
| data/raw/OpenSSH_2k.log | Izvorni javni Loghub primjer, nepromijenjen |
| docs/ALGORITHMS.md | Matematički model, pseudokod, analize i literatura |

## Parser

Loghub OpenSSH 2k sadrži sistemske poruke, ne direktno jednu autentifikaciju po redu. Iz eksplicitnih Failed password i Accepted poruka izdvajamo vrijeme, IP, korisničko ime, ishod i multiplicitet. PAM, Invalid user i prekidi konekcija su prateći zapisi i ne računaju se kao dodatni pokušaj. Zbirne poruke "message repeated N times" predstavljene su s event_count=N na zabilježenom vremenu; stvarna pojedinačna vremena nisu poznata. Godina 2000 i UTC+0 su početne, eksplicitne pretpostavke zbog odsustva godine i zone u logu. Promijeni ih prema potrebama; ne predstavljaju utvrđenu godinu nastanka loga.

Na stvarnom primjeru, provjereno lokalnim parserom: 2.000 sirovih redova, 520 normaliziranih zapisa, 1.479 pratećih/servisnih i jedan neprepoznat. Uz multiplicitet postoje 527 neuspjelih pokušaja i jedna uspješna prijava; 24 različite IP adrese i 63 korisnička imena među prihvaćenim zapisima. Bez ground truth oznaka ne izmišljamo Precision/Recall/F1.

Dataset: [Loghub OpenSSH](https://github.com/logpai/loghub/tree/master/OpenSSH). Za akademsku upotrebu citirati J. Zhu et al., "Loghub: A Large Collection of System Log Datasets for AI-driven Log Analytics", ISSRE 2023.

## Demonstracija (3–5 minuta)

1. Pregled: tradicionalno brojanje naspram grafa sličnosti.
2. Podaci: učitaj stvarni OpenSSH; očisti i pregledaj normalizaciju.
3. Sintetički scenariji: učitaj "Tranzitivno povezivanje", s poznatim članovima grupe.
4. Bipartitni graf: klikni IP i korisnika; izdvoji odgovarajuće susjedstvo.
5. Algoritamska laboratorija: V1, V2, V3; pokaži presjek, inverzni indeks i prefiks.
6. K-Core: korak po korak ukloni slabe čvorove.
7. Eksperimenti: pokreni benchmark; metode V1–V3 moraju vratiti identične grane.
8. Sigurnosna arhitektura: jasno razdvoji implementirani detektor i hipotetičku produkcijsku integraciju.
9. Vođena demonstracija ima 11 faza, podesivu brzinu i navigaciju naprijed/nazad.

Ne tvrditi da su pronađene grupe potvrđeni napadači; graf daje strukturni nalaz za dodatnu analizu. Similar-biclique tab enumerira male primjere (najviše 12 IP adresa), nije MSBE i ne utiče na glavni detekcijski rezultat.
