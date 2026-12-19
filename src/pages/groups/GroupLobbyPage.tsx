import { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import {
  STATUS_LABEL,
  applyDueLocks,
  useEntryPicks,
  useGroup,
  useGroupMembers,
  useMyEntries,
  useSlate,
  useSlateEvents,
} from '@/lib/groups';
import { statusStyle } from './GroupsPage';
import GroupChatPanel from './GroupChatPanel';
import { ArrowLeft, CalendarDays, MessageSquare, Users } from 'lucide-react';

const GroupLobbyPage = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const qc = useQueryClient();

  const { data: group, isLoading: groupLoading, isError } = useGroup(id);
  const { data: members, isLoading: membersLoading } = useGroupMembers(id);
  const { data: entries } = useMyEntries(user?.id);
  const ownEntry = entries?.find(entry => entry.group_id === id);
  const { data: ownPicks } = useEntryPicks(ownEntry?.id);
  const { data: slate } = useSlate(group?.slate_id);
  const { data: events } = useSlateEvents(group?.slate_id);

  useEffect(() => {
    void applyDueLocks().then(() => {
      void qc.invalidateQueries({ queryKey: ['group', id] });
      void qc.invalidateQueries({ queryKey: ['my-entries'] });
      void qc.invalidateQueries({ queryKey: ['group-members', id] });
    }).catch(() => undefined);
  }, [id, qc]);

  useEffect(() => {
    if (!id) return;
    const channel = supabase
      .channel(`group-lobby-${id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'group_members', filter: `group_id=eq.${id}` }, () => {
        void qc.invalidateQueries({ queryKey: ['group-members', id] });
        void qc.invalidateQueries({ queryKey: ['my-entries'] });
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'groups', filter: `id=eq.${id}` }, () => {
        void qc.invalidateQueries({ queryKey: ['group', id] });
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [id, qc]);

  if (groupLoading || membersLoading) {
    return <div className="max-w-2xl mx-auto space-y-3">{[0, 1, 2].map(i => <Skeleton key={i} className="h-20 w-full" />)}</div>;
  }

  if (isError || !group) {
    return (
      <div className="max-w-2xl mx-auto py-20 text-center space-y-3">
        <p className="text-sm text-muted-foreground">We couldn't load this group.</p>
        <Button onClick={() => navigate('/groups')}>Back to Groups</Button>
      </div>
    );
  }

  const isMember = (members ?? []).some(member => member.user_id === user?.id);
  if (!isMember) {
    return (
      <div className="max-w-2xl mx-auto py-20 text-center space-y-3">
        <p className="text-sm text-muted-foreground">You are not a member of this group.</p>
        <Button onClick={() => navigate('/groups')}>Back to Groups</Button>
      </div>
    );
  }

  const groupName = group.name ?? group.code;

  return (
    <div className="max-w-2xl mx-auto space-y-4 pb-24">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate('/groups')} aria-label="Back to Groups">
          <ArrowLeft size={20} />
        </Button>
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-display font-bold truncate">{groupName}</h1>
          <p className="text-xs text-muted-foreground">{slate?.name ?? 'Grouping Game'} · {slate?.league}</p>
        </div>
        <Badge variant="outline" className={`shrink-0 text-[10px] ${statusStyle[group.status]}`}>
          {STATUS_LABEL[group.status]}
        </Badge>
      </div>

      <Card className="border-primary/30">
        <CardHeader className="pb-2"><CardTitle className="text-sm">Your group</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-2 gap-3 text-xs">
            <p className="text-muted-foreground">Sport <span className="ml-1 font-semibold text-foreground">{slate?.league ?? '—'}</span></p>
            <p className="text-muted-foreground">Wager <span className="ml-1 font-semibold text-foreground">${Number(group.entry_amount)}</span></p>
            <p className="text-muted-foreground">Maximum size <span className="ml-1 font-semibold text-foreground">{group.group_size}</span></p>
            <p className="text-muted-foreground flex items-center gap-1"><Users size={12} /> <span className="font-semibold text-foreground">{members?.length ?? 0} / {group.group_size}</span></p>
          </div>
          <p className="text-xs text-muted-foreground">Placement is random among matching games, wagers, and group sizes.</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-2"><Users size={14} /> Group members</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {(members ?? []).map(member => (
            <div key={member.user_id} className="flex items-center gap-2 rounded bg-secondary/30 p-2 text-sm">
              <span className="flex-1 truncate">{member.user_id === user?.id ? 'You' : (member.display_name ?? member.username)}</span>
              {member.user_id === user?.id && <Badge variant="outline" className="text-[10px]">You</Badge>}
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">Your personal slip</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {(events ?? []).length === 0 ? (
            <p className="text-xs text-muted-foreground">No matchups are available.</p>
          ) : events!.map((event, index) => {
            const choice = ownPicks?.[event.id];
            return (
              <div key={event.id} className="flex items-center justify-between gap-2 rounded bg-secondary/30 p-2 text-xs">
                <span className="flex min-w-0 items-center gap-1 truncate text-muted-foreground">
                  <CalendarDays size={12} /> {index + 1}. {event.home_team} vs {event.away_team}
                </span>
                <Badge variant="outline" className={`shrink-0 text-[10px] ${choice ? 'border-primary/40 text-primary' : ''}`}>
                  {choice ? `Winner pick: ${choice === 'home' ? event.home_team : event.away_team}` : 'No pick'}
                </Badge>
              </div>
            );
          })}
          <p className="pt-1 text-xs text-muted-foreground">Estimated payout pending final payout formula confirmation.</p>
        </CardContent>
      </Card>

      <Button className="w-full" variant="outline" onClick={() => navigate(`/group-chat?group=${group.id}`)}>
        <MessageSquare size={14} className="mr-2" /> Open Group Chat
      </Button>
      <GroupChatPanel groupId={group.id} />
    </div>
  );
};

export default GroupLobbyPage;