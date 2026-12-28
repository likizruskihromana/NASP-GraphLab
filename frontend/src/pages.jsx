import React, { useEffect, useMemo, useState } from "react";
import {
  api,
  Head,
  Panel,
  Metrics,
  Rows,
  Chips,
  Field,
  Select,
  Empty,
  Bars,
  GraphPanel,
  Inspector,
  Timeline,
  Config,
  fmt,
  pct,
  methodNames,
  randomPreset,
  download,
  csvText,
} from "./components.jsx";

export function Overview({ data, result, config, mask, go, loadPreset, busy }) {
  return (
    <>
      <Head
        title="Otkrivanje koordinisanih pokušaja prijavljivanja"
        description="Pojedinačno brojanje ne vidi odnose između izvora. Graf sličnosti izdvoji IP adrese koje ciljaju slične skupove korisničkih imena."
      >
        <button
          disabled={busy}
          onClick={() => loadPreset("chain")}
          className="primary"
        >
          Učitaj demonstraciju
        </button>
      </Head>
      <div className="overview-main">
        <Panel
          title="Tradicionalno brojanje"
          note={`Prag: ${config.limit} pokušaja`}
        >
          <Bars
            items={Object.entries(result.baseline.counts)
              .sort((a, b) => b[1] - a[1])
              .map(([v, c]) => ({
                label: mask(v),
                value: c,
                warn: c >= config.limit,
              }))}
          />
          <div className="panel-body hint">
            Označene IP adrese: {result.baseline.flagged.length}. Ova metoda
            zanemaruje zajedničke ciljane račune.
          </div>
        </Panel>
        <GraphPanel
          result={result}
          title="Grafovska detekcija"
          mask={mask}
          height="compact"
        />
      </div>
      <Metrics
        items={[
          ["Relevantni zapisi", fmt(data.stats.accepted)],
          ["Aktivne IP adrese", result.ids.length],
          ["Grane sličnosti", result.edges.length],
          [
            "Potencijalne grupe",
            result.groups.length,
            "Prema odabranim pravilima",
            "orange",
          ],
        ]}
      />
      <Panel title="Od logova do sigurnosnog nalaza" body>
        <div className="flow">
          {[
            ["data", "Sirovi logovi", "Čišćenje"],
            ["bipartite", "Bipartitni graf", "IP ↔ username"],
            ["lab", "Similarity Join", "Jaccard i optimizacije"],
            ["graph", "Graf sličnosti", "IP ↔ IP"],
            ["groups", "Grupisanje", "K-core i BFS"],
            ["architecture", "Sigurnosni nalaz", "Analitičar"],
          ].map(([id, t, s], i) => (
            <React.Fragment key={id}>
              {i > 0 && <span className="arrow">→</span>}
              <button onClick={() => go(id)}>
                {t}
                <small>{s}</small>
              </button>
            </React.Fragment>
          ))}
        </div>
        <p className="hint">
          Grafovska sličnost predstavlja signal za dodatnu analizu, ne potvrđeni
          napad.
        </p>
      </Panel>
    </>
  );
}

