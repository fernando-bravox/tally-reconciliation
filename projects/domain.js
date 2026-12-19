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
  reconcile(s, "4101,3250\n4102,7500\n4104,1000");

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
    case "match":
      reconcile(s, a.text);
      break;
    default:
      throw Error("Unknown operation.");
  }
  s.version++;
  return s;
}
