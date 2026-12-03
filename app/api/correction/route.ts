import { NextResponse } from "next/server";
import { appendCorrection, appendAudit } from "@/lib/data";

export async function POST(req: Request) {
  const body = await req.json();
  appendCorrection(body);
  appendAudit({ kind: "correction", case_id: body.case_id, field: body.field });
  return NextResponse.json({ ok: true });
}
