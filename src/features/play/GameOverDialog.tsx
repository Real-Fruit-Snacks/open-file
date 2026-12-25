import { Button, Dialog } from '@/components/ui';
import { ENGINE_LEVELS } from '@/engine/levels';
import { HUMAN_MAX_RATING } from '@/engine/maia/ratings';
import { describeDeviation } from './openingBook';
import type { UsePlayVsEngine } from './usePlayVsEngine';

/** The result, from the learner's side (between two players, by colour). */
function resultTitle(play: UsePlayVsEngine): string {
  const hotSeat = play.opponent === 'human';
  return hotSeat
    ? play.gameOver?.result === '1-0'
      ? 'White wins'
      : play.gameOver?.result === '0-1'
        ? 'Black wins'
        : 'Draw'
    : play.gameOver?.verdict === 'win'
      ? 'You won!'
      : play.gameOver?.verdict === 'loss'
        ? 'Game over'
        : 'Draw';
}

/** What to do about it: analyse the game, or try a stronger or a weaker opponent. */
function whatNext(play: UsePlayVsEngine): string {
  const hotSeat = play.opponent === 'human';
  const humanlike = play.opponent === 'humanlike';
  return hotSeat
    ? 'Analyze the game together to find the turning points.'
    : humanlike
      ? play.suggestedRating
        ? play.suggestedRating > play.humanRating
          ? `Two wins in a row — Maia ${play.suggestedRating} should give you a better fight.`
          : `Two losses in a row — try Maia ${play.suggestedRating}, then come back.`
        : play.gameOver?.verdict === 'loss'
          ? 'Tip: analyze the game to find the turning point.'
          : play.gameOver?.verdict === 'win' && play.humanRating < HUMAN_MAX_RATING
            ? 'Nicely done. Win again at this rating and we will suggest a stronger one.'
            : ''
      : play.suggestedLevel
        ? play.suggestedLevel.id > play.level.id
          ? `Two wins in a row — Level ${play.suggestedLevel.id} (${play.suggestedLevel.name}) should give you a better fight.`
          : `Two losses in a row — try Level ${play.suggestedLevel.id} (${play.suggestedLevel.name}) to work on fundamentals, then come back.`
        : play.gameOver?.verdict === 'loss'
          ? 'Tip: analyze the game to find the turning point.'
          : play.gameOver?.verdict === 'win' && play.level.id < ENGINE_LEVELS.length
            ? 'Nicely done. Win again at this level and we will suggest the next one.'
            : '';
}

/** The end of a game: the result, what the helpers did during it, and the ways on. */
export function GameOverDialog({
  play,
  open,
  onClose,
  onAnalyze,
  onNewGame,
  onPlayAgain,
}: {
  play: UsePlayVsEngine;
  open: boolean;
  onClose: () => void;
  onAnalyze: (selfReview?: boolean) => void;
  onNewGame: () => void;
  onPlayAgain: () => void;
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={resultTitle(play)}
      stackActions
      actions={
        <>
          <Button variant="ghost" onClick={onClose}>
            Show the board
          </Button>
          <Button onClick={() => onAnalyze()}>Analyze game</Button>
          <Button onClick={onNewGame}>New game</Button>
          <Button variant="primary" onClick={onPlayAgain} title="Same opponent, colour and clock">
            Play again
          </Button>
        </>
      }
    >
      <p>
        {play.gameOver ? (
          <>
            <strong>{play.gameOver.result}</strong>{' '}
            {play.gameOver.reason === 'time' ? 'on time' : `by ${play.gameOver.reason}`}.{' '}
            {play.coachInterventions > 0
              ? `The coach stepped in ${play.coachInterventions} time${play.coachInterventions === 1 ? '' : 's'}. `
              : ''}
            {play.blunderStops > 0 ? (
              <span data-testid="blunder-summary">
                {`The blunder check held back ${play.blunderStops} move${play.blunderStops === 1 ? '' : 's'}. `}
              </span>
            ) : null}
            {play.book ? (
              <span data-testid="book-summary">
                {play.book.status === 'deviated' && play.book.deviation
                  ? `${describeDeviation(play.book.deviation)} That move is back in your review queue. `
                  : `You followed the ${play.book.name} for ${Math.ceil((play.book.endedAtPly ?? 0) / 2)} moves. `}
              </span>
            ) : null}
            {whatNext(play)}
          </>
        ) : null}
      </p>
      {play.gameOver && play.game.position.history.length > 0 ? (
        <p className="small muted" style={{ margin: 0 }}>
          Before the engine has its say, find the turning points yourself:{' '}
          <Button size="sm" variant="ghost" onClick={() => onAnalyze(true)}>
            Analyze it yourself
          </Button>
        </p>
      ) : null}
    </Dialog>
  );
}
