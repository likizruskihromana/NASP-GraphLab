# Druga faza · bilješke za izlaganje

Predviđeno vrijeme je oko osam minuta. Pokreni GraphLab.cmd i u meniju izaberi **Druga faza**. Koristi strelice ili dugmad ispod zaglavlja. Ako je fokus na padajućem meniju, klikni naslov prije nastavka strelicama. PDF radi bez servera.

## 1. Dosadašnji rad · 20 s

„Prošli put predstavili smo literaturu i plan. Danas ćemo pokazati šta se dešava između jednog reda u logu i upozorenja da više adresa cilja iste račune.“

## 2. Arhitektura · 25 s

„React šalje podatke i parametre lokalnom FastAPI serveru. Python vraća grane i komponente. Zato za graf koji vidite na ekranu i za mjerenje vremena koristimo iste algoritme.“

## 3. Ulazni podaci · 35 s

„Od dvije hiljade redova većina su servisne poruke. Parser prepoznaje i zapise koji sažimaju ponovljenu prijavu. Zato imamo više pokušaja nego prihvaćenih redova. Za brojanje čuvamo ponavljanja, a za graf nas zanima koliko je različitih računa adresa ciljala.“

## 4. Vremenski prozori · 30 s

„Na granici prozora možemo razdvojiti dvije prijave udaljene samo sekundu. To je ograničenje fiksnih prozora. Sada prelazimo na mali primjer u kojem su sve prijave u istom prozoru.“

## 5. Bipartitni graf · 35 s

Pokaži prvo kolonu u1, a zatim u9. „A, B i C dijele prvi račun. Adresa D jedina cilja u9. Još nemamo direktne veze između IP adresa.“

## 6. Jaccardova sličnost · 40 s

„A i C dijele dvije od ukupno tri mete. Zato je sličnost dvije trećine. Uz prag sličnosti tražimo i dvije zajedničke mete. Dvije adrese koje su pokušale pristupiti samo istom jednom računu imale bi sličnost jedan, a ipak ne bi prošle drugi uslov.“

## 7. Svi parovi · 35 s

„Četiri adrese daju šest različitih neuređenih parova. Tri provjere uključuju D, iako D nema zajedničkih meta ni s kim. Možemo li to znati unaprijed?“

## 8. Obrnuti indeks · 50 s

„Okrenemo pitanje i za svaki račun popišemo adrese. Par A–B srećemo tri puta, a A–C i B–C po dva puta. To je sedam povećanja brojača za tri različita para. D se nikad ne pojavi u paru. Odbacivanje takvih parova je sigurno jer tražimo najmanje dvije zajedničke mete.“

## 9. BFS · 35 s

„Kada krenemo od A, u red dodajemo B i C i odmah ih označavamo kao otkrivene. Zato C ne dodajemo ponovo kada obrađujemo B. Nakon pražnjenja reda krećemo od D. D je sam i ne zadovoljava uslov od tri člana.“

## 10. Preliminarno mjerenje · 55 s

„Sada prelazimo s četiri adrese na veće sintetičke skupove. Ovdje je prag 0,40. Svaki algoritam dobija isti ulaz. Na 500 adresa obrnuti indeks skraćuje vrijeme sa 192,42 na 50,61 milisekundu, ali zahtijeva dodatnu memoriju. Ako svi pristupaju istom računu, indeks ponovo može generisati sve parove.“

Vrijeme se odnosi na konstrukciju grafa. Broj kandidata i vrijeme su zasebne medijane. Izvor su results/construction.csv i study.py.

## 11. Demonstracija · 80 s

1. Izaberi V1 i prag 0,50. Pokaži šest kandidata, tri grane i grupu A, B, C.
2. Prebaci na V2. Pokaži da se broj kandidata smanjio na tri, a graf je isti.
3. Pitaj publiku šta će se dogoditi ako prag podignemo iznad dvije trećine. Izaberi 0,80. Ostaje A–B, ali grupa od dvije adrese je premala.
4. Vrati prag na 0,50. Ako koristiš samo PDF, pokaži tabelu na slajdu 11 i objasni koje dvije grane nestaju.

## 12. Granica druge faze · 30 s

„Pokazali smo kako gradimo graf i kako smanjujemo broj provjera uz isti rezultat. Na završnoj odbrani izdvojit ćemo pitanje kvaliteta detekcije. Tada ćemo pokazati šta dobijamo strožijim grupisanjem i koliko označenih adresa propuštamo.“

Tu završi izlaganje. Ako komisija pita za napredne metode, već su implementirane i njihovo detaljno poređenje ostaje za završnu odbranu.
