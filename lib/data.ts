// VIGIE · accès aux données locales (kit). Aucune base de données.
import fs from "node:fs";
import path from "node:path";
import type { Excerpt } from "./schema";

const ROOT = process.cwd();
const DATA = path.join(ROOT, "data");

export const CASE_IDS = ["NC-2026-0412-017", "NC-2026-0412-018"] as const;
export type CaseId = (typeof CASE_IDS)[number];

export function isCaseId(id: string): id is CaseId {
  return (CASE_IDS as readonly string[]).includes(id);
}

export interface CaseAssets {
  id: CaseId;
  photoPath: string; // public URL
  fichePath: string;
  notePath: string | null;
  photoAbs: string;
  ficheAbs: string;
  noteAbs: string | null;
  attendu: Record<string, unknown>;
}

export function loadCase(id: CaseId): CaseAssets {
  const dir = path.join(DATA, "cas", id);
  const pubDir = path.join(ROOT, "public", "cas", id);
  const noteCandidates = ["note.mp3", "note.m4a", "note.wav"];
  const noteFile = noteCandidates.find((f) => fs.existsSync(path.join(pubDir, f))) ?? null;
  return {
    id,
    photoPath: `/cas/${id}/photo.jpg`,
    fichePath: `/cas/${id}/fiche.png`,
    notePath: noteFile ? `/cas/${id}/${noteFile}` : null,
    photoAbs: path.join(dir, "photo.jpg"),
    ficheAbs: path.join(dir, "fiche.png"),
    noteAbs: noteFile ? path.join(dir, noteFile) : null,
    attendu: JSON.parse(fs.readFileSync(path.join(dir, "attendu.json"), "utf8")),
  };
}

export interface PieceInfo {
  designation: string;
  bloc: string;
  materiau: string;
  epaisseur_mm: number;
  structure: string;
  niveau_iso5817: "B" | "C" | "D";
  zone_classee_securite: boolean;
}
export interface Registry {
  pieces: Record<string, PieceInfo>;
  dmos: Record<string, { procede_iso4063: string; procede_nom: string; assemblage: string; materiau: string; epaisseurs_mm: number[]; position: string }>;
  postes: Record<string, { atelier: string; chef_equipe: string; ingenieur_soudage: string }>;
}

export function loadRegistry(): Registry {
  return JSON.parse(fs.readFileSync(path.join(DATA, "registres", "pieces.json"), "utf8"));
}

export interface IsoRule {
  id: string;
  iso6520_ref: string;
  name_fr: string;
  measure?: string;
  by_thickness?: Array<Record<string, unknown>>;
  levels?: Record<string, unknown>;
  excerpt_fr: string;
}
export function loadIsoRules(): { rules: IsoRule[] } {
  return JSON.parse(fs.readFileSync(path.join(DATA, "standards", "iso5817-regles.json"), "utf8"));
}

export interface HistoryEntry {
  date: string;
  poste: string;
  iso6520_ref: string;
  ncr: string;
}
export function loadHistory(): HistoryEntry[] {
  return JSON.parse(fs.readFileSync(path.join(DATA, "historique", "indications.json"), "utf8")).indications;
}

// Découpe la procédure PQ-SOUD-07 en extraits citables S:PQ-SOUD-07§x.y
export function loadProcedureExcerpts(): Excerpt[] {
  const md = fs.readFileSync(path.join(DATA, "procedures", "PQ-SOUD-07.md"), "utf8");
  const out: Excerpt[] = [];
  const re = /§(\d+\.\d+)\s+([\s\S]+?)(?=§\d+\.\d+|## |$)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(md)) !== null) {
    const id = `S:PQ-SOUD-07§${m[1]}`;
    const text = m[2].replace(/\s+/g, " ").trim();
    if (text) out.push({ id, title: `PQ-SOUD-07 §${m[1]}`, text });
  }
  return out;
}

export function loadStandardExcerpts(): Excerpt[] {
  return loadIsoRules().rules.map((r) => ({
    id: r.id,
    title: `ISO 5817 · ${r.iso6520_ref} ${r.name_fr}`,
    text: r.excerpt_fr,
  }));
}

export function loadAllExcerpts(): Excerpt[] {
  return [...loadProcedureExcerpts(), ...loadStandardExcerpts()];
}

// Journal d'audit append-only (JSONL). Sur Vercel le FS projet est en lecture seule :
// on bascule sur /tmp (éphémère) et le README le dit.
const AUDIT_LOCAL = path.join(DATA, "audit.jsonl");
const AUDIT_TMP = "/tmp/vigie-audit.jsonl";
function auditTarget(): string {
  try {
    fs.appendFileSync(AUDIT_LOCAL, "", "utf8");
    return AUDIT_LOCAL;
  } catch {
    return AUDIT_TMP;
  }
}
export function appendAudit(entry: Record<string, unknown>): void {
  const line = JSON.stringify({ ts: new Date().toISOString(), ...entry }) + "\n";
  fs.appendFileSync(auditTarget(), line, "utf8");
}
export function readAudit(): Array<Record<string, unknown>> {
  const t = fs.existsSync(AUDIT_LOCAL) ? AUDIT_LOCAL : AUDIT_TMP;
  if (!fs.existsSync(t)) return [];
  return fs
    .readFileSync(t, "utf8")
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l));
}

const CORR_LOCAL = path.join(DATA, "corrections.jsonl");
const CORR_TMP = "/tmp/vigie-corrections.jsonl";
export function appendCorrection(entry: Record<string, unknown>): void {
  const line = JSON.stringify({ ts: new Date().toISOString(), ...entry }) + "\n";
  try {
    fs.appendFileSync(CORR_LOCAL, line, "utf8");
  } catch {
    fs.appendFileSync(CORR_TMP, line, "utf8");
  }
}
