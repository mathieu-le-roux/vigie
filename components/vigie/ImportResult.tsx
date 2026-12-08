"use client";

import { useEffect, useState } from "react";
import BLink from "@/components/vigie/BLink";
import type { RunOutput } from "@/lib/schema";
import type { Registry } from "@/lib/data";
import { TriageView } from "./TriageView";

// Résultat d'un import (« Nouveau constat » / terrain) : lu de sessionStorage.
// Les fichiers importés ne sont pas persistés : photo et fiche du dossier servent d'illustration,
// et l'encart l'indique honnêtement.
export function ImportResult({ registry }: { registry: Registry }) {
  const [run, setRun] = useState<RunOutput | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    const raw = sessionStorage.getItem("vigie-import-run");
    if (!raw) {
      setMissing(true);
      return;
    }
    try {
      setRun(JSON.parse(raw));
    } catch {
      setMissing(true);
    }
  }, []);

  if (missing) {
    return (
      <div style={{ minHeight: "100vh", background: "var(--vg-ground)", padding: 40, fontFamily: "var(--vg-font-text)" }}>
        <p>Aucun constat importé dans cette session.</p>
        <p>
          <BLink href="/triage/NC-2026-0412-017">Retour au triage</BLink>
        </p>
      </div>
    );
  }
  if (!run) return null;

  return (
    <div>
      <div style={{ background: "#0B0D0F", color: "#C9D0D6", padding: "8px 24px", fontSize: 13 }}>
        Constat importé dans cette session (non persisté). Sortie réelle du pipeline sur vos fichiers ; les panneaux
        photo et fiche ci-dessous illustrent avec les images du dossier de démo.
      </div>
      <TriageView
        initialRun={run}
        photoPath={`/cas/NC-2026-0412-017/photo.jpg`}
        fichePath={`/cas/NC-2026-0412-017/fiche.png`}
        notePath={null}
        otherCaseId="NC-2026-0412-017"
        registry={registry}
      />
    </div>
  );
}
