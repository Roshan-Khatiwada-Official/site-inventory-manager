// Lets an admin type a sum/difference straight into a running-total amount
// field — e.g. "1300+350" or "1300-350" — instead of computing it by hand
// first. A plain number ("1650") still just replaces the value as usual.
// A lone leading "+200" / "-200" (no base number typed) adds/subtracts from
// whatever was last saved.
export function resolveAmountExpression(base: number, draft: string): number {
  const t = draft.trim().replace(/\s+/g, '');
  if (t === '') return base;
  if (/^[0-9.]+([+-][0-9.]+)+$/.test(t)) {
    const terms: string[] = t.match(/[+-]?[0-9.]+/g) || [];
    return terms.reduce((sum: number, term: string) => sum + Number(term), 0);
  }
  if (t.startsWith('+') || t.startsWith('-')) {
    const delta = Number(t);
    return Number.isNaN(delta) ? base : base + delta;
  }
  const n = Number(t);
  return Number.isNaN(n) ? base : n;
}
