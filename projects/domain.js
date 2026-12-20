import { reconcile } from "./settlement.js";
export function seed(school) {
  const s = {
    version: 0,
    bills: [
      { id: 4101, amount: 3250, paid: true },
      { id: 4102, amount: 8000, paid: true },
      { id: 4103, amount: 4400, paid: true },
    ],
  };
  s.feed = "4101,3250\n4102,7500\n4104,1000";
  reconcile(s, s.feed);

  return s;
}
export function apply(source, a) {
  if (a.version !== source.version)
    throw Error("Workspace changed. Refresh and try again.");
  if (
    ["move", "issue", "alert", "advance"].includes(a.type) &&
    (typeof a.label !== "string" || !a.label.trim() || a.label.length > 70)
  )
    throw Error("Enter a short description.");
  const s = structuredClone(source);
  switch (a.type) {
    case "create":
    case "update":
    case "delete": {
      const rows = (s.batches ??= []);
      const index = rows.findIndex((row) => row.id === a.id);
      const previous = rows[index];
      if (a.type !== "create" && !previous) throw Error("Invalid record.");
      if (a.type === "delete") {
        rows.splice(index, 1);
        break;
      }
      if (typeof a.label !== "string" || !a.label.trim() || a.label.length > 70)
        throw Error("Enter a short description.");
      const label = a.label.trim();
      apply(s, {
        version: s.version,
        type: "match",
        ledger: a.ledger,
        text: a.text,
      });
      if (typeof a.ledger !== "string") throw Error("Invalid ledger.");
      const fields = { label, ledger: a.ledger, text: a.text };
      if (a.type === "create") rows.unshift({ ...fields, id: s.version + 1 });
      else Object.assign(previous, fields);
      break;
    }
    case "match":
      if (a.ledger != null) {
        if (typeof a.ledger !== "string" || a.ledger.length > 3500)
          throw Error("Invalid ledger.");
        const ids = new Set();
        s.bills = a.ledger
          .trim()
          .split(/\r?\n/)
          .map((line) => {
            const m = /^(\d{4,8}),(\d{1,7})$/.exec(line.trim());
            if (!m || ids.has(+m[1]) || +m[2] < 1)
              throw Error("Invalid ledger.");
            ids.add(+m[1]);
            return { id: +m[1], amount: +m[2], paid: true };
          });
      }
      s.feed = a.text;
      reconcile(s, a.text);
      break;
    default:
      throw Error("Unknown operation.");
  }
  s.version++;
  return s;
}
