import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  CalendarCheck2,
  CalendarPlus,
  Clock,
  Languages,
  Search,
  Star,
  X,
} from 'lucide-react';
import type { Doctor, DoctorAlias, SpecialityAlias } from '../../types/database';
import { DoctorAvatar } from './DoctorAvatar';

interface FindDoctorsViewProps {
  doctors: Doctor[];
  doctorAliases: DoctorAlias[];
  specialityAliases: SpecialityAlias[];
  loading: boolean;
  error: string | null;
  needsConfig?: boolean;
  initialSearchQuery?: string;
  onBookDoctor: (doctor: Doctor) => void;
}

const PREFERRED_SPECIALITY_ORDER = [
  'Cardiology',
  'Dermatology',
  'General Medicine',
  'Gynecology',
  'Neurology',
  'Dental Care',
];

const SPECIALITY_TO_ROLE_TITLE: Record<string, string> = {
  Cardiology: 'Cardiologist',
  Dermatology: 'Dermatologist',
  'General Medicine': 'General Physician',
  Gynecology: 'Gynecologist',
  Neurology: 'Neurologist',
  'Dental Care': 'Dental Surgeon',
};

function getClinicianRoleTitle(speciality: string): string {
  return SPECIALITY_TO_ROLE_TITLE[speciality] ?? speciality;
}