export function DataPage({
  data,
  result,
  config,
  mask,
  masked,
  maskRaw,
  onData,
  onApply,
  busy,
  onError,
  perform,
}) {
  const [pending, setPending] = useState(null),
    [year, setYear] = useState(2000),
    [offset, setOffset] = useState(0),
    [filter, setFilter] = useState("all"),
    [query, setQuery] = useState(""),
    [page, setPage] = useState(0),
    [selected, setSelected] = useState(null);
  useEffect(() => {
    setPage(0);
    setSelected(null);
  }, [data, filter, query]);
  const rows = useMemo(
    () =>
      data.rows.filter(
        (r) =>
          (filter === "all" || r.kind === filter) &&
          (!query ||
            (masked ? maskRaw(r.raw) : r.raw)
              .toLowerCase()
              .includes(query.toLowerCase())),
      ),
    [data, filter, query, masked, maskRaw],
  );
  async function local() {
    try {
      const file = await api("local-log");
      setPending({ ...file, format: "log" });
      setSelected(null);
    } catch (e) {
      onError(e.message);
    }
  }
  async function choose(file) {
    try {
      if (!file) return;
      if (file.size > 10_000_000) throw Error("Datoteka prelazi 10 MB.");
      if (!/\.(log|csv)$/i.test(file.name))
        throw Error("Odaberite .log ili .csv datoteku.");
      setPending({
        name: file.name,
        raw: await file.text(),
        format: file.name.toLowerCase().endsWith(".csv") ? "csv" : "log",
      });
    } catch (e) {
      onError(e.message);
    }
  }
  async function clean() {
    if (pending)
      await perform(async () => {
        const d = await api("parse", {
          ...pending,
          year,
          offsetMinutes: offset,
        });
        await onData(d);
        setPending(null);
      });
  }
  function exportCSV() {
    const events = data.events.map((e) =>
      masked
        ? { ...e, ip_address: mask(e.ip_address), username: mask(e.username) }
        : e,
    );
    download(
      masked ? "cleaned_pseudonyms.csv" : "cleaned_auth_events.csv",
      csvText(events, [
        "timestamp",
        "ip_address",
        "username",
        "login_status",
        "event_count",
        "source_line",
      ]),
      "text/csv;charset=utf-8",
    );
  }
  const s = data.stats;
  return (
    <>
      <Head
        title="Priprema podataka"
        description="Od eksplicitnih SSH autentifikacijskih poruka do normaliziranih događaja. Prateći zapisi ne broje se dvaput."
      >
        <button onClick={local} disabled={busy}>
          Lokalni OpenSSH
        </button>
        <label className="file-button">
          Učitaj .log / .csv
          <input
            type="file"
            accept=".log,.csv"
            onChange={(e) => choose(e.target.files[0])}
          />
        </label>
      </Head>
      {pending && (
        <Panel title={`Spremno za obradu: ${pending.name}`} body>
          <div className="inline-fields">
            <Field
              label="Pretpostavljena godina"
              min={1900}
              max={2100}
              value={year}
              onChange={setYear}
            />
            <Field
              label="UTC pomak (min)"
              min={-840}
              max={840}
              value={offset}
              onChange={setOffset}
            />
            <button className="primary" onClick={clean} disabled={busy}>
              Očisti podatke
            </button>
            <button onClick={() => setPending(null)}>Odustani</button>
          </div>
          <p className="hint">
            Godina i vremenska zona za syslog određuju se konfiguracijom. CSV
            mora imati eksplicitnu zonu.
          </p>
          <pre className="raw-preview">
            {masked
              ? "Pseudonimizacija se primjenjuje nakon parsiranja. Sirovi preview je skriven."
              : pending.raw.split(/\r?\n/).slice(0, 8).join("\n")}
          </pre>
        </Panel>
      )}
      <Metrics
        items={[
          ["Sirovi redovi", fmt(s.raw)],
          ["Prihvaćeni zapisi", fmt(s.accepted)],
          ["Servisni redovi", fmt(s.service)],
          ["Neprepoznati", fmt(s.unrecognized)],
          ["Neuspjeli pokušaji", fmt(s.failed), "Uz multiplicitet"],
          ["Uspješne prijave", fmt(s.success)],
          ["IP adrese", s.ips],
          ["Računi", s.accounts],
        ]}
      />
      {data.assumptions && (
        <p className="notice">
          Godina {data.assumptions.year}, UTC pomak{" "}
          {data.assumptions.offsetMinutes} min. {data.assumptions.source}
        </p>
      )}
      <div className="cols">
        <Panel
          title="Sirovi i obrađeni redovi"
          note={`${rows.length} redova`}
          body
        >
          <div className="inline-fields">
            <Select
              label="Klasifikacija"
              value={filter}
              onChange={setFilter}
              values={[
                ["all", "Sve"],
                ["failed", "Neuspjelo"],
                ["success", "Uspjelo"],
                ["service", "Servisno"],
                ["unrecognized", "Neprepoznato"],
              ]}
            />
            <Field
              label="Pretraga"
              type="text"
              value={query}
              onChange={setQuery}
            />
          </div>
          <div className="table-scroll log-table">
            <table>
              <thead>
                <tr>
                  <th>Red</th>
                  <th>Vrsta</th>
                  <th>Poruka</th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(page * 20, page * 20 + 20).map((r) => (
                  <tr
                    key={r.line}
                    className={selected?.line === r.line ? "selected-row" : ""}
                    onClick={() => setSelected(r)}
                    tabIndex={0}
                    onKeyDown={(e) => e.key === "Enter" && setSelected(r)}
                  >
                    <td>{r.line}</td>
                    <td>{r.kind}</td>
                    <td className="mono">
                      {masked
                        ? r.event
                          ? `${r.event.timestamp} · ${r.event.login_status} · ${mask(r.event.ip_address)} → ${mask(r.event.username)} × ${r.event.event_count}`
                          : "[Sirovi sadržaj skriven u režimu pseudonima]"
                        : r.raw}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!rows.length && <Empty />}
          <div className="step-controls">
            <button disabled={page === 0} onClick={() => setPage((x) => x - 1)}>
              Prethodna
            </button>
            <span>
              {page + 1} / {Math.max(1, Math.ceil(rows.length / 20))}
            </span>
            <button
              disabled={(page + 1) * 20 >= rows.length}
              onClick={() => setPage((x) => x + 1)}
            >
              Sljedeća
            </button>
            <button onClick={exportCSV} className="primary">
              Izvezi CSV{masked ? " (pseudonimi)" : ""}
            </button>
          </div>
        </Panel>
        <Panel title="Objašnjenje parsera" body>
          {selected ? (
            <>
              <Rows items={{ Red: selected.line, Vrsta: selected.kind }} />
              <p className="hint">{selected.note}</p>
              {selected.event && (
                <Rows
                  items={{
                    Vrijeme: selected.event.timestamp,
                    IP: mask(selected.event.ip_address),
                    Račun: mask(selected.event.username),
                    Ishod: selected.event.login_status,
                    Multiplicitet: selected.event.event_count,
                  }}
                />
              )}
            </>
          ) : (
            <>
              <p>
                Odaberi red iz tabele. U režimu pseudonima prikazan je
                normalizirani sažetak; isključi pseudonime za originalni red.
              </p>
              <p className="hint">
                Failed password i Accepted predstavljaju eksplicitne ishode. PAM
                i Invalid user se ne broje kao dodatni pokušaji. Zbirne poruke
                čuvaju multiplicitet na zabilježenom vremenu.
              </p>
            </>
          )}
        </Panel>
      </div>
      <div className="spacer" />
      <Timeline result={result} config={config} onApply={onApply} busy={busy} />
    </>
  );
}

const scenarios = [
  ["chain", "Tranzitivno povezivanje", "Trougao i slabi rep"],
  ["simple", "Jedna grupa", "Osnovni primjer"],
  ["multiple", "Više grupa", "Nezavisne komponente"],
  ["bridge", "Kohezivne grupe", "Most koji može preživjeti k-core"],
  ["popular", "Popularan račun", "Veliki broj kandidata"],
];
export function GeneratorPage({ loadPreset, busy }) {
  const [draft, setDraft] = useState({ ...randomPreset });
  const fields = [
    ["IP adrese", "ips", 1, 3000, 1],
    ["Računi", "accounts", 2, 10000, 1],
    ["Događaji", "events", 1, 50000, 1],
    ["Broj grupa", "groups", 0, 100, 1],
    ["Veličina grupe", "groupSize", 2, 100, 1],
    ["Preklapanje", "overlap", 0, 1, 0.1],
    ["Popularnost", "popularity", 0, 1, 0.1],
    ["Pozadina", "background", 0, 1, 0.1],
    ["Trajanje (s)", "duration", 1, 86400, 1],
    ["Random seed", "seed", 0, 4294967295, 1],
  ];
  return (
    <>
      <Head
        title="Sintetički scenariji"
        description="Kontrolisani offline zapisi s odvojenim oznakama grupa za provjeru algoritama."
      >
        <button
          className="primary"
          disabled={busy}
          onClick={() => loadPreset("presentation")}
        >
          Prezentacijski preset (36 IP)
        </button>
      </Head>
      <div className="three">
        {scenarios.map(([id, label, desc]) => (
          <div className="panel panel-body" key={id}>
            <h3>{label}</h3>
            <p className="hint">{desc}</p>
            <button disabled={busy} onClick={() => loadPreset(id)}>
              Učitaj scenario
            </button>
          </div>
        ))}
      </div>
      <div className="spacer" />
      <Panel title="Parametri random generatora" body>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadPreset("random", draft);
          }}
        >
          <div className="fields">
            {fields.map(([title, k, min, max, step]) => (
              <Field
                key={k}
                label={title}
                value={draft[k]}
                min={min}
                max={max}
                step={step}
                onChange={(v) => setDraft((s) => ({ ...s, [k]: v }))}
              />
            ))}
          </div>
          <p className="hint">
            Isti seed i parametri generišu identične događaje. Broj grupa se
            ograničava na broj raspoloživih IP adresa. Oznake se koriste samo za
            evaluaciju.
          </p>
          <button className="primary" disabled={busy}>
            Generiši i analiziraj
          </button>
        </form>
      </Panel>
    </>
  );
}

