import { toast } from '@/components/ui/toastStore';
import { dueReviews } from '@/lib/puzzleReview';
import { useProgress } from '@/store/progress';
import type { PuzzleMode } from './modes';
import {
  dailyPuzzle,
  findPuzzleById,
  type Puzzle,
  PuzzleLoadError,
  selectPuzzle,
} from './puzzleService';
import { WOODPECKER_NEAR } from './woodpecker';

/** Due puzzles tried in turn when the first cannot be loaded (offline) or is gone. */
const REVIEW_TRIES = 5;

/** The learner's own puzzle that has waited longest, other than the one on the board. */
function nextOwnPuzzle(currentId: string | null): Puzzle | null {
  const state = useProgress.getState();
  const all = Object.values(state.ownPuzzles);
  const others = all.filter((p) => p.id !== currentId);
  const own = others.length > 0 ? others : all;
  if (own.length === 0) throw new Error('No puzzles from your games yet.');
  // Least recently attempted first (never attempted before everything else).
  const lastAttempt = new Map<string, number>();
  for (const a of state.attempts) {
    if (!lastAttempt.has(a.id)) lastAttempt.set(a.id, a.at);
  }
  own.sort((a, b) => (lastAttempt.get(a.id) ?? 0) - (lastAttempt.get(b.id) ?? 0));
  return own[0] ?? null;
}

/** The Woodpecker set's current puzzle; null when the set is through. */
async function nextWoodpeckerPuzzle(): Promise<Puzzle | null> {
  const set = useProgress.getState().woodpecker;
  const id = set?.current ? set.puzzleIds[set.current.index] : undefined;
  if (!set?.current || !id) return null;
  // The set's rating, not the puzzle's: its puzzles lie around it, in more than one band.
  const puzzle = await findPuzzleById(id, set.rating, { near: WOODPECKER_NEAR });
  if (!puzzle) {
    // The bundled set changed since the Woodpecker set was made: drop the puzzle
    // from the set without counting it as solved.
    useProgress.getState().skipWoodpeckerPuzzle(id);
    throw new Error('That puzzle is no longer in the bundled set — it was skipped.');
  }
  return puzzle;
}

/** The next puzzle due for review; null when none is. */
async function nextDuePuzzle(currentId: string | null): Promise<Puzzle | null> {
  const due = dueReviews(useProgress.getState().puzzleReviews, Date.now());
  // The card just shown goes last, so "Next" moves on while others are due.
  const ordered = [
    ...due.filter((c) => c.id !== currentId),
    ...due.filter((c) => c.id === currentId),
  ];
  if (ordered.length === 0) return null;
  // Offline, a due puzzle whose file is not stored is passed over for one that is.
  let unreachable: PuzzleLoadError | null = null;
  for (const card of ordered.slice(0, REVIEW_TRIES)) {
    let found: Puzzle | null;
    try {
      found = await findPuzzleById(card.id, card.rating);
    } catch (err) {
      if (!(err instanceof PuzzleLoadError)) throw err;
      unreachable ??= err;
      continue;
    }
    if (found) return found;
    // The bundled set changed since it was queued; drop it and move on.
    useProgress.getState().dismissReview(card.id);
    toast('A due puzzle is no longer in the bundled set — it was removed from the list.', {
      tone: 'info',
    });
  }
  if (unreachable) throw unreachable;
  if (dueReviews(useProgress.getState().puzzleReviews, Date.now()).length === 0) return null;
  throw new Error('Those due puzzles were no longer in the bundled set. Retry for the next.');
}

/**
 * The puzzle the trainer shows next, by its mode. Null when the mode's list has run out (nothing
 * due any more, or the Woodpecker set is through); an error says why there is none.
 */
export async function nextPuzzle({
  mode,
  theme,
  openings,
  puzzleId,
  ratingHint,
  day,
  currentId,
}: {
  mode: PuzzleMode;
  theme: string | null;
  openings: string[];
  /** One puzzle asked for by its id, whatever the mode. */
  puzzleId: string | null;
  ratingHint?: number;
  /** The day whose puzzle the daily mode shows. */
  day: string;
  /** The puzzle on the board, so "Next" moves on from it. */
  currentId: string | null;
}): Promise<Puzzle | null> {
  if (puzzleId) {
    const puzzle = await findPuzzleById(puzzleId, ratingHint);
    if (!puzzle) throw new Error(`Puzzle "${puzzleId}" is not in the bundled set.`);
    return puzzle;
  }
  if (mode === 'mine') return nextOwnPuzzle(currentId);
  if (mode === 'woodpecker') return nextWoodpeckerPuzzle();
  if (mode === 'review') return nextDuePuzzle(currentId);
  const state = useProgress.getState();
  const puzzle =
    mode === 'daily'
      ? await dailyPuzzle(day)
      : await selectPuzzle({
          rating: state.puzzleRating,
          seen: state.seen,
          themes: theme ? [theme] : undefined,
          openings: openings.length ? openings : undefined,
          excludeId: currentId,
        });
  if (!puzzle) {
    throw new Error(
      openings[0]
        ? 'No puzzles from that opening yet. Try another.'
        : 'No puzzles matched. Try another theme.',
    );
  }
  return puzzle;
}
