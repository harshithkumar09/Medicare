import { useEffect, useMemo, useState } from 'react';
import {
  Brain,
  ChevronRight,
  Clock,
  HeartHandshake,
  HeartPulse,
  Search,
  Smile,
  Sparkles,
  Stethoscope,
  X,
} from 'lucide-react';
import type { Doctor, MedicalService } from '../../types/database';

interface MedicalServicesViewProps {
  services: MedicalService[];
  doctors: Doctor[];
  doctorServices: Array<{ doctor_id: string; service_id: string }>;
  loading: boolean;
  error: string | null;
  needsConfig?: boolean;
  initialSearchQuery?: string;
  onBookService: (service: MedicalService) => void;
}

function ServiceIcon({ iconName }: { iconName: string }) {
  switch (iconName) {
    case 'smile':
    case 'tooth':
      return <Smile className="w-7 h-7" />;
    case 'heart-pulse':
      return <HeartPulse className="w-7 h-7" />;
    case 'sparkles':
      return <Sparkles className="w-7 h-7" />;
    case 'heart-handshake':
      return <HeartHandshake className="w-7 h-7" />;
    case 'brain':
      return <Brain className="w-7 h-7" />;
    case 'stethoscope':
    default:
      return <Stethoscope className="w-7 h-7" />;
  }
}

