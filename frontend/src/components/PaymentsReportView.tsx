import React, { useEffect, useState } from 'react';
import { UserAccount, HoursReportRow, WorkerPayout, ApprovedPayRates, CAN_COLLECT } from '../types';
import { resolveAmountExpression } from '../utils/amount';

interface PaymentsReportViewProps {
  users: UserAccount[];
  hoursReportRows: HoursReportRow[];
  payouts: WorkerPayout[];
  approvedRates: ApprovedPayRates;
  onSavePayout: (personId: string, changes: { hourlyRate?: number; amountReleased?: number; amountReleasedApproved?: number; subtractRejected?: boolean }) => void;
  onSaveApprovedRates: (changes: { vendorRate?: number; easyRate?: number; mediumRate?: number; hardRate?: number }) => void;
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
  useEffect(() => {
    setVendorRateDraft(String(approvedRates.vendorRate ?? 0));
    setEasyRateDraft(String(approvedRates.easyRate ?? 0));
    setMediumRateDraft(String(approvedRates.mediumRate ?? 0));
    setHardRateDraft(String(approvedRates.hardRate ?? 0));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [approvedRates.updatedAt]);

  const workers = users.filter(u => CAN_COLLECT.includes(u.role));
  const vendorRate = Number(vendorRateDraft) || 0;
  const easyRate = Number(easyRateDraft) || 0;
  const mediumRate = Number(mediumRateDraft) || 0;
  const hardRate = Number(hardRateDraft) || 0;
  const commitVendorRate = () => onSaveApprovedRates({ vendorRate });
  const commitRates = () => onSaveApprovedRates({ easyRate, mediumRate, hardRate });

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

      {tab === 'vendor' ? (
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
                {workers.map((u, i) => {
                  const payout = payouts.find(p => p.personId === u.id);
                  const rows = rowsFor(u.id);
                  const hoursCollected = rows.reduce((s, r) => s + (r.hoursCollected || 0), 0);
                  const amountToBeReleased = vendorRate * hoursCollected;
                  const amountReleased = payout?.amountReleased ?? 0;
                  const remaining = amountToBeReleased - amountReleased;
                  return (
                    <tr key={u.id}>
                      <td className="px-3 py-1.5">{i + 1}</td>
                      <td className="px-3 py-1.5 font-semibold text-slate-800">{u.name}</td>
                      <td className="px-3 py-1.5 font-semibold">{hoursCollected.toFixed(1)}</td>
                      <td className="px-3 py-1.5 font-semibold text-blue-600">{amountToBeReleased.toFixed(2)}</td>
                      <td className="px-3 py-1.5">
                        <RateInput value={amountReleased} onCommit={v => onSavePayout(u.id, { amountReleased: v })} />
                      </td>
                      <td className="px-3 py-1.5 font-semibold text-emerald-600">{remaining.toFixed(2)}</td>
                    </tr>
                  );
                })}
                {!workers.length && <tr><td colSpan={6} className="px-3 py-10 text-center text-slate-400">No workers yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <>
          <div className="flex items-center gap-2 flex-wrap">
            <label className="text-[11px] text-slate-500">Easy rate <input type="number" step="0.01" value={easyRateDraft} onChange={e => setEasyRateDraft(e.target.value)} onBlur={commitRates} className="ml-1 w-20 px-2 py-1 border border-slate-300 rounded-md text-[11px]" /></label>
            <label className="text-[11px] text-slate-500">Medium rate <input type="number" step="0.01" value={mediumRateDraft} onChange={e => setMediumRateDraft(e.target.value)} onBlur={commitRates} className="ml-1 w-20 px-2 py-1 border border-slate-300 rounded-md text-[11px]" /></label>
            <label className="text-[11px] text-slate-500">Hard rate <input type="number" step="0.01" value={hardRateDraft} onChange={e => setHardRateDraft(e.target.value)} onBlur={commitRates} className="ml-1 w-20 px-2 py-1 border border-slate-300 rounded-md text-[11px]" /></label>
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
                  <th className="px-3 py-2 font-semibold">Subtract?</th>
                  <th className="px-3 py-2 font-semibold">Amount Released (Salary)</th>
                  <th className="px-3 py-2 font-semibold">Total</th>
                  <th className="px-3 py-2 font-semibold">Grand Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {workers.map((u, i) => {
                  const payout = payouts.find(p => p.personId === u.id);
                  const rows = rowsFor(u.id);
                  const easySum = rows.reduce((s, r) => s + (r.hoursEasy || 0), 0);
                  const mediumSum = rows.reduce((s, r) => s + (r.hoursMedium || 0), 0);
                  const hardSum = rows.reduce((s, r) => s + (r.hoursHard || 0), 0);
                  const approvedHours = easySum + mediumSum + hardSum;
                  const amountOfHours = easySum * easyRate + mediumSum * mediumRate + hardSum * hardRate;
                  const rejectedHours = rows.reduce((s, r) => {
                    const approved = r.hoursApproved || 0;
                    return s + (r.hoursRaw !== undefined ? Math.max(0, r.hoursRaw - approved) : 0);
                  }, 0);
                  const subtractRejected = payout?.subtractRejected ?? false;
                  const rejectedDeduction = subtractRejected ? rejectedHours * vendorRate : 0;
                  const amountReleasedApproved = payout?.amountReleasedApproved ?? 0;
                  const hoursCollected = rows.reduce((s, r) => s + (r.hoursCollected || 0), 0);
                  const vendorRemaining = vendorRate * hoursCollected - (payout?.amountReleased ?? 0);
                  const total = amountOfHours - amountReleasedApproved - rejectedDeduction;
                  const grandTotal = total + vendorRemaining;
                  return (
                    <tr key={u.id}>
                      <td className="px-3 py-1.5">{i + 1}</td>
                      <td className="px-3 py-1.5 font-semibold text-slate-800">{u.name}</td>
                      <td className="px-3 py-1.5 font-semibold">{approvedHours.toFixed(1)}</td>
                      <td className="px-3 py-1.5 font-semibold text-blue-600">{amountOfHours.toFixed(2)}</td>
                      <td className="px-3 py-1.5 font-semibold text-red-600">{rejectedHours.toFixed(1)}</td>
                      <td className="px-3 py-1.5 text-center">
                        <input type="checkbox" checked={subtractRejected} onChange={() => onSavePayout(u.id, { subtractRejected: !subtractRejected })} />
                      </td>
                      <td className="px-3 py-1.5">
                        <RateInput value={amountReleasedApproved} onCommit={v => onSavePayout(u.id, { amountReleasedApproved: v })} />
                      </td>
                      <td className="px-3 py-1.5 font-semibold text-emerald-600">{total.toFixed(2)}</td>
                      <td className="px-3 py-1.5 font-semibold text-indigo-600">{grandTotal.toFixed(2)}</td>
                    </tr>
                  );
                })}
                {!workers.length && <tr><td colSpan={9} className="px-3 py-10 text-center text-slate-400">No workers yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
};
