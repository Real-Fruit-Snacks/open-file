import { San } from '@/chess/San';
import { Button, Segmented } from '@/components/ui';
import type { UseAnalysis } from './useAnalysis';

const GLYPH_OPTIONS: { value: number; label: string }[] = [
  { value: 0, label: '–' },
  { value: 1, label: '!' },
  { value: 2, label: '?' },
  { value: 3, label: '!!' },
  { value: 4, label: '??' },
  { value: 5, label: '!?' },
  { value: 6, label: '?!' },
];

/** The move on the board: its mark and comment, and what to do with its line. */
export function MoveTools({
  analysis,
  isMain,
  commentDraft,
  setCommentDraft,
  onAddToRepertoire,
}: {
  analysis: UseAnalysis;
  /** The move is on the main line, not in a variation. */
  isMain: boolean;
  /** The comment being written, or null. The page keeps it while the board moves about. */
  commentDraft: string | null;
  setCommentDraft: (draft: string | null) => void;
  /** Null when the line cannot join a repertoire. */
  onAddToRepertoire: (() => void) | null;
}) {
  const { current } = analysis;
  const currentGlyph = current.nags.find((n) => n >= 1 && n <= 6) ?? 0;
  const siblings = current.parent?.children ?? [];
  const siblingIndex = siblings.indexOf(current);

  return (
    <div className="analyze__nodetools">
      <div className="row row--between">
        <span className="small muted">
          {isMain ? 'Main line' : 'Variation'} · move <San san={current.san} />
        </span>
        <Segmented
          ariaLabel="Annotate move"
          value={currentGlyph}
          options={GLYPH_OPTIONS}
          onChange={(nag) => analysis.setGlyph(nag === 0 ? null : nag)}
        />
      </div>
      <div className="row" style={{ marginTop: 8 }}>
        {!isMain ? (
          <Button size="sm" onClick={() => analysis.makeMainLine()}>
            Make main line
          </Button>
        ) : null}
        {siblingIndex > 0 ? (
          <Button size="sm" onClick={() => analysis.promoteVariation()}>
            Move up
          </Button>
        ) : null}
        <Button size="sm" onClick={() => setCommentDraft(current.comment ?? '')}>
          {current.comment ? 'Edit comment' : 'Add comment'}
        </Button>
        {onAddToRepertoire ? (
          <Button size="sm" onClick={onAddToRepertoire}>
            Add line to repertoire
          </Button>
        ) : null}
        <Button
          size="sm"
          onClick={analysis.deleteFromHere}
          disabled={current.children.length === 0}
        >
          Delete after
        </Button>
        <Button size="sm" variant="danger" onClick={() => analysis.deleteVariation()}>
          {isMain && siblings.length === 1 ? 'Delete from here' : 'Delete variation'}
        </Button>
      </div>
      {commentDraft !== null ? (
        <div className="stack" style={{ marginTop: 8 }}>
          <textarea
            className="textarea"
            rows={2}
            value={commentDraft}
            onChange={(e) => setCommentDraft(e.target.value)}
            aria-label="Comment on this move"
            placeholder="Why this move? What is the plan?"
          />
          <div className="row">
            <Button
              size="sm"
              variant="primary"
              onClick={() => {
                analysis.setComment(commentDraft);
                setCommentDraft(null);
              }}
            >
              Save comment
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setCommentDraft(null)}>
              Cancel
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
