import test from "node:test";
import assert from "node:assert/strict";
import { seed, apply } from "../projects/domain.js";
import { run } from "../app/store.js";
const command = { ...{ type: "match", text: "4101,3250" }, version: 0 };
test("Apply a valid change without mutating the original", () => {
  const state = seed("oak");
  const next = apply(state, command);
  assert.equal(next.report.filter((r) => r.status === "Missing").length, 2);
  assert.equal(state.version, 0);
  assert.equal(next.version, 1);
});
test("Reject invalid input", () =>
  assert.throws(() => apply(seed("oak"), { ...command, text: "bad input" })));
test("Serialize competing updates and isolate schools", async () => {
  const id = crypto.randomUUID();
  const outcomes = await Promise.allSettled([
    run(id, "oak", command),
    run(id, "oak", command),
  ]);
  assert.equal(outcomes.filter((x) => x.status === "fulfilled").length, 1);
  assert.equal((await run(id, "bay")).version, 0);
  const db = await globalThis.portfolioDB;
  await (db.close ? db.close() : db.end());
});
test("Additional workflow and state changes", () => {
  const state = seed("oak");
  const n = apply(state, {
    type: "match",
    ledger: "5555,250",
    text: "5555,250",
    version: 0,
  });
  assert.equal(n.report[0].status, "Matched");
  assert.throws(() =>
    apply(state, {
      type: "match",
      ledger: "5555,250\n5555,300",
      text: "5555,250",
      version: 0,
    }),
  );
});

test("batch lifecycle and stale writes", () => {
  let s = seed("oak");
  const data = { ledger: "4101,300", text: "4101,305" };
  function send(type, label, id) {
    s = apply(s, { type, label, id, ...data, version: s.version });
  }
  send("create", "One");
  const rows = () => s.batches;
  const id = rows().find((x) => x.label === "One").id;
  send("update", "Two", id);
  assert.ok(rows().some((x) => x.id === id && x.label === "Two"));
  assert.throws(() => send("update", "  ", id));
  assert.throws(() => apply(s, { type: "delete", id, version: 0 }));
  send("delete", "", id);
  assert.ok(!rows().some((x) => x.id === id));
  send("create", "Next");
  assert.throws(() => send("delete", "", id));
});
