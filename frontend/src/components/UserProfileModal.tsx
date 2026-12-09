import React, { useEffect, useState } from 'react';
import { Pencil, X, ShieldCheck, Package, Clock3, User as UserIcon } from 'lucide-react';
import { UserAccount, UserRole, InventoryItem, HoursReportRow, WorkAssignment2, WorkerPayout, ApprovedPayRates, CAN_COLLECT } from '../types';
import { todayStr } from '../utils/storage';
import { resolveAmountExpression } from '../utils/amount';
import { MiniBarChart } from './MiniBarChart';
import { KitPick } from './UsersView';

const ROLES: UserRole[] = ['Admin', 'Site Finder', 'Data Collector', 'Field Worker'];

interface UserProfileModalProps {
  user: UserAccount;
  inventory: InventoryItem[];
  hoursReportRows: HoursReportRow[];
  workAssignments: WorkAssignment2[];
  payouts: WorkerPayout[];
  approvedRates: ApprovedPayRates;
  startInEditMode?: boolean;
  onClose: () => void;
  onSave: (u: UserAccount) => void;
  onSetKit: (collectorId: string, picks: KitPick[]) => void;
  onOpenKit: () => void;
  onSavePayout: (personId: string, changes: { hourlyRate?: number; amountReleased?: number; amountReleasedApproved?: number; subtractRejected?: boolean; subtractCompanyRejected?: boolean }) => void;
  onSaveApprovedRates: (changes: { vendorRate?: number; easyRate?: number; mediumRate?: number; hardRate?: number; easyAcceptPct?: number; mediumAcceptPct?: number; hardAcceptPct?: number }) => void;
}

