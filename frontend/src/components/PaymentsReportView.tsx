import React, { useEffect, useState } from 'react';
import { UserAccount, HoursReportRow, WorkerPayout, ApprovedPayRates, CAN_COLLECT } from '../types';
import { resolveAmountExpression } from '../utils/amount';

interface PaymentsReportViewProps {
  users: UserAccount[];
  hoursReportRows: HoursReportRow[];
  payouts: WorkerPayout[];
  approvedRates: ApprovedPayRates;
  onSavePayout: (personId: string, changes: { hourlyRate?: number; amountReleased?: number; amountReleasedApproved?: number; subtractRejected?: boolean; subtractCompanyRejected?: boolean }) => void;
  onSaveApprovedRates: (changes: { vendorRate?: number; easyRate?: number; mediumRate?: number; hardRate?: number; easyAcceptPct?: number; mediumAcceptPct?: number; hardAcceptPct?: number }) => void;
}

function RateInput({ value, onCommit }: { value: number; onCommit: (v: number) => void }) {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => { setDraft(String(value)); }, [value]);
  return (
    <input type="text" inputMode="decimal" value={draft} onChange={e => setDraft(e.target.value)}
      onBlur={() => onCommit(resolveAmountExpression(value, draft))}
      title='Type a plain number to replace it, or "+350" / "-200" to add/subtract from the current value'
      className="w-24 px-2 py-1 border border-slate-300 rounded-md text-xs focus:outline-none focus:ring-2 focus:ring-blue-500" />
  );
}

