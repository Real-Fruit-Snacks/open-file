import { useEffect, useRef, useState } from 'react';
import { Link, useBlocker, useNavigate, useSearchParams } from 'react-router';
import { Board } from '@/components/board/Board';
import { PromotionPicker } from '@/components/board/PromotionPicker';
import { ClockDisplay } from '@/components/chess/ClockDisplay';
import { MoveInput } from '@/components/chess/MoveInput';
import { MoveList } from '@/components/chess/MoveList';
import { PlayerBar } from '@/components/chess/PlayerBar';
import { Alert, Button, Card, ConfirmDialog } from '@/components/ui';
import { useFocusBoardAfterSetup } from '@/components/setup/useFocusBoardAfterSetup';
import { toast } from '@/components/ui/toastStore';
import { START_FEN } from '@/chess/helpers';
import type { LongColor } from '@/chess/types';
import { EngineCrashedError } from '@/engine/EngineClient';
import { getTimeControl } from '@/lib/clock';
import { siteConfig } from '@/site.config';
import { useSettings } from '@/store/settings';
import { LadderCard } from './LadderCard';
import { canFollowBook } from './openingBook';
import { usePlayVsEngine } from './usePlayVsEngine';
import { GameCard } from './GameCard';
import { GameOverDialog } from './GameOverDialog';
import { NewGameSetup } from './NewGameSetup';
import { PauseAlerts } from './PlayAlerts';
import { useNewGame } from './useNewGame';
import './play.css';
import { useFocus } from '@/app/focus';
import { handOffToAnalysis } from '@/lib/handoff';
import { useStackedLayout } from '@/lib/useStackedLayout';

/** How long a blindfold "peek" shows the pieces. */
const PEEK_MS = 2000;

/** An error message as the end of a sentence the page writes itself (one full stop, not two). */
function reasonOf(message: string | null): string {
  return (message ?? 'unknown error').trim().replace(/\.+$/, '');
}

