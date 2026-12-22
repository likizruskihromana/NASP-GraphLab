# Napomena
Ovo je originalni projektni zahtjev za migraciju, uz uklonjenu lokalnu putanju. Opisuje plan i kriterije, a ne potvrdu implementacije svih zahtjeva. Stvarno stanje: README.md i MIGRATION.md.

# GraphLab — konačna Python/FastAPI/React verzija

## Uputa za izvršavanje (najviši prioritet unutar ovog projektnog zadatka)

Izvrši implementaciju u postojećem lokalnom workspaceu, ne samo nacrt, plan, generički prijedlog ili primjer koda. Kreiraj funkcionalnu aplikaciju iz stvarnih datoteka, pokreni testove, popravi otkrivene probleme, izgradi frontend i dokumentuj način pokretanja. U rezultatima budi precizan o onome što je završeno i stvarno provjereno. Ne tvrdi da nešto radi ako nisi mogao potvrditi izvršavanje.

### A. Trenutno stanje i granice izmjena

Radni direktorij na Windows računaru:

```
<lokalni NASP direktorij>
├── NASP-GraphLab/                 # postojeća odobrena JavaScript verzija — samo za čitanje
│   ├── backend/data.mjs
│   ├── backend/algorithms.mjs
│   ├── backend/analysis.mjs
│   ├── backend/server.mjs
│   ├── frontend/app.js
│   ├── frontend/graph.js
│   ├── frontend/index.html
│   ├── frontend/styles.css
│   ├── data/raw/OpenSSH_2k.log
│   ├── tests/algorithms.test.mjs
│   ├── docs/ALGORITHMS.md
│   ├── README.md
│   └── GraphLab.html
└── NASP-GraphLab python/          # jedino mjesto implementacije nove aplikacije
    ├── .venv/                    # postojeće virtualno okruženje
    ├── backend/main.py           # minimalni provjereni FastAPI health/echo API
    ├── frontend/
    │   ├── package.json
    │   ├── package-lock.json
    │   ├── vite.config.js
    │   ├── src/main.jsx
    │   └── node_modules/
    ├── requirements.txt
    ├── setup.ps1
    └── README.md
```

Postojeća JavaScript verzija je prihvaćena kao funkcionalna referenca. Ne briši je, ne prepisuj je, ne mijenjaj izvorni dataset niti postojeće PowerPoint prezentacije. Nova verzija nije još jedan nezavisni koncept: **migrira postojeće ponašanje, čuva najbolje elemente dizajna i nadograđuje algoritamsku prezentaciju**. Pregledaj referentni kod prije pisanja vlastitog, posebno granične slučajeve i testove. Ako otkriješ stvarnu grešku u staroj verziji, ispravi je samo u novoj i dokumentuj razliku.

Korisnik je uspješno pokrenuo testni Python/FastAPI/React sistem: React i FastAPI komuniciraju. Ne vraćaj se na Node backend kao trajnu zamjenu, ne kreiraj treći projekt i ne instaliraj globalne pakete. Provjeri stvarno stanje u svom izvršnom okruženju jer korisnički PowerShell i sandbox mogu imati različit PATH/pristup mreži. Koristi lokalni izvršni fajl:

```powershell
cd "<lokalni NASP direktorij>\NASP-GraphLab python"
.\.venv\Scripts\python.exe --version
.\.venv\Scripts\python.exe -c "import fastapi, uvicorn; print(fastapi.__version__)"
npm.cmd --prefix frontend run build
```

Ne uklanjaj funkcionalni `.venv`, `node_modules` ili lockfile bez stvarnog razloga. Ako novi paket ne možeš instalirati zbog ograničenja izvršnog okruženja, koristi postojeći provjereni stack za sve dijelove koji mogu raditi, pripremi preciznu komandu za nedostajući paket i označi šta nije verificirano; ne prikazuj lažnu uspješnu instalaciju. Nemoj mijenjati firewall, proxy, sistemske sigurnosne postavke, globalni PATH ili pokretati servise na javnoj mreži.

### B. Šta znači „konačna, stalna verzija”

- Python je jedino autoritativno algoritamsko jezgro: parser, generator, graf, similarity joins, BFS, Union-Find, k-core, evaluacija i benchmark. React je prikaz, kontrola analize i prezentacija; ne duplicira algoritme detekcije u TypeScriptu/JavaScriptu.
- Očuvaj FastAPI rutu `GET /api/health` radi provjere dostupnosti; postojeći echo test nije glavna funkcionalnost.
- Razvojni režim: FastAPI na `127.0.0.1:8767`, Vite na `127.0.0.1:5176` s lokalnim proxyjem za `/api`. Ne koristi 8765/8766, koje je koristila stara aplikacija.
- Stabilni prezentacijski režim: `npm run build` proizvodi lokalni `frontend/dist`; FastAPI poslužuje izgrađene statičke assete i SPA ulaz na istom loopback originu kao API. Tako je krajnja aplikacija dostupna na jednoj adresi, bez drugog razvojnog servera. Rutiranje API-ja mora imati prednost nad SPA fallbackom, a nepostojeća API ruta treba stvarno vratiti 404/JSON.
- Pripremi pouzdane `setup.ps1`, `start.ps1` i, po potrebi, `start-dev.ps1`. Start provjerava da li venv, build i port postoje, daje jasnu grešku ili uputstvo, ne ubija nepoznate procese. Ne skriva greške. Pokretanje ne zahtijeva internet nakon instalacije i builda.
- Sačuvaj konfiguraciju i posljednji odabrani lokalni scenario: parametri mogu ići u localStorage, ne osjetljivi logovi ili sirovi identiteti bez izričitog pristanka. Rezultati eksperimenata izvoze se u CSV/JSON; osnovni rad ne zahtijeva bazu. Korisnik može resetovati stanje.
- Uvezene datoteke i izvještaji ostaju lokalni. Koristi ograničenje veličine i broja zapisa, validaciju ulaza i sigurne nazive datoteka; ne šalji podatke trećim stranama i ne kontaktiraj IP adrese iz logova.

### C. Akademska svrha i prioritizacija (NASP, ETF Sarajevo)

Tema ostaje **Otkrivanje koordinisanih pokušaja prijavljivanja pomoću grafova**. Projekt je u paru, nosi 20 bodova: napredak i prezentacije 6, implementacija algoritama 8, izvještaj 6. Izvještaj treba imati 10–20 stranica. Primarni doprinos je egzaktna konstrukcija similarity grafa uz efikasne strukture podataka i analiza kohezije grafa. Web aplikacija je sredstvo kojim studenti demonstriraju algoritme, nije akademski cilj sama po sebi.

1. **Obavezno:** parser i normalizacija stvarnog/OpenSSH i CSV dataseta; reproducibilni sintetički generator; vremenski prozori; bipartitni graf; Jaccard; V0, V1, V2, V3; BFS, Union-Find; fiksni i puni k-core; interaktivna vizualizacija stvarnih rezultata; testovi i benchmarking; prezentacijski režim; sigurnosna arhitektura.
2. **Poželjno:** izvoz rezultata, pregled teorije i pseudokoda, odabir poređenja prije/poslije, detaljni grafovi za trace, pohranjeni eksperimentalni scenariji, provjera NetworkX-om.
3. **Opcionalno nakon završetka obaveznih modula:** FRAUDAR-inspired greedy peeling i mali demonstracijski similar-biclique. Pošto su već demonstrirani u JS verziji, migriraj ih ako osnovno jezgro i UI prolaze testove; ne daj opcionalnim algoritmima prednost nad ispravnošću. Nisu potpune reprodukcije originalnih radova.
4. Ne uvodi ML, heurističko učenje, cloud, autentifikaciju, stvarne napade, mikroservise ili nepotrebne funkcije.

Za 2. vježbu omogući prikaz literature, čišćenja, bipartitnog grafa, Jaccarda, V1 i osnovnih grupa. Za 3. vježbu omogući poređenje egzaktnih V1–V3, strukture podataka, BFS/DSU, k-core i stvarne eksperimente. Za finalnu odbranu demonstracija mora imati 3–5 minuta, a kod mora biti dovoljno jasan da ga oba studenta mogu braniti.

### D. Referentni rezultati i kriteriji migracije

Sve vrijednosti u ovom odjeljku su **kontrolni rezultati stare JS implementacije**, ne tvrdnje o novom Python kodu prije nego što ga testiraš. Dobijene Python rezultate uporedi s referencom. Nemoj ih hardkodirati u interfejs, generator ili rezultate.

