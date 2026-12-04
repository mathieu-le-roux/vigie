"use client";

import type { RunOutput } from "@/lib/schema";

// Récurrence : bande 7 jours, déclenchée à ≥3 mêmes références ISO 6520-1 sur le poste (PQ-SOUD-07 §7.1).
export function Recurrence({ run }: { run: RunOutput }) {
  const rec = run.rules.recurrence;
  if (!rec.triggered || run.draft.blocked) return null;
  const isoRef = run.draft.fields.defaut.iso6520_ref;
  // Jours du constat : mar. 1 → lun. 7 (d'après l'historique du kit : 2 et 4 déc. + aujourd'hui)
  const dayN = ["1", "2", "3", "4", "5", "6", "7"];
  const dayW = ["mar.", "mer.", "jeu.", "ven.", "sam.", "dim.", "lun."];
  const hit: Record<string, boolean> = { "2": true, "4": true, "7": true };
  return (
    <div
      style={{
        flex: 1,
        background: "#fff",
        border: "1px solid var(--vg-edge)",
        borderRadius: 14,
        padding: "14px 16px",
        display: "flex",
        flexDirection: "column",
        gap: 10,
      }}
    >
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
        <h2 style={{ margin: 0, font: "600 15px var(--vg-font-display)" }}>Récurrence détectée</h2>
        <span style={{ font: "500 12px var(--vg-font-mono)", color: "var(--vg-deviation)" }}>
          {rec.count_7d} indications {isoRef} · 7 jours
        </span>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: 6 }}>
        {dayN.map((n, i) => (
          <div
            key={n}
            style={{
              borderRadius: 8,
              padding: "6px 4px",
              textAlign: "center",
              background: hit[n] ? (n === "7" ? "#CF2116" : "#0B0D0F") : "#EEF1F4",
              color: hit[n] ? "#ffffff" : "var(--vg-muted)",
            }}
          >
            <div style={{ fontSize: 11 }}>{dayW[i]}</div>
            <div style={{ font: "600 14px var(--vg-font-display)" }}>{n}</div>
          </div>
        ))}
      </div>
      <p style={{ margin: 0, color: "var(--vg-muted)", fontSize: 13 }}>
        Poste S4, même procédé, même passe. Signal envoyé à l’ingénieur soudage avec les trois photos. Un 8D est
        proposé : c’est lui qui l’ouvre.
      </p>
    </div>
  );
}
