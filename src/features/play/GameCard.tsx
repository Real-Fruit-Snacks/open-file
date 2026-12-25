import { Link } from 'react-router';
import { San } from '@/chess/San';
import { Button, Card, Spinner } from '@/components/ui';
import { useSettings } from '@/store/settings';
import type { BookInfo, UsePlayVsEngine } from './usePlayVsEngine';

/** The game in a line: who plays, on what clock and with which helpers. */
function describeGame(play: UsePlayVsEngine): string {
  const hotSeat = play.opponent === 'human';
  const humanlike = play.opponent === 'humanlike';
  const hasClock = play.timeControl.initialMs > 0;
  return hotSeat
    ? `Pass the device after each move${hasClock ? ` · ${play.timeControl.label}` : ''}.`
    : `${humanlike ? `Plays like a ${play.humanRating}-rated player.` : play.level.description} You play ${play.playerColor}${hasClock ? ` · ${play.timeControl.label}` : ''}${play.coach ? ' · Coach on' : ''}${play.blunderCheck ? ' · Blunder check on' : ''}.`;
}

/** Where the game stands in the practised repertoire. */
function bookStatus(book: BookInfo, playsOn: string): string {
  return book.status === 'in-book'
    ? `Book: ${book.name} — the opponent follows your repertoire.`
    : book.status === 'deviated'
      ? `Book: ${book.name} — you left it at move ${Math.ceil((book.deviation?.ply ?? 0) / 2)}; ${playsOn}.`
      : `Book: ${book.name} — out of book after move ${Math.ceil((book.endedAtPly ?? 0) / 2)}; ${playsOn}.`;
}

/** The game on the board: the opponent, its settings, and what the learner can do in it. */
export function GameCard({
  play,
  opponentName,
  playerTurn,
  customStart,
  onNewGame,
  onResign,
}: {
  play: UsePlayVsEngine;
  opponentName: string;
  /** The learner may move (or, between two players, someone may). */
  playerTurn: boolean;
  /** The game began from a position of its own. */
  customStart: boolean;
  onNewGame: () => void;
  onResign: () => void;
}) {
  const settings = useSettings();
  const position = play.game.position;
  const humanlike = play.opponent === 'humanlike';
  const chess960 = play.variant === 'chess960';
  /** Who takes over when a repertoire runs out. */
  const playsOn = humanlike ? 'Maia plays on' : 'the engine plays on';
  return (
    <Card>
      <div className="row row--between">
        <strong>{play.started ? opponentName : 'No game in progress'}</strong>
        {humanlike && play.started && play.humanStatus === 'loading' ? (
          <Spinner label="Loading the human-like opponent" />
        ) : play.engineStatus === 'loading' ? (
          <Spinner label="Loading engine" />
        ) : null}
      </div>
      {play.started && chess960 ? (
        <p className="small" style={{ margin: '4px 0 0' }} data-testid="play-variant">
          <strong>
            {play.chess960Position === null
              ? 'Chess960'
              : `Chess960 · position ${play.chess960Position}`}
          </strong>
        </p>
      ) : null}
      {play.started ? (
        <p className="small muted" style={{ margin: '4px 0 0' }}>
          {describeGame(play)}
          {play.book ? (
            <>
              {' '}
              <span data-testid="book-status">{bookStatus(play.book, playsOn)}</span>
            </>
          ) : null}
          {customStart ? (
            <>
              {' '}
              Custom starting position ·{' '}
              <Link
                to={`/analyze?fen=${encodeURIComponent(play.startFen)}${chess960 ? '&variant=chess960' : ''}`}
              >
                analyze it
              </Link>
              .
            </>
          ) : null}
        </p>
      ) : null}
      <div className="play__actions">
        <Button variant="primary" onClick={onNewGame}>
          New game
        </Button>
        <Button
          onClick={play.takeBack}
          disabled={!play.started || !!play.gameOver || position.history.length === 0}
        >
          Take back
        </Button>
        <Button
          onClick={play.hint}
          disabled={!playerTurn || play.hinting || play.engineStatus !== 'ready'}
          loading={play.hinting}
          title="Show the engine’s suggested move for you"
        >
          Hint
        </Button>
        <Button
          onClick={play.showThreat}
          disabled={
            !playerTurn || play.hinting || position.inCheck || play.engineStatus !== 'ready'
          }
          title="Show what your opponent is threatening to play"
        >
          Threat
        </Button>
        <Button onClick={play.flip}>Flip</Button>
        <Button
          onClick={() => settings.update({ playFocus: !settings.playFocus })}
          aria-pressed={settings.playFocus}
          title="Hide the header and navigation while a game is on"
          data-testid="focus-toggle"
        >
          Focus
        </Button>
        <Button variant="danger" onClick={onResign} disabled={!play.started || !!play.gameOver}>
          Resign
        </Button>
      </div>
      <p className="small muted play__hint" role="status" data-testid="hint-text">
        {play.hintMove ? (
          <>
            {play.hintMove.kind === 'hint' ? 'Suggested move: ' : 'Threat: '}
            <San san={play.hintMove.san} />
          </>
        ) : null}
      </p>
    </Card>
  );
}