**OpenSSH_2k.log** (kopiraj original iz starog projekta, provjeri SHA-256 jednakost):

| Metrika | JS kontrolna vrijednost |
|---|---:|
| Sirovi redovi | 2.000 |
| Prihvaćeni normalizirani zapisi | 520 |
| Prateći/servisni redovi | 1.479 |
| Neprepoznat red | 1 |
| Neuspješni pokušaji uz multiplicitet | 527 |
| Uspješne prijave | 1 |
| Jedinstvene IP adrese među prihvaćenim zapisima | 24 |
| Jedinstvena korisnička imena među prihvaćenim zapisima | 63 |

Ne poistovjećuj broj normaliziranih redova sa brojem autentifikacijskih pokušaja niti broj IP adresa u cijelom datasetu sa brojem aktivnih IP adresa u odabranom prozoru. Godina 2000 i UTC+0 u referenci su eksplicitne pretpostavke, ne stvarno utvrđene vrijednosti. Ako se parser poboljša, obrazloži i testiraj svako odstupanje.

**Tranzitivno povezivanje (postojeći scenario `chain`):** V1/V2/V3 za `tau=0.5, min_common=2` trebaju izgraditi isti graf sa 7 IP čvorova i 5 grana; BFS i DSU daju iste komponente; fiksni k-core za k=2 uklanja 4 čvora i ostavlja trougao koji je jedna grupa. Provjeri detalje u postojećem testu.

**Prezentacijski random scenario (referenca iz JS):**

| Parametar | Vrijednost |
|---|---:|
| IP adrese | 36 |
| Korisnički računi | 120 |
| Događaji | 900 |
| Broj grupa | 3 |
| Veličina grupe | 5 |
| Preklapanje | 1.0 |
| Popularnost računa | 0.1 |
| Pozadina | 0.1 |
| Trajanje | 240 s |
| Seed | 42 |
| Vremenski prozor | 300 s |
| Jaccard prag | 0.4 |
| Minimum zajedničkih računa | 2 |
| Grupisanje | k-core + BFS |
| k | 2 |
| Minimalna grupa | 3 |

U JS verziji je za taj ulaz izmjereno 36 aktivnih čvorova, 30 grana, 3 grupe po 5 IP adresa, TP=15, FP=0, FN=0, TN=21 i F1=1. Za prag 0.5 dobivene su 24 grane, grupe 5/5/4 i F1 približno 0.966; za 0.6 10 grana, grupe 3/3 i F1 približno 0.571. Za tačnu međujezičnu reprodukciju koristi iste ulazne normalizirane evente ili implementiraj kompatibilni LCG generator iz JS reference; standardni Python random neće nužno dati identične zapise za isti seed. Ako namjerno zamijeniš generator, dokumentuj promjenu i kreiraj nove reproducibilne fixture, bez tvrdnje o jednakosti starih random rezultata.

Ovaj scenario je jednostavan za vizuelnu demonstraciju, ne dokaz kvaliteta na stvarnim napadima. Odvojeno eksperimentisati s različitim seedovima, visokim udjelom popularnih korisničkih računa, manjim preklapanjem, većom pozadinom, većim brojem IP adresa i gustim grafovima.

### E. Tehnički ugovor i podjela odgovornosti

Koristi Pydantic modele i jasne statusne kodove:

| Ruta | Namjena |
|---|---|
| GET /api/health | status, verzije okruženja |
| GET /api/local-log | originalni lokalni primjer, bez mrežnih poziva |
| POST /api/parse | normalizacija sirovog OpenSSH/CSV sadržaja, statistike i klasifikacija |
| POST /api/generate | sintetički scenario i odvojeni ground truth |
| POST /api/analyze | odabrani vremenski prozor, grafovi, grupe, brojači i eventualni trace |
| POST /api/benchmark | mjerene performanse i ekvivalentnost, kvalitet samo uz oznake |
| GET/POST /api/export (ako opravdano) | lokalni izvoz podataka i stvarnih rezultata |

Ovo su logičke rute kompatibilne s JS referencom; ako odabereš drugačiju shemu, dokumentuj je i prilagodi sve pozive. Ako se koristi dataset ID/cache umjesto ponovnog slanja, ograniči životni vijek i memoriju cache-a. Jasno razdvoji čist algoritam, orkestraciju, validaciju i API. Za CPU-intenzivne benchmarke koristi prikladan način izvršavanja da ne blokira UI; nemoj tvrditi da klijentsko otkazivanje automatski zaustavlja Python radnu funkciju ako to nije implementirano.

Predloži tipove i implementiraj ih:
```python
@dataclass(frozen=True)
class AuthEvent:
    timestamp: datetime  # timezone-aware UTC
    ip_address: str
    username: str
    login_status: str
    event_count: int
    source_line: int | None = None

# Eksplicitno definiši Edge, AnalysisConfig, ParseResult, AlgorithmStep, JoinResult,
# GroupResult, BenchmarkResult u skladu s Python tipovima i JSON ugovorom.
```

- Koristi `dict[str, set[str]]`, `dict[str, list[str]]`, `collections.Counter`, `deque`, liste/degree buckets i `heapq` prema namjeni.
- Graf je jednostavan, neusmjeren; neuređene parove kanonizuj da nema duplikata i self-loopova. U bipartitnom grafu IP i username čvorove označi posebnim namespaceom.
- Jaccard je nad **jedinstvenim ciljanim korisničkim imenima iz neuspješnih događaja**. Multiplicitet utječe na brojanje događaja, ne na kardinalitet skupa. Uspješne prijave ostaju u tabeli, ali se po zadanom ne koriste u similarity grafu.
- Koristi jedan jasno definisan interval za prag: 0 < tau <= 1, minimum zajedničkih >= 1. Za UI s dvije decimale pretvori prag u cijeli broj 1–100 i poredi npr. `100 * intersection >= tau_percent * union`, tako da naivni i optimizovani algoritmi imaju identične granice. Ne zaokružuj similarity za odluku o grani. Definiši J(empty,empty)=0 i validiraj nevalidne parametre. Ne gubi izolovane čvorove.
- Kandidati generisani inverznim indeksom ili prefiksom, detaljne verifikacije, posting updates i ukupno moguće poređenje n(n-1)/2 različite su metrike. Uz svaki filter provjeri da je siguran; ako positional filter nije dokazan/testiran, ostavi ga isključenim dok se ne ispravi.
- K-core mijenja kriterij grupisanja; V1/V2/V3 ne mijenjaju definiciju grafa. BFS i DSU daju iste povezane komponente, ali različite strukture i redoslijede izvršavanja. Izvještaj o ubrzanju ne poredi različite probleme.
- Odvojeni ground truth služi samo evaluaciji. Kod odabranog prozora jasno definiši da li se evaluiraju samo aktivne IP adrese (presjek ground truth članstva s aktivnim univerzumom). Podudaranje grupa dokumentuj, uključujući ograničenja greedy jednoznačnog uparivanja.
- Za početak zadrži razumna ograničenja prethodne aplikacije: do 50.000 prihvaćenih događaja i 3.000 aktivnih IP adresa po analizi, benchmark do 1.500 aktivnih IP i ograničenje trajanja/ponavljanja, trace do 40 IP i do 1.500 koraka. Prilagodi nakon stvarnog mjerenja memorije i vremena; upozori korisnika prije skupih operacija. Nemoj obećavati 1M događaja bez testiranja na realnom hardveru.

### F. Stabilna vizualizacija i iskustvo na odbrani

Odobrena JS aplikacija je vizuelna referenca, ne generička inspiracija za potpuno drugačiji dashboard. Prvo pogledaj postojeće stranice, raspored, boje, kontrole i grafove. Zadrži logičan redoslijed navigacije: Pregled -> Podaci -> Generator -> Bipartitni graf -> Algoritmi -> Graf sličnosti -> Grupe -> Eksperimenti -> Arhitektura -> Demonstracija.

