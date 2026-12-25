import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router';
import { MoveInput } from '@/components/chess/MoveInput';
import { TreeMoveList, TreeNavigation } from '@/components/chess/TreeMoveList';
import { Alert, Badge, Button, Card, ConfirmDialog, Dialog, LinkButton } from '@/components/ui';
import { toast } from '@/components/ui/toastStore';
import type { LongColor, Uci } from '@/chess/types';
import { buildShareFragment, readShareFragment, SHARE_LINK_WARN_CHARS } from '@/lib/shareLink';
import { safeSourceUrl } from '@/lib/gameImport';
import { displayOpeningName } from '@/lib/openings';
import { siteConfig } from '@/site.config';
import { useSettings } from '@/store/settings';
import { clearHandoff, readHandoff } from '@/lib/handoff';
import { gameTitle, type MainLine } from '@/features/puzzles/ownPuzzles';
import { useProgress } from '@/store/progress';
import { BoardEditor } from './BoardEditor';
import { ImportPanel } from './ImportPanel';
import { LibraryDialog, SaveAnalysisDialog } from './LibraryDialog';
import type { SavedAnalysis } from '@/store/analyses';
import { ExplorerPanel } from '@/components/chess/ExplorerPanel';
import { PositionReportCard } from './PositionReportCard';
import type { DrawShape } from '@/components/board/Board';
import { AddToRepertoireDialog } from '@/features/openings/AddToRepertoireDialog';
import { lineOf } from '@/features/openings/mergeLine';
import { chess960Number } from '@/chess/chess960';
import { normalizeFen, START_FEN } from '@/chess/helpers';
import { learnerColor, learnerSideOf, mainLineOfPgn } from '@/features/games/gameStats';
import { type StoredGame, useGames } from '@/store/games';
import { useAnalysis } from './useAnalysis';
import { useSelfReview } from './useSelfReview';
import { FixMistakesPanel } from './FixMistakes';
import { HumanMovesCard } from './HumanMovesCard';
import { InYourGamesCard } from './InYourGamesCard';
import { gameTimes } from './timeUse';
import { useFixMistakes } from './useFixMistakes';
import { AnalyseWithFriend } from '@/features/live/AnalyseWithFriend';
import { legalIn } from './humanMoves';
import type { CheckMode } from './useHumanMoves';
import { AnalysisBoard } from './AnalysisBoard';
import { EngineCard } from './EngineCard';
import { GameReviewCard } from './GameReviewCard';
import { MoveTools } from './MoveTools';
import { ReviewedMoveAlert } from './ReviewedMoveAlert';
import { TablebaseCard } from './TablebaseCard';
import { moveNumberLabel } from './moveNumber';
import './analyze.css';
import { Icon } from '@/components/ui';
import { San } from '@/chess/San';
import { characterShortcutsOn } from '@/lib/shortcutKey';
import { formatCount } from '@/lib/format';

