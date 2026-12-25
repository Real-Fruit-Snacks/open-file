/** "12." or "12…" for the move that leads to `node`. */
export function moveNumberLabel(node: { ply: number }, startFen: string): string {
  const startsWithBlack = startFen.split(' ')[1] === 'b';
  const startMoveNumber = Number(startFen.split(' ')[5] ?? 1);
  const index = node.ply - 1 + (startsWithBlack ? 1 : 0);
  return `${startMoveNumber + Math.floor(index / 2)}${index % 2 === 0 ? '.' : '…'}`;
}
