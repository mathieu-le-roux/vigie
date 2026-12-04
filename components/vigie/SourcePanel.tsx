"use client";

import type { SourceContent } from "@/lib/source";

export function SourcePanel({ src }: { src: SourceContent }) {
  return (
    <div
      style={{
        flex: 1,
        background: "#fff",
        border: "1.5px solid #1747E6",
        borderRadius: 14,
        padding: "14px 16px",
        display: "flex",
        flexDirection: "column",
        gap: 6,
      }}
    >
      <span style={{ font: "500 12px var(--vg-font-mono)", color: "#1747E6" }}>Source · {src.kind}</span>
      <h2 style={{ margin: 0, font: "600 16px var(--vg-font-display)" }}>{src.title}</h2>
      <p style={{ margin: 0, fontSize: 13.5, color: "#22272C" }}>{src.body}</p>
      <p style={{ margin: "4px 0 0", fontSize: 12, color: "var(--vg-muted)" }}>{src.foot}</p>
    </div>
  );
}
