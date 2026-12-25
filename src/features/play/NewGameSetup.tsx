import { useMemo } from 'react';
import { Link } from 'react-router';
import { chess960Number } from '@/chess/chess960';
import {
  ChoiceCards,
  ColourChoice,
  type SetupChoice,
  SetupGroup,
  SetupScreen,
  SetupSegmented,
} from '@/components/setup/SetupScreen';
import { Alert, Button, Field, Icon, Select, Spinner, Switch } from '@/components/ui';
import { useMaiaDownload } from '@/engine/maia/maiaDownload';
import { HUMAN_RATINGS } from '@/engine/maia/ratings';
import { EngineLevelField } from '@/features/arcade/arcadeControls';
import { TIME_CONTROLS } from '@/lib/clock';
import { maiaRatingFromLichess } from '@/lib/lichess/ratingHint';
import { useLichess } from '@/store/lichess';
import { useSettings } from '@/store/settings';
import { HumanOpponentDownload } from './HumanOpponentDownload';
import type { NewGame } from './useNewGame';
import type { Opponent, UsePlayVsEngine } from './usePlayVsEngine';

/** The opponents the setup offers, as cards: what each is, in a line. */
const OPPONENT_CHOICES: readonly SetupChoice<Opponent>[] = [
  {
    value: 'engine',
    title: 'Stockfish',
    description: 'Eight levels, from “just learned the rules” to master.',
    icon: 'chip',
  },
  {
    value: 'humanlike',
    title: 'Human-like (Maia)',
    description: 'Plays the moves people of a rating play, from 600 to 2600.',
    icon: 'brain',
  },
  {
    value: 'human',
    title: 'Two players',
    description: 'Take turns at this device.',
    icon: 'device',
  },
];

const CATEGORY_LABEL: Record<string, string> = {
  none: 'Untimed',
  bullet: 'Bullet',
  blitz: 'Blitz',
  rapid: 'Rapid',
  classical: 'Classical',
};

const CONTROLS_BY_CATEGORY = TIME_CONTROLS.reduce<Record<string, typeof TIME_CONTROLS>>(
  (acc, tc) => {
    acc[tc.category] = [...(acc[tc.category] ?? []), tc];
    return acc;
  },
  {},
);

