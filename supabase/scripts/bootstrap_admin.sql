-- ==============================================================================
-- Bootstrap First Clinic Admin (Run manually in Supabase SQL Editor)
-- Prerequisite: The target user must already exist in auth.users (sign up once
-- or create the user in Supabase Dashboard > Authentication > Users).
-- Replace the email address below before executing.
-- ==============================================================================

DO $$
DECLARE
  _admin_email TEXT := 'harshitworkspace09@gmail.com';
  _target_uid UUID;
BEGIN
  SELECT id INTO _target_uid
  FROM auth.users
  WHERE LOWER(email) = LOWER(_admin_email)
  LIMIT 1;

  IF _target_uid IS NULL THEN
    RAISE EXCEPTION 'No auth.users account found for email: %. Create the user in Supabase Auth first.', _admin_email;
  END IF;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (_target_uid, 'admin')
  ON CONFLICT (user_id, role) DO NOTHING;

  INSERT INTO public.audit_logs (actor_id, actor_role, action, target_type, target_id, outcome, metadata)
  VALUES (
    _target_uid,
    'system_bootstrap',
    'admin_role_bootstrapped',
    'user_roles',
    _target_uid::TEXT,
    'success',
    jsonb_build_object('email', _admin_email)
  );
END$$;
