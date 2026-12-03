BEGIN;

ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS registration_fields jsonb NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE public.event_registrations
  ALTER COLUMN user_id DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS registration_answers jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS registration_consent_at timestamptz;

DROP POLICY IF EXISTS "Users register events" ON public.event_registrations;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_username text := split_part(COALESCE(NULLIF(NEW.email, ''), 'user'), '@', 1);
BEGIN
  IF v_username = 'user' OR EXISTS (
    SELECT 1 FROM public.profiles WHERE username = v_username
  ) THEN
    v_username := 'user_' || left(replace(NEW.id::text, '-', ''), 12);
  END IF;

  INSERT INTO public.profiles (id, email, phone, role, username, nickname, avatar_url)
  VALUES (
    NEW.id,
    NEW.email,
    NEW.phone,
    'user'::public.user_role,
    v_username,
    COALESCE(NULLIF(NEW.raw_user_meta_data->>'nickname', ''), NULLIF(NEW.raw_user_meta_data->>'name', '')),
    COALESCE(NULLIF(NEW.raw_user_meta_data->>'avatar_url', ''), NULLIF(NEW.raw_user_meta_data->>'headimgurl', ''))
  );
  RETURN NEW;
END;
$$;

DROP FUNCTION IF EXISTS public.register_event(uuid, text, text, text, text);

CREATE FUNCTION public.register_event(
  p_event_id uuid,
  p_name text DEFAULT '',
  p_phone text DEFAULT '',
  p_wechat text DEFAULT '',
  p_note text DEFAULT '',
  p_registration_answers jsonb DEFAULT '[]'::jsonb,
  p_privacy_consent boolean DEFAULT false
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_event public.events%ROWTYPE;
  v_existing boolean;
  v_field jsonb;
  v_submission jsonb;
  v_value jsonb;
  v_answers jsonb := '[]'::jsonb;
  v_field_id text;
  v_has_answer boolean;
BEGIN
  IF COALESCE(btrim(p_name), '') = '' OR length(p_name) > 120 THEN
    RETURN json_build_object('success', false, 'reason', 'invalid_name');
  END IF;
  IF COALESCE(btrim(p_wechat), '') = '' OR length(p_wechat) > 128 THEN
    RETURN json_build_object('success', false, 'reason', 'wechat_required');
  END IF;
  IF NOT COALESCE(p_privacy_consent, false) THEN
    RETURN json_build_object('success', false, 'reason', 'consent_required');
  END IF;
  IF length(COALESCE(p_phone, '')) > 40 OR length(COALESCE(p_note, '')) > 2000 THEN
    RETURN json_build_object('success', false, 'reason', 'invalid_input');
  END IF;
  IF jsonb_typeof(COALESCE(p_registration_answers, '[]'::jsonb)) <> 'array' THEN
    RETURN json_build_object('success', false, 'reason', 'invalid_fields');
  END IF;
  IF jsonb_array_length(COALESCE(p_registration_answers, '[]'::jsonb)) > 30
    OR pg_column_size(COALESCE(p_registration_answers, '[]'::jsonb)) > 32768 THEN
    RETURN json_build_object('success', false, 'reason', 'invalid_fields');
  END IF;

  SELECT * INTO v_event FROM public.events WHERE id = p_event_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN json_build_object('success', false, 'reason', 'not_found');
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.event_registrations
    WHERE event_id = p_event_id
      AND (user_id = v_user_id OR lower(btrim(wechat)) = lower(btrim(p_wechat)))
  ) INTO v_existing;
  IF v_existing THEN
    RETURN json_build_object('success', false, 'reason', 'already_registered');
  END IF;

  IF v_event.capacity > 0
    AND COALESCE(v_event.base_registered, 0) + COALESCE(v_event.registered, 0) >= v_event.capacity THEN
    RETURN json_build_object('success', false, 'reason', 'full');
  END IF;

  FOR v_field IN
    SELECT value FROM jsonb_array_elements(COALESCE(v_event.registration_fields, '[]'::jsonb))
  LOOP
    v_field_id := v_field->>'id';
    SELECT value INTO v_submission
    FROM jsonb_array_elements(COALESCE(p_registration_answers, '[]'::jsonb))
    WHERE value->>'id' = v_field_id
    LIMIT 1;
    v_has_answer := FOUND;
    v_value := v_submission->'value';

    IF v_has_answer AND v_value IS NOT NULL AND v_value <> 'null'::jsonb
      AND jsonb_typeof(v_value) NOT IN ('string', 'array') THEN
      RETURN json_build_object('success', false, 'reason', 'invalid_fields');
    END IF;
    IF jsonb_typeof(v_value) = 'array' THEN
      IF EXISTS (
        SELECT 1 FROM jsonb_array_elements(v_value) AS answer(value)
        WHERE jsonb_typeof(answer.value) <> 'string'
      ) THEN
        RETURN json_build_object('success', false, 'reason', 'invalid_fields');
      END IF;
    END IF;

    IF COALESCE((v_field->>'required')::boolean, false)
      AND (NOT v_has_answer OR v_value IS NULL OR v_value = 'null'::jsonb OR v_value = '""'::jsonb OR v_value = '[]'::jsonb
        OR (jsonb_typeof(v_value) = 'string' AND btrim(v_value #>> '{}') = '')) THEN
      RETURN json_build_object('success', false, 'reason', 'required_field', 'field_id', v_field_id);
    END IF;

    IF v_has_answer THEN
      v_answers := v_answers || jsonb_build_array(jsonb_build_object(
        'id', v_field_id,
        'label', COALESCE(v_field->>'label', ''),
        'value', v_value
      ));
    END IF;
  END LOOP;

  IF jsonb_array_length(COALESCE(p_registration_answers, '[]'::jsonb)) <> jsonb_array_length(v_answers) THEN
    RETURN json_build_object('success', false, 'reason', 'invalid_fields');
  END IF;

  INSERT INTO public.event_registrations (
    event_id, user_id, name, phone, wechat, note, registration_answers, registration_consent_at, updated_at
  ) VALUES (
    p_event_id, v_user_id, btrim(p_name), COALESCE(btrim(p_phone), ''), btrim(p_wechat), COALESCE(btrim(p_note), ''), v_answers, now(), now()
  );

  UPDATE public.events SET registered = registered + 1 WHERE id = p_event_id;

  RETURN json_build_object(
    'success', true,
    'registered', COALESCE(v_event.registered, 0) + 1,
    'capacity', v_event.capacity
  );
END;
$$;

REVOKE ALL ON FUNCTION public.register_event(uuid, text, text, text, text, jsonb, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.register_event(uuid, text, text, text, text, jsonb, boolean) TO anon, authenticated;

CREATE OR REPLACE VIEW public.event_registration_export WITH (security_invoker = true) AS
SELECT
  er.id,
  er.event_id,
  e.title AS event_title,
  e.title_en AS event_title_en,
  e.event_date,
  e.city,
  e.theme,
  er.user_id,
  p.username,
  p.nickname,
  p.email,
  er.name,
  er.phone,
  er.wechat,
  er.note,
  er.created_at,
  er.updated_at,
  er.registration_answers,
  er.registration_consent_at
FROM public.event_registrations er
JOIN public.events e ON er.event_id = e.id
LEFT JOIN public.profiles p ON er.user_id = p.id;

GRANT SELECT ON public.event_registration_export TO authenticated;

ALTER TABLE public.event_registrations REPLICA IDENTITY FULL;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    BEGIN
      EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.event_registrations';
    EXCEPTION WHEN duplicate_object THEN
      NULL;
    END;
  END IF;
END;
$$;

COMMIT;