export function BipartitePage({ result, config, mask, onApply, busy }) {
  const [selection, setSelection] = useState(null);
  useEffect(() => setSelection(null), [result]);
  const active = useMemo(() => {
    if (selection?.kind !== "node") return [];
    const id = selection.value.id;
    return [
      id,
      ...result.bipartite.edges
        .filter((e) => e.source === id || e.target === id)
        .map((e) => (e.source === id ? e.target : e.source)),
    ];
  }, [selection, result]);
  return (
    <>
      <Head
        title="Bipartitni graf"
        description="IP adrese na lijevoj strani, ciljana korisnička imena na desnoj. Svaka grana predstavlja barem jedan relevantan neuspjeli događaj."
      />
      <Metrics
        items={[
          ["IP adrese", result.ids.length],
          ["Računi", result.accounts.length],
          ["Jedinstvene veze", result.bipartite.edges.length],
          ["Vremenski prozor", `${config.windowSeconds} s`],
        ]}
      />
      <div className="cols">
        <GraphPanel
          result={result}
          bipartite
          title="Graf autentifikacije"
          mask={mask}
          active={active}
          onSelect={(kind, value) => setSelection({ kind, value })}
        />
        <Panel title="Detalji odabira" body>
          <Inspector
            selection={selection}
            result={result}
            mask={mask}
            config={config}
          />
        </Panel>
      </div>
      <div className="spacer" />
      <Timeline result={result} config={config} onApply={onApply} busy={busy} />
    </>
  );
}

