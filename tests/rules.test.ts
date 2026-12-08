import { test } from "node:test";
import assert from "node:assert/strict";
import { partConcordance } from "../lib/rules";

test("concordance pièce : marquage craie pièce + bloc + poste", () => {
  assert.equal(partConcordance("L-27", "L-27 / B412 · S4"), true);
  assert.equal(partConcordance("L-27", "L-21 / B412 · S4"), false);
  assert.equal(partConcordance("L-27", "L-27"), true);
  assert.equal(partConcordance("L-27", null), null); // contrôle impossible, pas de verdict
  assert.equal(partConcordance(null, "L-27"), null);
  assert.equal(partConcordance("L-08", "L-33 B405 S6"), false);
  assert.equal(partConcordance("L-19", "L-27 / B412 · S6"), false);
});
