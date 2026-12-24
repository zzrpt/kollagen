const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const context = vm.createContext({});
for (const name of ['layouts', 'landing']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, `../src/js/${name}.js`), 'utf8'), context);
}
const run = code => vm.runInContext(code, context);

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
});
