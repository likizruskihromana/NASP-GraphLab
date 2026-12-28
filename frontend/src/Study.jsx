import React, { useState } from "react";
import study from "./study.json";
import "./study.css";

const pct = (x, n) =>
  n ? ((100 * x) / n).toFixed(1).replace(".", ",") + " %" : "—";
const fmt = (x) => x.toLocaleString("bs-BA", { maximumFractionDigits: 2 });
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
function Network() {
  const points = [
    [60, 60],
    [60, 160],
    [60, 260],
    [360, 40],
    [360, 120],
    [360, 200],
    [360, 280],
  ];
  return (
    <svg
      viewBox="0 0 430 320"
      role="img"
      aria-label="A cilja a, b i c. B cilja a, b i d. C cilja a i b."
    >
      {[
        [3, 4, 5],
        [3, 4, 6],
        [3, 4],
      ].flatMap((links, i) =>
        links.map((j) => (
          <line
            key={i + ":" + j}
            x1="60"
            y1={points[i][1]}
            x2="360"
            y2={points[j][1]}
            stroke={j < 5 ? "#53e2c3" : "#7186a0"}
            strokeWidth="3"
          />
        )),
      )}
      {points.map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r="25" fill={i < 3 ? "#90baff" : "#65e4cb"} />
          <text
            x={x}
            y={y + 7}
            textAnchor="middle"
            fill="#071829"
            fontSize="21"
            fontWeight="bold"
          >
            {"ABCabcd"[i]}
          </text>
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
            U istom prozoru A i B imaju po tri pokušaja, a C dva. Uz prag od pet
            pokušaja po adresi nema upozorenja.
          </p>
          <p>
            Veze prema računima a i b otkrivaju obrazac koji brojanje propušta.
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
      "Granice zaključka",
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
    <div className="study">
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
            ETF SARAJEVO　 /　 NASP　　 {i + 1}　 /　 {slides.length}
          </small>
          <h1>{title}</h1>
          {body}
        </article>
      ))}
    </div>
  );
}
