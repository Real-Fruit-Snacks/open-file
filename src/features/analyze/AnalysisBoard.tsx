import { Board, type DrawShape } from '@/components/board/Board';
import { PromotionPicker } from '@/components/board/PromotionPicker';
import { EvalBar } from '@/components/chess/EvalBar';
import type { LongColor } from '@/chess/types';
import type { UseAnalysis } from './useAnalysis';
import type { UseFixMistakes } from './useFixMistakes';

/** The board with its evaluation bar: the game's position, or the question while fixing mistakes. */
export function AnalysisBoard({
  analysis,
  fix,
  orientation,
  reportShapes,
}: {
  analysis: UseAnalysis;
  fix: UseFixMistakes;
  orientation: LongColor;
  /** What the position report points at. */
  reportShapes: DrawShape[];
}) {
  const { tree, viewed } = analysis;
  const fixOn = fix.phase !== 'off';
  const score = analysis.lines.get(1)?.score ?? null;
  return (
    <div className="trainer__board">
      <EvalBar
        score={analysis.engineOn ? score : null}
        turn={fix.board ? fix.board.turn : viewed.turn}
        orientation={orientation}
        result={fix.board ? null : viewed.result}
      />
      <div style={{ position: 'relative', flex: 1, minWidth: 0 }}>
        {/* One board throughout, so the pieces move between the game and the questions. */}
        <Board
          fen={fix.board ? fix.board.fen : viewed.fen}
          orientation={orientation}
          turnColor={fix.board ? fix.board.turn : viewed.turn}
          movableColor={fix.board ? fix.board.movable : 'both'}
          dests={fix.board ? fix.board.dests : viewed.dests}
          lastMove={fix.board ? fix.board.lastMove : viewed.lastMove}
          check={fix.board ? fix.board.check : viewed.inCheck}
          chess960={tree.chess960}
          autoShapes={
            fix.board
              ? fix.board.shapes
              : reportShapes.length
                ? reportShapes
                : analysis.bestMoveShape
          }
          onMove={(from, to) => (fixOn ? fix.play(from, to) : analysis.playMove(from, to))}
          ariaLabel={
            fix.board
              ? `Fix your mistakes, ${fix.board.turn} to move`
              : `Analysis board, ${viewed.turn} to move`
          }
        />
        {fixOn ? (
          fix.pendingPromotion ? (
            <PromotionPicker color={fix.pendingPromotion.color} onSelect={fix.resolvePromotion} />
          ) : null
        ) : analysis.pendingPromotion ? (
          <PromotionPicker
            color={analysis.pendingPromotion.color}
            onSelect={analysis.resolvePromotion}
          />
        ) : null}
      </div>
    </div>
  );
}
