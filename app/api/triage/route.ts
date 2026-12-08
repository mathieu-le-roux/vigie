import { isCaseId, type CaseId } from "@/lib/data";
import { runPipeline, loadCaseBuffers, type PipelineInput } from "@/lib/pipeline";
import { TIERS, type TierId } from "@/lib/tiers";

export const maxDuration = 120;

// Rate-limit simple : 10 runs par IP et par jour (mémoire d'instance — tripwire,
// pas une barrière ; le crédit API reste borné par le prépayé).
const hits = new Map<string, { day: string; n: number }>();
function allowed(ip: string): boolean {
  const day = new Date().toISOString().slice(0, 10);
  const h = hits.get(ip);
  if (!h || h.day !== day) { hits.set(ip, { day, n: 1 }); return true; }
  if (h.n >= 10) return false;
  h.n++;
  return true;
}

// POST /api/triage — JSON {caseId, tier} pour les cas du kit, ou multipart
// (photo, fiche, note?, station, bloc, tier) pour un import. Réponse : SSE.
export async function POST(req: Request) {
  const ip = (req.headers.get("x-forwarded-for") ?? "inconnu").split(",")[0].trim();
  if (!allowed(ip)) {
    return Response.json({ error: "Limite de démonstration atteinte (10 runs/jour)." }, { status: 429 });
  }
  const ct = req.headers.get("content-type") ?? "";
  const encoder = new TextEncoder();
  const stream = new TransformStream();
  const writer = stream.writable.getWriter();
  const send = async (obj: unknown) => {
    await writer.write(encoder.encode(`data: ${JSON.stringify(obj)}\n\n`));
  };

  (async () => {
    try {
      let input: PipelineInput;
      if (ct.includes("multipart/form-data")) {
        const fd = await req.formData();
        const tier = String(fd.get("tier") ?? "api") as TierId;
        if (!TIERS[tier]) throw new Error("tier inconnu");
        const photo = fd.get("photo") as File | null;
        const fiche = fd.get("fiche") as File | null;
        const note = fd.get("note") as File | null;
        if (!photo || !fiche) throw new Error("photo et fiche obligatoires");
        input = {
          caseId: "NOUVEAU-CONSTAT",
          tier,
          photo: Buffer.from(await photo.arrayBuffer()),
          photoMime: photo.type || "image/jpeg",
          fiche: Buffer.from(await fiche.arrayBuffer()),
          ficheMime: fiche.type || "image/png",
          note: note && note.size > 0 ? Buffer.from(await note.arrayBuffer()) : null,
          noteName: note?.name ?? null,
        };
      } else {
        const body = await req.json();
        const caseId = String(body.caseId ?? "");
        const tier = String(body.tier ?? "api") as TierId;
        if (!isCaseId(caseId)) throw new Error("cas inconnu");
        if (!TIERS[tier]) throw new Error("tier inconnu");
        input = { caseId, tier, ...loadCaseBuffers(caseId as CaseId) };
      }
      const run = await runPipeline(input, (e) => void send({ type: "step", ...e }));
      await send({ type: "result", run });
    } catch (e) {
      await send({ type: "error", message: (e as Error).message });
    } finally {
      await writer.close();
    }
  })();

  return new Response(stream.readable, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
