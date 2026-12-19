// A strict two-column feed keeps ambiguous exports out of the comparison.
export function reconcile(s, text) {
  if (typeof text !== "string" || text.length > 8000)
    throw Error("Use a smaller batch.");
  const seen = new Map();
  for (const line of text.trim().split(/\r?\n/)) {
    const match = /^(\d{4,8}),(\d{1,7})$/.exec(line.trim());
    if (!match)
      throw Error("Expected invoice number,amount in cents per line.");
    const id = Number(match[1]);
    seen.set(id, [...(seen.get(id) || []), Number(match[2])]);
  }
  const paid = s.bills.filter((b) => b.paid);
  s.report = [...new Set([...paid.map((b) => b.id), ...seen.keys()])].map(
    (id) => {
      const values = seen.get(id) || [],
        expected = paid.find((b) => b.id === id)?.amount;
      return {
        id,
        values,
        expected,
        status:
          values.length > 1
            ? "Duplicate"
            : !values.length
              ? "Missing"
              : expected === undefined
                ? "Unlinked"
                : expected !== values[0]
                  ? "Mismatch"
                  : "Matched",
      };
    },
  );
}
