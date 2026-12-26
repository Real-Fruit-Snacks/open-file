import { act, render, screen } from '@testing-library/react';
import { Chess, SQUARES } from 'chess.js';
import { Suspense } from 'react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { isDarkSquare } from '@/components/board/keyboard';
import { useProgress } from '@/store/progress';
import HomePage from './HomePage';

const pristine = useProgress.getState();
beforeEach(() => useProgress.setState(pristine, true));

const open = () =>
  render(
    <MemoryRouter>
      <HomePage />
    </MemoryRouter>,
  );

describe('the home page', () => {
  it('greets a newcomer with the Italian Game, every piece and square as on a real board', () => {
    open();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Learn chess');
    expect(screen.queryByTestId('home-today')).not.toBeInTheDocument();

    const link = screen.getByRole('link', { name: /^Explore the Italian Game/ });
    const fen = new URL(link.getAttribute('href') ?? '', 'http://x').searchParams.get('fen');
    const chess = new Chess(fen ?? '');
    const names = { k: 'king', q: 'queen', b: 'bishop', n: 'knight', r: 'rook', p: 'pawn' };
    const board = screen.getByTestId('hero-board');
    expect(board.children).toHaveLength(64);
    for (const square of SQUARES) {
      const drawn = board.querySelector(`[data-square="${square}"]`);
      const man = chess.get(square);
      expect(drawn?.classList.contains('miniboard__sq--dark'), square).toBe(isDarkSquare(square));
      expect(drawn?.firstElementChild?.className ?? null, square).toBe(
        man ? `${names[man.type]} ${man.color === 'w' ? 'white' : 'black'}` : null,
      );
    }
  });

  it('gives someone who has started their day first', async () => {
    useProgress.setState({ onboarded: true });
    open();
    expect(await screen.findByRole('heading', { name: 'Today' })).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Today’s plan' })).toBeInTheDocument();
    expect(screen.queryByTestId('hero-board')).not.toBeInTheDocument();
  });

  it('keeps the introduction until the plan has loaded when progress arrives while it is open', async () => {
    // A fresh copy of the page: another test has loaded the plan already.
    vi.resetModules();
    let loaded = (): void => undefined;
    const loading = new Promise<void>((resolve) => (loaded = resolve));
    vi.doMock('./TodayCard', async (original) => {
      await loading;
      return original();
    });
    const { useProgress: progress } = await import('@/store/progress');
    const { default: Page } = await import('./HomePage');
    render(
      <MemoryRouter>
        <Suspense fallback={<p>Loading the page</p>}>
          <Page />
        </Suspense>
      </MemoryRouter>,
    );
    act(() => {
      progress.setState({ onboarded: true });
    });
    expect(screen.getByTestId('hero-board')).toBeVisible();
    expect(screen.queryByText('Loading the page')).not.toBeInTheDocument();

    loaded();
    expect(await screen.findByRole('heading', { name: 'Today' })).toBeInTheDocument();
    expect(screen.queryByTestId('hero-board')).not.toBeInTheDocument();
    vi.doUnmock('./TodayCard');
  });
});
