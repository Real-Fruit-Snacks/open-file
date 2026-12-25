import { EngineLines, EngineStatus } from '@/components/chess/EngineLines';
import { Card, Switch } from '@/components/ui';
import { useSettings } from '@/store/settings';
import type { UseAnalysis } from './useAnalysis';

/** The engine's lines for the position on the board, and how hard it looks. */
export function EngineCard({ analysis }: { analysis: UseAnalysis }) {
  const settings = useSettings();
  const { tree, viewed } = analysis;
  const moveLabel = `${viewed.moveNumber}${viewed.turn === 'black' ? '…' : '.'}`;
  return (
    <Card>
      <div className="row row--between" style={{ marginBottom: 8 }}>
        <Switch checked={analysis.engineOn} onChange={analysis.setEngineOn} label="Engine" />
        <div className="row">
          <label className="small muted">
            Lines{' '}
            <select
              className="select analyze__mini"
              value={settings.analysisLines}
              onChange={(e) => settings.update({ analysisLines: Number(e.target.value) })}
              aria-label="Number of engine lines"
            >
              {[1, 2, 3, 4, 5].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <label className="small muted">
            Depth{' '}
            <select
              className="select analyze__mini"
              value={settings.analysisDepth}
              onChange={(e) => settings.update({ analysisDepth: Number(e.target.value) })}
              aria-label="Search depth"
            >
              {[12, 15, 18, 20, 22, 24].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
      <EngineLines
        chess960={tree.chess960}
        fen={viewed.fen}
        turn={viewed.turn}
        lines={analysis.lines}
        count={settings.analysisLines}
        thinking={analysis.thinking}
        onPlayMove={analysis.playUci}
        moveLabel={moveLabel}
      />
      <div style={{ marginTop: 8 }}>
        <EngineStatus
          name={analysis.engineName}
          depth={analysis.depthReached}
          nps={analysis.nps}
          thinking={analysis.thinking}
          loading={analysis.engineStatus === 'idle' || analysis.engineStatus === 'loading'}
        />
      </div>
    </Card>
  );
}