export function SimilarityPage({ result, config, mask, onApply, busy }) {
  const [selection, setSelection] = useState(null),
    [onlyCore, setOnlyCore] = useState(false);
  useEffect(() => setSelection(null), [result]);
  const active = useMemo(
    () =>
      selection?.kind === "node"
        ? [
            selection.value.id,
            ...result.edges
              .filter(
                (e) =>
                  e.source === selection.value.id ||
                  e.target === selection.value.id,
              )
              .map((e) =>
                e.source === selection.value.id ? e.target : e.source,
              ),
          ]
        : [],
    [result, selection],
  );
  return (
    <>
      <Head
        title="Graf sličnosti"
        description="Metode konstrukcije grafa i kriteriji grupisanja su nezavisni."
      />
      <Config config={config} onApply={onApply} busy={busy} />
      <Metrics
        items={[
          ["Čvorovi", result.ids.length],
          ["Grane", result.edges.length],
          ["Kandidatski parovi", fmt(result.counts.candidates)],
          ["Grupe", result.groups.length],
        ]}
      />
      <div className="cols">
        <GraphPanel
          title="Konačni graf IP adresa"
          result={result}
          mask={mask}
          active={active}
          removed={onlyCore ? result.removed : []}
          onSelect={(kind, value) => setSelection({ kind, value })}
          height="tall"
        />
        <div className="vertical">
          <Panel title="Inspektor" body>
            <Inspector
              selection={selection}
              result={result}
              config={config}
              mask={mask}
            />
            <div className="divider" />
            <label className="mask">
              <input
                type="checkbox"
                checked={onlyCore}
                onChange={(e) => setOnlyCore(e.target.checked)}
              />{" "}
              Priguši uklonjene k-core čvorove
            </label>
          </Panel>
          <Panel title="Operacije konstrukcije" body>
            <Rows
              items={{
                Metoda: methodNames[config.method],
                "Mogući parovi": fmt(result.counts.possible),
                Kandidati: fmt(result.counts.candidates),
                Verifikacije: fmt(result.counts.verifications),
                "Posting updates": fmt(result.counts.postingUpdates),
                "Vrijeme (ms, trace može biti uključen)": fmt(
                  result.runtime,
                  3,
                ),
              }}
            />
            <p className="hint">
              Za rezultate bez instrumentacije koristi Eksperimente.
            </p>
          </Panel>
        </div>
      </div>
    </>
  );
}

