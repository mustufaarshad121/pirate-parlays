import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Anchor, Info, Plus, Trash2, Users } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import {
  applyDueLocks,
  useCreateGroupingGame,
  useGroupMembers,
  useGroupsConfig,
  type Group,
  type Selection,
  type Slate,
  type SlateEvent,
} from '@/lib/groups';

const SPORTS = ['NFL', 'NBA', 'EPL'];
interface DraftMatch { homeTeam: string; awayTeam: string; startsAt: string }
interface AdminEntry {
  id: string;
  slate_id: string;
  user_id: string;
  wager_amount: number;
  group_size: number;
  status: string;
  submitted_at: string;
  group_id: string | null;
  entry_picks: { event_id: string; selection: string }[];
}
const emptyMatch: DraftMatch = { homeTeam: '', awayTeam: '', startsAt: '' };
const dateLabel = (iso?: string | null) => iso
  ? new Date(iso).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
  : 'Time not set';

const GroupOversight = ({
  groupId,
  messages,
  entries,
  events,
  profileName,
}: {
  groupId: string;
  messages: { id: string; user_id: string; body: string; created_at: string }[];
  entries: AdminEntry[];
  events: SlateEvent[];
  profileName: (userId: string) => string;
}) => {
  const { data: groupMembers, isLoading } = useGroupMembers(groupId);
  const groupEntries = entries.filter(entry => entry.group_id === groupId);

  return (
    <div className="space-y-3 border-t border-border/50 px-3 pb-3 pt-2">
      <div>
        <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Group members</p>
        {isLoading ? <Skeleton className="h-9 w-full" /> : (groupMembers?.length ?? 0) === 0 ? (
          <p className="text-xs text-muted-foreground">No members assigned.</p>
        ) : (
          <ul className="space-y-1">
            {groupMembers!.map(member => (
              <li key={member.user_id} className="flex justify-between gap-2 text-xs">
                <span>{member.display_name ?? member.username}</span>
                <span className="text-muted-foreground">{member.picksSubmitted > 0 ? 'Slip submitted' : 'No slip found'}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Personal entries</p>
        {groupEntries.length === 0 ? <p className="text-xs text-muted-foreground">No entries found.</p> : (
          <div className="space-y-2">
            {groupEntries.map(entry => (
              <div key={entry.id} className="rounded bg-background/50 p-2 text-xs">
                <p className="font-medium">{profileName(entry.user_id)} · ${Number(entry.wager_amount)} · max {entry.group_size}</p>
                <p className="text-muted-foreground">Submitted {dateLabel(entry.submitted_at)}</p>
                <div className="mt-1 space-y-0.5">
                  {entry.entry_picks.map(pick => {
                    const event = events.find(item => item.id === pick.event_id);
                    if (!event) return null;
                    const selection = pick.selection as Selection;
                    return <p key={pick.event_id} className="text-muted-foreground">{event.home_team} vs {event.away_team} · Winner pick: {selection === 'home' ? event.home_team : event.away_team}</p>;
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div>
        <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Group chat · view only</p>
        {messages.length === 0 ? <p className="text-xs text-muted-foreground">No messages yet.</p> : (
          <ul className="max-h-40 space-y-1 overflow-y-auto">
            {messages.map(message => (
              <li key={message.id} className="text-xs text-muted-foreground">
                <span className="font-medium text-foreground">{profileName(message.user_id)} · {dateLabel(message.created_at)}:</span>{' '}
                {message.body}
              </li>
            ))}
          </ul>
        )}
      </div>
      <p className="text-[10px] text-muted-foreground">Admin can review records but cannot assign players, change placement, or edit personal slips.</p>
    </div>
  );
};

const AdminGrouping = () => {
  const { toast } = useToast();
  const qc = useQueryClient();
  const { data: config } = useGroupsConfig();
  const [name, setName] = useState('');
  const [league, setLeague] = useState('NFL');
  const [lockAt, setLockAt] = useState('');
  const [draft, setDraft] = useState<DraftMatch[]>([{ ...emptyMatch }]);
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const createGame = useCreateGroupingGame();

  useEffect(() => {
    void applyDueLocks().then(() => {
      void qc.invalidateQueries({ queryKey: ['admin-slates'] });
      void qc.invalidateQueries({ queryKey: ['admin-groups'] });
      void qc.invalidateQueries({ queryKey: ['admin-entries'] });
    }).catch(() => undefined);
  }, [qc]);

  useEffect(() => {
    const channel = supabase
      .channel('admin-grouping-updates')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'entries' }, () => {
        void qc.invalidateQueries({ queryKey: ['admin-entries'] });
        void qc.invalidateQueries({ queryKey: ['admin-groups'] });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'group_members' }, () => {
        void qc.invalidateQueries({ queryKey: ['admin-groups'] });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'groups' }, () => {
        void qc.invalidateQueries({ queryKey: ['admin-groups'] });
        void qc.invalidateQueries({ queryKey: ['admin-entries'] });
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [qc]);

  const { data: slates, isLoading, isError } = useQuery({
    queryKey: ['admin-slates'],
    queryFn: async () => {
      const { data, error } = await supabase.from('slates').select('*').order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as Slate[];
    },
  });
  const { data: schedule = [] } = useQuery({
    queryKey: ['admin-slate-events'],
    queryFn: async () => {
      const { data, error } = await supabase.from('slate_events').select('*').order('sort_order', { ascending: true });
      if (error) throw error;
      return (data ?? []) as SlateEvent[];
    },
  });
  const { data: groups = [] } = useQuery({
    queryKey: ['admin-groups'],
    queryFn: async () => {
      const [{ data: groupRows, error }, { data: memberRows, error: memberError }] = await Promise.all([
        supabase.from('groups').select('*').order('created_at', { ascending: false }),
        supabase.from('group_members').select('group_id'),
      ]);
      if (error) throw error;
      if (memberError) throw memberError;
      const counts: Record<string, number> = {};
      (memberRows ?? []).forEach(row => { counts[row.group_id] = (counts[row.group_id] ?? 0) + 1; });
      return (groupRows ?? []).map(row => ({ ...(row as Group), memberCount: counts[row.id] ?? 0 }));
    },
  });
  const { data: entries = [] } = useQuery({
    queryKey: ['admin-entries'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('entries')
        .select('id, slate_id, user_id, wager_amount, group_size, status, submitted_at, group_id, entry_picks(event_id, selection)')
        .order('submitted_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as AdminEntry[];
    },
  });
  const { data: profiles = [] } = useQuery({
    queryKey: ['admin-entry-profiles', [...new Set(entries.map(entry => entry.user_id))].sort().join(',')],
    enabled: entries.length > 0,
    queryFn: async () => {
      const ids = [...new Set(entries.map(entry => entry.user_id))];
      const { data, error } = await supabase.from('group_visible_profiles').select('id, username, display_name').in('id', ids);
      if (error) throw error;
      return data ?? [];
    },
  });
  const { data: chatMessages = [] } = useQuery({
    queryKey: ['admin-group-messages', openGroup],
    enabled: !!openGroup,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('group_messages')
        .select('id, user_id, body, created_at')
        .eq('group_id', openGroup!)
        .order('created_at', { ascending: true })
        .limit(100);
      if (error) throw error;
      return data ?? [];
    },
  });

  useEffect(() => {
    if (!openGroup) return;
    void qc.invalidateQueries({ queryKey: ['admin-group-messages', openGroup] });
  }, [openGroup, qc]);

  const create = useMutation({
    mutationFn: async () => {
      if (!name.trim()) throw new Error('Enter a name for the game.');
      if (!lockAt || !Number.isFinite(new Date(lockAt).getTime())) throw new Error('Choose a future entry lock time.');
      if (draft.length === 0 || draft.some(match => {
        const starts = new Date(match.startsAt).getTime();
        return !match.homeTeam.trim() || !match.awayTeam.trim() || !match.startsAt || !Number.isFinite(starts);
      })) {
        throw new Error('Complete the home team, away team, and start time for every matchup.');
      }
      const matches = draft.map(match => ({
        home_team: match.homeTeam.trim(),
        away_team: match.awayTeam.trim(),
        starts_at: new Date(match.startsAt).toISOString(),
      }));
      return createGame.mutateAsync({
        name: name.trim(),
        league,
        lockAt: new Date(lockAt).toISOString(),
        events: matches,
      });
    },
    onSuccess: () => {
      toast({ title: 'Game created and open', description: `${name.trim()} is available for user entries.` });
      setName('');
      setLockAt('');
      setDraft([{ ...emptyMatch }]);
      void qc.invalidateQueries({ queryKey: ['admin-slates'] });
      void qc.invalidateQueries({ queryKey: ['admin-slate-events'] });
      void qc.invalidateQueries({ queryKey: ['slates'] });
    },
    onError: (error: unknown) => toast({
      title: 'Could not create game',
      description: error instanceof Error ? error.message : 'Please try again.',
      variant: 'destructive',
    }),
  });

  const updateMatch = (idx: number, patch: Partial<DraftMatch>) =>
    setDraft(current => current.map((match, index) => index === idx ? { ...match, ...patch } : match));
  const profileName = (userId: string) => {
    const profile = profiles.find(row => row.id === userId);
    return profile?.display_name || profile?.username || `Bettor ${userId.slice(0, 8)}`;
  };

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 font-display text-xl font-bold"><Anchor size={20} /> Groups Management</h1>
          <p className="text-sm text-muted-foreground">Pirate Parlays creates each game; entries are matched by the system.</p>
        </div>
      </div>

      <Card className="border-warning/30 bg-warning/5">
        <CardContent className="flex items-start gap-2 p-4">
          <Info size={16} className="mt-0.5 shrink-0 text-warning" />
          <p className="text-xs text-muted-foreground">
            Games open automatically when created. Entries use configured wagers ({config?.entryAmounts.join(', ') || '—'}),
            group maximums ({config?.groupSizes.join(', ') || '—'}), and the minimum of {config?.minimumPlayers ?? '—'} real bettors.
            Scoring and payout rules remain pending confirmation.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">Create and open a Grouping Game</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-3 md:grid-cols-2">
            <div>
              <label className="text-xs text-muted-foreground">Game name</label>
              <Input aria-label="Game name" value={name} maxLength={80} onChange={event => setName(event.target.value)} placeholder="Game name" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Sport</label>
              <div className="mt-1 flex gap-2">
                {SPORTS.map(sport => (
                  <button
                    type="button"
                    key={sport}
                    onClick={() => setLeague(sport)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${league === sport ? 'border-primary bg-primary/10 text-primary' : 'border-border text-muted-foreground'}`}
                  >{sport}</button>
                ))}
              </div>
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Entries lock at</label>
              <Input aria-label="Entries lock at" type="datetime-local" value={lockAt} onChange={event => setLockAt(event.target.value)} />
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Upcoming schedule</p>
            {draft.map((match, index) => (
              <div key={index} className="grid grid-cols-1 items-center gap-2 md:grid-cols-[1fr_1fr_1fr_auto]">
                <Input aria-label={`Match ${index + 1} home team`} placeholder="Home team" value={match.homeTeam} onChange={event => updateMatch(index, { homeTeam: event.target.value })} />
                <Input aria-label={`Match ${index + 1} away team`} placeholder="Away team" value={match.awayTeam} onChange={event => updateMatch(index, { awayTeam: event.target.value })} />
                <Input aria-label={`Match ${index + 1} start time`} type="datetime-local" value={match.startsAt} onChange={event => updateMatch(index, { startsAt: event.target.value })} />
                <Button type="button" variant="ghost" size="icon" disabled={draft.length === 1} aria-label={`Remove matchup ${index + 1}`} onClick={() => setDraft(current => current.filter((_, i) => i !== index))}>
                  <Trash2 size={16} />
                </Button>
              </div>
            ))}
            <Button type="button" variant="outline" size="sm" onClick={() => setDraft(current => [...current, { ...emptyMatch }])}>
              <Plus size={14} className="mr-1" /> Add matchup
            </Button>
          </div>

          <Button className="w-full" disabled={create.isPending || createGame.isPending} onClick={() => create.mutate()}>
            {create.isPending || createGame.isPending ? 'Saving game…' : 'Create & open game'}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">Grouping Games, Entries & Groups</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {isLoading ? [0, 1].map(i => <Skeleton key={i} className="h-24 w-full" />) : isError ? (
            <p className="py-4 text-center text-sm text-muted-foreground">We couldn't load the Grouping Games.</p>
          ) : (slates?.length ?? 0) === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">No Grouping Games have been created.</p>
          ) : slates!.map(slate => {
            const gameGroups = groups.filter(group => group.slate_id === slate.id);
            const gameEntries = entries.filter(entry => entry.slate_id === slate.id);
            const matches = schedule.filter(event => event.slate_id === slate.id);
            const open = slate.status === 'open' && new Date(slate.lock_at).getTime() > Date.now();
            return (
              <div key={slate.id} className="space-y-2 rounded-lg bg-secondary/30 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold">{slate.name}</p>
                    <p className="text-xs text-muted-foreground">{slate.league} · Entries lock {dateLabel(slate.lock_at)}</p>
                  </div>
                  <Badge variant="outline" className={`text-[10px] ${open ? 'border-emerald-500/40 text-emerald-400' : 'border-border text-muted-foreground'}`}>
                    {open ? 'Open for entries' : 'Closed for entries'}
                  </Badge>
                </div>

                <div className="space-y-1">
                  {matches.map(match => (
                    <div key={match.id} className="flex justify-between gap-2 rounded bg-background/40 px-2 py-1.5 text-xs">
                      <span>{match.away_team} @ {match.home_team}</span><span className="text-muted-foreground">{dateLabel(match.starts_at)}</span>
                    </div>
                  ))}
                </div>

                <div className="rounded border border-border/50 p-2">
                  <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Submitted entries ({gameEntries.length})</p>
                  {gameEntries.length === 0 ? <p className="text-xs text-muted-foreground">No user entries yet.</p> : (
                    <div className="space-y-1">
                      {gameEntries.map(entry => (
                        <div key={entry.id} className="rounded bg-background/40 p-2 text-xs">
                          <p className="font-medium">{profileName(entry.user_id)} · ${Number(entry.wager_amount)} · max {entry.group_size} · {entry.status === 'waiting' ? 'Waiting for matching players' : entry.status}</p>
                          <p className="text-muted-foreground">Submitted {dateLabel(entry.submitted_at)}</p>
                          {entry.entry_picks.map(pick => {
                            const event = matches.find(item => item.id === pick.event_id);
                            if (!event) return null;
                            const selection = pick.selection as Selection;
                            return <p key={pick.event_id} className="text-muted-foreground">{event.home_team} vs {event.away_team} · Winner pick: {selection === 'home' ? event.home_team : event.away_team}</p>;
                          })}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  {gameGroups.length === 0 ? <p className="text-xs text-muted-foreground">No groups formed for this game.</p> : (
                    <div className="space-y-1">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Formed groups</p>
                      {gameGroups.map(group => (
                        <div key={group.id} className="rounded bg-background/40">
                          <button
                            type="button"
                            aria-expanded={openGroup === group.id}
                            onClick={() => setOpenGroup(current => current === group.id ? null : group.id)}
                            className="flex w-full items-center justify-between px-2 py-2 text-left text-xs"
                          >
                            <span className="flex items-center gap-1 text-muted-foreground">
                              <Users size={12} /> {group.name ?? group.code} · ${Number(group.entry_amount)} · {group.memberCount}/{group.group_size}
                            </span>
                            <Badge variant="outline" className="text-[10px]">{group.status}</Badge>
                          </button>
                          {openGroup === group.id && (
                            <GroupOversight
                              groupId={group.id}
                              messages={chatMessages}
                              entries={gameEntries}
                              events={matches}
                              profileName={profileName}
                            />
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
};

export default AdminGrouping;