export const PaymentsReportView: React.FC<PaymentsReportViewProps> = ({
  users, hoursReportRows, payouts, approvedRates, onSavePayout, onSaveApprovedRates,
}) => {
  const [tab, setTab] = useState<'vendor' | 'approved'>('vendor');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [vendorRateDraft, setVendorRateDraft] = useState(String(approvedRates.vendorRate ?? 0));
  const [easyRateDraft, setEasyRateDraft] = useState(String(approvedRates.easyRate ?? 0));
  const [mediumRateDraft, setMediumRateDraft] = useState(String(approvedRates.mediumRate ?? 0));
  const [hardRateDraft, setHardRateDraft] = useState(String(approvedRates.hardRate ?? 0));
  const [easyRejectDraft, setEasyRejectDraft] = useState(String(approvedRates.easyAcceptPct ?? 0));
  const [mediumRejectDraft, setMediumRejectDraft] = useState(String(approvedRates.mediumAcceptPct ?? 0));
  const [hardRejectDraft, setHardRejectDraft] = useState(String(approvedRates.hardAcceptPct ?? 0));
  useEffect(() => {
    setVendorRateDraft(String(approvedRates.vendorRate ?? 0));
    setEasyRateDraft(String(approvedRates.easyRate ?? 0));
    setMediumRateDraft(String(approvedRates.mediumRate ?? 0));
    setHardRateDraft(String(approvedRates.hardRate ?? 0));
    setEasyRejectDraft(String(approvedRates.easyAcceptPct ?? 0));
    setMediumRejectDraft(String(approvedRates.mediumAcceptPct ?? 0));
    setHardRejectDraft(String(approvedRates.hardAcceptPct ?? 0));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [approvedRates.updatedAt]);

  const workers = users.filter(u => CAN_COLLECT.includes(u.role) && u.status !== 'Suspended');
  const vendorRate = Number(vendorRateDraft) || 0;
  const easyRate = Number(easyRateDraft) || 0;
  const mediumRate = Number(mediumRateDraft) || 0;
  const hardRate = Number(hardRateDraft) || 0;
  const easyAcceptPct = Number(easyRejectDraft) || 0;
  const mediumAcceptPct = Number(mediumRejectDraft) || 0;
  const hardAcceptPct = Number(hardRejectDraft) || 0;
  const commitVendorRate = () => onSaveApprovedRates({ vendorRate });
  const commitRates = () => onSaveApprovedRates({ easyRate, mediumRate, hardRate });
  const commitRejectPcts = () => onSaveApprovedRates({ easyAcceptPct, mediumAcceptPct, hardAcceptPct });

  const rowsFor = (personId: string) =>
    hoursReportRows.filter(r => r.personId === personId && (!from || r.date >= from) && (!to || r.date <= to));

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-bold text-slate-900">Payments Report</h2>
        <p className="text-xs text-slate-500">Every worker's payout in one table, for a chosen date range.</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <label className="text-xs text-slate-500">From <input type="date" value={from} onChange={e => setFrom(e.target.value)} className="ml-1 px-2 py-1 border border-slate-300 rounded-md text-xs" /></label>
        <label className="text-xs text-slate-500">To <input type="date" value={to} onChange={e => setTo(e.target.value)} className="ml-1 px-2 py-1 border border-slate-300 rounded-md text-xs" /></label>
      </div>

      <div className="flex gap-1 border-b border-slate-200">
        <button onClick={() => setTab('vendor')}
          className={`px-3 py-1.5 text-xs font-semibold rounded-t-lg ${tab === 'vendor' ? 'bg-white border border-b-0 border-slate-200 text-blue-600' : 'text-slate-500 hover:text-slate-700'}`}>
          Pay for Vendor
        </button>
        <button onClick={() => setTab('approved')}
          className={`px-3 py-1.5 text-xs font-semibold rounded-t-lg ${tab === 'approved' ? 'bg-white border border-b-0 border-slate-200 text-blue-600' : 'text-slate-500 hover:text-slate-700'}`}>
          Pay for Approved
        </button>
      </div>

      {tab === 'vendor' ? (() => {
        const vendorRows = workers.map(u => {
          const payout = payouts.find(p => p.personId === u.id);
          const rows = rowsFor(u.id);
          const hoursCollected = rows.reduce((s, r) => s + (r.hoursCollected || 0), 0);
          const amountToBeReleased = vendorRate * hoursCollected;
          const amountReleased = payout?.amountReleased ?? 0;
          const remaining = amountToBeReleased - amountReleased;
          return { u, hoursCollected, amountToBeReleased, amountReleased, remaining };
        });
        const totals = vendorRows.reduce((acc, r) => ({
          hoursCollected: acc.hoursCollected + r.hoursCollected,
          amountToBeReleased: acc.amountToBeReleased + r.amountToBeReleased,
          amountReleased: acc.amountReleased + r.amountReleased,
          remaining: acc.remaining + r.remaining,
        }), { hoursCollected: 0, amountToBeReleased: 0, amountReleased: 0, remaining: 0 });
        return (
          <>
            <label className="text-[11px] text-slate-500 block">Rate/hour <input type="number" step="0.01" value={vendorRateDraft} onChange={e => setVendorRateDraft(e.target.value)} onBlur={commitVendorRate} className="ml-1 w-20 px-2 py-1 border border-slate-300 rounded-md text-[11px]" /> <span className="text-slate-400">(shared across all workers)</span></label>
            <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 text-slate-500 text-left">
                  <tr>
                    <th className="px-3 py-2 font-semibold">SN</th>
                    <th className="px-3 py-2 font-semibold">Name</th>
                    <th className="px-3 py-2 font-semibold">Hours Collected</th>
                    <th className="px-3 py-2 font-semibold">Amount to be Released</th>
                    <th className="px-3 py-2 font-semibold">Amount Released</th>
                    <th className="px-3 py-2 font-semibold">Remaining with Operator</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {vendorRows.map((r, i) => (
                    <tr key={r.u.id}>
                      <td className="px-3 py-1.5">{i + 1}</td>
                      <td className="px-3 py-1.5 font-semibold text-slate-800">{r.u.name}</td>
                      <td className="px-3 py-1.5 font-semibold">{r.hoursCollected.toFixed(1)}</td>
                      <td className="px-3 py-1.5 font-semibold text-blue-600">{r.amountToBeReleased.toFixed(2)}</td>
                      <td className="px-3 py-1.5">
                        <RateInput value={r.amountReleased} onCommit={v => onSavePayout(r.u.id, { amountReleased: v })} />
                      </td>
                      <td className="px-3 py-1.5 font-semibold text-emerald-600">{r.remaining.toFixed(2)}</td>
                    </tr>
                  ))}
                  {!vendorRows.length && <tr><td colSpan={6} className="px-3 py-10 text-center text-slate-400">No workers yet.</td></tr>}
                  {!!vendorRows.length && (
                    <tr className="bg-slate-50 font-bold">
                      <td className="px-3 py-2" colSpan={2}>Total</td>
                      <td className="px-3 py-2">{totals.hoursCollected.toFixed(1)}</td>
                      <td className="px-3 py-2 text-blue-700">{totals.amountToBeReleased.toFixed(2)}</td>
                      <td className="px-3 py-2">{totals.amountReleased.toFixed(2)}</td>
                      <td className="px-3 py-2 text-emerald-700">{totals.remaining.toFixed(2)}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        );
      })() : (() => {
        const approvedRows = workers.map(u => {
          const payout = payouts.find(p => p.personId === u.id);
          const rows = rowsFor(u.id);
          const easySum = rows.reduce((s, r) => s + (r.hoursEasy || 0), 0);
          const mediumSum = rows.reduce((s, r) => s + (r.hoursMedium || 0), 0);
          const hardSum = rows.reduce((s, r) => s + (r.hoursHard || 0), 0);
          const approvedHours = easySum + mediumSum + hardSum;
          const rejectedHours = rows.reduce((s, r) => {
            const approved = r.hoursApproved || 0;
            return s + (r.hoursRaw !== undefined ? Math.max(0, r.hoursRaw - approved) : 0);
          }, 0);
          const subtractRejected = payout?.subtractRejected ?? false;
          const rejectedDeduction = subtractRejected ? rejectedHours * vendorRate : 0;
          // Each tier's accept % is a share of that row's QC'd (hoursRaw) total,
          // not of the tier's own hours — e.g. "Medium accept 25%" on a row
          // with 100 QC'd hours means up to 25 Medium hours are accepted; any
          // Medium hours entered beyond that are company-rejected. Nonlinear
          // (the max(0, ...) floor), so this must be summed per row, not from
          // the easySum/mediumSum/hardSum totals.
          const easyCompanyRejected = rows.reduce((s, r) => s + Math.max(0, (r.hoursEasy || 0) - (r.hoursRaw || 0) * (easyAcceptPct / 100)), 0);
          const mediumCompanyRejected = rows.reduce((s, r) => s + Math.max(0, (r.hoursMedium || 0) - (r.hoursRaw || 0) * (mediumAcceptPct / 100)), 0);
          const hardCompanyRejected = rows.reduce((s, r) => s + Math.max(0, (r.hoursHard || 0) - (r.hoursRaw || 0) * (hardAcceptPct / 100)), 0);
          const companyRejectedHours = easyCompanyRejected + mediumCompanyRejected + hardCompanyRejected;
          const subtractCompanyRejected = payout?.subtractCompanyRejected ?? false;
          const companyRejectedDeduction = subtractCompanyRejected ? companyRejectedHours * vendorRate : 0;
          // When subtracting % Wise Rejected, those hours shouldn't also earn
          // tier-rate pay — otherwise they'd be paid at the tier rate AND
          // docked at the vendor rate. So they're excluded from Amount (of
          // Hours) entirely in that case, leaving the vendor-rate deduction
          // as the only penalty.
          const amountOfHours = subtractCompanyRejected
            ? (easySum - easyCompanyRejected) * easyRate + (mediumSum - mediumCompanyRejected) * mediumRate + (hardSum - hardCompanyRejected) * hardRate
            : easySum * easyRate + mediumSum * mediumRate + hardSum * hardRate;
          const amountReleasedApproved = payout?.amountReleasedApproved ?? 0;
          const hoursCollected = rows.reduce((s, r) => s + (r.hoursCollected || 0), 0);
          const vendorRemaining = vendorRate * hoursCollected - (payout?.amountReleased ?? 0);
          const total = amountOfHours - amountReleasedApproved - rejectedDeduction - companyRejectedDeduction;
          const grandTotal = total + vendorRemaining;
          return { u, approvedHours, amountOfHours, rejectedHours, companyRejectedHours, subtractRejected, subtractCompanyRejected, amountReleasedApproved, total, grandTotal };
        });
        const totals = approvedRows.reduce((acc, r) => ({
          approvedHours: acc.approvedHours + r.approvedHours,
          amountOfHours: acc.amountOfHours + r.amountOfHours,
          rejectedHours: acc.rejectedHours + r.rejectedHours,
          companyRejectedHours: acc.companyRejectedHours + r.companyRejectedHours,
          amountReleasedApproved: acc.amountReleasedApproved + r.amountReleasedApproved,
          total: acc.total + r.total,
          grandTotal: acc.grandTotal + r.grandTotal,
        }), { approvedHours: 0, amountOfHours: 0, rejectedHours: 0, companyRejectedHours: 0, amountReleasedApproved: 0, total: 0, grandTotal: 0 });
        return (
          <>
            <div className="flex items-center gap-2 flex-wrap">
              <label className="text-[11px] text-slate-500">Easy rate <input type="number" step="0.01" value={easyRateDraft} onChange={e => setEasyRateDraft(e.target.value)} onBlur={commitRates} className="ml-1 w-20 px-2 py-1 border border-slate-300 rounded-md text-[11px]" /></label>
              <label className="text-[11px] text-slate-500">Medium rate <input type="number" step="0.01" value={mediumRateDraft} onChange={e => setMediumRateDraft(e.target.value)} onBlur={commitRates} className="ml-1 w-20 px-2 py-1 border border-slate-300 rounded-md text-[11px]" /></label>
              <label className="text-[11px] text-slate-500">Hard rate <input type="number" step="0.01" value={hardRateDraft} onChange={e => setHardRateDraft(e.target.value)} onBlur={commitRates} className="ml-1 w-20 px-2 py-1 border border-slate-300 rounded-md text-[11px]" /></label>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <label className="text-[11px] text-slate-500">Easy accept % <input type="number" step="0.1" value={easyRejectDraft} onChange={e => setEasyRejectDraft(e.target.value)} onBlur={commitRejectPcts} className="ml-1 w-16 px-2 py-1 border border-slate-300 rounded-md text-[11px]" /></label>
              <label className="text-[11px] text-slate-500">Medium accept % <input type="number" step="0.1" value={mediumRejectDraft} onChange={e => setMediumRejectDraft(e.target.value)} onBlur={commitRejectPcts} className="ml-1 w-16 px-2 py-1 border border-slate-300 rounded-md text-[11px]" /></label>
              <label className="text-[11px] text-slate-500">Hard accept % <input type="number" step="0.1" value={hardRejectDraft} onChange={e => setHardRejectDraft(e.target.value)} onBlur={commitRejectPcts} className="ml-1 w-16 px-2 py-1 border border-slate-300 rounded-md text-[11px]" /></label>
              <span className="text-[11px] text-slate-400">(company-side acceptance %, the rest counts as "% Wise Rejected")</span>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 text-slate-500 text-left">
                  <tr>
                    <th className="px-3 py-2 font-semibold">SN</th>
                    <th className="px-3 py-2 font-semibold">Name</th>
                    <th className="px-3 py-2 font-semibold">Approved Hours</th>
                    <th className="px-3 py-2 font-semibold">Amount (of Hours)</th>
                    <th className="px-3 py-2 font-semibold">Rejected Hours</th>
                    <th className="px-3 py-2 font-semibold">Subtract Rejected?</th>
                    <th className="px-3 py-2 font-semibold">% Wise Rejected</th>
                    <th className="px-3 py-2 font-semibold">Subtract % Wise?</th>
                    <th className="px-3 py-2 font-semibold">Amount Released (Salary)</th>
                    <th className="px-3 py-2 font-semibold">Total</th>
                    <th className="px-3 py-2 font-semibold">Grand Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {approvedRows.map((r, i) => (
                    <tr key={r.u.id}>
                      <td className="px-3 py-1.5">{i + 1}</td>
                      <td className="px-3 py-1.5 font-semibold text-slate-800">{r.u.name}</td>
                      <td className="px-3 py-1.5 font-semibold">{r.approvedHours.toFixed(1)}</td>
                      <td className="px-3 py-1.5 font-semibold text-blue-600">{r.amountOfHours.toFixed(2)}</td>
                      <td className="px-3 py-1.5 font-semibold text-red-600">{r.rejectedHours.toFixed(1)}</td>
                      <td className="px-3 py-1.5 text-center">
                        <input type="checkbox" checked={r.subtractRejected} onChange={() => onSavePayout(r.u.id, { subtractRejected: !r.subtractRejected })} />
                      </td>
                      <td className="px-3 py-1.5 font-semibold text-orange-600">{r.companyRejectedHours.toFixed(1)}</td>
                      <td className="px-3 py-1.5 text-center">
                        <input type="checkbox" checked={r.subtractCompanyRejected} onChange={() => onSavePayout(r.u.id, { subtractCompanyRejected: !r.subtractCompanyRejected })} />
                      </td>
                      <td className="px-3 py-1.5">
                        <RateInput value={r.amountReleasedApproved} onCommit={v => onSavePayout(r.u.id, { amountReleasedApproved: v })} />
                      </td>
                      <td className="px-3 py-1.5 font-semibold text-emerald-600">{r.total.toFixed(2)}</td>
                      <td className="px-3 py-1.5 font-semibold text-indigo-600">{r.grandTotal.toFixed(2)}</td>
                    </tr>
                  ))}
                  {!approvedRows.length && <tr><td colSpan={11} className="px-3 py-10 text-center text-slate-400">No workers yet.</td></tr>}
                  {!!approvedRows.length && (
                    <tr className="bg-slate-50 font-bold">
                      <td className="px-3 py-2" colSpan={2}>Total</td>
                      <td className="px-3 py-2">{totals.approvedHours.toFixed(1)}</td>
                      <td className="px-3 py-2 text-blue-700">{totals.amountOfHours.toFixed(2)}</td>
                      <td className="px-3 py-2 text-red-700">{totals.rejectedHours.toFixed(1)}</td>
                      <td className="px-3 py-2"></td>
                      <td className="px-3 py-2 text-orange-700">{totals.companyRejectedHours.toFixed(1)}</td>
                      <td className="px-3 py-2"></td>
                      <td className="px-3 py-2">{totals.amountReleasedApproved.toFixed(2)}</td>
                      <td className="px-3 py-2 text-emerald-700">{totals.total.toFixed(2)}</td>
                      <td className="px-3 py-2 text-indigo-700">{totals.grandTotal.toFixed(2)}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        );
      })()}
    </div>
  );
};
