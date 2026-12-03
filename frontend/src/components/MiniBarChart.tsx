import React from 'react';

export const MiniBarChart: React.FC<{
  data: { label: string; a: number; b: number; c?: number }[];
  labelA: string; labelB: string; labelC?: string;
}> = ({ data, labelA, labelB, labelC }) => {
  const max = Math.max(1, ...data.map(d => Math.max(d.a, d.b, d.c || 0)));
  return (
    <div className="space-y-1">
      <div className="flex items-center gap-3 text-[10px] text-slate-500">
        <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-blue-500 inline-block" />{labelA}</span>
        <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" />{labelB}</span>
        {labelC && <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-red-500 inline-block" />{labelC}</span>}
      </div>
      <div className="flex items-end gap-1.5 h-36 overflow-x-auto pb-1">
        {data.map(d => (
          <div key={d.label} className="flex flex-col items-center gap-1 shrink-0 w-9"
            title={`${d.label}: ${d.a.toFixed(1)}h ${labelA.toLowerCase()}, ${d.b.toFixed(1)}h ${labelB.toLowerCase()}${labelC ? `, ${(d.c || 0).toFixed(1)}h ${labelC.toLowerCase()}` : ''}`}>
            <div className="flex items-end gap-0.5 h-28">
              <div className="w-3 bg-blue-500 rounded-t-sm" style={{ height: `${(d.a / max) * 100}%` }} />
              <div className="w-3 bg-emerald-500 rounded-t-sm" style={{ height: `${(d.b / max) * 100}%` }} />
              {labelC && <div className="w-3 bg-red-500 rounded-t-sm" style={{ height: `${((d.c || 0) / max) * 100}%` }} />}
            </div>
            <span className="text-[9px] text-slate-400">{d.label.slice(5)}</span>
          </div>
        ))}
      </div>
    </div>
  );
};
