# GraphLab 2.0 — Python / FastAPI / React

**Otkrivanje koordinisanih pokušaja prijavljivanja pomoću grafova** — NASP, Elektrotehnički fakultet Univerziteta u Sarajevu.


## [⬇ Preuzmi GraphLab za Windows 64-bit (ZIP)](https://github.com/likizruskihromana/NASP-GraphLab/raw/refs/heads/main/downloads/GraphLab-Windows-x64.zip)

Raspakuj ZIP i dvoklikni **GraphLab.exe**. Aplikacija se otvara u pregledniku na lokalnoj adresi. Python i Node.js ne moraš instalirati. Za završetak rada pritisni Ctrl+C u prozoru servera. Izvršna datoteka nije digitalno potpisana pa Windows može prikazati upozorenje.

<details><summary>SHA-256 paketa za provjeru preuzimanja</summary>

`e7c2b982c60d09bd99526a2ed3b0a2224e91051946c9d6d7fae7cd894d6f36ef`

</details>

## Prezentacije

- [Prva faza · Literatura](presentations/Otkrivanje-koordinisanih-pokusaja-prijavljivanja-pomocu-grafova-literatura.pptx)
- [Prva faza · Plan rada](presentations/Otkrivanje-koordinisanih-pokusaja-prijavljivanja-pomocu-grafova.pptx)
- [Druga faza · Implementacija i prvo poređenje](presentations/Druga-faza.pdf)
- [Treća faza · Rezultati i završna odbrana](presentations/Treca-faza.pdf)

## Druga faza

Pokrenite **GraphLab.exe** iz paketa ili **GraphLab.cmd** nakon instalacije iz izvornog koda i odaberite **Druga faza**. Na drugom slajdu je pregled verzija V1–V5. Na osmom slajdu promijenite metodu i prag za izolovani primjer sa četiri adrese. Aktivni skup u laboratoriji ostaje nepromijenjen.

[Prezentacija u PDF-u](presentations/Druga-faza.pdf) · [Bilješke za izlaganje](docs/DRUGA-FAZA.md)

## Odbrana i rezultati

Nakon instalacije dvoklik na **GraphLab.cmd** pokreće lokalni server na slobodnom portu i otvara preglednik. Za gašenje pritisnite Ctrl+C u terminalu. Za stalnu adresu i čuvanje postavki između sesija koristite start.ps1.

U meniju **Odbrana i rezultati** prođite 14 slajdova završne prezentacije. Na slajdu 7 vratite Greedy Peeling na početak, uklonite dva čvora i uključite težine. Na slajdu 8 promijenite prag sa 0,50 na 0,80. Na slajdu 9 mijenjajte popularnost, a na slajdu 12 trajanje prozora i prag. Dugme za štampu izvozi sve slajdove s odabranim vrijednostima. Demonstracije koriste lokalni Python server i nezavisan primjer. Grafikoni poređenja koriste sačuvana mjerenja.

[Rezultati i ponavljanje eksperimenata](docs/EXPERIMENTS.md) · [Algoritmi i literatura](docs/ALGORITHMS.md) · [Slajdovi za odbranu](presentations/Treca-faza.pdf)

## Repozitorij i prvi start nakon kloniranja

Glavna verzija je ova Python/FastAPI/React aplikacija. U `legacy-js/` je sačuvana prethodna JavaScript verzija (referenca za migraciju); u `presentations/` su četiri NASP prezentacije, a u `docs/` literatura, tehničke bilješke, specifikacija i sažetak napretka.

Na svježem klonu na Windowsu (Python 3.12+ i Node.js 22), prvo pokrenuti:

```powershell
powershell -ExecutionPolicy Bypass -File .\setup.ps1
powershell -ExecutionPolicy Bypass -File .\start.ps1
```

Virtualno okruženje, `node_modules`, build, ostale arhive i lokalni cache nisu verzionirani. Dataset iz Loghub-a ima vlastitu licencu i atribuciju u `data/raw/LICENSE-Loghub.txt` i `legacy-js/data/raw/LICENSE-Loghub.txt`; referenca: J. Zhu et al., *Loghub: A Large Collection of System Log Datasets for AI-driven Log Analytics*, ISSRE, 2023. Izvor: https://github.com/logpai/loghub. Podaci su za akademsku analizu; aplikacija ne izvodi mrežne napade.
## Pokretanje stalne verzije (Windows)

Iz foldera `NASP-GraphLab python`:

```powershell
powershell -ExecutionPolicy Bypass -File .\start.ps1
```

Otvori **http://127.0.0.1:8767**. Terminal ostaje otvoren. Ako je prethodni testni FastAPI server zauzeo taj port, zaustavi ga u njegovom terminalu (`Ctrl+C`) ili pokreni `start.ps1 -Port 8768`. Ne zaustavljaj nepoznate procese. Swagger: `http://127.0.0.1:8767/docs`.

Nakon setupa frontend je izgrađen u `frontend/dist` i FastAPI ga poslužuje sa istog origina kao REST API. Nakon inicijalne instalacije i builda nema vanjskih mrežnih zavisnosti. Ne otvaraj `dist/index.html` direktno kao file:// — potrebno je pokrenuti backend.

## Instalacija na drugom računaru / obnova okruženja

Potreban je nativni Windows Python 3.12+ i Node.js 22 (testirano 3.12.10 i 22.20.0). Ako paketi nisu instalirani:

