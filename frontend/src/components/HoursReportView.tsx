import React, { useMemo, useRef, useState } from 'react';
import { RefreshCw, Upload, Download } from 'lucide-react';
import { HoursReportRow } from '../types';

interface HoursReportViewProps {
  rows: HoursReportRow[];
  onUpdateRow: (id: string, changes: {
    hoursCollected?: number | null; hoursApproved?: number | null;
    hoursUploaded?: number | null; hoursRaw?: number | null;
    hoursEasy?: number | null; hoursMedium?: number | null; hoursHard?: number | null;
  }) => void;
  onImport: (entries: {
    date: string; itemCode: string;
    hoursUploaded?: number; hoursRaw?: number; hoursEasy?: number; hoursMedium?: number; hoursHard?: number;
  }[]) => void;
  onResync: () => void;
}

function parseCsv(text: string) {
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  if (!lines.length) return [];
  const header = lines[0].toLowerCase().split(',').map(h => h.trim());
  const dateIdx = header.findIndex(h => h.includes('date'));
  const camIdx = header.findIndex(h => h.includes('camera') || h.includes('item') || h.includes('code'));
  const uploadIdx = header.findIndex(h => h.includes('upload'));
  const rawIdx = header.findIndex(h => h.includes('raw'));
  const easyIdx = header.findIndex(h => h.includes('easy'));
  const mediumIdx = header.findIndex(h => h.includes('medium'));
  const hardIdx = header.findIndex(h => h.includes('hard'));
  const hasHeader = dateIdx >= 0 && camIdx >= 0;
  const startRow = hasHeader ? 1 : 0;
  const di = dateIdx >= 0 ? dateIdx : 0;
  const ci = camIdx >= 0 ? camIdx : 1;
  const num = (cols: string[], idx: number) => (idx >= 0 && cols[idx] !== undefined && cols[idx] !== '' ? Number(cols[idx]) : undefined);
  const out: { date: string; itemCode: string; hoursUploaded?: number; hoursRaw?: number; hoursEasy?: number; hoursMedium?: number; hoursHard?: number }[] = [];
  for (let i = startRow; i < lines.length; i++) {
    const cols = lines[i].split(',').map(c => c.trim());
    const date = cols[di];
    const itemCode = cols[ci];
    if (!date || !itemCode) continue;
    out.push({
      date, itemCode,
      hoursUploaded: num(cols, uploadIdx),
      hoursRaw: num(cols, rawIdx),
      hoursEasy: num(cols, easyIdx),
      hoursMedium: num(cols, mediumIdx),
      hoursHard: num(cols, hardIdx),
    });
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

  const downloadSample = () => {
    const sample = [
      'Date,Camera,Hours Uploaded,Raw Footage Hours,Easy Hours,Medium Hours,Hard Hours',
      '2026-12-02,NP_030,6,5,2,2,1',
      '2026-12-02,NP_031,4,4,1,2,1',
    ].join('\n');
    const blob = new Blob([sample], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'hours_report_sample.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-bold text-slate-900">Hours Report</h2>
        <p className="text-xs text-slate-500">One row per camera checkout/checkin day, auto-generated from Inventory History. Fill in hours collected by hand, or bulk-import the QC breakdown by file. Worker totals and graphs are on each worker's profile in Logins.</p>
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
          <Upload className="w-3.5 h-3.5" /> Import QC file (CSV)
        </button>
        <button onClick={downloadSample}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg">
          <Download className="w-3.5 h-3.5" /> Download sample CSV
        </button>
      </div>

      <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
        <p className="text-[11px] font-semibold text-slate-600 mb-1.5">CSV format — one row per date + camera, matched onto existing report rows:</p>
        <div className="overflow-x-auto">
          <table className="text-[11px] border-collapse">
            <thead>
              <tr className="text-slate-500">
                {['Date', 'Camera', 'Hours Uploaded', 'Raw Footage Hours', 'Easy Hours', 'Medium Hours', 'Hard Hours'].map(h => (
                  <th key={h} className="px-2 py-1 border border-slate-200 bg-white font-semibold text-left">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="text-slate-700">
              <tr>
                <td className="px-2 py-1 border border-slate-200">2026-12-02</td>
                <td className="px-2 py-1 border border-slate-200 font-mono">NP_030</td>
                <td className="px-2 py-1 border border-slate-200">6</td>
                <td className="px-2 py-1 border border-slate-200">5</td>
                <td className="px-2 py-1 border border-slate-200">2</td>
                <td className="px-2 py-1 border border-slate-200">2</td>
                <td className="px-2 py-1 border border-slate-200">1</td>
              </tr>
              <tr>
                <td className="px-2 py-1 border border-slate-200">2026-12-02</td>
                <td className="px-2 py-1 border border-slate-200 font-mono">NP_031</td>
                <td className="px-2 py-1 border border-slate-200">4</td>
                <td className="px-2 py-1 border border-slate-200">4</td>
                <td className="px-2 py-1 border border-slate-200">1</td>
                <td className="px-2 py-1 border border-slate-200">2</td>
                <td className="px-2 py-1 border border-slate-200">1</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-[11px] text-slate-400 mt-1.5">Not QC'd = Uploaded − Raw (not yet checked). Rejected = Raw − (Easy+Medium+Hard) (checked but invalid).</p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-500 text-xs uppercase">
            <tr>
              <th className="text-left px-3 py-2">Date</th>
              <th className="text-left px-3 py-2">Camera</th>
              <th className="text-left px-3 py-2">Worker</th>
              <th className="text-left px-3 py-2">Hours Collected</th>
              <th className="text-left px-3 py-2">Uploaded</th>
              <th className="text-left px-3 py-2">Raw</th>
              <th className="text-left px-3 py-2">Easy</th>
              <th className="text-left px-3 py-2">Medium</th>
              <th className="text-left px-3 py-2">Hard</th>
              <th className="text-left px-3 py-2">Not QC'd</th>
              <th className="text-left px-3 py-2">Rejected</th>
              <th className="text-left px-3 py-2">Approved At</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map(r => {
              const approved = (r.hoursEasy || 0) + (r.hoursMedium || 0) + (r.hoursHard || 0);
              const notQcd = r.hoursUploaded !== undefined && r.hoursRaw !== undefined ? r.hoursUploaded - r.hoursRaw : undefined;
              const rejected = r.hoursRaw !== undefined ? r.hoursRaw - approved : undefined;
              return (
                <tr key={r.id}>
                  <td className="px-3 py-1.5 text-xs">{r.date}</td>
                  <td className="px-3 py-1.5 text-xs font-mono">{r.itemCode}</td>
                  <td className="px-3 py-1.5 text-xs">{r.personName}</td>
                  <td className="px-3 py-1.5"><NumberCell value={r.hoursCollected} onSave={v => onUpdateRow(r.id, { hoursCollected: v })} /></td>
                  <td className="px-3 py-1.5"><NumberCell value={r.hoursUploaded} onSave={v => onUpdateRow(r.id, { hoursUploaded: v })} /></td>
                  <td className="px-3 py-1.5"><NumberCell value={r.hoursRaw} onSave={v => onUpdateRow(r.id, { hoursRaw: v })} /></td>
                  <td className="px-3 py-1.5"><NumberCell value={r.hoursEasy} onSave={v => onUpdateRow(r.id, { hoursEasy: v })} /></td>
                  <td className="px-3 py-1.5"><NumberCell value={r.hoursMedium} onSave={v => onUpdateRow(r.id, { hoursMedium: v })} /></td>
                  <td className="px-3 py-1.5"><NumberCell value={r.hoursHard} onSave={v => onUpdateRow(r.id, { hoursHard: v })} /></td>
                  <td className="px-3 py-1.5 text-xs text-amber-600">{notQcd !== undefined && notQcd > 0 ? notQcd.toFixed(2) : '—'}</td>
                  <td className="px-3 py-1.5 text-xs text-red-600">{rejected !== undefined && rejected > 0 ? rejected.toFixed(2) : '—'}</td>
                  <td className="px-3 py-1.5 text-[11px] text-slate-400">{r.approvedAt ? r.approvedAt.slice(0, 10) : '—'}</td>
                </tr>
              );
            })}
            {!filtered.length && (
              <tr><td colSpan={12} className="px-3 py-10 text-center text-slate-400 text-xs">No rows in this date range.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
