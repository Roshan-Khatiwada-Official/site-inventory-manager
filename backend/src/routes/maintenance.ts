import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { nowIso } from '../lib/ids.js';

export const maintenanceRouter = Router();

// One-time reset: clears all sites (cascades: their assignments,
// collection sessions, and site requests), the full inventory check-in/
// check-out history, and resets every item's current holdings back to
// in-stock. Deliberately leaves InventoryItem (the item list itself),
// InventoryIssue/ResolvedIssue (flagged/damaged/lost history), User
// (logins), and the new work_v2/hours_report tables completely untouched.
// Requires an explicit confirm flag so it can never fire by accident.
maintenanceRouter.post('/reset-legacy-data', async (req, res) => {
  try {
    if (req.body?.confirm !== 'WIPE_SITES_AND_HISTORY') {
      return res.status(400).json({ ok: false, error: 'Missing confirmation flag.' });
    }
    const counts = {
      sites: await prisma.site.count(),
      requests: await prisma.siteRequest.count(),
      assignments: await prisma.assignment.count(),
      inventoryLogs: await prisma.inventoryLog.count(),
      holders: await prisma.inventoryHolder.count(),
    };
    await prisma.$transaction(async (tx) => {
      await tx.site.deleteMany({}); // cascades assignments, collection_sessions, site_requests
      await tx.inventoryLog.deleteMany({});
      await tx.inventoryHolder.deleteMany({});
      await tx.inventoryItem.updateMany({ data: { updatedAt: nowIso() } });
    }, { timeout: 30_000 });
    res.json({ ok: true, deleted: counts });
  } catch (err) {
    console.error('POST /api/maintenance/reset-legacy-data failed:', err);
    res.status(500).json({ ok: false, error: 'Reset failed. Nothing was changed (transaction rolled back).' });
  }
});
