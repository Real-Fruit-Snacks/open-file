import { useEffect, useMemo } from 'react';
import { Link } from 'react-router';
import { Chess, type Square } from 'chess.js';
import { InstallBanner } from '@/app/InstallPrompt';
import { isDarkSquare } from '@/components/board/keyboard';
import {
  Button,
  CardLink,
  LinkButton,
  ProgressBar,
  Stat,
  Icon,
  type IconName,
} from '@/components/ui';
import { activeCourse } from '@/features/learn/courseProgress';
import { COURSES } from '@/features/learn/courses';
import { LESSON_META } from '@/features/learn/lessonMeta';
import { trainingStreak } from '@/lib/dates';
import { formatRating, ratingBand } from '@/lib/rating';
import { useNow } from '@/lib/useNow';
import { siteConfig } from '@/site.config';
import { summarizeProgress, useProgress } from '@/store/progress';
import { useRepertoire } from '@/store/repertoire';
import { useGames } from '@/store/games';
import { buildInsights } from '@/features/games/insights';
import { BackupNudge } from '@/features/progress/BackupNudge';
import { buildDailyPlan } from './dailyPlan';
import { hasLearnerActivity, isReturningLearner } from './seenVersion';
import { WhatsNewCard } from './WhatsNew';
import './home.css';

const FEATURES = [
  {
    to: '/learn',
    icon: 'learn' as IconName,
    title: 'Learn',
    text: 'From how the knight moves to the Greek gift sacrifice. Interactive lessons with engine-checked positions.',
    cta: 'Browse lessons',
  },
  {
    to: '/puzzles',
    icon: 'puzzles' as IconName,
    title: 'Puzzles',
    text: 'Thousands of tactics from real games, chosen to match your rating. Daily puzzle, themed drills and a rating that tracks you.',
    cta: 'Solve puzzles',
  },
  {
    to: '/play',
    icon: 'play' as IconName,
    title: 'Play',
    text: 'People online — chess, puzzle races and more games for two — or the computer: eight engine levels from “just learned the rules” to master, or a human-like opponent at the rating you pick.',
    cta: 'Choose an opponent',
  },
  {
    to: '/analyze',
    icon: 'analyze' as IconName,
    title: 'Analyze',
    text: 'Paste any game or position, explore variations, name the opening and let Stockfish grade every move.',
    cta: 'Open the board',
  },
  {
    to: '/drills',
    icon: 'drills' as IconName,
    title: 'Drills',
    text: 'Coordinates, board vision and the essential checkmates and endgames — played out against a full-strength engine.',
    cta: 'Start a drill',
  },
  {
    to: '/openings',
    icon: 'openings' as IconName,
    title: 'Openings',
    text: 'Sixteen ready-made repertoires (or your own PGN), trained move by move with spaced repetition and practised against the engine.',
    cta: 'Learn a repertoire',
  },
  {
    to: '/arcade',
    icon: 'gamepad' as IconName,
    title: 'Arcade',
    text: 'Eleven games that are not puzzles — Hand & Brain with Stockfish as your partner, the Daily Opening, a Simul on up to eight boards and more — each with a score to beat.',
    cta: 'Pick a game',
  },
  {
    to: '/classics',
    icon: 'classics' as IconName,
    title: 'Classic games',
    text: 'Guess the moves of Morphy, Anderssen, Rubinstein and Lasker, with notes on every key moment.',
    cta: 'Guess the move',
  },
  {
    to: '/reference',
    icon: 'reference' as IconName,
    title: 'Reference',
    text: 'The rules, how to read notation, a glossary of chess terms and answers to common questions.',
    cta: 'Look something up',
  },
];

