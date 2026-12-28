# Eksperimenti — prva reproducibilna evaluacija Python verzije

## Metodologija

Pokrenuto `python run_experiments.py --mode all --repeats 3` na Windows 11, Python 3.12.10. Seed 42; Jaccard prag 0.4; minimum zajedničkih 2. Svako mjerenje koristi isti skup tokena za V1, V2 i V3. Zagrijavanje prije 3 ponavljanja; medijan, minimum i maksimum vremena iz `perf_counter_ns`. Memorija se mjeri u zasebnom pozivu `tracemalloc`, vrh Python alokacija; ne radi se o RSS procesa. Vrijeme ne uključuje generisanje ulaza, parsiranje, trace, prikaz i HTTP. Trošak sortiranja izlaza je uključen. Rezultati važe za konkretan sistem i ulaz, ne predstavljaju univerzalno obećanje ubrzanja.

## Sačuvani rezultati

`results/benchmark-20261216-072649.csv` i `.json`: 27 izmjerenih konfiguracija (9 scenarija × 3 metode). Sve su ekvivalentne na kanoniziranom skupu grana, uključujući veličine presjeka i unije. Raniji `072449` je inicijalni test prije finalne korekcije semantike F1; runtime mjerenja su stvarna, a za kvalitet koristiti finalni `072649`.

| Scenario | Metoda | Kandidati | Grane | Medijan ms | Ubrzanje |
|---|---|---:|---:|---:|---:|
| 36 IP, prezentacijski | Naive | 630 | 30 | 0.8440 | 1.00× |
| 36 IP, prezentacijski | Inverted | 553 | 30 | 0.6441 | 1.31× |
| 36 IP, prezentacijski | Prefix | 268 | 30 | 1.2047 | 0.70× |
| 800 IP | Naive | 319.600 | 14 | 324.1662 | 1.00× |
| 800 IP | Inverted | 96.613 | 14 | 62.8875 | 5.15× |
| 800 IP | Prefix | 7.376 | 14 | 18.3536 | 17.66× |
| Popularnost 0.90 (250 IP) | Naive | 31.125 | 72 | 26.2576 | 1.00× |
| Popularnost 0.90 (250 IP) | Inverted | 30.876 | 72 | 19.4502 | 1.35× |
| Popularnost 0.90 (250 IP) | Prefix | 19.776 | 72 | 19.0449 | 1.38× |

Za 800 IP adresa je naivni join pregledao 319.600 parova, a prefix generisao 7.376 kandidata (~97.69% manje). Sve tri metode izgradile su 14 istih grana. Kod 36 IP prefix je generisao manje kandidata, ali je bio sporiji od naive zbog troška pripreme/sortiranja i filtriranja. Visoka popularnost zajedničkog računa povećava broj kandidata Inverted Indexa gotovo do naivnog broja. Ovo je tačno razlog zašto se porede brojači, vrijeme i memorija, a ne samo teorijska složenost.

## Kvalitet detekcije

Prezentacijski preset: 36 aktivnih IP, 120 mogućih računa, 900 događaja, tri sintetičke grupe po pet članova, preklapanje 1.0, pozadina 0.1, popularnost 0.1, trajanje 240 s. Prozor 300 s. Prag 0.4, minimum zajedničkih 2, k=2, min. grupa 3. Dobijeno 30 grana, 3 grupe, TP=15, FP=0, FN=0, TN=21, F1=1. Python reprodukuje referentne JS rezultate. Taj jednostavni scenario nije potvrda performansi nad realnim napadima.

F1 = 2TP/(2TP+FP+FN). Precision/recall kada denominator postoji; N/A ako nije definisan. Grupno podudaranje: greedy jednoznačno uparivanje prema Jaccard sličnosti, ne optimalno globalno maksimalno uparivanje. Aktivni univerzum je odabrani prozor.

## Poređenje detekcije i troška konstrukcije

Iz korijena projekta nakon instalacije pokrenuti sljedeće naredbe. Prva zamjenjuje dva CSV fajla i podatke za prikaz u aplikaciji. Prije pokretanja zaustaviti server, a nakon builda ga ponovo pokrenuti.

```powershell
.\.venv\Scripts\python.exe study.py
npm.cmd --prefix frontend run build
.\.venv\Scripts\python.exe -m unittest discover -s tests
```

### Kvalitet detekcije

U results/detection.csv nalazi se 360 redova. Pet početnih vrijednosti generatora (7, 19, 42, 71, 103) kombinujemo s dvije vjerovatnoće izbora popularnog računa u pozadini (5 % i 60 %) i tri dužine prozora (60, 150, 300 sekundi). Svaki skup ima 100 adresa, 200 mogućih računa, 1.600 događaja tokom 300 sekundi i tri označene grupe po pet adresa. Parametri overlap i background su 0,9 i 0,15.

Brojanje koristi pragove 10, 15 i 20. BFS, 2-core i 3-core koriste Jaccardove pragove 0,2, 0,4 i 0,6 uz najmanje dvije zajedničke mete i tri člana. Unutar svakog fiksnog UTC prozora računamo upozorenja zasebno. Unija označenih adresa iz svih prozora poredi se s oznakama aktivnih adresa u cijelom skupu. Ista adresa se broji jednom po skupu. Za svaki izbor parametara sabiramo TP, FP, FN i TN kroz pet skupova prije računanja metrika. Prazno polje predstavlja nedefinisan omjer.

Uz 300 s, popularnost 5 % i prag sličnosti 0,4 BFS daje TP 52, FP 0, FN 23 i F1 81,9 %. Brojanje s pragom 15 daje TP 38, FP 248, FN 37 i F1 21,1 %. Na istim podacima 2-core zadržava 24 označene adrese. Strožiji kriterij ovdje gubi dio stvarnih članova bez smanjenja broja lažnih alarma.

Generator bira adrese približno ravnomjerno. Oznake zavise od grupe kojoj adresa pripada i kad u kratkom prozoru nema dovoljno zajedničkih meta. Zato ova provjera pogoduje metodama koje koriste račune. Rezultati opisuju zadane scenarije i ne određuju optimalan prag za stvarni sistem. Varijante na istim podacima su uparene, a 360 redova ne predstavlja 360 nezavisnih uzoraka.

### Trošak grafa

U results/construction.csv nalazi se 90 mjerenja za 50, 200 i 500 adresa, po deset događaja po adresi u prosjeku, dva nivoa popularnosti i pet početnih vrijednosti. Sva tri algoritma u svih 30 slučajeva vraćaju iste grane, presjeke i unije uz prag 0,4. Skripta prekida rad pri neslaganju. Kolona samples čuva tri vremena u ms nakon zagrijavanja. Interfejs prikazuje medijanu pet medijana za vrijeme, a za ostale kolone zasebne medijane. PeakBytes je maksimum Python alokacija u odvojenom pozivu. Okruženje je zapisano u frontend/src/study.json.

Na 500 adresa i popularnosti 5 % obrnuti indeks troši 50,61 ms, a prefiksni filter 65,17 ms uprkos manjem broju kandidata. Sortiranje i provjere imaju vlastiti trošak. Pri 60 % obrnuti indeks razmatra 124.274 kandidata, gotovo sve parove, a prefiksni filter 7.837. Medijana gustine raste s 0,0096 % na 0,434 %. Ponovljena mjerenja vremena zavise od računara i opterećenja.