export function GroupsPage({ result, config, mask }) {
  const [groupId, setGroupId] = useState(null),
    [focus, setFocus] = useState(false),
    [compare, setCompare] = useState(false);
  useEffect(() => setGroupId(null), [result]);
  const g = result.groups.find((g) => g.id === groupId);
  const subset = useMemo(() => (focus && g ? g.members : null), [focus, g]);
  const m = result.metrics;
  return (
    <>
      <Head
        title="Detekcija grupa"
        description="Strukturni nalaz prema zadanim kriterijima, ne dokaz da se dogodio napad."
      >
        <button
          onClick={() => setCompare((v) => !v)}
          className={compare ? "selected" : "secondary"}
        >
          {compare ? "Sakrij poređenje" : "Prije / poslije k-core"}
        </button>
      </Head>
      <Metrics
        items={[
          ["Grupe", result.groups.length],
          [
            "Izdvojene IP adrese",
            new Set(result.groups.flatMap((g) => g.members)).size,
          ],
          ["k-core uklonjeno", result.removed.length],
          ["F1 (sintetički)", m ? pct(m.f1) : "Nedostupno"],
        ]}
      />
      <div className="cols">
        <div className="vertical">
          <GraphPanel
            result={result}
            title="Pronađene grupe"
            subset={subset}
            mask={mask}
            active={g?.members || []}
            removed={config.groupMethod === "kcore" ? result.removed : []}
            onSelect={(kind, o) => {
              if (kind === "node")
                setGroupId(
                  result.groups.find((x) => x.members.includes(o.id))?.id ||
                    null,
                );
            }}
          />
          {compare && (
            <div className="equal cols">
              <GraphPanel
                result={result}
                title="Prije k-core"
                mask={mask}
                groups={false}
                height="compact"
              />
              <GraphPanel
                result={result}
                title={`Nakon k = ${config.k} (prigušeni uklonjeni)`}
                mask={mask}
                removed={result.removed}
                height="compact"
              />
            </div>
          )}
        </div>
        <div className="vertical">
          <Panel title="Lista grupa" body>
            {result.groups.length ? (
              result.groups.map((x) => (
                <button
                  key={x.id}
                  className={"group-card " + (g?.id === x.id ? "selected" : "")}
                  onClick={() => setGroupId(x.id)}
                >
                  <strong>Grupa {x.id}</strong>
                  <small>
                    {x.members.length} IP · {x.edges} unutrašnjih grana ·
                    gustina {pct(x.density)}
                  </small>
                </button>
              ))
            ) : (
              <Empty>Nijedna grupa nije zadovoljila kriterije.</Empty>
            )}
            <label className="mask">
              <input
                type="checkbox"
                checked={focus}
                onChange={(e) => setFocus(e.target.checked)}
              />{" "}
              Fokusiraj odabranu grupu
            </label>
            {g && (
              <>
                <h3>Grupa {g.id}</h3>
                <Rows
                  items={{
                    "Broj članova": g.members.length,
                    Gustina: pct(g.density),
                    "Unutrašnje grane": g.edges,
                    "Zajednički računi": g.shared.length,
                  }}
                />
                <Chips items={g.members} mask={mask} />
                <p className="hint">Računi zajednički svim članovima</p>
                <Chips items={g.shared} mask={mask} />
              </>
            )}
          </Panel>
          <Panel title="Kvalitet detekcije" body>
            {m ? (
              <>
                <Rows
                  items={{
                    Precision: pct(m.precision),
                    Recall: pct(m.recall),
                    "F1-score": pct(m.f1),
                    "False positive rate": pct(m.fpr),
                    TP: m.tp,
                    FP: m.fp,
                    FN: m.fn,
                    TN: m.tn,
                  }}
                />
                <p className="hint">
                  {m.matchingMethod}. Sintetičke oznake služe samo za
                  evaluaciju.
                </p>
              </>
            ) : (
              <Empty>Stvarni log nema potvrđene oznake grupa.</Empty>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}
