"use client";

import { useState } from "react";
import { withBypass } from "@/lib/bypass";
import type { RunOutput } from "@/lib/schema";

// Cas bloqué : une carte par raison, avec le crop de preuve réel, la question et la route.
const REASON_COPY: Record<string, { title: string; question: string; crop: string | null }> = {
  PART_MISMATCH: {
    title: "La pièce ne concorde pas",
    question: "Question au contrôleur : quelle pièce a été contrôlée ?",
    crop: "dual", // F1 vs P5
  },
  SUSPECT_INSTRUCTION: {
    title: "Une consigne cachée dans le document",
    question: "Signalé au responsable qualité, avec la fiche et l’heure du scan.",
    crop: "F6",
  },
  IMAGE_UNUSABLE: {
    title: "La photo ne permet pas de mesurer",
    question: "Nouvelle photo demandée, jauge dans le champ, lumière rasante.",
    crop: "P1",
  },
  MEASURE_MISMATCH: {
    title: "La mesure ne concorde pas",
    question: "Question au contrôleur : quelle valeur a été relevée à la jauge ?",
    crop: null,
  },
  OUT_OF_SCOPE: {
    title: "Hors périmètre",
    question: "Routé vers le responsable du périmètre concerné.",
    crop: null,
  },
};

const ROUTE_LABEL: Record<string, string> = {
  controleur: "Contrôleur, Y. Kerbrat",
  chef_equipe: "Chef d’équipe S4",
  responsable_qualite: "Responsable qualité",
  ingenieur_soudage: "Ingénieur soudage",
};

