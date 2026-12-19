CREATE UNIQUE INDEX IF NOT EXISTS entries_one_active_per_user_slate_idx
  ON public.entries (user_id, slate_id)
  WHERE status IN ('waiting', 'grouped');

CREATE OR REPLACE FUNCTION public.create_grouping_game(
  _name text,
  _league text,
  _lock_at timestamptz,
  _events jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  uid uuid := auth.uid();
  game_id uuid;
  first_start timestamptz;
  item jsonb;
  home text;
  away text;
  kickoff timestamptz;
  idx integer := 0;
BEGIN
  IF uid IS NULL OR NOT public.has_role(uid, 'admin') THEN
    RAISE EXCEPTION 'ADMIN_REQUIRED';
  END IF;
  IF NULLIF(trim(_name), '') IS NULL THEN RAISE EXCEPTION 'GAME_NAME_REQUIRED'; END IF;
  IF _league NOT IN ('NFL', 'NBA', 'EPL') THEN RAISE EXCEPTION 'INVALID_LEAGUE'; END IF;
  IF _lock_at IS NULL OR _lock_at <= now() THEN RAISE EXCEPTION 'INVALID_LOCK_TIME'; END IF;
  IF jsonb_typeof(_events) <> 'array' OR jsonb_array_length(_events) < 1 THEN
    RAISE EXCEPTION 'SCHEDULE_REQUIRED';
  END IF;

  FOR item IN SELECT value FROM jsonb_array_elements(_events)
  LOOP
    home := NULLIF(trim(item->>'home_team'), '');
    away := NULLIF(trim(item->>'away_team'), '');
    IF home IS NULL OR away IS NULL OR item->>'starts_at' IS NULL THEN
      RAISE EXCEPTION 'INVALID_MATCH';
    END IF;
    BEGIN
      kickoff := (item->>'starts_at')::timestamptz;
    EXCEPTION WHEN OTHERS THEN
      RAISE EXCEPTION 'INVALID_MATCH_TIME';
    END;
    IF kickoff <= now() THEN RAISE EXCEPTION 'MATCH_NOT_UPCOMING'; END IF;
    IF first_start IS NULL OR kickoff < first_start THEN first_start := kickoff; END IF;
  END LOOP;

  INSERT INTO public.slates (name, league, starts_at, lock_at, status, created_by)
  VALUES (trim(_name), _league, first_start, _lock_at, 'open', uid)
  RETURNING id INTO game_id;

  FOR item IN SELECT value FROM jsonb_array_elements(_events)
  LOOP
    home := trim(item->>'home_team');
    away := trim(item->>'away_team');
    kickoff := (item->>'starts_at')::timestamptz;
    INSERT INTO public.slate_events (slate_id, home_team, away_team, starts_at, sort_order)
    VALUES (game_id, home, away, kickoff, idx);
    idx := idx + 1;
  END LOOP;

  RETURN game_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.create_grouping_game(text, text, timestamptz, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_grouping_game(text, text, timestamptz, jsonb) TO authenticated;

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

  SELECT g.id, count(m.id)::integer, g.group_size
    INTO target_group, target_count, target_size
  FROM public.groups g
  LEFT JOIN public.group_members m ON m.group_id = g.id
  WHERE g.slate_id = _slate_id AND g.entry_amount = _wager AND g.group_size = _size
    AND g.status = 'open' AND NOT g.is_private
  GROUP BY g.id, g.group_size
  HAVING count(m.id) < g.group_size
  ORDER BY random()
  LIMIT 1
  FOR UPDATE OF g SKIP LOCKED;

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

REVOKE ALL ON FUNCTION public.try_form_group(uuid, numeric, integer) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.submit_entry(_slate_id uuid, _wager numeric, _size integer, _picks jsonb)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  uid uuid := auth.uid();
  s public.slates;
  entry_id uuid;
  rec record;
  pick_count integer := 0;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('entry:' || uid::text || ':' || _slate_id::text));

  SELECT * INTO s FROM public.slates WHERE id = _slate_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'SLATE_NOT_FOUND'; END IF;
  IF s.status <> 'open' OR s.lock_at <= now() THEN RAISE EXCEPTION 'SLATE_CLOSED'; END IF;
  IF NOT public.app_config_has_number('entry_amounts', _wager) THEN RAISE EXCEPTION 'INVALID_ENTRY'; END IF;
  IF NOT public.app_config_has_number('group_sizes', _size) THEN RAISE EXCEPTION 'INVALID_SIZE'; END IF;
  IF EXISTS (
    SELECT 1 FROM public.entries
    WHERE user_id = uid AND slate_id = _slate_id AND status IN ('waiting', 'grouped')
  ) THEN RAISE EXCEPTION 'ENTRY_EXISTS'; END IF;
  IF jsonb_typeof(_picks) <> 'object' THEN RAISE EXCEPTION 'INVALID_PICKS'; END IF;

  INSERT INTO public.entries (slate_id, user_id, wager_amount, group_size)
  VALUES (_slate_id, uid, _wager, _size)
  RETURNING id INTO entry_id;

  FOR rec IN SELECT key::uuid AS event_id, value #>> '{}' AS selection FROM jsonb_each(_picks)
  LOOP
    IF rec.selection NOT IN ('home', 'away') THEN RAISE EXCEPTION 'INVALID_SELECTION'; END IF;
    IF NOT EXISTS (
      SELECT 1 FROM public.slate_events e WHERE e.id = rec.event_id AND e.slate_id = _slate_id
    ) THEN RAISE EXCEPTION 'INVALID_EVENT'; END IF;
    INSERT INTO public.entry_picks (entry_id, event_id, selection)
    VALUES (entry_id, rec.event_id, rec.selection);
    pick_count := pick_count + 1;
  END LOOP;
  IF pick_count = 0 THEN RAISE EXCEPTION 'NO_SELECTIONS'; END IF;

  PERFORM public.try_form_group(_slate_id, _wager, _size);
  RETURN entry_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.submit_entry(uuid, numeric, integer, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_entry(uuid, numeric, integer, jsonb) TO authenticated;

REVOKE ALL ON FUNCTION public.quick_match(uuid, numeric, integer) FROM PUBLIC, anon, authenticated;
