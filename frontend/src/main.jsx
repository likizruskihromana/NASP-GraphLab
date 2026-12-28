import Phase from "./Phase.jsx";
import Study from "./Study.jsx";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  api,
  defaults,
  randomPreset,
  Head,
  Empty,
  Panel,
} from "./components.jsx";
import {
  Overview,
  DataPage,
  GeneratorPage,
  BipartitePage,
  SimilarityPage,
  GroupsPage,
} from "./pages.jsx";
import { LabPage } from "./Lab.jsx";
import { ArchitecturePage, DemoPage, BenchmarkPage } from "./Presentation.jsx";
import "./styles.css";
import "./enhancements.css";

const nav = [
  [
    "PRIPREMA",
    [
      ["overview", "Pregled", "⌂"],
      ["data", "Podaci", "≡"],
      ["generate", "Sintetički scenariji", "◫"],
    ],
  ],
  [
    "ANALIZA",
    [
      ["bipartite", "Bipartitni graf", "⇄"],
      ["lab", "Algoritamska laboratorija", "⌘"],
      ["graph", "Graf sličnosti", "◇"],
      ["groups", "Detekcija grupa", "◎"],
      ["bench", "Eksperimenti", "▤"],
    ],
  ],
  [
    "PREZENTACIJA",
    [
      ["phase", "Druga faza", "▶"],
      ["study", "Odbrana i rezultati", "▣"],
      ["architecture", "Sigurnosna arhitektura", "▥"],
      ["demo", "Vođena demonstracija", "▷"],
      ["literature", "Literatura", "□"],
    ],
  ],
];
const titles = Object.fromEntries(
  nav.flatMap(([, links]) => links.map(([id, name]) => [id, name])),
);
const referenceList = [
  [
    "Detecting Stealthy, Distributed SSH Brute-Forcing · M. Javed, V. Paxson · CCS 2013",
    "Definicija problema i distribuiranih pokušaja prijavljivanja.",
    "https://doi.org/10.1145/2508859.2516719",
  ],
  [
    "CopyCatch: Stopping Group Attacks by Spotting Lockstep Behavior in Social Networks · A. Beutel, W. Xu, V. Guruswami, C. Palow, C. Faloutsos · WWW 2013",
    "Vremenska bipartitna reprezentacija koordinisanog ponašanja.",
    "https://doi.org/10.1145/2488388.2488400",
  ],
  [
    "FRAUDAR: Bounding Graph Fraud in the Face of Camouflage · B. Hooi, H. A. Song, A. Beutel, N. Shah, K. Shin, C. Faloutsos · KDD 2016",
    "Inspiracija za greedy peeling; demonstracija nije potpuna reprodukcija.",
    "https://doi.org/10.1145/2939672.2939747",
  ],
  [
    "An Empirical Evaluation of Set Similarity Join Techniques · W. Mann, N. Augsten, P. Bouros · PVLDB 9(9), 2016",
    "Metodologija poređenja similarity join pristupa.",
    "https://doi.org/10.14778/2947618.2947620",
  ],
  [
    "Efficient Similarity Joins for Near Duplicate Detection · C. Xiao, W. Wang, X. Lin, J. X. Yu · WWW 2008",
    "Prefix i positional filtering; naša prilagođena egzaktna varijanta.",
    "https://doi.org/10.1145/1367497.1367516",
  ],
  [
    "Identifying Similar-Bicliques in Bipartite Graphs · K. Yao, L. Chang, J. X. Yu · The VLDB Journal 33, 2024",
    "Teorijski kontekst; mala iscrpna ilustracija, ne MSBE.",
    "https://doi.org/10.1007/s00778-023-00834-9",
  ],
  [
    "An O(m) Algorithm for Cores Decomposition of Networks · V. Batagelj, M. Zaveršnik · arXiv 2003",
    "Bucket-based core decomposition.",
    "https://arxiv.org/abs/cs/0310049",
  ],
];
function Literature() {
  return (
    <>
      <Head
        title="Naučna literatura"
        description="Odabrani radovi i njihova konkretna uloga u NASP projektu. Izvorni algoritmi i naše prilagodbe nisu isto."
      />
      <Panel title="Sedam odabranih radova">
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Rad</th>
                <th>Primjena u projektu</th>
              </tr>
            </thead>
            <tbody>
              {referenceList.map(([title, role, url]) => (
                <tr key={title}>
                  <td>
                    <a href={url} target="_blank" rel="noreferrer">
                      {title}
                    </a>
                  </td>
                  <td>{role}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="panel-body hint">
          Linkovi su bibliografski izvori; aplikacija ne kontaktira vanjske
          servise tokom analize.{" "}
        </div>
      </Panel>
    </>
  );
}

function loadSettings() {
  try {
    const a = JSON.parse(
      localStorage.getItem("graphlab-python-settings") || "{}",
    );
    return {
      config: { ...defaults, ...(a.config || {}), windowStart: null },
      preset: [
        "chain",
        "simple",
        "multiple",
        "bridge",
        "popular",
        "presentation",
      ].includes(a.preset)
        ? a.preset
        : "chain",
      masked: a.masked !== false,
    };
  } catch {
    return { config: { ...defaults }, preset: "chain", masked: true };
  }
}
function App() {
  const [settings] = useState(loadSettings),
    [config, setConfig] = useState(settings.config),
    [preset, setPreset] = useState(settings.preset),
    [masked, setMasked] = useState(settings.masked),
    [data, setDataset] = useState(null),
    [result, setResult] = useState(null),
    [page, setPage] = useState("overview"),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [health, setHealth] = useState(null);
  const maskMap = useMemo(() => {
    const ips = new Map(),
      users = new Map(),
      natural = (a, b) => a.localeCompare(b, undefined, { numeric: true });
    if (data) {
      [...new Set(data.events.map((e) => e.ip_address))]
        .sort(natural)
        .forEach((x, i) => ips.set(x, `IP-${String(i + 1).padStart(2, "0")}`));
      [...new Set(data.events.map((e) => e.username))]
        .sort(natural)
        .forEach((x, i) => users.set(x, `U${String(i + 1).padStart(2, "0")}`));
    }
    return { ips, users };
  }, [data]);
  const mask = useCallback(
    (id) => {
      if (typeof id !== "string") return id;
      const prefix = id.startsWith("ip:")
        ? "ip:"
        : id.startsWith("user:")
          ? "user:"
          : "";
      const key = prefix ? id.slice(prefix.length) : id;
      if (!masked) return key;
      return prefix === "ip:"
        ? maskMap.ips.get(key) || "IP-?"
        : prefix === "user:"
          ? maskMap.users.get(key) || "U?"
          : maskMap.ips.get(key) || maskMap.users.get(key) || key;
    },
    [maskMap, masked],
  );
  const maskRaw = useCallback(
    (raw) => {
      if (!masked) return raw;
      let text = String(raw);
      for (const [k, v] of [...maskMap.ips].sort(
        (a, b) => b[0].length - a[0].length,
      ))
        text = text.split(k).join(v);
      text = text.replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, "[IP]");
      text = text.replace(
        /(for (?:invalid user )?|Invalid user |invalid user |user=)([^\s\]]+)/g,
        (m, a, b) => a + (maskMap.users.get(b) || "[USER]"),
      );
      for (const [u, label] of maskMap.users) {
        if (/^[\w.-]+$/.test(u)) {
          const quoted = u.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
          text = text.replace(
            new RegExp("(?<![\\w.-])" + quoted + "(?![\\w.-])", "g"),
            label,
          );
        }
      }
      return text;
    },
    [maskMap, masked],
  );
  useEffect(() => {
    try {
      const { windowStart, ...stored } = config;
      localStorage.setItem(
        "graphlab-python-settings",
        JSON.stringify({ config: stored, preset, masked }),
      );
    } catch {}
  }, [config, preset, masked]);
  async function perform(fn) {
    setBusy(true);
    setError("");
    try {
      return await fn();
    } catch (e) {
      setError(e.message || String(e));
      return null;
    } finally {
      setBusy(false);
    }
  }
  async function commit(d, c) {
    const a = await api("analyze", { events: d.events, truth: d.truth, ...c });
    setDataset(d);
    setResult(a);
    setConfig({ ...c, windowStart: a.activeWindow?.start ?? null });
    return a;
  }
  async function onData(d) {
    return commit(d, { ...config, windowStart: null });
  }
  async function onApply(patch) {
    return perform(() => commit(data, { ...config, ...patch }));
  }
  async function loadPreset(id, parameters) {
    return perform(async () => {
      const c =
        id === "presentation"
          ? { ...defaults, threshold: 0.4 }
          : id === "chain"
            ? { ...defaults }
            : { ...config, windowStart: null };
      const d = await api(
        "generate",
        id === "presentation"
          ? randomPreset
          : id === "random"
            ? { ...parameters, scenario: "random" }
            : { scenario: id },
      );
      await commit(d, c);
      setPreset(id === "random" ? "chain" : id);
    });
  }
  async function init() {
    await perform(async () => {
      const h = await api("health");
      setHealth(h);
      const id = settings.preset;
      const d = await api(
        "generate",
        id === "presentation" ? randomPreset : { scenario: id },
      );
      await commit(d, { ...settings.config, windowStart: null });
    });
  }
  useEffect(() => {
    init();
  }, []);
  const props = {
    data,
    result,
    config,
    mask,
    maskRaw,
    masked,
    go: setPage,
    loadPreset,
    busy,
    onApply,
    onData,
    onError: setError,
    perform,
  };
  const pages = {
    phase: Phase,
    study: Study,
    overview: Overview,
    data: DataPage,
    generate: GeneratorPage,
    bipartite: BipartitePage,
    lab: LabPage,
    graph: SimilarityPage,
    groups: GroupsPage,
    bench: BenchmarkPage,
    architecture: ArchitecturePage,
    demo: DemoPage,
    literature: Literature,
  };
  const Page = pages[page];
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="mark">
            <i />
            <i />
            <i />
          </span>
          <div>
            <strong>GraphLab</strong>
            <small>ETF Sarajevo · NASP · Python</small>
          </div>
        </div>
        <nav>
          {nav.map(([section, links]) => (
            <React.Fragment key={section}>
              <div className="nav-label">{section}</div>
              {links.map(([id, name, icon]) => (
                <button
                  key={id}
                  title={name}
                  className={page === id ? "active" : ""}
                  onClick={() => setPage(id)}
                >
                  <span aria-hidden="true">{icon}</span>
                  {name}
                </button>
              ))}
            </React.Fragment>
          ))}
        </nav>
        <div className="side-bottom">
          <span className={"status-dot " + (!health ? "offline" : "")} />
          {health ? "Lokalni FastAPI" : "Nema veze sa serverom"}
          <small>
            {health
              ? `Python ${health.python} · v${health.version}`
              : "Pokreni backend na 8767"}
          </small>
        </div>
      </aside>
      <main>
        <header>
          <div className="crumb">
            <span>Radni prostor</span>
            <span>/</span>
            <b>{titles[page]}</b>
          </div>
          <div className="header-controls">
            {busy && (
              <span className="busy-indicator" role="status">
                Obrada…
              </span>
            )}
            <span className="dataset-name" title={data?.name}>
              {data?.name || "Nema dataseta"}
            </span>
            <label className="mask">
              <input
                type="checkbox"
                checked={masked}
                onChange={(e) => setMasked(e.target.checked)}
              />{" "}
              Pseudonimi
            </label>
            <button
              title="Vrati početne postavke"
              disabled={busy}
              onClick={() => loadPreset("chain")}
            >
              Reset
            </button>
            <button
              title="Cijeli ekran"
              onClick={() =>
                document.fullscreenElement
                  ? document.exitFullscreen()
                  : document.documentElement.requestFullscreen?.()
              }
            >
              ⛶
            </button>
          </div>
        </header>
        <section id="content">
          {error && (
            <div role="alert" className="notice warning error-strip">
              <span>{error}</span>
              <button onClick={() => setError("")}>Zatvori</button>
            </div>
          )}
          {result && data ? (
            <Page {...props} />
          ) : (
            <>
              <Head
                title="GraphLab"
                description="Python/FastAPI · lokalna grafovska laboratorija"
              />
              {busy ? (
                <Empty>Učitavanje lokalnog scenarija…</Empty>
              ) : (
                <Panel title="Provjera lokalnog servera" body>
                  <p>
                    Za pokretanje koristi start.ps1 i otvori
                    http://127.0.0.1:8767.
                  </p>
                  <button className="primary" onClick={init}>
                    Ponovo pokušaj
                  </button>
                </Panel>
              )}
            </>
          )}
        </section>
      </main>
    </div>
  );
}

createRoot(document.getElementById("root")).render(<App />);
