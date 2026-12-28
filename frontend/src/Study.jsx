import Advanced from "./Advanced.jsx";
import React, { useState } from "react";
import study from "./study.json";
import "./study.css";

const pct = (x, n) =>
  n ? ((100 * x) / n).toFixed(1).replace(".", ",") + " %" : "—";
const fmt = (x) => x.toLocaleString("de-DE", { maximumFractionDigits: 2 });
const names = {
  naive: "Svi parovi",
  indexed: "Obrnuti indeks",
  prefix: "Prefiksni filter",
};

function Picker({ label, value, set, values }) {
  return (
    <label>
      {label}
      <select value={value} onChange={(e) => set(+e.target.value)}>
        {values.map(([id, text]) => (
          <option value={id} key={id}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}
export function Bars({ rows, max }) {
  return (
    <div className="study-bars">
      {rows.map(([label, value, text]) => (
        <div key={label}>
          <strong>{label}</strong>
          <div>
            <i style={{ width: (100 * value) / max + "%" }} />
          </div>
          <b>{text}</b>
        </div>
      ))}
    </div>
  );
}
export function Network({ simple = false }) {
  const ips = simple ? ["A", "B", "C", "D"] : ["A", "B", "C"];
  const accounts = simple ? ["u1", "u2", "u3", "u9"] : ["a", "b", "c", "d"];
  const links = simple
    ? [[0, 1, 2], [0, 1, 2], [0, 1], [3]]
    : [
        [0, 1, 2],
        [0, 1, 3],
        [0, 1],
      ];
  const y = (i, n) => 62 + (i * 282) / (n - 1);
  return (
    <svg
      viewBox="0 0 450 405"
      role="img"
      aria-label={links
        .map(
          (js, i) => ips[i] + " cilja " + js.map((j) => accounts[j]).join(", "),
        )
        .join(". ")}
    >
      {links.map((js, i) =>
        js.map((j) => (
          <path
            key={i + "-" + j}
            d={
              "M57 " +
              y(i, ips.length) +
              " C220 " +
              y(i, ips.length) +
              " 230 " +
              y(j, 4) +
              " 393 " +
              y(j, 4)
            }
            fill="none"
            stroke={j < 2 ? "#65e7d8" : "#97a9ff"}
            strokeOpacity={j < 2 ? 0.87 : 0.5}
            strokeWidth="3"
          />
        )),
      )}
      {[ips, accounts].map((group, k) => (
        <g key={k} transform={"translate(" + (k ? 393 : 57) + " 0)"}>
          <text
            y="13"
            fontSize="13"
            fill="#c9d6ef"
            letterSpacing="2"
            textAnchor="middle"
          >
            {k ? "RAČUNI" : "IP ADRESE"}
          </text>
          {group.map((label, i) => (
            <g key={i} transform={"translate(0 " + y(i, group.length) + ")"}>
              <circle
                r="31"
                fill={k ? "#55e4cc" : "#9eafff"}
                fillOpacity=".12"
              />
              <circle r="23" fill={k ? "#72efd4" : "#acbbff"} />
              <text
                y="7"
                textAnchor="middle"
                fontSize="20"
                fontWeight="700"
                fill="#081529"
              >
                {label}
              </text>
            </g>
          ))}
        </g>
      ))}
    </svg>
  );
}
export default function Study() {
  const [seconds, setSeconds] = useState(300),
    [pop, setPop] = useState(0.05),
    [tau, setTau] = useState(0.4),
    [n, setN] = useState(500),
    [index, setIndex] = useState(0);
  const scores = study.scores
    .filter(
      (r) =>
        r.seconds === seconds && r.pop === pop && (!r.tau || r.tau === tau),
    )
    .sort((a, b) => a.method.localeCompare(b.method, "bs", { numeric: true }));
  const perf = study.performance.filter((r) => r.n === n && r.pop === pop);
  const fast = perf.reduce((a, b) => (a.median < b.median ? a : b));
  const popularity = (
    <Picker
      label="Popularnost računa"
      value={pop}
      set={setPop}
      values={[
        [0.05, "5 %"],
        [0.6, "60 %"],
      ]}
    />
  );
  const context = (
    <small>
      5 sintetičkih skupova · po 100 IP adresa i 1.600 događaja · prozor{" "}
      {seconds} s · τ = {fmt(tau)} · popularnost {fmt(pop * 100)} %
    </small>
  );
  const slides = [
    [
      "Otkrivanje koordinisanih pokušaja prijavljivanja pomoću grafova",
      <div className="study-pair">
        <div>
          <h2>Tri adrese, dvije zajedničke mete</h2>
          <p>
            A i B imaju po tri pokušaja, a C dva. Nijedna adresa ne prelazi prag
            od pet pokušaja. Sve tri ciljaju račune a i b.
          </p>
        </div>
        <Network />
      </div>,
    ],
    [
      "Od pokušaja do grupe",
      <>
        <div className="study-pair">
          <div>
            <h2>J(A,B) = 2 / 4 = 0,5</h2>
            <p>
              Za svaku IP adresu izdvojimo skup različitih računa s neuspješnim
              prijavama. Broj zajedničkih računa dijelimo veličinom unije.
            </p>
            <p>
              Uz najmanje dvije zajedničke mete i τ = 0,5 sva tri para prolaze.
              BFS pronalazi jednu grupu. Svaki čvor ima dva susjeda pa ostaje i
              u 2-core.
            </p>
          </div>
          <Bars
            max={1}
            rows={[
              ["A ↔ B", 0.5, "0,50"],
              ["A ↔ C", 2 / 3, "0,67"],
              ["B ↔ C", 2 / 3, "0,67"],
            ]}
          />
        </div>
        <small>
          BFS i k-core imaju linearno jezgro O(V + E). K-core može ukloniti
          slabo povezane članove grupe.
        </small>
      </>,
    ],

    [
      "Tri načina da pronađemo iste grane",
      <>
        <h2>V1 provjerava svaki par</h2>
        <p>
          Za 500 adresa provjeravamo 124.750 parova. Ova metoda služi za
          provjeru tačnosti optimizacija.
        </p>
        <h2>V2 broji zajedničke račune</h2>
        <p>
          Obrnuti indeks za svaki račun čuva listu adresa. Račun koji cilja d
          adresa stvara d(d − 1)/2 ažuriranja brojača.
        </p>
        <h2>V3 prvo provjerava rijetke račune</h2>
        <p>
          Skupove sortiramo po učestalosti računa. Preskačemo parove bez
          zajedničkog elementa u prefiksima i prekidamo provjeru čim preostali
          elementi ne mogu dati dovoljan presjek.
        </p>
      </>,
    ],
    [
      "Kada je prefiks dovoljan?",
      <>
        <h2>Pet računa i prag 0,60</h2>
        <p>
          Unija ima barem pet elemenata. Za prolaz su potrebna najmanje tri
          zajednička računa. Ako preskočimo prva tri elementa skupa, ostaju samo
          dva.
        </p>
        <p>
          Uz isti redoslijed računa u svim skupovima, prvi zajednički račun mora
          se pojaviti u oba odgovarajuća prefiksa. Za skup veličine s koristimo
          dužinu s − ⌈τs⌉ + 1.
        </p>
        <small>
          Prefiks određuje kandidate. Prije dodavanja grane provjeravamo tačnu
          sličnost i minimalni broj zajedničkih računa.
        </small>
      </>,
    ],
    [
      "BFS i Union-Find pronalaze iste komponente",
      <>
        <h2>Šta ako se na trougao A, B, C veže još jedna adresa D?</h2>
        <p>
          Ako je D povezana samo s C, BFS će doći do nje preko C. Union-Find
          spaja skupove duž svake grane i dobija istu četvorku.
        </p>
        <p>
          Za 2-core uklanjamo D jer ima samo jednog susjeda. A, B i C zadržavaju
          po dva susjeda i ostaju u grupi.
        </p>
        <small>
          BFS i k-core imaju jezgro O(V + E). Union-Find uz kompresiju putanje i
          spajanje po veličini troši amortizirano O((V + E) α(V)).
        </small>
      </>,
    ],
    [
      "Dva pogleda na isti bipartitni graf",
      <>
        <h2>Scenarij „Jedna grupa“</h2>
        <table>
          <thead>
            <tr>
              <th>Adresa</th>
              <th>Računi</th>
              <th>Broj veza</th>
            </tr>
          </thead>
          <tbody>
            {[
              ["A", "u1, u2, u3", 3],
              ["B", "u1, u2, u3", 3],
              ["C", "u1, u2", 2],
              ["D", "u9", 1],
            ].map((row) => (
              <tr key={row[0]}>
                {row.map((v) => (
                  <td key={v}>{v}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <p>
          Greedy Peeling traži dio grafa s mnogo veza po čvoru. Similar
          Bicliques traži grupe u kojima svaka adresa cilja sve odabrane račune.
        </p>
        <small>
          Za ove demonstracije koristimo vlastite pojednostavljene
          implementacije inspirisane radovima FRAUDAR i Identifying
          Similar-Bicliques in Bipartite Graphs.
        </small>
      </>,
    ],
    ["Greedy Peeling uklanja slabo povezane čvorove", <Advanced peel />],
    ["Similar Bicliques izdvaja zajedničke mete", <Advanced />],
    [
      "Koliko košta izgradnja grafa?",
      <>
        <div className="study-controls">
          {popularity}
          <Picker
            label="Broj IP adresa"
            value={n}
            set={setN}
            values={[50, 200, 500].map((x) => [x, x])}
          />
        </div>
        <small>
          {n} IP adresa · {n * 10} događaja · popularnost {pop * 100} % · prozor
          300 s · τ = 0,4
        </small>
        <Bars
          max={Math.max(...perf.map((r) => r.median))}
          rows={perf.map((r) => [
            names[r.method],
            r.median,
            fmt(r.median) + " ms",
          ])}
        />
        <table>
          <thead>
            <tr>
              <th>Metoda</th>
              <th>Kandidati</th>
              <th>Vrh alokacija</th>
              <th>Grane</th>
            </tr>
          </thead>
          <tbody>
            {perf.map((r) => (
              <tr key={r.method}>
                <td>{names[r.method]}</td>
                <td>{fmt(r.candidates)}</td>
                <td>{fmt(r.peakBytes / 1024)} KiB</td>
                <td>{r.edges}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p>
          Najbrža metoda u ovom slučaju je <b>{names[fast.method]}</b>. Svih 30
          poređenja dalo je iste grane za sve tri metode.
        </p>
        <small>
          Medijane pet skupova. Vrijeme po skupu je medijana tri ponavljanja.
          Memorija se mjeri zasebno.
        </small>
      </>,
    ],

    [
      "Popularan račun mijenja izbor algoritma",
      <>
        <small>
          500 adresa · 5.000 događaja · prag 0,40 · medijane pet skupova
        </small>
        <table>
          <thead>
            <tr>
              <th>Popularnost</th>
              <th>Metoda</th>
              <th>Kandidati</th>
              <th>Vrijeme</th>
            </tr>
          </thead>
          <tbody>
            {study.performance
              .filter((r) => r.n === 500 && r.method !== "naive")
              .map((r) => (
                <tr key={r.pop + r.method}>
                  <td>{r.pop * 100} %</td>
                  <td>{names[r.method]}</td>
                  <td>{fmt(r.candidates)}</td>
                  <td>{fmt(r.median)} ms</td>
                </tr>
              ))}
          </tbody>
        </table>
        <p>
          Pri 5 % obrnuti indeks je brži iako ima više kandidata. Pri 60 %
          gotovo svi parovi dijele račun. Prefiksni filter tada preskače većinu
          parova i postiže najkraće vrijeme.
        </p>
      </>,
    ],
    [
      "Kako mjerimo kvalitet detekcije?",
      <>
        <h2>Pet skupova po 100 adresa</h2>
        <p>
          U svakom skupu imamo tri označene grupe po pet adresa. Za svaku
          aktivnu adresu gledamo da li ju je metoda prijavila u barem jednom
          prozoru.
        </p>
        <p>
          Preciznost pokazuje koliko je prijavljenih adresa stvarno označeno.
          Odziv pokazuje koliko smo označenih adresa pronašli.
        </p>
        <h2>F1 = 2TP / (2TP + FP + FN)</h2>
        <small>
          TP su tačne prijave, FP lažni alarmi, FN propuštene označene adrese, a
          TN ispravno izostavljene adrese. Sabiramo brojeve kroz pet skupova.
        </small>
      </>,
    ],
    [
      "Koje adrese podižu alarm?",
      <>
        <div className="study-controls">
          {popularity}
          <Picker
            label="Prozor"
            value={seconds}
            set={setSeconds}
            values={[60, 150, 300].map((x) => [x, x + " s"])}
          />
          <Picker
            label="Jaccardov prag"
            value={tau}
            set={setTau}
            values={[0.2, 0.4, 0.6].map((x) => [x, fmt(x)])}
          />
        </div>
        {context}
        <div className="study-table">
          <table>
            <thead>
              <tr>
                {[
                  "Metoda",
                  "TP",
                  "FP",
                  "FN",
                  "TN",
                  "Preciznost",
                  "Odziv",
                  "F1",
                ].map((s) => (
                  <th key={s}>{s}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {scores.map(({ method, tp, fp, fn, tn }) => (
                <tr key={method}>
                  <td>{method}</td>
                  <td>{tp}</td>
                  <td>{fp}</td>
                  <td>{fn}</td>
                  <td>{tn}</td>
                  <td>{pct(tp, tp + fp)}</td>
                  <td>{pct(tp, tp + fn)}</td>
                  <td>{pct(2 * tp, 2 * tp + fp + fn)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          IP 15 označava prag od 15 neuspješnih pokušaja. Graf traži najmanje
          dvije zajedničke mete i grupu od najmanje tri adrese.
        </p>
        <small>
          Svaka aktivna adresa se broji jednom po skupu. Dovoljno je upozorenje
          u jednom prozoru. Crtica označava nedefinisan omjer.
        </small>
      </>,
    ],
    [
      "Šta se mijenja s dužinom prozora?",
      <>
        <small>
          BFS · τ = 0,4 · popularnost 5 % · 75 označenih adresa u pet skupova
        </small>
        <Bars
          max={75}
          rows={study.scores
            .filter(
              (r) => r.method === "BFS" && r.tau === 0.4 && r.pop === 0.05,
            )
            .map((r) => [r.seconds + " s", r.tp, r.tp + " / 75"])}
        />
        <p>
          Prozor od 60 sekundi daje 15 lažnih alarma. Pri 150 i 300 sekundi nema
          lažnih alarma u ovih pet skupova.
        </p>
        <p>
          Duži prozor dodaje i nepovezane mete. Ako unija raste brže od
          presjeka, sličnost opada.
        </p>
      </>,
    ],
    [
      "Zaključak i ograničenja",
      <>
        <h2>52 od 75 označenih adresa</h2>
        <p>
          Uz prozor od 300 s, τ = 0,4 i popularnost od 5 %, BFS pronalazi 52
          označene adrese bez lažnih alarma. Brojanje s pragom 15 pronalazi 38 i
          pogrešno označava još 248.
        </p>
        <p>
          U generatoru sve adrese imaju sličnu učestalost prijava. Grupe se
          razlikuju po izboru računa, što pogoduje grafovskom pristupu.
        </p>
        <p>
          OpenSSH uzorak nema oznake koordinacije. Na njemu možemo provjeriti
          obradu i istražiti grupe, ali ne možemo izmjeriti tačnost detekcije.
        </p>
        <small>
          Izvori podataka u projektu · results/detection.csv ·
          results/construction.csv · data/raw/OpenSSH_2k.log
        </small>
      </>,
    ],
  ];
  return (
    <div className="study defense">
      <div className="study-nav">
        <button disabled={!index} onClick={() => setIndex(index - 1)}>
          ← Nazad
        </button>
        <select
          aria-label="Slajd"
          value={index}
          onChange={(e) => setIndex(+e.target.value)}
        >
          {slides.map(([title], i) => (
            <option key={i} value={i}>
              {i + 1}. {title}
            </option>
          ))}
        </select>
        <button
          className="primary"
          onClick={() => setIndex((index + 1) % slides.length)}
        >
          {index === slides.length - 1 ? "Na početak" : "Dalje →"}
        </button>
        <button onClick={() => window.print()}>Štampaj / PDF</button>
      </div>
      {slides.map(([title, body], i) => (
        <article className={index === i ? "current" : ""} key={i}>
          <small>
            ETF SARAJEVO　 /　 NASP　 /　 TREĆA FAZA　 {i + 1}　 /　{" "}
            {slides.length}
          </small>
          <h1>{title}</h1>
          {body}
        </article>
      ))}
    </div>
  );
}
