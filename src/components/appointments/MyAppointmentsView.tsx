import { useMemo, useState } from 'react';
import {
  Calendar,
  Clock,
  MapPin,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { cancelPatientAppointment } from '../../lib/clinicData';
import type { AppointmentRecord } from '../../types/database';
import { DoctorAvatar } from '../doctors/DoctorAvatar';
import type { PatientRoute } from '../layout/types';

interface MyAppointmentsViewProps {
  userId: string | null;
  appointments: AppointmentRecord[];
  loading: boolean;
  error: string | null;
  needsConfig?: boolean;
  onNavigate: (route: PatientRoute) => void;
  onAppointmentsUpdated?: () => Promise<void>;
  onRescheduleAppointment?: (appt: AppointmentRecord) => void;
}

export function MyAppointmentsView({
  userId,
  appointments,
  loading,
  error,
  needsConfig,
  onNavigate,
  onAppointmentsUpdated,
  onRescheduleAppointment,
}: MyAppointmentsViewProps) {
  const [activeTab, setActiveTab] = useState<'upcoming' | 'past'>('upcoming');
  const [pastFilter, setPastFilter] = useState<'all' | 'completed' | 'cancelled'>('all');
  const [selectedAppt, setSelectedAppt] = useState<AppointmentRecord | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const handleCancelAppointment = async (appt: AppointmentRecord) => {
    if (!userId) return;
    setActionMessage(null);
    setCancellingId(appt.id);
    const res = await cancelPatientAppointment(appt.id, userId);
    setCancellingId(null);
    if (!res.ok) {
      setActionMessage(res.error ?? 'Could not cancel appointment.');
      return;
    }
    setActionMessage(
      `Appointment ${appt.booking_code ?? ''} with ${appt.doctor?.full_name ?? 'doctor'} has been cancelled.`
    );
    if (selectedAppt?.id === appt.id) {
      setSelectedAppt(null);
    }
    if (onAppointmentsUpdated) {
      await onAppointmentsUpdated();
    }
  };

  const todayStr = new Date().toISOString().split('T')[0];

  const visibleAppointments = useMemo(() => {
    if (activeTab === 'upcoming') {
      return appointments.filter(
        (a) =>
          (a.status === 'confirmed' ||
            a.status === 'pending_payment' ||
            a.status === 'pending_otp') &&
          a.appointment_date >= todayStr
      );
    }
    return appointments.filter((a) => {
      const isPast =
        a.status === 'completed' ||
        a.status === 'cancelled' ||
        a.status === 'no_show' ||
        a.appointment_date < todayStr;
      if (!isPast) return false;
      if (pastFilter === 'completed') return a.status === 'completed';
      if (pastFilter === 'cancelled') return a.status === 'cancelled';
      return true;
    });
  }, [appointments, activeTab, pastFilter, todayStr]);

  return (
    <div className="space-y-6">
      {/* Upcoming / Past Pill Tabs matching Modern_My_Appointments_Dashboard_c467f254.png */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setActiveTab('upcoming')}
            className={`min-h-[44px] px-6 py-2 rounded-full text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer ${
              activeTab === 'upcoming'
                ? 'bg-[#0B6B3A] text-white shadow-xs'
                : 'bg-white text-[#0F1B3D] border border-[#E2EFE7]'
            }`}
          >
            <Calendar className="w-4 h-4" />
            <span>Upcoming</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('past')}
            className={`min-h-[44px] px-6 py-2 rounded-full text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer ${
              activeTab === 'past'
                ? 'bg-[#0B6B3A] text-white shadow-xs'
                : 'bg-white text-[#0F1B3D] border border-[#E2EFE7]'
            }`}
          >
            <Clock className="w-4 h-4" />
            <span>Past</span>
          </button>
        </div>

        {activeTab === 'past' && (
          <div className="flex items-center gap-2">
            {(['all', 'completed', 'cancelled'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setPastFilter(status)}
                className={`min-h-[36px] px-3.5 rounded-full text-xs font-semibold capitalize border cursor-pointer ${
                  pastFilter === status
                    ? 'bg-[#E6F6EC] text-[#0B6B3A] border-[#0B6B3A]'
                    : 'bg-white text-slate-600 border-[#DCE8E1]'
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        )}
      </div>

      {actionMessage && (
        <div className="rounded-2xl bg-[#ECF8F1] border border-[#CBEAD7] px-5 py-3 text-sm text-[#085C33] flex items-center justify-between gap-3">
          <span>{actionMessage}</span>
          <button
            type="button"
            onClick={() => setActionMessage(null)}
            className="text-xs font-semibold underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {loading ? (
        <div className="h-36 bg-white rounded-[20px] border border-[#E5EFE9] animate-pulse" />
      ) : error ? (
        <div className="rounded-[20px] bg-red-50 border border-red-200 p-6 text-sm text-red-700">
          Failed to load appointments: {error}
        </div>
      ) : needsConfig ? (
        <div className="rounded-[20px] bg-white border border-[#E5EFE9] p-8 text-center space-y-2">
          <p className="text-base font-bold text-[#0F1B3D]">
            Supabase Not Connected (NEEDS CONFIG)
          </p>
          <p className="text-sm text-slate-600">
            Configure Supabase and run Migration 003 to manage your real appointments.
          </p>
        </div>
      ) : visibleAppointments.length === 0 ? (
        <div className="rounded-[20px] bg-white border border-[#E5EFE9] p-8 text-center space-y-3">
          <p className="text-base font-bold text-[#0F1B3D]">
            No {activeTab} appointments
          </p>
          <p className="text-sm text-slate-500">
            {activeTab === 'upcoming'
              ? 'Schedule your next consultation with a doctor or our AI Assistant.'
              : 'Past completed and cancelled visits will appear here.'}
          </p>
          {activeTab === 'upcoming' && (
            <button
              type="button"
              onClick={() => onNavigate('book')}
              className="min-h-[44px] px-6 py-2.5 rounded-full text-sm font-semibold text-white cursor-pointer"
              style={{ backgroundColor: 'var(--color-brand-primary)' }}
            >
              Book Appointment
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {visibleAppointments.map((appt) => (
            <article
              key={appt.id}
              onClick={() => setSelectedAppt(appt)}
              className="bg-white rounded-[20px] border border-[#E5EFE9] p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5 cursor-pointer hover:border-[#B6E0C7] transition-all"
              style={{ boxShadow: 'var(--shadow-card)' }}
            >
              <div className="flex items-center gap-4 min-w-0">
                {appt.doctor?.photo_url ? (
                  <img
                    src={appt.doctor.photo_url}
                    alt={appt.doctor.full_name}
                    referrerPolicy="no-referrer"
                    className="w-20 h-24 rounded-2xl object-cover bg-[#E6F6EC] shrink-0"
                  />
                ) : (
                  <DoctorAvatar
                    name={appt.doctor?.full_name ?? 'Clinic Doctor'}
                    className="w-20 h-24"
                  />
                )}

                <div className="min-w-0 space-y-1">
                  <h3 className="text-lg font-bold text-[#0F1B3D] truncate">
                    {appt.doctor?.full_name ?? 'Clinic Doctor'}
                  </h3>
                  <p className="text-sm font-semibold text-[#15803D] truncate">
                    {appt.doctor?.speciality ?? appt.service?.name ?? 'Consultation'}
                  </p>
                  <p className="text-xs sm:text-sm text-[#0F1B3D] flex items-center gap-2 tabular-nums">
                    <Calendar className="w-4 h-4 text-[#0B6B3A] shrink-0" />
                    <span>
                      {appt.appointment_date} | {appt.start_time.slice(0, 5)}
                    </span>
                  </p>
                  {appt.clinic_location && (
                    <p className="text-xs sm:text-sm text-slate-600 flex items-center gap-2 truncate">
                      <MapPin className="w-4 h-4 text-[#0B6B3A] shrink-0" />
                      <span>{appt.clinic_location}</span>
                    </p>
                  )}
                </div>
              </div>

              <div className="lg:border-l lg:border-[#EDF3EF] lg:pl-6 flex flex-col sm:flex-row lg:items-center justify-between gap-4">
                <div>
                  <p className="text-xs text-slate-500">Consultation Fee</p>
                  <p className="text-2xl font-bold text-[#0B6B3A] tabular-nums">
                    ₹{appt.consultation_fee}
                  </p>
                </div>

                <div className="flex flex-col items-start sm:items-end gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-3 py-1 rounded-full bg-[#E6F6EC] text-[#0B6B3A] text-xs font-semibold capitalize">
                      {appt.status.replace('_', ' ')}
                    </span>
                    {(appt.payment_status === 'paid' ||
                      appt.notes?.includes('Payment Paid')) && (
                      <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-semibold">
                        Payment Paid
                      </span>
                    )}
                  </div>

                  {activeTab === 'upcoming' && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (onRescheduleAppointment) {
                            onRescheduleAppointment(appt);
                          } else {
                            onNavigate('book');
                          }
                        }}
                        className="min-h-[40px] px-4 rounded-full border border-[#0B6B3A] text-xs font-semibold text-[#0B6B3A] hover:bg-[#ECF8F1] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Reschedule</span>
                      </button>

                      <button
                        type="button"
                        disabled={cancellingId === appt.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleCancelAppointment(appt);
                        }}
                        className="min-h-[40px] px-4 rounded-full border border-red-400 text-xs font-semibold text-red-600 hover:bg-red-50 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>
                          {cancellingId === appt.id ? 'Cancelling...' : 'Cancel'}
                        </span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Details Drawer */}
      {selectedAppt && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-[#0F1B3D]/40"
            onClick={() => setSelectedAppt(null)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-md bg-white h-full overflow-y-auto p-6 sm:p-8 shadow-2xl space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#0F1B3D]">
                Appointment Details
              </h2>
              <button
                type="button"
                onClick={() => setSelectedAppt(null)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full hover:bg-slate-100 cursor-pointer"
                aria-label="Close appointment details"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="rounded-2xl bg-[#F6FBF8] border border-[#E5EFE9] p-4 space-y-2 text-sm">
              <p className="font-bold text-[#0F1B3D]">
                {selectedAppt.doctor?.full_name ?? 'Doctor'}
              </p>
              <p className="text-[#15803D] font-medium">
                {selectedAppt.doctor?.speciality ?? 'Consultation'}
              </p>
              <p className="tabular-nums text-slate-700">
                {selectedAppt.appointment_date} · {selectedAppt.start_time.slice(0, 5)}
              </p>
              <p className="text-xs text-slate-500 font-mono">
                Booking ID: {selectedAppt.booking_code ?? selectedAppt.id.slice(0, 8)}
              </p>
              <p className="text-xs text-slate-600">
                Status: {selectedAppt.status.replace('_', ' ')} · Fee: ₹{selectedAppt.consultation_fee}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