export default function HomePage() {
  const progress = useProgress();
  const stats = summarizeProgress(progress);
  const repertoireCards = useRepertoire((s) => s.cards);
  const customRepertoires = useRepertoire((s) => s.custom);
  const tourDismissed = progress.tourDismissed;
  const dismissTour = progress.dismissTour;
  const now = useNow(60_000, progress.puzzleReviews);
  const course = useMemo(
    () => activeCourse(COURSES, progress, repertoireCards),
    [progress, repertoireCards],
  );
  const storedGames = useGames((s) => s.games);
  const player = useGames((s) => s.player);
  const workOn = useMemo(
    () => buildInsights(Object.values(storedGames), player, progress.games).workOn,
    [storedGames, player, progress.games],
  );
  // Someone who has started gets their day first; the introduction is for newcomers.
  const returning = isReturningLearner(progress);
  const plan = useMemo(
    () =>
      returning
        ? buildDailyPlan(
            progress,
            { cards: repertoireCards, custom: customRepertoires },
            now,
            workOn,
          )
        : null,
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the plan depends on these slices only
    [
      returning,
      progress.daily,
      progress.attempts,
      progress.puzzleReviews,
      progress.lessonRecall,
      progress.themeStats,
      progress.lessons,
      progress.drills,
      progress.dailyOpening,
      repertoireCards,
      customRepertoires,
      now,
      workOn,
    ],
  );
  const streak = useMemo(() => trainingStreak(progress.trainingDays), [progress.trainingDays]);

  useEffect(() => {
    document.title = `${siteConfig.name} — ${siteConfig.tagline}`;
  }, []);

  const hasActivity = hasLearnerActivity(progress);
  const nextLesson = LESSON_META.find((l) => !progress.lessons[l.id]?.completedAt);
  const todo = plan?.items.filter((i) => !i.done) ?? [];
  const minutesLeft = todo.reduce((sum, i) => sum + i.minutes, 0);
  const moreThan = todo.some((i) => i.moreThan);

  return (
    <div>
      {returning ? (
        <h1 className="sr-only">{siteConfig.name}</h1>
      ) : (
        <section className="hero">
          <div className="hero__text">
            <div className="hero__eyebrow">Open File</div>
            <h1 className="hero__title">
              Learn chess
              <br />
              by playing
            </h1>
            <p className="hero__lead">
              Try a lesson, solve a puzzle or play against the computer. Get hints as you go and
              review every move. No account needed.
            </p>
            <div className="row">
              <LinkButton variant="primary" size="lg" to="/learn">
                Start learning
              </LinkButton>
              <LinkButton size="lg" to="/play">
                Play a game
              </LinkButton>
            </div>
          </div>
          <Link
            tabIndex={0}
            className="hero__art"
            to={`/analyze?fen=${encodeURIComponent(ITALIAN_GAME)}`}
            aria-label="Explore the Italian Game on the analysis board"
          >
            <MiniBoard />
            <span className="hero__opening">
              Italian Game <Icon name="arrow-right" size={17} />
            </span>
          </Link>
        </section>
      )}

      {returning ? null : (
        <div className="home__notices">
          <InstallBanner />
          <BackupNudge compact />
        </div>
      )}

      {plan ? (
        <section
          className="home__today home__today--first card"
          aria-labelledby="today-title"
          data-testid="home-today"
        >
          <div className="row row--between">
            <div>
              <h2 id="today-title" style={{ margin: 0 }}>
                Today
              </h2>
              <p className="small muted" style={{ margin: '2px 0 0' }}>
                {plan.done} of {plan.total} done ·{' '}
                {streak.current > 0
                  ? `${streak.current}-day training streak${streak.best > streak.current ? ` (best ${streak.best})` : ''}`
                  : streak.best > 0
                    ? `Start a new streak (best ${streak.best})`
                    : 'Train a little every day to start a streak'}
              </p>
            </div>
            <span className="small muted home__left">
              ~{minutesLeft}
              {moreThan ? '+' : ''} min left
            </span>
          </div>
          <div style={{ margin: '8px 0 12px' }}>
            <ProgressBar value={plan.done} max={plan.total} label="Today’s plan" />
          </div>
          <ul className="home__plan" role="list">
            {plan.items.map((item) => (
              <li key={item.id}>
                <Link to={item.to} className={`home__plan-item${item.done ? ' is-done' : ''}`}>
                  <span className="home__plan-check" aria-hidden="true">
                    {item.done ? <Icon name="check" size={14} /> : null}
                  </span>
                  <span className="home__plan-text">
                    <span className="home__plan-title">{item.title}</span>
                    <span className="small muted">{item.detail}</span>
                  </span>
                  <span className="small faint">
                    {item.done ? 'done' : `${item.minutes}${item.moreThan ? '+' : ''} min`}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {course?.next ? (
            <p className="small home__course" data-testid="home-course">
              <strong>{course.course.title}</strong> · {course.doneItems}/{course.totalItems} steps
              ·{' '}
              <Link to={course.next.to}>
                {course.doneItems ? 'Continue' : 'Start'}: {course.next.title}
              </Link>{' '}
              · <Link to={`/learn/course/${course.course.id}`}>Course overview</Link>
            </p>
          ) : null}
        </section>
      ) : null}

      {/* After the day, never before it: "Today" stays the first heading. */}
      <WhatsNewCard returning={returning} />

      {returning ? (
        <div className="home__notices">
          <InstallBanner />
          <BackupNudge compact />
        </div>
      ) : null}

      {!hasActivity && !tourDismissed ? (
        <section className="home__welcome card" aria-labelledby="welcome-title">
          <div className="row row--between">
            <h2 id="welcome-title" style={{ margin: 0 }}>
              Your first three moves
            </h2>
            <Button size="sm" variant="ghost" onClick={dismissTour}>
              Dismiss
            </Button>
          </div>
          <ol className="home__steps">
            <li>
              <strong>Set your level</strong> Take the two-minute{' '}
              <Link to="/placement">placement quiz</Link> or choose your level in{' '}
              <Link to="/puzzles">Puzzles</Link>.
            </li>
            <li>
              <strong>Learn the board</strong> Start with{' '}
              <Link to={`/learn/${LESSON_META[0]?.id ?? 'the-board'}`}>
                {LESSON_META[0]?.title ?? 'The board'}
              </Link>
              . Find the right move to finish the lesson.
            </li>
            <li>
              <strong>Play a game</strong> Try <Link to="/play/computer?level=1">Level 1</Link>. Ask
              for a hint or take back a move at any time.
            </li>
          </ol>
          <p className="small muted" style={{ margin: 0 }}>
            After the first visit, lessons, the engine and a starter set of puzzles work offline.
            This device saves your progress.
          </p>
        </section>
      ) : null}

      {hasActivity ? (
        <section className="home__progress card" aria-labelledby="your-progress">
          <div className="row row--between">
            <h2 id="your-progress" style={{ margin: 0 }}>
              Your progress
            </h2>
            <LinkButton variant="ghost" size="sm" to="/progress">
              Details
            </LinkButton>
          </div>
          <div className="home__stats">
            <Stat
              value={formatRating(progress.puzzleRating)}
              label={`Puzzle rating · ${ratingBand(progress.puzzleRating)}`}
            />
            <Stat value={stats.solved} label="Puzzles solved" />
            <Stat
              value={`${stats.lessonsCompleted}/${LESSON_META.length}`}
              label="Lessons completed"
            />
            <Stat value={streak.current} label="Training streak" />
          </div>
          {nextLesson ? (
            <p className="small muted" style={{ margin: '12px 0 0' }}>
              Next lesson: <Link to={`/learn/${nextLesson.id}`}>{nextLesson.title}</Link>
            </p>
          ) : null}
        </section>
      ) : null}

      <section className="grid grid--cards home__features" aria-label="Features">
        {FEATURES.map((f) => (
          <CardLink key={f.to} to={f.to} className="feature">
            <div className="feature__icon" aria-hidden="true">
              <Icon name={f.icon} size={26} />
            </div>
            <h2 className="card__title">{f.title}</h2>
            <p className="small muted">{f.text}</p>
            <span className="feature__cta">{f.cta} →</span>
          </CardLink>
        ))}
      </section>

      <section className="home__how">
        <h2>Built for every level</h2>
        <div className="grid grid--cards home__levels">
          <div className="card">
            <p className="card__eyebrow">New to chess</p>
            <p className="small">
              Start with <Link to="/learn/how-pieces-move">how the pieces move</Link>, then play the
              gentlest engine level. The puzzle trainer starts you around 500 and adapts within a
              dozen puzzles.
            </p>
          </div>
          <div className="card">
            <p className="card__eyebrow">Club player</p>
            <p className="small">
              Drill <Link to="/puzzles/themes">tactical themes</Link> you miss in games, learn an{' '}
              <Link to="/openings">opening repertoire</Link>, practise the{' '}
              <Link to="/drills">endgames that decide points</Link>, and review your games move by
              move.
            </p>
          </div>
          <div className="card">
            <p className="card__eyebrow">Strong player</p>
            <p className="small">
              Rated puzzles go past 2600, Puzzle Rush tests your speed, the engine plays at full
              strength with a clock, and the analysis board gives you multi-line Stockfish with
              variations anywhere — even offline on a plane.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}

/** After 1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5. One position powers both the preview and the analysis link. */
const ITALIAN_GAME = 'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4';
const italian = new Chess(ITALIAN_GAME);
const pieceName = { k: 'king', q: 'queen', b: 'bishop', n: 'knight', r: 'rook', p: 'pawn' };
function MiniBoard() {
  const files = 'abcdefgh';
  const squares = [];
  for (let rank = 8; rank >= 1; rank--) {
    for (let f = 0; f < 8; f++) {
      const key = `${files[f]}${rank}` as Square;
      // The same rule as the real boards: a1 is dark, h1 light.
      const dark = isDarkSquare(key);
      const man = italian.get(key);
      const piece = man && `${pieceName[man.type]} ${man.color === 'w' ? 'white' : 'black'}`;
      squares.push(
        <div
          key={key}
          data-square={key}
          className={`miniboard__sq${dark ? ' miniboard__sq--dark' : ''}`}
        >
          {piece ? <piece className={piece} /> : null}
        </div>,
      );
    }
  }
  return (
    <div className="miniboard cg-wrap" data-testid="hero-board" aria-hidden="true">
      {squares}
    </div>
  );
}
