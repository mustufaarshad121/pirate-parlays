import { useNavigate, useSearchParams } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/lib/auth';
import { STATUS_LABEL, useMyGroups } from '@/lib/groups';
import { statusStyle } from './groups/GroupsPage';
import { ChevronRight, MessageSquare } from 'lucide-react';
import GroupChatPanel from './groups/GroupChatPanel';

const GroupChatPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const selectedGroupId = searchParams.get('group');
  const { user } = useAuth();
  const { data: groups, isLoading, isError, refetch } = useMyGroups(user?.id);
  const selectedGroup = groups?.find(group => group.id === selectedGroupId);

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      <h1 className="text-2xl font-display font-bold flex items-center gap-2">
        <MessageSquare size={24} /> Group Chat
      </h1>
      <p className="text-sm text-muted-foreground">
        Each chat room belongs to one group. Only the players in that group can read and post.
      </p>

      {isLoading ? (
        <div className="space-y-2">{[0, 1].map(i => <Skeleton key={i} className="h-16 w-full" />)}</div>
      ) : isError ? (
        <Card><CardContent className="space-y-2 p-6 text-center">
          <p className="text-sm text-muted-foreground">We couldn't load your group chats.</p>
          <Button size="sm" variant="outline" onClick={() => refetch()}>Try again</Button>
        </CardContent></Card>
      ) : selectedGroupId && !selectedGroup ? (
        <Card><CardContent className="p-6 text-center space-y-2">
          <p className="font-display font-semibold">This group chat is unavailable</p>
          <p className="text-xs text-muted-foreground">Only assigned members can read or post in a group's chat.</p>
          <Button onClick={() => navigate('/group-chat')}>Back to My Group Chats</Button>
        </CardContent></Card>
      ) : selectedGroup ? (
        <div className="space-y-3">
          <Button variant="ghost" onClick={() => navigate('/group-chat')}>← My Group Chats</Button>
          <Card><CardContent className="p-3">
            <p className="text-sm font-semibold">{selectedGroup.slate?.name ?? 'Grouping Game'} · {selectedGroup.name ?? selectedGroup.code}</p>
            <p className="text-xs text-muted-foreground">{selectedGroup.slate?.league} · {selectedGroup.memberCount} / {selectedGroup.group_size} bettors</p>
          </CardContent></Card>
          <GroupChatPanel groupId={selectedGroup.id} />
        </div>
      ) : (groups?.length ?? 0) === 0 ? (
        <Card><CardContent className="p-6 text-center space-y-2">
          <p className="font-display font-semibold">No group chats yet</p>
          <p className="text-xs text-muted-foreground">Join a group and its chat room appears here.</p>
          <Button onClick={() => navigate('/groups')}>Go to Groups</Button>
        </CardContent></Card>
      ) : (
        groups!.map(g => (
          <Card key={g.id} className="cursor-pointer hover:border-primary/40 transition-colors" onClick={() => navigate(`/group-chat?group=${g.id}`)}>
            <CardContent className="p-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold truncate">{g.slate?.name ?? 'Group'} {g.name ? `• ${g.name}` : ''}</p>
                <p className="text-xs text-muted-foreground">{g.memberCount} / {g.group_size} bettors</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Badge variant="outline" className={`text-[10px] ${statusStyle[g.status]}`}>{STATUS_LABEL[g.status]}</Badge>
                <ChevronRight size={16} className="text-muted-foreground" />
              </div>
            </CardContent>
          </Card>
        ))
      )}
    </div>
  );
};

export default GroupChatPage;
