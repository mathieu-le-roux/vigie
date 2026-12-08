"use client";

import { useEffect, useRef } from "react";
import { withBypass } from "@/lib/bypass";
import gsap from "gsap";
import type { RunOutput } from "@/lib/schema";

// Panneau photo : image réelle + régions P# (bbox normalisées) + séquence de scan GSAP.
export function PhotoPanel({
  run,
  photoPath,
  activeEvidence,
  replayKey,
}: {
  run: RunOutput;
  photoPath: string;
  activeEvidence: Set<string>;
  replayKey: number; // incrémenté pour rejouer la séquence (touche R)
}) {
  const scanRef = useRef<HTMLDivElement>(null);
  const markersRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;
    const scan = scanRef.current;
    const markers = markersRef.current?.querySelectorAll("[data-marker]");
    if (!scan || !markers) return;
    const tl = gsap.timeline();
    tl.fromTo(
      scan,
      { top: "-20%", opacity: 0 },
      { top: "100%", opacity: 1, duration: 2.4, ease: "power2.inOut", delay: 0.3 }
    ).set(scan, { opacity: 0 });
    tl.fromTo(
      markers,
      { opacity: 0, scale: 0.3 },
      { opacity: 1, scale: 1, duration: 0.45, ease: "back.out(1.7)", stagger: 0.15 },
      "-=0.7"
    );
    return () => {
      tl.kill();
    };
  }, [replayKey, run]);

  const mesure = run.draft.fields.mesure;
  const showCallout = !run.draft.blocked && mesure.d_fiche_mm !== null;

  return (
    <div style={{ background: "var(--vg-dark-2)", borderRadius: 14, overflow: "hidden", border: "1px solid var(--vg-dark)" }}>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          gap: "6px 12px",
          padding: "10px 14px",
          color: "#C9D0D6",
          fontSize: 12,
        }}
      >
        <span>
          <b style={{ color: "#fff", fontWeight: 600 }}>Photo</b> · poste S4 · lumière rasante
        </span>
        <span style={{ fontFamily: "var(--vg-font-mono)" }}>
          {run.sharpness.usable ? "jauge détectée · échelle calibrée" : `netteté ${run.sharpness.score.toFixed(2).replace(".", ",")} < seuil ${run.sharpness.threshold.toFixed(2).replace(".", ",")} · inexploitable`}
        </span>
      </div>
      <div style={{ position: "relative", aspectRatio: "10 / 7", overflow: "hidden" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={withBypass(photoPath)}
          alt="Cordon de soudure bout à bout sur tôle d’acier"
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", display: "block" }}
        />
        <div ref={markersRef}>
          {run.draft.regions.map((r) => {
            const active = activeEvidence.has(r.id);
            const [x0, y0, x1, y1] = r.bbox;
            const isRound = r.label.toLowerCase().includes("pore");
            return (
              <div
                key={r.id}
                data-marker
                style={{
                  position: "absolute",
                  left: `${x0 * 100}%`,
                  top: `${y0 * 100}%`,
                  width: `${(x1 - x0) * 100}%`,
                  height: `${(y1 - y0) * 100}%`,
                  borderRadius: isRound ? "50%" : 8,
                  border: `2px solid ${active ? "#9DB8FF" : "rgba(255,255,255,.5)"}`,
                  boxShadow: active ? "0 0 0 5px rgba(127,162,255,.3)" : "none",
                  transition: "border-color .18s, box-shadow .18s",
                }}
              >
                <span
                  style={{
                    position: "absolute",
                    top: -24,
                    left: 0,
                    padding: "1px 6px",
                    borderRadius: 6,
                    font: "500 11px var(--vg-font-mono)",
                    background: active ? "#1747E6" : "rgba(11,13,15,.78)",
                    color: "#fff",
                    transition: "background .18s",
                  }}
                >
                  {r.id}
                </span>
              </div>
            );
          })}
        </div>
        {showCallout && (
          <div
            className="vg-up"
            style={{
              position: "absolute",
              left: "44.5%",
              top: "59.5%",
              transform: "translateX(-50%)",
              padding: "2px 7px",
              borderRadius: 6,
              background: "rgba(11,13,15,.82)",
              color: "#fff",
              font: "500 12px var(--vg-font-mono)",
              whiteSpace: "nowrap",
              animationDelay: "2.7s",
            }}
          >
            d = {String(mesure.d_fiche_mm).replace(".", ",")} mm
          </div>
        )}
        <div
          ref={scanRef}
          aria-hidden="true"
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: "-20%",
            height: 96,
            background:
              "linear-gradient(to bottom, rgba(23,71,230,0), rgba(23,71,230,.16) 82%, rgba(127,162,255,.85) 100%)",
            borderBottom: "2px solid #9DB8FF",
            pointerEvents: "none",
            opacity: 0,
          }}
        />
      </div>
    </div>
  );
}
