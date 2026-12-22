# Migracija GraphLab 1 (JS) → GraphLab 2 (Python)

Stara verzija i PowerPoint prezentacije su korištene samo za čitanje. Novi projekt se nalazi u `NASP-GraphLab python`.

| JS referenca | Python/React modul | Verifikacija |
|---|---|---|
| data.mjs | backend/data.py | 2.000 log redova, 520 zapisa, 527 FAILED pokušaja, 1 SUCCESS, identičan SHA-256 |
| generator LCG | backend/data.py | Isti eventi i truth za chain i 36-IP seed42 fixture |
| algorithms.mjs | backend/algorithms.py | Egzaktni joinovi, random pragovi, BFS/DSU, fixed/core brojevi, optional peeling i biclique |
| analysis.mjs | backend/analysis.py | Iste grane, core numbers, komponente i grupe za JS fixtures |
| server.mjs | backend/api.py i main.py | FastAPI ASGI testovi GET i POST, validacija, 404, single-origin index |
| frontend/app.js | React pages.jsx, Lab.jsx, Presentation.jsx, main.jsx, components.jsx | Build; browser provjera početne, random preseta/grafa, OpenSSH čišćenja, prefix trace i benchmark stranice |
| frontend/graph.js | React Graph + Canvas / opcionalni Cytoscape adapter | Canvas prikaz i kontrole; Cytoscape nije instaliran i nije runtime verifikovan |
| GraphLab.html | FastAPI + frontend/dist | Jedan lokalni origin, potreban Python servis; nema zasebnog offline HTML bundlea |
| Node heap delta | tracemalloc, odvojeno od runtime-a | Vršne Python alokacije, nije cijeli RSS |

## Namjerne razlike

- Python parser koristi `datetime`, `ipaddress` i `csv.DictReader`. CSV mora sadržavati eksplicitnu vremensku zonu. Nevalidan datum/IP ne prolazi normalizaciju. Izvorni OpenSSH rezultati ostaju isti.
- UI sa zadanim pseudonimima prikazuje normalizirane sažetke, a sirovi se log može otkriti isključivanjem pseudonima. Pseudonimizirani eksport služi prikazu, nije ponovni validni import IP adresa. Stvarni CSV izvoz moguć je isključenjem pseudonima.
- F1 se računa direktno `2TP/(2TP+FP+FN)`: ako postoje pozitivni primjeri, ali su sve grupe propuštene, F1 je 0 čak i kada precision nije definisan. Ako denominator nije pozitivan, prikazuje se N/A. Stara JS verzija je za taj rubni slučaj vraćala null.
- Trace i vizualizacija imaju ograničenja: 40 IP čvorova i najviše 1.500 koraka po algoritmu, oko 90 nacrtanih čvorova u preglednom podgrafu. Granice 750.000 izlaznih grana i 1.500.000 različitih Inverted Index kandidata daju jasnu grešku prije prekomjernog zauzeća memorije.
- React JSX umjesto TypeScripta jer postojeće provjereno okruženje ima React/Vite bez TypeScript paketa. CSS/SVG grafikoni umjesto Recharts; opcionalni Cytoscape adapter pripremljen, koristi se Canvas dok Cytoscape nije instaliran. Instalacija iz vanjskog npm/PyPI registra nije potvrđena u izvršnom okruženju.
- Test suite je kompatibilan s Pytestom, ali je izvršen standardnim unittest-om, bez instaliranja dodatnih biblioteka. Nezavisna opcionalna NetworkX provjera je preskočena (paket nije dostupan). Ostali algoritamski i ASGI testovi su izvršeni. Poželjno ponoviti s `pip install -r requirements-dev.txt` i `python -m pytest`.

Nema automatskog blokiranja, skeniranja, stvarnih pokušaja autentifikacije niti vanjskog prijenosa logova.