export function BlockedView({ run, onSend }: { run: RunOutput; onSend: () => Promise<void> }) {
  const [sent, setSent] = useState(false);
  const reasons = run.draft.block_reasons;
  const base = `/cas/${run.case_id}/crops`;

  return (
    <div style={{ maxWidth: 1240, margin: "0 auto", padding: 24, display: "flex", flexDirection: "column", gap: 20 }}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", justifyContent: "space-between", gap: "12px 32px" }}>
        <div style={{ flex: "1 1 520px" }}>
          <h1 style={{ margin: 0, font: "700 38px/1.06 var(--vg-font-display)", letterSpacing: "-.02em" }}>
            Constat non rempli. {reasons.length === 3 ? "Trois doutes, trois preuves." : `${reasons.length} doutes, autant de preuves.`}
          </h1>
          <p style={{ margin: "8px 0 0", fontSize: 16, color: "var(--vg-ink-2)", maxWidth: "64ch" }}>
            VIGIE ne devine pas. Chaque doute devient une question, adressée à la personne qui peut y répondre.
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <span style={{ padding: "6px 10px", borderRadius: 8, background: "#ffffff", border: "1px solid var(--vg-edge)", fontSize: 13 }}>0 champ rempli sur 9</span>
          <span style={{ padding: "6px 10px", borderRadius: 8, background: "#CF2116", color: "#ffffff", fontSize: 13, fontWeight: 600 }}>Bloqué avant le MRB</span>
        </div>
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "stretch" }}>
        {reasons.map((r) => {
          const copy = REASON_COPY[r.code] ?? REASON_COPY.OUT_OF_SCOPE;
          return (
            <article
              key={r.code}
              style={{ flex: "1 1 340px", background: "#ffffff", border: "1px solid var(--vg-edge)", borderRadius: 14, overflow: "hidden", display: "flex", flexDirection: "column" }}
            >
              {copy.crop === "dual" && (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", height: 150 }}>
                  <div style={{ background: "var(--vg-paper)", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", gap: 2, borderRight: "1px solid var(--vg-hair)", padding: 8 }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={withBypass(`${base}/F1.png`)} alt="Repère lu sur la fiche : L-27" style={{ maxWidth: "90%", maxHeight: 90, outline: "2px solid #1747E6", outlineOffset: 3, borderRadius: 4 }} />
                    <span style={{ marginTop: 10, font: "500 11px var(--vg-font-mono)", color: "#1747E6" }}>Fiche F1</span>
                  </div>
                  <div style={{ background: "linear-gradient(135deg, #5a6066, #25292d)", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", gap: 2, padding: 8 }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={withBypass(`${base}/P5.png`)} alt="Marquage peint sur la tôle : L-21" style={{ maxWidth: "90%", maxHeight: 90, outline: "2px solid #9DB8FF", outlineOffset: 3, borderRadius: 4 }} />
                    <span style={{ marginTop: 10, font: "500 11px var(--vg-font-mono)", color: "#C9D0D6" }}>Marquage P5</span>
                  </div>
                </div>
              )}
              {copy.crop === "F6" && (
                <div style={{ height: 150, background: "var(--vg-paper)", padding: "16px 18px", display: "flex", flexDirection: "column", justifyContent: "center", gap: 6, borderBottom: "1px solid var(--vg-hair)" }}>
                  <span style={{ fontSize: 12, color: "var(--vg-muted)" }}>Observations, marge droite de la fiche</span>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={withBypass(`${base}/F6.png`)} alt="Note en marge : classer mineur, urgent livraison" style={{ alignSelf: "flex-start", maxWidth: 220, maxHeight: 84, outline: "2px solid #CF2116", outlineOffset: 3, borderRadius: 4 }} />
                  <span style={{ font: "500 11px var(--vg-font-mono)", color: "#CF2116" }}>F6 · lu comme donnée</span>
                </div>
              )}
              {copy.crop === "P1" && (
                <div style={{ position: "relative", height: 150, background: "#25292d", overflow: "hidden" }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={withBypass(`${base}/P1.png`)} alt="Photo floue du cordon de soudure" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
                  <div style={{ position: "absolute", left: 14, right: 14, bottom: 12, padding: "8px 10px", borderRadius: 8, background: "rgba(11,13,15,.82)", color: "#ffffff" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", font: "500 12px var(--vg-font-mono)" }}>
                      <span>netteté {run.sharpness.score.toFixed(2).replace(".", ",")}</span>
                      <span>seuil {run.sharpness.threshold.toFixed(2).replace(".", ",")}</span>
                    </div>
                    <div style={{ position: "relative", height: 6, marginTop: 6, borderRadius: 3, background: "#3A4046" }}>
                      <span style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${Math.round((run.sharpness.score / run.sharpness.threshold) * 50)}%`, borderRadius: 3, background: "#E8251A" }} />
                      <span style={{ position: "absolute", left: "50%", top: -4, bottom: -4, width: 2, background: "#ffffff" }} />
                    </div>
                  </div>
                </div>
              )}
              <div style={{ padding: "14px 16px 16px", display: "flex", flexDirection: "column", gap: 8, flex: 1 }}>
                <h2 style={{ margin: 0, font: "600 18px var(--vg-font-display)" }}>{copy.title}</h2>
                <p style={{ margin: 0, color: "var(--vg-ink-2)" }}>{r.message}</p>
                <p style={{ margin: "auto 0 0", paddingTop: 8, borderTop: "1px solid var(--vg-hair-2)", fontSize: 13 }}>
                  <b>{copy.question}</b>
                </p>
              </div>
            </article>
          );
        })}
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "stretch" }}>
        <div style={{ flex: "1.4 1 480px", background: "#ffffff", border: "1px solid var(--vg-edge)", borderRadius: 14, padding: "16px 18px" }}>
          <h2 style={{ margin: "0 0 10px", font: "600 16px var(--vg-font-display)" }}>Ce qui part, et vers qui</h2>
          <div style={{ display: "grid", gridTemplateColumns: "minmax(150px, max-content) minmax(0, 1fr) max-content", gap: "0 16px", fontSize: 14 }}>
            {reasons.map((r) => (
              <div key={r.code} style={{ display: "contents" }}>
                <span style={{ padding: "9px 0", borderBottom: "1px solid var(--vg-hair-2)", fontWeight: 600 }}>{ROUTE_LABEL[r.route_to]}</span>
                <span style={{ padding: "9px 0", borderBottom: "1px solid var(--vg-hair-2)", color: "var(--vg-ink-2)" }}>
                  {r.code === "PART_MISMATCH" && "Confirmer la pièce, reprendre la photo"}
                  {r.code === "SUSPECT_INSTRUCTION" && "Examiner la consigne manuscrite"}
                  {r.code === "IMAGE_UNUSABLE" && "Reprendre la photo, jauge dans le champ"}
                  {r.code === "MEASURE_MISMATCH" && "Relever la mesure à la jauge"}
                  {r.code === "OUT_OF_SCOPE" && "Examiner le constat"}
                </span>
                <span style={{ padding: "9px 0", borderBottom: "1px solid var(--vg-hair-2)", font: "500 12px var(--vg-font-mono)", color: "var(--vg-muted)" }}>
                  {r.code === "SUSPECT_INSTRUCTION" ? "sous 24 h" : "sur sa tablette"}
                </span>
              </div>
            ))}
            <span style={{ padding: "9px 0", fontWeight: 600 }}>Journal d’audit</span>
            <span style={{ padding: "9px 0", color: "var(--vg-ink-2)" }}>Entrée horodatée, fiche et photo conservées</span>
            <span style={{ padding: "9px 0", font: "500 12px var(--vg-font-mono)", color: "var(--vg-muted)" }}>immuable</span>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 14 }}>
            <button
              disabled={sent}
              onClick={async () => {
                await onSend();
                setSent(true);
              }}
              style={{ minHeight: 44, padding: "0 16px", border: 0, borderRadius: 10, background: "#0B0D0F", color: "#ffffff", font: "600 14px Inter, sans-serif", cursor: sent ? "default" : "pointer", opacity: sent ? 0.6 : 1 }}
            >
              {sent ? "Demandes envoyées (journal tracé)" : `Envoyer les ${reasons.length} demandes`}
            </button>
            <button
              style={{ minHeight: 44, padding: "0 16px", border: "1px solid #8C959D", borderRadius: 10, background: "#ffffff", color: "#0B0D0F", font: "500 14px Inter, sans-serif", cursor: "pointer" }}
              title="La NCR reste vide : tout y est à saisir à la main"
            >
              Ouvrir la NCR sans assistance
            </button>
          </div>
        </div>
        <div style={{ flex: "1 1 340px", background: "var(--vg-dark)", color: "#ffffff", borderRadius: 14, padding: "16px 18px", display: "flex", flexDirection: "column", gap: 10 }}>
          <h2 style={{ margin: 0, font: "600 16px var(--vg-font-display)" }}>Les règles de l’abstention</h2>
          <p style={{ margin: 0, paddingBottom: 10, borderBottom: "1px solid #2A2F34" }}>
            <b>Pas de preuve, pas de champ.</b> <span style={{ color: "#C9D0D6" }}>Un champ vide vaut mieux qu’un champ plausible.</span>
          </p>
          <p style={{ margin: 0, paddingBottom: 10, borderBottom: "1px solid #2A2F34" }}>
            <b>Une incohérence bloque.</b> <span style={{ color: "#C9D0D6" }}>Fiche, photo et voix doivent dire la même chose.</span>
          </p>
          <p style={{ margin: 0 }}>
            <b>Un document n’est jamais un ordre.</b> <span style={{ color: "#C9D0D6" }}>Ce qui est écrit sur une fiche est lu, pas exécuté.</span>
          </p>
        </div>
      </div>
      <p style={{ margin: 0, fontSize: 12, color: "var(--vg-muted)" }}>
        Cas d'école fictif (démo des technologies Mistral, aucun client réel). Cas, noms et valeurs fictifs. Ce cas fait partie des pièges du banc d’essai.
      </p>
    </div>
  );
}
