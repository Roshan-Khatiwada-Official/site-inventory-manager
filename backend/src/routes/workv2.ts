import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { toHoursReportRow, toWorkAssignment2, toWorkerPayout, toApprovedPayRates } from '../lib/mappers.js';
import { nowIso, todayStr, uid } from '../lib/ids.js';
import { syncHoursReportRows } from '../lib/hoursSync.js';

export const workV2Router = Router();

async function loadAssignment(id: string) {
  const a = await prisma.workAssignment2.findUnique({ where: { id }, include: { tasks: true } });
  return a ? toWorkAssignment2(a) : null;
}

// ---- site + task assignments (replaces hour-entry My Work for new work) ----

// List assignments — scoped to one collector for the worker-facing view,
// or all of them for an admin/report screen.
workV2Router.get('/assignments', async (req, res) => {
  try {
    const collectorId = req.query.collectorId as string | undefined;
    const rows = await prisma.workAssignment2.findMany({
      where: collectorId ? { collectorId } : undefined,
      include: { tasks: true },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ ok: true, assignments: rows.map(toWorkAssignment2) });
  } catch (err) {
    console.error('GET /api/v2/assignments failed:', err);
    res.status(500).json({ ok: false, error: 'Could not load assignments.' });
  }
});

// A worker adding a site, with one or more tasks for today (or a chosen date).
workV2Router.post('/assignments', async (req, res) => {
  try {
    const { siteId, siteName, collectorId, collectorName, tasks, date } = req.body as {
      siteId: string; siteName: string; collectorId: string; collectorName: string; tasks: string[]; date?: string;
    };
    if (!siteId || !collectorId || !Array.isArray(tasks) || !tasks.filter(Boolean).length) {
      return res.status(400).json({ ok: false, error: 'A site, a collector, and at least one task are required.' });
    }
    const taskDate = date || todayStr();
    const now = nowIso();
    const id = uid('wa2');
    await prisma.$transaction(async (tx) => {
      await tx.workAssignment2.create({
        data: { id, siteId, siteName: siteName || '', collectorId, collectorName: collectorName || '', createdAt: now, updatedAt: now },
      });
      await tx.workTask2.createMany({
        data: tasks.filter(Boolean).map(task => ({ id: uid('wt2'), assignmentId: id, date: taskDate, task, createdAt: now })),
      });
    });
    res.json({ ok: true, assignment: await loadAssignment(id) });
  } catch (err) {
    console.error('POST /api/v2/assignments failed:', err);
    res.status(500).json({ ok: false, error: 'Could not add the site. Nothing was changed.' });
  }
});

// Adding more task(s) to a site already being worked — still no hours.
workV2Router.post('/assignments/:id/tasks', async (req, res) => {
  try {
    const { tasks, date } = req.body as { tasks: string[]; date?: string };
    const a = await prisma.workAssignment2.findUnique({ where: { id: req.params.id } });
    if (!a) return res.status(404).json({ ok: false, error: 'Assignment not found.' });
    if (!Array.isArray(tasks) || !tasks.filter(Boolean).length) {
      return res.status(400).json({ ok: false, error: 'At least one task is required.' });
    }
    const taskDate = date || todayStr();
    const now = nowIso();
    await prisma.$transaction(async (tx) => {
      await tx.workTask2.createMany({
        data: tasks.filter(Boolean).map(task => ({ id: uid('wt2'), assignmentId: a.id, date: taskDate, task, createdAt: now })),
      });
      await tx.workAssignment2.update({ where: { id: a.id }, data: { updatedAt: now } });
    });
    res.json({ ok: true, assignment: await loadAssignment(a.id) });
  } catch (err) {
    console.error('POST /api/v2/assignments/:id/tasks failed:', err);
    res.status(500).json({ ok: false, error: 'Could not add the task. Nothing was changed.' });
  }
});

workV2Router.delete('/assignments/:id/tasks/:taskId', async (req, res) => {
  try {
    const task = await prisma.workTask2.findUnique({ where: { id: req.params.taskId } });
    if (!task || task.assignmentId !== req.params.id) return res.status(404).json({ ok: false, error: 'Task not found.' });
    await prisma.workTask2.delete({ where: { id: task.id } });
    res.json({ ok: true, assignment: await loadAssignment(req.params.id) });
  } catch (err) {
    console.error('DELETE /api/v2/assignments/:id/tasks/:taskId failed:', err);
    res.status(500).json({ ok: false, error: 'Could not delete the task.' });
  }
});

