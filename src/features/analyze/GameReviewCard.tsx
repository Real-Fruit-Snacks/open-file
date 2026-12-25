import { Link } from 'react-router';
import type { LongColor } from '@/chess/types';
import type { TreeNode } from '@/chess/tree';
import { EvalGraph } from '@/components/chess/EvalGraph';
import { Button, Card, ProgressBar } from '@/components/ui';
import type { MainLine, OwnPuzzleMeta } from '@/features/puzzles/ownPuzzles';
import { type ReviewDepth, useSettings } from '@/store/settings';
import { FixMistakesStart } from './FixMistakes';
import type { ReviewSummary } from './gameReview';
import { KeyMoments } from './KeyMoments';
import { moveNumberLabel } from './moveNumber';
import { SelfReviewPanel } from './SelfReviewPanel';
import { TimeChart } from './TimeChart';
import type { gameTimes } from './timeUse';
import type { UseAnalysis } from './useAnalysis';
import type { UseSelfReview } from './useSelfReview';

/** The review of the whole game: the engine's, the learner's own, and what to do with either. */
export function GameReviewCard({
  analysis,
  self,
  selfOn,
  isMain,
  mainLine,
  line,
  meta,
  learnerSide,
  times,
  onStartFix,
  refocusFix,
}: {
  analysis: UseAnalysis;
  self: UseSelfReview;
  /** Self-analysis is under way: the engine's review is out of sight. */
  selfOn: boolean;
  /** The move on the board is on the main line. */
  isMain: boolean;
  mainLine: TreeNode[];
  line: MainLine;
  meta: OwnPuzzleMeta;
  /** The side the learner played, when known. */
  learnerSide: LongColor | null;
  /** The clock times of the main line, when the game has them. */
  times: ReturnType<typeof gameTimes>;
  onStartFix: (side: LongColor) => void;
  /** Back from fixing mistakes: the button that started it takes the focus. */
  refocusFix: boolean;
}) {
  const settings = useSettings();
  const { tree, current } = analysis;
  const hasMoves = mainLine.length > 0;
  return (
    <Card>
      <div className="row row--between">
        <strong>{selfOn ? 'Your own analysis' : 'Game review'}</strong>
        {selfOn ? null : (
          <div className="row">
            {analysis.reviewProgress === null ? (
              <label className="small muted">
                Depth{' '}
                <select
                  className="select analyze__mini"
                  value={settings.reviewDepth}
                  onChange={(e) => settings.update({ reviewDepth: e.target.value as ReviewDepth })}
                  aria-label="Review depth"
                >
                  <option value="fast">fast</option>
                  <option value="balanced">balanced</option>
                  <option value="thorough">thorough</option>
                </select>
              </label>
            ) : null}
            {analysis.reviewProgress === null ? (
              <Button
                size="sm"
                variant="primary"
                onClick={analysis.startReview}
                disabled={!hasMoves || analysis.engineStatus !== 'ready'}
                title={
                  !hasMoves
                    ? 'Play or import some moves first'
                    : analysis.engineStatus !== 'ready'
                      ? 'Waiting for the engine to load'
                      : undefined
                }
              >
                {analysis.review ? 'Review again' : 'Review game'}
              </Button>
            ) : (
              <Button size="sm" variant="ghost" onClick={analysis.cancelReview}>
                Cancel
              </Button>
            )}
          </div>
        )}
      </div>
      {self.phase !== 'off' ? (
        <div style={{ marginTop: 8 }}>
          <SelfReviewPanel
            self={self}
            current={current}
            isMain={isMain}
            mainLine={mainLine}
            review={analysis.review}
            reviewProgress={analysis.reviewProgress}
            engineReady={analysis.engineStatus === 'ready'}
            label={(ply) => moveNumberLabel({ ply }, tree.startFen)}
            onSelectPly={analysis.goToPly}
            shortcutsOn={settings.keyboardShortcuts}
          />
        </div>
      ) : null}
      {analysis.reviewProgress !== null && !selfOn ? (
        <div style={{ marginTop: 8 }}>
          <ProgressBar value={analysis.reviewProgress} label="Review progress" />
          <p className="small muted" style={{ margin: '6px 0 0' }}>
            Evaluating every position… {Math.round(analysis.reviewProgress * 100)}%
            {analysis.reviewEtaMs !== null
              ? ` · about ${Math.max(1, Math.round(analysis.reviewEtaMs / 1000))} s left`
              : ''}
          </p>
        </div>
      ) : null}
      {analysis.review && !selfOn ? (
        <>
          <div style={{ marginTop: 8 }}>
            <EvalGraph
              wins={analysis.review.wins}
              judgements={analysis.review.moves.map((m) => m.judgement)}
              currentPly={isMain ? current.ply : 0}
              onSelect={analysis.goToPly}
              startMoveNumber={Number(tree.startFen.split(' ')[5] ?? 1)}
              startsWithBlack={tree.startFen.split(' ')[1] === 'b'}
            />
          </div>
          <ReviewSummaryView review={analysis.review} />
          {analysis.reviewProgress === null ? (
            <FixMistakesStart
              review={analysis.review}
              learnerSide={learnerSide}
              onStart={onStartFix}
              focus={refocusFix}
            />
          ) : null}
          <KeyMoments
            chess960={tree.chess960}
            review={analysis.review}
            currentPly={isMain ? current.ply : 0}
            onSelect={analysis.goToPly}
            startMoveNumber={Number(tree.startFen.split(' ')[5] ?? 1)}
            startsWithBlack={tree.startFen.split(' ')[1] === 'b'}
            line={line}
            meta={meta}
            learnerSide={learnerSide}
          />
          {times ? (
            <TimeChart
              times={times}
              review={analysis.review}
              currentPly={isMain ? current.ply : 0}
              onSelect={analysis.goToPly}
              startFen={tree.startFen}
              learner={learnerSide}
            />
          ) : null}
        </>
      ) : null}
      {!analysis.review && analysis.reviewProgress === null && self.phase === 'off' ? (
        <>
          <p className="small muted" style={{ margin: '8px 0 0' }}>
            Finds inaccuracies, mistakes and blunders along the main line and shows the better move.
            Play a game against the engine, then hit <Link to="/play/computer">Analyze game</Link>,
            or paste a PGN above.
            {hasMoves && analysis.engineStatus !== 'ready'
              ? analysis.engineStatus === 'error'
                ? ' The engine could not start, so the review is unavailable.'
                : ' The review starts once the engine has loaded.'
              : ''}
          </p>
          {hasMoves ? (
            <div className="row" style={{ marginTop: 8 }}>
              <Button
                size="sm"
                onClick={() => {
                  self.start();
                  analysis.goStart();
                }}
                title="Find the turning points yourself, then compare with the engine"
              >
                Analyze it yourself first
              </Button>
            </div>
          ) : null}
        </>
      ) : null}
    </Card>
  );
}

function ReviewSummaryView({ review }: { review: ReviewSummary }) {
  const rows: { label: string; side: 'white' | 'black' }[] = [
    { label: 'White', side: 'white' },
    { label: 'Black', side: 'black' },
  ];
  return (
    <table className="review-table" style={{ marginTop: 8 }}>
      <thead>
        <tr>
          <th scope="col" />
          <th scope="col">Accuracy</th>
          <th scope="col" title="Inaccuracies">
            ?!
          </th>
          <th scope="col" title="Mistakes">
            ?
          </th>
          <th scope="col" title="Blunders">
            ??
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ label, side }) => (
          <tr key={side}>
            <th scope="row">{label}</th>
            <td>{review.accuracy[side]}%</td>
            <td className="review-table__inaccuracy">{review.counts[side].inaccuracy}</td>
            <td className="review-table__mistake">{review.counts[side].mistake}</td>
            <td className="review-table__blunder">{review.counts[side].blunder}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