export const UserProfileModal: React.FC<UserProfileModalProps> = ({
  user, inventory, hoursReportRows, workAssignments, payouts, approvedRates, startInEditMode, onClose, onSave, onOpenKit, onSavePayout, onSaveApprovedRates,
}) => {
  const [editing, setEditing] = useState(!!startInEditMode);
  const [name, setName] = useState(user.name);
  const [loginId, setLoginId] = useState(user.loginId);
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>(user.role);
  const [status, setStatus] = useState<'Active' | 'Suspended'>(user.status);
  const [phone, setPhone] = useState(user.phone || '');
  const [email, setEmail] = useState(user.email || '');
  const [address, setAddress] = useState(user.address || '');
  const [notes, setNotes] = useState(user.notes || '');
  const [error, setError] = useState<string | null>(null);

  const payout = payouts.find(p => p.personId === user.id);
  const [payTab, setPayTab] = useState<'vendor' | 'approved'>('vendor');
  const [payoutFrom, setPayoutFrom] = useState('');
  const [payoutTo, setPayoutTo] = useState('');
  const [releasedDraft, setReleasedDraft] = useState(String(payout?.amountReleased ?? 0));
  const [releasedApprovedDraft, setReleasedApprovedDraft] = useState(String(payout?.amountReleasedApproved ?? 0));
  const subtractRejected = payout?.subtractRejected ?? false;
  const subtractCompanyRejected = payout?.subtractCompanyRejected ?? false;
  const [vendorRateDraft, setVendorRateDraft] = useState(String(approvedRates.vendorRate ?? 0));
  const [easyRateDraft, setEasyRateDraft] = useState(String(approvedRates.easyRate ?? 0));
  const [mediumRateDraft, setMediumRateDraft] = useState(String(approvedRates.mediumRate ?? 0));
  const [hardRateDraft, setHardRateDraft] = useState(String(approvedRates.hardRate ?? 0));
  const [easyRejectDraft, setEasyRejectDraft] = useState(String(approvedRates.easyAcceptPct ?? 0));
  const [mediumRejectDraft, setMediumRejectDraft] = useState(String(approvedRates.mediumAcceptPct ?? 0));
  const [hardRejectDraft, setHardRejectDraft] = useState(String(approvedRates.hardAcceptPct ?? 0));
  useEffect(() => {
    setReleasedDraft(String(payout?.amountReleased ?? 0));
    setReleasedApprovedDraft(String(payout?.amountReleasedApproved ?? 0));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.id]);
  useEffect(() => {
    setVendorRateDraft(String(approvedRates.vendorRate ?? 0));
    setEasyRateDraft(String(approvedRates.easyRate ?? 0));
    setMediumRateDraft(String(approvedRates.mediumRate ?? 0));
    setHardRateDraft(String(approvedRates.hardRate ?? 0));
    setEasyRejectDraft(String(approvedRates.easyAcceptPct ?? 0));
    setMediumRejectDraft(String(approvedRates.mediumAcceptPct ?? 0));
    setHardRejectDraft(String(approvedRates.hardAcceptPct ?? 0));
    // Deliberately keyed on updatedAt, not the approvedRates object itself —
    // background polling returns a brand-new object every few seconds even
    // when nothing changed, which was wiping out whatever the admin was
    // mid-typing into these rate boxes before they'd saved.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [approvedRates.updatedAt]);

  useEffect(() => {
    setName(user.name); setLoginId(user.loginId);
    setRole(user.role); setStatus(user.status);
    setPhone(user.phone || ''); setEmail(user.email || '');
    setAddress(user.address || ''); setNotes(user.notes || '');
  }, [user]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim()) { setError('Full Name is required.'); return; }
    if (!loginId.trim()) { setError('Login ID is required.'); return; }
    onSave({
      ...user,
      name: name.trim(), loginId: loginId.trim().toLowerCase(),
      password: password.trim() || user.password,
      role, status, phone: phone.trim(), email: email.trim(), address: address.trim(), notes: notes.trim(),
      updatedAt: todayStr(),
    });
    setPassword('');
    setEditing(false);
  };

  const kitCount = inventory.filter(i => i.holders.some(h => h.collectorId === user.id)).length;
  const myRows = hoursReportRows.filter(r => r.personId === user.id).sort((a, b) => a.date.localeCompare(b.date));
  const myTasks = workAssignments.filter(a => a.collectorId === user.id);
  const totals = myRows.reduce((acc, r) => {
    const approved = r.hoursApproved || 0;
    const qcd = r.hoursRaw || 0;
    const rejected = r.hoursRaw !== undefined ? Math.max(0, r.hoursRaw - approved) : 0;
    const notQcd = (r.hoursCollected !== undefined && r.hoursRaw !== undefined) ? Math.max(0, r.hoursCollected - r.hoursRaw) : 0;
    return {
      collected: acc.collected + (r.hoursCollected || 0),
      approved: acc.approved + approved,
      rejected: acc.rejected + rejected,
      qcd: acc.qcd + qcd,
      notQcd: acc.notQcd + notQcd,
    };
  }, { collected: 0, approved: 0, rejected: 0, qcd: 0, notQcd: 0 });
  const acceptanceRate = totals.qcd > 0 ? (totals.approved / totals.qcd) * 100 : 0;
  const chartData = (() => {
    const byDate = new Map<string, { a: number; b: number; c: number }>();
    myRows.forEach(r => {
      const cur = byDate.get(r.date) || { a: 0, b: 0, c: 0 };
      const approved = r.hoursApproved || 0;
      cur.a += r.hoursCollected || 0;
      cur.b += approved;
      cur.c += r.hoursRaw !== undefined ? Math.max(0, r.hoursRaw - approved) : 0;
      byDate.set(r.date, cur);
    });
    return [...byDate.entries()].sort((a, b) => a[0].localeCompare(b[0])).slice(-30).map(([label, v]) => ({ label, a: v.a, b: v.b, c: v.c }));
  })();

  const field = 'w-full px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none';
  const canCollect = CAN_COLLECT.includes(role);

  const payoutRows = myRows.filter(r => (!payoutFrom || r.date >= payoutFrom) && (!payoutTo || r.date <= payoutTo));
  const hoursCollectedInRange = payoutRows.reduce((s, r) => s + (r.hoursCollected || 0), 0);
  const rate = Number(vendorRateDraft) || 0;
  const amountToBeReleased = rate * hoursCollectedInRange;
  const amountReleased = Number(releasedDraft) || 0;
  const remaining = amountToBeReleased - amountReleased;
  const savePayout = () => {
    onSavePayout(user.id, { amountReleased });
    onSaveApprovedRates({ vendorRate: rate });
  };
  const toggleSubtractRejected = () => onSavePayout(user.id, { subtractRejected: !subtractRejected });
  const toggleSubtractCompanyRejected = () => onSavePayout(user.id, { subtractCompanyRejected: !subtractCompanyRejected });

  const easySum = payoutRows.reduce((s, r) => s + (r.hoursEasy || 0), 0);
  const mediumSum = payoutRows.reduce((s, r) => s + (r.hoursMedium || 0), 0);
  const hardSum = payoutRows.reduce((s, r) => s + (r.hoursHard || 0), 0);
  const rejectedHoursInRange = payoutRows.reduce((s, r) => {
    const approved = r.hoursApproved || 0;
    return s + (r.hoursRaw !== undefined ? Math.max(0, r.hoursRaw - approved) : 0);
  }, 0);
  const easyRate = Number(easyRateDraft) || 0;
  const mediumRate = Number(mediumRateDraft) || 0;
  const hardRate = Number(hardRateDraft) || 0;
  const easyAcceptPct = Number(easyRejectDraft) || 0;
  const mediumAcceptPct = Number(mediumRejectDraft) || 0;
  const hardAcceptPct = Number(hardRejectDraft) || 0;
  const approvedHoursInRange = easySum + mediumSum + hardSum;
  // Each tier's accept % is a share of that row's QC'd (hoursRaw) total, not
  // of the tier's own hours, and the floor at 0 makes this nonlinear — so it
  // must be summed per row rather than from the easySum/mediumSum/hardSum
  // totals above.
  const easyCompanyRejected = payoutRows.reduce((s, r) => s + Math.max(0, (r.hoursEasy || 0) - (r.hoursRaw || 0) * (easyAcceptPct / 100)), 0);
  const mediumCompanyRejected = payoutRows.reduce((s, r) => s + Math.max(0, (r.hoursMedium || 0) - (r.hoursRaw || 0) * (mediumAcceptPct / 100)), 0);
  const hardCompanyRejected = payoutRows.reduce((s, r) => s + Math.max(0, (r.hoursHard || 0) - (r.hoursRaw || 0) * (hardAcceptPct / 100)), 0);
  const companyRejectedHoursInRange = easyCompanyRejected + mediumCompanyRejected + hardCompanyRejected;
  // When subtracting % Wise Rejected, those hours shouldn't also earn
  // tier-rate pay — otherwise they'd be paid at the tier rate AND docked at
  // the vendor rate. So they're excluded from Amount (of Hours) entirely in
  // that case, leaving the vendor-rate deduction as the only penalty.
  const amountOfHours = subtractCompanyRejected
    ? (easySum - easyCompanyRejected) * easyRate + (mediumSum - mediumCompanyRejected) * mediumRate + (hardSum - hardCompanyRejected) * hardRate
    : easySum * easyRate + mediumSum * mediumRate + hardSum * hardRate;
  const amountReleasedApproved = Number(releasedApprovedDraft) || 0;
  const rejectedDeduction = subtractRejected ? rejectedHoursInRange * rate : 0;
  const companyRejectedDeduction = subtractCompanyRejected ? companyRejectedHoursInRange * rate : 0;
  const approvedTotal = amountOfHours - amountReleasedApproved - rejectedDeduction - companyRejectedDeduction;
  const grandTotal = approvedTotal + remaining;
  const saveApprovedPayout = () => {
    onSavePayout(user.id, { amountReleasedApproved });
    onSaveApprovedRates({ easyRate, mediumRate, hardRate, easyAcceptPct, mediumAcceptPct, hardAcceptPct });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-slate-900/60 backdrop-blur-sm sm:p-4">
      <div className="bg-white sm:rounded-2xl w-full sm:max-w-2xl h-full sm:h-auto sm:max-h-[92vh] border border-slate-200 shadow-xl flex flex-col">
        <div className="shrink-0 flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center">
              {editing ? <ShieldCheck className="w-4 h-4" /> : <UserIcon className="w-4 h-4" />}
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-base">{editing ? 'Edit Login' : user.name}</h3>
              {!editing && <p className="text-[11px] text-slate-500">{user.role} · {user.status}</p>}
            </div>
          </div>
          <div className="flex items-center gap-1">
            {!editing && (
              <button onClick={() => setEditing(true)} title="Edit"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-blue-600 hover:bg-blue-50 rounded-lg">
                <Pencil className="w-3.5 h-3.5" /> Edit
              </button>
            )}
            <button onClick={onClose} title="Close" className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-200"><X className="w-5 h-5" /></button>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-6 space-y-5 text-xs text-slate-700">
          {editing ? (
            <form onSubmit={submit} className="space-y-4">
              <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">Login</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Login ID *</label>
                  <input required value={loginId} onChange={e => setLoginId(e.target.value)} className={`${field} font-mono`} />
                </div>
                <div>
                  <label className="block font-semibold mb-1">New Password</label>
                  <input value={password} onChange={e => setPassword(e.target.value)} placeholder="Leave blank to keep unchanged" className={`${field} font-mono`} />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Role</label>
                  <select value={role} onChange={e => setRole(e.target.value as UserRole)} className={field}>
                    {ROLES.map(r => <option key={r} value={r}>{r}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Status</label>
                  <select value={status} onChange={e => setStatus(e.target.value as 'Active' | 'Suspended')} className={field}>
                    <option value="Active">Active</option>
                    <option value="Suspended">Suspended</option>
                  </select>
                </div>
              </div>

              <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400 pt-1">Personal details</p>
              <div>
                <label className="block font-semibold mb-1">Full Name *</label>
                <input required value={name} onChange={e => setName(e.target.value)} className={field} />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Contact Number</label>
                  <input value={phone} onChange={e => setPhone(e.target.value)} placeholder="e.g. +977-98XXXXXXXX" className={field} />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Email</label>
                  <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="name@example.com" className={field} />
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">Address</label>
                <input value={address} onChange={e => setAddress(e.target.value)} placeholder="Street, city, district" className={field} />
              </div>
              <div>
                <label className="block font-semibold mb-1">Notes</label>
                <textarea rows={2} value={notes} onChange={e => setNotes(e.target.value)} placeholder="Other personal details / remarks" className={field} />
              </div>

              {canCollect && (
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400 pt-1 mb-1.5">Equipment</p>
                  <button type="button" onClick={onOpenKit}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold rounded-lg">
                    <Package className="w-3.5 h-3.5" /> Assign Inventory ({kitCount} currently assigned)
                  </button>
                </div>
              )}

              {error && <p className="text-rose-600 text-[11px] font-medium">{error}</p>}

              <div className="flex justify-end gap-2 pt-1">
                <button type="button" onClick={() => setEditing(false)} className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg border border-slate-200">Cancel</button>
                <button type="submit" className="px-5 py-2 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-lg shadow-sm">Save</button>
              </div>
            </form>
          ) : (
            <>
              <div className="grid sm:grid-cols-2 gap-3">
                <div><span className="text-slate-400">Login ID</span><div className="font-mono text-slate-800">{user.loginId}</div></div>
                <div><span className="text-slate-400">Equipment</span><div className="text-slate-800">{kitCount} item(s) assigned</div></div>
                <div><span className="text-slate-400">Contact</span><div className="text-slate-800">{user.phone || '—'}</div></div>
                <div><span className="text-slate-400">Email</span><div className="text-slate-800">{user.email || '—'}</div></div>
                <div className="sm:col-span-2"><span className="text-slate-400">Address</span><div className="text-slate-800">{user.address || '—'}</div></div>
                {user.notes && <div className="sm:col-span-2"><span className="text-slate-400">Notes</span><div className="text-slate-800">{user.notes}</div></div>}
              </div>

              {canCollect && (
                <>
                  <div className="grid sm:grid-cols-3 gap-3">
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                      <div className="text-[11px] text-slate-500 flex items-center gap-1"><Clock3 className="w-3 h-3" /> Hours Collected</div>
                      <div className="text-2xl font-bold text-blue-600">{totals.collected.toFixed(1)}h</div>
                    </div>
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                      <div className="text-[11px] text-slate-500 flex items-center gap-1"><Clock3 className="w-3 h-3" /> QC'd Hours</div>
                      <div className="text-2xl font-bold text-indigo-600">{totals.qcd.toFixed(1)}h</div>
                    </div>
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                      <div className="text-[11px] text-slate-500 flex items-center gap-1"><Clock3 className="w-3 h-3" /> Not QC'd Hours</div>
                      <div className="text-2xl font-bold text-amber-600">{totals.notQcd.toFixed(1)}h</div>
                    </div>
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                      <div className="text-[11px] text-slate-500 flex items-center gap-1"><Clock3 className="w-3 h-3" /> Hours Approved</div>
                      <div className="text-2xl font-bold text-emerald-600">{totals.approved.toFixed(1)}h</div>
                    </div>
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                      <div className="text-[11px] text-slate-500 flex items-center gap-1"><Clock3 className="w-3 h-3" /> Rejected Hours</div>
                      <div className="text-2xl font-bold text-red-600">{totals.rejected.toFixed(1)}h</div>
                    </div>
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                      <div className="text-[11px] text-slate-500 flex items-center gap-1"><Clock3 className="w-3 h-3" /> Acceptance Rate</div>
                      <div className="text-2xl font-bold text-slate-800">{acceptanceRate.toFixed(1)}%</div>
                    </div>
                  </div>

                  <div>
                    <h4 className="text-xs font-bold text-slate-700 mb-2">Daily hours (last 30 days with data)</h4>
                    {chartData.length ? <MiniBarChart data={chartData} labelA="Collected" labelB="Approved" labelC="Rejected" /> : <p className="text-xs text-slate-400">No hours recorded yet.</p>}
                  </div>

                  <div>
                    <h4 className="text-xs font-bold text-slate-700 mb-2">Sites &amp; tasks</h4>
                    {myTasks.length === 0 && <p className="text-xs text-slate-400">No sites added yet.</p>}
                    <div className="space-y-2">
                      {myTasks.map(a => (
                        <div key={a.id} className="text-xs">
                          <div className="font-semibold text-slate-800">{a.siteName}</div>
                          <ul className="ml-3 text-slate-600">
                            {a.tasks.map(t => <li key={t.id}>• {t.date} — {t.task}</li>)}
                          </ul>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between flex-wrap gap-2 mb-2">
                      <h4 className="text-xs font-bold text-slate-700">Payout</h4>
                      <div className="flex items-center gap-2 flex-wrap">
                        <label className="text-[11px] text-slate-500">From <input type="date" value={payoutFrom} onChange={e => setPayoutFrom(e.target.value)} className="ml-1 px-2 py-1 border border-slate-300 rounded-md text-[11px]" /></label>
                        <label className="text-[11px] text-slate-500">To <input type="date" value={payoutTo} onChange={e => setPayoutTo(e.target.value)} className="ml-1 px-2 py-1 border border-slate-300 rounded-md text-[11px]" /></label>
                      </div>
                    </div>

                    <div className="flex gap-1 mb-3 border-b border-slate-200">
                      <button onClick={() => setPayTab('vendor')}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-t-lg ${payTab === 'vendor' ? 'bg-white border border-b-0 border-slate-200 text-blue-600' : 'text-slate-500 hover:text-slate-700'}`}>
                        Pay for Vendor
                      </button>
                      <button onClick={() => setPayTab('approved')}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-t-lg ${payTab === 'approved' ? 'bg-white border border-b-0 border-slate-200 text-blue-600' : 'text-slate-500 hover:text-slate-700'}`}>
                        Pay for Approved
                      </button>
                    </div>

                    {payTab === 'vendor' ? (
                      <>
                        <label className="text-[11px] text-slate-500 block mb-2">Rate/hour <input type="number" step="0.01" value={vendorRateDraft} onChange={e => setVendorRateDraft(e.target.value)} className="ml-1 w-20 px-2 py-1 border border-slate-300 rounded-md text-[11px]" /> <span className="text-slate-400">(shared across all workers)</span></label>
                        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
                          <table className="w-full text-xs">
                            <thead className="bg-slate-50 text-slate-500 text-left">
                              <tr>
                                <th className="px-3 py-2 font-semibold">SN</th>
                                <th className="px-3 py-2 font-semibold">Hours Collected</th>
                                <th className="px-3 py-2 font-semibold">Amount to be Released</th>
                                <th className="px-3 py-2 font-semibold">Amount Released</th>
                                <th className="px-3 py-2 font-semibold">Remaining with Operator</th>
                              </tr>
                            </thead>
                            <tbody>
                              <tr className="border-t border-slate-100">
                                <td className="px-3 py-2">1</td>
                                <td className="px-3 py-2 font-semibold text-slate-800">{hoursCollectedInRange.toFixed(1)}</td>
                                <td className="px-3 py-2 font-semibold text-blue-600">{amountToBeReleased.toFixed(2)}</td>
                                <td className="px-3 py-2">
                                  <input type="text" inputMode="decimal" value={releasedDraft} onChange={e => setReleasedDraft(e.target.value)}
                                    onBlur={() => setReleasedDraft(String(resolveAmountExpression(payout?.amountReleased ?? 0, releasedDraft)))}
                                    title='Type a plain number to replace it, or "+350" / "-200" to add/subtract from the current value'
                                    className="w-24 px-2 py-1 border border-slate-300 rounded-md text-xs focus:outline-none focus:ring-2 focus:ring-blue-500" />
                                </td>
                                <td className="px-3 py-2 font-semibold text-emerald-600">{remaining.toFixed(2)}</td>
                              </tr>
                            </tbody>
                          </table>
                        </div>
                        <button onClick={savePayout}
                          className="mt-2 px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg">
                          Save
                        </button>
                      </>
                    ) : (
                      <>
                        <div className="flex items-center justify-between flex-wrap gap-2 mb-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            <label className="text-[11px] text-slate-500">Easy rate <input type="number" step="0.01" value={easyRateDraft} onChange={e => setEasyRateDraft(e.target.value)} className="ml-1 w-20 px-2 py-1 border border-slate-300 rounded-md text-[11px]" /></label>
                            <label className="text-[11px] text-slate-500">Medium rate <input type="number" step="0.01" value={mediumRateDraft} onChange={e => setMediumRateDraft(e.target.value)} className="ml-1 w-20 px-2 py-1 border border-slate-300 rounded-md text-[11px]" /></label>
                            <label className="text-[11px] text-slate-500">Hard rate <input type="number" step="0.01" value={hardRateDraft} onChange={e => setHardRateDraft(e.target.value)} className="ml-1 w-20 px-2 py-1 border border-slate-300 rounded-md text-[11px]" /></label>
                          </div>
                          <div className="flex items-center gap-3">
                            <label className="flex items-center gap-1.5 text-[11px] text-slate-600">
                              <input type="checkbox" checked={subtractRejected} onChange={toggleSubtractRejected} />
                              Subtract rejected hours?
                            </label>
                            <label className="flex items-center gap-1.5 text-[11px] text-slate-600">
                              <input type="checkbox" checked={subtractCompanyRejected} onChange={toggleSubtractCompanyRejected} />
                              Subtract % wise rejected?
                            </label>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap mb-2">
                          <label className="text-[11px] text-slate-500">Easy accept % <input type="number" step="0.1" value={easyRejectDraft} onChange={e => setEasyRejectDraft(e.target.value)} className="ml-1 w-16 px-2 py-1 border border-slate-300 rounded-md text-[11px]" /></label>
                          <label className="text-[11px] text-slate-500">Medium accept % <input type="number" step="0.1" value={mediumRejectDraft} onChange={e => setMediumRejectDraft(e.target.value)} className="ml-1 w-16 px-2 py-1 border border-slate-300 rounded-md text-[11px]" /></label>
                          <label className="text-[11px] text-slate-500">Hard accept % <input type="number" step="0.1" value={hardRejectDraft} onChange={e => setHardRejectDraft(e.target.value)} className="ml-1 w-16 px-2 py-1 border border-slate-300 rounded-md text-[11px]" /></label>
                        </div>
                        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
                          <table className="w-full text-xs">
                            <thead className="bg-slate-50 text-slate-500 text-left">
                              <tr>
                                <th className="px-3 py-2 font-semibold">SN</th>
                                <th className="px-3 py-2 font-semibold">Amount (of Hours)</th>
                                <th className="px-3 py-2 font-semibold">Amount to be Released</th>
                                <th className="px-3 py-2 font-semibold">Rejected Hours</th>
                                <th className="px-3 py-2 font-semibold">% Wise Rejected</th>
                                <th className="px-3 py-2 font-semibold">Amount Released (Salary)</th>
                                <th className="px-3 py-2 font-semibold">Total</th>
                                <th className="px-3 py-2 font-semibold">Grand Total</th>
                              </tr>
                            </thead>
                            <tbody>
                              <tr className="border-t border-slate-100">
                                <td className="px-3 py-2">1</td>
                                <td className="px-3 py-2 font-semibold text-slate-800">{approvedHoursInRange.toFixed(1)}</td>
                                <td className="px-3 py-2 font-semibold text-blue-600">{amountOfHours.toFixed(2)}</td>
                                <td className="px-3 py-2 font-semibold text-red-600">{rejectedHoursInRange.toFixed(1)}{subtractRejected ? <span className="text-slate-400 font-normal"> (−{rejectedDeduction.toFixed(2)})</span> : null}</td>
                                <td className="px-3 py-2 font-semibold text-orange-600">{companyRejectedHoursInRange.toFixed(1)}{subtractCompanyRejected ? <span className="text-slate-400 font-normal"> (−{companyRejectedDeduction.toFixed(2)})</span> : null}</td>
                                <td className="px-3 py-2">
                                  <input type="text" inputMode="decimal" value={releasedApprovedDraft} onChange={e => setReleasedApprovedDraft(e.target.value)}
                                    onBlur={() => setReleasedApprovedDraft(String(resolveAmountExpression(payout?.amountReleasedApproved ?? 0, releasedApprovedDraft)))}
                                    title='Type a plain number to replace it, or "+350" / "-200" to add/subtract from the current value'
                                    className="w-24 px-2 py-1 border border-slate-300 rounded-md text-xs focus:outline-none focus:ring-2 focus:ring-blue-500" />
                                </td>
                                <td className="px-3 py-2 font-semibold text-emerald-600">{approvedTotal.toFixed(2)}</td>
                                <td className="px-3 py-2 font-semibold text-indigo-600">{grandTotal.toFixed(2)}</td>
                              </tr>
                            </tbody>
                          </table>
                        </div>
                        <p className="text-[10px] text-slate-400 mt-1">Grand Total = Total (this tab) ± Remaining with Operator from Pay for Vendor.</p>
                        <button onClick={saveApprovedPayout}
                          className="mt-2 px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg">
                          Save
                        </button>
                      </>
                    )}
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
