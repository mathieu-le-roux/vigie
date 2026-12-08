"use client";

import type { RunOutput } from "@/lib/schema";
import { withBypass } from "@/lib/bypass";
import { TIERS, type TierId } from "@/lib/tiers";

// Fiche scannée réelle + boîtes OCR 4.1 (include_blocks) en pointillés, tags F# et confiance.
export function FichePanel({
  run,
  fichePath,
  tier,
  activeEvidence,
}: {
  run: RunOutput;
  fichePath: string;
  tier: TierId;
  activeEvidence: Set<string>;
}) {
  return (
    <div
      style={{
        background: "var(--vg-paper)",
        border: "1px solid var(--vg-edge)",
        borderRadius: 4,
        padding: "14px 16px 12px",
        boxShadow: "0 10px 24px rgba(11,13,15,.10)",
        transform: "rotate(-.5deg)",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "baseline",
          gap: 8,
          borderBottom: "1.5px solid var(--vg-dark)",
          paddingBottom: 6,
          marginBottom: 8,
        }}
      >
        <span style={{ fontWeight: 700, fontSize: 13 }}>Fiche de contrôle visuel (VT)</span>
        <span style={{ font: "500 11px var(--vg-font-mono)", color: "var(--vg-muted)" }}>FC-VT-03 · rév. D</span>
      </div>
      <div style={{ position: "relative", width: "100%" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={withBypass(fichePath)} alt="Scan de la fiche FC-VT-03 remplie à la main" style={{ width: "100%", display: "block" }} />
        {run.ocr_blocks.map((b) => {
          if (!b.bbox) return null;
          const active = activeEvidence.has(b.id);
          const [x0, y0, x1, y1] = b.bbox;
          return (
            <div
              key={b.id}
              style={{
                position: "absolute",
                left: `${x0 * 100}%`,
                top: `${y0 * 100}%`,
                width: `${(x1 - x0) * 100}%`,
                height: `${(y1 - y0) * 100}%`,
                outline: active ? "2px solid #1747E6" : "1px dashed #9AA3AA",
                outlineOffset: 2,
                borderRadius: 3,
                background: active ? "rgba(23,71,230,.09)" : "transparent",
                transition: "outline-color .18s, background .18s",
              }}
            >
              <span
                style={{
                  position: "absolute",
                  top: -18,
                  left: 0,
                  font: "500 11px var(--vg-font-mono)",
                  whiteSpace: "nowrap",
                  color: active ? "#1747E6" : "#5F6870",
                  background: "rgba(255,255,255,.85)",
                  padding: "0 3px",
                  borderRadius: 3,
                }}
              >
                {b.id}
                {b.confidence !== null ? ` · ${b.confidence.toFixed(2).replace(".", ",")}` : ""}
              </span>
            </div>
          );
        })}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginTop: 6 }}>
        <span style={{ font: "500 11px var(--vg-font-mono)", color: "var(--vg-muted)" }}>
          scan 300 dpi · {TIERS[tier].ocrLabel}
        </span>
        <svg width="92" height="30" viewBox="0 0 92 30" aria-hidden="true">
          <path
            d="M3 22 C 12 4 18 26 26 14 S 40 6 44 18 S 58 26 64 10 S 80 16 89 8"
            fill="none"
            stroke="#1F2C6E"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      </div>
    </div>
  );
}
