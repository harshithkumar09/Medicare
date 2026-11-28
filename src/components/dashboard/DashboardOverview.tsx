import { ArrowRight, Calendar, Clock, Stethoscope } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AppointmentRecord } from '../../types/database';
import type { NotificationItem, PatientRoute } from '../layout/types';

export interface UpcomingAppointmentCardData {
  id: string;
  monthLabel: string;
  dayNumber: string;
  weekdayLabel: string;
  serviceName: string;
  doctorName: string;
  timeLabel: string;
  statusLabel: string;
}

interface DashboardOverviewProps {
  upcomingAppointment: UpcomingAppointmentCardData | null;
  appointments: AppointmentRecord[];
  notifications: NotificationItem[];
  loadingData: boolean;
  onNavigate: (route: PatientRoute) => void;
  isSupabaseConfigured: boolean;
  missingVars: string[];
}

function formatMonthBucket(dateStr: string): string {
  const date = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(date.getTime())) return dateStr.slice(0, 7);
  return date.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
}

export function DashboardOverview({
  upcomingAppointment,
  appointments,
  notifications,
  loadingData,
  onNavigate,
  isSupabaseConfigured,
  missingVars,
}: DashboardOverviewProps) {
  // Build real monthly visit counts from appointments
  const monthlyMap = new Map<string, number>();
  for (const appt of appointments) {
    if (appt.status === 'cancelled') continue;
    const label = formatMonthBucket(appt.appointment_date);
    monthlyMap.set(label, (monthlyMap.get(label) ?? 0) + 1);
  }
  const visitSeries = Array.from(monthlyMap.entries()).map(([month, visits]) => ({
    month,
    visits,
  }));

  const recentItems = [
    ...appointments.slice(0, 3).map((a) => ({
      id: `appt-${a.id}`,
      title: a.doctor?.full_name
        ? `${a.service?.name ?? 'Consultation'} · ${a.doctor.full_name}`
        : a.service?.name ?? 'Appointment',
      subtitle: `${a.appointment_date} at ${a.start_time.slice(0, 5)} · ${a.status.replace('_', ' ')}`,
    })),
    ...notifications.slice(0, 3).map((n) => ({
      id: `notif-${n.id}`,
      title: n.title,
      subtitle: n.body,
    })),
  ].slice(0, 4);

  return (
    <div className="space-y-6">
      {/* Top 2-Card Row matching Medicare_AI_Appointment_Dashboard_91eac848.png */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left Card: Upcoming Appointment */}
        <section
          className="lg:col-span-7 bg-white rounded-[20px] border border-[#E5EFE9] p-6 flex flex-col justify-between"
          style={{ boxShadow: 'var(--shadow-card)' }}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#E6F6EC] text-[#0B6B3A] flex items-center justify-center shrink-0">
                <Calendar className="w-5 h-5" />
              </div>
              <h2 className="text-lg font-bold text-[#0F1B3D]">
                Upcoming Appointment
              </h2>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('appointments')}
              className="text-sm font-semibold text-[#0B6B3A] hover:text-[#085C33] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <span>View All</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {loadingData ? (
            <div className="mt-5 h-24 rounded-2xl bg-[#F4FAF6] animate-pulse" />
          ) : upcomingAppointment ? (
            <div className="mt-5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-4">
              <div className="flex items-center gap-4 min-w-0">
                <div className="w-20 h-22 rounded-2xl bg-[#E6F6EC] text-center flex flex-col items-center justify-center shrink-0 px-2">
                  <span className="text-xs font-semibold text-[#0B6B3A]">
                    {upcomingAppointment.monthLabel}
                  </span>
                  <span className="text-2xl font-bold text-[#0F1B3D] leading-tight tabular-nums">
                    {upcomingAppointment.dayNumber}
                  </span>
                  <span className="text-xs font-medium text-[#0B6B3A]">
                    {upcomingAppointment.weekdayLabel}
                  </span>
                </div>

                <div className="min-w-0 space-y-1">
                  <p className="text-base font-bold text-[#0F1B3D] truncate">
                    {upcomingAppointment.serviceName}
                  </p>
                  <p className="text-sm text-slate-600 truncate">
                    {upcomingAppointment.doctorName}
                  </p>
                  <p className="text-sm text-[#0F1B3D] font-medium inline-flex items-center gap-1.5 tabular-nums">
                    <Clock className="w-4 h-4 text-[#0B6B3A]" />
                    <span>{upcomingAppointment.timeLabel}</span>
                  </p>
                </div>
              </div>

              <div className="sm:border-l sm:border-[#EDF3EF] sm:pl-5 flex items-center">
                <span className="inline-flex items-center px-3 py-1.5 rounded-full bg-[#E6F6EC] text-[#0B6B3A] text-xs font-semibold whitespace-nowrap">
                  {upcomingAppointment.statusLabel}
                </span>
              </div>
            </div>
          ) : (
            <div className="mt-5 rounded-2xl bg-[#F8FBF9] border border-[#E7EFEA] px-5 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-[#0F1B3D]">
                  No upcoming appointments
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Book a consultation with an available doctor or use the AI Assistant.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('book')}
                className="min-h-[44px] px-5 py-2.5 rounded-full text-sm font-semibold text-white cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                style={{ backgroundColor: 'var(--color-brand-primary)' }}
              >
                Book Now
              </button>
            </div>
          )}
        </section>

        {/* Right Card: Find Doctors */}
        <section
          className="lg:col-span-5 relative overflow-hidden rounded-[20px] border border-[#D4EEDF] p-6 flex flex-col justify-between"
          style={{
            background:
              'linear-gradient(135deg, #F3FBF6 0%, #E1F5E9 100%)',
            boxShadow: 'var(--shadow-card)',
          }}
        >
          <svg
            viewBox="0 0 120 120"
            className="pointer-events-none absolute right-4 bottom-2 w-28 h-28 text-[#0B6B3A]/12"
            fill="none"
            aria-hidden="true"
          >
            <circle cx="56" cy="38" r="18" stroke="currentColor" strokeWidth="4" />
            <path
              d="M22 104C22 82 37 68 56 68C75 68 90 82 90 104"
              stroke="currentColor"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <path
              d="M98 20V40M88 30H108"
              stroke="#16964B"
              strokeOpacity="0.4"
              strokeWidth="5"
              strokeLinecap="round"
            />
          </svg>

          <div className="relative z-10 flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/85 text-[#0B6B3A] flex items-center justify-center shrink-0">
              <Stethoscope className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#0F1B3D]">Find Doctors</h2>
              <p className="text-sm text-slate-600 mt-0.5">
                Search for the best doctors
              </p>
            </div>
          </div>

          <div className="relative z-10 mt-6">
            <button
              type="button"
              onClick={() => onNavigate('doctors')}
              className="min-h-[44px] px-6 py-2.5 rounded-full text-sm font-semibold text-white inline-flex items-center gap-2 cursor-pointer transition-colors"
              style={{ backgroundColor: 'var(--color-brand-primary)' }}
            >
              <span>Search</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>
      </div>

      {/* Secondary Row: Recent Activity + My Visits Over Time */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section
          className="lg:col-span-5 bg-white rounded-[20px] border border-[#E5EFE9] p-6"
          style={{ boxShadow: 'var(--shadow-card)' }}
        >
          <h2 className="text-base font-bold text-[#0F1B3D]">Recent Activity</h2>
          {recentItems.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">
              No recent activity yet. Your bookings and clinic updates will appear here.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-[#F0F6F2]">
              {recentItems.map((item) => (
                <li key={item.id} className="py-3 first:pt-0 last:pb-0">
                  <p className="text-sm font-semibold text-[#0F1B3D] truncate">
                    {item.title}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5 truncate">
                    {item.subtitle}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section
          className="lg:col-span-7 bg-white rounded-[20px] border border-[#E5EFE9] p-6"
          style={{ boxShadow: 'var(--shadow-card)' }}
        >
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="text-base font-bold text-[#0F1B3D]">
              My Visits Over Time
            </h2>
            <span className="text-xs text-slate-500 tabular-nums">
              {appointments.length} total
            </span>
          </div>

          {visitSeries.length === 0 ? (
            <div className="h-44 rounded-2xl bg-[#F8FBF9] border border-[#EDF4F0] flex items-center justify-center px-4 text-center">
              <p className="text-sm text-slate-500">
                No completed or scheduled visits recorded yet.
              </p>
            </div>
          ) : (
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={visitSeries} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ECF3EE" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #DCEEE3',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="visits" fill="#0B6B3A" radius={[8, 8, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>

      {!isSupabaseConfigured && (
        <div className="rounded-[20px] bg-white border border-[#E5EFE9] px-6 py-4 text-sm text-slate-600">
          <span className="font-semibold text-amber-700">NEEDS CONFIG:</span>{' '}
          Set <span className="font-mono text-xs">{missingVars.join(', ')}</span> to load live appointments, doctors, services, and notifications from Supabase.
        </div>
      )}
    </div>
  );
}
