"use client";

import { useState } from "react";
import type { RunOutput } from "@/lib/schema";
import { FIELD_ORDER, FIELD_LABELS } from "@/lib/schema";

// Bloc noir : la disposition appartient au MRB. Boutons de disposition TOUJOURS désactivés.
export function HumanDecision({
  run,
  onSign,
  onStartCorrect,
}: {
  run: RunOutput;
  onSign: () => Promise<void>;
  onStartCorrect: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [signing, setSigning] = useState(false);
  const d = run.draft;

  const ncrJson = JSON.stringify({ draft: d, rules: run.rules }, null, 2);

  return (
    <div
      className="vg-ring"
      style={{ flex: 1, background: "var(--vg-dark)", color: "#fff", borderRadius: 14, padding: 16, display: "flex", flexDirection: "column", gap: 12 }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
          <rect x="3.5" y="9" width="13" height="9" rx="2" fill="none" stroke="#ffffff" strokeWidth="1.6" />
          <path d="M6.5 9V6.5a3.5 3.5 0 0 1 7 0V9" fill="none" stroke="#ffffff" strokeWidth="1.6" />
        </svg>
        <h2 style={{ margin: 0, font: "600 17px var(--vg-font-display)" }}>Décision humaine requise</h2>
        <span style={{ marginLeft: "auto", font: "500 12px var(--vg-font-mono)", color: "#AEB6BD", whiteSpace: "nowrap" }}>EN 9100 §8.7</span>
      </div>
      <p style={{ margin: 0, color: "#C9D0D6", fontSize: 13 }}>
        La disposition appartient au MRB. VIGIE ne propose ni réparation, ni acceptation en l’état, ni rebut.
      </p>
      <div role="group" aria-label="Disposition, réservée au MRB" style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {["Réparer", "Accepter en l’état", "Rebuter"].map((l) => (
          <button
            key={l}
            disabled
            title="Réservé au MRB"
            style={{ minHeight: 40, padding: "0 12px", borderRadius: 8, border: "1px dashed #5F6870", background: "transparent", color: "#AEB6BD", font: "500 13px Inter, sans-serif" }}
          >
            {l}
          </button>
        ))}
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: "auto" }}>
        <button
          onClick={() => setOpen(true)}
          style={{ minHeight: 44, padding: "0 16px", border: 0, borderRadius: 10, background: "#ffffff", color: "#0B0D0F", font: "600 14px Inter, sans-serif", cursor: "pointer" }}
        >
          Signer et transmettre au MRB
        </button>
        <button
          onClick={onStartCorrect}
          style={{ minHeight: 44, padding: "0 16px", border: "1px solid #5F6870", borderRadius: 10, background: "transparent", color: "#ffffff", font: "500 14px Inter, sans-serif", cursor: "pointer" }}
        >
          Corriger un champ
        </button>
      </div>
      <p style={{ margin: 0, fontSize: 12, color: "#AEB6BD" }}>Chaque correction humaine est tracée et rejoint le jeu d’évaluation.</p>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="NCR finale à transmettre au MRB"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 50,
            background: "rgba(11,13,15,.55)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 24,
          }}
          onClick={() => setOpen(false)}
        >
          <div
            style={{ background: "#fff", color: "#0B0D0F", borderRadius: 14, maxWidth: 720, width: "100%", maxHeight: "85vh", overflow: "auto", padding: 20 }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ margin: "0 0 12px", font: "700 20px var(--vg-font-display)" }}>NCR {run.case_id} · prête pour le MRB</h3>
            <dl style={{ display: "grid", gridTemplateColumns: "140px 1fr", gap: "6px 12px", margin: "0 0 12px", fontSize: 14 }}>
              {FIELD_ORDER.map((k) => {
                const f = k === "exigence" ? null : (d.fields[k as keyof typeof d.fields] as { value: string | null });
                const val = k === "exigence"
                  ? run.rules.exigence
                    ? `ISO 5817 niveau ${run.rules.exigence.niveau} : ${run.rules.exigence.conforme ? "conforme" : "non conforme"}`
                    : "—"
                  : f?.value ?? "—";
                return (
                  <div key={k} style={{ display: "contents" }}>
                    <dt style={{ color: "var(--vg-muted)" }}>{FIELD_LABELS[k]}</dt>
                    <dd style={{ margin: 0, fontWeight: 600 }}>{val}</dd>
                  </div>
                );
              })}
            </dl>
            <pre style={{ background: "var(--vg-panel-2)", border: "1px solid var(--vg-hair)", borderRadius: 10, padding: 12, font: "400 11px/1.5 var(--vg-font-mono)", overflow: "auto", maxHeight: 260 }}>
              {ncrJson}
            </pre>
            <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
              <button
                onClick={async () => {
                  await navigator.clipboard.writeText(ncrJson);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                }}
                style={{ minHeight: 40, padding: "0 14px", border: "1px solid var(--vg-edge)", borderRadius: 8, background: "#fff", font: "500 13px Inter, sans-serif", cursor: "pointer" }}
              >
                {copied ? "Copié" : "Copier le JSON"}
              </button>
              <button
                disabled={signing}
                onClick={async () => {
                  setSigning(true);
                  await onSign();
                  setSigning(false);
                  setOpen(false);
                }}
                style={{ minHeight: 40, padding: "0 14px", border: 0, borderRadius: 8, background: "#0B0D0F", color: "#fff", font: "600 13px Inter, sans-serif", cursor: "pointer" }}
              >
                {signing ? "Signature…" : "Confirmer la transmission (traced)"}
              </button>
              <button
                onClick={() => setOpen(false)}
                style={{ minHeight: 40, padding: "0 14px", border: "1px solid var(--vg-edge)", borderRadius: 8, background: "#fff", font: "500 13px Inter, sans-serif", cursor: "pointer" }}
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