export default function AnalyzePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const analysis = useAnalysis();
  const self = useSelfReview(analysis);
  /** Self-analysis is under way: everything that would give the engine's opinion away is hidden. */
  const selfOn = self.phase === 'marking' || self.phase === 'checking';
  /** `?self=1`: a game handed over for self-analysis starts it once the game is on the board. */
  const [selfRequested, setSelfRequested] = useState(false);
  const settings = useSettings();
  const ownPuzzleRating = useProgress((s) => Math.round(s.puzzleRating));
  /** The name the learner imports their games under (My games). */
  const gamesPlayer = useGames((s) => s.player);
  const [orientation, setOrientation] = useState<LongColor>('white');
  const [saveOpen, setSaveOpen] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [commentDraft, setCommentDraft] = useState<string | null>(null);
  const [repertoireOpen, setRepertoireOpen] = useState(false);
  const [reportShapes, setReportShapes] = useState<DrawShape[]>([]);
  const [confirmReset, setConfirmReset] = useState(false);
  const [pendingOpen, setPendingOpen] = useState<SavedAnalysis | null>(null);
  /** The library entry the board was opened from, so "Save" can update it instead of duplicating. */
  const [openEntry, setOpenEntry] = useState<SavedAnalysis | null>(null);
  /** A game from "In your games" waiting for "Open" (the board holds work of its own). */
  const [pendingGame, setPendingGame] = useState<{ game: StoredGame; ply: number } | null>(null);
  /** The PGN as last opened or saved: the board is unchanged while it still reads the same. */
  const baseline = useRef<string | null>(null);
  const fixView = useMemo(() => ({ orientation, setOrientation }), [orientation]);
  const fix = useFixMistakes(analysis, fixView);
  /** Fixing mistakes: the board asks questions, and everything that could answer them is away. */
  const fixOn = fix.phase !== 'off';
  /** Back from fixing mistakes: the keyboard focus returns to the button that started it. */
  const [refocusFix, setRefocusFix] = useState(false);
  const startFix = (side: LongColor) => {
    setRefocusFix(false);
    fix.start(side);
  };
  const leaveFix = () => {
    fix.leave();
    setRefocusFix(true);
  };
  const dialogsOpen = saveOpen || libraryOpen || editorOpen || repertoireOpen || confirmReset;

  useEffect(() => {
    document.title = `Analyze · ${siteConfig.name}`;
  }, []);

  // Handoffs: ?fen=… from puzzles/lessons, ?from=game after playing the engine, ?pgn=… from elsewhere.
  useEffect(() => {
    const fen = searchParams.get('fen');
    const from = searchParams.get('from');
    const pgnParam = searchParams.get('pgn');
    if (fen) {
      if (!analysis.loadFen(fen, { chess960: searchParams.get('variant') === 'chess960' })) {
        toast('That FEN could not be loaded.', { tone: 'warning' });
      } else setOrientation(fen.split(' ')[1] === 'b' ? 'black' : 'white');
    } else if (from === 'game') {
      const handoff = readHandoff();
      if (handoff && analysis.loadPgn(handoff.pgn)) {
        baseline.current = analysis.pgn();
        setOrientation(handoff.orientation ?? 'white');
        // Kept until now so a reload mid-way still found the game.
        clearHandoff();
        if (searchParams.get('self') === '1') setSelfRequested(true);
      } else if (!handoff) {
        toast('No game was handed over — play a game or import one.', { tone: 'info' });
      }
    } else if (pgnParam) {
      if (!analysis.loadPgn(pgnParam)) toast('That PGN could not be loaded.', { tone: 'warning' });
    } else {
      return;
    }
    setSearchParams({}, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Self-analysis asked for by the hand-off: from the start of the game, engine out of sight.
  const { start: startSelf } = self;
  const { goStart } = analysis;
  useEffect(() => {
    if (!selfRequested) return;
    setSelfRequested(false);
    startSelf();
    goStart();
  }, [selfRequested, startSelf, goStart]);

  // Shared links carry the game in the fragment: #z=<deflated PGN>&ply=N, #pgn=… or #fen=….
  useEffect(() => {
    const fragment = location.hash;
    if (!fragment || fragment.length < 3) return;
    let cancelled = false;
    void readShareFragment(fragment).then((read) => {
      if (cancelled) return;
      if (!read.ok) {
        toast(
          read.kind === 'unsupported'
            ? 'This browser cannot open compressed links. Ask for the game as a PGN instead.'
            : read.kind === 'too-large'
              ? 'That link is too large to be a chess game.'
              : 'That link does not contain a game.',
          { tone: 'warning' },
        );
        return;
      }
      const shared = read.params;
      if (shared.pgn) {
        if (!analysis.loadPgn(shared.pgn, shared.ply, shared.line)) {
          toast('The game in that link could not be loaded.', { tone: 'warning' });
          return;
        }
        if (shared.name) toast(`Opened the shared analysis “${shared.name}”.`, { tone: 'info' });
      } else if (shared.fen) {
        if (!analysis.loadFen(shared.fen)) {
          toast('The position in that link could not be loaded.', { tone: 'warning' });
          return;
        }
        setOrientation(shared.fen.split(' ')[1] === 'b' ? 'black' : 'white');
      }
      // Leave the fragment in place so the link stays reloadable and copyable.
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load once per link
  }, [location.hash]);

  // Keyboard navigation. Letters are case-insensitive (Caps Lock), modified keys
  // are left to the browser, and nothing fires from form fields, the board
  // (which has its own keys) or while a dialog is open.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable ||
          target.closest('[role="application"], dialog, [role="dialog"]'))
      ) {
        return;
      }
      if (dialogsOpen || document.querySelector('dialog[open]')) return;
      // While fixing mistakes the board shows a question: stepping through the game would answer it.
      const stepping = ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key);
      if (fixOn && stepping) return;
      switch (event.key.length === 1 ? event.key.toLowerCase() : event.key) {
        case 'ArrowLeft':
          analysis.back();
          break;
        case 'ArrowRight':
          analysis.forward();
          break;
        case 'Home':
          analysis.goStart();
          break;
        case 'End':
          analysis.goEnd();
          break;
        case 'f':
          if (event.shiftKey || !characterShortcutsOn()) return;
          setOrientation((o) => (o === 'white' ? 'black' : 'white'));
          break;
        case 'm':
          // Self-analysis: mark the move on the board as a turning point.
          if (event.shiftKey || !characterShortcutsOn() || self.phase !== 'marking') return;
          self.toggleMark(analysis.current);
          break;
        default:
          return;
      }
      event.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [analysis, dialogsOpen, self, fixOn]);

  const { viewed, current, tree } = analysis;
  const mainLine = useMemo(() => tree.mainLine(), [tree, analysis.version]); // eslint-disable-line react-hooks/exhaustive-deps
  const line = useMemo<MainLine>(
    () => ({
      fens: [tree.startFen, ...mainLine.map((n) => n.fen)],
      sans: mainLine.map((n) => n.san),
    }),
    [tree, mainLine],
  );
  const hasMoves = mainLine.length > 0;
  const hasContent = hasMoves || tree.root.children.length > 0 || !!tree.root.comment;
  const isMain = useMemo(() => tree.isMainLine(current), [tree, current]);
  // Guarded by SAN: after "Move up" the move at this ply may be a different one.
  const reviewedCurrent = analysis.reviewFor(current);
  const sourceUrl = safeSourceUrl(tree.headers.Site) ?? safeSourceUrl(tree.headers.Link);
  /** The side the learner played, when the game says so (null for anyone's game). */
  const learnerSide = learnerSideOf(tree.headers, gamesPlayer);
  /** What puzzles made from this game say about it. */
  const meta = {
    title: gameTitle(tree.headers),
    url: sourceUrl ?? undefined,
    rating: ownPuzzleRating,
  };
  /** The clock times of the main line, when the game has them for most moves. */
  const times = useMemo(
    () => gameTimes(mainLine, tree.headers, tree.startFen),
    [mainLine, tree, analysis.version], // eslint-disable-line react-hooks/exhaustive-deps
  );
  /**
   * A Chess960 game: its moves and the engine follow those rules. Human moves and the opening
   * explorer are for standard chess (the model and the database know nothing else).
   */
  const chess960 = tree.chess960;
  /** Links to Play carry the variant, so a Chess960 position is played as one. */
  const variantParam = chess960 ? '&variant=chess960' : '';
  // The engine checks the human moves only when its own analysis leaves it free.
  const humanCheckMode: CheckMode =
    analysis.engineStatus === 'error'
      ? 'off'
      : analysis.engineStatus !== 'ready' || analysis.reviewProgress !== null
        ? 'wait'
        : !analysis.engineOn
          ? 'manual'
          : analysis.thinking || analysis.lines.size === 0
            ? 'wait'
            : 'auto';
  const liveBest: Uci | undefined = analysis.lines.get(1)?.pv[0];
  const humanHint =
    analysis.engineOn && !analysis.thinking && liveBest && legalIn(viewed.dests, liveBest)
      ? liveBest
      : null;
  const onHighlight = useCallback((shapes: DrawShape[]) => setReportShapes(shapes), []);
  const reset = () => {
    analysis.reset();
    setOpenEntry(null);
  };
  const openFromLibrary = (entry: SavedAnalysis) => {
    if (!analysis.loadPgn(entry.pgn)) {
      toast('That analysis could not be loaded.', { tone: 'warning' });
      return;
    }
    setOpenEntry(entry);
    baseline.current = analysis.pgn();
    toast(`Opened “${entry.name}”.`, { tone: 'success' });
  };
  /** Opens a game from "In your games", on the move played next (or where it ended). */
  const openFoundGame = (game: StoredGame, ply: number) => {
    const found = mainLineOfPgn(game.pgn);
    const at = found && ply < found.sans.length ? ply + 1 : ply;
    if (!analysis.loadPgn(game.pgn, at)) {
      toast('That game could not be opened.', { tone: 'warning' });
      return;
    }
    setOrientation(learnerColor(game, gamesPlayer) ?? 'white');
    setOpenEntry(null);
    baseline.current = analysis.pgn();
    toast(`Opened ${game.white} – ${game.black}.`, { tone: 'info' });
  };
  const requestOpenFoundGame = (game: StoredGame, ply: number) => {
    // Opening replaces the board: ask first when it holds work that is not saved.
    const unchanged = baseline.current !== null && baseline.current === analysis.pgn();
    if (hasContent && !unchanged) setPendingGame({ game, ply });
    else openFoundGame(game, ply);
  };
  // Lines can only join a repertoire when they start from the normal starting position.
  const canAddToRepertoire = tree.startFen === START_FEN && current.ply > 0 && !chess960;

  const copy = async (text: string, what: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast(`${what} copied.`);
    } catch {
      toast('Clipboard unavailable.', { tone: 'warning' });
    }
  };

  const copyLink = async () => {
    const fragment = await buildShareFragment(
      // A Chess960 position goes as a PGN, whose tags say so.
      hasMoves || chess960
        ? {
            pgn: analysis.pgn(),
            ply: current.ply,
            // Off the main line the ply is not enough: send the moves that lead here.
            line: isMain ? undefined : analysis.path.map((n) => n.uci),
          }
        : { fen: viewed.fen },
    );
    const url = `${window.location.origin}${window.location.pathname}#${fragment}`;
    await copy(url, 'Link');
    if (url.length > SHARE_LINK_WARN_CHARS) {
      toast(
        `This link is ${formatCount(url.length, siteConfig.locale)} characters long — some apps cut links around 2,000. If it fails to open, share the PGN instead.`,
        { tone: 'warning' },
      );
    }
  };

  const downloadPgn = () => {
    const blob = new Blob([analysis.pgn()], { type: 'application/x-chess-pgn' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'analysis.pgn';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <div className="page-header page-header--lean row row--between">
        <div>
          <h1>Analyze</h1>
          <p>
            The analysis board: set up any position, paste a game, explore variations, and let
            Stockfish show you the best lines.
          </p>
        </div>
        <div className="row">
          <Button onClick={() => setShowImport((v) => !v)}>
            {showImport ? 'Close import' : 'Import FEN / PGN'}
          </Button>
          <Button onClick={() => setEditorOpen(true)}>Board editor</Button>
          <Button
            onClick={() => setSaveOpen(true)}
            disabled={!hasMoves}
            data-testid="save-analysis"
          >
            {openEntry ? `Update “${openEntry.name}”` : 'Save'}
          </Button>
          <Button onClick={() => setLibraryOpen(true)} data-testid="open-library">
            Library
          </Button>
          <Button
            variant="ghost"
            onClick={() => (hasContent ? setConfirmReset(true) : reset())}
            data-testid="reset-board"
          >
            Reset board
          </Button>
        </div>
      </div>

      {showImport ? (
        <Card className="analyze__import">
          <ImportPanel
            onLoadFen={(fen) => {
              const ok = analysis.loadFen(fen);
              if (ok) setOrientation(fen.split(' ')[1] === 'b' ? 'black' : 'white');
              return ok;
            }}
            onLoadPgn={analysis.loadPgn}
            onDone={() => setShowImport(false)}
          />
        </Card>
      ) : null}

      {analysis.engineStatus === 'error' ? (
        <Alert tone="danger" role="alert">
          The engine could not start: {analysis.engineError?.message}{' '}
          <Button size="sm" onClick={() => void analysis.retryEngine()}>
            Retry
          </Button>
        </Alert>
      ) : null}

      <div className="trainer">
        <div className="analyze__boardcol">
          <AnalysisBoard
            analysis={analysis}
            fix={fix}
            orientation={orientation}
            reportShapes={reportShapes}
          />
          <div className="analyze__under">
            {fixOn ? null : (
              <div className="analyze__strip">
                <TreeNavigation
                  canBack={current.parent !== null}
                  canForward={current.children.length > 0}
                  onStart={analysis.goStart}
                  onBack={analysis.back}
                  onForward={analysis.forward}
                  onEnd={analysis.goEnd}
                />
                <span className="analyze__strip-move small" aria-live="polite" aria-atomic="true">
                  {current.parent ? (
                    <>
                      {moveNumberLabel(current, tree.startFen)} <San san={current.san} />
                      {!isMain ? <span className="faint"> · variation</span> : null}
                    </>
                  ) : hasMoves ? (
                    'Start position'
                  ) : (
                    ''
                  )}
                </span>
              </div>
            )}
            {chess960 ? (
              <span className="analyze__opening small" data-testid="analyze-variant">
                {chess960Number(tree.startFen) === null
                  ? 'Chess960'
                  : `Chess960 · position ${chess960Number(tree.startFen) ?? ''}`}
              </span>
            ) : analysis.opening ? (
              <span className="analyze__opening" aria-live="polite">
                <Badge tone="neutral">{analysis.opening.eco}</Badge>{' '}
                {displayOpeningName(analysis.opening.name)}
              </span>
            ) : (
              <span className="analyze__opening muted small">
                {hasMoves ? 'Out of book' : 'Play moves or import a game to see the opening name.'}
              </span>
            )}
            {settings.moveInput ? (
              <MoveInput onMove={fixOn ? fix.playNotation : analysis.playNotation} />
            ) : null}
            {self.phase === 'marking' && isMain && current.ply > 0 ? (
              <div className="row" data-testid="self-mark-strip">
                <Button
                  size="sm"
                  aria-pressed={self.marks.some((m) => m.ply === current.ply)}
                  onClick={() => self.toggleMark(current)}
                >
                  <Icon name="flag" size={14} />{' '}
                  {self.marks.some((m) => m.ply === current.ply)
                    ? 'Marked as a turning point'
                    : 'Mark as a turning point'}
                </Button>
              </div>
            ) : null}
          </div>
        </div>

        <aside className="trainer__panel stack">
          {fixOn ? (
            <FixMistakesPanel
              fix={fix}
              onLeave={leaveFix}
              startFen={tree.startFen}
              line={line}
              meta={meta}
            />
          ) : (
            <>
              {selfOn ? (
                <Card>
                  <p className="small muted" style={{ margin: 0 }} data-testid="engine-hidden">
                    <span className="analyze__hidden-icon">
                      <Icon name="eye-off" size={16} />
                    </span>{' '}
                    The engine, the human moves, the explorer, your games and the position report
                    are out of sight while you analyse the game yourself.
                  </p>
                </Card>
              ) : null}
              {selfOn ? null : <EngineCard analysis={analysis} />}

              {selfOn ? null : (
                <TablebaseCard
                  tablebase={analysis.tablebase}
                  turn={viewed.turn}
                  onPlay={analysis.playUci}
                />
              )}

              {selfOn || chess960 ? null : (
                <HumanMovesCard
                  fen={viewed.fen}
                  gameOver={viewed.gameOver}
                  onPlay={analysis.playUci}
                  engine={analysis.engine}
                  checkMode={humanCheckMode}
                  hint={humanHint}
                />
              )}

              {selfOn ? null : (
                <>
                  {chess960 ? null : <ExplorerPanel fen={viewed.fen} onPlay={analysis.playUci} />}
                  <InYourGamesCard fen={viewed.fen} onOpen={requestOpenFoundGame} />
                  {/* Castling aside, the report reads a Chess960 position as standard chess does. */}
                  <PositionReportCard
                    fen={chess960 ? normalizeFen(viewed.fen) : viewed.fen}
                    onHighlight={onHighlight}
                  />
                </>
              )}

              <Card>
                <div className="analyze__panelnav">
                  <TreeNavigation
                    canBack={current.parent !== null}
                    canForward={current.children.length > 0}
                    onStart={analysis.goStart}
                    onBack={analysis.back}
                    onForward={analysis.forward}
                    onEnd={analysis.goEnd}
                  />
                </div>
                <div style={{ marginTop: 8 }}>
                  <TreeMoveList
                    tree={tree}
                    version={analysis.version}
                    current={current}
                    onSelect={analysis.goTo}
                    judgements={analysis.judgements}
                    marked={self.phase === 'off' ? undefined : self.markedNodes}
                  />
                </div>
                <ReviewedMoveAlert
                  move={reviewedCurrent}
                  before={current.parent?.fen ?? null}
                  variantParam={variantParam}
                />

                {current.parent ? (
                  <MoveTools
                    analysis={analysis}
                    isMain={isMain}
                    commentDraft={commentDraft}
                    setCommentDraft={setCommentDraft}
                    onAddToRepertoire={canAddToRepertoire ? () => setRepertoireOpen(true) : null}
                  />
                ) : null}

                <div className="row" style={{ marginTop: 12 }}>
                  <Button
                    size="sm"
                    onClick={() => setOrientation((o) => (o === 'white' ? 'black' : 'white'))}
                  >
                    Flip
                  </Button>
                  <Button size="sm" onClick={() => void copy(viewed.fen, 'FEN')}>
                    Copy FEN
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => void copy(analysis.pgn(), 'PGN')}
                    disabled={!hasMoves}
                  >
                    Copy PGN
                  </Button>
                  <Button size="sm" onClick={downloadPgn} disabled={!hasMoves}>
                    Download PGN
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => void copyLink()}
                    title="Copy a link that opens this game or position here"
                  >
                    Copy link
                  </Button>
                  <LinkButton
                    size="sm"
                    to={`/play/computer?fen=${encodeURIComponent(viewed.fen)}&color=${viewed.turn}${variantParam}`}
                    title="Play this position against the engine"
                  >
                    Play it out
                  </LinkButton>
                  <AnalyseWithFriend tree={tree} />
                </div>
              </Card>

              <GameReviewCard
                analysis={analysis}
                self={self}
                selfOn={selfOn}
                isMain={isMain}
                mainLine={mainLine}
                line={line}
                meta={meta}
                learnerSide={learnerSide}
                times={times}
                onStartFix={startFix}
                refocusFix={refocusFix}
              />
            </>
          )}
        </aside>
      </div>

      <AddToRepertoireDialog
        open={repertoireOpen}
        onClose={() => setRepertoireOpen(false)}
        line={repertoireOpen ? lineOf(tree, current) : []}
        defaultColor={orientation}
      />

      {saveOpen ? (
        <SaveAnalysisDialog
          open
          onClose={() => setSaveOpen(false)}
          pgn={analysis.pgn()}
          startFen={tree.startFen}
          moves={Math.ceil(mainLine.length / 2)}
          suggestedName={
            openEntry?.name ??
            (analysis.opening ? displayOpeningName(analysis.opening.name) : 'Analysis')
          }
          existing={openEntry}
          onSaved={(entry) => {
            setOpenEntry(entry);
            baseline.current = analysis.pgn();
          }}
        />
      ) : null}
      <LibraryDialog
        open={libraryOpen}
        onClose={() => setLibraryOpen(false)}
        onOpen={(entry) => {
          // Opening replaces the board: ask first when there is unsaved work on it.
          if (hasContent && entry.id !== openEntry?.id) setPendingOpen(entry);
          else openFromLibrary(entry);
        }}
      />
      <ConfirmDialog
        open={confirmReset}
        title="Reset the board?"
        confirmLabel="Reset board"
        danger
        onConfirm={reset}
        onClose={() => setConfirmReset(false)}
      >
        The moves, variations and comments on the board are not saved anywhere. Use “Save” first to
        keep them in the library.
      </ConfirmDialog>
      <ConfirmDialog
        open={pendingOpen !== null}
        title={pendingOpen ? `Open “${pendingOpen.name}”?` : 'Open analysis?'}
        confirmLabel="Open"
        onConfirm={() => {
          if (pendingOpen) openFromLibrary(pendingOpen);
        }}
        onClose={() => setPendingOpen(null)}
      >
        It replaces what is on the board now, which is not saved anywhere.
      </ConfirmDialog>
      <ConfirmDialog
        open={pendingGame !== null}
        title={
          pendingGame
            ? `Open ${pendingGame.game.white} – ${pendingGame.game.black}?`
            : 'Open the game?'
        }
        confirmLabel="Open"
        onConfirm={() => {
          if (pendingGame) openFoundGame(pendingGame.game, pendingGame.ply);
        }}
        onClose={() => setPendingGame(null)}
      >
        It replaces what is on the board now, which is not saved anywhere.
      </ConfirmDialog>
      <Dialog open={editorOpen} onClose={() => setEditorOpen(false)} title="Board editor" wide>
        {editorOpen ? (
          <BoardEditor
            initialFen={viewed.fen}
            chess960={chess960}
            onApply={(fen, options) => {
              if (analysis.loadFen(fen, options)) {
                setEditorOpen(false);
                setOrientation(fen.split(' ')[1] === 'b' ? 'black' : 'white');
              } else {
                toast('That position could not be loaded.', { tone: 'warning' });
              }
            }}
            onCancel={() => setEditorOpen(false)}
          />
        ) : null}
      </Dialog>
    </div>
  );
}
