import { San } from '@/chess/San';
import type { LongColor, Uci } from '@/chess/types';
import { Card } from '@/components/ui';
import { describeCategory, describeDtm, type TablebaseCategory } from '@/lib/tablebase';
import type { TablebaseState } from './useAnalysis';

function categoryClass(category: TablebaseCategory): string {
  if (category === 'win' || category === 'cursed-win' || category === 'maybe-win') return 'win';
  if (category === 'loss' || category === 'blessed-loss' || category === 'maybe-loss') {
    return 'loss';
  }
  return 'draw';
}

/** The tablebase's verdict on an endgame, with every move's outcome. */
export function TablebaseCard({
  tablebase,
  turn,
  onPlay,
}: {
  tablebase: TablebaseState;
  turn: LongColor;
  onPlay: (uci: Uci) => void;
}) {
  if (tablebase.status === 'off') return null;
  return (
    <Card>
      <div className="row row--between">
        <strong>Tablebase</strong>
        <span className="small muted">Lichess · 7 pieces or fewer</span>
      </div>
      {tablebase.status === 'loading' ? (
        <p className="small muted" style={{ margin: '6px 0 0' }}>
          Looking up…
        </p>
      ) : tablebase.status === 'error' ? (
        <p className="small muted" style={{ margin: '6px 0 0' }}>
          Unavailable: {tablebase.message}
        </p>
      ) : (
        <>
          <p style={{ margin: '6px 0 0' }}>
            <strong>{describeCategory(tablebase.result.category)}</strong> for {turn}
            {tablebase.result.dtm !== null
              ? ` · ${describeDtm(tablebase.result.dtm)}`
              : tablebase.result.dtz !== null && tablebase.result.category !== 'draw'
                ? ` · DTZ ${Math.abs(tablebase.result.dtz)}`
                : ''}
          </p>
          <div className="tablebase__moves">
            {tablebase.result.moves.slice(0, 12).map((m) => (
              <button
                type="button"
                key={m.uci}
                className={`tablebase__move tablebase__move--${categoryClass(m.outcome)}`}
                onClick={() => onPlay(m.uci)}
                title={`${describeCategory(m.outcome)}${m.dtm !== null ? `, ${describeDtm(m.dtm)} (DTM ${Math.abs(m.dtm)} half-moves)` : m.dtz !== null ? `, DTZ ${Math.abs(m.dtz)}` : ''}`}
              >
                <San san={m.san} />
              </button>
            ))}
          </div>
        </>
      )}
    </Card>
  );
}
