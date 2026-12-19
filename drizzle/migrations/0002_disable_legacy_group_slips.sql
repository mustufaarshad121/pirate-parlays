REVOKE ALL ON FUNCTION public.submit_picks(uuid, jsonb) FROM PUBLIC, anon, authenticated;
COMMENT ON FUNCTION public.submit_picks(uuid, jsonb) IS 'DEPRECATED: Grouping Game picks must be saved through the owner-bound entries and entry_picks flow.';
COMMENT ON TABLE public.picks IS 'DEPRECATED: Legacy group-level picks are not used by the current individual-entry Grouping Game flow.';