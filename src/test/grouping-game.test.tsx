import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const mocks = vi.hoisted(() => ({ submitEntry: vi.fn() }));

vi.mock('@/lib/auth', () => ({
  useAuth: () => ({ user: { id: 'signed-in-user' } }),
}));

vi.mock('@/lib/groups', () => ({
  useGroupsConfig: () => ({ data: { entryAmounts: [5, 10, 20], groupSizes: [10, 25, 50] }, isLoading: false }),
  useMyEntries: () => ({ data: [], isLoading: false }),
  useSlate: () => ({
    data: { id: 'game-1', name: 'Upcoming Game', league: 'NFL', status: 'open', lock_at: '2040-01-01T00:00:00Z' },
    isLoading: false,
  }),
  useSlateEvents: () => ({
    data: [
      { id: 'event-1', slate_id: 'game-1', home_team: 'Harbor', away_team: 'Voyagers', starts_at: '2040-01-02T00:00:00Z', sort_order: 0, result: null },
      { id: 'event-2', slate_id: 'game-1', home_team: 'Buccaneers', away_team: 'Mariners', starts_at: '2040-01-03T00:00:00Z', sort_order: 1, result: null },
    ],
    isLoading: false,
  }),
  useSubmitEntry: () => ({ mutateAsync: mocks.submitEntry, isPending: false }),
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import PicksPage from '@/pages/groups/PicksPage';

describe('Grouping Game personal entry', () => {
  afterEach(() => vi.clearAllMocks());

  it('updates the personal slip, reviews wager and maximum, then submits one authenticated entry', async () => {
    mocks.submitEntry.mockResolvedValue('entry-1');

    render(
      <MemoryRouter initialEntries={['/groups/entry/game-1']}>
        <Routes>
          <Route path="/groups/entry/:id" element={<PicksPage />} />
          <Route path="/groups" element={<p>Groups landing</p>} />
        </Routes>
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Harbor' }));
    expect(screen.getByText('Winner pick: Harbor')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Voyagers' }));
    expect(screen.getByText('Winner pick: Voyagers')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '$5', exact: true }));
    fireEvent.click(screen.getByRole('button', { name: '10', exact: true }));
    fireEvent.click(screen.getByRole('button', { name: 'Review my entry' }));

    expect(screen.getByText('1 personal winner pick')).toBeInTheDocument();
    expect(screen.getByText('Wager: $5')).toBeInTheDocument();
    expect(screen.getByText('Maximum group size: 10')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Submit my entry' }));

    await waitFor(() => expect(mocks.submitEntry).toHaveBeenCalledWith({
      slateId: 'game-1',
      wager: 5,
      size: 10,
      picks: { 'event-1': 'away' },
    }));
    expect(await screen.findByText('Groups landing')).toBeInTheDocument();
  });
});