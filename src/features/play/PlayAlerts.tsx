import { Link } from 'react-router';
import { PIECE_NAMES } from '@/chess/blunderCheck';
import { Notated, San } from '@/chess/San';
import { Alert, Button } from '@/components/ui';
import { MOTIF_HELP } from '@/features/analyze/commentary';
import { getLessonMeta } from '@/features/learn/lessonMeta';
import { describeDeviation } from './openingBook';
import type { UsePlayVsEngine } from './usePlayVsEngine';

/**
 * The pause alerts (blunder check, repertoire, coach) and the coach's "checking" line. Beside
 * the board on wide screens; under it when the panel is stacked below, where they would
 * otherwise sit out of sight just when the move snaps back.
 */
export function PauseAlerts({ play }: { play: UsePlayVsEngine }) {
  return (
    <>
      {play.blunderAlert ? <BlunderCheckAlert play={play} /> : null}
      {play.bookAlert ? (
        <Alert tone="warning" role="alert">
          <div data-testid="book-alert">
            <strong>Repertoire:</strong> {describeDeviation(play.bookAlert)}{' '}
            <Link to={`/openings/${play.book?.repertoireId ?? ''}`}>Review the line</Link>
            <div className="row" style={{ marginTop: 8 }}>
              <Button size="sm" variant="primary" onClick={play.bookTakeBack}>
                Take it back
              </Button>
              <Button size="sm" onClick={play.bookPlayOn}>
                Play on
              </Button>
            </div>
          </div>
        </Alert>
      ) : null}
      {play.coachAlert ? (
        <Alert
          tone={play.coachAlert.verdict.judgement === 'blunder' ? 'danger' : 'warning'}
          role="alert"
        >
          <div data-testid="coach-alert">
            <strong>Coach:</strong> <San san={play.coachAlert.san} /> was{' '}
            {play.coachAlert.verdict.judgement === 'blunder' ? 'a blunder' : 'a mistake'}.
            {play.coachAlert.verdict.explanation ? (
              <>
                {' '}
                <Notated text={play.coachAlert.verdict.explanation.text} />
                {(() => {
                  const help = MOTIF_HELP[play.coachAlert.verdict.explanation.motif];
                  const lesson = getLessonMeta(help.lesson);
                  return lesson ? (
                    <>
                      {' '}
                      <Link to={`/learn/${lesson.id}`}>Lesson: {lesson.title}</Link>
                    </>
                  ) : null;
                })()}
              </>
            ) : null}
            <div className="row" style={{ marginTop: 8 }}>
              <Button size="sm" variant="primary" onClick={play.coachTakeBack}>
                Take it back
              </Button>
              <Button size="sm" onClick={play.coachPlayOn}>
                Play on
              </Button>
            </div>
          </div>
        </Alert>
      ) : play.coachChecking ? (
        <p className="small muted" role="status" data-testid="coach-checking">
          Coach is checking your move…
        </p>
      ) : null}
    </>
  );
}

/** The blunder check's question, with the move it held back and the way on. */
function BlunderCheckAlert({ play }: { play: UsePlayVsEngine }) {
  const alert = play.blunderAlert;
  if (!alert) return null;
  const { kind, move, reply, captured } = alert.warning;
  return (
    <Alert tone="warning" role="alert">
      <div data-testid="blunder-alert">
        <strong>Checks, captures, threats?</strong> Before you play <San san={move.san} />:{' '}
        {alert.revealed ? (
          kind === 'mate' ? (
            <>
              <San san={reply.san} /> mates.
            </>
          ) : (
            <>
              <San san={reply.san} />{' '}
              {captured ? `takes your ${PIECE_NAMES[captured]}` : 'wins material'}
              {alert.warning.loss > 0
                ? `, and you end up ${alert.warning.loss} pawn${alert.warning.loss === 1 ? '' : 's'} down`
                : ''}
              .
            </>
          )
        ) : kind === 'mate' ? (
          'one of your opponent’s answers is mate.'
        ) : (
          'one of your opponent’s answers wins material.'
        )}
        <div className="row" style={{ marginTop: 8 }}>
          <Button size="sm" variant="primary" onClick={play.blunderLookAgain}>
            Look again
          </Button>
          {alert.revealed ? null : (
            <Button size="sm" onClick={play.blunderShowMe}>
              Show me
            </Button>
          )}
          <Button size="sm" variant="ghost" onClick={play.blunderPlayAnyway}>
            Play it anyway
          </Button>
        </div>
      </div>
    </Alert>
  );
}