export function FindDoctorsView({
  doctors,
  doctorAliases,
  specialityAliases,
  loading,
  error,
  needsConfig,
  initialSearchQuery = '',
  onBookDoctor,
}: FindDoctorsViewProps) {
  const [searchInput, setSearchInput] = useState(initialSearchQuery);
  const [appliedQuery, setAppliedQuery] = useState(initialSearchQuery);
  const [selectedSpeciality, setSelectedSpeciality] = useState<string>('All');
  const [drawerDoctor, setDrawerDoctor] = useState<Doctor | null>(null);

  useEffect(() => {
    setSearchInput(initialSearchQuery);
    setAppliedQuery(initialSearchQuery);
  }, [initialSearchQuery]);

  const specialities = useMemo(() => {
    const distinct = Array.from(
      new Set(doctors.map((d) => d.speciality).filter(Boolean))
    );
    distinct.sort((a, b) => {
      const idxA = PREFERRED_SPECIALITY_ORDER.indexOf(a);
      const idxB = PREFERRED_SPECIALITY_ORDER.indexOf(b);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return a.localeCompare(b);
    });
    return ['All', ...distinct];
  }, [doctors]);

  const filteredDoctors = useMemo(() => {
    const q = appliedQuery.trim().toLowerCase();

    const matched = doctors.filter((doc) => {
      if (selectedSpeciality !== 'All' && doc.speciality !== selectedSpeciality) {
        return false;
      }
      if (!q) return true;

      const roleTitle = getClinicianRoleTitle(doc.speciality).toLowerCase();
      const matchesPrimary =
        doc.full_name.toLowerCase().includes(q) ||
        doc.speciality.toLowerCase().includes(q) ||
        roleTitle.includes(q) ||
        (doc.qualification ?? '').toLowerCase().includes(q);

      if (matchesPrimary) return true;

      const matchesDocAlias = doctorAliases.some(
        (a) => a.doctor_id === doc.id && a.alias_text.toLowerCase().includes(q)
      );
      if (matchesDocAlias) return true;

      const matchesSpecAlias = specialityAliases.some(
        (a) =>
          a.speciality.toLowerCase() === doc.speciality.toLowerCase() &&
          a.alias_text.toLowerCase().includes(q)
      );
      return matchesSpecAlias;
    });

    // Keep ordering consistent with specialty tabs so top row showcases Cardiology, Dermatology, General Medicine
    return [...matched].sort((a, b) => {
      const idxA = PREFERRED_SPECIALITY_ORDER.indexOf(a.speciality);
      const idxB = PREFERRED_SPECIALITY_ORDER.indexOf(b.speciality);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return a.full_name.localeCompare(b.full_name);
    });
  }, [doctors, doctorAliases, specialityAliases, appliedQuery, selectedSpeciality]);

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    setAppliedQuery(searchInput);
  };

  return (
    <div className="space-y-5">
      {/* Top Search Bar matching Modern_Medicare_Find_Doctors_Dashboard_baae6596.png */}
      <form
        onSubmit={handleSearchSubmit}
        className="bg-white rounded-full border border-[#E2EFE7] p-1.5 pl-4 flex items-center gap-2 shadow-xs"
      >
        <Search className="w-5 h-5 text-slate-400 shrink-0" />
        <input
          type="search"
          value={searchInput}
          onChange={(e) => {
            setSearchInput(e.target.value);
            setAppliedQuery(e.target.value);
          }}
          placeholder="Search by doctor name or speciality..."
          className="flex-1 min-w-0 h-10 text-sm text-[#0F1B3D] placeholder:text-slate-400 focus:outline-none bg-transparent"
        />
        <button
          type="submit"
          className="min-h-[42px] px-8 rounded-full text-sm font-semibold text-white cursor-pointer shrink-0 transition-colors hover:opacity-95"
          style={{ backgroundColor: 'var(--color-brand-primary)' }}
        >
          Search
        </button>
      </form>

      {/* Horizontal Filter Pills for Medical Specialties */}
      <div
        className="flex items-center gap-2.5 overflow-x-auto pb-1"
        role="tablist"
        aria-label="Filter doctors by medical specialty"
      >
        {specialities.map((spec) => {
          const active = selectedSpeciality === spec;
          return (
            <button
              key={spec}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSelectedSpeciality(spec)}
              className={`shrink-0 whitespace-nowrap min-h-[40px] px-5 py-2 rounded-full text-sm font-medium border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#0B6B3A] text-white border-[#0B6B3A] shadow-xs'
                  : 'bg-white text-[#0F1B3D] border-[#DCE8E1] hover:border-[#0B6B3A]/40'
              }`}
            >
              {spec}
            </button>
          );
        })}
      </div>

      {/* Loading / Error / Empty / Responsive Cards Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="h-64 bg-white rounded-[20px] border border-[#E5EFE9] animate-pulse p-5"
            />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-[20px] bg-red-50 border border-red-200 p-6 text-sm text-red-700">
          Failed to load doctors: {error}
        </div>
      ) : needsConfig && doctors.length === 0 ? (
        <div className="rounded-[20px] bg-white border border-[#E5EFE9] p-8 text-center space-y-2">
          <p className="text-base font-bold text-[#0F1B3D]">
            Supabase Directory Not Connected
          </p>
          <p className="text-sm text-slate-600 max-w-lg mx-auto">
            Configure your Supabase project and run Migrations 003 &amp; 004 to manage clinic doctors.
          </p>
        </div>
      ) : filteredDoctors.length === 0 ? (
        <div className="rounded-[20px] bg-white border border-[#E5EFE9] p-8 text-center space-y-2">
          <p className="text-base font-bold text-[#0F1B3D]">
            {doctors.length === 0
              ? 'No doctors published in directory yet'
              : 'No matching doctors found'}
          </p>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            {doctors.length === 0
              ? 'Add active doctors in the Admin panel to populate the directory.'
              : 'Try clearing your search or selecting a different specialty filter.'}
          </p>
          {(appliedQuery || selectedSpeciality !== 'All') && (
            <button
              type="button"
              onClick={() => {
                setSearchInput('');
                setAppliedQuery('');
                setSelectedSpeciality('All');
              }}
              className="mt-2 min-h-[40px] px-5 rounded-full bg-[#E6F6EC] text-[#0B6B3A] text-xs font-semibold cursor-pointer"
            >
              Reset Filters
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {filteredDoctors.map((doc) => {
            const hasRating = doc.rating !== null && doc.rating > 0;
            const ratingDisplay = hasRating ? doc.rating!.toFixed(1) : 'New';
            const roleTitle = getClinicianRoleTitle(doc.speciality);

            return (
              <article
                key={doc.id}
                onClick={() => setDrawerDoctor(doc)}
                className="bg-white rounded-[20px] border border-[#E5EFE9] p-5 flex flex-col justify-between hover:border-[#B6E0C7] transition-all cursor-pointer"
                style={{ boxShadow: 'var(--shadow-card)' }}
              >
                <div className="flex items-start gap-4">
                  {doc.photo_url ? (
                    <img
                      src={doc.photo_url}
                      alt={doc.full_name}
                      referrerPolicy="no-referrer"
                      className="w-24 h-28 rounded-2xl object-cover bg-[#EEF7F1] shrink-0"
                    />
                  ) : (
                    <DoctorAvatar name={doc.full_name} className="w-24 h-28" />
                  )}

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex justify-end">
                      <span
                        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#E6F6EC] text-[#0B6B3A] text-xs font-bold tabular-nums"
                        title={
                          hasRating
                            ? `${doc.rating?.toFixed(1)} (${doc.review_count} reviews)`
                            : 'Newly listed specialist'
                        }
                      >
                        <Star className="w-3.5 h-3.5 fill-[#16964B] text-[#16964B]" />
                        <span>{ratingDisplay}</span>
                      </span>
                    </div>

                    <h3 className="text-[17px] font-bold text-[#0F1B3D] truncate">
                      {doc.full_name}
                    </h3>
                    <p className="text-sm font-semibold text-[#15803D] truncate">
                      {roleTitle}
                    </p>
                    <p className="text-xs text-slate-600 inline-flex items-center gap-1.5 tabular-nums">
                      <Clock className="w-3.5 h-3.5 text-[#0F1B3D] shrink-0" />
                      <span>{doc.experience_years} Years Experience</span>
                    </p>
                  </div>
                </div>

                <div className="mt-4 pt-3.5 border-t border-[#F0F6F2] space-y-3">
                  <div className="flex items-center justify-center gap-2 text-sm font-semibold text-[#0F1B3D] tabular-nums">
                    <CalendarCheck2 className="w-4 h-4 text-[#0B6B3A]" />
                    <span>₹{doc.consultation_fee}</span>
                    <span className="text-slate-300">|</span>
                    <span className="font-normal text-slate-600">
                      {doc.slot_duration_mins} mins
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onBookDoctor(doc);
                    }}
                    className="w-full min-h-[44px] rounded-full text-sm font-semibold text-white flex items-center justify-center gap-2 cursor-pointer transition-opacity hover:opacity-95"
                    style={{ backgroundColor: 'var(--color-brand-primary)' }}
                  >
                    <CalendarPlus className="w-4 h-4" />
                    <span>Book Appointment</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Doctor Profile Drawer */}
      {drawerDoctor && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-[#0F1B3D]/40"
            onClick={() => setDrawerDoctor(null)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-md bg-white h-full overflow-y-auto p-6 sm:p-8 shadow-2xl flex flex-col justify-between">
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-[#0F1B3D]">Doctor Profile</h2>
                <button
                  type="button"
                  onClick={() => setDrawerDoctor(null)}
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full hover:bg-slate-100 cursor-pointer"
                  aria-label="Close doctor profile"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex items-center gap-4">
                {drawerDoctor.photo_url ? (
                  <img
                    src={drawerDoctor.photo_url}
                    alt={drawerDoctor.full_name}
                    referrerPolicy="no-referrer"
                    className="w-20 h-20 rounded-2xl object-cover bg-[#E6F6EC]"
                  />
                ) : (
                  <DoctorAvatar name={drawerDoctor.full_name} className="w-20 h-24" />
                )}
                <div className="min-w-0">
                  <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#E6F6EC] text-[#0B6B3A] text-xs font-bold mb-1">
                    <Star className="w-3 h-3 fill-[#16964B] text-[#16964B]" />
                    <span>
                      {drawerDoctor.rating && drawerDoctor.rating > 0
                        ? drawerDoctor.rating.toFixed(1)
                        : 'New'}
                    </span>
                  </div>
                  <h3 className="text-xl font-bold text-[#0F1B3D]">
                    {drawerDoctor.full_name}
                  </h3>
                  <p className="text-sm font-semibold text-[#15803D]">
                    {getClinicianRoleTitle(drawerDoctor.speciality)}
                  </p>
                  {drawerDoctor.qualification && (
                    <p className="text-xs text-slate-600 mt-0.5">
                      {drawerDoctor.qualification}
                    </p>
                  )}
                </div>
              </div>

              {drawerDoctor.bio && (
                <div className="space-y-1.5">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    About
                  </h4>
                  <p className="text-sm text-slate-700 leading-relaxed">
                    {drawerDoctor.bio}
                  </p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-2xl bg-[#F6FBF8] border border-[#E5EFE9] p-3.5">
                  <p className="text-xs text-slate-500">Consultation Fee</p>
                  <p className="text-base font-bold text-[#0F1B3D] tabular-nums mt-0.5">
                    ₹{drawerDoctor.consultation_fee}
                  </p>
                </div>
                <div className="rounded-2xl bg-[#F6FBF8] border border-[#E5EFE9] p-3.5">
                  <p className="text-xs text-slate-500">Slot Duration</p>
                  <p className="text-base font-bold text-[#0F1B3D] tabular-nums mt-0.5">
                    {drawerDoctor.slot_duration_mins} mins
                  </p>
                </div>
              </div>

              {drawerDoctor.languages.length > 0 && (
                <div className="space-y-1.5">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                    <Languages className="w-3.5 h-3.5 text-[#0B6B3A]" />
                    <span>Languages Spoken</span>
                  </h4>
                  <p className="text-sm text-[#0F1B3D]">
                    {drawerDoctor.languages.join(' · ')}
                  </p>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                const doc = drawerDoctor;
                setDrawerDoctor(null);
                onBookDoctor(doc);
              }}
              className="mt-6 w-full min-h-[48px] rounded-full text-sm font-semibold text-white cursor-pointer"
              style={{ backgroundColor: 'var(--color-brand-primary)' }}
            >
              Book Appointment with {drawerDoctor.full_name}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
