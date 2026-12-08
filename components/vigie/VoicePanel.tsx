"use client";

import { useEffect, useRef, useState } from "react";
import { withBypass } from "@/lib/bypass";
import type { RunOutput } from "@/lib/schema";
import { TIERS, type TierId } from "@/lib/tiers";

// Note vocale : forme d'onde calculée du vrai audio (Web Audio API, pics), lecture, segments V#.
// Voix de démo synthétique (Voxtral TTS 3), signalée sous le panneau.
export function VoicePanel({
  run,
  notePath,
  tier,
  activeEvidence,
}: {
  run: RunOutput;
  notePath: string | null;
  tier: TierId;
  activeEvidence: Set<string>;
}) {
  const [peaks, setPeaks] = useState<number[] | null>(null);
  const [playing, setPlaying] = useState(false);
  const [duration, setDuration] = useState<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!notePath) return;
      try {
        const buf = await fetch(notePath).then((r) => r.arrayBuffer());
        const ctx = new OfflineAudioContext(1, 1, 44100);
        const audio = await ctx.decodeAudioData(buf);
        if (cancelled) return;
        setDuration(audio.duration);
        const data = audio.getChannelData(0);
        const N = 48;
        const block = Math.floor(data.length / N);
        const out: number[] = [];
        for (let i = 0; i < N; i++) {
          let max = 0;
          for (let j = 0; j < block; j += 16) {
            const v = Math.abs(data[i * block + j]);
            if (v > max) max = v;
          }
          out.push(max);
        }
        setPeaks(out);
      } catch {
        setPeaks(null);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [notePath]);

  const activeIds = run.voice_segments.filter((s) => activeEvidence.has(s.id)).map((s) => s.id);
  const citedRange =
    activeIds.length > 0 && duration
      ? [
          Math.min(...run.voice_segments.filter((s) => activeIds.includes(s.id)).map((s) => s.start_s)) / duration,
          Math.max(...run.voice_segments.filter((s) => activeIds.includes(s.id)).map((s) => s.end_s)) / duration,
        ]
      : null;

  const toggle = () => {
    if (!audioRef.current) return;
    if (playing) {
      audioRef.current.pause();
    } else {
      audioRef.current.play();
    }
  };

  const transcript = run.voice_segments.map((s) => s.text).join(" ");
  const mmss = duration ? `0:${String(Math.round(duration)).padStart(2, "0")}` : "—";

  return (
    <div
      style={{
        background: "#fff",
        border: "1px solid var(--vg-edge)",
        borderRadius: 14,
        padding: "14px 16px",
        display: "flex",
        flexDirection: "column",
        gap: 10,
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8, flexWrap: "wrap" }}>
        <h2 style={{ margin: 0, font: "600 15px var(--vg-font-display)" }}>Note vocale · {mmss}</h2>
        <span style={{ font: "500 12px var(--vg-font-mono)", color: "var(--vg-muted)" }}>{TIERS[tier].sttLabel}</span>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        {notePath && (
          <button
            onClick={toggle}
            aria-label={playing ? "Pause" : "Écouter la note vocale"}
            style={{
              flex: "none",
              width: 36,
              height: 36,
              borderRadius: "50%",
              border: "1px solid var(--vg-edge)",
              background: "#fff",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {playing ? (
              <svg width="12" height="12" viewBox="0 0 12 12"><rect x="1.5" y="1" width="3" height="10" fill="#0B0D0F" /><rect x="7.5" y="1" width="3" height="10" fill="#0B0D0F" /></svg>
            ) : (
              <svg width="12" height="12" viewBox="0 0 12 12"><path d="M3 1.5v9l7-4.5z" fill="#0B0D0F" /></svg>
            )}
          </button>
        )}
        <div aria-hidden="true" style={{ display: "flex", alignItems: "center", gap: 2, height: 40, flex: 1 }}>
          {(peaks ?? Array.from({ length: 48 }, () => 0.2)).map((p, i, arr) => {
            const frac = i / arr.length;
            const inCited = citedRange ? frac >= citedRange[0] && frac <= citedRange[1] : false;
            return (
              <span
                key={i}
                style={{
                  flex: 1,
                  minWidth: 2,
                  borderRadius: 2,
                  height: `${Math.max(3, Math.round(p * 36))}px`,
                  background: inCited ? "#1747E6" : "#B8C0C7",
                  transition: "background .18s",
                }}
              />
            );
          })}
        </div>
      </div>
      <p style={{ margin: 0, fontSize: 15, lineHeight: 1.5 }}>
        « {transcript} »{" "}
        {run.voice_segments.map((s) => (
          <span
            key={s.id}
            style={{
              font: "500 11px var(--vg-font-mono)",
              color: activeEvidence.has(s.id) ? "#fff" : "#1747E6",
              background: activeEvidence.has(s.id) ? "#1747E6" : "transparent",
              borderRadius: 4,
              padding: "1px 3px",
              transition: "background .18s",
            }}
          >
            {s.id}
          </span>
        ))}
      </p>
      <p style={{ margin: 0, fontSize: 12, color: "var(--vg-subtle)" }}>
        Voix de démo synthétique (Voxtral TTS 3) : en usage réel, le contrôleur dicte sa note.
      </p>
      {notePath && (
        <audio
          ref={audioRef}
          src={withBypass(notePath)}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => setPlaying(false)}
        />
      )}
    </div>
  );
}
