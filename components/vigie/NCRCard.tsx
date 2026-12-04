"use client";

import { useState } from "react";
import type { RunOutput, FieldKey } from "@/lib/schema";
import { FIELD_ORDER, FIELD_LABELS } from "@/lib/schema";

interface RowView {
  key: FieldKey;
  value: string;
  sub: string;
  subRed: boolean;
  refs: string;
  conf: string; // affiché : "0,98" ou "règle" / "citée"
  cw: string;
  cc: string;
  status: "filled" | "to_confirm" | "empty";
}

function buildRows(run: RunOutput): RowView[] {
  const d = run.draft;
  const r = run.rules;
  const fmt = (n: number | null) => (n === null ? "—" : String(n).replace(".", ","));
  const refsOf = (ev: string[]) => (ev.length > 2 ? `${ev[0]} · ${ev[1]}+${ev.length - 2}` : ev.join(" · "));
  const rows: RowView[] = [];
  for (const key of FIELD_ORDER) {
    if (key === "exigence") {
      const ex = r.exigence;
      if (!ex) {
        rows.push({ key, value: "—", sub: "Pas de règle applicable à cette famille", subRed: false, refs: "§ tab. 1", conf: "règle", cw: "100%", cc: "#0B0D0F", status: "empty" });
      } else {
        const lim = ex.limite_mm !== null ? `d ≤ ${fmt(ex.limite_mm)} mm` : "non admis";
        rows.push({
          key,
          value: `ISO 5817 niveau ${ex.niveau} : ${lim}`,
          sub: ex.conforme ? "Conforme" : `Écart +${fmt(ex.ecart_mm)} mm · non conforme`,
          subRed: !ex.conforme,
          refs: "§ tab. 1",
          conf: "règle",
          cw: "100%",
          cc: "#0B0D0F",
          status: "filled",
        });
      }
      continue;
    }
    const f = d.fields[key as keyof typeof d.fields] as { value: string | null; detail: string | null; evidence: string[]; confidence: number; status: "filled" | "to_confirm" | "empty" };
    if (f.status === "empty") {
      rows.push({ key, value: "—", sub: f.detail ?? "Pas de preuve suffisante", subRed: false, refs: "", conf: "", cw: "0%", cc: "#9AA3AA", status: "empty" });
      continue;
    }
    const isRule = key === "alerte";
    const isCited = key === "procedure";
    rows.push({
      key,
      value: f.value ?? "—",
      sub: (f.detail ?? "") + (f.status === "to_confirm" ? "" : ""),
      subRed: false,
      refs: refsOf(f.evidence),
      conf: isRule ? "règle" : isCited ? "citée" : f.confidence.toFixed(2).replace(".", ","),
      cw: `${Math.round(f.confidence * 100)}%`,
      cc: f.confidence >= 0.9 || isRule || isCited ? "#0B0D0F" : "#9AA3AA",
      status: f.status,
    });
  }
  return rows;
}

export function NCRCard({
  run,
  selected,
  onSelect,
  onCorrect,
}: {
  run: RunOutput;
  selected: FieldKey;
  onSelect: (f: FieldKey) => void;
  onCorrect: (field: FieldKey, value: string) => Promise<void>;
}) {
  const rows = buildRows(run);
  const [editing, setEditing] = useState<FieldKey | null>(null);
  const [editVal, setEditVal] = useState("");
  const sourced = rows.filter((r) => r.status !== "empty" && r.refs).length;
  const toConfirm = rows.filter((r) => r.status === "to_confirm").length;
  const totalS = (run.total_ms / 1000).toFixed(1).replace(".", ",");

  return (
    <div style={{ background: "#fff", border: "1px solid var(--vg-edge)", borderRadius: 14, padding: 16, display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap" }}>
        <div>
          <h1 style={{ margin: 0, font: "700 24px/1.1 var(--vg-font-display)", letterSpacing: "-.01em" }}>Brouillon de NCR</h1>
          <div style={{ marginTop: 4, fontSize: 13, color: "var(--vg-muted)" }}>
            {run.provenance === "live" ? (
              <>Pré-rempli en {totalS} s · 9 champs, {sourced} sourcés, {toConfirm} à confirmer</>
            ) : (
              <>Sortie d’exemple (gabarit écrit à la main) · cliquez « Relancer le triage » pour un passage réel</>
            )}
          </div>
        </div>
        <span style={{ font: "500 13px var(--vg-font-mono)", padding: "4px 8px", borderRadius: 6, background: "var(--vg-dark)", color: "#fff", whiteSpace: "nowrap" }}>
          {run.case_id}
        </span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 4 }}>
        {rows.map((f, i) => {
          const on = f.key === selected;
          return (
            <button
              key={f.key}
              className="vg-fld vg-up"
              onClick={() => onSelect(f.key)}
              onMouseEnter={() => onSelect(f.key)}
              onFocus={() => onSelect(f.key)}
              aria-pressed={on}
              onDoubleClick={() => {
                setEditing(f.key);
                setEditVal(f.value === "—" ? "" : f.value);
              }}
              style={{
                display: "grid",
                gridTemplateColumns: "96px minmax(0, 1fr) 62px",
                gap: 10,
                alignItems: "start",
                width: "100%",
                textAlign: "left",
                padding: "9px 12px",
                border: `1px solid ${on ? "#1747E6" : "var(--vg-hair)"}`,
                background: on ? "var(--vg-proof-tint)" : "#ffffff",
                borderRadius: 10,
                cursor: "pointer",
                font: "inherit",
                color: "inherit",
                animationDelay: `${(0.9 + i * 0.11).toFixed(2)}s`,
              }}
            >
              <span style={{ fontSize: 12, color: "var(--vg-muted)", paddingTop: 2 }}>{FIELD_LABELS[f.key]}</span>
              <span style={{ display: "flex", flexDirection: "column", gap: 1 }}>
                {editing === f.key ? (
                  <span style={{ display: "flex", gap: 6 }}>
                    <input
                      value={editVal}
                      autoFocus
                      onChange={(e) => setEditVal(e.target.value)}
                      onKeyDown={async (e) => {
                        if (e.key === "Enter") {
                          await onCorrect(f.key, editVal);
                          setEditing(null);
                        }
                        if (e.key === "Escape") setEditing(null);
                      }}
                      style={{ flex: 1, font: "600 14px var(--vg-font-text)", padding: "2px 6px", border: "1px solid #1747E6", borderRadius: 6 }}
                    />
                  </span>
                ) : (
                  <span style={{ fontWeight: 600, fontSize: 14, color: f.status === "empty" ? "var(--vg-subtle)" : "inherit" }}>{f.value}</span>
                )}
                <span style={{ fontSize: 12.5, color: f.subRed ? "var(--vg-deviation)" : "var(--vg-muted)" }}>{f.sub}</span>
              </span>
              <span style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 4 }}>
                <span style={{ font: "500 11px var(--vg-font-mono)", color: "#1747E6", whiteSpace: "nowrap" }}>{f.refs}</span>
                <span style={{ width: 56, height: 4, background: "#E3E7EA", borderRadius: 2, overflow: "hidden" }}>
                  <span className="vg-grow" style={{ display: "block", height: "100%", width: f.cw, background: f.cc, animationDelay: `${(1.2 + i * 0.11).toFixed(2)}s` }} />
                </span>
                <span style={{ font: "500 11px var(--vg-font-mono)", color: "var(--vg-muted)" }}>{f.conf}</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
