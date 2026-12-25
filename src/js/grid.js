const COLLAGE_GRID_DIVISIONS = 16;
const COLLAGE_COMPOSITION_GUIDES = [
  ...Array.from({ length: COLLAGE_GRID_DIVISIONS + 1 }, (_, index) => index / COLLAGE_GRID_DIVISIONS),
  1 / 3, 2 / 3,
].sort((a, b) => a - b);

function collageGridValue(value) {
  return COLLAGE_COMPOSITION_GUIDES.reduce((best, candidate) =>
    Math.abs(candidate - value) < Math.abs(best - value) - 1e-8 ? candidate : best);
}

function collageGridSegmentPoints(a, b) {
  const divisions = COLLAGE_GRID_DIVISIONS * 3;
  const x = Math.round(a.x * divisions);
  const y = Math.round(a.y * divisions);
  const dx = Math.round(b.x * divisions) - x;
  const dy = Math.round(b.y * divisions) - y;
  let steps = Math.abs(dx), remainder = Math.abs(dy);
  while (remainder) [steps, remainder] = [remainder, steps % remainder];
  if (!steps) return [{ x: x / divisions, y: y / divisions }];
  return Array.from({ length: steps + 1 }, (_, index) => ({
    x: (x + dx * index / steps) / divisions,
    y: (y + dy * index / steps) / divisions,
  })).filter(point => ['x', 'y'].every(axis =>
    Math.abs(point[axis] - collageGridValue(point[axis])) < 1e-8));
}