/** The new game screen: the opponent, the start, the clock and the helpers. */
export function NewGameSetup({
  play,
  newGame,
  focusOnMount,
  onStart,
  onBack,
}: {
  play: UsePlayVsEngine;
  newGame: NewGame;
  /** Take the focus on opening ("New game"), but not on arriving at the page. */
  focusOnMount: boolean;
  onStart: () => void;
  /** Back to the game on the board, as it was. */
  onBack: () => void;
}) {
  const settings = useSettings();
  const lichessRatings = useLichess((s) => (s.options.rating ? s.ratings : null));
  const lichessHint = useMemo(() => maiaRatingFromLichess(lichessRatings), [lichessRatings]);
  const humanFiles = useMaiaDownload();
  /** Maia plays once its files are on the device (the setup offers the download). */
  const humanUnavailable = newGame.opponent === 'humanlike' && humanFiles.downloaded !== true;

  return (
    <SetupScreen
      onStart={onStart}
      startDisabled={humanUnavailable}
      status={
        play.engineStatus === 'loading' && newGame.opponent !== 'humanlike' ? (
          <Spinner label="Loading engine" />
        ) : null
      }
      focusOnMount={focusOnMount}
      back={
        play.started
          ? {
              label: play.gameOver ? 'Back to the board' : 'Back to the game',
              onClick: onBack,
            }
          : null
      }
    >
      {newGame.startFrom ? (
        <Alert tone="info">
          {newGame.chess960 && chess960Number(newGame.startFrom) !== null
            ? `Starting from Chess960 position ${chess960Number(newGame.startFrom) ?? ''}.`
            : `Starting from a ${newGame.chess960 ? 'Chess960' : 'custom'} position (${newGame.startFrom.split(' ')[1] === 'b' ? 'Black' : 'White'} to move).`}{' '}
          <Button size="sm" variant="ghost" onClick={() => newGame.setStartFrom(null)}>
            Use the initial position instead
          </Button>
        </Alert>
      ) : null}

      <ChoiceCards
        name="newgame-opponent"
        legend="Opponent"
        hint={
          <>
            Or play a person online: <Link to="/play">post a game, or join one</Link>.
          </>
        }
        choices={OPPONENT_CHOICES.map((choice) => ({
          ...choice,
          unavailable:
            choice.value === 'humanlike' && newGame.chess960 ? 'Standard chess only.' : null,
        }))}
        value={newGame.opponent}
        onChange={newGame.setOpponent}
      />

      {play.suggestedLevel && newGame.opponent === 'engine' ? (
        <Alert tone="info">
          Based on your last two games, try{' '}
          <strong>
            Level {play.suggestedLevel.id} · {play.suggestedLevel.name}
          </strong>
          .{' '}
          <Button
            size="sm"
            onClick={() => newGame.setLevelId(play.suggestedLevel?.id ?? newGame.levelId)}
          >
            Use it
          </Button>
        </Alert>
      ) : null}
      {play.suggestedRating && newGame.opponent === 'humanlike' ? (
        <Alert tone="info">
          Based on your last two games, try <strong>Maia · {play.suggestedRating}</strong>.{' '}
          <Button
            size="sm"
            onClick={() => newGame.setHumanRating(play.suggestedRating ?? newGame.humanRating)}
          >
            Use it
          </Button>
        </Alert>
      ) : null}
      {lichessHint &&
      !play.suggestedRating &&
      newGame.opponent === 'humanlike' &&
      lichessHint.rating !== newGame.humanRating ? (
        <Alert tone="info">
          Your Lichess {lichessHint.perf} rating is {lichessHint.lichess}: try{' '}
          <strong>Maia · {lichessHint.rating}</strong>.{' '}
          <Button size="sm" onClick={() => newGame.setHumanRating(lichessHint.rating)}>
            Use it
          </Button>
        </Alert>
      ) : null}

      {newGame.opponent === 'engine' ? (
        <EngineLevelField value={newGame.levelId} onChange={newGame.setLevelId} describe />
      ) : newGame.opponent === 'humanlike' ? (
        <>
          <Field
            label="Rating"
            hint="Maia learned from millions of real games: it plays the moves people of this rating play — the misjudged plans and missed tactics included — rather than an engine’s random blunders."
          >
            {(id) => (
              <Select
                id={id}
                value={newGame.humanRating}
                onChange={(e) => newGame.setHumanRating(Number(e.target.value))}
              >
                {HUMAN_RATINGS.map((rating) => (
                  <option key={rating} value={rating}>
                    {rating}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <HumanOpponentDownload />
        </>
      ) : null}

      {newGame.startFrom ? null : (
        <SetupSegmented
          label="Game"
          value={newGame.variant}
          onChange={newGame.chooseVariant}
          options={[
            { value: 'standard', label: 'Standard' },
            { value: 'chess960', label: 'Chess960' },
          ]}
          hint={
            newGame.chess960
              ? 'The pieces behind the pawns start in one of 960 arrangements. Castle by moving your king onto its rook. Coach mode, the blunder check, opening practice and Maia are for standard chess, so they are off.'
              : 'The usual starting position.'
          }
        >
          {newGame.chess960 ? (
            <div className="setup__row">
              <span className="small" data-testid="newgame-chess960">
                Position {newGame.drawn.number}
              </span>
              <Button size="sm" variant="ghost" onClick={newGame.drawAgain}>
                <Icon name="shuffle" size={16} />
                <span>Another position</span>
              </Button>
            </div>
          ) : null}
        </SetupSegmented>
      )}

      {newGame.bookApplies ? null : (
        <ColourChoice
          label={newGame.opponent === 'human' ? 'Board faces' : 'Your colour'}
          value={newGame.color}
          onChange={newGame.setColor}
        />
      )}
      {newGame.opponent === 'human' ? (
        <Switch
          checked={newGame.autoFlip}
          onChange={newGame.setAutoFlip}
          label="Turn the board after every move"
          description="The board faces whoever is to move."
        />
      ) : null}

      <Field
        label="Time control"
        hint={
          newGame.timeControlId === 'none'
            ? 'No clock — take as long as you like. Good while learning.'
            : 'Run out of time and you lose. 10 + 5 is a good first rapid game; the engine always moves quickly.'
        }
      >
        {(id) => (
          <Select
            id={id}
            value={newGame.timeControlId}
            onChange={(e) => newGame.setTimeControlId(e.target.value)}
          >
            {Object.entries(CONTROLS_BY_CATEGORY).map(([category, controls]) => (
              <optgroup key={category} label={CATEGORY_LABEL[category] ?? category}>
                {controls.map((tc) => (
                  <option key={tc.id} value={tc.id}>
                    {tc.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </Select>
        )}
      </Field>

      {newGame.opponent !== 'human' && !newGame.startFrom ? (
        <Field
          label="Practise an opening"
          hint={
            newGame.chess960
              ? 'Standard chess only.'
              : newGame.bookChoice
                ? `You play ${newGame.bookChoice.color}. The opponent follows the repertoire’s lines; when the book runs out, ${newGame.opponent === 'humanlike' ? 'Maia' : 'the engine'} takes over. Leaving the book pauses the game.`
                : 'Rehearse a repertoire against a live opponent.'
          }
        >
          {(id) => (
            <Select
              id={id}
              value={newGame.chess960 ? '' : newGame.bookId}
              onChange={(e) => newGame.setBookId(e.target.value)}
              disabled={newGame.chess960}
              data-testid="book-select"
            >
              <option value="">No — a normal game</option>
              {newGame.repertoires.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} ({r.color})
                </option>
              ))}
            </Select>
          )}
        </Field>
      ) : null}

      <SetupGroup legend="While you play" className="setup__options">
        {newGame.opponent !== 'human' ? (
          <Switch
            checked={settings.playCoach && !newGame.chess960}
            onChange={(next) => settings.update({ playCoach: next })}
            disabled={newGame.chess960}
            label="Coach mode"
            description={
              newGame.chess960
                ? 'Standard chess only.'
                : newGame.timeControlId === 'none'
                  ? 'After a mistake the game pauses, explains what went wrong and offers a take-back.'
                  : 'Only in untimed games — the coach needs time to check each move.'
            }
          />
        ) : null}
        {newGame.opponent !== 'human' ? (
          <Switch
            checked={settings.playBlunderCheck && !newGame.chess960}
            onChange={(next) => settings.update({ playBlunderCheck: next })}
            disabled={newGame.chess960}
            label="Blunder check"
            description={
              newGame.chess960
                ? 'Standard chess only.'
                : 'Before a move that hangs material or allows mate is played, ask: checks, captures, threats? Play it anyway if you meant it.'
            }
          />
        ) : null}
        <Switch
          checked={settings.moveInput}
          onChange={(next) => settings.update({ moveInput: next })}
          label="Keyboard move entry"
          description="Type moves like Nf3 or e2e4 under the board."
        />
        <Switch
          checked={settings.playBlindfold}
          onChange={(next) => settings.update({ playBlindfold: next })}
          label="Blindfold"
          description="The pieces are hidden — follow the moves in the notation panel and play by clicking squares. Peek when you must."
        />
      </SetupGroup>
    </SetupScreen>
  );
}
