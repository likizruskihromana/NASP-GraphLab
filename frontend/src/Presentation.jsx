import React, { useEffect, useState } from "react";
import {
  Head,
  Panel,
  Rows,
  Metrics,
  Field,
  Select,
  GraphPanel,
  Bars,
  Empty,
  fmt,
  pct,
  methodNames,
  download,
  csvText,
  api,
} from "./components.jsx";

const arch = [
  [
    "Autentifikacijski zahtjevi",
    "Izvori pristupa",
    "IP adresa, zahtjev",
    "Ishod autentifikacijskog servisa",
    "Hipotetička komponenta",
  ],
  [
    "Autentifikacijski servis",
    "Provjerava vjerodajnice; generiše zapis",
    "Zahtjev",
    "Autentifikacijski log",
    "Hipotetička komponenta",
  ],
  [
    "Log Collector",
    "Prikuplja i dostavlja zapise",
    "Sistemski log",
    "Lokalni log / stream",
    "Hipotetička komponenta",
  ],
  [
    "GraphLab · parser i detektor",
    "Normalizacija, vremenski prozor, bipartitni graf, similarity join i grupisanje",
    "Lokalni OpenSSH ili CSV",
    "Graf i potencijalne grupe",
    "Implementirano lokalno",
  ],
  [
    "Sigurnosni analitičar / SIEM",
    "Provjerava kontekst prije odluke",
    "Strukturni nalaz",
    "Daljnja analiza",
    "Hipotetička integracija",
  ],
];
export function ArchitecturePage() {
  const [active, setActive] = useState(3);
  const x = arch[active];
  return (
    <>
      <Head
        title="Sigurnosna arhitektura"
        description="Gdje bi naš offline algoritam bio smješten unutar stvarnog sigurnosnog sistema."
      >
        <button
          className="primary"
          onClick={() => setActive((active + 1) % arch.length)}
        >
          Sljedeća komponenta
        </button>
      </Head>
      <div className="arch-grid">
        <Panel title="Tok autentifikacijskog zapisa">
          <div className="arch-diagram">
            {arch.map((item, i) => (
              <React.Fragment key={item[0]}>
                {i > 0 && (
                  <>
                    <span
                      className={
                        "arch-arrow " + (i === active ? "arch-live" : "")
                      }
                    >
                      ↓
                    </span>
                    <span className="arch-connector">
                      {i === 3
                        ? "Sirovi logovi"
                        : i === 4
                          ? "Sigurnosni nalaz"
                          : "Podaci"}
                    </span>
                  </>
                )}
                <button
                  className={
                    "arch-node " +
                    (i === 3 ? "ours " : "") +
                    (i === active ? "active" : "")
                  }
                  onClick={() => setActive(i)}
                >
                  <strong>{item[0]}</strong>
                  <small>{item[4]}</small>
                  {i === 3 && (
                    <div className="arch-inner">
                      {[
                        "Parser",
                        "Bipartitni graf",
                        "Similarity Join",
                        "K-Core / BFS",
                      ].map((v) => (
                        <span key={v}>{v}</span>
                      ))}
                    </div>
                  )}
                </button>
              </React.Fragment>
            ))}
          </div>
        </Panel>
        <div className="vertical">
          <Panel title={x[0]} body>
            <p>{x[1]}</p>
            <Rows items={{ Ulaz: x[2], Izlaz: x[3], Status: x[4] }} />
          </Panel>
          <Panel title="Granice implementacije" body>
            <ul className="plain-list">
              <li>Ne obrađuje lozinke i ne upravlja autentifikacijom.</li>
              <li>Ne skenira IP adrese i ne izvodi napade.</li>
              <li>Ne blokira korisnike automatski niti zamjenjuje SIEM.</li>
              <li>Izdvaja grafovske grupe za dodatnu provjeru.</li>
            </ul>
          </Panel>
        </div>
      </div>
    </>
  );
}

