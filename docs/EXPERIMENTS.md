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

## Daljnji eksperimenti za izvještaj

Ponoviti više seedova, odvojiti scenarije za izbor praga i provjeru kvaliteta; promijeniti gustinu i popularnost, trajanje prozora, količinu pozadine i overlap. Porediti BFS/DSU na istom grafu, k-core prije/poslije kao različit kriterij grupisanja. Sačuvati hardver, konfiguraciju, seed i sve sirove rezultate; prijaviti medijane/varijabilnost i ograničenja. Ne izmišljati kvalitet realnog dataseta bez oznaka.