import { Link } from 'react-router';
import { Card, Stat, Switch } from '@/components/ui';
import { isProvisional } from '@/lib/glicko';
import { formatRating } from '@/lib/rating';
import { useNow } from '@/lib/useNow';
import { siteConfig } from '@/site.config';
import { puzzleStreak, useProgress } from '@/store/progress';
import { useSettings } from '@/store/settings';
import type { PuzzleMode } from './modes';
import { openingTagName } from './puzzleService';
import { themeDescription, themeName } from './themes';

/** What is being practised, and how this session goes. */
export function SessionCard({
  mode,
  theme,
  openings,
  puzzleId,
  rated,
  solved,
  failed,
}: {
  mode: PuzzleMode;
  theme: string | null;
  openings: string[];
  puzzleId: string | null;
  rated: boolean;
  /** Puzzles solved and missed since the trainer opened. */
  solved: number;
  failed: number;
}) {
  const progress = useProgress();
  const autoNext = useSettings((s) => s.puzzleAutoNext);
  const updateSettings = useSettings((s) => s.update);
  const opening = openings[0] ?? null;
  const streak = puzzleStreak(progress);
  return (
    <Card>
      <div className="puzzle-stats">
        {rated ? (
          <Stat
            value={formatRating(progress.puzzleRating)}
            label={
              <span data-testid="rating-label">
                Puzzle rating ± {Math.round(progress.puzzleRd)}
                {isProvisional({ rd: progress.puzzleRd }) ? ' · provisional' : ''}
              </span>
            }
          />
        ) : mode === 'daily' && !puzzleId ? (
          <DailyStat />
        ) : (
          <Stat
            value={
              theme
                ? themeName(theme)
                : opening
                  ? openings.length > 1
                    ? `${openingTagName(opening)} +${openings.length - 1}`
                    : openingTagName(opening)
                  : mode === 'woodpecker'
                    ? 'Woodpecker'
                    : mode === 'daily'
                      ? 'Daily'
                      : mode === 'review'
                        ? 'Due'
                        : mode === 'mine'
                          ? 'My puzzles'
                          : 'Practice'
            }
            label="Unrated practice"
          />
        )}
        <Stat value={`${solved} / ${solved + failed}`} label="Solved this session" />
        <Stat value={streak.current} label={`Day streak (best ${streak.best})`} />
      </div>
      {theme ? (
        <p className="small muted" style={{ marginTop: 12, marginBottom: 0 }}>
          {themeDescription(theme)} <Link to="/puzzles/themes">All themes</Link>
        </p>
      ) : opening ? (
        <p className="small muted" style={{ marginTop: 12, marginBottom: 0 }}>
          Tactics that arose from{' '}
          {openings.length > 1
            ? `these openings in real games: ${openings.map(openingTagName).join(', ')}`
            : `the ${openingTagName(opening)} in real games`}
          . <Link to="/puzzles/openings">All openings</Link>
        </p>
      ) : null}
      {!puzzleId && mode !== 'daily' ? (
        <div className="puzzle-autonext">
          <Switch
            checked={autoNext}
            onChange={(v) => updateSettings({ puzzleAutoNext: v })}
            label="Auto-advance after a solve"
          />
        </div>
      ) : null}
    </Card>
  );
}

/** Today's date, and how long until the next daily puzzle (at local midnight). */
function DailyStat() {
  const now = useNow(60_000);
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  const minutes = Math.max(1, Math.ceil((midnight.getTime() - now) / 60_000));
  const hours = Math.floor(minutes / 60);
  const left = hours > 0 ? `${hours} h ${minutes % 60} min` : `${minutes} min`;
  return (
    <Stat
      value={new Intl.DateTimeFormat(siteConfig.locale, { day: 'numeric', month: 'short' }).format(
        now,
      )}
      label={<span data-testid="daily-next">Daily puzzle · the next in {left}</span>}
    />
  );
}
