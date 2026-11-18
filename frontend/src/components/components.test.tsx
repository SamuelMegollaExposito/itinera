import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AuthProvider } from '@/auth/AuthContext';
import { BudgetView } from '@/components/budget/BudgetDashboard';
import { TripCard } from '@/components/trips/TripCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { budget, feedItem } from '@/test/fixtures';
import { ThemeProvider } from '@/theme/ThemeProvider';
import { MapPinOff } from 'lucide-react';

function wrap(children: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <ThemeProvider>
      <QueryClientProvider client={client}>
        <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <AuthProvider>{children}</AuthProvider>
        </MemoryRouter>
      </QueryClientProvider>
    </ThemeProvider>,
  );
}

describe('TripCard', () => {
  it('shows the key facts of a trip and links to it', () => {
    wrap(<TripCard trip={feedItem()} />);
    expect(screen.getByText('Three Days in Lisbon')).toBeInTheDocument();
    expect(screen.getByText('3 days')).toBeInTheDocument();
    expect(screen.getByText('Lisbon, Portugal')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open Three Days in Lisbon' })).toHaveAttribute(
      'href',
      '/trips/t1',
    );
    expect(screen.getByRole('button', { name: 'Like trip' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  it('credits the original author on forks', () => {
    wrap(
      <TripCard
        trip={feedItem({
          forkedFrom: { id: 't0', title: 'Original' },
          originalAuthor: {
            id: 'u2',
            username: 'kenji',
            displayName: 'Kenji Watanabe',
            avatarUrl: null,
          },
        })}
      />,
    );
    expect(screen.getByText('Fork')).toBeInTheDocument();
    expect(screen.getByText('Kenji Watanabe')).toBeInTheDocument();
  });
});

describe('BudgetView', () => {
  it('shows the status with a label (never colour alone) and the alerts', () => {
    wrap(<BudgetView budget={budget()} />);
    expect(screen.getByText('Near the limit')).toBeInTheDocument();
    expect(screen.getByText('You have used 96% of your budget.')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Budget used' })).toHaveAttribute(
      'aria-valuenow',
      '96',
    );
    expect(screen.getByRole('table')).toBeInTheDocument();
  });

  it('shows an empty state when nothing is planned', () => {
    wrap(
      <BudgetView
        budget={budget({
          totals: { estimated: 0, actual: 0, projected: 0, remaining: 1000, usedRatio: 0 },
        })}
      />,
    );
    expect(screen.getByText('No costs yet')).toBeInTheDocument();
  });
});

describe('EmptyState', () => {
  it('renders title, description and action', () => {
    render(
      <EmptyState
        icon={MapPinOff}
        title="Nothing here"
        description="Try again"
        action={<button>Go</button>}
      />,
    );
    expect(screen.getByRole('heading', { name: 'Nothing here' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Go' })).toBeInTheDocument();
  });
});
