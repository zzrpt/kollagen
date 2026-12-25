const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const context = vm.createContext({});
for (const name of ['grid', 'layouts', 'separator-geometry', 'canvas']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, `../src/js/${name}.js`), 'utf8'), context);
}
const api = vm.runInContext(`({
  generateRandomArrangement, randomArrangementMask, randomArrangementImagePolygon,
  separatorArea, separatorOverlap, separatorGraph, separatorMeshFromLayout,
  getLayout, CollageCanvas, outerShapeContains
})`, context);

function seeded(seed) {
  return () => {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

test('random sections cover the canvas and satisfy visibility and controlled-diagonal thresholds', () => {
  let diagonalCount = 0;
  for (const [count, width, height, outerRoundness] of [
    [2, 1200, 1200, 0], [9, 1920, 1080, 35],
    [20, 1080, 1920, 100], [21, 1200, 1200, 100], [40, 1920, 1080, 100],
  ]) {
    const settings = { outerRoundness, borderWidth: 15, imageGap: 15, cornerRadius: 12 };
    const layout = api.generateRandomArrangement(count, width, height, settings, null, seeded(count));
    assert.equal(layout.cells.length, count);
    assert.equal(layout.faces.length, count);
    let totalArea = 0;
    const mask = api.randomArrangementMask(width, height, settings);
    const maskArea = Math.abs(api.separatorArea(mask));
    const scale = Math.min(288 / width, 240 / height);
    const minimumSpan = Math.max(scale, Math.min(24, 0.45 * Math.sqrt(maskArea * width * height * scale ** 2 / count)));
    for (let i = 0; i < count; i++) {
      const { owner, points } = layout.faces[i];
      assert.equal(owner, i);
      totalArea += api.separatorArea(points);
      assert.ok(points.every(p => p.x >= -1e-8 && p.y >= -1e-8 && p.x <= 1 + 1e-8 && p.y <= 1 + 1e-8));
      for (let j = 0; j < i; j++) {
        assert.ok(api.separatorOverlap(points, layout.faces[j].points) <= 1e-8, 'sections must not overlap');
      }
      const visible = api.randomArrangementImagePolygon(points, mask, width, height, settings);
      assert.ok(Math.abs(api.separatorArea(visible)) >= 0.4 * maskArea / count);
      assert.ok(Math.abs(api.separatorArea(visible)) * width * height >= 1);
      assert.ok(visible.every(point => api.outerShapeContains(1, 1, outerRoundness, point.x, point.y)));
      const spans = [
        (Math.max(...visible.map(p => p.x)) - Math.min(...visible.map(p => p.x))) * width * scale,
        (Math.max(...visible.map(p => p.y)) - Math.min(...visible.map(p => p.y))) * height * scale,
      ];
      assert.ok(Math.min(...spans) >= minimumSpan);
      assert.ok(Math.max(...spans) / Math.min(...spans) <= 6);
    }
    assert.ok(Math.abs(totalArea - 1) < 1e-8);
    const tiltedLines = new Set();
    let perimeter = 0;
    for (const { a, b, adjacent } of api.separatorGraph(layout.faces).edges) {
      let dx = (b.x - a.x) * width, dy = (b.y - a.y) * height;
      const length = Math.hypot(dx, dy);
      if (adjacent.length === 1) {
        assert.ok((Math.abs(a.x - b.x) < 1e-8 && (Math.abs(a.x) < 1e-8 || Math.abs(a.x - 1) < 1e-8)) ||
          (Math.abs(a.y - b.y) < 1e-8 && (Math.abs(a.y) < 1e-8 || Math.abs(a.y - 1) < 1e-8)));
        perimeter += length;
        continue;
      }
      const angle = Math.atan2(Math.abs(dy), Math.abs(dx)) * 180 / Math.PI;
      const tilt = Math.min(angle, 90 - angle);
      assert.ok(tilt <= 15 + 1e-7);
      if (tilt < 1e-7) continue;
      assert.ok(tilt >= 10 - 1e-7);
      if (dx < 0) { dx = -dx; dy = -dy; }
      const nx = -dy / length, ny = dx / length;
      tiltedLines.add([nx.toFixed(7), ny.toFixed(7), (nx * a.x * width + ny * a.y * height).toFixed(4)].join(','));
    }
    assert.ok(tiltedLines.size <= Math.ceil((count - 1) / 3));
    diagonalCount += tiltedLines.size;
    assert.ok(Math.abs(perimeter - 2 * (width + height)) < 1e-6);
    assert.equal(api.separatorMeshFromLayout(layout, width, height).cells.length, count);
  }
  assert.ok(diagonalCount > 0, 'deterministic generations must exercise diagonal dividers');
});

test('regeneration differs and concrete geometry survives serialization without a random seed', () => {
  const random = seeded(41);
  const settings = { outerRoundness: 100, borderWidth: 15, imageGap: 15, cornerRadius: 0 };
  const first = api.generateRandomArrangement(9, 1920, 1080, settings, null, random);
  const second = api.generateRandomArrangement(9, 1920, 1080, settings, first, random);
  assert.notEqual(JSON.stringify(first.faces), JSON.stringify(second.faces));
  const restored = api.getLayout(JSON.parse(JSON.stringify(second)), 1920, 1080);
  assert.equal(JSON.stringify(restored.faces), JSON.stringify(second.faces));
});

test('impossible or repeated candidates fail within a bounded random budget', () => {
  for (const count of [0, 1, 401]) {
    assert.throws(() => api.generateRandomArrangement(count, 1200, 1200, {}), /2 to 400/);
  }
  assert.throws(() => api.generateRandomArrangement(2, 1200, 1200, { borderWidth: 600 }), /Not enough visible/);
  assert.throws(() => api.generateRandomArrangement(2, 8192, 1, {}), /Not enough visible/);
  assert.throws(() => api.generateRandomArrangement(2, 1, 1, {}), /Not enough visible/);
  const first = api.generateRandomArrangement(2, 1200, 1200, {}, null, () => 0.5);
  let draws = 0;
  assert.throws(() => api.generateRandomArrangement(2, 1200, 1200, {}, first, () => {
    draws++;
    return 0.5;
  }), /Could not find a usable/);
  assert.ok(draws > 0 && draws < 100);
});

test('generation preserves image identity, edits and settings and rolls back a failed render', () => {
  const collage = Object.create(api.CollageCanvas.prototype);
  const images = Array.from({ length: 9 }, (_, index) => ({
    src: `image-${index}`, rotation: index * 3, zoom: 120, opacity: 70,
    brightness: index, panX: 0.2, flip: { x: -1, y: 1 },
  }));
  const settings = { outerRoundness: 100, borderWidth: 15, imageGap: 15, cornerRadius: 0 };
  Object.assign(collage, {
    images, settings, canvasElement: { width: 1200, height: 1200 },
    layout: api.getLayout('grid_3x3', 1200, 1200), render() {},
  });
  const before = JSON.stringify(images);
  collage.randomizeArrangement(seeded(5));
  assert.equal(collage.images, images);
  assert.equal(JSON.stringify(images), before);
  assert.equal(collage.settings, settings);
  const previous = collage.layout;
  collage.render = () => { if (collage.layout !== previous) throw new Error('Render failed'); };
  assert.throws(() => collage.randomizeArrangement(seeded(6)), /Render failed/);
  assert.equal(collage.layout, previous);
});

test('generated layouts retain normal merge, break-apart, add and removal operations', () => {
  const collage = Object.create(api.CollageCanvas.prototype);
  Object.assign(collage, {
    images: Array.from({ length: 9 }, (_, index) => ({ src: `image-${index}`, flip: { x: 1, y: 1 } })),
    settings: {}, colorScope: { allImages: false },
    canvasElement: { width: 1200, height: 800 }, render() {}, hideFloatingMenu() {},
  });
  collage.randomizeArrangement(seeded(5));
  const direction = ['left', 'right', 'up', 'down'].find(value => collage.getMergePlan(0, value));
  assert.ok(direction);
  const removed = collage.mergeImage(0, direction);
  assert.ok(removed > 0);
  assert.equal(collage.splitImage(collage.selectedImageIndex), removed + 1);
  assert.equal(collage.images.length, 9);
  collage.addPreparedImages([{ src: 'added', flip: { x: 1, y: 1 } }]);
  assert.equal(collage.layout.cells.length, 10);
  const resetLayout = !collage.getRemovalLayout(9);
  if (resetLayout) {
    assert.throws(() => collage.removeImage(9), /requires resetting/);
    assert.equal(collage.images.length, 10);
  }
  collage.removeImage(9, { resetLayout });
  assert.equal(collage.images.length, 9);
  assert.equal(collage.layout.cells.length, 9);
});
