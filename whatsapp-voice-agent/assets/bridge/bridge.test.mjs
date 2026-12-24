import { test } from "node:test";
import assert from "node:assert/strict";
import { wantsCall, callingHours } from "./consent.mjs";
import { buildSession, formatHistory } from "./context.mjs";
import { phoneKey, phoneSet } from "./phone.mjs";

const NOW = Date.parse("2026-12-19T14:00:00Z"); // Saturday, 11:00 in São Paulo
const m = (direction, text, minutesAgo) => ({ direction, text, sent_at: new Date(NOW - minutesAgo * 60000).toISOString() });

test("a yes after our call offer means call", () => {
  assert.equal(wantsCall([m("in", "pode sim, me liga", 1), m("out", "Posso te ligar 5 minutinhos?", 10)], NOW), true);
});
test("no offer from us means no call, even if the lead says yes", () => {
  assert.equal(wantsCall([m("in", "pode sim", 1), m("out", "O que acha?", 10)], NOW), false);
});
test("a no or a later time is not a yes", () => {
  for (const reply of ["agora não", "pode ligar depois", "não posso", "me liga amanhã", "mais tarde"])
    assert.equal(wantsCall([m("in", reply, 1), m("out", "Posso te ligar agora?", 5)], NOW), false, reply);
});
test("an old offer has expired and only the latest reply counts", () => {
  assert.equal(wantsCall([m("in", "pode", 1), m("out", "Posso te ligar?", 25 * 60)], NOW), false);
  assert.equal(wantsCall([m("in", "não, pensando bem não", 1), m("in", "pode", 3), m("out", "Posso te ligar?", 5)], NOW), false);
});
test("calling hours are 9h to 19h, Monday to Saturday", () => {
  assert.equal(callingHours(new Date("2026-12-19T14:00:00Z")), true);
  assert.equal(callingHours(new Date("2026-12-19T23:00:00Z")), false);
  assert.equal(callingHours(new Date("2026-12-20T14:00:00Z")), false);
});
test("history is oldest first, labeled, and keeps the newest lines", () => {
  assert.equal(formatHistory([m("in", "Opa", 1), m("out", "Boa tarde!", 2)]), "19/12 10:58 Eu: Boa tarde!\n19/12 10:59 Lead: Opa");
  const out = formatHistory(Array.from({ length: 50 }, (_, i) => m("in", `mensagem ${i}`, 100 - i)), 200);
  assert.ok(out.length <= 200 && out.endsWith("mensagem 49"));
});
test("the greeting works with and without a name", () => {
  const known = buildSession({ direction: "out", name: "Marina", history: "x", owner: "Ana" });
  assert.equal(known.config_overrides.initial_message, "Opa, Marina! Aqui é o assistente de voz de Ana, tudo bem?");
  const unknown = buildSession({ direction: "in", name: "", history: "", owner: "Ana", greeting: "Alô{name}, é da {owner}." });
  assert.equal(unknown.config_overrides.initial_message, "Alô, é da Ana.");
  assert.match(unknown.dynamic_variables.lead_context, /Nenhuma conversa/);
});
test("Brazilian numbers match with or without the extra 9", () => {
  assert.equal(phoneKey("+55 (11) 98765-4321"), phoneKey("551187654321"));
  assert.ok(phoneSet("5511987654321, 351912345678").has(phoneKey("351912345678")));
});
