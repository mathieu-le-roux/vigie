import { NextResponse } from "next/server";
import { appendAudit, readAudit } from "@/lib/data";

export async function POST(req: Request) {
  const body = await req.json();
  appendAudit({ kind: "action", ...body });
  return NextResponse.json({ ok: true });
}

export async function GET() {
  return NextResponse.json({ entries: readAudit().slice(-100) });
}
