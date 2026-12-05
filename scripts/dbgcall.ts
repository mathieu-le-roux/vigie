import { Mistral } from "@mistralai/mistralai";
import { z } from "zod";
import { NCRDraft } from "../lib/schema";
const client = new Mistral({ apiKey: process.env.MISTRAL_API_KEY! });
const jsonSchema = z.toJSONSchema(NCRDraft, { target: "draft-7" }) as Record<string, unknown>;
delete jsonSchema.$schema;
async function main(){ const res = await client.chat.complete({
  model: "mistral-large-4-0",
  temperature: 0,
  messages: [{ role: "user", content: "Produis un brouillon NCR minimal pour le cas NC-2026-0412-017 : 3 pores débouchants 2017, d max 2,6 mm, niveau C exigé. Réponds en JSON conforme au schéma." }],
  responseFormat: { type: "json_schema", jsonSchema: { name: "ncr_draft", schemaDefinition: jsonSchema, strict: true } },
});
const c = res.choices?.[0]?.message?.content;
console.log(typeof c === "string" ? c.slice(0, 200) : JSON.stringify(c).slice(0, 200)); } main();
