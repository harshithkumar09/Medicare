-- ==============================================================================
-- Migration 004: Doctor Schedules, Atomic Slot Availability & Patient Booking RPC
-- Safe & idempotent. Run manually in Supabase SQL Editor after Migration 003.
-- ==============================================================================

-- 1. Doctor Weekly Schedules (used to compute bookable time slots)
CREATE TABLE IF NOT EXISTS public.doctor_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  doctor_id UUID NOT NULL REFERENCES public.doctors(id) ON DELETE CASCADE,
  day_of_week INTEGER NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE (doctor_id, day_of_week, start_time)
);

ALTER TABLE public.doctor_schedules ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read doctor_schedules" ON public.doctor_schedules;
CREATE POLICY "Public read doctor_schedules"
  ON public.doctor_schedules FOR SELECT
  USING (is_active = TRUE OR public.is_admin_or_staff(auth.uid()));

DROP POLICY IF EXISTS "Admin write doctor_schedules" ON public.doctor_schedules;
CREATE POLICY "Admin write doctor_schedules"
  ON public.doctor_schedules FOR ALL
  USING (public.is_admin_or_staff(auth.uid()))
  WITH CHECK (public.is_admin_or_staff(auth.uid()));

-- 2. Prevent double-booking the same doctor/date/start_time for active appointments
CREATE UNIQUE INDEX IF NOT EXISTS idx_appointments_unique_active_slot
  ON public.appointments (doctor_id, appointment_date, start_time)
  WHERE status NOT IN ('cancelled', 'no_show');

-- 3. Allow authenticated patients to insert & cancel their own appointments
DROP POLICY IF EXISTS "Users insert own appointments" ON public.appointments;
CREATE POLICY "Users insert own appointments"
  ON public.appointments FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users cancel own appointments" ON public.appointments;
