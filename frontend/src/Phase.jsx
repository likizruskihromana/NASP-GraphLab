import React, { useEffect, useState } from "react";
import { api, defaults, Graph, graphSubset } from "./components.jsx";

import { Network } from "./Study.jsx";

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

function Snippet({ file, first, source }) {
  const lines = source.split("\n");
  return (
    <div className="pyblock">
      <a
        href={
          "https://github.com/likizruskihromana/NASP-GraphLab/blob/9d6e42492438c1cc59e6ed94c1c13f6929f13b9d/backend/" +
          file +
          ".py#L" +
          first +
          "-L" +
          (first + lines.length - 1)
        }
        target="_blank"
        rel="noreferrer"
      >
        backend/{file}.py　·　GitHub ↗
      </a>
      <pre>
        {lines.map((line, i) => (
          <div key={i}>
            <span>{first + i}</span>
            {line
              .split(
                /("[^"]*"|\b(?:for|in|if|not|def|return|while|else|elif)\b|\b\d+\b)/g,
              )
              .map((v, j) =>
                j % 2 ? (
                  <b
                    key={j}
                    style={{ color: v.startsWith('"') ? "#80ebc9" : "#c5abff" }}
                  >
                    {v}
                  </b>
                ) : (
                  v
                ),
              )}
          </div>
        ))}
      </pre>
    </div>
  );
}
export default function Phase() {
  const [i, set] = useState(0);
  const slides = [
    [
      "Kako povezujemo IP adrese koje ciljaju iste račune?",
      <div className="study-pair">
        <div>
          <h2>GraphLab · Implementacija u Pythonu</h2>
          <p>
            Pratimo devet neuspješnih prijava u pet minuta. Kako prepoznati vezu
            između A, B i C bez provjere svakog para?
          </p>
        </div>
        <Network simple />
      </div>,
    ],
    [
      "Šta radi svaka verzija?",
      <>
        <Table
          heads={["Verzija", "Metoda", "Kako radi"]}
          rows={[
            ["V1", "Naive Join", "Provjerava sličnost svakog para IP adresa."],
            [
              "V2",
              "Inverted Index",
              "Broji zajedničke račune samo za parove koji dijele metu.",
            ],
            [
              "V3",
              "Prefix Filtering",
              "Koristi dužinu i prefiks skupa da rano odbaci parove.",
            ],
            [
              "V4",
              "K-Core",
              "Uklanja čvorove s manje od k preostalih susjeda.",
            ],
            [
              "V5",
              "Greedy Peeling",
              "Uklanja najslabije povezane čvorove i pamti najbolji podgraf.",
            ],
          ]}
        />
        <p>
          V1–V3 grade isti graf sličnosti. V4 u njemu izdvaja povezanije grupe.
          V5 radi direktno na bipartitnom grafu adresa i računa.
        </p>
        <small>
          U ovoj fazi prolazimo kroz kod za V1 i V2. V5 je demonstracijska
          implementacija.
        </small>
      </>,
    ],
    [
      "Kako iz zapisa dobijamo skupove?",
      <>
        <div className="codegrid">
          <Snippet
            file="data"
            first={223}
            source={
              'def target_sets(events: list[AuthEvent]) -> dict[str, set[str]]:\n    sets: dict[str, set[str]] = defaultdict(set)\n    for e in events:\n        if e["login_status"] == "FAILED":\n            sets[e["ip_address"]].add(e["username"])\n    return dict(sets)'
            }
          />
          <div>
            <h2>Jedan skup po adresi</h2>
            <p>
              Za odabrani prozor uzimamo samo neuspjele prijave. Ako A tri puta
              pokuša pristupiti računu u1, u skupu ga čuvamo jednom.
            </p>
          </div>
        </div>
        <small>
          A i B ciljaju u1, u2 i u3. C cilja u1 i u2. D cilja samo u9.
        </small>
      </>,
    ],
    [
      "Kada dodajemo granu?",
      <>
        <div className="codegrid">
          <div>
            <Snippet
              file="algorithms"
              first={46}
              source={
                "def jaccard(a, b):\n    if len(a) > len(b):\n        a, b = b, a\n    common = sum(x in b for x in a)\n    union = len(a) + len(b) - common"
              }
            />{" "}
            <Snippet
              file="algorithms"
              first={87}
              source={
                "union = len(x) + len(y) - c\naccepted = c >= min_common and 100 * c >= p * union"
              }
            />
          </div>
          <div>
            <h2>J(A, C) = 2 / 3 ≈ 0,67</h2>
            <p>
              A i C dijele dva od ukupno tri računa. Presjek označavamo sa c, a
              prag od 50 % sa p = 50.
            </p>
            <p>
              Oba uslova prolaze. Imamo dvije zajedničke mete i 100 × 2 ≥ 50 ×
              3.
            </p>
          </div>
        </div>
      </>,
    ],
    [
      "V1 provjerava sve parove",
      <>
        <div className="codegrid">
          <Snippet
            file="algorithms"
            first={118}
            source={
              'if method == "naive":\n    for a, b in combinations(ids, 2):\n        counts["candidates"] += 1\n        check(a, b, jaccard(sets[a], sets[b])["common"])'
            }
          />
          <div>
            <h2>4 × 3 / 2 = 6 parova</h2>
            <p>
              Funkcija combinations izdvaja svaki par samo jednom. Za svaki par
              računamo presjek i pozivamo check.
            </p>
          </div>
        </div>
        <Table
          heads={["Parovi", "Zajednički računi", "Odluka"]}
          rows={[
            ["A–B", "u1, u2, u3", "Dodaj granu"],
            ["A–C, B–C", "u1, u2", "Dodaj obje grane"],
            ["A–D, B–D, C–D", "Nema ih", "Odbaci sva tri para"],
          ]}
        />
      </>,
    ],
    [
      "V2 kreće od računa umjesto od parova",
      <>
        <div className="codegrid">
          <div>
            <Snippet
              file="algorithms"
              first={123}
              source={
                "posting = defaultdict(list)\noverlap = Counter()\nfor a in ids:\n    for user in sorted(sets[a]):\n        posting[user].append(a)"
              }
            />{" "}
            <Snippet
              file="algorithms"
              first={135}
              source={
                "for a, b in combinations(ips, 2):\n    key = (a, b)\n    overlap[key] += 1"
              }
            />
          </div>
          <div>
            <h2>Ko je ciljao u1?</h2>
            <p>
              Lista za u1 sadrži A, B i C. Povećavamo brojače za A–B, A–C i B–C.
            </p>
            <p>
              Za u2 ponavljamo ista tri povećanja. Za u3 dodajemo još jedno za
              A–B. D je jedina adresa na listi za u9.
            </p>
          </div>
        </div>
        <small>
          Sedam povećanja brojača daje tri različita para. A–B ima tri
          zajedničke mete, A–C i B–C po dvije.
        </small>
      </>,
    ],
    [
      "Kako BFS pronalazi grupu?",
      <>
        <div className="codegrid">
          <Snippet
            file="algorithms"
            first={255}
            source={
              "seen.add(root)\nq = deque([root])\ncomponent = []\nwhile q:\n    v = q.popleft()\n    component.append(v)\n    for u in sorted(adj[v]) if t.active else adj[v]:\n        if u not in seen:\n            seen.add(u)\n            q.append(u)"
            }
          />
          <div>
            <h2>Red za obilazak</h2>
            <p>
              Krećemo od A. Nakon obrade A u redu su B i C. Čim dodamo C u red,
              označimo ga kao posjećenog pa ga B neće ponovo dodati.
            </p>
            <p>D ostaje sam. Za prijavu grupe tražimo barem tri adrese.</p>
          </div>
        </div>
      </>,
    ],
    [
      "Šta se promijeni kad pređemo s V1 na V2?",
      <>
        <Table
          heads={["Metoda", "Kandidati", "Grane", "Grupa pri pragu 0,50"]}
          rows={[
            ["V1 · Svi parovi", "6", "3", "A, B, C"],
            ["V2 · Obrnuti indeks", "3", "3", "A, B, C"],
          ]}
        />
        <Example active={i === 7} />
      </>,
    ],
  ];
  useEffect(() => {
    function move(e) {
      if (e.target.closest("select,input,textarea")) return;
      if (e.key === "ArrowRight")
        set((k) => Math.min(k + 1, slides.length - 1));
      if (e.key === "ArrowLeft") set((k) => Math.max(k - 1, 0));
    }
    window.addEventListener("keydown", move);
    return () => window.removeEventListener("keydown", move);
  }, []);
  return (
    <div className="study phase implementation">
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
          {i === slides.length - 1 ? "Na početak" : "Dalje →"}
        </button>
        <button onClick={() => window.print()}>Štampaj / PDF</button>
      </div>
      {slides.map(([title, body], n) => (
        <article key={n} className={i === n ? "current" : ""}>
          <small>
            ETF SARAJEVO　 /　 NASP　 /　 DRUGA FAZA　　 {n + 1} /{" "}
            {slides.length}
          </small>
          <h1>{title}</h1>
          {body}
        </article>
      ))}
    </div>
  );
}
