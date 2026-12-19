import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from 'sonner';
import { useAuth } from '@/lib/auth';
import {
  useGroupsConfig,
  useMyEntries,
  useSlate,
  useSlateEvents,
  useSubmitEntry,
  type Selection,
} from '@/lib/groups';
import { ArrowLeft, CheckCircle2, Loader2, Shuffle } from 'lucide-react';

const PicksPage = () => {
  const { id: slateId } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { data: slate, isLoading: slateLoading } = useSlate(slateId);
  const { data: events, isLoading: eventsLoading } = useSlateEvents(slateId);
  const { data: config, isLoading: configLoading } = useGroupsConfig();
  const { data: entries, isLoading: entriesLoading } = useMyEntries(user?.id);
  const submitEntry = useSubmitEntry();

  const [picks, setPicks] = useState<Record<string, Selection>>({});
  const [wager, setWager] = useState<number | null>(null);
  const [groupSize, setGroupSize] = useState<number | null>(null);
  const [reviewing, setReviewing] = useState(false);

  const activeEntry = entries?.some(entry => entry.slate_id === slateId && entry.status !== 'void');
  const gameOpen = !!slate && slate.status === 'open' && new Date(slate.lock_at).getTime() > Date.now();
  const pickedEvents = useMemo(
    () => (events ?? []).filter(event => picks[event.id]),
    [events, picks],
  );
  const ready = !!slateId && pickedEvents.length > 0 && wager !== null && groupSize !== null && gameOpen && !activeEntry;

  if (slateLoading || eventsLoading || configLoading || entriesLoading) {
    return <div className="max-w-2xl mx-auto space-y-3">{[0, 1, 2].map(i => <Skeleton key={i} className="h-20 w-full" />)}</div>;
  }

  if (!slate) {
    return (
      <div className="max-w-2xl mx-auto py-20 text-center space-y-3">
        <p className="text-sm text-muted-foreground">We couldn't load this Grouping Game.</p>
        <Button onClick={() => navigate('/groups')}>Back to Groups</Button>
      </div>
    );
  }

  const save = async () => {
    if (!ready || wager === null || groupSize === null) return;
    try {
      await submitEntry.mutateAsync({ slateId: slate.id, wager, size: groupSize, picks });
      toast.success('Your personal entry was submitted. Check My Entries for its matching status.');
      navigate('/groups');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Your entry could not be submitted.');
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-4 pb-28">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate('/groups')} aria-label="Back to Groups">
          <ArrowLeft size={20} />
        </Button>
        <div className="min-w-0">
          <h1 className="text-xl font-display font-bold truncate">{slate.name}</h1>
          <p className="text-xs text-muted-foreground">{slate.league} · Make your own winner picks for this schedule.</p>
        </div>
      </div>

      {!gameOpen && (
        <Card><CardContent className="p-4 text-sm text-muted-foreground">Entries for this game are closed.</CardContent></Card>
      )}
      {activeEntry && (
        <Card><CardContent className="p-4 text-sm text-muted-foreground">You already have an active entry for this game.</CardContent></Card>
      )}

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">Your individual slip</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {(events ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">No matchups are available for this game yet.</p>
          ) : events!.map((event, index) => (
            <div key={event.id} className="rounded-lg border border-border p-3 space-y-2">
              <p className="text-xs text-muted-foreground">
                Matchup {index + 1}{event.starts_at ? ` · ${new Date(event.starts_at).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}` : ''}
              </p>
              <p className="text-sm font-semibold">{event.away_team} @ {event.home_team}</p>
              <p className="text-[11px] text-muted-foreground">Choose the team you pick to win.</p>
              <div className="grid grid-cols-2 gap-2">
                {(['home', 'away'] as Selection[]).map(side => {
                  const team = side === 'home' ? event.home_team : event.away_team;
                  const selected = picks[event.id] === side;
                  return (
                    <button
                      key={side}
                      type="button"
                      disabled={!gameOpen || !!activeEntry}
                      onClick={() => setPicks(current => ({ ...current, [event.id]: side }))}
                      className={`rounded-lg border px-3 py-2.5 text-sm font-semibold transition-colors disabled:opacity-50 ${selected ? 'border-primary bg-primary/10 text-primary' : 'border-border text-muted-foreground hover:border-primary/40'}`}
                    >
                      {team}{selected && <CheckCircle2 size={13} className="ml-1 inline" />}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">Choose your wager</CardTitle></CardHeader>
        <CardContent className="grid grid-cols-3 gap-2">
          {(config?.entryAmounts ?? []).map(amount => (
            <button
              key={amount}
              type="button"
              onClick={() => setWager(amount)}
              className={`rounded-lg border py-3 font-bold transition-colors ${wager === amount ? 'border-primary bg-primary/10 text-primary' : 'border-border text-muted-foreground hover:border-primary/40'}`}
            >
              ${amount}
            </button>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">Choose the maximum group size</CardTitle></CardHeader>
        <CardContent className="grid grid-cols-3 gap-2">
          {(config?.groupSizes ?? []).map(size => (
            <button
              key={size}
              type="button"
              onClick={() => setGroupSize(size)}
              className={`rounded-lg border py-3 text-sm font-bold transition-colors ${groupSize === size ? 'border-primary bg-primary/10 text-primary' : 'border-border text-muted-foreground hover:border-primary/40'}`}
            >
              {size}
            </button>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2 flex flex-row items-center justify-between">
          <CardTitle className="text-sm">Slip summary</CardTitle>
          <Badge variant="outline">{pickedEvents.length} pick{pickedEvents.length === 1 ? '' : 's'}</Badge>
        </CardHeader>
        <CardContent className="space-y-2">
          {pickedEvents.length === 0 ? (
            <p className="text-xs text-muted-foreground">Your selections will appear here as you make them.</p>
          ) : pickedEvents.map(event => (
            <div key={event.id} className="flex items-center justify-between gap-2 rounded bg-secondary/30 p-2 text-xs">
              <span className="truncate text-muted-foreground">{event.home_team} vs {event.away_team}</span>
              <Badge variant="outline" className="shrink-0 border-primary/40 text-primary">
                Winner pick: {picks[event.id] === 'home' ? event.home_team : event.away_team}
              </Badge>
            </div>
          ))}
          <p className="text-xs text-muted-foreground">Wager: <span className="text-foreground">{wager === null ? 'Not selected' : `$${wager}`}</span></p>
          <p className="text-xs text-muted-foreground">Maximum group size: <span className="text-foreground">{groupSize === null ? 'Not selected' : `${groupSize} bettors`}</span></p>
          <p className="text-xs text-muted-foreground">Estimated payout pending final payout formula confirmation.</p>
        </CardContent>
      </Card>

      {reviewing && (
        <Card className="border-primary/30">
          <CardHeader className="pb-2"><CardTitle className="text-sm">Review before submitting</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p>{slate.name} · {slate.league}</p>
            <p>{pickedEvents.length} personal winner pick{pickedEvents.length === 1 ? '' : 's'}</p>
            <p>Wager: {wager === null ? 'Not selected' : `$${wager}`}</p>
            <p>Maximum group size: {groupSize === null ? 'Not selected' : groupSize}</p>
            <p className="text-xs text-muted-foreground">This submits only your own slip. No group payout or wallet handling is applied.</p>
          </CardContent>
        </Card>
      )}

      <div className="fixed bottom-0 left-0 right-0 border-t border-border bg-background/95 p-3 backdrop-blur md:static md:border-0 md:bg-transparent md:p-0">
        <div className="mx-auto flex max-w-2xl justify-end gap-2">
          {reviewing ? (
            <>
              <Button variant="outline" onClick={() => setReviewing(false)}>Edit entry</Button>
              <Button disabled={!ready || submitEntry.isPending} onClick={() => void save()}>
                {submitEntry.isPending ? <Loader2 className="mr-2 animate-spin" size={16} /> : <Shuffle size={16} className="mr-2" />}
                Submit my entry
              </Button>
            </>
          ) : (
            <Button disabled={!ready} onClick={() => setReviewing(true)}>Review my entry</Button>
          )}
        </div>
      </div>
    </div>
  );
};

export default PicksPage;