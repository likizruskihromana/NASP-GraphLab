import React, { useEffect, useState } from "react";
import { api, defaults, Graph, graphSubset } from "./components.jsx";
import study from "./study.json";
import { Bars } from "./Study.jsx";

function Table({ heads, rows }) {
  return (
    <div className="study-table">
      <table>
        <thead>
          <tr>
            {heads.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row[0]}>
              {row.map((v, i) => (
                <td key={i}>{v}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const fmt = (value) =>
  value.toLocaleString("de-DE", { maximumFractionDigits: 2 });
const runs = study.performance.filter((r) => r.pop === 0.05);
const times = [50, 200, 500].map((n) => {
  const get = (method) => runs.find((r) => r.method === method && r.n === n);
  const a = get("naive"),
    b = get("indexed");
  return [
    n,
    fmt(a.candidates),
    fmt(b.candidates),
    fmt(a.median),
    fmt(b.median),
    fmt(a.median / b.median) + "×",
  ];
});
const matrix = (
  <Table
    heads={["IP", "u1", "u2", "u3", "u9"]}
    rows={[
      ["A", 1, 1, 1, 0],
      ["B", 1, 1, 1, 0],
      ["C", 1, 1, 0, 0],
      ["D", 0, 0, 0, 1],
    ]}
  />
);
const label = (id) =>
  id.startsWith("user:")
    ? id.slice(5)
    : "ABCD"[Number(id.split(".").pop()) - 1] || id;

function Example({ bipartite = false, active }) {
  const [method, setMethod] = useState("indexed"),
    [threshold, setThreshold] = useState(0.5),
    [result, setResult] = useState(null),
    [error, setError] = useState("");
  useEffect(() => {
    let current = true;
    setResult(null);
    setError("");
    async function compute() {
      const data = await api("generate", { scenario: "simple" });
      const r = await api("analyze", {
        ...defaults,
        events: data.events,
        truth: data.truth,
        threshold,
        method,
        groupMethod: "bfs",
      });
      if (current) setResult(r);
    }
    compute().catch((e) => {
      if (current) setError(e.message);
    });
    return () => {
      current = false;
    };
  }, [method, threshold]);
  return (
    <div className="study-pair">
      <div>
        {bipartite ? (
          <>
            <p>
              Svaka jedinica predstavlja vezu između adrese i računa. Devet
              pokušaja u ovom primjeru daje devet različitih veza.
            </p>
            {matrix}
          </>
        ) : (
          <>
            <div className="study-controls">
              <label>
                Metoda
                <select
                  value={method}
                  onChange={(e) => setMethod(e.target.value)}
                >
                  <option value="naive">V1 · Svi parovi</option>
                  <option value="indexed">V2 · Obrnuti indeks</option>
                </select>
              </label>
              <label>
                Prag sličnosti
                <select
                  value={threshold}
                  onChange={(e) => setThreshold(Number(e.target.value))}
                >
                  <option value="0.5">0,50</option>
                  <option value="0.8">0,80</option>
                </select>
              </label>
            </div>
            {result && (
              <div aria-live="polite">
                <h2>
                  {method === "indexed" ? "V2" : "V1"} pri pragu{" "}
                  {fmt(threshold)}
                </h2>
                <p>
                  Broj kandidata je {result.counts.candidates}, a broj grana{" "}
                  {result.edges.length}.
                </p>
                <p>
                  {result.groups.length
                    ? "BFS pronalazi grupu A, B i C."
                    : "Ostaje samo par A i B. Grupa mora imati barem tri adrese."}
                </p>
              </div>
            )}
            <p>
              Pri pragu 0,80 nestaju veze A–C i B–C jer je 2/3 manje od 0,80.
            </p>
          </>
        )}
      </div>
      {error ? (
        <p role="alert">{error}</p>
      ) : result ? (
        <>
          {active && (
            <div className="phase-live">
              <Graph
                {...graphSubset(result, bipartite)}
                mask={label}
                layout={bipartite ? "bipartite" : "network"}
                height="compact"
              />
            </div>
          )}
          <div className="phase-paper">
            {bipartite ? (
              <>
                <h2>Dvije vrste čvorova</h2>
                <p>
                  Četiri IP adrese povezuju se s četiri računa. Samo D cilja u9.
                  Računi u1 i u2 zajednički su adresama A, B i C.
                </p>
              </>
            ) : (
              <Table
                heads={["Par", "Jaccard", "Veza"]}
                rows={[
                  ["A–B", "1,00", "Da"],
                  ["A–C", "0,67", threshold > 0.67 ? "Ne" : "Da"],
                  ["B–C", "0,67", threshold > 0.67 ? "Ne" : "Da"],
                ]}
              />
            )}
          </div>
        </>
      ) : (
        <p>Računanje…</p>
      )}
    </div>
  );
}

export default function Phase() {
  const [i, set] = useState(0);
  const slides = [
    [
      "Od zapisa prijave do sumnjive grupe",
      <>
        <h2>Otkrivanje koordinisanih pokušaja prijavljivanja pomoću grafova</h2>
        <p>
          U aplikaciji GraphLab već možemo učitati zapise, povezati IP adrese
          koje ciljaju iste račune i izdvojiti grupe pomoću BFS-a.
        </p>
        <p>
          Na jednom primjeru pratimo četiri adrese kroz cijeli postupak i
          upoređujemo dvije metode izgradnje grafa.
        </p>
      </>,
    ],
    [
      "Kako GraphLab obrađuje prijave?",
      <>
        <Table
          heads={["Dio aplikacije", "Zadatak", "Rezultat"]}
          rows={[
            [
              "React",
              "Učitava datoteku i postavke",
              "Odabrani podaci i pragovi",
            ],
            [
              "FastAPI",
              "Provjerava zahtjev i poziva analizu",
              "Podaci za algoritme",
            ],
            [
              "Python",
              "Gradi graf i pokreće BFS",
              "Grane i povezane komponente",
            ],
          ]}
        />
        <p>
          React prikazuje rezultat koji dobije od lokalnog servera. Isti Python
          kod koristimo za demonstraciju i mjerenje vremena.
        </p>
      </>,
    ],
    [
      "Od 2.000 redova do 520 zapisa prijave",
      <>
        <Bars
          max={2000}
          rows={[
            ["Servisne poruke", 1479, "1.479"],
            ["Zapisi prijave", 520, "520"],
            ["Neprepoznat red", 1, "1"],
          ]}
        />
        <p>
          U uzorku OpenSSH pronašli smo 24 IP adrese i 63 računa. Neki redovi
          sažimaju više pokušaja pa 520 zapisa predstavlja 527 neuspješnih i
          jednu uspješnu prijavu.
        </p>
        <small>
          CSV i OpenSSH svodimo na ista polja za vrijeme, IP adresu, račun,
          ishod i broj ponavljanja.
        </small>
      </>,
    ],
    [
      "Koji pokušaji pripadaju istom prozoru?",
      <>
        <Table
          heads={["Vrijeme (UTC)", "Adresa", "Račun", "Prozor"]}
          rows={[
            ["10:00:00", "A", "u1", "10:00 – 10:05"],
            ["10:04:59", "B", "u1", "10:00 – 10:05"],
            ["10:05:00", "C", "u1", "10:05 – 10:10"],
          ]}
        />
        <p>
          Početak prozora uključujemo, a njegov kraj pripada narednom prozoru.
          Zato B i C ovdje ne upoređujemo iako ih dijeli samo sekunda.
        </p>
        <small>
          Ilustracija granice prozora. U nastavku svih devet neuspješnih
          pokušaja iz scenarija „Jedna grupa“ pripada istom prozoru.
        </small>
      </>,
    ],
    [
      "Bipartitni graf povezuje adrese i račune",
      <Example bipartite active={i === 4} />,
    ],
    [
      "Koliko su slične adrese A i C?",
      <>
        <h2>J(A, C) = |A ∩ C| / |A ∪ C| = 2/3 ≈ 0,67</h2>
        <p>
          A cilja račune u1, u2 i u3. C cilja u1 i u2. Imaju dvije zajedničke
          mete i ukupno tri različite mete.
        </p>
        <Bars
          max={1}
          rows={[
            ["A i B", 1, "1,00"],
            ["A i C", 2 / 3, "0,67"],
            ["A i D", 0, "0,00"],
          ]}
        />
        <p>
          Granu dodajemo kada je sličnost barem 0,50 i adrese dijele najmanje
          dva računa.
        </p>
      </>,
    ],
    [
      "V1 provjerava svih šest parova",
      <>
        <Table
          heads={["Parovi", "Zajedničke mete", "Sličnost", "Ishod"]}
          rows={[
            ["A–B", "3", "1,00", "Dodaj granu"],
            ["A–C, B–C", "2", "0,67", "Dodaj obje grane"],
            ["A–D, B–D, C–D", "0", "0,00", "Odbaci sva tri para"],
          ]}
        />
        <h2>n(n − 1) / 2 parova</h2>
        <p>
          Za 500 adresa to je 124.750 provjera. Ako najveći skup ima s računa,
          poređenje svih parova traje očekivano O(n²s) uz heš skupove.
        </p>
      </>,
    ],
    [
      "V2 kreće od zajedničkih računa",
      <>
        <Table
          heads={[
            "Račun",
            "Adrese koje ga ciljaju",
            "Parovi kojima povećavamo brojač",
          ]}
          rows={[
            ["u1", "A, B, C", "A–B, A–C, B–C"],
            ["u2", "A, B, C", "A–B, A–C, B–C"],
            ["u3", "A, B", "A–B"],
            ["u9", "D", "Nema parova"],
          ]}
        />
        <p>
          Obrnuti indeks za svaki račun čuva listu adresa. Brojači daju veličinu
          presjeka pa uniju računamo kao |A| + |B| − |A ∩ B|.
        </p>
        <h2>Tri kandidata umjesto šest, iste tri grane</h2>
      </>,
    ],
    [
      "BFS izdvaja jednu grupu od tri adrese",
      <>
        <Table
          heads={["Korak", "Red nakon obrade", "Otkrivene adrese"]}
          rows={[
            ["Kreni od A", "A", "A"],
            ["Obradi A", "B, C", "A, B, C"],
            ["Obradi B", "C", "A, B, C"],
            ["Obradi C", "Prazan", "A, B, C"],
          ]}
        />
        <p>
          D je zasebna komponenta. Uz najmanje tri člana prijavljujemo samo
          grupu A, B i C.
        </p>
        <small>
          BFS obilazi čvorove i grane u O(V + E). Članove komponente može
          povezivati put, čak i kada nisu svi direktno povezani.
        </small>
      </>,
    ],
    [
      "V1 i V2 daju iste grane uz različit trošak",
      <>
        <Table
          heads={[
            "IP adrese",
            "Parovi V1",
            "Kandidati V2",
            "V1 (ms)",
            "V2 (ms)",
            "Ubrzanje",
          ]}
          rows={times}
        />
        <p>
          Za 500 adresa V2 je oko 3,8 puta brži. Vrh Python alokacija raste s
          približno 10 KiB na 6,36 MiB jer indeks čuva liste i brojače parova.
        </p>
        <small>
          Preliminarno mjerenje na sintetičkim podacima iz
          results/construction.csv. Za svaku veličinu koristimo pet skupova i po
          tri ponavljanja. Prikazujemo medijanu medijana. Prozor traje 300 s,
          popularnost je 5 %, a prag sličnosti 0,40.
        </small>
      </>,
    ],
    ["Demonstracija na četiri IP adrese", <Example active={i === 10} />],
    [
      "Šta ćemo pokazati na završnoj odbrani?",
      <>
        <h2>Možemo li dodatno smanjiti broj poređenja?</h2>
        <p>
          Uporedit ćemo V1 i V2 s prefiksnim i pozicijskim filtriranjem te
          pokazati šta se dešava kada mnogo adresa cilja isti račun.
        </p>
        <h2>Koje grupe vrijedi prijaviti?</h2>
        <p>
          Uporedit ćemo BFS i Union-Find, zatim pokazati kako k-core mijenja
          sastav grupa. Na označenim podacima uporedit ćemo preciznost, odziv i
          F1 s običnim brojanjem pokušaja.
        </p>
        <small>
          Na stvarnom OpenSSH uzorku možemo istražiti sličnost. Bez oznaka
          napada ne možemo potvrditi koordinaciju.
        </small>
      </>,
    ],
  ];
  useEffect(() => {
    function move(e) {
      if (e.target.closest("select,input,textarea")) return;
      if (e.key === "ArrowRight") set((k) => Math.min(k + 1, 11));
      if (e.key === "ArrowLeft") set((k) => Math.max(k - 1, 0));
    }
    window.addEventListener("keydown", move);
    return () => window.removeEventListener("keydown", move);
  }, []);
  return (
    <div className="study phase">
      <div className="study-nav">
        <button disabled={i === 0} onClick={() => set(i - 1)}>
          ← Nazad
        </button>
        <select
          aria-label="Slajd"
          value={i}
          onChange={(e) => set(+e.target.value)}
        >
          {slides.map(([title], n) => (
            <option key={n} value={n}>
              {n + 1}. {title}
            </option>
          ))}
        </select>
        <button
          className="primary"
          onClick={() => set((i + 1) % slides.length)}
        >
          {i === 11 ? "Na početak" : "Dalje →"}
        </button>
        <button onClick={() => window.print()}>Štampaj / PDF</button>
      </div>
      {slides.map(([title, body], n) => (
        <article key={n} className={i === n ? "current" : ""}>
          <small>
            ETF SARAJEVO　 /　 NASP　 /　 DRUGA FAZA　　 {n + 1} / 12
          </small>
          <h1>{title}</h1>
          {body}
        </article>
      ))}
    </div>
  );
}