workV2Router.delete('/assignments/:id', async (req, res) => {
  try {
    const a = await prisma.workAssignment2.findUnique({ where: { id: req.params.id } });
    if (!a) return res.status(404).json({ ok: false, error: 'Assignment not found.' });
    await prisma.workAssignment2.delete({ where: { id: a.id } });
    res.json({ ok: true });
  } catch (err) {
    console.error('DELETE /api/v2/assignments/:id failed:', err);
    res.status(500).json({ ok: false, error: 'Could not delete the assignment.' });
  }
});

// ---- hours report (admin-filled, auto-seeded from checkout/checkin) ----

// One-time (or occasional) backfill: walks the ENTIRE InventoryLog history
// and makes sure every camera-loan day has an HoursReportRow, including
// loans that happened before this feature existed. Safe to call any time —
// additive only, never overwrites hours an admin already entered.
workV2Router.post('/hours-report/resync', async (_req, res) => {
  try {
    const before = await prisma.hoursReportRow.count();
    await syncHoursReportRows();
    const after = await prisma.hoursReportRow.count();
    res.json({ ok: true, before, after, created: after - before });
  } catch (err) {
    console.error('POST /api/v2/hours-report/resync failed:', err);
    res.status(500).json({ ok: false, error: 'Could not resync the hours report.' });
  }
});

// Wipe every existing Hours Report row (e.g. to drop a historical backfill
// the admin doesn't want) without touching InventoryLog itself. New
// checkouts/check-ins still populate the report going forward as usual —
// this only clears what's already in hours_report_rows right now.
workV2Router.delete('/hours-report', async (_req, res) => {
  try {
    const { count } = await prisma.hoursReportRow.deleteMany({});
    res.json({ ok: true, deleted: count });
  } catch (err) {
    console.error('DELETE /api/v2/hours-report failed:', err);
    res.status(500).json({ ok: false, error: 'Could not clear the hours report.' });
  }
});

// Remove one stray Hours Report row (e.g. a leftover from a corrected
// backfill) without touching InventoryLog or any other row.
workV2Router.delete('/hours-report/:id', async (req, res) => {
  try {
    const existing = await prisma.hoursReportRow.findUnique({ where: { id: req.params.id } });
    if (!existing) return res.status(404).json({ ok: false, error: 'Row not found.' });
    await prisma.hoursReportRow.delete({ where: { id: req.params.id } });
    res.json({ ok: true });
  } catch (err) {
    console.error('DELETE /api/v2/hours-report/:id failed:', err);
    res.status(500).json({ ok: false, error: 'Could not delete that row.' });
  }
});

workV2Router.get('/hours-report', async (req, res) => {
  try {
    const personId = req.query.personId as string | undefined;
    const rows = await prisma.hoursReportRow.findMany({
      where: personId ? { personId } : undefined,
      orderBy: [{ date: 'desc' }, { itemCode: 'asc' }],
    });
    res.json({ ok: true, rows: rows.map(toHoursReportRow) });
  } catch (err) {
    console.error('GET /api/v2/hours-report failed:', err);
    res.status(500).json({ ok: false, error: 'Could not load the hours report.' });
  }
});

