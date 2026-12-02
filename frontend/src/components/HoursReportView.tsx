import React, { useMemo, useRef, useState } from 'react';
import { Upload, Clock3, User as UserIcon } from 'lucide-react';
import { HoursReportRow, UserAccount, WorkAssignment2 } from '../types';

interface HoursReportViewProps {
  rows: HoursReportRow[];
  workAssignments: WorkAssignment2[];
  users: UserAccount[];
  onUpdateRow: (id: string, changes: { hoursCollected?: number | null; hoursApproved?: number | null }) => void;
  onImport: (entries: { date: string; itemCode: string; hoursApproved: number }[]) => void;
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

function Bars({ data, labelA, labelB }: { data: { label: string; a: number; b: number }[]; labelA: string; labelB: string }) {
  const max = Math.max(1, ...data.map(d => Math.max(d.a, d.b)));
  return (
    <div className="space-y-1">
      <div className="flex items-center gap-3 text-[10px] text-slate-500">
        <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-blue-500 inline-block" />{labelA}</span>
        <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" />{labelB}</span>
      </div>
      <div className="flex items-end gap-1.5 h-36 overflow-x-auto pb-1">
        {data.map(d => (
          <div key={d.label} className="flex flex-col items-center gap-1 shrink-0 w-9" title={`${d.label}: ${d.a.toFixed(1)}h collected, ${d.b.toFixed(1)}h approved`}>
            <div className="flex items-end gap-0.5 h-28">
              <div className="w-3 bg-blue-500 rounded-t-sm" style={{ height: `${(d.a / max) * 100}%` }} />
              <div className="w-3 bg-emerald-500 rounded-t-sm" style={{ height: `${(d.b / max) * 100}%` }} />
            </div>
            <span className="text-[9px] text-slate-400 rotate-0">{d.label.slice(5)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export const HoursReportView: React.FC<HoursReportViewProps> = ({ rows, workAssignments, users, onUpdateRow, onImport }) => {
  const [view, setView] = useState<'report' | 'profiles'>('report');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [profilePersonId, setProfilePersonId] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => rows.filter(r => (!from || r.date >= from) && (!to || r.date <= to)), [rows, from, to]);

  const workersWithHours = useMemo(() => {
    const ids = new Set(rows.map(r => r.personId));
    return users.filter(u => ids.has(u.id)).sort((a, b) => a.name.localeCompare(b.name));
  }, [rows, users]);

  const profileRows = useMemo(() => rows.filter(r => r.personId === profilePersonId).sort((a, b) => a.date.localeCompare(b.date)), [rows, profilePersonId]);
  const profileTasks = useMemo(() => workAssignments.filter(a => a.collectorId === profilePersonId), [workAssignments, profilePersonId]);

  const totals = useMemo(() => {
    const collected = profileRows.reduce((s, r) => s + (r.hoursCollected || 0), 0);
    const approved = profileRows.reduce((s, r) => s + (r.hoursApproved || 0), 0);
    return { collected, approved };
  }, [profileRows]);

  const chartData = useMemo(() => {
    const byDate = new Map<string, { a: number; b: number }>();
    profileRows.forEach(r => {
      const cur = byDate.get(r.date) || { a: 0, b: 0 };
      cur.a += r.hoursCollected || 0;
      cur.b += r.hoursApproved || 0;
      byDate.set(r.date, cur);
    });
    return [...byDate.entries()].sort((a, b) => a[0].localeCompare(b[0])).slice(-30).map(([label, v]) => ({ label, a: v.a, b: v.b }));
  }, [profileRows]);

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
        <p className="text-xs text-slate-500">One row per camera checkout/checkin day, auto-generated from Inventory History. Fill in hours collected and hours approved, or bulk-import approved hours by file.</p>
      </div>

      <div className="flex items-center gap-2 border-b border-slate-200">
        {(['report', 'profiles'] as const).map(v => (
          <button key={v} onClick={() => setView(v)}
            className={`px-3 py-2 text-xs font-semibold border-b-2 -mb-px ${view === v ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}>
            {v === 'report' ? 'Report' : 'Worker Profiles'}
          </button>
        ))}
      </div>

      {view === 'report' && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <label className="text-xs text-slate-500">From <input type="date" value={from} onChange={e => setFrom(e.target.value)} className="ml-1 px-2 py-1 border border-slate-300 rounded-md text-xs" /></label>
            <label className="text-xs text-slate-500">To <input type="date" value={to} onChange={e => setTo(e.target.value)} className="ml-1 px-2 py-1 border border-slate-300 rounded-md text-xs" /></label>
            <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden"
              onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f); e.target.value = ''; }} />
            <button onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold rounded-lg ml-auto">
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
        </>
      )}

      {view === 'profiles' && (
        <div className="space-y-4">
          <select value={profilePersonId} onChange={e => setProfilePersonId(e.target.value)}
            className="w-full sm:w-80 px-2.5 py-2 border border-slate-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
            <option value="">Choose a worker…</option>
            {workersWithHours.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>

          {!profilePersonId && (
            <div className="bg-white border border-slate-200 rounded-xl px-4 py-10 text-center text-slate-400 flex flex-col items-center gap-2">
              <UserIcon className="w-6 h-6" /> Pick a worker above to see their profile.
            </div>
          )}

          {profilePersonId && (
            <>
              <div className="grid sm:grid-cols-2 gap-3">
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                  <div className="text-[11px] text-slate-500 flex items-center gap-1"><Clock3 className="w-3 h-3" /> Hours Collected</div>
                  <div className="text-2xl font-bold text-blue-600">{totals.collected.toFixed(1)}h</div>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                  <div className="text-[11px] text-slate-500 flex items-center gap-1"><Clock3 className="w-3 h-3" /> Hours Approved</div>
                  <div className="text-2xl font-bold text-emerald-600">{totals.approved.toFixed(1)}h</div>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-4">
                <h3 className="text-xs font-bold text-slate-700 mb-2">Daily hours (last 30 days with data)</h3>
                {chartData.length ? <Bars data={chartData} labelA="Collected" labelB="Approved" /> : <p className="text-xs text-slate-400">No hours recorded yet.</p>}
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-4">
                <h3 className="text-xs font-bold text-slate-700 mb-2">Sites &amp; tasks</h3>
                {profileTasks.length === 0 && <p className="text-xs text-slate-400">No sites added yet.</p>}
                <div className="space-y-2">
                  {profileTasks.map(a => (
                    <div key={a.id} className="text-xs">
                      <div className="font-semibold text-slate-800">{a.siteName}</div>
                      <ul className="ml-3 text-slate-600">
                        {a.tasks.map(t => <li key={t.id}>• {t.date} — {t.task}</li>)}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
