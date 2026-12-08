"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { RunOutput, FieldKey } from "@/lib/schema";
import { withBypass } from "@/lib/bypass";
import type { Registry } from "@/lib/data";
import { TIERS, type TierId, HONEST_TIER_NOTE } from "@/lib/tiers";
import { Header } from "./Header";
import { PhotoPanel } from "./PhotoPanel";
import { ChainSteps } from "./ChainSteps";
import { Recurrence } from "./Recurrence";
import { FichePanel } from "./FichePanel";
import { VoicePanel } from "./VoicePanel";
import { SourcePanel } from "./SourcePanel";
import { NCRCard } from "./NCRCard";
import { HumanDecision } from "./HumanDecision";
import { BlockedView } from "./BlockedView";
import { ImportDialog } from "./ImportDialog";

const TIER_ORDER: TierId[] = ["api", "site", "bord"];

export function TriageView({
  initialRun,
  photoPath,
  fichePath,
  notePath,
  otherCaseId,
  registry,
}: {
  initialRun: RunOutput;
  photoPath: string;
  fichePath: string;
  notePath: string | null;
  otherCaseId: string;
  registry: Registry;
}) {
  const router = useRouter();
  const [run, setRun] = useState(initialRun);
  const [tier, setTier] = useState<TierId>(initialRun.tier);
  const [selected, setSelected] = useState<FieldKey>("defaut");
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState<Record<string, "wait" | "run" | "done">>({});
  const [replayKey, setReplayKey] = useState(0);
  const [showHelp, setShowHelp] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const activeEvidence = useMemo(() => {
    if (selected === "exigence") {
      const ev = new Set(run.draft.fields.mesure.evidence);
      if (run.rules.exigence) ev.add(run.rules.exigence.rule_id);
      return ev;
    }
    const f = run.draft.fields[selected as keyof typeof run.draft.fields] as { evidence: string[] } | undefined;
    return new Set(f?.evidence ?? []);
  }, [selected, run]);

  const doRun = useCallback(
    async (t: TierId) => {
      if (running) return;
      setRunning(true);
      setNotice(null);
      setProgress({ photo: "run" });
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      try {
        const res = await fetch(withBypass("/api/triage"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ caseId: run.case_id, tier: t }),
          signal: ctrl.signal,
        });
        if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buf = "";
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buf += decoder.decode(value, { stream: true });
          const parts = buf.split("\n\n");
          buf = parts.pop() ?? "";
          for (const p of parts) {
            const line = p.split("\n").find((l) => l.startsWith("data:"));
            if (!line) continue;
            const evt = JSON.parse(line.slice(5).trim());
            if (evt.type === "step") {
              setProgress((prev) => {
                const next = { ...prev };
                for (const k of Object.keys(next)) if (next[k] === "run") next[k] = "done";
                if (evt.status === "start") next[evt.step] = "run";
                if (evt.status === "done") next[evt.step] = "done";
                return next;
              });
            } else if (evt.type === "result") {
              setRun(evt.run);
              setProgress({});
              setNotice(
                `Passage réel · ${(evt.run.total_ms / 1000).toFixed(1).replace(".", ",")} s · coût estimé ${
                  evt.run.cost_usd !== null ? evt.run.cost_usd.toFixed(4) + " $" : "n/a"
                }`
              );
            } else if (evt.type === "error") {
              setNotice(`Erreur du passage : ${evt.message}`);
            }
          }
        }
      } catch (e) {
        if ((e as Error).name !== "AbortError") setNotice(`Erreur du passage : ${(e as Error).message}`);
      } finally {
        setRunning(false);
        setProgress({});
      }
    },
    [running, run.case_id]
  );

  const onTier = useCallback(
    (t: TierId) => {
      setTier(t);
      void doRun(t);
    },
    [doRun]
  );

  const onSign = useCallback(async () => {
    await fetch(withBypass("/api/audit"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "sign_and_send_mrb", case_id: run.case_id, tier }),
    });
    setNotice("Transmission au MRB signée et tracée au journal d’audit.");
  }, [run.case_id, tier]);

  const onSendRequests = useCallback(async () => {
    await fetch(withBypass("/api/audit"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "send_requests", case_id: run.case_id, reasons: run.draft.block_reasons.map((r) => r.code) }),
    });
  }, [run.case_id, run.draft.block_reasons]);

  const onCorrect = useCallback(
    async (field: FieldKey, value: string) => {
      await fetch(withBypass("/api/correction"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ case_id: run.case_id, field, from: run.draft.fields[field as keyof typeof run.draft.fields], to: value }),
      });
      setNotice(`Correction tracée : ${field} → « ${value} ». Elle rejoint le jeu d’évaluation.`);
    },
    [run]
  );

  // Raccourcis de présentation : 1-5 écrans, R rejoue, T tiers, ? aide
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.key === "1") router.push("/triage/NC-2026-0412-017");
      else if (e.key === "2") router.push("/triage/NC-2026-0412-018");
      else if (e.key === "3") router.push("/terrain");
      else if (e.key === "4") router.push("/banc");
      else if (e.key === "5") router.push("/deploiement");
      else if (e.key.toLowerCase() === "r") setReplayKey((k) => k + 1);
      else if (e.key.toLowerCase() === "t") {
        const next = TIER_ORDER[(TIER_ORDER.indexOf(tier) + 1) % TIER_ORDER.length];
        onTier(next);
      } else if (e.key === "?") setShowHelp((v) => !v);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router, tier, onTier]);

  const blocked = run.draft.blocked;

  return (
    <div style={{ minHeight: "100vh", background: "var(--vg-ground)", color: "var(--vg-ink)" }}>
      <Header tier={tier} onTier={onTier} running={running} caseId={run.case_id} />

      {blocked ? (
        <BlockedView run={run} onSend={onSendRequests} />
      ) : (
        <main style={{ display: "flex", flexWrap: "wrap", alignItems: "stretch", gap: 16, padding: "20px 24px 12px" }}>
          <section aria-label="Photo du défaut" style={{ flex: "1.3 1 480px", display: "flex", flexDirection: "column", gap: 16 }}>
            <PhotoPanel run={run} photoPath={photoPath} activeEvidence={activeEvidence} replayKey={replayKey} />
            <ChainSteps run={run} tier={tier} progress={progress} />
            <Recurrence run={run} />
          </section>

          <section aria-label="Pièces du dossier" style={{ flex: ".8 1 300px", display: "flex", flexDirection: "column", gap: 16 }}>
            <FichePanel run={run} fichePath={fichePath} tier={tier} activeEvidence={activeEvidence} />
            <VoicePanel run={run} notePath={notePath} tier={tier} activeEvidence={activeEvidence} />
            <SourcePanelWrapper run={run} selected={selected} tier={tier} registry={registry} />
          </section>

          <section aria-label="Brouillon de NCR" style={{ flex: "1.05 1 400px", display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button
                onClick={() => void doRun(tier)}
                disabled={running}
                title="Relance le pipeline complet sur les modèles du tier choisi (appels API réels)"
                style={{ minHeight: 38, padding: "0 14px", border: 0, borderRadius: 8, background: "#1747E6", color: "#fff", font: "600 13px Inter, sans-serif", cursor: running ? "wait" : "pointer" }}
              >
                {running ? "Triage en cours…" : "Relancer le triage"}
              </button>
              <button
                onClick={() => router.push(`/triage/${otherCaseId}`)}
                style={{ minHeight: 38, padding: "0 14px", border: "1px solid var(--vg-edge)", borderRadius: 8, background: "#fff", font: "500 13px Inter, sans-serif", cursor: "pointer" }}
              >
                Cas suivant
              </button>
              <button
                onClick={() => setShowImport(true)}
                style={{ minHeight: 38, padding: "0 14px", border: "1px solid var(--vg-edge)", borderRadius: 8, background: "#fff", font: "500 13px Inter, sans-serif", cursor: "pointer" }}
              >
                Nouveau constat
              </button>
            </div>
            {notice && (
              <p role="status" style={{ margin: 0, fontSize: 13, color: "var(--vg-ink-2)", background: "#fff", border: "1px solid var(--vg-edge)", borderRadius: 8, padding: "6px 10px" }}>
                {notice}
              </p>
            )}
            <NCRCard run={run} selected={selected} onSelect={setSelected} onCorrect={onCorrect} />
            <HumanDecision run={run} onSign={onSign} onStartCorrect={() => setNotice("Double-cliquez un champ pour le corriger. La correction est tracée.")} />
          </section>
        </main>
      )}

      <footer style={{ margin: 0, padding: "0 24px 20px", fontSize: 12, color: "var(--vg-muted)" }}>
        <p style={{ margin: 0 }}>
          Cas d'école fictif : appliquer les technologies Mistral à un cas d'usage industriel (contrôle visuel soudure). Aucun client, aucune entreprise réelle. Cas, procédure PQ-SOUD-07, noms, mesures et temps de traitement fictifs. Normes citées réelles :
          ISO 5817:2023, ISO 6520-1, EN 9100.
        </p>
        <p style={{ margin: "4px 0 0" }}>{tier === "api" ? "Appels réels à l’API Mistral (Large 4, OCR 4.1, Voxtral)." : HONEST_TIER_NOTE}</p>
      </footer>

      {showHelp && (
        <div
          role="dialog"
          aria-label="Raccourcis"
          style={{ position: "fixed", inset: 0, zIndex: 50, background: "rgba(11,13,15,.5)", display: "flex", alignItems: "center", justifyContent: "center" }}
          onClick={() => setShowHelp(false)}
        >
          <div style={{ background: "#fff", borderRadius: 14, padding: 20, minWidth: 300 }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: "0 0 10px", font: "700 18px var(--vg-font-display)" }}>Raccourcis de présentation</h3>
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 14, lineHeight: 1.8 }}>
              <li><b>1</b> Triage, cas 017 · <b>2</b> cas bloqué 018</li>
              <li><b>3</b> Capture terrain · <b>4</b> Banc d’essai · <b>5</b> Déploiement</li>
              <li><b>R</b> rejouer la séquence · <b>T</b> changer de tier</li>
              <li><b>?</b> cette aide</li>
            </ul>
          </div>
        </div>
      )}

      {showImport && <ImportDialog tier={tier} onClose={() => setShowImport(false)} />}
    </div>
  );
}

function SourcePanelWrapper({ run, selected, tier, registry }: { run: RunOutput; selected: FieldKey; tier: TierId; registry: Registry }) {
  const [src, setSrc] = useState<{ kind: string; title: string; body: string; foot: string } | null>(null);
  useEffect(() => {
    let cancelled = false;
    import("@/lib/source").then((m) => {
      if (!cancelled) setSrc(m.buildSource(selected, run, TIERS[tier].visionLabel, registry));
    });
    return () => {
      cancelled = true;
    };
  }, [selected, run, tier, registry]);
  if (!src) return null;
  return <SourcePanel src={src} />;
}