CREATE POLICY "Users cancel own appointments"
  ON public.appointments FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- 4. Available Slot Computation RPC (never exposes other patients' PII)
CREATE OR REPLACE FUNCTION public.get_doctor_available_slots(
  _doctor_id UUID,
  _date DATE
)
RETURNS TABLE (
  start_time TIME,
  end_time TIME,
  is_available BOOLEAN
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _slot_mins INTEGER;
  _dow INTEGER;
  _has_custom BOOLEAN;
  _win RECORD;
  _cursor TIME;
  _slot_end TIME;
BEGIN
  SELECT slot_duration_mins INTO _slot_mins
  FROM public.doctors
  WHERE id = _doctor_id AND is_active = TRUE;

  IF _slot_mins IS NULL THEN
    RETURN;
  END IF;

  _dow := EXTRACT(DOW FROM _date)::INTEGER;

  SELECT EXISTS (
    SELECT 1 FROM public.doctor_schedules
    WHERE doctor_id = _doctor_id AND day_of_week = _dow AND is_active = TRUE
  ) INTO _has_custom;

  IF _has_custom THEN
    FOR _win IN
      SELECT ds.start_time AS win_start, ds.end_time AS win_end
      FROM public.doctor_schedules ds
      WHERE ds.doctor_id = _doctor_id AND ds.day_of_week = _dow AND ds.is_active = TRUE
      ORDER BY ds.start_time
    LOOP
      _cursor := _win.win_start;
      WHILE (_cursor + make_interval(mins => _slot_mins)) <= _win.win_end LOOP
        _slot_end := _cursor + make_interval(mins => _slot_mins);
        start_time := _cursor;
        end_time := _slot_end;
        is_available := NOT EXISTS (
          SELECT 1 FROM public.appointments a
          WHERE a.doctor_id = _doctor_id
            AND a.appointment_date = _date
            AND a.start_time = _cursor
            AND a.status NOT IN ('cancelled', 'no_show')
        );
        RETURN NEXT;
        _cursor := _slot_end;
      END LOOP;
    END LOOP;
  ELSE
    -- Default clinic hours when custom schedule rows are not yet configured (Mon-Sat)
    IF _dow = 0 THEN
      RETURN;
    END IF;

    -- Morning session: 09:00 - 13:00
    _cursor := TIME '09:00:00';
    WHILE (_cursor + make_interval(mins => _slot_mins)) <= TIME '13:00:00' LOOP
      _slot_end := _cursor + make_interval(mins => _slot_mins);
      start_time := _cursor;
      end_time := _slot_end;
      is_available := NOT EXISTS (
        SELECT 1 FROM public.appointments a
        WHERE a.doctor_id = _doctor_id
          AND a.appointment_date = _date
          AND a.start_time = _cursor
          AND a.status NOT IN ('cancelled', 'no_show')
      );
      RETURN NEXT;
      _cursor := _slot_end;
    END LOOP;

    -- Afternoon session: 14:30 - 18:00
    _cursor := TIME '14:30:00';
    WHILE (_cursor + make_interval(mins => _slot_mins)) <= TIME '18:00:00' LOOP
      _slot_end := _cursor + make_interval(mins => _slot_mins);
      start_time := _cursor;
      end_time := _slot_end;
      is_available := NOT EXISTS (
        SELECT 1 FROM public.appointments a
        WHERE a.doctor_id = _doctor_id
          AND a.appointment_date = _date
          AND a.start_time = _cursor
          AND a.status NOT IN ('cancelled', 'no_show')
      );
      RETURN NEXT;
      _cursor := _slot_end;
    END LOOP;
  END IF;
END;
$$;

-- 5. Atomic Patient Appointment Creation RPC
CREATE OR REPLACE FUNCTION public.create_patient_appointment(
  _doctor_id UUID,
  _service_id UUID DEFAULT NULL,
  _appointment_date DATE DEFAULT CURRENT_DATE,
  _start_time TIME DEFAULT TIME '09:00:00',
  _booking_source TEXT DEFAULT 'manual',
  _notes TEXT DEFAULT NULL
)
RETURNS public.appointments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _uid UUID := auth.uid();
  _doc RECORD;
  _srv_fee NUMERIC(10, 2);
  _end_time TIME;
  _code TEXT;
  _inserted public.appointments;
BEGIN
  IF _uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required to book an appointment';
  END IF;

  SELECT id, full_name, consultation_fee, slot_duration_mins
  INTO _doc
  FROM public.doctors
  WHERE id = _doctor_id AND is_active = TRUE;

  IF _doc.id IS NULL THEN
    RAISE EXCEPTION 'Selected doctor is not available';
  END IF;

  IF _service_id IS NOT NULL THEN
    SELECT fee INTO _srv_fee FROM public.services WHERE id = _service_id AND is_active = TRUE;
  END IF;

  _end_time := _start_time + make_interval(mins => _doc.slot_duration_mins);
  _code := 'MC-' || UPPER(SUBSTRING(REPLACE(gen_random_uuid()::TEXT, '-', '') FROM 1 FOR 6));

  INSERT INTO public.appointments (
    booking_code,
    user_id,
    doctor_id,
    service_id,
    appointment_date,
    start_time,
    end_time,
    status,
    consultation_fee,
    booking_source,
    clinic_location,
    notes
  )
  VALUES (
    _code,
    _uid,
    _doctor_id,
    _service_id,
    _appointment_date,
    _start_time,
    _end_time,
    'confirmed',
    COALESCE(_srv_fee, _doc.consultation_fee),
    CASE WHEN _booking_source IN ('manual', 'ai_chat', 'voice', 'widget') THEN _booking_source ELSE 'manual' END,
    'Main Clinic',
    NULLIF(TRIM(_notes), '')
  )
  RETURNING * INTO _inserted;

  INSERT INTO public.notifications (user_id, title, body, type)
  VALUES (
    _uid,
    'Appointment Confirmed (' || _code || ')',
    'Booked with ' || _doc.full_name || ' on ' || TO_CHAR(_appointment_date, 'Mon DD, YYYY') || ' at ' || TO_CHAR(_start_time, 'HH12:MI AM') || '.',
    'booking_confirmed'
  );

  RETURN _inserted;
END;
$$;
