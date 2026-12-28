import React, { useEffect, useMemo, useRef, useState } from "react";
import { GraphView } from "./graph.js";

export const fmt = (n, d = 0) =>
  Number.isFinite(n)
    ? n.toLocaleString("bs-BA", { maximumFractionDigits: d })
    : "—";
export const pct = (n) => (Number.isFinite(n) ? fmt(n * 100, 1) + "%" : "—");
export const methodNames = {
  naive: "Naive Join",
  indexed: "Inverted Index",
  prefix: "Prefix Filtering",
  bfs: "BFS",
  dsu: "Union-Find",
  kcore: "K-Core + BFS",
};
export const defaults = {
  windowSeconds: 300,
  method: "indexed",
  threshold: 0.5,
  minCommon: 2,
  k: 2,
  minGroup: 3,
  groupMethod: "kcore",
  limit: 5,
  positional: true,
  trace: true,
  weighted: false,
};
export const randomPreset = {
  scenario: "random",
  ips: 36,
  accounts: 120,
  events: 900,
  groups: 3,
  groupSize: 5,
  overlap: 1,
  popularity: 0.1,
  background: 0.1,
  duration: 240,
  seed: 42,
};
export async function api(route, body, timeout = 200000) {
  const res = await fetch("/api/" + route, {
    ...(body === undefined
      ? {}
      : {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }),
    signal: AbortSignal.timeout(timeout),
  });
  const data = await res
    .json()
    .catch(() => ({ error: "Server nije vratio JSON." }));
  if (!res.ok)
    throw Error(
      data.error ||
        (Array.isArray(data.detail)
          ? data.detail.map((x) => x.loc?.join(".") + ": " + x.msg).join("; ")
          : data.detail) ||
        `HTTP ${res.status}`,
    );
  return data;
}
export function Head({ title, description, children }) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      <div className="header-actions">{children}</div>
    </div>
  );
}
export function Panel({ title, note, children, body = false, className = "" }) {
  return (
    <section className={"panel " + className}>
      <div className="panel-title">
        <h2>{title}</h2>
        {note && <small>{note}</small>}
      </div>
      {body ? <div className="panel-body">{children}</div> : children}
    </section>
  );
}
export function Metrics({ items }) {
  return (
    <div className="metrics">
      {items.map(([label, value, note, color]) => (
        <div className={"metric " + (color || "")} key={label}>
          <small>{label}</small>
          <strong>{value ?? "—"}</strong>
          {note && <em>{note}</em>}
        </div>
      ))}
    </div>
  );
}
export function Rows({ items }) {
  return (
    <div className="rows">
      {Object.entries(items).map(([label, v]) => (
        <div key={label} className="row">
          <span>{label}</span>
          <strong>{v ?? "—"}</strong>
        </div>
      ))}
    </div>
  );
}
export function Chips({ items, mask = (x) => x }) {
  return (
    <div>
      {items?.length ? (
        items.map((x) => (
          <span className="chip" key={x}>
            {mask(x)}
          </span>
        ))
      ) : (
        <span className="muted">—</span>
      )}
    </div>
  );
}
export function Field({
  label,
  value,
  onChange,
  min = 0,
  max = 1000000,
  step = 1,
  type = "number",
}) {
  return (
    <label className="field">
      {label}
      <input
        type={type}
        value={value ?? ""}
        min={min}
        max={max}
        step={step}
        onChange={(e) =>
          onChange(
            type === "number"
              ? e.target.value === ""
                ? ""
                : Number(e.target.value)
              : e.target.value,
          )
        }
      />
    </label>
  );
}
export function Select({ label, value, onChange, values }) {
  return (
    <label className="field">
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {values.map(([id, name]) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}
export function Empty({ children = "Nema relevantnih podataka." }) {
  return <div className="empty">{children}</div>;
}
export function Bars({ items, unit = "", limit = 40 }) {
  const shown = items.slice(0, limit),
    max = Math.max(0, ...shown.map((x) => x.value || 0)) || 1;
  return (
    <div className="bars">
      {shown.length ? (
        shown.map((x, i) => (
          <div className="bar-row" key={i}>
            <span title={x.label}>{x.label}</span>
            <div className="bar-track">
              <div
                className={"bar-fill " + (x.warn ? "warn" : "")}
                style={{ width: `${(100 * (x.value ?? 0)) / max}%` }}
              />
            </div>
            <span className="bar-number">
              {fmt(x.value, 3)}
              {x.value != null ? unit : ""}
            </span>
          </div>
        ))
      ) : (
        <Empty />
      )}
      {shown.length < items.length && (
        <p className="hint">
          Prikaz {shown.length} od {items.length} vrijednosti.
        </p>
      )}
    </div>
  );
}
export function download(name, content, type = "application/json") {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function csvText(rows, keys) {
  const cell = (v) => '"' + String(v ?? "").replaceAll('"', '""') + '"';
  return [
    keys.join(","),
    ...rows.map((row) =>
      keys
        .map((k) =>
          cell(Array.isArray(row[k]) ? JSON.stringify(row[k]) : row[k]),
        )
        .join(","),
    ),
  ].join("\n");
}

const cytoscapeLoaders = import.meta.glob(
  "../node_modules/cytoscape/dist/cytoscape.esm.mjs",
);
const cyLoader = Object.values(cytoscapeLoaders)[0];
const palette = [
  "#f4b36c",
  "#78d7be",
  "#b7a5ff",
  "#8ab8f9",
  "#f8a3bc",
  "#c5db7f",
];
export function Graph({
  nodes = [],
  edges = [],
  groups = [],
  layout = "network",
  mask = (x) => x,
  onSelect = () => {},
  active = [],
  removed = [],
  visibleEdges = null,
  degree = null,
  height = "normal",
  label = "",
}) {
  const host = useRef(null),
    view = useRef(null),
    cy = useRef(null),
    callbacks = useRef({ mask, onSelect }),
    [renderer, setRenderer] = useState("Canvas");
  callbacks.current = { mask, onSelect };
  const graphData = useMemo(
    () => ({ nodes, edges, groups }),
    [nodes, edges, groups],
  );
  useEffect(() => {
    const el = host.current;
    let disposed = false;
    let fallback;
    function makeCanvas() {
      if (disposed) return;
      el.replaceChildren();
      fallback = new GraphView(el, {
        nodes,
        edges,
        groups,
        layout,
        label: (x) => callbacks.current.mask(x),
        onSelect: (k, o) => callbacks.current.onSelect(k, o),
        widthLabel: label,
      });
      view.current = fallback;
      setRenderer("Canvas");
      fallback.setState({ active, removed, visibleEdges, degree });
    }
    if (!cyLoader) makeCanvas();
    else
      cyLoader()
        .then((module) => {
          if (disposed) return;
          el.replaceChildren();
          const color = new Map();
          groups.forEach((g, i) =>
            g.members.forEach((v) => color.set(v, palette[i % palette.length])),
          );
          const positions = {};
          if (layout === "bipartite")
            for (const type of ["ip", "user"])
              nodes
                .filter((n) => n.type === type)
                .forEach(
                  (n, i) =>
                    (positions[n.id] = {
                      x: type === "ip" ? 100 : 550,
                      y: 80 + i * 48,
                    }),
                );
          const instance = module.default({
            container: el,
            elements: [
              ...nodes.map((n) => ({
                data: {
                  ...n,
                  label: callbacks.current.mask(n.label ?? n.id),
                  color:
                    color.get(n.id) ||
                    (n.type === "user" ? "#55d2c2" : "#73aaff"),
                },
                position: positions[n.id],
              })),
              ...edges.map((e, i) => ({ data: { ...e, id: "edge:" + i } })),
            ],
            layout:
              layout === "bipartite"
                ? { name: "preset", fit: true, padding: 35 }
                : {
                    name: "cose",
                    animate: false,
                    randomize: false,
                    padding: 35,
                  },
            style: [
              {
                selector: "node",
                style: {
                  "background-color": "data(color)",
                  label: "data(label)",
                  "font-size": 11,
                  color: "#dbe6f4",
                  "text-valign": "bottom",
                  "text-margin-y": 5,
                  width: 22,
                  height: 22,
                },
              },
              {
                selector: "edge",
                style: {
                  width: 1.4,
                  "line-color": "#58748c",
                  "curve-style": "straight",
                  opacity: 0.7,
                },
              },
              {
                selector: ".active",
                style: { "border-color": "#f6d471", "border-width": 3 },
              },
              { selector: ".removed", style: { opacity: 0.22 } },
              { selector: ".hidden-edge", style: { display: "none" } },
            ],
          });
          instance.on("tap", "node", (e) =>
            callbacks.current.onSelect("node", e.target.data()),
          );
          instance.on("tap", "edge", (e) =>
            callbacks.current.onSelect("edge", e.target.data()),
          );
          cy.current = instance;
          setRenderer("Cytoscape.js");
        })
        .catch(makeCanvas);
    return () => {
      disposed = true;
      fallback?.dispose();
      cy.current?.destroy();
      cy.current = null;
      view.current = null;
      el.replaceChildren();
    };
  }, [graphData, layout, label]);
  useEffect(() => {
    view.current?.setState({ active, removed, visibleEdges, degree });
    const c = cy.current;
    if (c) {
      c.nodes().forEach((n) => {
        n.toggleClass("active", active.includes(n.id()));
        n.toggleClass("removed", removed.includes(n.id()));
        n.data(
          "label",
          degree?.[n.id()] !== undefined
            ? String(degree[n.id()])
            : mask(nodes.find((x) => x.id === n.id())?.label ?? n.id()),
        );
      });
      c.edges().forEach((e) => {
        const [a, b] = [e.source().id(), e.target().id()].sort();
        e.toggleClass(
          "hidden-edge",
          !!visibleEdges && !visibleEdges.has(JSON.stringify([a, b])),
        );
        e.toggleClass("removed", removed.includes(a) || removed.includes(b));
      });
    }
  }, [active, removed, visibleEdges, degree, mask, renderer, nodes]);
  return (
    <>
      <div
        ref={host}
        className={"graph-shell " + (height === "normal" ? "" : height)}
        aria-label="Interaktivni graf"
      />
      {renderer === "Cytoscape.js" && (
        <div className="step-controls">
          <button onClick={() => cy.current?.fit(undefined, 35)}>
            Prilagodi
          </button>
          <button
            onClick={() => cy.current?.zoom((cy.current.zoom() || 1) * 1.2)}
          >
            +
          </button>
          <button
            onClick={() => cy.current?.zoom((cy.current.zoom() || 1) / 1.2)}
          >
            −
          </button>
        </div>
      )}
      <div className="legend">
        <span>
          <i className="label-blue" />
          IP adresa
        </span>
        <span>
          <i className="label-teal" />
          Račun / grupa
        </span>
        <span>
          <i className="label-orange" />
          Izdvojena grupa
        </span>
        <span>
          <i className="label-muted" />
          Uklonjeno
        </span>
        <span className="graph-meta">
          {nodes.length} čvorova · {edges.length} grana · {renderer}
          {label ? " · " + label : ""}
        </span>
      </div>
    </>
  );
}

export function graphSubset(
  result,
  bipartite = false,
  subset = null,
  limit = 90,
) {
  const nodes = bipartite
    ? result.bipartite.nodes
    : result.ids.map((id) => ({ id, type: "ip" }));
  const sourceEdges = bipartite ? result.bipartite.edges : result.edges;
  let keep = subset ? nodes.filter((n) => subset.includes(n.id)) : nodes;
  if (bipartite && keep.length > limit) {
    const ips = keep
      .filter((n) => n.type === "ip")
      .slice(0, Math.floor(limit / 2));
    const ipSet = new Set(ips.map((n) => n.id));
    const users = new Set(
      sourceEdges.filter((e) => ipSet.has(e.source)).map((e) => e.target),
    );
    keep = [
      ...ips,
      ...keep.filter((n) => users.has(n.id)).slice(0, limit - ips.length),
    ];
  } else keep = keep.slice(0, limit);
  const chosen = new Set(keep.map((n) => n.id));
  return {
    nodes: keep,
    edges: sourceEdges.filter(
      (e) => chosen.has(e.source) && chosen.has(e.target),
    ),
    label:
      keep.length < nodes.length ? `Prikaz ${keep.length}/${nodes.length}` : "",
  };
}

export function GraphPanel({
  result,
  title,
  bipartite = false,
  subset,
  mask,
  onSelect,
  groups = true,
  height,
  active,
  removed,
  visibleEdges,
  degree,
}) {
  const graph = useMemo(
    () => graphSubset(result, bipartite, subset),
    [result, bipartite, subset],
  );
  return (
    <Panel title={title} note={bipartite ? "IP ↔ korisnički račun" : "IP ↔ IP"}>
      <Graph
        {...graph}
        groups={groups && !bipartite ? result.groups : EMPTY}
        layout={bipartite ? "bipartite" : "network"}
        mask={mask}
        onSelect={onSelect}
        active={active}
        removed={removed}
        visibleEdges={visibleEdges}
        degree={degree}
        height={height}
      />
    </Panel>
  );
}
const EMPTY = [];
export function Inspector({ selection, result, mask, config }) {
  if (!selection) return <Empty>Klikni čvor ili granu da vidiš detalje.</Empty>;
  const { kind, value: o } = selection;
  if (kind === "edge") {
    const src = o.source.replace(/^ip:/, ""),
      dst = o.target.replace(/^user:/, "");
    return (
      <>
        <h3>
          {mask(src)} ↔ {mask(dst)}
        </h3>
        {o.similarity === undefined ? (
          <Rows
            items={{ "Tip veze": "IP → ciljani korisnik", Račun: mask(dst) }}
          />
        ) : (
          <>
            <Rows
              items={{
                Presjek: o.common,
                Unija: o.union,
                Jaccard: fmt(o.similarity, 3),
                Prag: config.threshold,
                "Min. zajedničkih": config.minCommon,
              }}
            />
            <p className="hint">Zajednički ciljani računi</p>
            <Chips
              items={(result.sets[src] || []).filter((x) =>
                result.sets[dst]?.includes(x),
              )}
              mask={mask}
            />
          </>
        )}
      </>
    );
  }
  const id = o.id.replace(/^(?:ip|user):/, "");
  if (o.type === "user") {
    const connected = result.ids.filter((v) => result.sets[v].includes(id));
    return (
      <>
        <h3>{mask(id)}</h3>
        <Rows
          items={{ Tip: "Ciljano korisničko ime", Stepen: connected.length }}
        />
        <Chips items={connected} mask={mask} />
      </>
    );
  }
  const group = result.groups.find((g) => g.members.includes(id));
  return (
    <>
      <h3>{mask(id)}</h3>
      <Rows
        items={{
          Tip: "IP adresa",
          "Broj računâ": result.sets[id]?.length || 0,
          "Core number": result.coreNumbers[id],
          Grupa: group ? "G" + group.id : "—",
          "Neuspjeli pokušaji": result.baseline.counts[id] || 0,
        }}
      />
      <p className="hint">Ciljana korisnička imena</p>
      <Chips items={result.sets[id]} mask={mask} />
    </>
  );
}

export function Timeline({ result, config, onApply, busy }) {
  const [seconds, setSeconds] = useState(config.windowSeconds);
  useEffect(() => setSeconds(config.windowSeconds), [config.windowSeconds]);
  const ws = result.windows,
    max = Math.max(1, ...ws.map((w) => w.failed));
  return (
    <Panel title="Vremenski prozori" body>
      <div className="inline-fields">
        <Field
          label="Dužina prozora (s)"
          value={seconds}
          onChange={setSeconds}
          min={1}
          max={604800}
        />
        <button
          disabled={busy}
          onClick={() => onApply({ windowSeconds: seconds, windowStart: null })}
        >
          Podijeli
        </button>
      </div>
      <div className="timeline">
        {ws.map((w) => (
          <button
            key={w.start}
            title={`${w.start} — ${w.failed} neuspjelih`}
            aria-label={`${w.start}, ${w.failed} neuspjelih`}
            className={
              "timebar " +
              (w.start === result.activeWindow?.start ? "active" : "")
            }
            style={{ height: Math.max(6, (100 * w.failed) / max) + "%" }}
            disabled={busy}
            onClick={() => onApply({ windowStart: w.start })}
          />
        ))}
      </div>
      <div className="timeline-label">
        <span>{ws[0]?.start?.slice(0, 19) || "—"} UTC</span>
        <span>{ws.length} prozora</span>
        <span>{ws.at(-1)?.end?.slice(0, 19) || "—"} UTC</span>
      </div>
      <p className="hint">
        Odabran: {result.activeWindow?.start?.slice(0, 19) || "—"} ·{" "}
        {ws.find((w) => w.start === result.activeWindow?.start)?.failed || 0}{" "}
        neuspjelih pokušaja (uz multiplicitet)
      </p>
    </Panel>
  );
}

export function Config({ config, onApply, busy, includeGroup = true }) {
  const [draft, setDraft] = useState(config);
  useEffect(() => setDraft(config), [config]);
  const update = (k) => (v) => setDraft((s) => ({ ...s, [k]: v }));
  return (
    <form
      className="panel panel-body config-form"
      onSubmit={(e) => {
        e.preventDefault();
        onApply(draft);
      }}
    >
      <div className="controls">
        <Select
          label="Konstrukcija"
          values={Object.entries(methodNames).slice(0, 3)}
          value={draft.method}
          onChange={update("method")}
        />
        <Field
          label="Jaccard prag"
          value={draft.threshold}
          onChange={update("threshold")}
          min={0.01}
          max={1}
          step={0.01}
        />
        <Field
          label="Min. zajedničkih"
          value={draft.minCommon}
          onChange={update("minCommon")}
          min={1}
          max={10000}
        />
        {includeGroup && (
          <>
            <Select
              label="Grupisanje"
              values={["kcore", "bfs", "dsu"].map((k) => [k, methodNames[k]])}
              value={draft.groupMethod}
              onChange={update("groupMethod")}
            />
            <Field
              label="k"
              value={draft.k}
              onChange={update("k")}
              min={0}
              max={3000}
            />
            <Field
              label="Min. grupa"
              value={draft.minGroup}
              onChange={update("minGroup")}
              min={1}
              max={3000}
            />
          </>
        )}
        <button className="primary" disabled={busy}>
          {busy ? "Računam…" : "Primijeni"}
        </button>
      </div>
      {draft.method === "prefix" && (
        <label className="mask">
          <input
            type="checkbox"
            checked={draft.positional}
            onChange={(e) => update("positional")(e.target.checked)}
          />{" "}
          Positional filtering
        </label>
      )}
    </form>
  );
}
