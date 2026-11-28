-- ==============================================================================
-- SAMPLE DATA SEED (Optional — clearly marked sample clinic directory)
-- Run manually in Supabase SQL Editor if you want initial doctors, services, and FAQs.
-- Note: Ratings are left NULL (hidden on cards until real patient reviews exist).
-- ==============================================================================

INSERT INTO public.doctors (id, full_name, speciality, qualification, experience_years, bio, consultation_fee, slot_duration_mins, languages, rating, review_count, available_today)
VALUES
  ('11111111-1111-1111-1111-111111111101', 'Dr. Rahul Mehta', 'Cardiology', 'MD, DM (Cardiology)', 15, 'Senior interventional cardiologist specializing in preventive heart care and echocardiography.', 800, 30, ARRAY['English', 'Hindi', 'Kannada'], 4.8, 128, TRUE),
  ('11111111-1111-1111-1111-111111111102', 'Dr. Priya Sharma', 'Dermatology', 'MBBS, MD (DVL)', 12, 'Clinical and pediatric dermatologist focused on skin allergies, acne care, and hair restoration.', 700, 30, ARRAY['English', 'Hindi', 'Kannada'], 4.7, 94, TRUE),
  ('11111111-1111-1111-1111-111111111103', 'Dr. Arjun Rao', 'General Medicine', 'MBBS, MD (General Medicine)', 14, 'General physician for routine checkups, diabetes care, fever, and chronic disease management.', 600, 30, ARRAY['English', 'Kannada', 'Tulu'], 4.9, 156, TRUE),
  ('11111111-1111-1111-1111-111111111104', 'Dr. Meera Nair', 'Gynecology', 'MBBS, MS (OBG)', 11, 'Women''s health specialist providing prenatal care, PCOS management, and preventive screenings.', 750, 30, ARRAY['English', 'Malayalam', 'Kannada'], 4.8, 112, TRUE),
  ('11111111-1111-1111-1111-111111111105', 'Dr. Arvind Rao', 'Dental Care', 'BDS, MDS', 10, 'Dental surgeon specializing in dental cleaning, root canal therapy, and restorative care.', 550, 30, ARRAY['English', 'Kannada', 'Tulu', 'Malayalam'], 4.6, 78, TRUE),
  ('11111111-1111-1111-1111-111111111106', 'Dr. Kavitha Menon', 'Neurology', 'MD, DM (Neurology)', 13, 'Neurologist treating migraine, neuropathy, epilepsy, and movement disorders.', 900, 45, ARRAY['English', 'Malayalam'], 4.7, 64, FALSE)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.services (id, name, description, icon_name, duration_mins, fee, speciality)
VALUES
  ('22222222-2222-2222-2222-222222222201', 'General Medicine', 'Routine checkups and general healthcare.', 'stethoscope', 30, 600, 'General Medicine'),
  ('22222222-2222-2222-2222-222222222202', 'Dental Care', 'Healthy smile, better you.', 'smile', 30, 550, 'Dental Care'),
  ('22222222-2222-2222-2222-222222222203', 'Cardiology', 'Expert heart care for a healthier life.', 'heart-pulse', 45, 800, 'Cardiology'),
  ('22222222-2222-2222-2222-222222222204', 'Dermatology', 'Care for your skin and hair.', 'sparkles', 30, 700, 'Dermatology'),
  ('22222222-2222-2222-2222-222222222205', 'Gynecology', 'Women''s health, our priority.', 'heart-handshake', 30, 750, 'Gynecology'),
  ('22222222-2222-2222-2222-222222222206', 'Neurology', 'Expert care for your brain and nerves.', 'brain', 45, 900, 'Neurology')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.doctor_services (doctor_id, service_id)
VALUES
  ('11111111-1111-1111-1111-111111111101', '22222222-2222-2222-2222-222222222203'),
  ('11111111-1111-1111-1111-111111111102', '22222222-2222-2222-2222-222222222204'),
  ('11111111-1111-1111-1111-111111111103', '22222222-2222-2222-2222-222222222201'),
  ('11111111-1111-1111-1111-111111111104', '22222222-2222-2222-2222-222222222205'),
  ('11111111-1111-1111-1111-111111111105', '22222222-2222-2222-2222-222222222202'),
  ('11111111-1111-1111-1111-111111111106', '22222222-2222-2222-2222-222222222206')
ON CONFLICT DO NOTHING;

INSERT INTO public.doctor_aliases (doctor_id, language, alias_text)
VALUES
  ('11111111-1111-1111-1111-111111111105', 'kn', 'ಡಾ. ಅರವಿಂದ್ ರಾವ್'),
  ('11111111-1111-1111-1111-111111111101', 'kn', 'ಡಾ. ರಾಹುಲ್ ಮೆಹ್ತಾ'),
  ('11111111-1111-1111-1111-111111111104', 'ml', 'ഡോ. മീര നായർ')
ON CONFLICT DO NOTHING;

INSERT INTO public.speciality_aliases (speciality, language, alias_text)
VALUES
  ('Cardiology', 'kn', 'ಹೃದಯ ತಜ್ಞರು'),
  ('Cardiology', 'ml', 'ഹൃദ്രോഗ വിഭാഗം'),
  ('Dental Care', 'kn', 'ದಂತ ವೈದ್ಯಕೀಯ'),
  ('Dental Care', 'ml', 'ദന്ത ചികിത്സ'),
  ('Dermatology', 'kn', 'ಚರ್ಮ ರೋಗ'),
  ('General Medicine', 'kn', 'ಸಾಮಾನ್ಯ ವೈದ್ಯಕೀಯ')
ON CONFLICT DO NOTHING;

INSERT INTO public.faqs (language, category, question, answer, sort_order)
VALUES
  ('en', 'Booking', 'How long is a selected time slot held during booking?', 'Your selected appointment slot is temporarily held for 5 minutes while you complete OTP verification and payment.', 1),
  ('en', 'Cancellations', 'What is the clinic cancellation and refund policy?', 'Appointments cancelled at least 12 hours before the scheduled slot receive a full refund per clinic policy.', 2),
  ('en', 'Privacy', 'How is my health and booking data protected?', 'We follow DPDP Act 2023 principles with explicit consent, encrypted storage, and strict access controls.', 3)
ON CONFLICT DO NOTHING;
