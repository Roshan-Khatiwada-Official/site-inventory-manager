import React, { useState } from 'react';
import { Assignment, HoursReportRow, InventoryItem, Site, UserAccount, WorkerPayout, ApprovedPayRates } from '../types';
import { ReportsView } from './ReportsView';
import { CollectionReportView } from './CollectionReportView';
import { HoursReportView } from './HoursReportView';
import { PaymentsReportView } from './PaymentsReportView';

interface ReportsHubViewProps {
  sites: Site[];
  assignments: Assignment[];
  users: UserAccount[];
  inventory: InventoryItem[];
  hoursReportRows: HoursReportRow[];
  onUpdateHoursRow: (id: string, changes: {
    hoursCollected?: number | null; hoursApproved?: number | null;
    hoursRaw?: number | null;
    hoursEasy?: number | null; hoursMedium?: number | null; hoursHard?: number | null;
  }) => void;
  onImportHours: (entries: { date: string; itemCode: string; hoursRaw?: number; hoursEasy?: number; hoursMedium?: number; hoursHard?: number }[]) => void;
  onResyncHours: () => void;
  onDeleteHoursRow: (id: string) => void;
  payouts: WorkerPayout[];
  approvedRates: ApprovedPayRates;
  onSavePayout: (personId: string, changes: { hourlyRate?: number; amountReleased?: number; amountReleasedApproved?: number; subtractRejected?: boolean; subtractCompanyRejected?: boolean }) => void;
  onSaveApprovedRates: (changes: { vendorRate?: number; easyRate?: number; mediumRate?: number; hardRate?: number }) => void;
}

const SECTIONS = [
  { id: 'overview', label: 'Overview' },
  { id: 'shootlog', label: 'Shoot Log' },
  { id: 'hours', label: 'Hours' },
  { id: 'payments', label: 'Payments' },
] as const;

export const ReportsHubView: React.FC<ReportsHubViewProps> = ({
  sites, assignments, users, inventory, hoursReportRows, onUpdateHoursRow, onImportHours, onResyncHours, onDeleteHoursRow,
  payouts, approvedRates, onSavePayout, onSaveApprovedRates,
}) => {
  const [section, setSection] = useState<typeof SECTIONS[number]['id']>('overview');

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 border-b border-slate-200">
        {SECTIONS.map(s => (
          <button key={s.id} onClick={() => setSection(s.id)}
            className={`px-3 py-2 text-sm font-semibold border-b-2 -mb-px ${section === s.id ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}>
            {s.label}
          </button>
        ))}
      </div>

      {section === 'overview' && <ReportsView sites={sites} assignments={assignments} users={users} />}
      {section === 'shootlog' && <CollectionReportView assignments={assignments} sites={sites} inventory={inventory} />}
      {section === 'hours' && (
        <HoursReportView rows={hoursReportRows} onUpdateRow={onUpdateHoursRow} onImport={onImportHours} onResync={onResyncHours} onDeleteRow={onDeleteHoursRow} />
      )}
      {section === 'payments' && (
        <PaymentsReportView
          users={users}
          hoursReportRows={hoursReportRows}
          payouts={payouts}
          approvedRates={approvedRates}
          onSavePayout={onSavePayout}
          onSaveApprovedRates={onSaveApprovedRates}
        />
      )}
    </div>
  );
};
