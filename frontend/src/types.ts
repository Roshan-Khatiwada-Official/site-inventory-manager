// ---------------------------------------------------------------------------
// Site & Inventory Manager — lean data model
//
// Roles:
//   - Admin         : manages inventory, assigns collectors to sites, approves
//                     requests, sees all reports.
//   - Site Finder   : adds field sites (only sees sites they found).
//   - Data Collector: browses available sites, requests them, logs collection
//                     hours (only sees their own work).
//   - Field Worker  : can do both — find sites AND collect data.
// ---------------------------------------------------------------------------

export type UserRole = 'Admin' | 'Site Finder' | 'Data Collector' | 'Field Worker';

/** Roles allowed to add sites. */
export const CAN_FIND_SITES: UserRole[] = ['Site Finder', 'Field Worker'];
/** Roles allowed to collect data / request sites. */
export const CAN_COLLECT: UserRole[] = ['Data Collector', 'Field Worker'];

export interface UserAccount {
  id: string;
  loginId: string;
  password: string;
  name: string;
  role: UserRole;
  status: 'Active' | 'Suspended';
  phone: string;
  email: string;
  address: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
  lastLogin?: string;
}

// A site stays 'Available' once approved, no matter how many collectors are
// working there at once — multiple people may collect at the same site
// concurrently, and one collector may hold several sites at once.
export type SiteStatus = 'Pending Approval' | 'Available';

export const SITE_CATEGORIES = [
  'Retail and Consumer Goods',
  'Fashion',
  'Repair Services',
  'Food and Beverage',
  'Construction and Hardware',
  'Food Processing',
  'Printing and Design',
  'Factory',
  'Hospitality',
  'Automotive and Transport',
  'Sports and Recreation',
  'Creative Workshops',
  'Administrative',
  'Education and Training',
  'Industrial Manufacturing',
  'Energy and Utilities',
  'Healthcare and Pharmacy',
  'Administrative & Office Services',
  'Cleaning and Sanitation',
  'Laboratory / Scientific',
  'Childcare and Caregiving',
  'Public Safety and Emergency Response',
  'Agriculture and Farming',
  'Beauty and Personal Care',
  'Entertainment and Events',
  'Other',
] as const;

export interface Site {
  id: string;
  code: string;               // auto-generated
  name: string;
  category: string;           // one of SITE_CATEGORIES (or '')
  latitude: number;
  longitude: number;
  supervisor: string;
  supervisorContact: string;
  workerCount: number;
  note: string;
  foundById: string;          // user id who added it
  foundByName: string;        // denormalised for reporting
  reservedById: string;       // the finder who ticked "I'll collect this myself" ('' = nobody self-claimed it).
                               // Informational only — does NOT block anyone else from requesting/being assigned here too.
  reservedByName: string;
  status: SiteStatus;
  createdAt: string;
  updatedAt: string;
}

export interface ReturnRecord {
  date: string;
  ok: boolean;                // everything in good condition?
  note: string;               // problem description if not ok
  byName: string;             // admin who processed the return
  fromCollectorId: string;    // collector the item came back from
  fromCollectorName: string;  // denormalised
  quantity: number;           // how many units were checked in this time
}

// A field worker holding some (not necessarily all) of an item's stock.
// Several holders can share the same item's quantity at once, e.g. 30
// cables in stock can be split 10 / 8 / 12 across three different people
// while some stay unassigned.
export interface InventoryHolder {
  collectorId: string;
  collectorName: string;      // denormalised
  quantity: number;           // units this collector currently holds
}

// A count of this item's stock pulled out of circulation for a reason —
// e.g. 1 of 10 cables lost, 2 damaged — tracked separately from the rest so
// only the genuinely-fine units count as in-stock/assignable. Flagged =
// pending review (from a problem check-in); Damaged/Lost are the resolved
// outcome. Several can coexist on one item (e.g. 1 Damaged and 1 Lost).
export interface InventoryIssue {
  id: string;
  condition: 'Flagged' | 'Damaged' | 'Lost';
  quantity: number;
  note: string;
  reportedAt: string;
  reportedByCollectorId?: string;   // who it was pulled from (check-in or a direct report against a holder) — '' / absent if reported straight from stock
  reportedByCollectorName?: string; // denormalised
}

// A resolved issue, kept as a record so it's clear who reported the
// problem, who resolved it and how, and when — e.g. a Flagged item that
// turned out fine gets "Cleared" here instead of just vanishing.
export interface ResolvedIssue extends InventoryIssue {
  outcome: 'Cleared' | 'Damaged' | 'Lost';
  resolvedAt: string;
  resolvedByName: string;
}

