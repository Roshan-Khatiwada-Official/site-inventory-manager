import React, { useMemo, useState } from 'react';
import { Briefcase, Plus, Trash2, X, CheckSquare, Square } from 'lucide-react';
import { Site, UserAccount, WorkAssignment2 } from '../types';
import { TASKS_BY_CATEGORY } from '../taskMasterlist';

function gmtToday(): string {
  return new Date().toISOString().slice(0, 10);
}

interface MyWorkV2ViewProps {
  myWork: WorkAssignment2[];
  availableSites: Site[];
  currentUser: UserAccount | null;
  onAddAssignment: (siteId: string, siteName: string, tasks: string[]) => void;
  onAddTasks: (assignmentId: string, tasks: string[]) => void;
  onDeleteTask: (assignmentId: string, taskId: string) => void;
  onDeleteAssignment: (assignmentId: string) => void;
}

// Multi-select task picker: checkboxes for the site category's hard-task
// masterlist, plus a free-text box for anything not on that list.
function TaskPicker({ category, onConfirm, onCancel, confirmLabel }: {
  category: string; onConfirm: (tasks: string[]) => void; onCancel: () => void; confirmLabel: string;
}) {
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [custom, setCustom] = useState('');
  const options = TASKS_BY_CATEGORY[category] || [];

  const toggle = (name: string) => setPicked(prev => {
    const next = new Set(prev);
    if (next.has(name)) next.delete(name); else next.add(name);
    return next;
  });

  const confirm = () => {
    const tasks = [...picked, ...custom.split(',').map(s => s.trim()).filter(Boolean)];
    if (!tasks.length) return;
    onConfirm(tasks);
  };

  return (
    <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-2">
      {options.length > 0 && (
        <div className="grid sm:grid-cols-2 gap-1 max-h-48 overflow-y-auto">
          {options.map(t => {
            const on = picked.has(t.name);
            return (
              <button key={t.id} type="button" onClick={() => toggle(t.name)}
                className={`flex items-center gap-1.5 text-left px-2 py-1 rounded-md text-xs ${on ? 'bg-blue-100 text-blue-800' : 'hover:bg-slate-100 text-slate-700'}`}>
                {on ? <CheckSquare className="w-3.5 h-3.5 shrink-0" /> : <Square className="w-3.5 h-3.5 shrink-0" />}
                {t.name}
              </button>
            );
          })}
        </div>
      )}
      <input value={custom} onChange={e => setCustom(e.target.value)}
        placeholder="Other task(s), comma-separated…"
        className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md text-xs focus:outline-none focus:ring-2 focus:ring-blue-500" />
      <div className="flex items-center gap-2">
        <button onClick={confirm} disabled={!picked.size && !custom.trim()}
          className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white text-xs font-semibold rounded-md">
          {confirmLabel}
        </button>
        <button onClick={onCancel} className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-medium rounded-md">Cancel</button>
      </div>
    </div>
  );
}

export const MyWorkV2View: React.FC<MyWorkV2ViewProps> = ({
  myWork, availableSites, onAddAssignment, onAddTasks, onDeleteTask, onDeleteAssignment,
}) => {
  const [adding, setAdding] = useState(false);
  const [pickedSiteId, setPickedSiteId] = useState('');
  const [addingTasksFor, setAddingTasksFor] = useState<string | null>(null);

  const workedSiteIds = useMemo(() => new Set(myWork.map(a => a.siteId)), [myWork]);
  const pickableSites = useMemo(() => availableSites.filter(s => !workedSiteIds.has(s.id)), [availableSites, workedSiteIds]);
  const pickedSite = availableSites.find(s => s.id === pickedSiteId);

  const sorted = useMemo(() => [...myWork].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)), [myWork]);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-900">My Work</h2>
          <p className="text-xs text-slate-500">Add the site(s) you're working and the task(s) you're doing there — no hours to enter. An admin logs hours against the camera checkout/checkin history instead.</p>
        </div>
        {!adding && (
          <button onClick={() => setAdding(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg">
            <Plus className="w-3.5 h-3.5" /> Add a site
          </button>
        )}
      </div>

      {adding && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Add a site</h3>
            <button onClick={() => { setAdding(false); setPickedSiteId(''); }} className="text-slate-400 hover:text-slate-600"><X className="w-4 h-4" /></button>
          </div>
          <select value={pickedSiteId} onChange={e => setPickedSiteId(e.target.value)}
            className="w-full px-2.5 py-2 border border-slate-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
            <option value="">Choose a site…</option>
            {pickableSites.map(s => <option key={s.id} value={s.id}>{s.name} {s.category ? `— ${s.category}` : ''}</option>)}
          </select>
          {pickedSite && (
            <TaskPicker
              category={pickedSite.category}
              confirmLabel="Add site with these tasks"
              onCancel={() => { setAdding(false); setPickedSiteId(''); }}
              onConfirm={tasks => { onAddAssignment(pickedSite.id, pickedSite.name, tasks); setAdding(false); setPickedSiteId(''); }}
            />
          )}
        </div>
      )}

      {sorted.length === 0 && !adding && (
        <div className="bg-white border border-slate-200 rounded-xl px-4 py-10 text-center text-slate-400 flex flex-col items-center gap-2">
          <Briefcase className="w-6 h-6" /> No sites added yet — tap "Add a site" to get started.
        </div>
      )}

      <div className="space-y-3">
        {sorted.map(a => {
          const site = availableSites.find(s => s.id === a.siteId);
          const byDate = new Map<string, typeof a.tasks>();
          a.tasks.forEach(t => {
            if (!byDate.has(t.date)) byDate.set(t.date, []);
            byDate.get(t.date)!.push(t);
          });
          const dates = [...byDate.keys()].sort().reverse();
          return (
            <div key={a.id} className="bg-white border border-slate-200 rounded-xl p-4 space-y-2">
              <div className="flex items-start justify-between">
                <div>
                  <div className="font-bold text-slate-900 text-sm">{a.siteName}</div>
                  {site?.category && <div className="text-[11px] text-blue-600 font-medium">{site.category}</div>}
                </div>
                <button onClick={() => onDeleteAssignment(a.id)} className="text-slate-300 hover:text-rose-500" title="Remove this site from My Work">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-1.5">
                {dates.map(date => (
                  <div key={date} className="text-xs">
                    <span className="font-medium text-slate-500">{date}</span>
                    <ul className="ml-3 mt-0.5 space-y-0.5">
                      {byDate.get(date)!.map(t => (
                        <li key={t.id} className="flex items-center justify-between gap-2 text-slate-700">
                          <span>• {t.task}</span>
                          <button onClick={() => onDeleteTask(a.id, t.id)} className="text-slate-300 hover:text-rose-500 shrink-0"><Trash2 className="w-3 h-3" /></button>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>

              {addingTasksFor === a.id ? (
                <TaskPicker
                  category={site?.category || ''}
                  confirmLabel="Add task(s)"
                  onCancel={() => setAddingTasksFor(null)}
                  onConfirm={tasks => { onAddTasks(a.id, tasks); setAddingTasksFor(null); }}
                />
              ) : (
                <button onClick={() => setAddingTasksFor(a.id)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline">
                  <Plus className="w-3 h-3" /> Add another task ({gmtToday()})
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
