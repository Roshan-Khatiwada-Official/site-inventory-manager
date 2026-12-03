// Lets an admin type "+350" or "-200" into a running-total amount field to
// add/subtract from the last saved value instead of recomputing it by hand.
// A plain number ("1650") still just replaces the value as usual.
export function resolveAmountExpression(base: number, draft: string): number {
  const t = draft.trim();
  if (t.startsWith('+') || t.startsWith('-')) {
    const delta = Number(t);
    return Number.isNaN(delta) ? base : base + delta;
  }
  const n = Number(t);
  return Number.isNaN(n) ? base : n;
}
