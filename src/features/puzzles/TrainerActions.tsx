import { Button, Kbd, LinkButton } from '@/components/ui';
import type { UsePuzzleTrainer } from './usePuzzleTrainer';

/** The buttons under the puzzle: what can be done at each point of a solve. */
export function TrainerActions({
  trainer,
  shortcutsOn,
  single,
  onNext,
}: {
  trainer: UsePuzzleTrainer;
  shortcutsOn: boolean;
  /** One puzzle by itself (today's, or one asked for by its id): there is no next. */
  single: boolean;
  onNext: () => void;
}) {
  return (
    <div className="puzzle-actions">
      {trainer.phase === 'solving' ||
      trainer.phase === 'checking' ||
      trainer.phase === 'replying' ? (
        <>
          <Button onClick={trainer.hint} disabled={trainer.phase !== 'solving'}>
            {trainer.hintLevel === 0
              ? 'Hint'
              : trainer.hintLevel === 1
                ? 'Show move'
                : 'Hint shown'}{' '}
            {shortcutsOn ? <Kbd>H</Kbd> : null}
          </Button>
          <Button
            variant="ghost"
            onClick={trainer.showSolution}
            disabled={trainer.phase === 'checking'}
          >
            Solution {shortcutsOn ? <Kbd>S</Kbd> : null}
          </Button>
        </>
      ) : null}
      {trainer.phase === 'failed' ? (
        <>
          <Button variant="primary" onClick={trainer.retry}>
            Try again
          </Button>
          <Button onClick={trainer.showSolution}>Show solution</Button>
          {!single ? (
            <Button variant="ghost" onClick={onNext}>
              Skip {shortcutsOn ? <Kbd>N</Kbd> : null}
            </Button>
          ) : null}
        </>
      ) : null}
      {trainer.phase === 'solved' && !single ? (
        <Button variant="primary" onClick={onNext} autoFocus>
          Next puzzle {shortcutsOn ? <Kbd>N</Kbd> : null}
        </Button>
      ) : null}
      {trainer.phase === 'solved' ? (
        <LinkButton
          variant="ghost"
          to={`/play/computer?fen=${encodeURIComponent(trainer.position.fen)}&color=${trainer.solverColor}`}
          title="Continue the game from here against the engine"
        >
          Play it out
        </LinkButton>
      ) : null}
      {trainer.phase === 'solved' && single ? (
        <LinkButton variant="primary" to="/puzzles">
          Keep training
        </LinkButton>
      ) : null}
    </div>
  );
}