const phases = [
  ["Sirovi logovi", "Sistem dobiva autentifikacijske i servisne zapise."],
  ["Klasifikacija", "Razlikujemo eksplicitne ishode od pratećih redova."],
  ["Normalizacija", "Vrijeme, IP, račun, ishod i multiplicitet."],
  ["Vremenski prozor", "Posmatramo relevantne događaje u istom intervalu."],
  ["Bipartitni graf", "IP adrese povezujemo s ciljanim korisničkim imenima."],
  ["Jaccard", "Računamo veličinu presjeka i unije."],
  ["Graf sličnosti", "Dodajemo granu ako oba kriterija zadovoljavaju."],
  ["Povezane komponente", "BFS povezuje međusobno dostupne IP adrese."],
  ["K-core", "Uklanjamo čvorove nedovoljnog stepena."],
  ["Konačni nalaz", "Prikazujemo grupe koje zadovoljavaju kriterije."],
  [
    "Mjesto u infrastrukturi",
    "Nalaz dostavljamo na analizu, bez tvrdnje o potvrđenom napadu.",
  ],
];
export function DemoPage({
  result,
  data,
  config,
  mask,
  maskRaw,
  masked,
  loadPreset,
  busy,
  go,
}) {
  const [phase, setPhase] = useState(0),
    [playing, setPlaying] = useState(false),
    [interval, setIntervalMs] = useState(18000);
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(
      () =>
        setPhase((x) => {
          if (x >= 10) {
            setPlaying(false);
            return x;
          }
          return x + 1;
        }),
      interval,
    );
    return () => clearInterval(timer);
  }, [playing, interval]);
  const [title, desc] = phases[phase];
  const verify = result.steps.join?.find(
    (s) => s.operation === "VERIFY_CANDIDATE",
  );
  return (
    <>
      <Head
        title="Vođena demonstracija"
        description="Jedanaest koraka od loga do potencijalno koordinisane grupe."
      >
        <button
          className="primary"
          disabled={busy}
          onClick={async () => {
            setPlaying(false);
            setPhase(0);
            await loadPreset("chain");
          }}
        >
          Učitaj demo scenario
        </button>
        <button
          onClick={() =>
            document.fullscreenElement
              ? document.exitFullscreen()
              : document.documentElement.requestFullscreen?.()
          }
        >
          Cijeli ekran
        </button>
      </Head>
      <div className="demo-nav">
        <button
          className="primary"
          disabled={busy}
          onClick={() => {
            if (phase === 10) setPhase(0);
            setPlaying(true);
          }}
        >
          Pokreni
        </button>
        <button onClick={() => setPlaying(false)}>Pauziraj</button>
        <button
          disabled={phase === 0}
          onClick={() => {
            setPlaying(false);
            setPhase((x) => x - 1);
          }}
        >
          ← Nazad
        </button>
        <button
          disabled={phase === 10}
          onClick={() => {
            setPlaying(false);
            setPhase((x) => x + 1);
          }}
        >
          Naprijed →
        </button>
        <button
          onClick={() => {
            setPlaying(false);
            setPhase(0);
          }}
        >
          Reset
        </button>
        <select
          aria-label="Brzina demonstracije"
          value={interval}
          onChange={(e) => setIntervalMs(+e.target.value)}
        >
          <option value={10000}>10 s / faza</option>
          <option value={18000}>18 s / faza</option>
          <option value={25000}>25 s / faza</option>
        </select>
        <span className="demo-index">{phase + 1} / 11</span>
      </div>
      <div className="progress-line">
        <div style={{ width: `${((phase + 1) * 100) / 11}%` }} />
      </div>
      <div className="demo-tabs">
        {phases.map(([name], i) => (
          <button
            key={i}
            className={i === phase ? "selected" : "secondary"}
            onClick={() => {
              setPlaying(false);
              setPhase(i);
            }}
          >
            {i + 1}. {name}
          </button>
        ))}
      </div>
      <Panel
        title={`${phase + 1}. ${title}`}
        note={data.name}
        body
        className="demo-stage"
      >
        <p>{desc}</p>
        {phase <= 2 ? (
          <>
            <Metrics
              items={[
                ["Redovi", data.stats.raw],
                ["Prihvaćeni", data.stats.accepted],
                ["Neuspjeli", data.stats.failed],
                ["Servisni", data.stats.service],
              ]}
            />
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Red</th>
                    <th>Vrsta</th>
                    <th>{phase === 2 ? "Normalizacija" : "Sirova poruka"}</th>
                  </tr>
                </thead>
                <tbody>
                  {(phase === 2 ? data.rows.filter((r) => r.event) : data.rows)
                    .slice(0, 12)
                    .map((r) => (
                      <tr key={r.line}>
                        <td>{r.line}</td>
                        <td>{r.kind}</td>
                        <td className="mono">
                          {phase === 2
                            ? `${r.event.timestamp} · ${mask(r.event.ip_address)} · ${mask(r.event.username)} · ${r.event.login_status} × ${r.event.event_count}`
                            : masked
                              ? r.event
                                ? `${r.event.timestamp} · ${r.event.login_status} · ${mask(r.event.ip_address)} → ${mask(r.event.username)}`
                                : "[Sirovi zapis skriven]"
                              : r.raw}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </>
        ) : phase === 3 ? (
          <>
            <Rows
              items={{
                "Aktivni prozor": result.activeWindow?.start,
                Kraj: result.activeWindow?.end,
                Trajanje: config.windowSeconds + " s",
                "Broj prozora": result.windows.length,
              }}
            />
            <Bars
              items={result.windows.map((w) => ({
                label: w.start.slice(11, 19),
                value: w.failed,
              }))}
            />
          </>
        ) : phase === 4 ? (
          <GraphPanel
            result={result}
            bipartite
            mask={mask}
            title="Bipartitna reprezentacija"
            height="compact"
          />
        ) : phase === 5 ? (
          <>
            {verify ? (
              <>
                <Rows
                  items={{
                    "IP A": mask(verify.activeNodes[0]),
                    "IP B": mask(verify.activeNodes[1]),
                    Presjek: verify.variables.common,
                    Unija: verify.variables.union,
                    Jaccard: fmt(verify.variables.similarity, 3),
                    Prag: config.threshold,
                  }}
                />
                <div className="pair-sets">
                  {["a", "b"].map((k) => (
                    <div className="pair-set" key={k}>
                      {verify.variables[k].map((v) => (
                        <span key={v} className="token">
                          {mask(v)}
                        </span>
                      ))}
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <Empty>Učitaj mali scenario za međukorake.</Empty>
            )}
          </>
        ) : phase === 6 || phase === 7 || phase === 8 || phase === 9 ? (
          <>
            <GraphPanel
              result={result}
              mask={mask}
              title={title}
              groups={phase >= 7}
              removed={phase >= 8 ? result.removed : []}
              height="compact"
            />
            {phase === 7 && (
              <p className="hint">
                BFS: {result.components.bfs.length} komponenti, Union-Find:{" "}
                {result.components.dsu.length} komponenti.
              </p>
            )}
            {phase === 8 && (
              <p>
                Uklonjeno {result.removed.length} čvorova; k={config.k}. K-core
                ne garantuje clique.
              </p>
            )}
            {phase === 9 && (
              <Metrics
                items={[
                  ["Grupe", result.groups.length],
                  ["Članovi", result.groups.flatMap((x) => x.members).length],
                  [
                    "F1 (oznaka)",
                    result.metrics ? pct(result.metrics.f1) : "N/A",
                  ],
                  ["Grane", result.edges.length],
                ]}
              />
            )}
          </>
        ) : (
          <div className="flow">
            {arch.map((x, i) => (
              <React.Fragment key={x[0]}>
                {i > 0 && <span className="arrow">→</span>}
                <button
                  className={i === 3 ? "selected" : "secondary"}
                  onClick={() => go("architecture")}
                >
                  {x[0]}
                  <small>{x[4]}</small>
                </button>
              </React.Fragment>
            ))}
          </div>
        )}
      </Panel>
    </>
  );
}

export function BenchmarkPage({ data, config, busy, perform, onError }) {
  const [mode, setMode] = useState("current"),
    [repeats, setRepeats] = useState(3),
    [seed, setSeed] = useState(42),
    [maxSec, setMaxSec] = useState(90),
    [result, setResult] = useState(null);
  useEffect(() => setResult(null), [data, config]);
  async function run() {
    await perform(async () => {
      const r = await api("benchmark", {
        events: data.events,
        truth: data.truth,
        ...config,
        repeats,
        seed,
        scale: mode === "scale",
        popularity: mode === "popularity",
        maxSeconds: maxSec,
      });
      setResult(r);
    });
  }
  const rows = result?.results || [];
  const exportData = () =>
    download("graphlab_benchmark.json", JSON.stringify(result, null, 2));
  const csv = () =>
    download(
      "graphlab_benchmark.csv",
      csvText(rows, [
        "case",
        "method",
        "ips",
        "accounts",
        "events",
        "threshold",
        "minCommon",
        "seed",
        "repeats",
        "median",
        "minMs",
        "maxMs",
        "peakBytes",
        "edges",
        "density",
        "candidates",
        "verifications",
        "postingUpdates",
        "lengthRejected",
        "positionRejected",
        "equivalent",
        "speedup",
      ]),
      "text/csv;charset=utf-8",
    );
  return (
    <>
      <Head
        title="Eksperimentalno poređenje"
        description="Mjerenje istih egzaktnih zadataka bez trace-a, crtanja i transporta. Memorija se mjeri odvojeno."
      >
        {result && (
          <>
            <button onClick={exportData}>JSON</button>
            <button onClick={csv}>CSV</button>
          </>
        )}
      </Head>
      <Panel title="Konfiguracija eksperimenta" body>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            run();
          }}
        >
          <div className="controls">
            <Select
              label="Eksperiment"
              value={mode}
              onChange={setMode}
              values={[
                ["current", "Odabrani prozor"],
                ["scale", "Skalabilnost: 50–800 IP"],
                ["popularity", "Utjecaj popularnih računa"],
              ]}
            />
            <Field
              label="Ponavljanja"
              value={repeats}
              onChange={setRepeats}
              min={1}
              max={5}
            />
            <Field
              label="Random seed"
              value={seed}
              onChange={setSeed}
              min={0}
              max={4294967295}
            />
            <Field
              label="Budžet (s)"
              value={maxSec}
              onChange={setMaxSec}
              min={5}
              max={180}
            />
            <button className="primary" disabled={busy}>
              {busy ? "Mjerenje u toku…" : "Pokreni benchmark"}
            </button>
          </div>
        </form>
        <p className="hint">
          Prag {config.threshold}, min. zajedničkih {config.minCommon}. Jedno
          zagrijavanje, medijan ponavljanja, odvojeni peak Python alokacija.
          Budžet se provjerava između poziva.
        </p>
      </Panel>
      <div className="spacer" />
      {!result ? (
        <Empty>Pokreni eksperiment za stvarne rezultate.</Empty>
      ) : (
        <>
          {result.truncated && (
            <p className="notice warning">
              Dostignut vremenski budžet; prikazani su samo završeni
              eksperimenti.
            </p>
          )}
          <Metrics
            items={[
              ["Izmjerene konfiguracije", rows.length],
              ["Ekvivalentne", rows.filter((r) => r.equivalent).length],
              ["Ponavljanja", result.repeats],
              ["Priprema prozora (ms)", fmt(result.preparationMs, 3)],
            ]}
          />
          <div className="cols equal">
            <Panel title="Medijan vremena (ms)">
              <Bars
                items={rows.map((r) => ({
                  label: r.case + " / " + methodNames[r.method],
                  value: r.median,
                }))}
                unit=" ms"
              />
            </Panel>
            <Panel title="Vršne Python alokacije (KiB)">
              <Bars
                items={rows.map((r) => ({
                  label: r.case + " / " + methodNames[r.method],
                  value: r.peakBytes / 1024,
                }))}
                unit=" KiB"
              />
            </Panel>
            <Panel title="Broj kandidata">
              <Bars
                items={rows.map((r) => ({
                  label: r.case + " / " + methodNames[r.method],
                  value: r.candidates,
                }))}
              />
            </Panel>
            <Panel title="Ubrzanje prema Naive Join">
              <Bars
                items={rows
                  .filter((r) => r.speedup !== null)
                  .map((r) => ({
                    label: r.case + " / " + methodNames[r.method],
                    value: r.speedup,
                  }))}
                unit="×"
              />
            </Panel>
          </div>
          <div className="spacer" />
          <Panel title="Izmjereni rezultati" note="Sve vrijednosti iz Pythona">
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    {[
                      "Scenario",
                      "Metoda",
                      "IP",
                      "Grane",
                      "Kandidati",
                      "Verifikacije",
                      "Posting updates",
                      "Medijan ms",
                      "Vrh KiB",
                      "Ubrzanje",
                      "Ekvivalentan",
                    ].map((x) => (
                      <th key={x}>{x}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={i}>
                      <td>{r.case}</td>
                      <td>{methodNames[r.method]}</td>
                      <td>{r.ips}</td>
                      <td>{r.edges}</td>
                      <td>{r.candidates}</td>
                      <td>{r.verifications}</td>
                      <td>{r.postingUpdates}</td>
                      <td>{fmt(r.median, 3)}</td>
                      <td>{fmt(r.peakBytes / 1024, 1)}</td>
                      <td>
                        {r.speedup != null ? fmt(r.speedup, 2) + "×" : "—"}
                      </td>
                      <td className={r.equivalent ? "ok" : "error"}>
                        {r.equivalent ? "DA" : "NE"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="panel-body hint">
              {result.memoryNote} {result.timeLimitNote} Python{" "}
              {result.environment.python} · {result.environment.os}
            </div>
          </Panel>
          {result.quality && (
            <div className="cols equal spaced">
              <Panel title="F1 prema Jaccard pragu">
                <Bars
                  items={result.quality.thresholds.map((r) => ({
                    label: "τ = " + r.tau,
                    value: r.f1,
                  }))}
                />
                <div className="panel-body hint">
                  Nedefiniran F1 nije uspješan rezultat; tabela:{" "}
                  {result.quality.thresholds
                    .map((r) => `${r.tau}: ${pct(r.f1)}`)
                    .join(" · ")}
                </div>
              </Panel>
              <Panel title="F1 prema k-core parametru">
                <Bars
                  items={result.quality.cores.map((r) => ({
                    label: "k = " + r.k,
                    value: r.f1,
                  }))}
                />
                <div className="panel-body hint">
                  {result.quality.cores
                    .map((r) => `${r.k}: ${pct(r.f1)}`)
                    .join(" · ")}
                </div>
              </Panel>
            </div>
          )}
        </>
      )}
    </>
  );
}