- Cytoscape.js koristi samo za crtanje/interakciju i layout, ne za izračunavanje grupa, core numbers ili similarity. Backend vraća stvarne čvorove/grane/trace. Ako je zavisnost trenutno nedostupna, pripremi jasnu integraciju; ne predstavljaj nedovršen graf kao završen. Prioritet je funkcionalan i pregledan graf.
- Stabilan layout: sačuvaj pozicije između faza prije/poslije, ne resetuj zoom pri svakom kliku, nemoj preslagati čvorove kada se samo ističe grana.
- Pan, zoom, fit, odabir čvora/grane, prikaz susjedstva, filtriranje komponenti i reset. Legenda uz graf. Kod velikog grafa jasno prikaži koliko čvorova/grana je nacrtano i koliko je ukupno analizirano.
- Pored grafa inspector koji pokazuje relevantne brojeve i račune. Jasno objasni da user predstavlja ciljano korisničko ime, ne korisnika GraphLaba. Ograniči veličinu teksta, prikaži kompletan detalj na zahtjev.
- Stanja: učitavanje, čekanje na API, neuspješna obrada, validacijska greška, prazan graf, graf bez grupa, ograničen trace, prevelik ulaz. Nema lažnih „loading” ili nepotrebnih upozorenja. Svaka kontrola radi i osvježava stvarni rezultat.
- Ne pretrpavati ekran na 1366 × 768 i 1920 × 1080. Čitljiv kontrast, fokus na tastaturi, tipografija za projektor, jasno razdvojene boje i oblici. Minimalne dekoracije, bez „AI slop” estetike, nepotrebnih badgeva, marketinških hero sekcija i nasumičnih animacija.
- **Dva demonstracijska preseta:** mali chain scenario za ručno praćenje algoritma i random 36-IP scenario za prikaz tri koordinisane grupe. Korisnik može ponovo generisati ulaz i promijeniti prag. Ne nacrtaj unaprijed identičan rezultat ako novo računanje pokaže drugačije.
- Sigurnosna arhitektura je jasna edukativna ilustracija: lokalni parser, detektor i UI jesu implementirani; autentifikacijski servis, log collector i SIEM u dijagramu su hipotetički. Ne dodavati automatizovano blokiranje, live skeniranje ili slanje login zahtjeva.

### G. Minimalna verifikacija migracije i akademski benchmark

1. **Regresija JS reference:** pokreni postojeći `npm test` bez mijenjanja JS verzije; prenesi sva postojeća 9 testna scenarija. Kreiraj male fixtures iz JS podataka, uporedi Python normalizaciju, edge set (uključujući presjek/uniju), partition komponenti, core numbers, k-core članstvo i konačne grupe.
2. **Pytest:** unit testovi za IPv4/IPv6 i CSV, duplikate, multiplicitet, UTC i granice prozora, nevalidne vrijednosti, prazne skupove/grafove i izolovane čvorove, različite pragove (0.1, 0.25, 0.5, 0.67, 0.9, 1.0), min_common 1/2/3, popularne korisnike i više random seedova. Testiraj i positional uključen/isključen. Provjeri NetworkX-om k-core/core_number i connected components u testovima ako je paket dostupan. Nije produkcijski algoritam.
3. **FastAPI integracija:** `TestClient` ili odgovarajuća lokalna HTTP provjera za health, parse, generate, analyze, benchmark i nevalidne parametre. Validiraj da stvarni JSON odgovara tipovima; nema NaN/Infinity u JSON-u.
4. **Frontend:** `npm.cmd --prefix frontend run build` uspijeva; testiraj stvarne grafove i kontrole u browseru kada lokalni sandbox dozvoli pristup. Po potrebi uputi korisnika na local smoke test ako browser/session nije dostupan; ne tvrdi da je vizualno verificirano ako nije.
5. **Benchmark:** koristi `time.perf_counter_ns()`; zagrijavanje, najmanje 3–5 ponavljanja po konfiguraciji, medijan i prikaz varijabilnosti. Mjeri samo algoritamsko jezgro, bez trace-a, parsiranja, generatora, transporta i crtanja; odvojeno prijavi vrijeme pripreme podataka i grupisanja. Za memoriju koristi odvojeno mjerenje `tracemalloc` (vršna memorija Python alokacija, ne kompletan RSS procesa); ne miješaj dodatni trošak instrumentacije u runtime. Prikaži apsolutne veličine, jedinice i hardverski/kontekst izvršavanja.
6. **Ekvivalentnost:** rezultati V1, V2 i V3 se porede kao kanonizirani skupovi, ne prema redoslijedu. Ako odstupaju, benchmark nije validan i pokaži grešku; nemoj izračunati ubrzanje neekvivalentnih metoda. BFS/DSU porediti za isti graf. Odvojeno procijeni promjenu kvaliteta poslije k-core.
7. **Izvoz i metodologija:** snimi stvarne rezultate u `results/` CSV/JSON, uključujući algoritam, dataset/seed, broj događaja, broj aktivnih IP, broj računa, gustinu, pragove, broj ponavljanja, vrijeme, memoriju, operativne brojače i provjeru ekvivalentnosti. Razdvoji random preseke za tuning i evaluaciju. Imaj scenarije kojima se mjeri kada indeks daje malo kandidata, a kada popularan račun dovodi do kvadratnog broja parova. Ne izmišljaj brzine, performanse, reference ili precision/recall bez oznaka.
8. **Dokumentacija:** `docs/MIGRATION.md` — stara funkcionalnost -> nova funkcionalnost -> test/poznato ograničenje; `docs/ALGORITHMS.md` — matematičke definicije, pseudokod, dokaz/sigurnost filtera, složenosti; `docs/EXPERIMENTS.md` — metodologija, mjereni rezultati i reprodukcija; `docs/DEFENSE.md` — tok demonstracije i pitanja koja oba studenta trebaju razumjeti; `README.md` — instalacija, pokretanje, testiranje, portovi, ograničenja. Originalnih sedam radova su navedena niže: ne izmišljaj DOI, tekste, brojčane tvrdnje, stranice ili autore; provjeri bibliografske podatke iz dostupnih radova kada se radi akademska dokumentacija. Jasno navedi kako je AI korišten, bez izmišljanja modela ili aktivnosti.

### H. Radni plan i isporuka

Najprije prikaži kratki plan migracije (bez traženja odobrenja za uobičajene izmjene u ciljnom folderu), zatim implementiraj u etapama i testiraj svaku etapu:
- Etapa 0: inventar koda, env, API, mapping JS -> Python, izvještaj o paketu koji nije dostupan.
- Etapa 1: podaci + generator + prozori + reprezentacija grafova; Python regresija na originalnom logu.
- Etapa 2: egzaktni similarity joins + BFS + DSU + oba k-core; testovi, zatim API.
- Etapa 3: React stranice za podatke, grafove, algoritamsku vizualizaciju, detektovane grupe; poveži kontrole s API-jem.
- Etapa 4: benchmark, grafikoni, izvozi, literaturna i algoritamska dokumentacija.
- Etapa 5: sigurnosna arhitektura i end-to-end demo; opcionalni moduli ako prethodne etape rade.
- Etapa 6: stabilni single-origin build, smoke test, pregled i finalna dokumentacija.

Na kraju prijavi:
- koja je verzija i gdje se nalazi;
- status funkcionalnih modula (implementirano/testirano/ograničeno);
- stvarne rezultate automatskih testova i benchmarka (ili razlog zašto nisu izvršeni);
- korake pokretanja i URL;
- odstupanja od originalne JS verzije, dizajnerske/tehničke odluke, poznate greške i rizike;
- šta studenti trebaju razumjeti prije druge, treće laboratorijske vježbe i finalne odbrane.

**Nemoj završiti sa samo planom; ovaj prompt je za izvršenje implementacije.** Ostatak dokumenta je detaljna, ranije odobrena funkcionalna specifikacija. U slučaju preklapanja, migracijske i verifikacijske upute iz odjeljaka A–H imaju prednost nad starim generičkim opisom.

---

# DETAJLJNA FUNKCIONALNA SPECIFIKACIJA (OBAVEZNA ZA MIGRACIJU)

## 1. Uloga i kontekst projekta

Ponašaj se kao senior softverski inženjer, stručnjak za napredne algoritme, teoriju grafova, kibernetičku sigurnost, vizualizaciju podataka i UX/UI dizajn.

Tvoj zadatak je implementirati kompletnu, lokalnu, interaktivnu web aplikaciju za akademski projekt na Elektrotehničkom fakultetu Univerziteta u Sarajevu, na predmetu Napredni algoritmi i strukture podataka (NASP).

Naziv projekta:

**Otkrivanje koordinisanih pokušaja prijavljivanja pomoću grafova**

Engleski naziv:

