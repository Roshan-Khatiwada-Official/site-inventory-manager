// Real per-action HTTP client — one request per user action (save, delete,
// assign, check-in, …), each with its own immediate success/failure
// response. Replaces the old "queue up local edits, periodically push the
// entire dataset, merge on conflict" model, which is what caused every
// data-loss incident this app has had: a debounce timer, a merge step, and
// a stale local cache all had to agree, and when they didn't, someone's
// work vanished silently. A direct request either succeeds or throws —
// nothing to reconcile after the fact.
import type {
  Assignment,
  CollectionSession,
  HoursReportRow,
  InventoryIssue,
  InventoryItem,
  InventoryLog,
  Site,
  SiteRequest,
  UserAccount,
  WorkAssignment2,
  WorkerPayout,
  ApprovedPayRates,
} from '../types';

const API_URL = (import.meta.env.VITE_API_URL as string | undefined) || 'http://localhost:4000';
const API_TOKEN = (import.meta.env.VITE_API_TOKEN as string | undefined) || '';

export class ApiError extends Error {}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(API_TOKEN ? { 'x-api-token': API_TOKEN } : {}),
        ...init?.headers,
      },
    });
  } catch {
    throw new ApiError('Could not reach the server. Check your connection and try again.');
  }

  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.ok) {
    throw new ApiError(json?.error || `Request failed (HTTP ${res.status}).`);
  }
  return json as T;
}

const post = <T>(path: string, body?: unknown) => request<T>(path, { method: 'POST', body: JSON.stringify(body ?? {}) });
const patch = <T>(path: string, body?: unknown) => request<T>(path, { method: 'PATCH', body: JSON.stringify(body ?? {}) });
const del = <T>(path: string) => request<T>(path, { method: 'DELETE' });

// ---- bulk read (initial load + background poll) ----
export const getAllData = () =>
  request<{ data: { sites: Site[]; inventory: InventoryItem[]; assignments: Assignment[]; requests: SiteRequest[]; users: UserAccount[] } }>('/api/data');

// ---- auth ----
export const login = (loginId: string, password: string) =>
  post<{ user: UserAccount }>('/api/auth/login', { loginId, password });

// ---- sites ----
export const saveSite = (site: Site) => post<{ site: Site; assignment: Assignment | null }>('/api/sites', site);
export const approveSite = (id: string) => post<{ site: Site; assignment: Assignment | null }>(`/api/sites/${id}/approve`);
export const rejectSite = (id: string) => post<{}>(`/api/sites/${id}/reject`);
export const deleteSite = (id: string, isAdmin: boolean) => del<{}>(`/api/sites/${id}?isAdmin=${isAdmin}`);

// ---- inventory ----
export const saveInventoryItem = (item: InventoryItem) => post<{ item: InventoryItem }>('/api/inventory', item);
export const addInventoryBatch = (items: InventoryItem[]) => post<{ items: InventoryItem[] }>('/api/inventory/batch', { items });
export const deleteInventoryItem = (id: string, isAdmin: boolean) => del<{}>(`/api/inventory/${id}?isAdmin=${isAdmin}`);
export const assignInventoryQuantity = (itemId: string, collectorId: string, quantity: number, byName: string) =>
  post<{ item: InventoryItem }>(`/api/inventory/${itemId}/assign`, { collectorId, quantity, byName });
export const returnInventoryItem = (itemId: string, collectorId: string, quantity: number, ok: boolean, note: string, byName: string) =>
  post<{ item: InventoryItem }>(`/api/inventory/${itemId}/return`, { collectorId, quantity, ok, note, byName });
export const reportItemIssue = (
  itemId: string, condition: InventoryIssue['condition'], quantity: number, note: string, sourceCollectorId: string | null
) => post<{ item: InventoryItem }>(`/api/inventory/${itemId}/issues`, { condition, quantity, note, sourceCollectorId });
export const resolveItemIssue = (
  itemId: string, issueId: string,
  action: { type: 'clear' } | { type: 'reclassify'; condition: 'Damaged' | 'Lost'; note: string },
  resolvedByName: string
) => post<{ item: InventoryItem }>(`/api/inventory/${itemId}/issues/${issueId}/resolve`, {
  action: action.type,
  condition: action.type === 'reclassify' ? action.condition : undefined,
  note: action.type === 'reclassify' ? action.note : undefined,
  resolvedByName,
});

export const getInventoryLogs = () => request<{ logs: InventoryLog[] }>('/api/inventory/logs');
export const updateInventoryLog = (
  id: string,
  changes: Partial<Pick<InventoryLog, 'at' | 'activity' | 'personName' | 'quantity' | 'ok' | 'note' | 'createdBy'>>,
  editedBy: string
) => patch<{ log: InventoryLog }>(`/api/inventory/logs/${id}`, { ...changes, editedBy });
export const deleteInventoryLog = (id: string) => del<{}>(`/api/inventory/logs/${id}`);

// ---- assignments ----
export const saveAssignment = (assignment: Assignment, assignedById: string, assignedByName: string) =>
  post<{ assignment: Assignment }>('/api/assignments', { assignment, assignedById, assignedByName });
