import React, { useState, useEffect } from "react";
import { api, defaults } from "./components.jsx";

const name = (id) =>
  id.startsWith("user:")
    ? id.slice(5)
    : "ABCD"[Number(id.split(".").pop()) - 1];
const fmt = (n) => n.toFixed(3).replace(".", ",");

function Peeling({ p, weighted, change }) {
  const [step, set] = useState(p.bestStep);
  const gone = new Set(p.steps.slice(0, step).map((s) => s.variables.removed));
  const left = p.vertices.filter((v) => !gone.has(v)).sort();
  const edges = p.edges.filter(
    (e) => !gone.has(e.source) && !gone.has(e.target),
  );
  const current = p.steps[step - 1]?.variables;
  return (
    <>
      <div className="study-controls">
        <button disabled={!step} onClick={() => set(step - 1)}>
          ← Vrati čvor
        </button>
        <button
          disabled={step === p.steps.length}
          onClick={() => set(step + 1)}
        >
          Ukloni čvor →
        </button>
        <button onClick={() => set(0)}>Početak</button>
        <button onClick={() => set(p.bestStep)}>Najbolji korak</button>
        <label>
          <input
            type="checkbox"
            checked={weighted}
            onChange={(e) => change(e.target.checked)}
          />{" "}
          Umanji težinu popularnih računa
        </label>
      </div>
      <small>
        Scenarij „Jedna grupa“ · korak {step} / {p.steps.length} ·{" "}
        {weighted ? "težina 1 / ln(frekvencija + 5)" : "sve težine su 1"}
      </small>
      <h2>
        Trenutna vrijednost {fmt(p.scores[step])} · najbolja {fmt(p.best)} u
        koraku {p.bestStep}
      </h2>
      <p>
        Uklanjamo čvor s najmanjom sumom težina susjednih grana. Nakon svakog
        koraka dijelimo težinu preostalih grana brojem preostalih čvorova.
      </p>
      <p>
        {current
          ? "Posljednji uklonjeni čvor je " +
            name(current.removed) +
            " s doprinosom " +
            fmt(current.contribution) +
            "."
          : "Na početku su svi čvorovi u grafu."}{" "}
        Preostalo je {edges.length} grana i {left.length} čvorova.
      </p>
      <p>
        Preostali čvorovi <b>{left.map(name).join(", ") || "∅"}</b>
      </p>
      <small>
        Greedy Peeling pamti najbolji podgraf duž ovog redoslijeda uklanjanja.
        Globalni optimum nije zagarantovan.
      </small>
    </>
  );
}
function Bicliques({ b, tau, change }) {
  return (
    <>
      <div className="study-controls">
        <label>
          Prag sličnosti
          <select value={tau} onChange={(e) => change(Number(e.target.value))}>
            <option value="0.5">0,50</option>
            <option value="0.8">0,80</option>
          </select>
        </label>
      </div>
      <p>
        Svaka adresa u grupi mora ciljati svaki račun s desne strane. Tražimo
        barem dvije adrese i dva računa. Svaki par adresa mora imati Jaccardovu
        sličnost od najmanje {fmt(tau)}.
      </p>
      <table>
        <thead>
          <tr>
            <th>Adrese</th>
            <th>Zajednički računi</th>
            <th>Grane</th>
          </tr>
        </thead>
        <tbody>
          {b.results.map((r) => (
            <tr key={r.left.join()}>
              <td>{r.left.map(name).join(", ")}</td>
              <td>{r.right.join(", ")}</td>
              <td>{r.left.length * r.right.length}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        Od {b.examined} skupova adresa prihvaćeno je {b.results.length}. Premalo
        zajedničkih računa ima {b.rejected.targets} skupova. Prag sličnosti ne
        zadovoljava {b.rejected.similarity}, a veći rezultat već obuhvata{" "}
        {b.rejected.contained}.
      </p>
      <small>
        Similar Bicliques · Iscrpna pretraga za najviše 12 adresa. Pri pragu
        0,80 ostaje samo par A i B jer C dijeli dvije od tri mete.
      </small>
    </>
  );
}
export default function Advanced({ peel = false }) {
  const [weighted, weight] = useState(false),
    [tau, threshold] = useState(0.5),
    [r, set] = useState(null),
    [error, fail] = useState("");
  useEffect(() => {
    let active = true;
    async function load() {
      const d = await api("generate", { scenario: "simple" });
      const result = await api("analyze", {
        ...defaults,
        events: d.events,
        truth: d.truth,
        weighted,
        threshold: tau,
      });
      if (active) set(result);
    }
    load().catch((e) => {
      if (active) fail(e.message);
    });
    return () => {
      active = false;
    };
  }, [weighted, tau]);
  if (error) return <p role="alert">{error}</p>;
  if (!r) return <p>Priprema primjera…</p>;
  return (
    <section className="advanced">
      {peel ? (
        <Peeling
          p={r.peeling}
          weighted={weighted}
          change={(v) => {
            set(null);
            weight(v);
          }}
        />
      ) : (
        <Bicliques
          b={r.bicliques}
          tau={tau}
          change={(v) => {
            set(null);
            threshold(v);
          }}
        />
      )}
    </section>
  );
}
