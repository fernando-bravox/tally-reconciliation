"use client";
import AccountGate from "./account.jsx";
import React, { useState, useEffect } from "react";
import { LanguageProvider, Languages, useLocale } from "./locale.jsx";
import { seed, apply } from "../projects/domain.js";
import { Columns3 as Logo } from "lucide-react";
function exportCsv(rows) {
  const cell = (x) => {
    let v = String(x);
    if (typeof x === "string" && /^\s*[=+@-]/.test(v)) v = "'" + v;
    return '"' + v.replaceAll('"', '""') + '"';
  };
  const blob = new Blob(
    ["\ufeff" + rows.map((row) => row.map(cell).join(",")).join("\r\n")],
    { type: "text/csv;charset=utf-8" },
  );
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "tally" + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function Workspace({ i, school, setSchool, offline }) {
  const { t, lang } = useLocale();
  const [s, set] = useState(null),
    [busy, lock] = useState(false),
    [msg, note] = useState("");
  async function act(action) {
    lock(true);
    note("");
    try {
      const command = action && { ...action, version: s.version };
      let result;
      if (offline) {
        const key = "tally-reconciliation-" + school;
        const current = JSON.parse(localStorage.getItem(key)) || seed(school);
        result = command ? apply(current, command) : current;
        localStorage.setItem(key, JSON.stringify(result));
      } else {
        const res = await fetch("/api/workspace", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ school, action: command }),
        });
        result = await res.json();
        if (!res.ok) throw Error(result.error);
      }
      set(result);
      if (action) note("Saved successfully");
      return true;
    } catch (e) {
      note(e.message);
      return false;
    } finally {
      lock(false);
    }
  }
  useEffect(() => {
    act();
  }, []);

  const L = (en, es) => (lang === "es" ? es : en);
  const money = (n) =>
    new Intl.NumberFormat(lang === "es" ? "es-EC" : "en-US", {
      style: "currency",
      currency: "USD",
    }).format(n / 100);
  const [editing, edit] = useState(null),
    [query, search] = useState(""),
    [tab, select] = useState("all");
  const contains = (v) => v.toLowerCase().includes(query.toLowerCase().trim());
  async function remove(row) {
    if (
      confirm(L("Delete this record?", "¿Eliminar este registro?")) &&
      (await act({ type: "delete", id: row.id }))
    )
      edit(null);
  }
  function tools(row, canDelete = true) {
    return (
      <div className="tools">
        <button className="lite edit" onClick={() => edit(row)}>
          {L("Edit", "Editar")}
        </button>
        {canDelete && (
          <button className="danger" onClick={() => remove(row)}>
            {L("Delete", "Eliminar")}
          </button>
        )}
      </div>
    );
  }
  function submit(type, extra = {}, after = () => {}) {
    return async (e) => {
      e.preventDefault();
      const f = e.currentTarget,
        v = Object.fromEntries(new FormData(f));
      if (v.amount) v.amount = Math.round(Number(v.amount) * 100);
      if (await act({ ...v, ...extra, type })) {
        f.reset();
        after();
      }
    };
  }
  const entry = (
    <input
      aria-label={L("Description", "Descripción")}
      name="label"
      required
      maxLength={70}
      pattern=".*\S.*"
      defaultValue={editing?.label}
      placeholder={L("Batch name", "Nombre del lote")}
    />
  );
  const amount = (
    <input
      name="amount"
      aria-label={L("Amount in USD", "Monto en USD")}
      type="number"
      required
      min="0.01"
      max="10000"
      step=".01"
      placeholder="USD 0.00"
      defaultValue={editing?.amount / 100 || ""}
    />
  );
  const cancel = editing && (
    <button type="button" className="lite" onClick={() => edit(null)}>
      {L("Cancel", "Cancelar")}
    </button>
  );
  const editor = submit(
    editing ? "update" : "create",
    { id: editing?.id },
    () => edit(null),
  );
  const find = (
    <input
      type="search"
      aria-label={L("Search", "Buscar")}
      value={query}
      placeholder={L("Search…", "Buscar…")}
      onChange={(e) => search(e.target.value)}
    />
  );
  const empty = <p>{L("No records found", "Sin registros")}</p>;
  const brand = (
    <b className="brand">
      <Logo />
      Tally
    </b>
  );
  const nav = (
    <header>
      {brand}
      <a href="https://fernando-bravox.github.io/fernando-bravox/">
        {L("Portfolio", "Portafolio")} ↗
      </a>
      <Languages />
      <select
        aria-label={L("Workspace", "Espacio")}
        value={school}
        disabled={busy}
        onChange={(e) => setSchool(e.target.value)}
      >
        <option value="oak">USD • 01</option>
        <option value="bay">USD • 02</option>
      </select>
    </header>
  );
  const status = (
    <div role="status">
      {t(busy ? "Syncing…" : msg)}
      {msg && msg !== "Saved successfully" && (
        <button onClick={() => act()}>{t("Refresh")}</button>
      )}
    </div>
  );
  if (!s)
    return (
      <>
        {nav}
        {status}
      </>
    );
  const csv = (rows) => (
    <button className="lite" onClick={() => exportCsv(rows)}>
      {t("Export CSV")} ↓
    </button>
  );
  const footer = (
    <footer>
      {L("Sample records", "Datos de ejemplo")} ·{" "}
      {offline
        ? L("Saved on this device", "Guardado en este dispositivo")
        : "PostgreSQL"}
    </footer>
  );
  const batches = s.batches || [],
    matched = s.report.filter((x) => x.status === "Matched").length;
  const rows = s.report.filter(
    (x) =>
      (tab === "all" || x.status !== "Matched") &&
      contains(x.id + " " + t(x.status)),
  );
  const ledger = s.bills
    .map((x) => String(x.id).padStart(4, "0") + "," + x.amount)
    .join("\n");
  return (
    <>
      {nav}
      {status}
      <fieldset disabled={busy}>
        <div className="bar">
          <h1>{L("Settlement desk", "Conciliación")}</h1>
          {csv([
            ["ID", t("Expected"), L("Received", "Recibido"), t("Status")],
            ...rows.map((x) => [
              x.id,
              x.expected ?? "",
              x.values.join("|"),
              t(x.status),
            ]),
          ])}
        </div>
        <div className="grid">
          <article>
            <div className="bar">
              <h2>{L("Current report", "Informe actual")}</h2>
              <b>
                {matched} / {s.report.length} {t("Matched")}
              </b>
            </div>
            <div className="stripe">
              {s.report.map((x) => (
                <i key={x.id} className={x.status} title={t(x.status)} />
              ))}
            </div>
            <div className="bar">
              {find}
              <button
                className="lite"
                aria-pressed={tab !== "all"}
                onClick={() => select(tab === "all" ? "errors" : "all")}
              >
                {L("Exceptions", "Diferencias")} · {s.report.length - matched}
              </button>
            </div>
            <div className="line">
              <small>ID</small>
              <small>{t("Expected")}</small>
              <small>{L("Received", "Recibido")}</small>
              <small>{t("Status")}</small>
            </div>
            {!rows.length && empty}
            {rows.map((x) => (
              <div className="line" key={x.id}>
                <b>{x.id}</b>
                <div>{x.expected ? money(x.expected) : "—"}</div>
                <div>{x.values.map(money).join(" / ") || "—"}</div>
                <b className={x.status}>{t(x.status)}</b>
              </div>
            ))}
          </article>
          <aside>
            <h2>{L("Compare CSV data", "Comparar datos CSV")}</h2>
            <p>
              {L(
                "One invoice number and amount in cents per line, separated by a comma.",
                "Una factura y su monto en centavos por línea, separados por una coma.",
              )}
            </p>
            <form
              className="editor"
              key={editing?.id || "current"}
              onSubmit={(e) => {
                if (e.nativeEvent.submitter?.value === "compare") {
                  e.preventDefault();
                  act({
                    ...Object.fromEntries(new FormData(e.currentTarget)),
                    type: "match",
                  }).then((ok) => {
                    if (ok) {
                      search("");
                      select("all");
                    }
                  });
                } else editor(e);
              }}
            >
              <div className="pair">
                <label>
                  {t("Paid invoices")}
                  <textarea
                    rows="6"
                    required
                    name="ledger"
                    maxLength="3500"
                    defaultValue={editing?.ledger ?? ledger}
                  />
                </label>
                <label>
                  {L("Gateway", "Pasarela")}
                  <textarea
                    name="text"
                    rows="6"
                    maxLength="8000"
                    required
                    defaultValue={
                      editing?.text ??
                      s.feed ??
                      "4101,3250\n4102,7500\n4104,1000"
                    }
                  />
                </label>
              </div>
              <button value="compare" formNoValidate>
                {L("Run comparison", "Comparar")} →
              </button>
              {entry}
              <button className="lite">
                {L("Save batch", "Guardar lote")}
              </button>
              {cancel}
            </form>
            {batches.map((b) => (
              <div key={b.id} className="row">
                <b className="grow">{b.label}</b>
                {tools(b)}
              </div>
            ))}
          </aside>
        </div>
      </fieldset>
      {footer}
    </>
  );
}
export default function Page(props) {
  return (
    <LanguageProvider>
      {props.offline ? <Screen {...props} /> : <AccountGate><Screen {...props} /></AccountGate>}
    </LanguageProvider>
  );
}
function Screen({ offline = false }) {
  const { t, lang } = useLocale();
  const [school, setSchool] = useState("oak");
  return (
    <main>
      <Workspace
        key={school}
        school={school}
        setSchool={setSchool}
        offline={offline}
      />
    </main>
  );
}