export const deleteAssignment = (id: string) => del<{}>(`/api/assignments/${id}`);
export const submitHours = (assignmentId: string, sessions: Omit<CollectionSession, 'id'>[]) =>
  post<{ assignment: Assignment }>(`/api/assignments/${assignmentId}/sessions`, { sessions });
export const finishAssignment = (assignmentId: string, sessions: Omit<CollectionSession, 'id'>[]) =>
  post<{ assignment: Assignment }>(`/api/assignments/${assignmentId}/finish`, { sessions });
export const reopenAssignment = (assignmentId: string) => post<{ assignment: Assignment }>(`/api/assignments/${assignmentId}/reopen`);
export const updateSessionEntry = (
  assignmentId: string, sessionId: string,
  updates: Partial<Pick<CollectionSession, 'date' | 'hours' | 'task' | 'cameraId' | 'cameraName' | 'cameraItemId'>>
) => patch<{ assignment: Assignment }>(`/api/assignments/${assignmentId}/sessions/${sessionId}`, updates);
export const deleteSessionEntry = (assignmentId: string, sessionId: string) =>
  del<{ assignment: Assignment }>(`/api/assignments/${assignmentId}/sessions/${sessionId}`);

// ---- requests ----
export const createRequest = (siteId: string, collectorId: string) =>
  post<{ request: SiteRequest }>('/api/requests', { siteId, collectorId });
export const cancelRequest = (id: string, collectorId: string) =>
  request<{}>(`/api/requests/${id}`, { method: 'DELETE', body: JSON.stringify({ collectorId }) });
export const decideRequest = (id: string, approve: boolean, assignedById: string, assignedByName: string) =>
  post<{ request: SiteRequest; assignment: Assignment | null }>(`/api/requests/${id}/decide`, { approve, assignedById, assignedByName });

// ---- users ----
export const saveUser = (user: UserAccount) => post<{ user: UserAccount }>('/api/users', user);
export const deleteUser = (id: string) => del<{}>(`/api/users/${id}`);
export const setCollectorKit = (collectorId: string, picks: { itemId: string; quantity: number }[], byName: string) =>
  post<{ inventory: InventoryItem[] }>(`/api/users/${collectorId}/kit`, { picks, byName });

// ---- work v2 (site + tasks, no self-reported hours) ----
export const getWorkAssignments2 = (collectorId?: string) =>
  request<{ assignments: WorkAssignment2[] }>(`/api/v2/assignments${collectorId ? `?collectorId=${encodeURIComponent(collectorId)}` : ''}`);
export const addWorkAssignment2 = (
  siteId: string, siteName: string, collectorId: string, collectorName: string, tasks: string[], date?: string
) => post<{ assignment: WorkAssignment2 }>('/api/v2/assignments', { siteId, siteName, collectorId, collectorName, tasks, date });
export const addWorkTasks2 = (assignmentId: string, tasks: string[], date?: string) =>
  post<{ assignment: WorkAssignment2 }>(`/api/v2/assignments/${assignmentId}/tasks`, { tasks, date });
export const deleteWorkTask2 = (assignmentId: string, taskId: string) =>
  del<{ assignment: WorkAssignment2 }>(`/api/v2/assignments/${assignmentId}/tasks/${taskId}`);
export const deleteWorkAssignment2 = (assignmentId: string) => del<{}>(`/api/v2/assignments/${assignmentId}`);

export const getHoursReport = (personId?: string) =>
  request<{ rows: HoursReportRow[] }>(`/api/v2/hours-report${personId ? `?personId=${encodeURIComponent(personId)}` : ''}`);
export const updateHoursReportRow = (id: string, changes: {
  hoursCollected?: number | null; hoursApproved?: number | null;
  hoursRaw?: number | null;
  hoursEasy?: number | null; hoursMedium?: number | null; hoursHard?: number | null;
  approvedBy?: string;
}) => patch<{ row: HoursReportRow }>(`/api/v2/hours-report/${id}`, changes);
export const importApprovedHours = (
  entries: { date: string; itemCode: string; hoursRaw?: number; hoursEasy?: number; hoursMedium?: number; hoursHard?: number }[],
  approvedBy: string
) => post<{ updated: number; unmatched: { date: string; itemCode: string }[] }>('/api/v2/hours-report/import', { entries, approvedBy });
export const resyncHoursReport = () => post<{ before: number; after: number; created: number }>('/api/v2/hours-report/resync');
export const deleteHoursReportRow = (id: string) => del<{}>(`/api/v2/hours-report/${id}`);

export const getPayouts = () => request<{ payouts: WorkerPayout[] }>('/api/v2/payouts');
export const savePayout = (personId: string, changes: { hourlyRate?: number; amountReleased?: number; amountReleasedApproved?: number; subtractRejected?: boolean; subtractCompanyRejected?: boolean }) =>
  patch<{ payout: WorkerPayout }>(`/api/v2/payouts/${personId}`, changes);

export const getApprovedRates = () => request<{ rates: ApprovedPayRates }>('/api/v2/approved-rates');
export const saveApprovedRates = (changes: { vendorRate?: number; easyRate?: number; mediumRate?: number; hardRate?: number; easyAcceptPct?: number; mediumAcceptPct?: number; hardAcceptPct?: number }) =>
  patch<{ rates: ApprovedPayRates }>('/api/v2/approved-rates', changes);
