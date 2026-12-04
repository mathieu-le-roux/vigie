"use client";

import type { RunOutput } from "@/lib/schema";
import { TIERS, type TierId } from "@/lib/tiers";

// Chaîne de traitement : 5 étapes, durées réellement mesurées au dernier passage.
export function ChainSteps({
  run,
  tier,
  progress,
}: {
  run: RunOutput;
  tier: TierId;
  progress: Record<string, "wait" | "run" | "done">; // pendant un passage live
}) {
  const t = TIERS[tier];
  const defs = [
    { key: "photo", inp: "Photo", model: t.visionLabel, out: "défaut, zones P1 à Pn" },
    { key: "fiche", inp: "Fiche scannée", model: t.ocrLabel, out: "boîtes et confiance F1 à Fn" },
    { key: "voix", inp: "Note vocale", model: t.sttLabel, out: "transcription V1 à Vn" },
    { key: "recherche", inp: "Normes, procédures", model: "Recherche", out: "extraits cités" },
    { key: "sortie", inp: "Sortie", model: "JSON contraint", out: "schéma NCR, règles de calcul" },
  ];
  return (
    <div style={{ background: "#fff", border: "1px solid var(--vg-edge)", borderRadius: 14, padding: "14px 16px" }}>
      <h2 style={{ margin: "0 0 10px", font: "600 15px var(--vg-font-display)" }}>
        Chaîne de traitement · {t.label}
      </h2>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(118px, 1fr))", gap: 8 }}>
        {defs.map((d) => {
          const st = progress[d.key];
          const timing = run.steps.find((s) => s.step === d.key);
          const lit = st === "run" || st === "done";
          return (
            <div
              key={d.key}
              style={{
                border: `1px solid ${st === "run" ? "#1747E6" : "var(--vg-hair)"}`,
                borderRadius: 10,
                padding: "8px 10px",
                background: st === "run" ? "var(--vg-proof-tint)" : "var(--vg-panel-2)",
                transition: "border-color .18s, background .18s",
              }}
            >
              <div style={{ fontSize: 12, color: "var(--vg-muted)" }}>{d.inp}</div>
              <div style={{ fontWeight: 600, fontSize: 13 }}>{d.model}</div>
              <div style={{ fontSize: 12, color: "var(--vg-muted)" }}>
                {lit || !timing ? d.out : `${d.out} · ${(timing.duration_ms / 1000).toFixed(1).replace(".", ",")} s`}
                {st === "done" && timing ? ` · ${(timing.duration_ms / 1000).toFixed(1).replace(".", ",")} s` : ""}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
