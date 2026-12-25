import { useMemo } from 'react';
import { Link } from 'react-router';
import { Notated, San } from '@/chess/San';
import type { Fen } from '@/chess/types';
import { Alert } from '@/components/ui';
import { getLessonMeta } from '@/features/learn/lessonMeta';
import { themeName } from '@/features/puzzles/themes';
import { explainReviewedMove, MOTIF_HELP } from './commentary';
import type { ReviewSummary } from './gameReview';

/** What the review says about the move on the board, when it was not a good one. */
export function ReviewedMoveAlert({
  move,
  before,
  variantParam,
}: {
  move: ReviewSummary['moves'][number] | undefined;
  /** The position it was played from, to try again (null at the start of the game). */
  before: Fen | null;
  /** Added to links to Play, so a Chess960 position is played as one. */
  variantParam: string;
}) {
  if (!move || move.judgement === 'best' || move.judgement === 'good') return null;
  return (
    <Alert
      tone={
        move.judgement === 'blunder' ? 'danger' : move.judgement === 'mistake' ? 'warning' : 'info'
      }
    >
      <strong>
        <San san={move.san} />
      </strong>{' '}
      was {move.judgement === 'inaccuracy' ? 'an' : 'a'} {move.judgement}.
      {move.best ? (
        <>
          {' '}
          Better was{' '}
          <strong>
            <San san={move.best} />
          </strong>
          .
        </>
      ) : null}
      <MoveExplanation move={move} />
      {before ? (
        <>
          {' '}
          <Link
            to={`/play/computer?fen=${encodeURIComponent(before)}&color=${move.mover}${variantParam}`}
          >
            Retry from here vs the engine
          </Link>
        </>
      ) : null}
    </Alert>
  );
}

/**
 * Why a judged move was bad, in words, with the lesson and puzzle theme that
 * teach the motif. Empty when the review does not carry enough detail.
 */
function MoveExplanation({ move }: { move: ReviewSummary['moves'][number] }) {
  const explanation = useMemo(() => explainReviewedMove(move), [move]);
  if (!explanation) return null;
  const help = MOTIF_HELP[explanation.motif];
  const lesson = getLessonMeta(help.lesson);
  return (
    <span data-testid="move-explanation">
      {' '}
      <Notated text={explanation.text} />
      {lesson ? (
        <>
          {' '}
          <Link to={`/learn/${lesson.id}`}>Lesson: {lesson.title}</Link>
        </>
      ) : null}
      {help.theme ? (
        <>
          {' · '}
          <Link to={`/puzzles/themes?theme=${help.theme}`}>Practise: {themeName(help.theme)}</Link>
        </>
      ) : null}
    </span>
  );
}
