const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const context = vm.createContext({});
for (const name of ['grid', 'layouts', 'separator-geometry', 'landing']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, `../src/js/${name}.js`), 'utf8'), context);
}
const run = code => vm.runInContext(code, context);

test('all built-in templates tile the canvas with grid-aligned corners or exact thirds at every aspect ratio', () => {
  const { getLayout, layouts, separatorArea, separatorUnionIsConvex, separatorOverlap } =
    run('({ getLayout, layouts: LAYOUTS, separatorArea, separatorUnionIsConvex, separatorOverlap })');
  const aligned = value => Math.abs(value * 16 - Math.round(value * 16)) < 1e-7 ||
    Math.abs(value - 1 / 3) < 1e-7 || Math.abs(value - 2 / 3) < 1e-7;
  for (const id of Object.keys(layouts)) {
    for (const [width, height] of [[1, 1], [1920, 1080], [1080, 1920]]) {
      const layout = getLayout(id, width, height);
      const faces = layout.faces || layout.cells.map(cell => ({ points: [
        { x: cell.x / width, y: cell.y / height },
        { x: (cell.x + cell.width) / width, y: cell.y / height },
        { x: (cell.x + cell.width) / width, y: (cell.y + cell.height) / height },
        { x: cell.x / width, y: (cell.y + cell.height) / height },
      ] }));
      let area = 0;
      faces.forEach((face, index) => {
        assert.ok(face.points.every(point => aligned(point.x) && aligned(point.y)), `${id}: off-guide corner`);
        assert.ok(separatorArea(face.points) > 0, `${id}: empty section`);
        assert.ok(separatorUnionIsConvex([face]), `${id}: concave section`);
        area += separatorArea(face.points);
        for (let other = 0; other < index; other++) {
          assert.ok(separatorOverlap(face.points, faces[other].points) < 1e-8, `${id}: overlapping sections`);
        }
      });
      assert.ok(Math.abs(area - 1) < 1e-8, `${id}: uncovered area`);
    }
  }
  const thirds = getLayout('grid_3x3', 1, 1);
  assert.equal(thirds.cells[1].x, 1 / 3);
  assert.equal(thirds.cells[1].width, 1 / 3);
});

test('parallel template dividers keep consistent angles and chevrons remain mirror-symmetric', () => {
  const { getLayout, separatorGraph } = run('({ getLayout, separatorGraph })');
  const internal = id => separatorGraph(getLayout(id, 1, 1).faces).edges.filter(edge => edge.adjacent.length === 2);
  for (const id of ['preset_3_blades', 'preset_3_ribbon',
    ...Array.from({ length: 11 }, (_, index) => `preset_${index + 10}_slanted`)]) {
    const angled = internal(id).filter(({ a, b }) => Math.abs(a.x - b.x) > 1e-8 && Math.abs(a.y - b.y) > 1e-8);
    assert.ok(angled.length > 0, `${id}: diagonal dividers missing`);
    const first = angled[0];
    const dx = first.b.x - first.a.x, dy = first.b.y - first.a.y;
    assert.ok(angled.every(({ a, b }) => Math.abs(dx * (b.y - a.y) - dy * (b.x - a.x)) < 1e-8),
      `${id}: inconsistent parallel angles`);
  }
  const key = points => points.map(point => `${point.x.toFixed(8)},${point.y.toFixed(8)}`).sort().join('|');
  for (const count of [4, 6, 8]) {
    const edges = internal(`preset_${count}_chevron`);
    const keys = new Set(edges.map(({ a, b }) => key([a, b])));
    assert.ok(edges.every(({ a, b }) => keys.has(key([a, b].map(point => ({ x: point.x, y: 1 - point.y }))))),
      `${count}-image Chevron: mirrored angles differ`);
  }
});

/** Convert a tile's box and clip path back to page coordinates. */
function corners(tile) {
  const [left, top, width, height] = ['left', 'top', 'width', 'height'].map(key => parseFloat(tile[key]) / 100);
  return tile.clipPath.slice('polygon('.length, -1).split(', ').map(pair => {
    const [x, y] = pair.split(' ').map(value => parseFloat(value) / 100);
    return { x: left + x * width, y: top + y * height };
  });
}

test('every start layout keeps its photos inside an even print border', () => {
  const gap = 0.03;
  for (const id of run('Object.values(LAYOUTS).filter(layout => LANDING_COUNTS.includes(layout.count)).map(layout => layout.id)')) {
    const tiles = run(`landingTiles('${id}', ${gap})`);
    assert.equal(tiles.length, run(`LAYOUTS['${id}'].count`), id);
    const points = Array.from(tiles).flatMap(corners);
    for (const axis of ['x', 'y']) {
      const values = points.map(point => point[axis]);
      const border = gap / 2 + gap / 2 * (1 - gap);
      assert.ok(Math.abs(Math.min(...values) - border) < 0.001, `${id} ${axis} start`);
      assert.ok(Math.abs(Math.max(...values) - (1 - border)) < 0.001, `${id} ${axis} end`);
    }
  }
});

test('hero layouts share a point count so photos can glide between them', () => {
  for (const id of run('LANDING_HERO_LAYOUTS')) {
    for (const tile of run(`landingTiles('${id}', 0.02)`)) {
      assert.equal(corners(tile).length, run('LANDING_TILE_POINTS'), id);
    }
  }
});

test('start layout cards identify the layout they open', () => {
  const markup = run("landingLayoutMarkup(LAYOUTS.preset_4_feature, 2)");
  assert.match(markup, /data-layout="preset_4_feature"/);
  assert.equal(markup.match(/class="photo-tile"/g).length, 4);
  assert.equal(markup.match(/loading="lazy" decoding="async"/g).length, 4);
});
