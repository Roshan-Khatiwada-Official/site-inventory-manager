import { prisma } from './prisma.js';
import { nowIso } from './ids.js';

// Keeps HoursReportRow in sync with InventoryLog: one row per (date, item,
// person) for every GMT+0 calendar day a camera was out on loan to someone.
// Same loan-interval algorithm used elsewhere in the app (My Work's pending
// hours, the mismatch audits) — group by item+person, walk chronologically,
// open an interval on Check Out, close it on the next Check In. An
// unclosed Check Out at the end is still open — capped at today for the
// purpose of generating rows (so a long-running loan doesn't try to create
// rows into the future).
//
// Only ever additive: never deletes/overwrites an existing row's
// hoursCollected/hoursApproved, so admin-entered hours are never silently
// lost just because the underlying log got edited later.
function gmtDate(iso: string): string {
  return iso.slice(0, 10);
}

function datesBetween(start: string, end: string): string[] {
  const dates: string[] = [];
  let d = new Date(start + 'T00:00:00Z');
  const endD = new Date(end + 'T00:00:00Z');
  while (d.getTime() <= endD.getTime()) {
    dates.push(d.toISOString().slice(0, 10));
    d = new Date(d.getTime() + 86400000);
  }
  return dates;
}

// A camera loan spanning more than this many days is almost certainly a
// mistyped check-out/check-in date (e.g. a year typo), not a real loan —
// skip generating rows for it rather than flooding the report with
// hundreds of ghost entries.
const MAX_LOAN_DAYS = 60;

export async function syncHoursReportRows(): Promise<void> {
  // Hours are only tracked against cameras — not powerbanks, adapters, etc.
  const cameraItemIds = new Set(
    (await prisma.inventoryItem.findMany({ where: { category: 'Camera' }, select: { id: true } })).map(i => i.id)
  );
  const logs = (await prisma.inventoryLog.findMany({ orderBy: { at: 'asc' } })).filter(l => cameraItemIds.has(l.itemId));
  const today = gmtDate(new Date().toISOString());

  const byKey = new Map<string, typeof logs>();
  for (const l of logs) {
    const key = `${l.itemId}::${l.personId}`;
    if (!byKey.has(key)) byKey.set(key, []);
    byKey.get(key)!.push(l);
  }

  type Row = { date: string; itemId: string; itemCode: string; itemName: string; personId: string; personName: string };
  const rows: Row[] = [];

  for (const [, plogs] of byKey) {
    let open: (typeof logs)[number] | null = null;
    for (const l of plogs) {
      if (l.activity === 'Check Out') {
        open = l;
      } else if (l.activity === 'Check In' && open) {
        const start = gmtDate(open.at);
        const end = gmtDate(l.at);
        const span = datesBetween(start, end);
        if (span.length > MAX_LOAN_DAYS) {
          console.warn(`syncHoursReportRows: skipping ${span.length}-day loan for ${open.personName} / ${open.itemCode} (${start} to ${end}) — looks like a mistyped date, not a real loan.`);
        } else {
          for (const date of span) {
            rows.push({ date, itemId: open.itemId, itemCode: open.itemCode, itemName: open.itemName, personId: open.personId, personName: open.personName });
          }
        }
        open = null;
      }
    }
    if (open) {
      const start = gmtDate(open.at);
      if (start <= today) {
        const span = datesBetween(start, today);
        if (span.length > MAX_LOAN_DAYS) {
          console.warn(`syncHoursReportRows: skipping ${span.length}-day open loan for ${open.personName} / ${open.itemCode} (since ${start}) — looks like a mistyped date, not a real loan.`);
        } else {
          for (const date of span) {
            rows.push({ date, itemId: open.itemId, itemCode: open.itemCode, itemName: open.itemName, personId: open.personId, personName: open.personName });
          }
        }
      }
    }
  }

  if (!rows.length) return;

  const existing = await prisma.hoursReportRow.findMany({
    select: { date: true, itemId: true, personId: true },
  });
  const existingKeys = new Set(existing.map(r => `${r.date}::${r.itemId}::${r.personId}`));

  const toCreate = rows.filter(r => !existingKeys.has(`${r.date}::${r.itemId}::${r.personId}`));
  // de-dupe in case the same (date,item,person) shows up more than once in this batch
  const seen = new Set<string>();
  const unique = toCreate.filter(r => {
    const k = `${r.date}::${r.itemId}::${r.personId}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  if (!unique.length) return;

  const now = nowIso();
  await prisma.hoursReportRow.createMany({
    data: unique.map(r => ({
      date: r.date, itemId: r.itemId, itemCode: r.itemCode, itemName: r.itemName,
      personId: r.personId, personName: r.personName, createdAt: now, updatedAt: now,
    })),
    skipDuplicates: true,
  });
}
