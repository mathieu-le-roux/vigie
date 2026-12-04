import fs from "node:fs";
import path from "node:path";
import { notFound } from "next/navigation";
import { isCaseId, loadCase, loadRegistry, CASE_IDS } from "@/lib/data";
import { RunOutput } from "@/lib/schema";
import { TriageView } from "@/components/vigie/TriageView";
import { ImportResult } from "@/components/vigie/ImportResult";


function loadLatestRun(caseId: string): RunOutput | null {
  // Dernier passage réel disponible côté serveur (dév local). Sur Vercel, seules
  // les fixtures du dépôt existent : l'UI le dit et « Relancer » fait un passage réel.
  const short = caseId.slice(-3);
  const fixture = path.join(process.cwd(), "data", "fixtures", `${short}-output.json`);
  const runPath = path.join(process.cwd(), "data", "runs", `${short}-output.json`);
  try {
    if (fs.existsSync(runPath)) {
      return RunOutput.parse(JSON.parse(fs.readFileSync(runPath, "utf8")));
    }
    return RunOutput.parse(JSON.parse(fs.readFileSync(fixture, "utf8")));
  } catch {
    return null;
  }
}

export default async function TriagePage({ params }: { params: Promise<{ caseId: string }> }) {
  const { caseId } = await params;

  if (caseId === "nouveau") {
    return <ImportResult registry={loadRegistry()} />;
  }
  if (!isCaseId(caseId)) notFound();

  const run = loadLatestRun(caseId);
  if (!run) notFound();

  const assets = loadCase(caseId);
  const other = CASE_IDS.find((c) => c !== caseId)!;

  return (
    <TriageView
      initialRun={run}
      photoPath={assets.photoPath}
      fichePath={assets.fichePath}
      notePath={assets.notePath}
      otherCaseId={other}
      registry={loadRegistry()}
    />
  );
}