**Detection of Coordinated Login Attempts Using Graph-Based Algorithms**

Sistem analizira autentifikacijske logove, konstruiše graf sličnosti IP adresa i identificira potencijalno koordinisane grupe koristeći klasične algoritme i strukture podataka.

Najvažniji akademski fokus je:

- Teorija grafova.
- Napredni algoritmi.
- Strukture podataka.
- Konstrukcija grafova.
- Optimizacija algoritama.
- Analiza vremenske i prostorne složenosti.
- Eksperimentalno poređenje performansi.
- Vizualizacija izvršavanja algoritama.

Kibernetička sigurnost predstavlja praktičnu primjenu algoritama.

Ne koristiti mašinsko učenje, neuronske mreže ili AI modele za detekciju.

Projekt mora biti dovoljno kvalitetan za univerzitetsku prezentaciju, ali također mora biti razumljiv studentima koji će ga samostalno braniti pred profesorima.

---

## 2. Osnovna filozofija aplikacije

Ne želim običnu aplikaciju koja samo prikaže konačan rezultat.

Želim aplikaciju koja objašnjava kako se do tog rezultata dolazi.

Posmatraj aplikaciju kao kombinaciju:

- Interaktivnog vizualizatora grafovskih algoritama.
- Laboratorije za analizu sigurnosnih logova.
- Sistema za eksperimentalno poređenje algoritama.
- Demonstracijskog prototipa sigurnosnog sistema.
- Edukativnog alata za prezentaciju projekta.

Publika treba moći razumjeti sljedeći proces čak i ako prethodno ne poznaje grafovske algoritme:

```
Sirovi autentifikacijski logovi
             │
             ▼
     Čišćenje podataka
             │
             ▼
     Vremenski prozori
             │
             ▼
      Bipartitni graf
             │
             ▼
    Izračunavanje sličnosti
             │
             ▼
      Graf IP adresa
             │
             ▼
      Grafovski algoritmi
             │
             ▼
       Sumnjive grupe
```

Svaki korak mora biti vidljiv i interaktivan.

Aplikacija radi lokalno, bez registracije, autorizacije, cloud servisa, vanjske baze podataka i nepotrebnih komercijalnih funkcionalnosti.

---

## 3. Naučna literatura

Implementaciju i dokumentaciju zasnuj na idejama iz sljedećih radova:

