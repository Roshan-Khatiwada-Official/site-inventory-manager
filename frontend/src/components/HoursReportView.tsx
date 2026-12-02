import React, { useMemo, useRef, useState } from 'react';
import { RefreshCw, Upload } from 'lucide-react';
import { HoursReportRow } from '../types';

interface HoursReportViewProps {
  rows: HoursReportRow[];
  onUpdateRow: (id: string, changes: { hoursCollected?: number | null; hoursApproved?: number | null }) => void;
  onImport: (entries: { date: string; itemCode: string; hoursApproved: number }[]) => void;
  onResync: () => void;
}

function parseCsv(text: string): { date: string; itemCode: string; hoursApproved: number }[] {
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  if (!lines.length) return [];
  const header = lines[0].toLowerCase().split(',').map(h => h.trim());
  const dateIdx = header.findIndex(h => h.includes('date'));
  const camIdx = header.findIndex(h => h.includes('camera') || h.includes('item') || h.includes('code'));
  const hoursIdx = header.findIndex(h => h.includes('approved') || h.includes('hour'));
  const startRow = (dateIdx >= 0 && camIdx >= 0 && hoursIdx >= 0) ? 1 : 0;
  const di = dateIdx >= 0 ? dateIdx : 0;
  const ci = camIdx >= 0 ? camIdx : 1;
  const hi = hoursIdx >= 0 ? hoursIdx : 2;
  const out: { date: string; itemCode: string; hoursApproved: number }[] = [];
  for (let i = startRow; i < lines.length; i++) {
    const cols = lines[i].split(',').map(c => c.trim());
    const date = cols[di];
    const itemCode = cols[ci];
    const hours = Number(cols[hi]);
    if (date && itemCode && !Number.isNaN(hours)) out.push({ date, itemCode, hoursApproved: hours });
  }
  return out;
}

function NumberCell({ value, onSave }: { value?: number; onSave: (v: number | null) => void }) {
  const [draft, setDraft] = useState(value !== undefined ? String(value) : '');
  const [editing, setEditing] = useState(false);
  if (!editing) {
    return (
      <button onClick={() => { setDraft(value !== undefined ? String(value) : ''); setEditing(true); }}
        className="w-full text-left px-1.5 py-1 rounded hover:bg-slate-100 text-xs">
        {value !== undefined ? value.toFixed(2) : <span className="text-slate-300">—</span>}
      </button>
    );
  }
  const commit = () => {
    setEditing(false);
    const n = draft.trim() === '' ? null : Number(draft);
    if (n === null || !Number.isNaN(n)) onSave(n);
  };
  return (
    <input autoFocus type="number" step="0.1" value={draft} onChange={e => setDraft(e.target.value)}
      onBlur={commit} onKeyDown={e => { if (e.key === 'Enter') commit(); if (e.key === 'Escape') setEditing(false); }}
      className="w-20 px-1.5 py-1 border border-blue-400 rounded text-xs focus:outline-none" />
  );
}

export const HoursReportView: React.FC<HoursReportViewProps> = ({ rows, onUpdateRow, onImport, onResync }) => {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => rows.filter(r => (!from || r.date >= from) && (!to || r.date <= to)), [rows, from, to]);

  const handleFile = async (file: File) => {
    const text = await file.text();
    const entries = parseCsv(text);
    if (!entries.length) return;
    onImport(entries);
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-bold text-slate-900">Hours Report</h2>
        <p className="text-xs text-slate-500">One row per camera checkout/checkin day, auto-generated from Inventory History. Fill in hours collected and hours approved, or bulk-import approved hours by file. Worker totals and graphs are on each worker's profile in Logins.</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <label className="text-xs text-slate-500">From <input type="date" value={from} onChange={e => setFrom(e.target.value)} className="ml-1 px-2 py-1 border border-slate-300 rounded-md text-xs" /></label>
        <label className="text-xs text-slate-500">To <input type="date" value={to} onChange={e => setTo(e.target.value)} className="ml-1 px-2 py-1 border border-slate-300 rounded-md text-xs" /></label>
        <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden"
          onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f); e.target.value = ''; }} />
        <button onClick={onResync} title="Pull in any checkout/checkin day missing from this report"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg ml-auto">
          <RefreshCw className="w-3.5 h-3.5" /> Resync from history
        </button>
        <button onClick={() => fileRef.current?.click()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold rounded-lg">
          <Upload className="w-3.5 h-3.5" /> Import approved hours (CSV)
        </button>
      </div>
      <p className="text-[11px] text-slate-400">CSV columns: Date, Camera (item code), Hours Approved — matched onto existing rows by date + camera.</p>

      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-500 text-xs uppercase">
            <tr>
              <th className="text-left px-3 py-2">Date</th>
              <th className="text-left px-3 py-2">Camera</th>
              <th className="text-left px-3 py-2">Worker</th>
              <th className="text-left px-3 py-2">Hours Collected</th>
              <th className="text-left px-3 py-2">Hours Approved</th>
              <th className="text-left px-3 py-2">Approved At</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map(r => (
              <tr key={r.id}>
                <td className="px-3 py-1.5 text-xs">{r.date}</td>
                <td className="px-3 py-1.5 text-xs font-mono">{r.itemCode}</td>
                <td className="px-3 py-1.5 text-xs">{r.personName}</td>
                <td className="px-3 py-1.5"><NumberCell value={r.hoursCollected} onSave={v => onUpdateRow(r.id, { hoursCollected: v })} /></td>
                <td className="px-3 py-1.5"><NumberCell value={r.hoursApproved} onSave={v => onUpdateRow(r.id, { hoursApproved: v })} /></td>
                <td className="px-3 py-1.5 text-[11px] text-slate-400">{r.approvedAt ? r.approvedAt.slice(0, 10) : '—'}</td>
              </tr>
            ))}
            {!filtered.length && (
              <tr><td colSpan={6} className="px-3 py-10 text-center text-slate-400 text-xs">No rows in this date range.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
