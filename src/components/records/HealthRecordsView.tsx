import { useMemo, useState } from 'react';
import { FileText, X } from 'lucide-react';
import type { HealthRecord } from '../../types/database';

interface HealthRecordsViewProps {
  records: HealthRecord[];
  loading: boolean;
  error: string | null;
  needsConfig?: boolean;
}

export function HealthRecordsView({
  records,
  loading,
  error,
  needsConfig,
}: HealthRecordsViewProps) {
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [selectedRecord, setSelectedRecord] = useState<HealthRecord | null>(null);

  const filtered = useMemo(() => {
    if (typeFilter === 'all') return records;
    return records.filter((r) => r.record_type === typeFilter);
  }, [records, typeFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'all', label: 'All Records' },
          { id: 'visit_summary', label: 'Visit Summaries' },
          { id: 'prescription', label: 'Prescriptions' },
          { id: 'lab_report', label: 'Lab Reports' },
          { id: 'imaging', label: 'Imaging' },
        ].map((chip) => (
          <button
            key={chip.id}
            type="button"
            onClick={() => setTypeFilter(chip.id)}
            className={`min-h-[40px] px-4 py-2 rounded-full text-sm font-medium border cursor-pointer ${
              typeFilter === chip.id
                ? 'bg-[#0B6B3A] text-white border-[#0B6B3A]'
                : 'bg-white text-[#0F1B3D] border-[#DCE8E1]'
            }`}
          >
            {chip.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="h-40 bg-white rounded-[20px] border border-[#E5EFE9] animate-pulse" />
      ) : error ? (
        <div className="rounded-[20px] bg-red-50 border border-red-200 p-6 text-sm text-red-700">
          Failed to load health records: {error}
        </div>
      ) : needsConfig ? (
        <div className="rounded-[20px] bg-white border border-[#E5EFE9] p-8 text-center space-y-2">
          <p className="text-base font-bold text-[#0F1B3D]">
            Supabase Not Connected (NEEDS CONFIG)
          </p>
          <p className="text-sm text-slate-600">
            Configure Supabase and run Migration 003 to view your clinical documents.
          </p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-[20px] bg-white border border-[#E5EFE9] p-8 text-center space-y-2">
          <p className="text-base font-bold text-[#0F1B3D]">
            No health records available
          </p>
          <p className="text-sm text-slate-500">
            Visit summaries, prescriptions, and lab reports shared by your clinic will appear here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filtered.map((rec) => (
            <button
              key={rec.id}
              type="button"
              onClick={() => setSelectedRecord(rec)}
              className="text-left bg-white rounded-[20px] border border-[#E5EFE9] p-5 flex items-start gap-4 hover:border-[#B6E0C7] cursor-pointer"
              style={{ boxShadow: 'var(--shadow-card)' }}
            >
              <div className="w-12 h-12 rounded-2xl bg-[#E6F6EC] text-[#0B6B3A] flex items-center justify-center shrink-0">
                <FileText className="w-6 h-6" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-base font-bold text-[#0F1B3D] truncate">
                  {rec.title}
                </h3>
                <p className="text-xs text-[#15803D] font-medium mt-0.5">
                  {rec.record_type.replace('_', ' ')} · {rec.recorded_at}
                </p>
                {rec.doctor_name && (
                  <p className="text-xs text-slate-600 mt-1">{rec.doctor_name}</p>
                )}
              </div>
            </button>
          ))}
        </div>
      )}

      {selectedRecord && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-[#0F1B3D]/40"
            onClick={() => setSelectedRecord(null)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-md bg-white h-full overflow-y-auto p-6 sm:p-8 shadow-2xl space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#0F1B3D]">Record Summary</h2>
              <button
                type="button"
                onClick={() => setSelectedRecord(null)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full hover:bg-slate-100 cursor-pointer"
                aria-label="Close health record"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3 text-sm text-slate-700">
              <h3 className="text-xl font-bold text-[#0F1B3D]">{selectedRecord.title}</h3>
              <p className="text-xs text-[#0B6B3A] font-semibold">
                {selectedRecord.record_type.replace('_', ' ')} · {selectedRecord.recorded_at}
              </p>
              {selectedRecord.doctor_name && (
                <p className="text-sm font-medium text-[#0F1B3D]">
                  Clinician: {selectedRecord.doctor_name}
                </p>
              )}
              <p className="leading-relaxed">
                {selectedRecord.summary ?? 'No clinical summary notes attached.'}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