```powershell
powershell -ExecutionPolicy Bypass -File .\setup.ps1
```

Frontend i backend se mogu pripremiti odvojeno sa `-Part frontend` / `-Part backend`. Ako `py` nije dostupan, setup traži Python na uobičajenim lokacijama; opcija `-PythonPath` prima punu putanju do nativnog python.exe. Instalacija novih paketa zahtijeva pristup npm i PyPI registrima. Start ne instalira pakete ni mijenja sistemske postavke.

## Razvoj

Terminal 1:

```powershell
.\.venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8767 --reload
```

Terminal 2:

```powershell
npm.cmd --prefix frontend run dev
```

Vite: http://127.0.0.1:5176. Proxy prosljeđuje `/api` prema portu 8767. Za ponovni build stalne verzije:

```powershell
npm.cmd --prefix frontend run build
```

## Šta aplikacija radi

- Originalni OpenSSH i CSV učitavanje, klasifikacija i normalizacija, pseudonimi i izvoz CSV.
- Reproducibilni sintetički scenariji i vremenski prozori.
- Bipartitni graf i interaktivan similarity graf Jaccard + minimalni zajednički računi.
- Samostalne Python implementacije V0, V1 (naive), V2 (inverted), V3 (prefix/length/positional), BFS, Union-Find, fiksni k-core, bucket core decomposition, edukativni greedy peeling i similar-biclique.
- Algoritamska laboratorija iz stvarnih trace događaja, prikaz grupa, eksperimentalne metrike i izvoz JSON/CSV.
- Prikaz hipotetičke sigurnosne arhitekture, literatura, vođena demonstracija.

## Testiranje i eksperimenti

```powershell
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
.\.venv\Scripts\python.exe run_experiments.py --mode all --repeats 3
```

Testovi su kompatibilni s Pytestom. Opcionalne razvojne biblioteke: `python -m pip install -r requirements-dev.txt` iz virtualnog okruženja. NetworkX je isključivo nezavisna provjera testova, nikad produkcijski algoritam.

`results/` sadrži mjerene benchmarke; detalji su u `docs/EXPERIMENTS.md`. `tests/fixtures/js_reference.json` je stvarni rezultat odabrane stare JS implementacije, a test provjerava identične događaje, grane, core numbers, particije i grupe.

## Organizacija

| Datoteka | Odgovornost |
|---|---|
| backend/data.py | Parser, CSV, vremenski prozori, generator |
| backend/algorithms.py | Samostalno algoritamsko jezgro i instrumentacija |
| backend/analysis.py | Orkestracija, grupe, evaluacija i benchmark |
| backend/api.py / main.py | Pydantic validacija, FastAPI i statički frontend |
| frontend/src/components.jsx | UI komponente, graf renderer adapter |
| frontend/src/pages.jsx | Podaci, generator, grafovi i grupe |
| frontend/src/Lab.jsx | Algoritamska laboratorija |
| frontend/src/Presentation.jsx | Benchmark, arhitektura i demonstracija |
| frontend/src/main.jsx | React navigacija i stanje |
| data/raw/OpenSSH_2k.log | Neizmijenjena kopija izvornog uzorka |
| docs/ALGORITHMS.md | Matematičke definicije, filteri i pseudokod |
| docs/MIGRATION.md | Paritet i ograničenja migracije |
| docs/DEFENSE.md | Prezentacijski tok i pitanja |

## Ograničenja i važne napomene

Graf sličnosti nije dokaz sigurnosnog incidenta. Ne izvršavamo napade ili kontaktiranje adresa iz logova. K-core nije clique i ne uklanja nužno sve mostove. Precision/Recall/F1 samo na sintetičkim podacima s oznakama; stvarni OpenSSH log nema ground truth. Parser čuva 520 normaliziranih zapisa, 527 FAILED događaja uz multiplicitet, 1 SUCCESS, 24 IP i 63 računa. Godina 2000 i UTC+0 su eksplicitna pretpostavka za syslog koji ne sadrži te informacije.

Canvas prikaz je potvrđen u browseru. Opcionalni Cytoscape.js adapter je pripremljen, ali paket nije bio instaliran niti testiran; vidi `frontend/OPTIONAL.md`. Frontend koristi React JSX umjesto neprovjerene TypeScript instalacije. Backend ne koristi Node. Pseudonimi nisu kriptografska anonimizacija; izvoz s pseudonimima služi prikazu, za ponovni import treba stvarne validne IP adrese.

Granice lokalnog rada: 50k normaliziranih događaja, 3k aktivnih IP, 750k izlaznih grana i 1.5M različitih kandidata, benchmark do 1.500 IP; trace do 40 IP i 1.500 zabilježenih koraka. Na velikim grafovima prikazuje se eksplicitno označen podgraf dok backend analizira cijeli dozvoljeni graf. Budžet benchmarka provjerava se između poziva; ne prekida funkciju na silu. Vršna memorija je vrh Python alokacija (tracemalloc), ne procesni RSS; mjeri se odvojeno od runtime-a.

Dataset: [Loghub OpenSSH](https://github.com/logpai/loghub/tree/master/OpenSSH), kopija SHA-256 `1E4912727FA88245113D41B16A0CD25CEADBA7F931E1C406542885B91254264F`. Bibliografski izvori projekta navedeni su u docs/ALGORITHMS.md; potrebno ih je provjeriti za završni akademski izvještaj.