workV2Router.patch('/hours-report/:id', async (req, res) => {
  try {
    const { hoursCollected, hoursApproved, hoursUploaded, hoursRaw, hoursEasy, hoursMedium, hoursHard, approvedBy } = req.body as {
      hoursCollected?: number | null; hoursApproved?: number | null;
      hoursUploaded?: number | null; hoursRaw?: number | null;
      hoursEasy?: number | null; hoursMedium?: number | null; hoursHard?: number | null;
      approvedBy?: string;
    };
    const existing = await prisma.hoursReportRow.findUnique({ where: { id: req.params.id } });
    if (!existing) return res.status(404).json({ ok: false, error: 'Row not found.' });
    const touchesApproval = [hoursApproved, hoursUploaded, hoursRaw, hoursEasy, hoursMedium, hoursHard].some(v => v !== undefined);
    // hoursApproved always tracks easy+medium+hard — if any of those three
    // change (and the caller didn't pass an explicit hoursApproved), recompute
    // it from the merged (existing + incoming) values rather than leaving it stale.
    const touchesBreakdown = [hoursEasy, hoursMedium, hoursHard].some(v => v !== undefined);
    const mergedEasy = hoursEasy !== undefined ? hoursEasy : existing.hoursEasy;
    const mergedMedium = hoursMedium !== undefined ? hoursMedium : existing.hoursMedium;
    const mergedHard = hoursHard !== undefined ? hoursHard : existing.hoursHard;
    const recomputedApproved = (mergedEasy || 0) + (mergedMedium || 0) + (mergedHard || 0);
    const row = await prisma.hoursReportRow.update({
      where: { id: req.params.id },
      data: {
        ...(hoursCollected !== undefined ? { hoursCollected } : {}),
        ...(hoursApproved !== undefined ? { hoursApproved } : (touchesBreakdown ? { hoursApproved: recomputedApproved } : {})),
        ...(hoursUploaded !== undefined ? { hoursUploaded } : {}),
        ...(hoursRaw !== undefined ? { hoursRaw } : {}),
        ...(hoursEasy !== undefined ? { hoursEasy } : {}),
        ...(hoursMedium !== undefined ? { hoursMedium } : {}),
        ...(hoursHard !== undefined ? { hoursHard } : {}),
        ...(touchesApproval ? { approvedAt: nowIso(), approvedBy: approvedBy || 'Admin' } : {}),
        updatedAt: nowIso(),
      },
    });
    res.json({ ok: true, row: toHoursReportRow(row) });
  } catch (err) {
    console.error('PATCH /api/v2/hours-report/:id failed:', err);
    res.status(500).json({ ok: false, error: 'Could not update that row.' });
  }
});

// Bulk QC upload: an array of { date, itemCode, hoursUploaded, hoursRaw,
// hoursEasy, hoursMedium, hoursHard }, parsed client-side from a CSV/XLSX
// file. Matches onto existing rows by (date, itemCode) — hoursApproved is
// derived as the sum of easy+medium+hard. Rows with no matching report row
// are skipped and reported back rather than silently dropped.
workV2Router.post('/hours-report/import', async (req, res) => {
  try {
    const entries = req.body?.entries as {
      date: string; itemCode: string;
      hoursUploaded?: number; hoursRaw?: number;
      hoursEasy?: number; hoursMedium?: number; hoursHard?: number;
    }[];
    const approvedBy = (req.body?.approvedBy as string) || 'Admin';
    if (!Array.isArray(entries) || !entries.length) {
      return res.status(400).json({ ok: false, error: 'No rows to import.' });
    }
    const all = await prisma.hoursReportRow.findMany();
    const byKey = new Map<string, typeof all[number][]>();
    for (const r of all) {
      const k = `${r.date}::${r.itemCode}`;
      if (!byKey.has(k)) byKey.set(k, []);
      byKey.get(k)!.push(r);
    }

    let updated = 0;
    const unmatched: { date: string; itemCode: string }[] = [];
    const now = nowIso();
    await prisma.$transaction(async (tx) => {
      for (const e of entries) {
        const matches = byKey.get(`${e.date}::${e.itemCode}`) || [];
        if (!matches.length) {
          unmatched.push({ date: e.date, itemCode: e.itemCode });
          continue;
        }
        const easy = e.hoursEasy ?? 0;
        const medium = e.hoursMedium ?? 0;
        const hard = e.hoursHard ?? 0;
        for (const m of matches) {
          await tx.hoursReportRow.update({
            where: { id: m.id },
            data: {
              hoursUploaded: e.hoursUploaded ?? m.hoursUploaded,
              hoursRaw: e.hoursRaw ?? m.hoursRaw,
              hoursEasy: easy,
              hoursMedium: medium,
              hoursHard: hard,
              hoursApproved: easy + medium + hard,
              approvedAt: now,
              approvedBy,
              updatedAt: now,
            },
          });
          updated++;
        }
      }
    });
    res.json({ ok: true, updated, unmatched });
  } catch (err) {
    console.error('POST /api/v2/hours-report/import failed:', err);
    res.status(500).json({ ok: false, error: 'Could not import the file. Nothing was changed.' });
  }
});

// ---- worker payouts (rate + cumulative amount released, per worker) ----