| Naučni rad                                                                                                                                                              | Primjena                                             |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| [Detecting Stealthy, Distributed SSH Brute-Forcing (2013)](https://web.lums.edu.pk/~mobin/publications/2013/SSH_CCS13.pdf)                                              | Definicija sigurnosnog problema                      |
| [CopyCatch (2013)](https://ai.meta.com/research/publications/copycatch-stopping-group-attacks-by-spotting-lockstep-behavior-in-social-networks/?utm_source=chatgpt.com) | Vremenski bipartitni grafovi                         |
| [FRAUDAR (2016)](https://bhooi.github.io/papers/fraudar_kdd16.pdf)                                                                                                      | Pohlepno pronalaženje sumnjivih podgrafova           |
| [An Empirical Evaluation of Set Similarity Join Techniques (2016)](https://www.vldb.org/pvldb/vol9/p636-mann.pdf)                                                       | Poređenje algoritama za konstrukciju grafa sličnosti |
| [Efficient Similarity Joins for Near Duplicate Detection (2008)](https://cgi.cse.unsw.edu.au/~lxue/WWW08.pdf)                                                           | Prefix i Positional Filtering                        |
| [Identifying Similar-Bicliques in Bipartite Graphs (2024)](https://link.springer.com/article/10.1007/s00778-023-00834-9?utm_source=chatgpt.com)                         | Kohezivni bipartitni podgrafovi                      |
| [An O(m) Algorithm for Cores Decomposition of Networks (2003)](https://arxiv.org/abs/cs/0310049?utm_source=chatgpt.com)                                                 | K-Core Decomposition                                 |

Ne pokušavaj nekritički reproducirati sve originalne algoritme iz sedam radova.

Implementiraj odabrane algoritamske koncepte, a u dokumentaciji jasno razdvoji originalne metode autora od naših prilagođenih rješenja.

---

## 4. Tehnologije

Koristi sljedeći tehnološki stack:

### Backend

- Python 3.12 (koristi već provjereno nativno Windows okruženje i postojeći `.venv`; nemoj prelaziti na MSYS2).
- FastAPI.
- Pydantic.
- Pytest.
- Standardne Python strukture podataka.
- Pandas samo ako je koristan za pomoćnu analizu; jezgro parsera i algoritama ostaje u standardnom Pythonu.
- NetworkX isključivo za nezavisnu verifikaciju i pomoćne vizualizacije.

### Frontend

- React.
- TypeScript gdje je moguće uz provjerene zavisnosti; postojeći React + Vite scaffold zadrži funkcionalnim. Ako se uvodi TypeScript, uradi stvarni prelaz cijelog novog frontenda i provjeri build.
- Vite.
- Cytoscape.js za interaktivnu vizualizaciju grafova.
- Recharts ili ECharts za statističke grafikone (odaberi jednu biblioteku, ne obje).
- CSS ili Tailwind CSS.

### Komunikacija

- Lokalni REST API.
- Streaming ili WebSocket komunikacija samo ako je opravdana za prikaz napretka dugotrajnih operacija.

Jezgro svih algoritama implementirati samostalno.

Ne koristiti gotove bibliotečke implementacije kao zamjenu za naše algoritme.

---

# 5. Dizajn aplikacije — izbjeći AI slop

Dizajniraj aplikaciju kao da ju je razvila mala grupa ozbiljnih softverskih inženjera za istraživačku demonstraciju.

Inspiracija treba biti kombinacija:

- Network analysis alata.
- Naučnih vizualizatora.
- Security operations konzola.
- Interaktivnih algoritamskih simulatora.

Ne kopirati izgled bilo kojeg postojećeg proizvoda.

### Vizualni identitet

Koristi:

- Tamnu ili neutralnu pozadinu.
- Jasnu tipografiju.
- Precizne linije grafova.
- Umjerenu upotrebu boja.
- Monospaced font za logove, kod, IP adrese i numeričke vrijednosti.
- Odgovarajuće razmake.
- Diskretne tehničke animacije.
- Dosljednu legendu boja.

Primjer palete:

| Element                     | Boja                    |
| --------------------------- | ----------------------- |
| Pozadina                    | Tamnoplava ili grafitna |
| Standardni čvorovi          | Siva                    |
| IP adrese                   | Plava                   |
| Korisnički računi           | Tirkizna                |
| Aktivni čvor                | Žuta                    |
| Sumnjiva grupa              | Narandžasta             |
| Uklonjeni čvorovi           | Prigušena siva          |
| Potvrđena algoritamska veza | Zelena                  |

### Strogo izbjegavati

- Velike generičke hero sekcije.
- Marketinške slogane.
- Nepotrebne gradijente.
- Glassmorphism preko cijelog ekrana.
- Neon cyberpunk estetiku.
- Pretjerano zaobljene kartice.
- Animacije bez informativne vrijednosti.
- Generičke slike hakera, štitova i lokota.
- Nepotrebne kartice s izmišljenim statistikama.
- Izmišljene real-time sigurnosne incidente.
- Prevelike naslove koji zauzimaju prostor potreban za grafove.
- Vizualizacije popunjene dekorativnim elementima.
- Tekst koji samo ponavlja ono što se već vidi.

**Glavni vizualni element aplikacije mora biti graf.**

Tipičan ekran za algoritamsku analizu:

```
┌──────────────────────────────────────────────────────────┐
│ Navigacija       Dataset: OpenSSH       Konfiguracija   │
├───────────────┬───────────────────────────┬──────────────┤
│               │                           │              │
│ Parametri     │       INTERAKTIVNI        │ Detalji      │
│ algoritma     │           GRAF            │ čvora        │
│               │                           │              │
│ Kontrole      │                           │ Statistika   │
│ izvršavanja   │                           │ koraka       │
├───────────────┴───────────────────────────┴──────────────┤
│                  Timeline izvršavanja                    │
└──────────────────────────────────────────────────────────┘
```

Ne mora svaka stranica koristiti identičan raspored. Prilagodi ga sadržaju.

Optimiziraj prikaz za računar i projektor, prvenstveno rezolucije 1366×768 i 1920×1080.

Korisnički interfejs treba biti na bosanskom jeziku. Originalne nazive algoritama ostavi na engleskom.

---

# 6. Organizacija aplikacije

Aplikacija treba imati sljedeće stranice:

| Stranica                  | Namjena                                        |
| ------------------------- | ---------------------------------------------- |
| Pregled sistema           | Slikovito objašnjenje cijelog projekta         |
| Priprema podataka         | Učitavanje i čišćenje logova                   |
| Generator podataka        | Kreiranje kontrolisanih sintetičkih scenarija  |
| Bipartitni graf           | Vizualizacija IP–korisnik odnosa               |
| Algoritamska laboratorija | Interaktivno izvršavanje algoritama            |
| Graf sličnosti            | Prikaz odnosa između IP adresa                 |
| Detekcija grupa           | Konačne grupe i njihova analiza                |
| Eksperimenti              | Poređenje algoritamskih performansi            |
| Sigurnosna arhitektura    | Mjesto našeg sistema u stvarnoj infrastrukturi |
| Način rada sistema        | End-to-end demonstracija                       |

Navigacija treba biti logična i pratiti redoslijed obrade podataka.

---

# 7. Stranica: Pregled sistema

Početna stranica ne treba izgledati kao generički dashboard.

Njen zadatak je da publici odmah objasni stvarni problem.

Prikaži dvije situacije jednu pored druge.

### Tradicionalna detekcija

Pojedinačna analiza IP adresa.

```
IP A → 4 događaja
IP B → 3 događaja
IP C → 5 događaja
IP D → 2 događaja
```

### Grafovska detekcija

Prikaži da više izvora može imati zajedničke obrasce.

```
IP A ────────── IP B
   \              /
    \            /
        IP C
```

Dodaj interaktivno poređenje:

- Brojanje pojedinačnih događaja.
- Analiza međusobnih odnosa.
- Detekcija potencijalno koordinisanih grupa.

Neka korisnik može pokrenuti kratku demonstraciju na malom sintetičkom primjeru.

Nemoj opisati grafovsku sličnost kao dokaz napada.

---

# 8. Stranica: Priprema podataka

## 8.1. Stvarni dataset

Koristi dostavljeni fajl:

```
OpenSSH_2k.log
```

Dataset sadrži 2.000 redova sistemskih logova.

Prvo pregledaj njegov stvarni sadržaj i utvrdi formate poruka. Ne pretpostavljaj da su svi redovi autentifikacijski događaji.

Izvorni fajl mora ostati nepromijenjen.

## 8.2. Učitavanje podataka

Omogući:

- Učitavanje postojećeg OpenSSH dataseta.
- Učitavanje drugog `.log` fajla.
- Učitavanje pripremljenog `.csv` fajla.
- Pregled sirovih podataka.
- Pretragu i filtriranje po vrsti poruke.
- Odabir relevantnog vremenskog perioda.

Prikaži sirove logove u editoru ili tabeli s brojevima redova.

## 8.3. Čišćenje podataka

Parser treba razlikovati:

```
Failed password
Failed password for invalid user
Accepted password
Accepted publickey
Invalid user
PAM authentication failure
Connection closed
Received disconnect
Message repeated
Ostale servisne poruke
```

Za osnovni dataset neuspješnih prijava prioritetno koristiti eksplicitne `Failed password` zapise.

Ne računati sve povezane PAM i `Invalid user` poruke kao dodatne neuspješne prijave jer mogu opisivati isti događaj.

Posebno obraditi poruke oblika:

```
message repeated N times: [ Failed password ... ]
```

Ukoliko je moguće pouzdano interpretirati ponovljene događaje, sačuvati njihovu multiplicitetnu vrijednost. Nemoj izmišljati pojedinačne vremenske oznake koje nisu zabilježene u logovima.

Prikaži i dokumentuj pravilo kojim obrađuješ ovakve poruke.

OpenSSH logovi također mogu imati datum bez godine i vremenske zone. Omogućiti eksplicitnu konfiguraciju tih vrijednosti, odnosno jasno označiti da su pretpostavljene.

## 8.4. Normalizirani podaci

Očekivani format:

```
timestamp,ip_address,username,login_status,event_count
```

Opcionalno:

```
source_line,process_id,event_type,parse_note
```

Zadrži vezu s originalnim redom radi lakše provjere parsera.

Validirati IP adrese, korisnička imena i vremenske oznake. Ne pokušavati kontaktirati izvorne IP adrese, raditi DNS upite ili izvršavati skeniranje mreže.

## 8.5. Vizualizacija čišćenja

Napravi interaktivan proces:

```
          Sirovi logovi
                │
                ▼
     Klasifikacija poruka
          /            \
         ▼              ▼
Autentifikacija      Ostali logovi
         │
         ▼
     Normalizacija
         │
         ▼
     Čisti dataset
```

Prikaži:

- Ukupan broj sirovih redova.
- Broj prihvaćenih autentifikacijskih zapisa.
- Broj nerelevantnih redova.
- Broj neprepoznatih redova.
- Broj uspješnih prijava.
- Broj neuspješnih prijava.
- Broj jedinstvenih IP adresa.
- Broj jedinstvenih ciljanih korisničkih imena.

Sve vrijednosti moraju biti izračunate iz stvarnog dataseta.

Dugme **Očisti podatke** treba pokretati stvarnu obradu.

Prikaži sirovi i obrađeni red jedan pored drugog kada korisnik klikne na zapis.

Omogući izvoz u:

```
cleaned_auth_events.csv
```

Dodaj opciju pseudonimizacije prikaza IP adresa i korisničkih imena za javnu prezentaciju.

---

# 9. Stranica: Generator sintetičkih podataka

Potrebno je imati sintetičke podatke jer stvarni logovi ne sadrže pouzdane oznake koordinisanih grupa.

Omogući konfiguraciju:

- Broja IP adresa.
- Broja korisničkih računa.
- Broja događaja.
- Broja koordinisanih grupa.
- Veličine grupa.
- Preklapanja ciljanih računa.
- Količine pozadinske aktivnosti.
- Distribucije popularnosti računa.
- Trajanja vremenskog perioda.
- Random seeda.

Implementiraj unaprijed pripremljene scenarije:

| Scenario                           | Namjena                                        |
| ---------------------------------- | ---------------------------------------------- |
| Jednostavna koordinisana grupa     | Objašnjenje osnovnog algoritma                 |
| Više nezavisnih grupa              | Testiranje povezanih komponenti                |
| Tranzitivno povezivanje            | Prikaz problema BFS grupisanja                 |
| Izolovani i slabo povezani čvorovi | Demonstracija k-core algoritma                 |
| Popularni korisnički račun         | Analiza nedostatka inverznog indeksa           |
| Veliki rijetki graf                | Testiranje skalabilnosti                       |
| Gusti graf                         | Testiranje memorijskih i računskih ograničenja |

Svaki scenario mora imati determinističke ground truth oznake.

Ground truth ne smije biti dostupan algoritmu za detekciju. Koristi se samo u evaluaciji i posebnom načinu vizualizacije stvarnog članstva.

Sve simulacije predstavljaju isključivo generisanje lokalnih zapisa, bez pokušaja autentifikacije na stvarne sisteme.

---

# 10. Vremenski prozori

Implementiraj:

\\[ W_t=[t,t+\Delta) \\]

Korisnik treba moći mijenjati veličinu vremenskog prozora.

Prikaži vremensku liniju s brojem događaja u svakom intervalu.

Omogući:

- Odabir prozora klikom na timeline.
- Prikaz broja relevantnih događaja.
- Prikaz aktivnih IP adresa.
- Prikaz korisničkih računa.
- Automatsku ponovnu konstrukciju grafa nakon promjene prozora.

Osnovna implementacija koristi nepoklapajuće vremenske prozore.

Klizni prozori mogu biti opcionalna napredna funkcionalnost.

---

# 11. Stranica: Bipartitni graf

Formalni model:

\\[ G_B=(P\cup U,E_B) \\]

gdje su P IP adrese, a U korisnički računi.

Vizualno razdvoji dvije strane grafa.

```
 IP adrese                  Korisnički računi

     A ─────────────────────── u1
       ─────────────────────── u2

     B ─────────────────────── u1
       ─────────────────────── u2

     C ─────────────────────── u1
       ─────────────────────── u3
```

### Interakcije

Klikom na IP adresu:

- Istakni sve njene susjede.
- Prikaži skup ciljanih korisnika.
- Prikaži broj autentifikacijskih događaja.
- Prikaži broj jedinstvenih računa.
- Prikaži veze prema sirovim logovima.

Klikom na korisnički račun:

- Istakni sve povezane IP adrese.
- Prikaži broj jedinstvenih izvora.
- Prikaži njegov stepen.

Omogući zumiranje, pomjeranje i fokusiranje na odabrani dio grafa.

Graf treba biti interaktivan rezultat stvarnih podataka, a ne unaprijed nacrtana ilustracija.

---

# 12. Stranica: Algoritamska laboratorija

Ovo je najvažniji dio projekta.

Za svaki algoritam implementiraj:

- Stvarni funkcionalni algoritam.
- Pseudokod.
- Interaktivnu vizualizaciju.
- Trenutne vrijednosti relevantnih varijabli.
- Prikaz korištenih struktura podataka.
- Broj izvršenih operacija.
- Teorijsku složenost.
- Izmjereno vrijeme izvršavanja.
- Završni rezultat.

### Kontrole izvršavanja

```
[ Pokreni ] [ Pauziraj ] [ Sljedeći korak ] [ Resetuj ]

Brzina animacije: ─────●─────
```

Vizualizacija međukoraka mora nastajati iz stvarne implementacije algoritma, preko događaja izvršavanja ili snimljenih stanja.

Ne praviti lažne animacije koje samo oponašaju rad algoritma.

Za velike grafove ograničiti broj snimljenih međukoraka i koristiti sažete prikaze.

---

## 12.1. V0 — Threshold-Based Detection

Prikaži jednostavno brojanje neuspješnih događaja po IP adresi.

Vizualizuj histogramski prikaz aktivnosti po IP adresama.

Horizontalnom linijom prikaži prag.

Objasni zašto ova metoda ne daje informacije o međusobnim odnosima između izvora.

---

## 12.2. V1 — Naive Jaccard Similarity Join

Implementiraj poređenje svih neuređenih IP parova.

\\[ J(A,B)=\frac{|A\cap B|}{|A\cup B|} \\]

### Vizualizacija

Prikaži dva skupa koja se trenutno porede.

```
IP A              IP B

 u1                 u1
 u2                 u2
 u3                 u4
```

Istakni zajedničke elemente.

Prikaži računanje:

```
Presjek:       2
Unija:         4
Jaccard:       0.50
Prag:          0.50

Rezultat: grana se dodaje
```

Pored skupa prikaži graf koji se postepeno gradi.

Prikaži i matricu Jaccardovih sličnosti za male skupove podataka.

Istakni trenutno analizirani par unutar matrice.

Statistika:

- Broj IP adresa.
- Broj mogućih parova.
- Broj analiziranih parova.
- Broj prihvaćenih grana.

---

## 12.3. V2 — Inverted Index

Implementiraj:

```
user_to_ips = {
    "u1": ["A", "B", "C"],
    "u2": ["A", "B"],
    "u3": ["D"]
}
```

### Vizualizacija

Prikaži istovremeno:

1. Postojeće skupove IP adresa.
2. Inverzni indeks.
3. Kandidatske parove i njihove brojače presjeka.
4. Graf koji nastaje.

Kada algoritam obrađuje korisnika u1, istakni relevantne IP adrese i postepeno ažuriraj brojače parova:

```
(A, B) → 1
(A, C) → 1
(B, C) → 1
```

Kada se isti par pojavi kod drugog korisnika, povećaj brojač.

Prikazati zašto IP parovi bez zajedničkih računa ne moraju biti detaljno provjereni.

Obavezno pokrenuti verifikaciju da V2 daje identičan skup grana kao V1.

---

## 12.4. V3 — Prefix Filtering

Implementiraj:

- Globalno sortiranje korisnika prema učestalosti.
- Prefix Filtering.
- Length Filtering.
- Egzaktnu provjeru kandidata.
- Positional Filtering kao zasebnu, uključivu optimizaciju.

Formula prefiksa:

\\[ p(S)=|S|-\lceil\tau|S|\rceil+1 \\]

### Vizualizacija

Prikaži originalne skupove, zatim globalni poredak i sortirane skupove.

```
IP A:

[ u8 ][ u3 ][ u1 ][ u2 ][ u5 ]
  └── prefiks ─┘
```

Prefiks treba biti vizualno razlikovan od ostatka skupa.

Animiraj:

- Indeksiranje prefiksa.
- Generisanje kandidata.
- Odbacivanje kandidata zbog različitih veličina.
- Odbacivanje kandidata zbog nedovoljnog maksimalnog presjeka.
- Egzaktnu verifikaciju.
- Dodavanje grane.

Prikaži broj kandidata prije i poslije svakog filtera.

Za svaki odbijeni par kod malog primjera prikaži konkretan matematički razlog odbijanja.

V3 mora dati identične grane kao V1 i V2.

Ne tvrditi unaprijed da je V3 uvijek najbrži.

---

## 12.5. BFS — Connected Components

Implementiraj BFS pomoću reda.

Prikaži:

- Trenutni čvor.
- Čvorove u redu.
- Posjećene čvorove.
- Neposjećene čvorove.
- Pronađenu komponentu.

Primjer:

```
Queue:   [B, C]
Visited: {A, B, C}
Current: A
```

Kako algoritam napreduje, bojom označavati čvorove koji pripadaju istoj komponenti.

Na kraju svaka povezana komponenta treba biti vizualno razlikovana.

---

## 12.6. Union-Find

Implementiraj:

- `find()`.
- `union()`.
- Path compression.
- Union by rank ili union by size.

Prikaži dvije povezane vizualizacije:

- Originalni graf.
- Internu strukturu Union-Find stabala.

Kada se izvršava `union(A, B)`, treba biti jasno vidljivo zašto se dvije komponente spajaju.

Na kraju porediti rezultat s BFS-om.

Objasniti razliku između njihove primjene, a ne predstavljati Union-Find automatski kao efikasniji algoritam.

---

## 12.7. V4 — K-Core Decomposition

Implementirati dvije varijante:

1. Fiksni k-core algoritam pomoću reda.
2. Punu k-core dekompoziciju pomoću bucket struktura, prema ideji Batagelja i Zaveršnika.

### Interaktivna vizualizacija

Na svakom čvoru prikaži njegov trenutni stepen.

```
A(3) ───── B(2)
  \         /
     C(2)

A(3) ───── D(2) ───── E(1)
```

Kontrola:

```
k = 2    [-] [+]
```

Animiraj:

1. Pronalaženje čvorova s nedovoljnim stepenom.
2. Njihovo uklanjanje.
3. Smanjivanje stepena susjeda.
4. Ponovno provjeravanje susjeda.
5. Formiranje konačnog jezgra.

Za punu dekompoziciju prikaži i:

- Degree buckets.
- Trenutni redoslijed čvorova.
- Core number svakog čvora.
- Promjenu njihovih pozicija.

Omogući prikaz grafa prije i poslije, uz očuvanje pozicija čvorova radi lakšeg poređenja.

Prikaži i scenario u kojem k-core ne razdvaja dvije kohezivne grupe povezane mostom.

Ne prikrivati ograničenja algoritma.

---

## 12.8. V5 — FRAUDAR-inspired Greedy Peeling

Nakon završetka osnovnih algoritama, implementiraj pojednostavljeni pohlepni algoritam za pronalaženje gustih bipartitnih podgrafova.

Funkcija cilja:

\\[ g(S)=\frac{\sum\_{(i,j)\in E(S)}w(i,j)}{|S|} \\]

Početno koristiti jednake težine grana.

Opcionalno omogućiti težine koje smanjuju doprinos popularnih ciljnih čvorova.

Vizualizovati:

- Aktivni podgraf.
- Doprinos svakog čvora.
- Prioritet uklanjanja.
- Trenutnu vrijednost funkcije cilja.
- Najbolju dosad pronađenu vrijednost.
- Konačni odabrani podgraf.

Grafikon treba prikazivati vrijednost funkcije cilja kroz iteracije.

Jasno označiti da je ovo algoritam inspirisan FRAUDAR-om, a ne potpuna reprodukcija originalnog rada.

---

## 12.9. Similar-Biclique demonstracija

Za male grafove napravi edukativnu vizualizaciju razlike između:

- Povezane komponente.
- Clique strukture.
- Biclique strukture.
- Similar-biclique strukture.
- K-core podgrafa.

Možeš implementirati malu iscrpnu referentnu pretragu za ilustrativne primjere.

Nemoj implementirati kompletni MSBE kao obaveznu funkcionalnost niti ga pokretati nad velikim datasetima.

---

# 13. Stranica: Konačni graf sličnosti

Nakon konstrukcije bipartitnog grafa i računanja sličnosti, prikaži konačni graf IP adresa.

Omogući izbor metode:

```
Metoda konstrukcije:

○ Naive Join
○ Inverted Index
○ Prefix Filtering
```

I kriterija grupisanja:

```
Metoda grupisanja:

○ Connected Components
○ Union-Find
○ K-Core + Connected Components
```

Odvojiti metode konstrukcije grafa od metoda grupisanja. Nemoj predstavljati sve kombinacije kao sljedeće verzije istog matematičkog problema.

### Parametri

- Jaccard threshold.
- Minimalni broj zajedničkih računa.
- K-core vrijednost.
- Minimalna veličina grupe.
- Vremenski prozor.

Promjena parametara treba pokrenuti stvarno ponovno računanje.

### Prikaz grafa

- Veličina čvora može predstavljati stepen ili broj relevantnih aktivnosti, uz legendu.
- Debljina grane predstavlja vrijednost sličnosti.
- Boja čvora označava pronađenu grupu.
- Izolovani čvorovi imaju neutralnu boju.
- Uklonjeni čvorovi mogu ostati vidljivi kao prigušeni elementi.

Klikom na granu prikaži:

```
IP adresa A
IP adresa B

Zajednički računi
Veličina presjeka
Veličina unije
Jaccardova sličnost
Kriterij prihvatanja grane
```

Klikom na čvor prikaži sve njegove relevantne informacije.

Ako je graf prevelik za pregledan prikaz, omogući filtriranu vizualizaciju pojedinih komponenti i lokalnih susjedstava. Jasno naznačiti da je prikaz filtriran, dok je analiza izvršena nad kompletnim grafom.

---

# 14. Stranica: Detekcija koordinisanih grupa

Ovdje treba prikazati krajnji rezultat analize.

Centralni dio ekrana predstavlja interaktivan graf, a pored njega se nalazi lista pronađenih grupa.

Za svaku grupu prikazati:

- Veličinu grupe.
- Članove.
- Broj unutrašnjih grana.
- Gustinu.
- Core numbers.
- Zajedničke korisničke račune.
- Relevantni vremenski prozor.
- Razlog zbog kojeg zadovoljava kriterij detekcije.

Klikom na grupu fokusirati graf na njen podgraf.

Prikaži mogućnost poređenja:

```
Prije K-Core                     Nakon K-Core

A──B──C──D──E                    A──B──C
```

Koristiti stvarne strukture grafa, ne generičku ilustraciju.

Terminologija mora biti precizna.

Ne prikazivati:

```
Potvrđeni napadači pronađeni!
```

Prikazivati:

```
Grupa koja zadovoljava kriterije potencijalno koordinisane aktivnosti.
```

Ako dataset nema odgovarajuću grupu, aplikacija treba prikazati ispravan prazan rezultat, bez generisanja izmišljenog nalaza.

---

# 15. Stranica: Eksperimentalno poređenje algoritama

Implementiraj pravi benchmark sistem.

Omogući odabir:

- Dataseta.
- Algoritama.
- Parametara.
- Veličine ulaza.
- Broja ponavljanja.
- Random seeda.
- Maksimalnog vremena izvršavanja.

Prikaži sljedeće metrike:

| Metrika            | Značenje                         |
| ------------------ | -------------------------------- |
| Runtime            | Vrijeme izvršavanja              |
| Peak memory        | Vršna potrošnja memorije         |
| Candidate pairs    | Broj različitih kandidata        |
| Verification count | Broj detaljnih verifikacija      |
| Posting updates    | Broj ažuriranja brojača presjeka |
| Graph construction | Vrijeme konstrukcije grafa       |
| Edge count         | Broj nastalih grana              |
| Speedup            | Ubrzanje u odnosu na V1          |
| Precision          | Preciznost na označenim podacima |
| Recall             | Odziv                            |
| F1-score           | Kombinovana mjera kvaliteta      |

### Grafikoni

1. Runtime prema broju događaja.
2. Runtime prema broju IP adresa.
3. Potrošnja memorije.
4. Broj kandidatskih parova.
5. Ubrzanje.
6. Utjecaj popularnih računa na performanse.
7. Utjecaj Jaccard praga.
8. Utjecaj k-core parametra na kvalitet detekcije.

Pored grafikona prikaži tabelarne rezultate.

Mjeri stvarno vrijeme izvršavanja bez animacija, generisanja međukoraka, crtanja grafova i izvršavanja frontenda.

Benchmark i vizualizaciju izvršavanja implementiraj kao dva režima pokretanja istog algoritamskog jezgra.

Ukoliko stvarni dataset nema ground truth, ne računaj izmišljene Precision, Recall i F1 rezultate.

---

# 16. Stranica: Sigurnosna arhitektura sistema

Ovo treba biti jedan od vizualno najzanimljivijih dijelova aplikacije.

Cilj je pokazati publici gdje bi naš algoritam bio postavljen unutar stvarnog sigurnosnog sistema.

Napravi interaktivan arhitektonski dijagram.

```
        Izvori autentifikacijskih zahtjeva
                         │
                         ▼
              ┌────────────────────┐
              │ Autentifikacijski  │
              │       servis       │
              └──────────┬─────────┘
                         │
                    Auth logovi
                         │
                         ▼
              ┌────────────────────┐
              │   Log Collector    │
              └──────────┬─────────┘
                         │
                         ▼
              ┌────────────────────┐
              │ Parser i vremenski │
              │      prozori       │
              └──────────┬─────────┘
                         │
       ┌─────────────────▼─────────────────┐
       │            NAŠ PROJEKT             │
       │                                   │
       │  Bipartitni graf                  │
       │  Similarity Join                  │
       │  Konstrukcija grafa sličnosti     │
       │  K-Core Decomposition            │
       │  Detekcija grupa                  │
       └─────────────────┬─────────────────┘
                         │
                  Sigurnosni nalaz
                         │
                         ▼
              ┌────────────────────┐
              │ SIEM / sigurnosni  │
              │       analitičar   │
              └────────────────────┘
```

## Interaktivnost dijagrama

Klikom na komponentu prikaži:

- Njenu odgovornost.
- Ulazne podatke.
- Izlazne podatke.
- Vezu s narednim komponentama.
- Da li je komponenta stvarno implementirana u projektu ili predstavlja hipotetičku produkcijsku integraciju.

Tokom demonstracije animirati kretanje zapisa kroz sistem.

Posebno naglasiti mjesto našeg algoritma.

### Objašnjenje sigurnosne uloge

Naš algoritam:

- Ne obrađuje korisničke lozinke.
- Ne upravlja autentifikacijom.
- Ne zamjenjuje firewall.
- Ne zamjenjuje SIEM.
- Ne blokira automatski korisnike.
- Analizira zapise i pronalazi grupe vrijedne dodatne sigurnosne analize.

Sve komponente izvan implementiranog lokalnog sistema označiti kao model moguće produkcijske arhitekture.

---

# 17. Stranica: Kako cijeli sistem radi

Napravi poseban interaktivni režim za prezentaciju kompletnog procesa.

Korisnik klikne:

**Pokreni demonstraciju**

A aplikacija prolazi kroz sljedeće faze:

| Faza | Šta publika vidi                        |
| ---- | --------------------------------------- |
| 1    | Sirove autentifikacijske logove         |
| 2    | Izdvajanje relevantnih događaja         |
| 3    | Normalizirane podatke                   |
| 4    | Podjelu na vremenske prozore            |
| 5    | Formiranje bipartitnog grafa            |
| 6    | Računanje Jaccardove sličnosti          |
| 7    | Postepenu konstrukciju grafa IP adresa  |
| 8    | Pronalaženje povezanih komponenti       |
| 9    | K-core uklanjanje čvorova               |
| 10   | Konačne sumnjive grupe                  |
| 11   | Mjesto nalaza u sigurnosnoj arhitekturi |

Za svaku fazu omogući:

- Korak naprijed.
- Korak nazad.
- Pauzu.
- Promjenu brzine.
- Preskakanje faze.
- Ponovno pokretanje.
- Fullscreen prikaz za projektor.

Pripremi unaprijed konfigurisan sintetički scenario s grafom dovoljno malim da ga publika može pratiti.

Pored toga omogući izvršavanje procesa na stvarnom OpenSSH datasetu.

Demonstraciju treba biti moguće završiti za **3–5 minuta**.

---

# 18. Način instrumentacije algoritama

Implementiraj zajednički format događaja izvršavanja.

Primjer:

```
type AlgorithmStep = {
    step: number;
    algorithm: string;
    operation: string;
    activeNodes: string[];
    activeEdges: string[];
    removedNodes: string[];
    variables: Record<string, unknown>;
    explanation: string;
};
```

Primjeri operacija:

```
COMPARE_SETS
COMPUTE_INTERSECTION
VERIFY_CANDIDATE
ADD_EDGE
REJECT_CANDIDATE
UPDATE_COUNTER
VISIT_NODE
ENQUEUE_NODE
UNION_COMPONENTS
REMOVE_NODE
UPDATE_DEGREE
UPDATE_BEST_SCORE
```

Backend generiše događaje tokom rada algoritma, a frontend ih pretvara u odgovarajuću vizualizaciju.

Pseudokod prikazan na ekranu treba označavati liniju ili fazu koja se trenutno izvršava.

Za velike grafove koristiti sažetke, agregirane događaje ili ograničene uzorke koraka, kako vizualizacija ne bi nepotrebno trošila memoriju.

---

# 19. Struktura projekta

Organizuj kod modularno.

```
project/
│
├── backend/
│   ├── app/
│   │   ├── main.py
│   │   ├── api/
│   │   ├── models/
│   │   ├── data_processing/
│   │   │   ├── parser.py
│   │   │   ├── cleaner.py
│   │   │   ├── windows.py
│   │   │   └── generator.py
│   │   ├── graph/
│   │   │   ├── bipartite.py
│   │   │   └── similarity_graph.py
│   │   ├── algorithms/
│   │   │   ├── baseline.py
│   │   │   ├── jaccard.py
│   │   │   ├── naive_join.py
│   │   │   ├── inverted_index.py
│   │   │   ├── prefix_filtering.py
│   │   │   ├── positional_filtering.py
│   │   │   ├── bfs.py
│   │   │   ├── union_find.py
│   │   │   ├── kcore.py
│   │   │   └── greedy_peeling.py
│   │   ├── evaluation/
│   │   └── tracing/
│   └── tests/
│
├── frontend/
│   └── src/
│       ├── components/
│       ├── pages/
│       ├── graph/
│       ├── visualizers/
│       ├── charts/
│       ├── architecture/
│       ├── hooks/
│       └── api/
│
├── data/
│   ├── raw/
│   ├── processed/
│   └── synthetic/
│
├── experiments/
├── results/
├── docs/
├── README.md
├── requirements.txt
└── start.ps1
```

Ovo je početni prijedlog. Prilagodi strukturu ako postoji jednostavnije i kvalitetnije rješenje.

Ne uvoditi mikroservise, kompleksne enterprise obrasce ili dodatne zavisnosti bez konkretnog razloga.

---

# 20. Testiranje i ispravnost

Implementiraj automatske testove za:

- Parser.
- Čišćenje logova.
- Vremenske prozore.
- Jaccardovu sličnost.
- Inverzni indeks.
- Prefix Filtering.
- Positional Filtering.
- BFS.
- Union-Find.
- K-core.
- Integraciju kompletnog sistema.

Obavezni test:

```
assert naive_edges == inverted_index_edges
assert naive_edges == prefix_filter_edges
assert bfs_components == union_find_components
```

Provjeri reprezentaciju neuređenih grana pri poređenju.

Za k-core algoritam koristi i nezavisnu verifikaciju pomoću NetworkX-a.

Testiraj prazne grafove, izolovane čvorove, lance, potpune grafove, duplikate događaja, granične vrijednosti praga i popularne korisničke račune.

---

# 21. Dokumentacija

Kreiraj kvalitetan `README.md` s uputstvom za lokalno pokretanje.

Dokumentacija treba sadržavati:

- Opis problema.
- Arhitekturu projekta.
- Korištenu literaturu.
- Matematičke definicije.
- Pseudokod algoritama.
- Vremensku i prostornu složenost.
- Objašnjenje čišćenja OpenSSH dataseta.
- Opis eksperimentalne metodologije.
- Uputstvo za testiranje.
- Uputstvo za prezentacijski režim.
- Poznata ograničenja.
- Jasno razdvajanje implementiranih i opcionalnih funkcionalnosti.

Pripremi skriptu `start.ps1` koja omogućava praktično pokretanje aplikacije na Windows računaru.

Aplikacija treba biti dostupna lokalno iz browsera, bez potrebe za registracijom ili konfiguracijom vanjskih servisa.

---

# 22. Redoslijed rada

Nemoj pokušati implementirati sav frontend prije nego što utvrdiš ispravnost algoritamskog jezgra.

Radi po sljedećim fazama.

### Faza 1 — Podaci i osnovni model

- Pregled postojećeg workspacea.
- Analiza OpenSSH dataseta.
- Parser.
- Čišćenje podataka.
- Vremenski prozori.
- Sintetički generator.
- Bipartitni graf.

### Faza 2 — Osnovni algoritmi

- V0.
- Jaccard.
- V1.
- BFS.
- Testovi.

### Faza 3 — Optimizacije

- V2.
- V3.
- Testovi ekvivalentnosti.
- Benchmarking.

### Faza 4 — Grafovska analiza

- Fiksni k-core.
- Puna k-core dekompozicija.
- Union-Find.
- Evaluacija detektovanih grupa.

### Faza 5 — Vizualizacija

- Priprema podataka.
- Bipartitni graf.
- Algoritamski međukoraci.
- Graf sličnosti.
- Konačne grupe.
- Grafikoni performansi.

### Faza 6 — Prezentacijski režim

- Sigurnosna arhitektura.
- End-to-end demonstracija.
- Unaprijed pripremljeni primjeri.
- Fullscreen način rada.

### Faza 7 — Opcionalna proširenja

- FRAUDAR-inspired Greedy Peeling.
- Similar-biclique demonstracija.
- Dodatne optimizacije.

### Faza 8 — Finalizacija

- Automatski testovi.
- Ispravke.
- Provjera stvarnih rezultata.
- Provjera korisničkog interfejsa u browseru.
- README.
- Priprema za odbranu.

---

# 23. Kriteriji uspješne realizacije

Projekt je uspješan kada mogu:

- Učitati `OpenSSH_2k.log`.
- Vidjeti originalne autentifikacijske zapise.
- Očistiti dataset jednim postupkom.
- Razumjeti koji su redovi odbačeni i zašto.
- Vidjeti bipartitni graf.
- Promijeniti vremenski prozor.
- Posmatrati izvršavanje Jaccardovog algoritma.
- Posmatrati rad inverznog indeksa.
- Razumjeti Prefix Filtering.
- Izvršiti BFS korak po korak.
- Izvršiti Union-Find korak po korak.
- Vizualno pratiti K-Core Decomposition.
- Vidjeti konačne sumnjive grupe.
- Porediti algoritamske performanse.
- Generisati kontrolisane sintetičke primjere.
- Vidjeti gdje bi naš kod bio smješten u stvarnom sigurnosnom sistemu.
- Pokrenuti kompletnu demonstraciju sa jednog mjesta.
- Objasniti svaki rezultat pred profesorom.

---

# 24. Stroga pravila implementacije

- Ne generisati izmišljene rezultate.
- Ne koristiti hardkodirane benchmark statistike.
- Ne koristiti AI za detekciju.
- Ne skrivati ograničenja algoritama.
- Ne identifikovati grafovsku sličnost kao dokaz napada.
- Ne koristiti gotove bibliotečke algoritme kao zamjenu za vlastite.
- Ne kreirati nepotrebno komplikovanu infrastrukturu.
- Ne praviti dugmad koja nemaju funkcionalnost.
- Ne unaprijed nacrtavati rezultat koji algoritam treba izračunati.
- Ne uništavati niti prepisivati originalni dataset.
- Ne izlagati aplikaciju javnoj mreži.
- Ne izvršavati sigurnosne eksperimente na stvarnim sistemima.

**Konačni zadatak: implementiraj funkcionalan, vizualno kvalitetan akademski projekt koji se može lokalno pokrenuti, testirati, prezentovati i samostalno objasniti.**

