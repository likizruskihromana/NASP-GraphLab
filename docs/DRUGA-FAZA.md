# Druga faza · bilješke za izlaganje

Za izlaganje je dovoljno oko šest minuta. U aplikaciji odaberi **Druga faza**. Naslov svakog isječka koda vodi na odgovarajuće linije u repozitoriju.

## 1. Četiri adrese i devet pokušaja

„Danas ćemo pratiti kako iz zapisa o neuspješnim prijavama dobijamo grupu IP adresa. Na grafu vidimo da A, B i C dijele račune u1 i u2. D jedina cilja u9.“

## 2. Verzije V1–V5

„V1 provjerava sve parove. V2 koristi obrnuti indeks. V3 dodatno filtrira kandidate na osnovu dužine i prefiksa skupova. Sve tri metode moraju dati iste grane. V4 uklanja čvorove s manje od k preostalih susjeda. V5 radi na bipartitnom grafu i pamti najbolji podgraf tokom uklanjanja čvorova. Danas ćemo pogledati implementaciju V1 i V2.“

## 3. Skupovi računa

Pokaži uslov FAILED i poziv add. „U odabranom vremenskom prozoru svaka adresa ima svoj skup. Isti račun može se pojaviti u više pokušaja, ali u skup ulazi samo jednom.“

## 4. Jaccardova sličnost

„A i C imaju dva zajednička računa i tri različita računa ukupno. Sličnost je dvije trećine. U kodu prag čuvamo kao cijeli procenat i množimo obje strane nejednakosti. Time izbjegavamo zaokruživanje pri provjeri.“

## 5. V1 i svi parovi

„Funkcija combinations za četiri adrese daje šest neuređenih parova. Tri uključuju D i odbacujemo ih tek nakon provjere. Kako možemo unaprijed preskočiti te parove?“

## 6. V2 i obrnuti indeks

„Za svaki račun čuvamo adrese koje su ga ciljale. Računi u1 i u2 daju po tri povećanja brojača, a u3 još jedno za A–B. To je sedam ažuriranja za tri različita para. Sama razlika u broju kandidata nije dovoljna za zaključak o brzini.“

## 7. BFS

„Kada iz A otkrijemo B i C, odmah ih označimo i stavimo u red. Zato B neće ponovo dodati C. D čini zasebnu komponentu od jednog člana. Tražimo najmanje tri člana.“

## 8. Kratka demonstracija

1. Odaberi V1 i prag 0,50. Pokaži šest kandidata i tri grane.
2. Prebaci na V2. Ostaju tri kandidata i iste tri grane.
3. Povećaj prag na 0,80. Ostaje samo veza A–B pa nema grupe od tri člana.
4. Vrati prag na 0,50. Ako izlažeš iz PDF-a, pokaži tabelu i objasni zašto se gube veze prema C.

„Na završnoj odbrani ćemo uporediti vrijeme, memoriju i kvalitet detekcije na većim skupovima.“
