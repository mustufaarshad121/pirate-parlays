CREATE OR REPLACE FUNCTION public.current_user_group_ids()
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT gm.group_id
  FROM public.group_members AS gm
  WHERE gm.user_id = auth.uid()
$$;

REVOKE EXECUTE ON FUNCTION public.current_user_group_ids() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.current_user_group_ids() TO authenticated, service_role;

DROP POLICY IF EXISTS "config readable" ON public.app_config;
DROP POLICY IF EXISTS "admins manage config" ON public.app_config;
REVOKE SELECT ON TABLE public.app_config FROM anon;
CREATE POLICY "config select allowed keys" ON public.app_config
  FOR SELECT TO authenticated
  USING (
    key IN ('entry_amounts', 'group_sizes', 'minimum_players', 'allow_pick_edit_before_lock')
    OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
  );
CREATE POLICY "admins insert config" ON public.app_config
  FOR INSERT TO authenticated
  WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));
CREATE POLICY "admins update config" ON public.app_config
  FOR UPDATE TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
  WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));
CREATE POLICY "admins delete config" ON public.app_config
  FOR DELETE TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));

DROP POLICY IF EXISTS "profiles readable by authenticated" ON public.profiles;
REVOKE SELECT ON TABLE public.profiles FROM anon;
CREATE POLICY "own profile readable" ON public.profiles
  FOR SELECT TO authenticated
  USING (id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "groups readable by authenticated" ON public.groups;
DROP POLICY IF EXISTS "admins manage groups" ON public.groups;
CREATE POLICY "members and admins read groups" ON public.groups
  FOR SELECT TO authenticated
  USING (
    id IN (SELECT public.current_user_group_ids())
    OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
  );
CREATE POLICY "admins insert groups" ON public.groups
  FOR INSERT TO authenticated
  WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));
CREATE POLICY "admins update groups" ON public.groups
  FOR UPDATE TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
  WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));
CREATE POLICY "admins delete groups" ON public.groups
  FOR DELETE TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role));

DROP POLICY IF EXISTS "members readable by authenticated" ON public.group_members;
DROP POLICY IF EXISTS "admins read members" ON public.group_members;
CREATE POLICY "members and admins read group rosters" ON public.group_members
  FOR SELECT TO authenticated
  USING (
    group_id IN (SELECT public.current_user_group_ids())
    OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
  );

CREATE OR REPLACE VIEW public.group_visible_profiles
WITH (security_barrier = true)
AS
SELECT DISTINCT p.id, p.username, p.display_name
FROM public.profiles AS p
WHERE EXISTS (
  SELECT 1
  FROM public.group_members AS viewer
  JOIN public.group_members AS subject ON subject.group_id = viewer.group_id
  WHERE viewer.user_id = auth.uid()
    AND subject.user_id = p.id
)
OR public.has_role(auth.uid(), 'admin'::public.app_role);
REVOKE ALL ON TABLE public.group_visible_profiles FROM PUBLIC, anon;
GRANT SELECT ON TABLE public.group_visible_profiles TO authenticated;