BEGIN;

ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS base_registered integer NOT NULL DEFAULT 0;

COMMENT ON COLUMN public.events.base_registered IS
  '管理员维护的活动基础报名人数；registered 继续记录线上报名人数';

CREATE OR REPLACE FUNCTION public.register_event(
  p_event_id uuid,
  p_name text DEFAULT '',
  p_phone text DEFAULT '',
  p_wechat text DEFAULT '',
  p_note text DEFAULT ''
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
BEGIN
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'reason', 'not_authenticated');
  END IF;

  SELECT * INTO v_event FROM public.events WHERE id = p_event_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN json_build_object('success', false, 'reason', 'not_found');
  END IF;

  SELECT EXISTS(SELECT 1 FROM public.event_registrations WHERE event_id = p_event_id AND user_id = v_user_id) INTO v_existing;
  IF v_existing THEN
    RETURN json_build_object('success', false, 'reason', 'already_registered');
  END IF;

  IF v_event.capacity > 0 AND v_event.base_registered + v_event.registered >= v_event.capacity THEN
    RETURN json_build_object('success', false, 'reason', 'full');
  END IF;

  INSERT INTO public.event_registrations (event_id, user_id, name, phone, wechat, note, updated_at)
  VALUES (p_event_id, v_user_id, p_name, p_phone, p_wechat, p_note, now());

  UPDATE public.events SET registered = registered + 1 WHERE id = p_event_id;

  RETURN json_build_object(
    'success', true,
    'registered', v_event.registered + 1,
    'capacity', v_event.capacity
  );
END;
$$;

COMMIT;