export function MedicalServicesView({
  services,
  doctors,
  doctorServices,
  loading,
  error,
  needsConfig,
  initialSearchQuery = '',
  onBookService,
}: MedicalServicesViewProps) {
  const [searchQuery, setSearchQuery] = useState(initialSearchQuery);
  const [drawerService, setDrawerService] = useState<MedicalService | null>(null);

  useEffect(() => {
    setSearchQuery(initialSearchQuery);
  }, [initialSearchQuery]);

  const filteredServices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return services;
    return services.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        (s.description ?? '').toLowerCase().includes(q) ||
        (s.speciality ?? '').toLowerCase().includes(q)
    );
  }, [services, searchQuery]);

  const doctorsForSelectedService = useMemo(() => {
    if (!drawerService) return [];
    const mappedIds = new Set(
      doctorServices
        .filter((ds) => ds.service_id === drawerService.id)
        .map((ds) => ds.doctor_id)
    );
    return doctors.filter(
      (d) =>
        mappedIds.has(d.id) ||
        (drawerService.speciality &&
          d.speciality.toLowerCase() === drawerService.speciality.toLowerCase())
    );
  }, [drawerService, doctorServices, doctors]);

  return (
    <div className="space-y-6">
      {/* Search Services Input */}
      <div className="bg-white rounded-full border border-[#E2EFE7] px-4 py-1.5 flex items-center gap-3 max-w-md shadow-xs">
        <Search className="w-4 h-4 text-slate-400 shrink-0" />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search services..."
          className="flex-1 min-w-0 h-10 text-sm text-[#0F1B3D] placeholder:text-slate-400 focus:outline-none bg-transparent"
        />
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((idx) => (
            <div
              key={idx}
              className="h-36 bg-white rounded-[20px] border border-[#E5EFE9] animate-pulse"
            />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-[20px] bg-red-50 border border-red-200 p-6 text-sm text-red-700">
          Failed to load services: {error}
        </div>
      ) : needsConfig ? (
        <div className="rounded-[20px] bg-white border border-[#E5EFE9] p-8 text-center space-y-2">
          <p className="text-base font-bold text-[#0F1B3D]">
            Supabase Services Not Connected (NEEDS CONFIG)
          </p>
          <p className="text-sm text-slate-600 max-w-lg mx-auto">
            Configure Supabase and run Migration 003 to load clinic medical services.
          </p>
        </div>
      ) : filteredServices.length === 0 ? (
        <div className="rounded-[20px] bg-white border border-[#E5EFE9] p-8 text-center space-y-2">
          <p className="text-base font-bold text-[#0F1B3D]">No medical services found</p>
          <p className="text-sm text-slate-500">Try a different search term.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {filteredServices.map((srv) => (
            <button
              key={srv.id}
              type="button"
              onClick={() => setDrawerService(srv)}
              className="text-left bg-white rounded-[20px] border border-[#E5EFE9] p-5 flex items-start gap-4 hover:border-[#B6E0C7] transition-all cursor-pointer"
              style={{ boxShadow: 'var(--shadow-card)' }}
            >
              <div className="w-14 h-14 rounded-full bg-[#E6F6EC] text-[#0B6B3A] flex items-center justify-center shrink-0">
                <ServiceIcon iconName={srv.icon_name} />
              </div>

              <div className="flex-1 min-w-0">
                <h3 className="text-base font-bold text-[#0F1B3D] truncate">
                  {srv.name}
                </h3>
                <p className="text-sm text-slate-600 mt-1 line-clamp-2 leading-snug">
                  {srv.description ?? 'Specialized clinical consultation.'}
                </p>

                <div className="mt-3 flex items-center justify-between text-xs font-medium text-slate-600 tabular-nums">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[#0F1B3D]" />
                    <span>{srv.duration_mins} mins</span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-[#0B6B3A]" />
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Service Detail Drawer */}
      {drawerService && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-[#0F1B3D]/40"
            onClick={() => setDrawerService(null)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-md bg-white h-full overflow-y-auto p-6 sm:p-8 shadow-2xl flex flex-col justify-between">
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-[#0F1B3D]">Service Details</h2>
                <button
                  type="button"
                  onClick={() => setDrawerService(null)}
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full hover:bg-slate-100 cursor-pointer"
                  aria-label="Close service details"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-full bg-[#E6F6EC] text-[#0B6B3A] flex items-center justify-center shrink-0">
                  <ServiceIcon iconName={drawerService.icon_name} />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-[#0F1B3D]">
                    {drawerService.name}
                  </h3>
                  {drawerService.speciality && (
                    <p className="text-sm font-semibold text-[#15803D]">
                      {drawerService.speciality}
                    </p>
                  )}
                </div>
              </div>

              <p className="text-sm text-slate-700 leading-relaxed">
                {drawerService.description ?? 'Comprehensive clinical consultation.'}
              </p>

              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-2xl bg-[#F6FBF8] border border-[#E5EFE9] p-3.5">
                  <p className="text-xs text-slate-500">Fee</p>
                  <p className="text-base font-bold text-[#0F1B3D] tabular-nums mt-0.5">
                    ₹{drawerService.fee}
                  </p>
                </div>
                <div className="rounded-2xl bg-[#F6FBF8] border border-[#E5EFE9] p-3.5">
                  <p className="text-xs text-slate-500">Duration</p>
                  <p className="text-base font-bold text-[#0F1B3D] tabular-nums mt-0.5">
                    {drawerService.duration_mins} mins
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Doctors Offering This Service
                </h4>
                {doctorsForSelectedService.length === 0 ? (
                  <p className="text-sm text-slate-500">
                    No active doctors mapped to this service yet.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {doctorsForSelectedService.map((d) => (
                      <li
                        key={d.id}
                        className="rounded-xl bg-[#F8FBF9] border border-[#E5EFE9] px-3.5 py-2.5 flex items-center justify-between text-sm"
                      >
                        <span className="font-semibold text-[#0F1B3D]">
                          {d.full_name}
                        </span>
                        <span className="text-xs text-[#0B6B3A] tabular-nums">
                          ₹{d.consultation_fee}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                const srv = drawerService;
                setDrawerService(null);
                onBookService(srv);
              }}
              className="mt-6 w-full min-h-[48px] rounded-full text-sm font-semibold text-white cursor-pointer"
              style={{ backgroundColor: 'var(--color-brand-primary)' }}
            >
              Book Service
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