workV2Router.get('/payouts', async (_req, res) => {
  try {
    const rows = await prisma.workerPayout.findMany();
    res.json({ ok: true, payouts: rows.map(toWorkerPayout) });
  } catch (err) {
    console.error('GET /api/v2/payouts failed:', err);
    res.status(500).json({ ok: false, error: 'Could not load payouts.' });
  }
});

workV2Router.patch('/payouts/:personId', async (req, res) => {
  try {
    const { hourlyRate, amountReleased, amountReleasedApproved, subtractRejected, subtractCompanyRejected } = req.body as {
      hourlyRate?: number; amountReleased?: number; amountReleasedApproved?: number; subtractRejected?: boolean; subtractCompanyRejected?: boolean;
    };
    const now = nowIso();
    const common = {
      ...(hourlyRate !== undefined ? { hourlyRate } : {}),
      ...(amountReleased !== undefined ? { amountReleased } : {}),
      ...(amountReleasedApproved !== undefined ? { amountReleasedApproved } : {}),
      ...(subtractRejected !== undefined ? { subtractRejected } : {}),
      ...(subtractCompanyRejected !== undefined ? { subtractCompanyRejected } : {}),
      updatedAt: now,
    };
    const row = await prisma.workerPayout.upsert({
      where: { personId: req.params.personId },
      create: {
        personId: req.params.personId,
        hourlyRate: hourlyRate || 0,
        amountReleased: amountReleased || 0,
        amountReleasedApproved: amountReleasedApproved || 0,
        subtractRejected: subtractRejected || false,
        subtractCompanyRejected: subtractCompanyRejected || false,
        updatedAt: now,
      },
      update: common,
    });
    res.json({ ok: true, payout: toWorkerPayout(row) });
  } catch (err) {
    console.error('PATCH /api/v2/payouts/:personId failed:', err);
    res.status(500).json({ ok: false, error: 'Could not save the payout. Nothing was changed.' });
  }
});

// ---- global Easy/Medium/Hard pay rates (shared across all workers) ----

workV2Router.get('/approved-rates', async (_req, res) => {
  try {
    const row = await prisma.approvedPayRates.findUnique({ where: { id: 'global' } });
    res.json({ ok: true, rates: row ? toApprovedPayRates(row) : { vendorRate: 0, easyRate: 0, mediumRate: 0, hardRate: 0, easyAcceptPct: 0, mediumAcceptPct: 0, hardAcceptPct: 0, updatedAt: '' } });
  } catch (err) {
    console.error('GET /api/v2/approved-rates failed:', err);
    res.status(500).json({ ok: false, error: 'Could not load the approved pay rates.' });
  }
});

workV2Router.patch('/approved-rates', async (req, res) => {
  try {
    const { vendorRate, easyRate, mediumRate, hardRate, easyAcceptPct, mediumAcceptPct, hardAcceptPct } = req.body as {
      vendorRate?: number; easyRate?: number; mediumRate?: number; hardRate?: number;
      easyAcceptPct?: number; mediumAcceptPct?: number; hardAcceptPct?: number;
    };
    const now = nowIso();
    const row = await prisma.approvedPayRates.upsert({
      where: { id: 'global' },
      create: {
        id: 'global',
        vendorRate: vendorRate || 0,
        easyRate: easyRate || 0,
        mediumRate: mediumRate || 0,
        hardRate: hardRate || 0,
        easyAcceptPct: easyAcceptPct || 0,
        mediumAcceptPct: mediumAcceptPct || 0,
        hardAcceptPct: hardAcceptPct || 0,
        updatedAt: now,
      },
      update: {
        ...(vendorRate !== undefined ? { vendorRate } : {}),
        ...(easyRate !== undefined ? { easyRate } : {}),
        ...(mediumRate !== undefined ? { mediumRate } : {}),
        ...(hardRate !== undefined ? { hardRate } : {}),
        ...(easyAcceptPct !== undefined ? { easyAcceptPct } : {}),
        ...(mediumAcceptPct !== undefined ? { mediumAcceptPct } : {}),
        ...(hardAcceptPct !== undefined ? { hardAcceptPct } : {}),
        updatedAt: now,
      },
    });
    res.json({ ok: true, rates: toApprovedPayRates(row) });
  } catch (err) {
    console.error('PATCH /api/v2/approved-rates failed:', err);
    res.status(500).json({ ok: false, error: 'Could not save the approved pay rates. Nothing was changed.' });
  }
});
