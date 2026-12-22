# NASP – izvještaj o dosadašnjem radu

**Tema:** Otkrivanje koordinisanih pokušaja prijavljivanja pomoću grafova  
**Predmet:** Napredni algoritmi i strukture podataka, ETF UNSA  
**Datum:** 22.12.2026.

## Šta je urađeno

Prvo smo definisali problem distribuiranih pokušaja prijave u kojima više IP adresa cilja iste ili slične korisničke račune u određenom vremenskom prozoru. Ideja je da umjesto posmatranja svake IP adrese zasebno, autentifikacijske događaje predstavimo bipartitnim grafom IP adresa i računa, a zatim iz njega formiramo graf sličnosti IP adresa. Projekat je usmjeren na klasične algoritme i strukture podataka, bez mašinskog učenja.

Pregledali smo sedam relevantnih radova i ugradili ih u prezentaciju: SSH Brute-Forcing (motivacija), CopyCatch i FRAUDAR (grupno ponašanje i podgrafovi), dva rada o set similarity join metodama (optimizacija), Similar-Bicliques i K-Core Decomposition (kohezija grupa). Pregled literature treba dodatno provjeriti, proširiti i pravilno referencirati u konačnom izvještaju.

Izradili smo funkcionalan JavaScript prototip, a zatim migrirali projekat na Python/FastAPI i React. Aplikacija omogućava učitavanje i čišćenje OpenSSH/CSV logova, generisanje sintetičkih podataka, odabir vremenskog prozora i parametara analize, interaktivno prikazivanje bipartitnog i grafa sličnosti, poređenje algoritama, prikaz sumnjivih grupa i demonstraciju uloge sistema u sigurnosnoj arhitekturi.

Implementirani su referentno brojanje pokušaja, Jaccardova sličnost, naivno poređenje parova, Inverted Index, Prefix/Positional Filtering, BFS, Union-Find i k-core dekompozicija. Demonstracijske verzije greedy peeling i similar-biclique su opcionalna proširenja, ne potpune reprodukcije naučnih algoritama. Jezgro je samostalno implementirano u Pythonu; frontend prikazuje izračunate rezultate.

## Dosadašnji rezultati

OpenSSH uzorak sadrži 2.000 redova, od kojih je parser prihvatio 520 normalizovanih zapisa (527 neuspješnih događaja kada se uračuna multiplicitet, 1 uspješan; 24 IP adrese, 63 računa). Izvršeno je 27 benchmark konfiguracija: metode konstrukcije V1, V2 i V3 u svim ispitivanim scenarijima daju identičan skup grana. U jednom sintetičkom scenariju sa 800 aktivnih IP adresa, naivna metoda je pregledala 319.600 parova i trajala 324,17 ms; Inverted Index 96.613 kandidata i 62,89 ms; Prefix Filtering 7.376 kandidata i 18,35 ms. Sve su dobile istih 14 grana. Ubrzanje od 17,66× važi za taj konkretan eksperiment, a ne za sve ulaze. Python provjera: 15 uspješnih testova i jedan opcionalni NetworkX test preskočen u prethodnom okruženju; stara JS verzija 9 uspješnih testova. React build i lokalno pokretanje su potvrđeni.

## Naredni koraci

Zajedno proći algoritme i njihovu složenost, proširiti eksperimente na više seedova, pragova i gustina grafova, razdvojiti efikasnost konstrukcije od kvaliteta detekcije, provjeriti reference prema originalnim radovima te napisati izvještaj od 10–20 stranica. Na prezentaciji fokus staviti na identičnost rezultata optimizovanih algoritama, broj kandidata, vrijeme izvršavanja i razliku između connected components i k-core. Stvarni log nema oznake koordinisanih napada, pa grafovska sličnost nije dokaz napada; precision/recall/F1 procjenjuju se na označenim sintetičkim podacima. AI je korišten za pomoć u planiranju, implementaciji, testiranju i dokumentovanju; konačna izjava treba navesti stvarne korištene modele i namjene.