export default function PlayPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const settings = useSettings();
  const play = usePlayVsEngine();
  const stacked = useStackedLayout();
  const newGame = useNewGame(searchParams);
  // The new game screen: up until the first game, and again after "New game".
  const [setupOpen, setSetupOpen] = useState(true);
  /** The screen takes the focus when "New game" opens it (not on arriving at the page). */
  const [setupFocus, setSetupFocus] = useState(false);
  const boardColRef = useRef<HTMLDivElement>(null);
  // Focus mode: the shell drops its header and navigation while a game is on.
  const setFocus = useFocus((s) => s.set);
  const focusOn = settings.playFocus && play.started && !play.gameOver;
  useEffect(() => {
    setFocus(focusOn);
    return () => setFocus(false);
  }, [focusOn, setFocus]);
  const [confirmResign, setConfirmResign] = useState(false);
  // The result dialog is dismissed for one result at a time, so the next game's result opens it
  // again (a dialog closed by a new game fires its close event after the game has restarted).
  const [dismissedResult, setDismissedResult] = useState<typeof play.gameOver>(null);
  const resultOpen = !!play.gameOver && dismissedResult !== play.gameOver;
  const dismissResult = () => setDismissedResult(play.gameOver);
  // Blindfold: the pieces are hidden; "Peek" shows them for a moment. The board is revealed once
  // the game is over so the result can be reviewed.
  const [peeking, setPeeking] = useState(false);
  const [peeks, setPeeks] = useState(0);
  const blindfold = settings.playBlindfold && play.started && !play.gameOver;

  useEffect(() => {
    document.title = `Play the computer · ${siteConfig.name}`;
  }, []);

  // Leaving a game in progress ends it: the app asks first (a reload asks through the browser).
  const inProgress = play.started && !play.gameOver && play.game.position.history.length > 0;
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      inProgress && currentLocation.pathname !== nextLocation.pathname,
  );
  useEffect(() => {
    if (blocker.state === 'blocked' && !inProgress) blocker.proceed();
  }, [blocker, inProgress]);
  useEffect(() => {
    if (!inProgress) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      // Older browsers need a value to show their prompt.
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [inProgress]);

  // Clear the hand-off from the URL so a reload starts a normal game.
  useEffect(() => {
    if (
      searchParams.has('fen') ||
      searchParams.has('color') ||
      searchParams.has('level') ||
      searchParams.has('book') ||
      searchParams.has('opponent') ||
      searchParams.has('variant')
    ) {
      setSearchParams({}, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once on mount
  }, []);

  const { game, position } = { game: play.game, position: play.game.position };
  const hotSeat = play.opponent === 'human';
  const humanlike = play.opponent === 'humanlike';
  const engineName = humanlike ? `Maia · ${play.humanRating}` : `Stockfish · ${play.level.name}`;
  const opponentName = hotSeat ? 'Two players' : engineName;
  const topColor: LongColor = play.orientation === 'white' ? 'black' : 'white';
  const bottomColor: LongColor = play.orientation;
  const nameFor = (c: LongColor) =>
    hotSeat ? (c === 'white' ? 'White' : 'Black') : c === play.playerColor ? 'You' : engineName;
  const hasClock = play.timeControl.initialMs > 0;
  const clockFor = (c: LongColor) =>
    hasClock && play.started ? (
      <ClockDisplay ms={play.clock[c]} running={play.clock.running === c && !play.gameOver} />
    ) : null;

  /** The last game's settings, so "Play again" can repeat them without the new game screen. */
  const lastSetupRef = useRef<Parameters<typeof play.start>[0] | null>(null);

  const launch = (setup: Parameters<typeof play.start>[0], drawnStart = false) => {
    // "Play again" draws a new Chess960 start, as each game does; a position handed over stays.
    lastSetupRef.current = drawnStart ? { ...setup, fen: undefined } : setup;
    play.start(setup);
    // Only games set up here become the Play defaults (arcade games go through the hook too).
    settings.update({
      playLevel: setup.levelId,
      playColor: setup.color,
      playTimeControl: setup.timeControlId,
      playOpponent: setup.opponent ?? 'engine',
      ...(setup.opponent === 'humanlike' && setup.humanRating !== undefined
        ? { playHumanRating: setup.humanRating }
        : {}),
    });
    setSetupOpen(false);
    setPeeks(0);
    setPeeking(false);
  };

  const startGame = () => {
    // Opening practice, the coach and the blunder check are standard chess only (the dialog
    // shows them off for Chess960); so is Maia, whom the dialog does not offer then.
    const book = newGame.bookApplies ? (newGame.bookChoice ?? undefined) : undefined;
    if (book && !canFollowBook(book.pgn)) {
      toast(`“${book.name}” could not be read. Open it from Openings to copy or delete it.`, {
        tone: 'warning',
      });
      return;
    }
    const drawnStart = newGame.chess960 && !newGame.startFrom;
    launch(
      {
        color: newGame.color,
        levelId: newGame.levelId,
        timeControlId: newGame.timeControlId,
        fen: newGame.startFrom ?? (drawnStart ? newGame.drawn.fen : undefined),
        opponent:
          newGame.chess960 && newGame.opponent === 'humanlike' ? 'engine' : newGame.opponent,
        humanRating: newGame.humanRating,
        autoFlip: newGame.opponent === 'human' && newGame.autoFlip,
        coach: settings.playCoach && !newGame.chess960,
        blunderCheck: settings.playBlunderCheck && !newGame.chess960,
        book,
        variant: newGame.variant,
      },
      drawnStart,
    );
    // A position handed over says nothing about the next game's kind.
    if (!newGame.startFrom) settings.update({ playVariant: newGame.variant });
  };

  /** Play again: the same settings as the last game, straight away. */
  const playAgain = () => {
    const last = lastSetupRef.current;
    if (!last) {
      openSetup();
      return;
    }
    launch({ ...last, coach: settings.playCoach, blunderCheck: settings.playBlunderCheck });
  };

  const peek = () => {
    setPeeks((n) => n + 1);
    setPeeking(true);
    window.setTimeout(() => setPeeking(false), PEEK_MS);
  };
  const chess960 = play.variant === 'chess960';
  // A Chess960 game from one of its 960 starts is no custom position.
  const customStart =
    play.started && (chess960 ? play.chess960Position === null : play.startFen !== START_FEN);

  const openSetup = () => {
    dismissResult();
    newGame.drawAgain();
    setSetupFocus(true);
    setSetupOpen(true);
  };

  /** Back to the game on the board, as it was. */
  const closeSetup = () => {
    setSetupOpen(false);
  };

  useFocusBoardAfterSetup(setupOpen, boardColRef);

  /** A ladder game: the next rung, from the initial position, with the usual settings. */
  const playLadder = (nextLevelId: number) => {
    newGame.setLevelId(nextLevelId);
    newGame.setStartFrom(null);
    newGame.setOpponent('engine');
    newGame.setBookId('');
    launch({
      color: newGame.color,
      levelId: nextLevelId,
      timeControlId: newGame.timeControlId,
      opponent: 'engine',
      autoFlip: false,
      coach: settings.playCoach,
      blunderCheck: settings.playBlunderCheck,
      source: 'ladder',
      event: `Engine ladder · Level ${nextLevelId}`,
    });
  };

  const analyze = (selfReview = false) => {
    // Analysis opens from the learner's side (between two players, as the board faces now).
    const orientation = play.opponent === 'human' ? play.orientation : play.playerColor;
    void navigate(handOffToAnalysis(play.pgn(), { orientation, selfReview }));
  };

  const copyPgn = async () => {
    try {
      await navigator.clipboard.writeText(play.pgn());
      toast('PGN copied to clipboard.');
    } catch {
      toast('Could not access the clipboard.', { tone: 'warning' });
    }
  };

  const playerTurn =
    play.started &&
    !play.gameOver &&
    !play.thinking &&
    (hotSeat || position.turn === play.playerColor);
  const movableColor = playerTurn ? (hotSeat ? position.turn : play.playerColor) : undefined;

  const setupClock = getTimeControl(newGame.timeControlId);
  const previewClock =
    setupClock.initialMs > 0 ? <ClockDisplay ms={setupClock.initialMs} running={false} /> : null;
  // On the board: the preview while the setup is up, the game otherwise.
  const boardTop: LongColor = setupOpen
    ? newGame.preview.side === 'white'
      ? 'black'
      : 'white'
    : topColor;
  const boardBottom: LongColor = setupOpen ? newGame.preview.side : bottomColor;

  return (
    <div>
      <div className="page-header page-header--lean">
        <p className="card__eyebrow">
          <Link to="/play">Play</Link> / Computer
        </p>
        <h1>Play the computer</h1>
        <p>
          Eight engine levels, from “just learned the rules” to master; a human-like opponent at any
          rating from 600 to 2600; or two players at one device. Standard chess or Chess960, with or
          without a clock — take back moves, ask for hints, or play blindfold.
        </p>
      </div>

      {play.engineStatus === 'error' ? (
        <Alert tone="danger" role="alert">
          {play.engineError instanceof EngineCrashedError
            ? 'The engine stopped responding. Retry starts a fresh one and the game carries on.'
            : `The engine could not start: ${play.engineError?.message ?? 'unknown error'}.`}{' '}
          <Button size="sm" onClick={() => void play.retryEngine()}>
            Retry
          </Button>
        </Alert>
      ) : null}

      {humanlike && play.started && (play.humanStatus === 'failed' || play.humanMoveError) ? (
        <Alert tone="danger" role="alert">
          <span data-testid="human-failed">
            {play.humanStatus === 'failed'
              ? `The human-like opponent could not run: ${reasonOf(play.humanError)}.`
              : `The human-like opponent could not choose a move: ${reasonOf(play.humanMoveError)}.`}
          </span>{' '}
          <Button size="sm" onClick={play.retryHuman}>
            Retry
          </Button>
        </Alert>
      ) : null}

      <div className={setupOpen ? 'trainer trainer--setup' : 'trainer'}>
        <div className="play__boardcol" ref={boardColRef}>
          <PlayerBar
            name={setupOpen ? newGame.preview.nameFor(boardTop) : nameFor(topColor)}
            color={boardTop}
            fen={setupOpen ? newGame.preview.fen : position.fen}
            thinking={!setupOpen && play.thinking && topColor !== play.playerColor}
            extra={setupOpen ? previewClock : clockFor(topColor)}
            showMaterial={!setupOpen && !customStart}
          />
          <div className="trainer__board">
            {setupOpen ? (
              <Board
                fen={newGame.preview.fen}
                orientation={newGame.preview.side}
                viewOnly
                chess960={newGame.chess960}
                ariaLabel={`The new game's starting position, ${newGame.preview.side === 'white' ? 'White' : 'Black'} at the bottom`}
              />
            ) : (
              <Board
                fen={position.fen}
                orientation={play.orientation}
                turnColor={position.turn}
                movableColor={movableColor}
                dests={playerTurn ? position.dests : new Map()}
                chess960={chess960}
                lastMove={position.lastMove}
                check={position.inCheck}
                autoShapes={play.hintShapes}
                onMove={(from, to) => play.playerMove(from, to)}
                ariaLabel={`Game board, ${position.turn} to move`}
                className={blindfold && !peeking ? 'board--blindfold' : undefined}
              />
            )}
            {!setupOpen && game.pendingPromotion ? (
              <PromotionPicker
                color={game.pendingPromotion.color}
                onSelect={play.resolvePromotion}
              />
            ) : null}
          </div>
          <PlayerBar
            name={setupOpen ? newGame.preview.nameFor(boardBottom) : nameFor(bottomColor)}
            color={boardBottom}
            fen={setupOpen ? newGame.preview.fen : position.fen}
            thinking={!setupOpen && play.thinking && bottomColor !== play.playerColor}
            extra={setupOpen ? previewClock : clockFor(bottomColor)}
            showMaterial={!setupOpen && !customStart}
          />
          {!setupOpen && blindfold ? (
            <div className="row row--between" data-testid="blindfold-bar">
              <span className="small muted">
                Blindfold · {peeks} peek{peeks === 1 ? '' : 's'}
              </span>
              <Button size="sm" onClick={peek} disabled={peeking}>
                {peeking ? 'Peeking…' : 'Peek'}
              </Button>
            </div>
          ) : null}
          {!setupOpen && settings.moveInput && play.started ? (
            <MoveInput onMove={play.playerNotation} disabled={!playerTurn} keepFocus />
          ) : null}
          {!setupOpen &&
          stacked &&
          (play.blunderAlert || play.bookAlert || play.coachAlert || play.coachChecking) ? (
            <div className="stack play__alerts">
              <PauseAlerts play={play} />
            </div>
          ) : null}
        </div>

        <aside className="trainer__panel stack">
          {setupOpen ? (
            <>
              <NewGameSetup
                play={play}
                newGame={newGame}
                focusOnMount={setupFocus}
                onStart={startGame}
                onBack={closeSetup}
              />
              <LadderCard onPlay={playLadder} />
            </>
          ) : (
            <>
              <GameCard
                play={play}
                opponentName={opponentName}
                playerTurn={playerTurn}
                customStart={customStart}
                onNewGame={openSetup}
                onResign={() => setConfirmResign(true)}
              />

              {stacked ? null : <PauseAlerts play={play} />}

              {!play.started || play.gameOver ? <LadderCard onPlay={playLadder} /> : null}

              <Card>
                <MoveList
                  moves={position.history}
                  currentPly={position.history.length}
                  startsWithBlack={play.startFen.split(' ')[1] === 'b'}
                  startMoveNumber={Number(play.startFen.split(' ')[5] ?? 1)}
                />
                <div className="row" style={{ marginTop: 12 }}>
                  <Button
                    size="sm"
                    onClick={() => void copyPgn()}
                    disabled={position.history.length === 0}
                  >
                    Copy PGN
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => analyze()}
                    disabled={position.history.length === 0}
                  >
                    Analyze game
                  </Button>
                </div>
              </Card>
            </>
          )}
        </aside>
      </div>

      {/* Leaving mid-game */}
      <ConfirmDialog
        open={blocker.state === 'blocked'}
        title="Leave this game?"
        cancelLabel="Keep playing"
        confirmLabel="Leave"
        danger
        onConfirm={() => {
          if (blocker.state === 'blocked') blocker.proceed();
        }}
        onClose={() => {
          if (blocker.state === 'blocked') blocker.reset();
        }}
      >
        <p className="muted">The game in progress ends when you leave this page.</p>
      </ConfirmDialog>

      {/* Resign confirmation */}
      <ConfirmDialog
        open={confirmResign}
        title="Resign this game?"
        cancelLabel="Keep playing"
        confirmLabel="Resign"
        danger
        onConfirm={play.resign}
        onClose={() => setConfirmResign(false)}
      >
        <p className="muted">
          {hotSeat
            ? `${position.turn === 'white' ? 'White' : 'Black'} (the side to move) resigns.`
            : 'The game will be recorded as a loss.'}
        </p>
      </ConfirmDialog>

      {/* Game over */}
      <GameOverDialog
        play={play}
        open={resultOpen}
        onClose={dismissResult}
        onAnalyze={analyze}
        onNewGame={openSetup}
        onPlayAgain={playAgain}
      />
    </div>
  );
}
