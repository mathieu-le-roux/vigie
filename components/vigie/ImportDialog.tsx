"use client";

import { useState } from "react";
import { withBypass } from "@/lib/bypass";
import { useRouter } from "next/navigation";
import type { TierId } from "@/lib/tiers";

// Nouveau constat : photo + fiche + audio optionnel → pipeline live → navigation vers le résultat.
export function ImportDialog({ tier, onClose }: { tier: TierId; onClose: () => void }) {
  const router = useRouter();
  const [photo, setPhoto] = useState<File | null>(null);
  const [fiche, setFiche] = useState<File | null>(null);
  const [note, setNote] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const submit = async () => {
    if (!photo || !fiche) {
      setErr("Photo et fiche sont obligatoires.");
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      const fd = new FormData();
      fd.set("tier", tier);
      fd.set("photo", photo);
      fd.set("fiche", fiche);
      if (note) fd.set("note", note);
      fd.set("station", "S4");
      fd.set("bloc", "412");
      const res = await fetch(withBypass("/api/triage"), { method: "POST", body: fd });
      if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      let finalRun: unknown = null;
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
          if (evt.type === "result") finalRun = evt.run;
          if (evt.type === "error") throw new Error(evt.message);
        }
      }
      if (!finalRun) throw new Error("Pas de résultat");
      sessionStorage.setItem("vigie-import-run", JSON.stringify(finalRun));
      router.push("/triage/nouveau");
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  };

  const fileRow = (label: string, accept: string, setter: (f: File | null) => void, current: File | null, capture?: "user" | "environment") => (
    <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}>
      <span style={{ color: "var(--vg-muted)" }}>{label}</span>
      <input
        type="file"
        accept={accept}
        {...(capture ? { capture } : {})}
        onChange={(e) => setter(e.target.files?.[0] ?? null)}
        style={{ fontSize: 13 }}
      />
      {current && <span style={{ font: "500 11px var(--vg-font-mono)", color: "#1747E6" }}>{current.name}</span>}
    </label>
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Nouveau constat"
      style={{ position: "fixed", inset: 0, zIndex: 50, background: "rgba(11,13,15,.55)", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}
      onClick={onClose}
    >
      <div style={{ background: "#fff", borderRadius: 14, maxWidth: 480, width: "100%", padding: 20, display: "flex", flexDirection: "column", gap: 12 }} onClick={(e) => e.stopPropagation()}>
        <h3 style={{ margin: 0, font: "700 20px var(--vg-font-display)" }}>Nouveau constat</h3>
        <p style={{ margin: 0, fontSize: 13, color: "var(--vg-muted)" }}>
          Le pipeline réel tourne sur les fichiers envoyés (vision, OCR 4.1, Voxtral si une note est jointe).
        </p>
        {fileRow("Photo du défaut (jauge dans le champ)", "image/*", setPhoto, photo, "environment")}
        {fileRow("Fiche FC-VT-03 scannée", "image/*,application/pdf", setFiche, fiche)}
        {fileRow("Note vocale (optionnel)", "audio/*", setNote, note)}
        {err && <p role="alert" style={{ margin: 0, fontSize: 13, color: "var(--vg-deviation)" }}>{err}</p>}
        <div style={{ display: "flex", gap: 8 }}>
          <button
            onClick={submit}
            disabled={busy}
            style={{ minHeight: 44, padding: "0 16px", border: 0, borderRadius: 10, background: "#0B0D0F", color: "#fff", font: "600 14px Inter, sans-serif", cursor: busy ? "wait" : "pointer" }}
          >
            {busy ? "Triage en cours…" : "Lancer le triage"}
          </button>
          <button onClick={onClose} style={{ minHeight: 44, padding: "0 16px", border: "1px solid var(--vg-edge)", borderRadius: 10, background: "#fff", font: "500 14px Inter, sans-serif", cursor: "pointer" }}>
            Annuler
          </button>
        </div>
      </div>
    </div>
  );
}
