import { useMemo } from 'react';
import { hasCastlingRights } from '@/chess/chess960';
import { Notated, San } from '@/chess/San';
import type { LongColor } from '@/chess/types';
import { Button, Icon } from '@/components/ui';
import { toast } from '@/components/ui/toastStore';
import { missedThreatsNote, ownThreatsFromReview } from '@/features/drills/threats';
import {
  type MainLine,
  ownPuzzleFromMoment,
  type OwnPuzzleMeta,
  ownPuzzlesFromReview,
} from '@/features/puzzles/ownPuzzles';
import { useProgress } from '@/store/progress';
import { explainReviewedMove } from './commentary';
import { keyMoments, type ReviewSummary } from './gameReview';

/** The review's turning points: jump to one, or keep it as a puzzle or a threat to drill. */
export function KeyMoments({
  chess960,
  review: fullReview,
  currentPly,
  onSelect,
  startMoveNumber,
  startsWithBlack,
  line,
  meta,
  learnerSide,
}: {
  /**
   * A Chess960 game: the puzzles and the threat drill play by standard chess, which agrees
   * with Chess960 once nobody can castle any more, so only such moments go there.
   */
  chess960: boolean;
  review: ReviewSummary;
  currentPly: number;
  onSelect: (ply: number) => void;
  startMoveNumber: number;
  startsWithBlack: boolean;
  line: MainLine;
  meta: OwnPuzzleMeta;
  /** The side the learner played, when known: only their moves' missed threats count then. */
  learnerSide: LongColor | null;
}) {
  const ownPuzzles = useProgress((s) => s.ownPuzzles);
  const addOwnPuzzles = useProgress((s) => s.addOwnPuzzles);
  const ownThreats = useProgress((s) => s.ownThreats);
  const addOwnThreats = useProgress((s) => s.addOwnThreats);
  const moments = keyMoments(fullReview);
  // The moments the drills can take: in a Chess960 game, those where nobody can castle any more
  // (from the move before on, which sets a puzzle up).
  const review = useMemo(
    () =>
      chess960
        ? {
            ...fullReview,
            moves: fullReview.moves.filter(
              (m) => !hasCastlingRights(line.fens[Math.max(0, m.ply - 2)] ?? m.fen),
            ),
          }
        : fullReview,
    [chess960, fullReview, line],
  );
  const threats = useMemo(
    () => ownThreatsFromReview(review, meta, learnerSide ?? 'both'),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [review, meta.title, meta.url, meta.rating, learnerSide],
  );
  const newThreats = threats.filter((t) => !ownThreats[t.id]);
  const addThreats = () => {
    const added = addOwnThreats(newThreats);
    toast(
      added
        ? `Added ${added} threat${added === 1 ? '' : 's'} to the drill — Drills → What’s the threat?`
        : 'Those threats are already in the drill.',
      { tone: added ? 'success' : 'info' },
    );
  };
  const candidates = useMemo(
    () => ownPuzzlesFromReview(line, review, meta, { includeInaccuracies: true }),
    // meta is rebuilt on every render by the caller; its fields are what matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [line, review, meta.title, meta.url, meta.rating],
  );
  const newCandidates = candidates.filter((p) => !ownPuzzles[p.id]);
  if (moments.length === 0) {
    return (
      <p className="small muted" style={{ margin: '8px 0 0' }}>
        No mistakes found along the main line — nicely played.
      </p>
    );
  }
  const label = (ply: number) => {
    const index = ply - 1 + (startsWithBlack ? 1 : 0);
    return `${startMoveNumber + Math.floor(index / 2)}${index % 2 === 0 ? '.' : '…'}`;
  };
  const addOne = (ply: number) => {
    const moment = review.moves.find((m) => m.ply === ply);
    const puzzle = moment ? ownPuzzleFromMoment(line, moment, meta) : null;
    if (!puzzle) {
      toast('That moment cannot become a puzzle (no better move to find).', { tone: 'warning' });
      return;
    }
    const added = addOwnPuzzles([puzzle]);
    toast(
      added ? 'Added to My puzzles — find it under Puzzles → Mine.' : 'Already in My puzzles.',
      { tone: added ? 'success' : 'info' },
    );
  };
  const addAll = () => {
    const added = addOwnPuzzles(newCandidates);
    toast(
      added
        ? `Added ${added} puzzle${added === 1 ? '' : 's'} from this game — Puzzles → Mine.`
        : 'Every mistake of this game is already in My puzzles.',
      { tone: added ? 'success' : 'info' },
    );
  };
  return (
    <div style={{ marginTop: 8 }}>
      <div className="row row--between">
        <p className="small muted" style={{ margin: 0 }}>
          Key moments — click to jump there:
        </p>
        {candidates.length > 0 ? (
          <Button size="sm" onClick={addAll} disabled={newCandidates.length === 0}>
            {newCandidates.length === 0
              ? 'All saved as puzzles'
              : `Add ${newCandidates.length} as puzzle${newCandidates.length === 1 ? '' : 's'}`}
          </Button>
        ) : null}
      </div>
      <ol role="list" className="moments">
        {moments.map((m) => {
          const moment = fullReview.moves.find((r) => r.ply === m.ply);
          const drillable = review.moves.find((r) => r.ply === m.ply);
          const puzzle = drillable ? ownPuzzleFromMoment(line, drillable, meta) : null;
          const saved = puzzle ? !!ownPuzzles[puzzle.id] : false;
          return (
            <li key={m.ply} className="moments__row">
              <button
                type="button"
                className="moments__item"
                onClick={() => onSelect(m.ply)}
                aria-current={currentPly === m.ply ? 'true' : undefined}
              >
                <span className={`moments__move moments__move--${m.judgement ?? 'good'}`}>
                  {label(m.ply)} <San san={m.san} />
                </span>
                <span className="small">
                  {m.judgement === 'inaccuracy' ? 'an inaccuracy' : `a ${m.judgement}`} by {m.mover}
                  {m.best ? (
                    <>
                      {' — better was '}
                      <San san={m.best} />
                    </>
                  ) : null}
                </span>
                <span className="small faint">−{Math.round(m.loss * 100)}%</span>
                {moment ? (
                  <span className="small moments__why" data-testid="moment-why">
                    <Notated text={explainReviewedMove(moment)?.text ?? ''} />
                  </span>
                ) : null}
              </button>
              {puzzle ? (
                <Button
                  size="sm"
                  variant="ghost"
                  icon
                  aria-label={saved ? 'Saved as a puzzle' : 'Add to my puzzles'}
                  title={saved ? 'Saved as a puzzle' : 'Add to my puzzles'}
                  disabled={saved}
                  onClick={() => addOne(m.ply)}
                >
                  <Icon name={saved ? 'check' : 'plus'} size={14} />
                </Button>
              ) : null}
            </li>
          );
        })}
      </ol>
      {threats.length > 0 ? (
        <div className="row row--between" style={{ marginTop: 8 }} data-testid="missed-threats">
          <p className="small muted" style={{ margin: 0 }}>
            {missedThreatsNote(threats, 'game')}
          </p>
          <Button size="sm" onClick={addThreats} disabled={newThreats.length === 0}>
            {newThreats.length === 0
              ? 'In the threat drill'
              : `Add ${newThreats.length} to the threat drill`}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
