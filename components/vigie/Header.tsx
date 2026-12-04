"use client";

import { TIERS, type TierId, HONEST_TIER_NOTE } from "@/lib/tiers";

export function Logo({ size = 26 }: { size?: number }) {
  return (
    <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
      <svg width={size} height={size} viewBox="0 0 26 26" aria-hidden="true">
        <circle cx="13" cy="13" r="9" fill="none" stroke="#ffffff" strokeWidth="1.6" />
        <path d="M13 1v6M13 19v6M1 13h6M19 13h6" stroke="#ffffff" strokeWidth="1.6" />
        <circle cx="13" cy="13" r="2.6" fill="#E8251A" />
      </svg>
      <span
        style={{
          fontFamily: "var(--vg-font-display)",
          fontWeight: 700,
          fontSize: size * 0.7,
          letterSpacing: ".06em",
          color: "#fff",
        }}
      >
        VIGIE
      </span>
    </span>
  );
}

export function Header({
  tier,
  onTier,
  running,
  caseId,
}: {
  tier: TierId;
  onTier: (t: TierId) => void;
  running: boolean;
  caseId?: string;
}) {
  const t = TIERS[tier];
  return (
    <header
      style={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        gap: "12px 20px",
        padding: "12px 24px",
        background: "var(--vg-dark)",
        color: "#fff",
      }}
    >
      <a href="/triage/NC-2026-0412-017" style={{ textDecoration: "none" }}>
        <Logo />
      </a>
      <nav aria-label="Emplacement" style={{ display: "flex", gap: 8, alignItems: "center", color: "#AEB6BD", fontSize: 13 }}>
        <span>Atelier coque</span>
        <span aria-hidden="true">›</span>
        <span>Bloc 412</span>
        <span aria-hidden="true">›</span>
        <span style={{ color: "#fff" }}>Poste S4</span>
      </nav>
      <div style={{ flex: "1 1 20px" }} />
      {caseId && (
        <span
          style={{
            fontFamily: "var(--vg-font-mono)",
            fontWeight: 500,
            fontSize: 13,
            padding: "4px 8px",
            borderRadius: 6,
            background: "#1E2226",
            whiteSpace: "nowrap",
          }}
        >
          {caseId}
        </span>
      )}
      <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", fontSize: 12, lineHeight: 1.35 }}>
        <span style={{ fontFamily: "var(--vg-font-mono)", color: "#fff" }}>{t.modelsLine}</span>
        <span style={{ color: "#AEB6BD" }}>{t.dataLine}</span>
      </div>
      <div
        role="group"
        aria-label="Lieu d’exécution des modèles"
        title={HONEST_TIER_NOTE}
        style={{ display: "flex", background: "#1E2226", borderRadius: 10, padding: 3, gap: 2 }}
      >
        {(Object.keys(TIERS) as TierId[]).map((id) => (
          <button
            key={id}
            aria-pressed={id === tier}
            disabled={running}
            onClick={() => onTier(id)}
            style={{
              minHeight: 38,
              padding: "0 14px",
              border: 0,
              borderRadius: 8,
              font: "500 13px Inter, sans-serif",
              cursor: running ? "wait" : "pointer",
              background: id === tier ? "#ffffff" : "transparent",
              color: id === tier ? "#0B0D0F" : "#C9D0D6",
            }}
          >
            {TIERS[id].label}
          </button>
        ))}
      </div>
    </header>
  );
}