// One row of the full check-in/check-out history across all items, used by
// the Inventory "History" tab, its CSV export, and admin edits — kept
// separate from ReturnRecord (per-item check-in list only) since this spans
// both directions (check-out on assign, check-in on return) and is
// manually correctable after the fact. `at` is a full UTC (GMT+0)
// timestamp, precise to the second.
export interface InventoryLog {
  id: string;
  itemId: string;
  itemName: string;           // denormalised, so it survives the item being renamed/deleted
  itemCode: string;           // denormalised item ID
  activity: 'Check In' | 'Check Out';
  personId: string;
  personName: string;         // denormalised
  quantity: number;
  ok: boolean | null;         // condition at check-in; null for check-out (not applicable)
  note: string;
  at: string;                 // full ISO-8601 UTC datetime, second precision
  createdBy: string;          // admin who recorded the action
  editedAt?: string;          // set if an admin corrected this entry afterwards
  editedBy?: string;
}

export interface InventoryItem {
  id: string;
  itemId: string;             // human-readable code (required)
  name: string;               // required
  category: string;           // optional
  quantity: number;           // total stock of this item, across in-stock + assigned + issues
  note: string;               // optional
  issues: InventoryIssue[];   // units currently flagged / damaged / lost ([] = none)
  resolvedIssues: ResolvedIssue[]; // history of issues that were cleared or reclassified
  holders: InventoryHolder[]; // who currently holds how much of this item ([] = fully in stock)
  returnLog: ReturnRecord[];  // check-in history
  createdAt: string;
  updatedAt: string;
}

export interface CollectionSession {
  id: string;                  // stable id
  date: string;               // YYYY-MM-DD — set once by the collector, never changes later
  hours: number;               // exactly what the data collector entered — the only hours figure this app tracks
  note?: string;               // legacy free-form note
  cameraId?: string;           // inventory item id of the camera used
  cameraName?: string;         // denormalised
  cameraItemId?: string;       // denormalised human-readable camera code (cameras often share the same name)
  task?: string;                // task performed with that camera on that date
}

export type AssignmentStatus = 'Active' | 'Completed';

export interface Assignment {
  id: string;
  siteId: string;
  siteName: string;           // denormalised
  collectorId: string;        // Data Collector user id
  collectorName: string;      // denormalised
  assignedById: string;       // Admin user id
  assignedByName: string;
  status: AssignmentStatus;
  hoursLogged: number;        // sum of session hours
  sessions: CollectionSession[];
  createdAt: string;
  updatedAt: string;
}

export type RequestStatus = 'Pending' | 'Approved' | 'Rejected';

export interface SiteRequest {
  id: string;
  siteId: string;
  siteName: string;
  collectorId: string;
  collectorName: string;
  status: RequestStatus;
  requestedAt: string;
  decidedAt?: string;
  updatedAt: string;
}

// --- "New My Work" (v2): a worker records site(s) + task(s) worked, with a
// date, and nothing else — no self-reported hours. Hours now live entirely
// on HoursReportRow, filled in by an admin against the actual camera
// checkout/checkin history. Separate from Assignment/CollectionSession (the
// old hour-entry flow) — that data stays exactly as it is.
export interface WorkTask2 {
  id: string;
  date: string; // YYYY-MM-DD
  task: string;
  createdAt: string;
}

export interface WorkAssignment2 {
  id: string;
  siteId: string;
  siteName: string;
  collectorId: string;
  collectorName: string;
  tasks: WorkTask2[];
  createdAt: string;
  updatedAt: string;
}

// One row per camera-loan-day, auto-seeded from the Check Out/Check In
// history, filled in by an admin (by hand, or via the bulk CSV import).
export interface WorkerPayout {
  id: string;
  personId: string;
  hourlyRate: number;
  amountReleased: number;
  amountReleasedApproved: number;
  subtractRejected: boolean;
  subtractCompanyRejected: boolean;
  updatedAt: string;
}

export interface ApprovedPayRates {
  vendorRate: number;
  easyRate: number;
  mediumRate: number;
  hardRate: number;
  easyAcceptPct: number;
  mediumAcceptPct: number;
  hardAcceptPct: number;
  updatedAt: string;
}

export interface HoursReportRow {
  id: string;
  date: string; // YYYY-MM-DD
  itemId: string;
  itemCode: string;
  itemName: string;
  personId: string;
  personName: string;
  hoursCollected?: number;
  hoursApproved?: number;
  hoursUploaded?: number;
  hoursRaw?: number;
  hoursEasy?: number;
  hoursMedium?: number;
  hoursHard?: number;
  approvedAt?: string;
  approvedBy?: string;
  createdAt: string;
  updatedAt: string;
}
