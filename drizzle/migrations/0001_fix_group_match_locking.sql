CREATE OR REPLACE FUNCTION public.try_form_group(_slate_id uuid, _wager numeric, _size integer)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  minp integer;
  waiting_count integer;
  target_group uuid;
  target_count integer;
  target_size integer;
  new_group uuid;
  new_code text;
  row_entry record;
  slots integer;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext(_slate_id::text || ':' || _wager::text || ':' || _size::text));
  SELECT COALESCE((value #>> '{}')::integer, 5) INTO minp
  FROM public.app_config WHERE key = 'minimum_players';
  minp := COALESCE(minp, 5);

  SELECT g.id,
         (SELECT count(*)::integer FROM public.group_members m WHERE m.group_id = g.id),
         g.group_size
    INTO target_group, target_count, target_size
  FROM public.groups g
  WHERE g.slate_id = _slate_id AND g.entry_amount = _wager AND g.group_size = _size
    AND g.status = 'open' AND NOT g.is_private
    AND (SELECT count(*) FROM public.group_members m WHERE m.group_id = g.id) < g.group_size
  ORDER BY random()
  LIMIT 1;

  IF target_group IS NOT NULL THEN
    slots := target_size - target_count;
    FOR row_entry IN
      SELECT e.id, e.user_id FROM public.entries e
      WHERE e.slate_id = _slate_id AND e.wager_amount = _wager
        AND e.group_size = _size AND e.status = 'waiting'
      ORDER BY random()
      LIMIT slots
      FOR UPDATE OF e SKIP LOCKED
    LOOP
      UPDATE public.entries SET status = 'grouped', group_id = target_group
      WHERE id = row_entry.id AND status = 'waiting';
      IF FOUND THEN
        INSERT INTO public.group_members (group_id, user_id)
        VALUES (target_group, row_entry.user_id) ON CONFLICT DO NOTHING;
      END IF;
    END LOOP;
    RETURN target_group;
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.groups g
    WHERE g.slate_id = _slate_id AND g.entry_amount = _wager AND g.group_size = _size
  ) THEN
    RETURN NULL;
  END IF;

  SELECT count(*)::integer INTO waiting_count
  FROM public.entries e
  WHERE e.slate_id = _slate_id AND e.wager_amount = _wager
    AND e.group_size = _size AND e.status = 'waiting';
  IF waiting_count < minp THEN RETURN NULL; END IF;

  new_code := public.gen_group_code();
  INSERT INTO public.groups (code, slate_id, entry_amount, group_size, is_private, created_by, name)
  VALUES (new_code, _slate_id, _wager, _size, false, NULL, 'Group ' || new_code)
  RETURNING id INTO new_group;

  FOR row_entry IN
    SELECT e.id, e.user_id FROM public.entries e
    WHERE e.slate_id = _slate_id AND e.wager_amount = _wager
      AND e.group_size = _size AND e.status = 'waiting'
    ORDER BY random()
    LIMIT _size
    FOR UPDATE OF e SKIP LOCKED
  LOOP
    UPDATE public.entries SET status = 'grouped', group_id = new_group
    WHERE id = row_entry.id AND status = 'waiting';
    IF FOUND THEN
      INSERT INTO public.group_members (group_id, user_id)
      VALUES (new_group, row_entry.user_id) ON CONFLICT DO NOTHING;
    END IF;
  END LOOP;

  RETURN new_group;
END;
$function$;