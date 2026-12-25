import { useMemo } from 'react';
import { Link } from 'react-router';
import { Icon, ProgressBar } from '@/components/ui';
import { buildInsights } from '@/features/games/insights';
import { activeCourse } from '@/features/learn/courseProgress';
import { COURSES } from '@/features/learn/courses';
import { trainingStreak } from '@/lib/dates';
import { useNow } from '@/lib/useNow';
import { useGames } from '@/store/games';
import { useProgress } from '@/store/progress';
import { useRepertoire } from '@/store/repertoire';
import { buildDailyPlan } from './dailyPlan';
import './home.css';

/** The day's plan at the top of the home page, for someone who has started. */
export default function TodayCard() {
  const progress = useProgress();
  const repertoireCards = useRepertoire((s) => s.cards);
  const customRepertoires = useRepertoire((s) => s.custom);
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
  const plan = useMemo(
    () =>
      buildDailyPlan(progress, { cards: repertoireCards, custom: customRepertoires }, now, workOn),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the plan depends on these slices only
    [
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
  const todo = plan.items.filter((i) => !i.done);
  const minutesLeft = todo.reduce((sum, i) => sum + i.minutes, 0);
  const moreThan = todo.some((i) => i.moreThan);

  return (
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
          <strong>{course.course.title}</strong> · {course.doneItems}/{course.totalItems} steps ·{' '}
          <Link to={course.next.to}>
            {course.doneItems ? 'Continue' : 'Start'}: {course.next.title}
          </Link>{' '}
          · <Link to={`/learn/course/${course.course.id}`}>Course overview</Link>
        </p>
      ) : null}
    </section>
  );
}
