import { useEffect, useState } from 'react';
import { randomChess960 } from '@/chess/chess960';
import { START_FEN } from '@/chess/helpers';
import type { Fen, LongColor } from '@/chess/types';
import { toast } from '@/components/ui/toastStore';
import { ENGINE_LEVELS } from '@/engine/levels';
import { BUILT_IN_REPERTOIRES } from '@/features/openings/repertoires';
import { useRepertoire } from '@/store/repertoire';
import { PLAY_OPPONENTS, type PlayVariant, useSettings } from '@/store/settings';
import { checkStartPosition } from './startPosition';
import type { Opponent } from './usePlayVsEngine';

/** What the new game screen has chosen: the last choices, unless a link or a hand-off says otherwise. */
export function useNewGame(searchParams: URLSearchParams) {
  const settings = useSettings();
  // A Chess960 game's start, drawn when the screen opens so the preview shows it (and another
  // can be drawn); a game handed over keeps its own.
  const [drawn, setDrawn] = useState(randomChess960);
  // A hand-off from analysis, puzzles, lessons or drills: play out this position (a Chess960 one
  // keeps its rules).
  const [handOff] = useState(() =>
    checkStartPosition(searchParams.get('fen'), {
      chess960: searchParams.get('variant') === 'chess960',
    }),
  );
  const [startFrom, setStartFrom] = useState<Fen | null>(handOff.fen);
  // Standard chess or Chess960: the last choice, unless a link or a hand-off says otherwise.
  const [variant, setVariant] = useState<PlayVariant>(() => {
    if (handOff.fen) return handOff.chess960 ? 'chess960' : 'standard';
    return searchParams.get('variant') === 'chess960' ? 'chess960' : settings.playVariant;
  });
  const chess960Setup = variant === 'chess960';
  const [color, setColor] = useState<LongColor | 'random'>(() => {
    const requested = searchParams.get('color');
    if (requested === 'white' || requested === 'black') return requested;
    if (handOff.fen) return handOff.fen.split(' ')[1] === 'b' ? 'black' : 'white';
    return settings.playColor;
  });
  useEffect(() => {
    if (handOff.problem) {
      toast(`Cannot play from that position: ${handOff.problem}`, { tone: 'warning' });
    }
  }, [handOff.problem]);
  const [levelId, setLevelId] = useState(() => {
    const requested = Number(searchParams.get('level'));
    return ENGINE_LEVELS.some((l) => l.id === requested) ? requested : settings.playLevel;
  });
  const [timeControlId, setTimeControlId] = useState(settings.playTimeControl);
  // The last kind of opponent, unless a link asks for one (the waiting room suggests the
  // human-like one) or for an engine level.
  const [opponent, setOpponent] = useState<Opponent>(() => {
    const requested = PLAY_OPPONENTS.find((o) => o === searchParams.get('opponent'));
    if (requested) return requested;
    return searchParams.has('level') ? 'engine' : settings.playOpponent;
  });
  const [humanRating, setHumanRating] = useState(settings.playHumanRating);
  const [autoFlip, setAutoFlip] = useState(true);
  // Opening practice: follow a repertoire while the game stays in book.
  const customRepertoires = useRepertoire((s) => s.custom);
  const repertoires = [
    ...BUILT_IN_REPERTOIRES.map((r) => ({ id: r.id, name: r.name, color: r.color, pgn: r.pgn })),
    ...customRepertoires.map((r) => ({ id: r.id, name: r.name, color: r.color, pgn: r.pgn })),
  ];
  const [bookId, setBookId] = useState<string>(() => {
    const requested = searchParams.get('book');
    return requested && repertoires.some((r) => r.id === requested) ? requested : '';
  });
  const bookChoice = repertoires.find((r) => r.id === bookId) ?? null;

  /** Chess960 is the engine's or two players' game: Maia knows standard chess only. */
  const chooseVariant = (next: PlayVariant) => {
    setVariant(next);
    if (next === 'chess960' && opponent === 'humanlike') setOpponent('engine');
  };

  // The setup's preview: the start the game will have, from the side the learner will play.
  const bookApplies = !!bookChoice && opponent !== 'human' && !startFrom && !chess960Setup;
  const fen: Fen = startFrom ?? (chess960Setup ? drawn.fen : START_FEN);
  const side: LongColor = bookApplies
    ? (bookChoice?.color ?? 'white')
    : color === 'black'
      ? 'black'
      : 'white';
  const level = ENGINE_LEVELS.find((l) => l.id === levelId) ?? ENGINE_LEVELS[0];
  const opponentName =
    opponent === 'humanlike' && !chess960Setup
      ? `Maia · ${humanRating}`
      : `Stockfish · ${level?.name ?? ''}`;
  const nameFor = (c: LongColor): string =>
    opponent === 'human'
      ? c === 'white'
        ? 'White'
        : 'Black'
      : c === side
        ? color === 'random' && !bookApplies
          ? 'You (colour drawn at the start)'
          : 'You'
        : opponentName;

  return {
    /** The position handed over, when there is one (null: the usual start, or a drawn one). */
    startFrom,
    setStartFrom,
    variant,
    chooseVariant,
    chess960: chess960Setup,
    /** The Chess960 start the next game gets, unless a position was handed over. */
    drawn,
    drawAgain: () => setDrawn(randomChess960()),
    color,
    setColor,
    levelId,
    setLevelId,
    timeControlId,
    setTimeControlId,
    opponent,
    setOpponent,
    humanRating,
    setHumanRating,
    autoFlip,
    setAutoFlip,
    repertoires,
    bookId,
    setBookId,
    bookChoice,
    /** The chosen repertoire is practised in this game (it says which side to play). */
    bookApplies,
    /** The board while the screen is up: the game's start, from the side the learner will play. */
    preview: { fen, side, nameFor },
  };
}

export type NewGame = ReturnType<typeof useNewGame>;
