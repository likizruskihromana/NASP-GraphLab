import React, { useEffect, useMemo, useState } from "react";
import {
  Head,
  Panel,
  Metrics,
  Rows,
  Chips,
  GraphPanel,
  Config,
  Empty,
  fmt,
  Bars,
  Field,
} from "./components.jsx";

export const ALGORITHMS = {
  baseline: {
    name: "V0 · Threshold",
    complexity: "O(F + n)",
    lines: [
      "Broji neuspjele događaje (event_count)",
      "Uporedi brojač s pragom",
      "Izdvoji pojedinačne IP adrese",
    ],
    ops: { COUNT: 0 },
  },
  naive: {
    name: "V1 · Naive Join",
    complexity: "O(n² · s)",
    lines: [
      "Za svaki neuređeni IP par",
      "Izračunaj presjek i uniju",
      "Provjeri Jaccard i minimalni presjek",
      "Dodaj granu ako je kriterij ispunjen",
    ],
    ops: { VERIFY_CANDIDATE: 2, ADD_EDGE: 3 },
  },
  indexed: {
    name: "V2 · Inverted Index",
    complexity: "O(r + Σ C(dᵤ,2) + C)",
    lines: [
      "Konstruiši user → IP posting liste",
      "Za svaki račun generiši IP parove",
      "Ažuriraj brojač presjeka",
      "Provjeri kriterije i dodaj granu",
    ],
    ops: {
      POSTING_LIST: 0,
      UPDATE_COUNTER: 2,
      VERIFY_CANDIDATE: 3,
      ADD_EDGE: 3,
    },
  },
  prefix: {
    name: "V3 · Prefix Filtering",
    complexity: "O(r log s + kandidati + verifikacija)",
    lines: [
      "Sortiraj račune istim globalnim poretkom",
      "Izračunaj i indeksiraj prefikse",
      "Odbaci kandidate sigurnim filterima",
      "Egzaktno provjeri i dodaj granu",
    ],
    ops: {
      PREFIX: 1,
      LENGTH_REJECT: 2,
      POSITION_REJECT: 2,
      VERIFY_CANDIDATE: 3,
      ADD_EDGE: 3,
    },
  },
  bfs: {
    name: "BFS",
    complexity: "O(n+m)",
    lines: [
      "Odaberi neposjećen čvor",
      "Dodaj ga u red i označi posjećenim",
      "Posjeti susjede iz reda",
      "Završi komponentu",
    ],
    ops: { VISIT_NODE: 2, COMPONENT: 3 },
  },
  dsu: {
    name: "Union-Find",
    complexity: "O((n+m) α(n)) amortizirano",
    lines: [
      "Inicijalizuj parent i size",
      "Pronađi predstavnike krajeva grane",
      "Spoji manje stablo s većim",
      "Grupiši po predstavniku",
    ],
    ops: { UNION: 2 },
  },
  kcore: {
    name: "V4 · K-Core",
    complexity: "O(n+m)",
    lines: [
      "Izračunaj trenutne stepene",
      "Dodaj čvorove sa stepenom < k u red",
      "Ukloni čvor i ažuriraj susjede",
      "Vrati preostali inducirani podgraf",
    ],
    ops: { REMOVE_NODE: 2 },
  },
  core: {
    name: "Core Numbers",
    complexity: "O(n+m)",
    lines: [
      "Sortiraj čvorove u degree buckets",
      "Obradi čvor u rastućem redoslijedu stepena",
      "Premjesti susjede višeg stepena",
      "Vrati core number",
    ],
    ops: { CORE_NUMBER: 2 },
  },
  peeling: {
    name: "V5 · Greedy Peeling",
    complexity: "O((n+u+r) log(n+u+r)) + kopije",
    lines: [
      "Izračunaj težinski doprinos",
      "Ukloni čvor najmanjeg doprinosa",
      "Ažuriraj prioritete susjeda",
      "Sačuvaj podgraf najboljeg rezultata",
    ],
    ops: { PEEL: 1 },
  },
  biclique: {
    name: "Similar-Biclique",
    complexity: "Iscrpna pretraga · najviše 12 IP",
    lines: [
      "Enumeriši podskup IP čvorova",
      "Presjekom odredi zajedničke račune",
      "Provjeri Jaccard za sve parove",
      "Zadrži maksimalne strukture",
    ],
    ops: { SIMILAR_BICLIQUE: 3 },
  },
};
function maskDeep(value, mask) {
  if (typeof value === "string") return mask(value);
  if (Array.isArray(value)) return value.map((x) => maskDeep(x, mask));
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [mask(k), maskDeep(v, mask)]),
    );
  return value;
}
function Pair({ variables, mask }) {
  if (!Array.isArray(variables.a) || !Array.isArray(variables.b)) return null;
  return (
    <>
      <div className="pair-sets">
        {[variables.a, variables.b].map((x, i) => (
          <div className="pair-set" key={i}>
            <h4>Skup {i ? "B" : "A"}</h4>
            {x.map((v) => (
              <span
                key={v}
                className={
                  "token " +
                  ((i ? variables.a : variables.b).includes(v) ? "shared" : "")
                }
              >
                {mask(v)}
              </span>
            ))}
          </div>
        ))}
      </div>
      <Rows
        items={{
          Presjek: variables.common,
          Unija: variables.union,
          Jaccard: fmt(variables.similarity, 3),
          Prag: variables.threshold,
          Rezultat: variables.accepted ? "Dodaj granu" : "Odbaci par",
        }}
      />
    </>
  );
}
function ParentForest({ parent, mask }) {
  const roots = Object.keys(parent).filter((v) => parent[v] === v);
  const branches = (root) =>
    Object.keys(parent).filter((v) => parent[v] === root && v !== root);
  const walk = (v) => (
    <li key={v}>
      <span>{mask(v)}</span>
      {branches(v).length > 0 && <ul>{branches(v).map(walk)}</ul>}
    </li>
  );
  return (
    <div className="forest">
      <ul>{roots.map(walk)}</ul>
    </div>
  );
}
export function LabPage({ result, config, mask, onApply, busy, loadPreset }) {
  const [algo, setAlgo] = useState(config.method),
    [step, setStep] = useState(0),
    [playing, setPlaying] = useState(false),
    [speed, setSpeed] = useState(650);
  const steps =
    algo === "baseline"
      ? result.baseline.steps
      : algo === "peeling"
        ? result.peeling?.steps
        : algo === "biclique"
          ? result.bicliques?.steps
          : ["naive", "indexed", "prefix"].includes(algo)
            ? config.method === algo
              ? result.steps.join
              : []
            : result.steps[algo];
  const list = steps || [],
    current = list[step],
    meta = ALGORITHMS[algo];
  useEffect(() => {
    setStep(0);
    setPlaying(false);
  }, [algo, result]);
  useEffect(() => {
    if (!playing || list.length < 2) return;
    const t = setInterval(
      () =>
        setStep((x) => {
          if (x >= list.length - 1) {
            setPlaying(false);
            return x;
          }
          return x + 1;
        }),
      speed,
    );
    return () => clearInterval(t);
  }, [playing, speed, list.length]);
  async function choose(id) {
    setAlgo(id);
    if (["naive", "indexed", "prefix"].includes(id) && config.method !== id)
      await onApply({ method: id, trace: true });
    else if (!config.trace) await onApply({ trace: true });
  }
  const progressive = useMemo(
    () =>
      ["naive", "indexed", "prefix"].includes(algo)
        ? new Set(
            list
              .slice(0, step + 1)
              .filter((x) => x.operation === "ADD_EDGE")
              .flatMap((x) => x.activeEdges.map((e) => JSON.stringify(e))),
          )
        : null,
    [algo, list, step],
  );
  const bipartite = algo === "peeling" || algo === "biclique",
    variables = current?.variables || {};
  return (
    <>
      <Head
        title="Algoritamska laboratorija"
        description="Svaka animacija koristi stvarne događaje izvršavanja Python algoritma. Za velike grafove koristi manji scenario."
      >
        <button disabled={busy} onClick={() => loadPreset("chain")}>
          Mali scenario
        </button>
      </Head>
      <div className="algo-toolbar">
        {Object.entries(ALGORITHMS).map(([id, m]) => (
          <button
            key={id}
            className={algo === id ? "selected" : "secondary"}
            disabled={busy}
            onClick={() => choose(id)}
          >
            {m.name}
          </button>
        ))}
      </div>
      <Config
        config={config}
        onApply={async (draft) => {
          if (["naive", "indexed", "prefix"].includes(algo))
            setAlgo(draft.method);
          await onApply({ ...draft, trace: true });
        }}
        busy={busy}
      />
      {!list.length && (
        <div className="notice">
          {algo === "biclique" && result.bicliques?.limited
            ? "Similar-Biclique je ograničen na 12 IP adresa."
            : result.traceEnabled
              ? "Nema koraka za ovaj ulaz ili algoritam."
              : "Trace dostupan samo do 40 aktivnih IP adresa. Učitaj mali scenario."}
        </div>
      )}
      <div className="lab-grid">
        <div className="vertical">
          {algo === "baseline" ? (
            <Panel title="Brojanje neuspjelih pokušaja">
              <Bars
                items={Object.entries(result.baseline.counts).map(
                  ([id, value]) => ({
                    label: mask(id),
                    value,
                    warn: value >= config.limit,
                  }),
                )}
              />
            </Panel>
          ) : (
            <GraphPanel
              result={result}
              title={meta.name}
              mask={mask}
              groups={false}
              bipartite={bipartite}
              active={current?.activeNodes || []}
              removed={current?.removedNodes || []}
              visibleEdges={progressive}
              degree={
                ["kcore", "core"].includes(algo) ? variables.degree : null
              }
              height="compact"
            />
          )}
          <div className="panel">
            <div className="step-controls">
              <button
                className="primary"
                disabled={!list.length}
                onClick={() => {
                  if (step === list.length - 1) setStep(0);
                  setPlaying(true);
                }}
              >
                Pokreni
              </button>
              <button onClick={() => setPlaying(false)} disabled={!playing}>
                Pauza
              </button>
              <button
                disabled={step === 0}
                onClick={() => {
                  setPlaying(false);
                  setStep((x) => x - 1);
                }}
              >
                ←
              </button>
              <button
                disabled={step >= list.length - 1}
                onClick={() => {
                  setPlaying(false);
                  setStep((x) => x + 1);
                }}
              >
                →
              </button>
              <button
                onClick={() => {
                  setPlaying(false);
                  setStep(0);
                }}
              >
                Reset
              </button>
              <span className="step-label">
                {list.length ? step + 1 : 0} / {list.length}
              </span>
              <input
                aria-label="Korak izvršavanja"
                type="range"
                min={0}
                max={Math.max(0, list.length - 1)}
                value={Math.min(step, Math.max(0, list.length - 1))}
                onChange={(e) => {
                  setPlaying(false);
                  setStep(+e.target.value);
                }}
              />
              <label className="mask">
                Interval (ms){" "}
                <input
                  aria-label="Brzina animacije"
                  type="range"
                  min={150}
                  max={1500}
                  step={50}
                  value={speed}
                  onChange={(e) => setSpeed(+e.target.value)}
                />
                {speed}
              </label>
            </div>
          </div>
          {algo === "naive" && result.matrix && (
            <Panel
              title="Matrica Jaccardovih sličnosti"
              note="Izračunata u Pythonu"
            >
              <div className="matrix">
                <table>
                  <thead>
                    <tr>
                      <th>IP</th>
                      {result.ids.map((v) => (
                        <th key={v}>{mask(v)}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {result.matrix.map((r, i) => (
                      <tr key={i}>
                        <th>{mask(result.ids[i])}</th>
                        {r.map((val, j) => (
                          <td
                            className={
                              current?.activeNodes?.includes(result.ids[i]) &&
                              current?.activeNodes?.includes(result.ids[j]) &&
                              i !== j
                                ? "active"
                                : val >= config.threshold
                                  ? "hot"
                                  : ""
                            }
                            key={j}
                          >
                            {fmt(val, 2)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
          )}
          {algo === "dsu" && variables.parent && (
            <Panel title="Union-Find stabla" body>
              <ParentForest parent={variables.parent} mask={mask} />
            </Panel>
          )}
          {algo === "peeling" && result.peeling && (
            <Panel title="Funkcija cilja kroz iteracije" body>
              <div className="score-line">
                <svg
                  viewBox="0 0 600 125"
                  role="img"
                  aria-label="Vrijednost funkcije cilja kroz iteracije"
                >
                  <polyline
                    fill="none"
                    stroke="#73aaff"
                    strokeWidth="2"
                    points={result.peeling.scores
                      .map(
                        (v, i) =>
                          `${10 + (580 * i) / Math.max(1, result.peeling.scores.length - 1)},${115 - (100 * v) / Math.max(1, ...result.peeling.scores)}`,
                      )
                      .join(" ")}
                  />
                </svg>
              </div>
              <Rows
                items={{
                  "Najbolji score": fmt(result.peeling.best, 3),
                  "Veličina najboljeg podgrafa": result.peeling.bestSet.length,
                }}
              />
              <p className="hint">
                Pojednostavljena metoda inspirisana FRAUDAR-om, ne originalni
                algoritam.
              </p>
            </Panel>
          )}
        </div>
        <div className="vertical">
          <Panel title="Pseudokod" note={meta.complexity} body>
            <ol className="pseudocode">
              {meta.lines.map((line, i) => (
                <li
                  key={line}
                  className={
                    i === meta.ops[current?.operation] ? "current" : ""
                  }
                >
                  {line}
                </li>
              ))}
            </ol>
          </Panel>
          <Panel title="Trenutni korak" body>
            {current ? (
              <>
                <div className="step-operation">{current.operation}</div>
                <div className="step-explanation">{current.explanation}</div>
                <Pair variables={variables} mask={mask} />
                {variables.prefix && (
                  <div className="pair-set">
                    {variables.set.map((v) => (
                      <span
                        key={v}
                        className={
                          "token " +
                          (variables.prefix.includes(v) ? "prefix" : "")
                        }
                      >
                        {mask(v)}
                      </span>
                    ))}
                  </div>
                )}
                <pre className="trace-json">
                  {JSON.stringify(maskDeep(variables, mask), null, 2)}
                </pre>
              </>
            ) : (
              <Empty />
            )}
          </Panel>
          <Panel title="Statistika" body>
            <Rows
              items={{
                "Snimljeni koraci": list.length,
                Čvorovi: result.ids.length,
                Grane: result.edges.length,
                "Mogući parovi": fmt(result.counts.possible),
                Kandidati: fmt(result.counts.candidates),
                Verifikacije: fmt(result.counts.verifications),
              }}
            />
            {result.traceCapped && (
              <p className="hint">
                Trace je ograničen; analiza je završena nad cijelim grafom.
              </p>
            )}
          </Panel>
          {algo === "baseline" && (
            <Panel title="Prag brojanja" body>
              <Field
                label="Minimalni broj pokušaja"
                value={config.limit}
                min={1}
                onChange={(v) => onApply({ limit: v })}
              />
            </Panel>
          )}
          {algo === "peeling" && (
            <Panel title="Težine" body>
              <label className="mask">
                <input
                  type="checkbox"
                  checked={config.weighted}
                  onChange={(e) => onApply({ weighted: e.target.checked })}
                />{" "}
                Smanji doprinos popularnih računa
              </label>
            </Panel>
          )}
        </div>
      </div>
    </>
  );
}
