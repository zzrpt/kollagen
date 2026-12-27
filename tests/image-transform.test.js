const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const elements = new Map();
const document = {
  getElementById(id) {
    if (!elements.has(id)) elements.set(id, {
      style: {},
      dataset: {},
      classList: { add() {}, remove() {} },
      querySelector() { return {}; },
      setAttribute() {},
    });
    return elements.get(id);
  },
};
const context = {
  document, Math, getLayoutIdForImageCount: () => 'grid_1x2',
  getLayout: (id, width, height) => ({ id, width, height, cells: [] }),
};
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../src/js/grid.js'), 'utf8'), context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../src/js/sliders.js'), 'utf8'), context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../src/js/kaleidoscope-warp.js'), 'utf8'), context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../src/js/kaleidoscope.js'), 'utf8'), context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../src/js/filters.js'), 'utf8'), context);
for (const name of ['canvas', 'transform']) {
  const source = fs.readFileSync(path.join(__dirname, `../src/js/${name}.js`), 'utf8');
  vm.runInContext(`${source}\nglobalThis.${name === 'canvas' ? 'CollageCanvas' : 'ImageTransformEditor'} = ${name === 'canvas' ? 'CollageCanvas' : 'ImageTransformEditor'};`, context);
}
const { CollageCanvas, ImageTransformEditor } = context;

test('global colors affect only colors and are inherited by added and replaced images, including zero opacity', async () => {
  const collage = Object.create(CollageCanvas.prototype);
  const colors = { brightness: 35, contrast: -12, saturation: 20, hue: 90, sharpness: 60, opacity: 0 };
  const original = {
    src: 'first', ...colors, rotation: 23, zoom: 175,
    panX: 0.2, panY: -0.3, flip: { x: -1, y: 1 },
  };
  const second = { ...original, src: 'second', brightness: -40, opacity: 90, rotation: -42 };
  Object.assign(collage, {
    images: [original, second], layout: { id: 'grid_1x2', cells: [{}, {}] },
    settings: {}, canvasElement: { width: 1200, height: 800 }, render() {},
    projectVersion: 0,
  });
  let changes = 0;
  collage.onChange = () => { changes++; };
  collage.setColorScope(true, 0);
  assert.equal(changes, 1);
  assert.equal(second.rotation, -42);
  assert.equal(second.opacity, 0);
  collage.updateImage(0, 'rotation', 90);
  assert.equal(second.rotation, -42);
  collage.addPreparedImages([{ ...original, src: 'third', brightness: 0, opacity: 100 }]);
  assert.equal(collage.images[2].brightness, 35);
  assert.equal(collage.images[2].hue, 90);
  assert.equal(collage.images[2].sharpness, 60);
  assert.equal(collage.images[2].opacity, 0);
  const previousImage = context.Image;
  context.Image = class { set src(value) { this.onload(); } };
  try {
    assert.equal(await collage.replaceImage(1, 'replacement'), true);
  } finally {
    context.Image = previousImage;
  }
  assert.equal(collage.images[1].opacity, 0);
  assert.equal(collage.images[1].hue, 90);
  assert.equal(collage.images[1].sharpness, 60);
  assert.equal(collage.images[1].rotation, -42);
  assert.equal(collage.images[1].zoom, 175);
  const data = collage.getCollageData();
  assert.equal(data.colorScope.values.opacity, 0);
  data.colorScope.values.opacity = 100;
  assert.equal(collage.colorScope.values.opacity, 0);
});

test('global filter is inherited by images added after applying it', () => {
  const collage = Object.create(CollageCanvas.prototype);
  Object.assign(collage, {
    images: [{ src: 'first', filter: 'halftone', filterAmount: 35 }],
    layout: { id: 'grid_1x1', cells: [{}] }, settings: {},
    canvasElement: { width: 1200, height: 800 }, filterAll: true, render() {},
  });
  collage.addPreparedImages([{ src: 'second' }]);
  assert.equal(collage.images[1].filter, 'halftone');
  assert.equal(collage.images[1].filterAmount, 35);
});

function createEditor() {
  const image = {
    img: { width: 400, height: 200 },
    zoom: 100,
    rotation: 0,
    panX: 0,
    panY: 0,
    flip: { x: 1, y: 1 },
  };
  const canvas = {
    width: 200,
    height: 120,
    clientHeight: 120,
    dataset: {},
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 200, height: 120 }),
    setPointerCapture() {},
    focus() {},
  };
  const collage = {
    canvasElement: canvas,
    images: [image],
    layout: { cells: [{ x: 0, y: 0, width: 200, height: 120 }] },
    settings: { borderWidth: 0, imageGap: 0 },
    getCanvasPoint: CollageCanvas.prototype.getCanvasPoint,
    containsCanvasPoint: CollageCanvas.prototype.containsCanvasPoint,
    getInnerCell: CollageCanvas.prototype.getInnerCell,
    getImageGeometry: CollageCanvas.prototype.getImageGeometry,
    fitLayoutToImages: CollageCanvas.prototype.fitLayoutToImages,
    hideFloatingMenu() {},
    render() {},
  };
  const editor = Object.create(ImageTransformEditor.prototype);
  Object.assign(editor, {
    collage, canvas, image, index: 0, active: true, pointers: new Map(),
    original: { zoom: 100, rotation: 0, panX: 0, panY: 0, flip: { x: 1, y: 1 } },
    panel: document.getElementById('panel'),
    frame: document.getElementById('frame'),
    syncControls() {},
  });
  return { editor, image, collage };
}

function pointer(id, x, y) {
  return { pointerId: id, pointerType: 'touch', clientX: x, clientY: y, preventDefault() {} };
}

function createKaleidoscopeEditor(changes = {}) {
  const fixture = createEditor();
  fixture.collage.mode = 'kaleidoscope';
  fixture.collage.kaleidoscope = { ...context.defaultKaleidoscope(), ...changes };
  fixture.editor.kaleidoscope = true;
  fixture.editor.original = { ...fixture.collage.kaleidoscope };
  return fixture;
}

test('direct kaleidoscope framing batches preview updates and flushes before commit', () => {
  const { editor, collage } = createKaleidoscopeEditor();
  const frames = new Map();
  let nextFrame = 0;
  let renders = 0;
  let changes = 0;
  context.requestAnimationFrame = callback => { frames.set(++nextFrame, callback); return nextFrame; };
  context.cancelAnimationFrame = id => frames.delete(id);
  collage.render = () => { renders++; };
  collage.onChange = () => { changes++; };
  try {
    editor.active = false;
    editor.start(0, true);
    editor.apply({ zoom: 60, panX: 0.1 });
    editor.apply({ zoom: 30, panX: 0.2 });
    assert.equal(frames.size, 1);
    assert.equal(renders, 0);
    const [id, callback] = frames.entries().next().value;
    frames.delete(id);
    callback();
    assert.equal(renders, 1);
    editor.apply({ zoom: 10, panX: 0.3 });
    assert.equal(collage.kaleidoscope.sourceZoom, 25);
    editor.finish(true, false);
    assert.equal(frames.size, 0);
    assert.equal(renders, 2);
    assert.equal(changes, 1);
    assert.equal(collage.kaleidoscope.panX, 0.3);
  } finally {
    delete context.requestAnimationFrame;
    delete context.cancelAnimationFrame;
  }
});

test('cancelling a pending direct framing preview restores its original source', () => {
  const { editor, collage } = createKaleidoscopeEditor();
  const original = JSON.stringify(collage.kaleidoscope);
  const frames = new Map();
  let renders = 0;
  let changes = 0;
  context.requestAnimationFrame = callback => { frames.set(1, callback); return 1; };
  context.cancelAnimationFrame = id => frames.delete(id);
  collage.render = () => { renders++; };
  collage.onChange = () => { changes++; };
  try {
    editor.active = false;
    editor.start(0, true);
    editor.apply({ zoom: 30, panX: 0.4 });
    editor.finish(false, false);
    assert.equal(frames.size, 0);
    assert.equal(JSON.stringify(collage.kaleidoscope), original);
    assert.equal(renders, 1);
    assert.equal(changes, 0);
  } finally {
    delete context.requestAnimationFrame;
    delete context.cancelAnimationFrame;
  }
});

test('direct framing restores the last rendered source if a preview fails', () => {
  const { editor, collage } = createKaleidoscopeEditor();
  const frames = new Map();
  const original = JSON.stringify(collage.kaleidoscope);
  let renders = 0;
  let reported;
  context.requestAnimationFrame = callback => { frames.set(1, callback); return 1; };
  context.cancelAnimationFrame = id => frames.delete(id);
  collage.render = () => { if (!renders++) throw new Error('allocation failed'); };
  editor.onError = error => { reported = error.message; };
  try {
    editor.active = false;
    editor.start(0, true);
    editor.apply({ zoom: 30, panX: 0.4 });
    const callback = frames.get(1);
    frames.delete(1);
    callback();
    assert.equal(JSON.stringify(collage.kaleidoscope), original);
    assert.equal(reported, 'allocation failed');
    assert.equal(renders, 2);
  } finally {
    delete context.requestAnimationFrame;
    delete context.cancelAnimationFrame;
  }
});

test('kaleidoscope gestures cannot zoom below 25 percent', () => {
  const { editor, collage } = createKaleidoscopeEditor({ sourceZoom: 30 });
  const point = { x: 120, y: 58 };
  editor.applyGesture(editor.gestureState(point), point, 0.1, 0);
  assert.equal(collage.kaleidoscope.sourceZoom, 25);
});

test('kaleidoscope crop keeps the touched source point across wedges, flips, zoom and twist', () => {
  for (const segments of [2, 8]) {
    for (const index of [0, 1]) {
      for (const flipX of [false, true]) {
        for (const flipY of [false, true]) {
          const { editor, image, collage } = createKaleidoscopeEditor({
            segments, flipX, flipY, rotation: 23, sourceRotation: -31,
            sourceZoom: 130, panX: 0.1, panY: -0.1,
          });
          const angle = 23 * Math.PI / 180 - Math.PI / 2 + (index + 0.5) * 2 * Math.PI / segments;
          const point = { x: 100 + 20 * Math.cos(angle), y: 60 + 20 * Math.sin(angle) };
          const destination = { x: 100 - 25 * Math.cos(angle), y: 60 - 25 * Math.sin(angle) };
          const start = editor.gestureState(point);
          const originalImage = JSON.stringify(image);
          assert.equal(start.wedge.index, index);
          editor.applyGesture(start, destination, 1.15, 20);
          const current = collage.kaleidoscope;
          const source = editor.sourcePoint(destination, start.wedge, current);
          assert.ok(Math.abs(source.x - (current.panX - 0.5) - start.source.x) < 1e-10);
          assert.ok(Math.abs(source.y - (current.panY - 0.5) - start.source.y) < 1e-10);
          assert.equal(current.sourceRotation, index === 1 ? -51 : -11);
          assert.equal(JSON.stringify(image), originalImage);
          assert.deepEqual(context.validateKaleidoscope(current), current);
        }
      }
    }
  }
});

test('twirled and ringed kaleidoscopes keep the touched source point under the pointer', () => {
  for (const changes of [
    { twirl: 200 }, { ringShift: 50 }, { ringShrink: 100, rings: 7 },
    { twirl: -140, ringShift: -35, ringShrink: 60, mirror: false, flipX: true, rotation: 23 },
  ]) {
    const { editor, collage } = createKaleidoscopeEditor(changes);
    const start = editor.gestureState({ x: 118, y: 52 });
    const destination = { x: 121, y: 50 };
    editor.applyGesture(start, destination, 1.1, 12);
    const touched = editor.gestureState(destination);
    assert.equal(touched.wedge.index, start.wedge.index);
    assert.equal(touched.wedge.ring, start.wedge.ring);
    assert.ok(Math.hypot(touched.source.x - start.source.x, touched.source.y - start.source.y) < 1e-10);
    assert.notEqual(collage.kaleidoscope.panX, 0);
  }
});

test('kaleidoscope rings turn by a share of a wedge and shrink to whole copies of the pattern', () => {
  const pattern = { ...context.defaultKaleidoscope(), rings: 4 };
  const unwarp = (x, y, changes) => context.kaleidoscopeUnwarp(x, y, 100, { ...pattern, ...changes });
  const near = (point, x, y) => assert.ok(Math.hypot(point.x - x, point.y - y) < 1e-9, JSON.stringify(point));

  near(unwarp(30, 40, {}), 30, 40);
  near(unwarp(100, 0, { twirl: 300 }), 100, 0);
  near(unwarp(50, 0, { twirl: 180 }), 0, -50);

  // Wedges span 45 degrees; the second ring turns once and the third twice as far.
  assert.deepEqual([90, 60, 40, 10].map(x => unwarp(x, 0, { ringShift: 100 }).ring), [0, 1, 2, 3]);
  near(unwarp(90, 0, { ringShift: 100 }), 90, 0);
  near(unwarp(40, 0, { ringShift: 100 }), 0, -40);

  near(unwarp(75, 0, { ringShrink: 100 }), 100, 0);
  near(unwarp(25, 0, { ringShrink: 100 }), 100, 0);
  near(unwarp(25, 0, { ringShrink: 50 }), 50, 0);
});

test('twirled kaleidoscopes round wedge corners at the center and along a shaped canvas', () => {
  const inside = (distance, degrees, changes = {}) => {
    const view = {
      pattern: context.defaultKaleidoscope(), width: 200, height: 200, radius: 100 * Math.SQRT2, step: Math.PI / 4,
      gap: 0, corners: 20, outline: { x: 100, y: 100, border: 0 }, ...changes,
    };
    const angle = degrees * Math.PI / 180;
    return context.kaleidoscopeInCell(distance * Math.cos(angle), distance * Math.sin(angle), distance, angle, false, 0, 1, view);
  };
  // A 20 px circle in a 45 degree wedge touches its bisector 20 / sin(22.5) - 20 = 32.3 px from the center.
  assert.equal(inside(31, 22.5), false);
  assert.equal(inside(33, 22.5), true);
  assert.equal(inside(97, 2), false);
  assert.equal(inside(97, 22.5), true);
  assert.equal(inside(97, 2, { outline: { x: 0, y: 0, border: 0 } }), true);
});

test('kaleidoscope crop wheel anchors zoom and Done or Cancel owns one transaction', () => {
  for (const commit of [false, true]) {
    const { editor, collage } = createKaleidoscopeEditor({ flipX: true, sourceRotation: 25 });
    const original = JSON.stringify(collage.kaleidoscope);
    let changes = 0;
    collage.onChange = () => { changes++; };
    const event = { clientX: 120, clientY: 40, deltaY: -100, deltaMode: 0, preventDefault() {} };
    const point = collage.getCanvasPoint(event);
    const start = editor.gestureState(point);
    editor.handleWheel(event);
    const current = collage.kaleidoscope;
    const source = editor.sourcePoint(point, start.wedge, current);
    assert.ok(current.sourceZoom > 100);
    assert.ok(Math.abs(source.x - (current.panX - 0.5) - start.source.x) < 1e-10);
    assert.ok(Math.abs(source.y - (current.panY - 0.5) - start.source.y) < 1e-10);
    assert.equal(changes, 0);
    editor.finish(commit, false);
    assert.equal(changes, commit ? 1 : 0);
    assert.equal(JSON.stringify(collage.kaleidoscope) === original, !commit);
  }
});

test('kaleidoscope wheel bursts retain their first wedge after crossing a divider', () => {
  const { editor, collage } = createKaleidoscopeEditor();
  const anchor = { clientX: 110, clientY: 40 };
  const event = { clientX: 90, clientY: 40, deltaY: -50, deltaMode: 0, preventDefault() {} };
  const point = collage.getCanvasPoint(event);
  const start = editor.gestureState(point, collage.getCanvasPoint(anchor));
  assert.notEqual(start.wedge.index, editor.wedgeAt(point).index);
  editor.handleWheel(event, true, anchor);
  const pattern = collage.kaleidoscope;
  const source = editor.sourcePoint(point, start.wedge, pattern);
  assert.ok(Math.abs(source.x - (pattern.panX - 0.5) - start.source.x) < 1e-10);
  assert.ok(Math.abs(source.y - (pattern.panY - 0.5) - start.source.y) < 1e-10);
});

test('unmirrored kaleidoscope wedges rotate in the gesture direction', () => {
  const { editor, collage } = createKaleidoscopeEditor({ mirror: false, flipY: true });
  const point = { x: 120, y: 58 };
  const start = editor.gestureState(point);
  assert.equal(start.wedge.index, 1);
  editor.applyGesture(start, point, 1, 25);
  assert.equal(collage.kaleidoscope.sourceRotation, 25);
});

test('kaleidoscope crop restores framing and reports a rendering failure', () => {
  const { editor, collage } = createKaleidoscopeEditor();
  const original = JSON.stringify(collage.kaleidoscope);
  let renders = 0;
  let reported;
  collage.render = () => { if (!renders++) throw new Error('allocation failed'); };
  editor.onError = error => { reported = error.message; };
  editor.apply({ zoom: 150 });
  assert.equal(reported, 'allocation failed');
  assert.equal(JSON.stringify(collage.kaleidoscope), original);
  assert.equal(renders, 2);
});

test('kaleidoscope double clicks do not open a crop toolbar', () => {
  const { collage } = createKaleidoscopeEditor();
  let requests = 0;
  collage.onCropRequest = index => { assert.equal(index, 0); requests++; };
  const click = (x, y, timeStamp) => ({
    clientX: x, clientY: y, timeStamp,
    preventDefault() {}, stopImmediatePropagation() {},
  });
  collage.handleCanvasClick = CollageCanvas.prototype.handleCanvasClick;
  collage.handleCanvasClick(click(110, 50, 100));
  collage.handleCanvasClick(click(110, 50, 200));
  assert.equal(requests, 0);
  collage.handleCanvasClick(click(-10, -10, 300));
  collage.handleCanvasClick(click(-10, -10, 400));
  assert.equal(requests, 0);
});

test('crop distinguishes clicks from drags and multi-touch gestures', () => {
  const { editor } = createEditor();
  editor.pointerDown(pointer(1, 80, 60));
  editor.pointerMove(pointer(1, 82, 61));
  editor.pointerUp(pointer(1, 82, 61));
  assert.equal(editor.canvasClickMoved, false);
  editor.pointerDown(pointer(1, 80, 60));
  editor.pointerMove(pointer(1, 90, 60));
  editor.pointerUp(pointer(1, 90, 60));
  assert.equal(editor.canvasClickMoved, true);
  editor.pointerDown(pointer(1, 80, 60));
  editor.pointerDown(pointer(2, 100, 60));
  assert.equal(editor.canvasClickMoved, true);
});

test('border and gap default to 15 and can be linked in either direction', () => {
  const { CollageCanvas: Canvas } = createLayoutContext();
  Canvas.prototype.setupEventListeners = function () {};
  const collage = new Canvas({ getContext() { return {}; } });
  let renders = 0;
  collage.render = () => { renders++; };
  assert.equal(collage.settings.borderWidth, 15);
  assert.equal(collage.settings.imageGap, 15);
  assert.equal(collage.settings.linkSpacing, true);

  collage.updateSettings('borderWidth', 24);
  assert.equal(collage.settings.imageGap, 24);
  assert.equal(renders, 1);
  collage.updateSettings('imageGap', 50);
  assert.equal(collage.settings.borderWidth, 50);
  collage.updateSettings('linkSpacing', false);
  collage.updateSettings('imageGap', 8);
  assert.equal(collage.settings.borderWidth, 50);
  collage.updateSettings('linkSpacing', true);
  assert.equal(collage.settings.imageGap, 8);
  collage.updateSettings('imageGap', 12);
  assert.equal(collage.settings.borderWidth, 12);
});

test('image gaps are exact and independent of the outer border', () => {
  const { getLayout } = createLayoutContext();
  const collage = {
    canvasElement: { width: 200, height: 120 },
    settings: { borderWidth: 15, imageGap: 10 },
    getInnerCell: CollageCanvas.prototype.getInnerCell,
  };
  const cells = getLayout('grid_2x2', 200, 120).cells.map(cell => collage.getInnerCell(cell));
  assert.equal(cells[0].x, 15);
  assert.equal(cells[0].y, 15);
  assert.equal(200 - (cells[1].x + cells[1].width), 15);
  assert.equal(120 - (cells[2].y + cells[2].height), 15);
  assert.equal(cells[1].x - (cells[0].x + cells[0].width), 10);
  assert.equal(cells[2].y - (cells[0].y + cells[0].height), 10);

  collage.settings.borderWidth = 3;
  collage.settings.imageGap = 11;
  const [left, right] = getLayout('grid_1x2', 200, 120).cells.map(cell => collage.getInnerCell(cell));
  assert.equal(right.x - (left.x + left.width), 11);
  assert.equal(left.x, 3);
  assert.equal(200 - (right.x + right.width), 3);

  collage.settings.imageGap = 0;
  const touching = getLayout('grid_1x2', 200, 120).cells.map(cell => collage.getInnerCell(cell));
  assert.equal(touching[1].x - (touching[0].x + touching[0].width), 0);
});

test('merged layouts share a single gap and tiny cells stay inside their bounds', () => {
  const { getLayout } = createLayoutContext();
  const collage = {
    canvasElement: { width: 600, height: 400 },
    settings: { borderWidth: 14, imageGap: 10 },
    getInnerCell: CollageCanvas.prototype.getInnerCell,
  };
  const cells = getLayout('auto_5', 600, 400).cells.map(cell => collage.getInnerCell(cell));
  assert.equal(cells[1].x - (cells[0].x + cells[0].width), 10);
  assert.equal(cells[3].x - (cells[0].x + cells[0].width), 10);
  assert.equal(cells[3].y - (cells[1].y + cells[1].height), 10);

  collage.canvasElement = { width: 5, height: 3 };
  for (const cell of getLayout('grid_4x5', 5, 3).cells) {
    const inner = collage.getInnerCell(cell);
    assert.ok(inner.width > 0 && inner.height > 0);
    assert.ok(inner.x >= cell.x && inner.y >= cell.y);
    assert.ok(inner.x + inner.width <= cell.x + cell.width + 1e-8);
    assert.ok(inner.y + inner.height <= cell.y + cell.height + 1e-8);
  }
});

test('crop overlay follows the same outer-border geometry as rendering', () => {
  const { editor, collage } = createEditor();
  collage.settings.borderWidth = 13;
  collage.settings.imageGap = 17;
  editor.positionFrame();
  assert.equal(editor.frame.style.left, '13px');
  assert.equal(editor.frame.style.top, '13px');
  assert.equal(editor.frame.style.width, '174px');
  assert.equal(editor.frame.style.height, '94px');
});

test('mesh crop overlay clips a single image face to its polygon', () => {
  const { editor, collage } = createEditor();
  collage.layout = {
    id: 'mesh',
    cells: [{ x: 0, y: 0, width: 200, height: 120 }],
    faces: [{
      owner: 0,
      points: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0.5, y: 1 }],
    }],
  };
  editor.positionFrame();
  assert.equal(editor.frame.style.clipPath, 'polygon(0% 0%, 100% 0%, 50% 100%)');
});

test('rotated and panned crops remain covered at normal or greater zoom', () => {
  const { image, collage } = createEditor();
  const cell = collage.getInnerCell(collage.layout.cells[0]);
  for (const rotation of [0, 37, 90, 145]) {
    Object.assign(image, { rotation, zoom: 150, panX: 8, panY: -8 });
    const geometry = collage.getImageGeometry(image, cell);
    const angle = rotation * Math.PI / 180;
    for (const x of [-cell.width / 2, cell.width / 2]) {
      for (const y of [-cell.height / 2, cell.height / 2]) {
        const dx = x - geometry.panX * cell.width;
        const dy = y - geometry.panY * cell.height;
        const localX = Math.cos(angle) * dx + Math.sin(angle) * dy;
        const localY = -Math.sin(angle) * dx + Math.cos(angle) * dy;
        assert.ok(Math.abs(localX) <= geometry.width / 2 + 1e-8);
        assert.ok(Math.abs(localY) <= geometry.height / 2 + 1e-8);
      }
    }
  }
});

test('wheel, drag, pinch, flip and cancel work on one transform state', () => {
  const { editor, image } = createEditor();
  let prevented = false;
  editor.handleWheel({ clientX: 100, clientY: 60, deltaY: -200, deltaMode: 0, preventDefault() { prevented = true; } });
  assert.ok(prevented && image.zoom > 100);
  editor.pointerDown(pointer(1, 80, 60));
  editor.pointerMove(pointer(1, 100, 70));
  assert.ok(image.panX > 0);

  editor.pointerDown(pointer(2, 130, 60));
  const zoomBeforePinch = image.zoom;
  editor.pointerMove(pointer(2, 170, 90));
  assert.ok(image.zoom > zoomBeforePinch);
  assert.ok(Math.abs(image.rotation) > 10);
  editor.pointerUp(pointer(2, 170, 90));
  editor.pointerMove(pointer(1, 110, 75));
  editor.pointerUp(pointer(1, 110, 75));
  editor.flip('y');
  assert.equal(image.flip.y, -1);
  editor.finish(false, false);
  assert.equal(image.zoom, 100);
  assert.equal(image.rotation, 0);
  assert.equal(image.panX, 0);
  assert.equal(image.panY, 0);
  assert.equal(image.flip.y, 1);
});

test('crop position is included in project data', () => {
  const { image, collage } = createEditor();
  Object.assign(image, { src: 'data:image/png;base64,abc', panX: 0.2, panY: -0.1 });
  const saved = CollageCanvas.prototype.getCollageData.call(collage);
  assert.equal(saved.images[0].panX, 0.2);
  assert.equal(saved.images[0].panY, -0.1);
});

test('anchored crop gestures change zoom and rotation and can be committed', () => {
  const { editor, image } = createEditor();
  const point = { x: 100, y: 60 };
  editor.applyGesture(editor.gestureState(point), point, 1.5, 30);
  editor.finish(true, false);
  assert.equal(image.zoom, 150);
  assert.equal(image.rotation, 30);
});

test('adjustment transforms affect the selected image without entering crop mode', () => {
  const { editor, image, collage } = createEditor();
  const second = { ...image, flip: { ...image.flip }, rotation: 30, zoom: 120 };
  collage.images.push(second);
  collage.layout.cells.push({ ...collage.layout.cells[0] });
  collage.selectedImageIndex = 1;
  editor.active = false;
  let changes = 0;
  collage.onChange = () => { changes++; };
  const panel = document.getElementById('adjustment-panel');
  panel.getAttribute = () => 'false';
  editor.apply({ zoom: 180 });
  editor.rotate(90);
  editor.flip('x');
  assert.equal(second.zoom, 180);
  assert.equal(second.rotation, 120);
  assert.equal(second.flip.x, -1);
  assert.equal(image.zoom, 100);
  assert.equal(image.rotation, 0);
  assert.equal(editor.active, false);
  assert.equal(changes, 3);
  panel.getAttribute = () => 'true';
  editor.rotate(90);
  assert.equal(second.rotation, 120);
  assert.equal(changes, 3);
});

test('crop mode exposes its controls and restores the canvas instructions on exit', () => {
  const { editor, collage } = createEditor();
  editor.active = false;
  const attributes = { 'aria-label': 'Edit collage', title: 'Drag to swap' };
  editor.canvas.getAttribute = name => attributes[name] ?? null;
  editor.canvas.setAttribute = (name, value) => { attributes[name] = value; };
  editor.canvas.removeAttribute = name => { delete attributes[name]; };
  collage.selectImage = index => { collage.selectedImageIndex = index; };
  const visibility = {};
  editor.panel.setAttribute = (_, value) => { visibility.toolbar = value; };
  editor.frame.setAttribute = (_, value) => { visibility.frame = value; };
  editor.start(0);
  assert.equal(visibility.toolbar, 'false');
  assert.equal(visibility.frame, 'false');
  assert.match(attributes['aria-label'], /Crop image/);
  assert.match(attributes.title, /pinch to zoom/);
  editor.finish(false, false);
  assert.equal(visibility.toolbar, 'true');
  assert.equal(visibility.frame, 'true');
  assert.equal(attributes['aria-label'], 'Edit collage');
  assert.equal(attributes.title, 'Drag to swap');
});

test('removing a hovered image preserves the selection of a later image', () => {
  const { collage } = createEditor();
  collage.images.push({}, {});
  collage.selectedImageIndex = 2;
  CollageCanvas.prototype.removeImage.call(collage, 0);
  assert.equal(collage.selectedImageIndex, 1);
});

test('export excludes selection indicators and reports encoding failure', async t => {
  const renders = [];
  const previousCreate = document.createElement;
  document.createElement = () => ({ toBlob(callback) { callback(null); } });
  t.after(() => { document.createElement = previousCreate; });
  const collage = {
    createExportBlob(...args) { return CollageCanvas.prototype.createExportBlob.call(this, ...args); },
    renderToCanvas(target, showSelection, matte) {
      renders.push([target.width, target.height, showSelection, matte]);
    },
    canvasElement: { width: 4000, height: 2000 },
  };
  await assert.rejects(CollageCanvas.prototype.exportAsImage.call(collage), /Could not encode/);
  assert.deepEqual(renders, [[4000, 2000, false, null]]);
});

test('export creates a PNG blob at the requested dimensions', async t => {
  let encoded;
  const previousCreate = document.createElement;
  document.createElement = () => ({
    toBlob(callback, mime, quality) {
      encoded = { width: this.width, height: this.height, mime, quality };
      callback(new Blob(['image'], { type: mime }));
    },
  });
  t.after(() => { document.createElement = previousCreate; });
  const renders = [];
  const collage = {
    canvasElement: { width: 1200, height: 800 },
    renderToCanvas(target, selection, matte) { renders.push([target.width, target.height, selection, matte]); },
  };

  const blob = await CollageCanvas.prototype.createExportBlob.call(
    collage, 'image/png', 1, null, { width: 3840, height: 2560 },
  );

  assert.equal(blob.type, 'image/png');
  assert.deepEqual(encoded, { width: 3840, height: 2560, mime: 'image/png', quality: 1 });
  assert.deepEqual(renders, [[3840, 2560, false, null]]);
});

test('export rendering scales artwork directly and restores the editing context on failure', () => {
  const calls = [];
  const original = {};
  const ctx = {
    save() { calls.push('save'); },
    restore() { calls.push('restore'); },
    scale(x, y) { calls.push(['scale', x, y]); },
    fillRect(...args) { calls.push(['matte', ...args]); },
  };
  const collage = {
    canvasElement: { width: 1000, height: 500 }, ctx: original,
    render(selection) {
      assert.equal(this.ctx, ctx);
      assert.equal(this.renderScale, 4);
      assert.equal(selection, false);
    },
  };
  const target = { width: 4000, height: 2000, getContext: () => ctx };
  CollageCanvas.prototype.renderToCanvas.call(collage, target, false, 'transparent');
  assert.deepEqual(calls, ['save', ['scale', 4, 4], ['matte', 0, 0, 1000, 500], 'restore']);
  assert.equal(ctx.fillStyle, '#ffffff');
  assert.equal(collage.ctx, original);
  collage.render = () => { throw new Error('render failed'); };
  assert.throws(() => CollageCanvas.prototype.renderToCanvas.call(collage, target), /render failed/);
  assert.equal(collage.ctx, original);
  assert.equal(collage.renderingTarget, undefined);
});

test('large legacy canvases render the live view at a bounded size without resizing the document', t => {
  const previousCreate = document.createElement;
  document.createElement = () => ({});
  t.after(() => { document.createElement = previousCreate; });
  const calls = [];
  const collage = {
    layout: { cells: [] },
    canvasElement: { width: 4000, height: 2000 },
    ctx: {
      clearRect(...args) { calls.push(['clear', ...args]); },
      drawImage(...args) { calls.push(['draw', ...args.slice(1)]); },
    },
    renderToCanvas(target, selection) {
      assert.equal(target.width, 1600);
      assert.equal(target.height, 800);
      assert.equal(selection, true);
    },
  };
  CollageCanvas.prototype.render.call(collage);
  assert.deepEqual(calls, [['clear', 0, 0, 4000, 2000], ['draw', 0, 0, 4000, 2000]]);
  assert.equal(collage.canvasElement.width, 4000);
  assert.equal(collage.canvasElement.height, 2000);
});

test('JPEG export uses the transparent border color as its matte without changing the artwork', async t => {
  const calls = [];
  const previousCreate = document.createElement;
  document.createElement = () => ({
    toBlob(callback, mime) { calls.push(mime); callback(null); },
  });
  t.after(() => { document.createElement = previousCreate; });
  const canvas = { width: 600, height: 240 };
  const collage = {
    settings: { outerRoundness: 100, borderColor: 'transparent' }, canvasElement: canvas,
    createExportBlob(...args) { return CollageCanvas.prototype.createExportBlob.call(this, ...args); },
    renderToCanvas(target, selection, matte) { calls.push([target.width, target.height, selection, matte]); },
  };
  await assert.rejects(CollageCanvas.prototype.exportAsImage.call(collage, 'oval.jpg', 'image/jpeg'), /Could not encode/);
  assert.deepEqual(calls, [[600, 240, false, 'transparent'], 'image/jpeg']);
});

test('PNG previews retain alpha while JPEG previews replace a transparent border color with white', () => {
  const fills = [];
  const source = {};
  const target = {
    width: 100, height: 100,
    getContext: () => ({
      clearRect() { fills.length = 0; },
      set fillStyle(value) { fills.push(value); },
      fillRect() {}, drawImage() {},
    }),
  };
  const collage = { canvasElement: source, render() {} };
  CollageCanvas.prototype.renderExportPreview.call(collage, target, 'transparent');
  assert.deepEqual(fills, ['#ffffff']);
  CollageCanvas.prototype.renderExportPreview.call(collage, target);
  assert.deepEqual(fills, []);
});

test('transparent borders clear previous artwork without painting an opaque canvas background', () => {
  const calls = [];
  const collage = Object.assign(Object.create(CollageCanvas.prototype), {
    settings: { borderColor: 'transparent', backgroundColor: '#000000', outerRoundness: 0 },
    canvasElement: { width: 100, height: 100 }, layout: { cells: [] },
    ctx: { clearRect() { calls.push('clear'); }, fillRect() { calls.push('fill'); } },
  });
  collage.render(false);
  assert.deepEqual(calls, ['clear']);
  collage.settings.borderColor = '#123456';
  collage.render(false);
  assert.deepEqual(calls, ['clear', 'clear', 'fill']);
});

test('transparent mesh gaps erase artwork inside their clipped section instead of painting a color', () => {
  const strokes = [];
  const operations = [];
  const ctx = {
    globalCompositeOperation: 'source-over',
    save() { operations.push(this.globalCompositeOperation); },
    restore() { this.globalCompositeOperation = operations.pop(); },
    beginPath() {}, moveTo() {}, lineTo() {}, closePath() {}, clip() {}, fillRect() {},
    stroke() { strokes.push([this.globalCompositeOperation, this.strokeStyle, this.lineWidth]); },
  };
  const cell = { x: 0, y: 0, width: 50, height: 100 };
  const collage = Object.assign(Object.create(CollageCanvas.prototype), {
    ctx, canvasElement: { width: 100, height: 100 },
    settings: { borderColor: 'transparent', borderWidth: 10, imageGap: 6, cornerRadius: 0 },
    layout: { faces: [
      { owner: 0, points: [{ x: 0, y: 0 }, { x: 0.5, y: 0 }, { x: 0.5, y: 1 }, { x: 0, y: 1 }] },
      { owner: 1 },
    ] },
    images: [{}], drawImage() {},
  });
  collage.drawMeshCell(cell, 0, { edges: [
    { a: { x: 0, y: 0 }, b: { x: 0, y: 1 }, adjacent: [0] },
    { a: { x: 0.5, y: 0 }, b: { x: 0.5, y: 1 }, adjacent: [0, 1] },
  ] }, false);
  assert.deepEqual(strokes, [['destination-out', '#000000', 20], ['destination-out', '#000000', 6]]);
  assert.equal(ctx.globalCompositeOperation, 'source-over');
});

test('image batch layout failure rolls back every staged addition', () => {
  const { CollageCanvas: Canvas, getLayout } = createLayoutContext();
  const collage = Object.create(Canvas.prototype);
  Object.assign(collage, {
    images: Array(19).fill({ src: 'existing' }), layout: getLayout('grid_4x5', 600, 400),
    canvasElement: { width: 600, height: 400 }, render() {},
  });
  const original = { images: collage.images, layout: collage.layout };
  assert.throws(() => collage.addPreparedImages([{ src: 'one' }, { src: 'two' }]), /at most 20/);
  assert.equal(collage.images, original.images);
  assert.equal(collage.layout, original.layout);
});

test('color adjustment fallback applies each filter in order and preserves alpha', () => {
  const adjustImageColors = vm.runInContext('adjustImageColors', context);
  const apply = (brightness, contrast, saturation) => {
    const pixels = new Uint8ClampedArray([100, 150, 200, 128]);
    adjustImageColors(pixels, { brightness, contrast, saturation });
    return [...pixels];
  };
  assert.deepEqual(apply(-100, 0, 0), [0, 0, 0, 128]);
  assert.deepEqual(apply(0, -100, 0), [128, 128, 128, 128]);
  assert.deepEqual(apply(0, 0, -100), [143, 143, 143, 128]);
  assert.deepEqual(apply(100, -100, -100), [128, 128, 128, 128]);
  const hue = new Uint8ClampedArray([255, 0, 0, 128]);
  adjustImageColors(hue, { brightness: 0, contrast: 0, saturation: 0, hue: 180 });
  assert.deepEqual([...hue], [0, 109, 109, 128]);
});

test('sharpness increases local contrast while preserving alpha and transparent edges', () => {
  const sharpen = vm.runInContext('sharpenImageData', context);
  const image = {
    width: 3, height: 1,
    data: new Uint8ClampedArray([50, 50, 50, 255, 100, 100, 100, 128, 50, 50, 50, 255]),
  };
  sharpen(image, 100);
  assert.deepEqual([...image.data], [31, 31, 31, 255, 175, 175, 175, 128, 31, 31, 31, 255]);
  const transparent = { width: 2, height: 1, data: new Uint8ClampedArray([120, 120, 120, 255, 0, 0, 0, 0]) };
  sharpen(transparent, 100);
  assert.deepEqual([...transparent.data], [120, 120, 120, 255, 0, 0, 0, 0]);
});

test('Kaleidoscope applies sharpness and invalidates its texture for both new adjustments', t => {
  const pixels = {
    width: 3, height: 1,
    data: new Uint8ClampedArray([50, 50, 50, 255, 100, 100, 100, 255, 50, 50, 50, 255]),
  };
  const contexts = [];
  document.createElement = () => {
    const ctx = {
      filter: 'none', drawImage() {}, fillRect() {},
      getImageData() { return pixels; },
      putImageData() { this.written = [...pixels.data]; },
    };
    contexts.push(ctx);
    return { getContext: () => ctx };
  };
  t.after(() => { delete document.createElement; });
  const image = {
    img: { width: 3, height: 1 }, brightness: 0, contrast: 0, saturation: 0, hue: 0, sharpness: 100,
  };
  const collage = { images: [image], kaleidoscope: { sourceZoom: 100 }, settings: { borderColor: '#ffffff' } };
  const texture = context.kaleidoscopeTexture(collage, 3);
  assert.equal(contexts[0].written[4], 175);
  assert.equal(context.kaleidoscopeTexture(collage, 3), texture);
  image.hue = 90;
  assert.notEqual(context.kaleidoscopeTexture(collage, 3), texture);
  image.sharpness = 0;
  context.kaleidoscopeTexture(collage, 3);
  assert.equal(contexts.length, 3);
});

test('drawing uses a color-adjusted intermediate canvas when filters are unavailable', t => {
  const pixels = { data: new Uint8ClampedArray([100, 150, 200, 255]) };
  const calls = [];
  const intermediate = {
    scale() {}, translate() {}, rotate() {},
    drawImage() { calls.push('source'); },
    getImageData() { return pixels; },
    putImageData() { calls.push('adjusted'); },
  };
  const intermediateCanvas = { getContext: () => intermediate };
  document.createElement = () => intermediateCanvas;
  t.after(() => { delete document.createElement; });
  const ctx = {
    save() {}, restore() {}, beginPath() {}, rect() {}, clip() {},
    translate() {}, rotate() {}, scale() {},
    drawImage(image) { calls.push(image === intermediateCanvas ? 'intermediate' : 'source'); },
  };
  const collage = {
    settings: { cornerRadius: 0 },
    getImageGeometry: () => ({ width: 10, height: 10, panX: 0, panY: 0 }),
  };
  const image = {
    img: {}, brightness: 0, contrast: 0, saturation: -100,
    rotation: 0, flip: { x: 1, y: 1 }, opacity: 60,
  };
  CollageCanvas.prototype.drawImage.call(collage, ctx, image, 0, 0, 10, 10);
  assert.deepEqual(calls, ['source', 'adjusted', 'intermediate']);
  assert.deepEqual([...pixels.data], [143, 143, 143, 255]);
  assert.equal(ctx.globalAlpha, 0.6);

  calls.length = 0;
  image.saturation = 0;
  CollageCanvas.prototype.drawImage.call(collage, ctx, image, 0, 0, 10, 10);
  assert.deepEqual(calls, ['source']);

  calls.length = 0;
  image.saturation = -100;
  ctx.filter = 'none';
  CollageCanvas.prototype.drawImage.call(collage, ctx, image, 0, 0, 10, 10);
  assert.deepEqual(calls, ['source']);
  assert.equal(ctx.filter, 'brightness(100%) contrast(100%) saturate(0%) hue-rotate(0deg)');
});

test('drawing applies hue and sharpness before compositing image opacity', t => {
  const pixels = {
    width: 3, height: 1,
    data: new Uint8ClampedArray([50, 50, 50, 255, 100, 100, 100, 255, 50, 50, 50, 255]),
  };
  const intermediate = {
    filter: 'none', scale() {}, translate() {}, rotate() {}, drawImage() {},
    getImageData() { return pixels; },
    putImageData() { this.written = [...pixels.data]; },
  };
  const canvas = { getContext: () => intermediate };
  document.createElement = () => canvas;
  t.after(() => { delete document.createElement; });
  const ctx = {
    filter: 'none', save() {}, restore() {}, beginPath() {}, rect() {}, clip() {},
    drawImage(source) { assert.equal(source, canvas); },
  };
  const collage = {
    settings: { cornerRadius: 0 },
    getImageGeometry: () => ({ width: 3, height: 1, panX: 0, panY: 0 }),
  };
  CollageCanvas.prototype.drawImage.call(collage, ctx, {
    img: {}, brightness: 0, contrast: 0, saturation: 0, hue: 90, sharpness: 100,
    rotation: 0, flip: { x: 1, y: 1 }, opacity: 60,
  }, 0, 0, 3, 1);
  assert.match(intermediate.filter, /hue-rotate\(90deg\)/);
  assert.equal(intermediate.written[4], 175);
  assert.equal(ctx.globalAlpha, 0.6);
});

test('canvas presets, custom sizes and orientation rebuild the layout', () => {
  let changes = 0;
  const collage = Object.create(CollageCanvas.prototype);
  Object.assign(collage, {
    settings: { canvasSize: 'print-a4-300', canvasOrientation: null },
    canvasElement: {},
    ctx: { getImageData() {} },
    layout: { id: 'grid_2x2' },
    render() {},
    onChange() { changes++; },
  });
  collage.setupCanvasDimensions();
  assert.equal(collage.canvasElement.width, 2480);
  assert.equal(collage.canvasElement.height, 3508);
  collage.setCanvasSize({ canvasOrientation: 'landscape' });
  assert.equal(collage.canvasElement.width, 3508);
  assert.equal(collage.layout.height, 2480);
  collage.setCanvasSize({ canvasSize: 'custom', canvasOrientation: null, customWidth: 1400, customHeight: 900 });
  collage.setCanvasSize({ canvasOrientation: 'portrait' });
  assert.equal(collage.canvasElement.width, 900);
  assert.equal(collage.canvasElement.height, 1400);
  assert.equal(collage.layout.width, 900);
  assert.equal(changes, 3);
});

test('removing and clearing images notify the collage status', () => {
  let changes = 0;
  const collage = Object.create(CollageCanvas.prototype);
  Object.assign(collage, {
    images: [{}, {}],
    selectedImageIndex: 0,
    hideFloatingMenu() {},
    render() {},
    onChange() { changes++; },
  });
  collage.removeImage(0);
  assert.equal(collage.images.length, 1);
  collage.clearImages();
  assert.equal(collage.images.length, 0);
  assert.equal(changes, 2);
});

test('unsupported canvas sizes restore the previous dimensions and layout', () => {
  const collage = Object.create(CollageCanvas.prototype);
  Object.assign(collage, {
    settings: { canvasSize: 'web-1280x720', canvasOrientation: null },
    canvasElement: {},
    layout: { id: 'grid_2x2' },
    ctx: { getImageData() { throw new Error('Canvas too large'); } },
    render() {},
  });
  collage.setupCanvasDimensions();
  assert.throws(() => collage.setCanvasSize({ canvasSize: 'print-a3-300' }), /Canvas too large/);
  assert.equal(collage.settings.canvasSize, 'web-1280x720');
  assert.equal(collage.canvasElement.width, 1280);
  assert.equal(collage.canvasElement.height, 720);
});

test('grid is rendered only in the editor and omitted from project and image exports', () => {
  const calls = [];
  const collage = {
    layout: { cells: [] },
    settings: { backgroundColor: '#000000' },
    showGrid: true,
    canvasElement: { width: 100, height: 100 },
    ctx: { clearRect() {}, fillRect() {} },
    drawGrid() { calls.push('grid'); },
  };
  CollageCanvas.prototype.render.call(collage);
  CollageCanvas.prototype.render.call(collage, false);
  assert.deepEqual(calls, ['grid']);
  collage.showGrid = false;
  CollageCanvas.prototype.render.call(collage);
  assert.deepEqual(calls, ['grid']);
  collage.settings.showGrid = true;
  collage.images = [];
  const saved = CollageCanvas.prototype.getCollageData.call(collage);
  assert.equal(saved.settings.showGrid, undefined);
  assert.equal(saved.settings.backgroundColor, '#000000');
  assert.equal(collage.settings.showGrid, true);
});

test('composition guides show the sixteen-section grid and exact thirds on both axes', () => {
  const lines = [];
  const ctx = {
    save() {}, restore() {}, beginPath() {}, stroke() {},
    moveTo(x, y) { lines.push(['move', x, y]); },
    lineTo(x, y) { lines.push(['line', x, y]); },
  };
  CollageCanvas.prototype.drawGrid.call({ canvasElement: { width: 800, height: 400 }, ctx });
  assert.equal(lines.length, 68);
  for (let i = 1; i < 16; i++) {
    assert.deepEqual(lines.slice((i - 1) * 4, i * 4), [
      ['move', i * 50, 0], ['line', i * 50, 400],
      ['move', 0, i * 25], ['line', 800, i * 25],
    ]);
  }
  for (const [index, value] of [1 / 3, 2 / 3].entries()) {
    assert.deepEqual(lines.slice(60 + index * 4, 64 + index * 4), [
      ['move', value * 800, 0], ['line', value * 800, 400],
      ['move', 0, value * 400], ['line', 800, value * 400],
    ]);
  }
});

test('outer shape progresses through a pill to an ellipse and masks rectangular and mesh hit testing', () => {
  const { CollageCanvas: Canvas, getLayout, outerShapeContains } = createLayoutContext();
  for (const [width, height] of [[400, 400], [600, 240], [240, 600]]) {
    assert.equal(outerShapeContains(width, height, 0, 0, 0), true);
    assert.equal(outerShapeContains(width, height, 50, 0, 0), false);
    assert.equal(outerShapeContains(width, height, 50, width / 2, 0), true);
    for (let angle = 0; angle < Math.PI * 2; angle += 0.1) {
      const dx = Math.cos(angle) * width / 2;
      const dy = Math.sin(angle) * height / 2;
      assert.equal(outerShapeContains(width, height, 100, width / 2 + dx, height / 2 + dy), true);
      assert.equal(outerShapeContains(width, height, 100, width / 2 + dx * 1.001, height / 2 + dy * 1.001), false);
    }
    const collage = Object.create(Canvas.prototype);
    Object.assign(collage, { settings: { outerRoundness: 100 }, canvasElement: { width, height } });
    for (const id of ['grid_2x2', 'preset_2_slash']) {
      collage.layout = getLayout(id, width, height);
      assert.equal(collage.getImageAtPoint(1, 1), null);
      assert.notEqual(collage.getImageAtPoint(width / 2, height / 2), null);
    }
  }
});

test('Outline uses equal corner radii until 50%, then smoothly expands a pill into an oval', () => {
  const { outerShapePath, outerShapeContains } = createLayoutContext();
  for (const [width, height] of [[600, 240], [240, 600], [400, 400]]) {
    const radius = Math.min(width, height) / 2;
    for (const value of [0, 25, 35, 50, 75, 100]) {
      const arcs = [];
      let rectangle = false;
      outerShapePath({
        rect() { rectangle = true; }, moveTo() {}, lineTo() {}, closePath() {},
        ellipse(cx, cy, rx, ry) { arcs.push({ cx, cy, rx, ry }); },
      }, width, height, value);
      if (!value) {
        assert.equal(rectangle, true);
        continue;
      }
      assert.equal(arcs.length, 4);
      const rx = value <= 50 ? radius * value / 50 : radius + (width / 2 - radius) * (value - 50) / 50;
      const ry = value <= 50 ? radius * value / 50 : radius + (height / 2 - radius) * (value - 50) / 50;
      for (const arc of arcs) {
        assert.equal(arc.rx, rx);
        assert.equal(arc.ry, ry);
      }
      for (const angle of [-Math.PI / 2, -Math.PI / 4, 0]) {
        const x = width - rx + rx * Math.cos(angle);
        const y = ry + ry * Math.sin(angle);
        assert.equal(outerShapeContains(width, height, value, x, y), true);
        assert.equal(outerShapeContains(width, height, value, x + 0.001, y - 0.001), false);
      }
    }
    const arcsAt = value => {
      let radii;
      outerShapePath({
        moveTo() {}, lineTo() {}, closePath() {},
        ellipse(cx, cy, rx, ry) { radii = [rx, ry]; },
      }, width, height, value);
      return radii;
    };
    for (const delta of [-0.000001, 0.000001]) {
      assert.ok(arcsAt(50 + delta).every(value => Math.abs(value - radius) < 0.00001));
    }
  }
});

test('outer shape sweeps preserve geometry and edits while restoring the mask after rendering errors', () => {
  const { CollageCanvas: Canvas, getLayout } = createLayoutContext();
  let depth = 0;
  const ctx = {
    clearRect() {}, beginPath() {}, clip() {}, moveTo() {}, lineTo() {}, ellipse() {}, closePath() {},
    fillRect() {}, stroke() {},
    save() { depth++; }, restore() { depth--; },
  };
  const collage = Object.create(Canvas.prototype);
  Object.assign(collage, {
    ctx, settings: { outerRoundness: 0, borderWidth: 15 },
    canvasElement: { width: 600, height: 240 }, layout: getLayout('grid_2x2', 600, 240),
    images: [{ zoom: 150, panX: 0.2, rotation: 23, flip: { x: -1, y: 1 }, brightness: 12 }],
    drawCell() {},
  });
  const before = JSON.stringify({ layout: collage.layout, images: collage.images, canvas: collage.canvasElement });
  for (const value of [25, 50, 100, 0]) {
    collage.updateSettings('outerRoundness', value);
    assert.equal(depth, 0);
    assert.equal(JSON.stringify({ layout: collage.layout, images: collage.images, canvas: collage.canvasElement }), before);
  }
  collage.settings.outerRoundness = 100;
  collage.drawCell = () => { throw new Error('Rendering failed'); };
  assert.throws(() => collage.render(), /Rendering failed/);
  assert.equal(depth, 0);
});

test('the 20-image layout can be selected and recalculated', () => {
  const layoutContext = {};
  vm.createContext(layoutContext);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../src/js/grid.js'), 'utf8'), layoutContext);
  const source = fs.readFileSync(path.join(__dirname, '../src/js/layouts.js'), 'utf8');
  vm.runInContext(`${source}\nglobalThis.getLayout = getLayout;`, layoutContext);
  const layout = layoutContext.getLayout('grid_4x5', 1000, 800);
  assert.equal(layout.cells.length, 20);
  assert.equal(layout.cells[19].x, 812.5);
  assert.equal(layout.cells[19].y, 600);
});

function createLayoutContext() {
  const layoutContext = {
    Image: class {
      set src(value) {
        this.width = 100;
        this.height = 100;
        if (value === 'bad') this.onerror();
        else this.onload();
      }
    },
  };
  vm.createContext(layoutContext);
  for (const name of ['grid', 'layouts', 'separator-geometry', 'canvas']) {
    const source = fs.readFileSync(path.join(__dirname, `../src/js/${name}.js`), 'utf8');
    vm.runInContext(source, layoutContext);
  }
  vm.runInContext('globalThis.getLayout = getLayout; globalThis.getLayoutIdForImageCount = getLayoutIdForImageCount; globalThis.CollageCanvas = CollageCanvas; globalThis.separatorMeshFromLayout = separatorMeshFromLayout; globalThis.separatorMoveHub = separatorMoveHub; globalThis.separatorMeshLayout = separatorMeshLayout; globalThis.roundedMeshOutline = roundedMeshOutline; globalThis.LAYOUTS = LAYOUTS;', layoutContext);
  return layoutContext;
}

test('mesh corner rounding uses the inset image boundary and ignores straight junctions', () => {
  const { roundedMeshOutline } = createLayoutContext();
  const arcs = [];
  const ctx = { moveTo() {}, arcTo(...args) { arcs.push(args); }, closePath() {} };
  roundedMeshOutline(ctx, [
    { x: 0, y: 0 }, { x: 0.5, y: 0 }, { x: 0.5, y: 0.5 },
    { x: 0.5, y: 1 }, { x: 0, y: 1 },
  ], 400, 400, 15, 15, 50);
  assert.equal(arcs.length, 4);
  const topLeft = arcs.find(([x, y]) => Math.abs(x - 15) < 1e-6 && Math.abs(y - 15) < 1e-6);
  const topRight = arcs.find(([x, y]) => Math.abs(x - 192.5) < 1e-6 && Math.abs(y - 15) < 1e-6);
  assert.ok(topLeft && topRight);
  assert.equal(topLeft[4], 50);
  assert.equal(topRight[4], 50);
});

test('rounding keeps the visible inset when a short diagonal edge disappears', () => {
  const { roundedMeshOutline } = createLayoutContext();
  const arcs = [];
  const ctx = { moveTo() {}, arcTo(...args) { arcs.push(args); }, closePath() {} };
  roundedMeshOutline(ctx, [
    { x: 0, y: 0 }, { x: 0.5, y: 0 }, { x: 0.51, y: 0.01 },
    { x: 0.5, y: 1 }, { x: 0, y: 1 },
  ], 400, 400, 15, 15, 30);
  assert.ok(arcs.length >= 3);
  assert.ok(arcs.every(args => args.every(Number.isFinite)));
});

test('shaped slices keep the requested radius where straight edges meet the circular border', () => {
  const { roundedMeshOutline } = createLayoutContext();
  const arcs = [];
  const ctx = { moveTo() {}, lineTo() {}, arc(...args) { arcs.push(args); }, closePath() {} };
  roundedMeshOutline(ctx, [
    { x: 0.5, y: 0.5 }, { x: 0.5, y: 0 }, { x: 1, y: 0 },
  ], 2000, 2000, 84, 84, 54, 100);
  assert.ok(arcs.length >= 3);
  assert.ok(arcs.every(arc => arc.every(Number.isFinite) && arc[2] === 54));
  assert.ok(arcs.some(([x, y]) =>
    Math.abs(x - (1000 + 42 + 54)) < 1e-6 && Math.abs(Math.hypot(x - 1000, y - 1000) - 862) < 0.5));
  for (const [x, y, radius, start, end] of arcs) {
    const sweep = (end - start + 2 * Math.PI) % (2 * Math.PI);
    for (let i = 0; i <= 8; i++) {
      const angle = start + sweep * i / 8;
      const px = x + radius * Math.cos(angle);
      const py = y + radius * Math.sin(angle);
      assert.ok(Math.hypot(px - 1000, py - 1000) <= 916 + 1e-6);
      assert.ok(px >= 1042 - 1e-6);
      assert.ok(px + py <= 2000 - 42 * Math.SQRT2 + 1e-6);
    }
  }
});

test('large slice radii clamp to fit ellipses and intermediate outer shapes without invalid paths', () => {
  const { roundedMeshOutline } = createLayoutContext();
  for (const roundness of [50, 100]) {
    const arcs = [];
    const ctx = { moveTo() {}, lineTo() {}, arc(...args) { arcs.push(args); }, closePath() {} };
    roundedMeshOutline(ctx, [
      { x: 0.5, y: 0.5 }, { x: 0.5, y: 0 }, { x: 1, y: 0 },
    ], 1200, 600, 25, 30, 1000, roundness);
    assert.ok(arcs.length >= 3);
    assert.ok(arcs.every(arc => arc.every(Number.isFinite) && arc[2] > 0 && arc[2] < 1000));
    assert.ok(arcs.every(arc => arc[2] === arcs[0][2]));
  }
});

test('empty rectangular and angled sections honor corner radius', () => {
  const layoutContext = createLayoutContext();
  const { getLayout, CollageCanvas: Canvas } = layoutContext;
  const graphFor = vm.runInContext('separatorGraph', layoutContext);
  let arcs = 0;
  const ctx = {
    save() {}, restore() {}, beginPath() {}, closePath() {}, clip() {},
    fillRect() {}, fillText() {}, moveTo() {}, lineTo() {}, stroke() {},
    arcTo() { arcs++; },
  };
  const collage = Object.create(Canvas.prototype);
  Object.assign(collage, {
    ctx, canvasElement: { width: 400, height: 400 }, images: [],
    selectedImageIndex: null,
    settings: { borderWidth: 15, imageGap: 15, borderColor: '#ffffff', cornerRadius: 40 },
  });
  collage.layout = getLayout('grid_1x2', 400, 400);
  collage.drawCell(collage.layout.cells[0], 0, false);
  assert.equal(arcs, 4);
  arcs = 0;
  collage.layout = getLayout('preset_2_slash', 400, 400);
  collage.drawMeshCell(collage.layout.cells[0], 0, graphFor(collage.layout.faces), false);
  assert.ok(arcs >= 3);
  collage.settings.outerRoundness = 100;
  ctx.arc = () => { arcs++; };
  for (const id of ['grid_1x2', 'preset_2_slash']) {
    arcs = 0;
    collage.layout = getLayout(id, 400, 400);
    if (collage.layout.id === 'mesh') {
      collage.drawMeshCell(collage.layout.cells[0], 0, graphFor(collage.layout.faces), false);
    } else collage.drawCell(collage.layout.cells[0], 0, false);
    assert.ok(arcs >= 3);
  }
});

test('automatic arrangements fill the canvas exactly for every supported image count', () => {
  const { getLayout, getLayoutIdForImageCount } = createLayoutContext();
  for (const [width, height] of [[1200, 500], [500, 1200]]) {
    for (let count = 1; count <= 20; count++) {
      const layout = getLayout(getLayoutIdForImageCount(count), width, height);
      assert.equal(layout.cells.length, count, `count ${count}`);
      let area = 0;
      for (let i = 0; i < count; i++) {
        const cell = layout.cells[i];
        assert.ok(cell.width > 0 && cell.height > 0);
        assert.ok(cell.x >= 0 && cell.y >= 0);
        assert.ok(cell.x + cell.width <= width + 1e-8);
        assert.ok(cell.y + cell.height <= height + 1e-8);
        area += cell.width * cell.height;
        for (let j = 0; j < i; j++) {
          const other = layout.cells[j];
          const overlapX = Math.min(cell.x + cell.width, other.x + other.width) - Math.max(cell.x, other.x);
          const overlapY = Math.min(cell.y + cell.height, other.y + other.height) - Math.max(cell.y, other.y);
          assert.ok(overlapX <= 1e-8 || overlapY <= 1e-8, `overlap at count ${count}`);
        }
      }
      assert.ok(Math.abs(area - width * height) < 1e-6, `uncovered area at count ${count}`);
    }
  }
  const five = getLayout(getLayoutIdForImageCount(5), 1200, 800);
  assert.equal(five.cells[0].height, 800);
  assert.equal(five.cells[1].height, 400);
});

test('every preset tiles the canvas with convex, usable sections', () => {
  const { getLayout, LAYOUTS, separatorArea, separatorCross } = createLayoutContext();
  for (let count = 2; count <= 20; count++) {
    const presets = Object.values(LAYOUTS).filter(layout => layout.count === count);
    assert.equal(presets.length, count <= 9 ? 5 : 4);
    for (const { id } of presets) {
      const layout = getLayout(id, 1200, 500);
      assert.equal(layout.id, 'mesh');
      assert.equal(layout.cells.length, count, id);
      for (const { points } of layout.faces) {
        assert.ok(separatorArea(points) > 0.4 / count, `${id} has a tiny section`);
        assert.ok(points.every((point, index) => separatorCross(point, points[(index + 1) % points.length],
          points[(index + 2) % points.length]) > 0), `${id} has a concave section`);
      }
    }
  }
});

test('a chosen preset fills the clicked empty section and keeps its geometry', async () => {
  const { getLayout, CollageCanvas: Canvas } = createLayoutContext();
  const collage = Object.create(Canvas.prototype);
  Object.assign(collage, {
    canvasElement: { width: 1200, height: 800 }, images: [],
    layout: getLayout('preset_3_blades', 1200, 800),
    settings: { outerRoundness: 0 },
    render() {},
  });
  const points = collage.layout.faces[2].points;
  const x = points.reduce((sum, point) => sum + point.x, 0) / points.length * 1200;
  const y = points.reduce((sum, point) => sum + point.y, 0) / points.length * 800;
  await collage.addImage('first', 2);
  assert.equal(collage.layout.cells.length, 3);
  assert.equal(collage.getImageAtPoint(x, y), 0);
  assert.equal(collage.images[0].src, 'first');
  await collage.addImage('second');
  assert.equal(collage.layout.cells.length, 3);
  assert.equal(collage.getImageAtPoint(x, y), 0);
});

test('adding and removing images continuously reflows the layout and preserves image edits', async () => {
  const { getLayout, CollageCanvas: Canvas } = createLayoutContext();
  const collage = Object.create(Canvas.prototype);
  const canvasElement = { width: 1200, height: 800 };
  Object.assign(collage, {
    canvasElement, images: [], layout: getLayout('grid_2x2', 1200, 800),
    selectedImageIndex: null, render() {}, hideFloatingMenu() {},
    settings: { canvasSize: 'custom', canvasOrientation: null, customWidth: 1200, customHeight: 800 },
    ctx: { getImageData() {} },
  });
  for (let count = 1; count <= 20; count++) {
    await collage.addImage(`image-${count}`);
    assert.equal(collage.layout.cells.length, count);
    if (count === 1) collage.images[0].rotation = 45;
  }
  await assert.rejects(collage.addImage('extra'), /at most 20/);
  assert.equal(collage.images.length, 20);
  assert.equal(collage.images[0].rotation, 45);
  for (let count = 19; count >= 1; count--) {
    collage.removeImage(1);
    assert.equal(collage.layout.cells.length, count);
    assert.equal(collage.images[0].rotation, 45);
    if (count === 5) {
      const saved = collage.getCollageData();
      collage.setCanvasSize({ customWidth: 800, customHeight: 1200 });
      assert.equal(collage.layout.id, saved.layout.id);
      assert.equal(collage.layout.cells.length, 5);
      assert.equal(getLayout(saved.layout.id, 800, 1200).cells.length, 5);
    }
  }
  const previousLayout = collage.layout;
  await assert.rejects(collage.addImage('bad'), /decoded/);
  assert.equal(collage.images.length, 1);
  assert.equal(collage.layout, previousLayout);
  collage.removeImage(0);
  assert.equal(collage.images.length, 0);
  assert.equal(collage.layout.cells.length, 1);
});

test('adding to an older incomplete layout replaces it with a fully filled arrangement', async () => {
  const { getLayout, CollageCanvas: Canvas } = createLayoutContext();
  const collage = Object.create(Canvas.prototype);
  Object.assign(collage, {
    canvasElement: { width: 1200, height: 800 },
    images: [{}, {}, {}, {}],
    layout: getLayout('asymmetric_3', 1200, 800),
    render() {},
  });
  await collage.addImage('new-image');
  assert.equal(collage.layout.id, 'auto_5');
  assert.equal(collage.layout.cells.length, 5);
  assert.equal(collage.layout.cells.reduce((area, cell) => area + cell.width * cell.height, 0), 1200 * 800);
});

function createSectionCollage(layoutContext, layoutId) {
  const { getLayout, CollageCanvas: Canvas } = layoutContext;
  const collage = Object.create(Canvas.prototype);
  const layout = getLayout(layoutId, 1200, 800);
  Object.assign(collage, {
    canvasElement: { width: 1200, height: 800 }, layout,
    images: layout.cells.map((_, index) => ({
      src: `image-${index}`, img: { width: 100, height: 100 }, flip: { x: 1, y: 1 },
      rotation: 17, zoom: 120,
    })),
    selectedImageIndex: null, render() {}, hideFloatingMenu() {},
    settings: { canvasSize: 'custom', canvasOrientation: null, customWidth: 1200, customHeight: 800 },
    ctx: { getImageData() {} },
  });
  return collage;
}

test('resetting the arrangement uses the default layout without changing images or settings', () => {
  const context = createLayoutContext();
  for (const [count, expected] of [[1, 'grid_1x1'], [3, 'asymmetric_1'], [5, 'auto_5'], [21, 'custom']]) {
    const collage = createSectionCollage(context, 'grid_2x2');
    collage.images = Array.from({ length: count }, (_, index) => ({ src: `image-${index}`, rotation: 17 }));
    const images = collage.images.slice();
    const settings = { ...collage.settings };
    let hidden = 0;
    let changes = 0;
    collage.separatorEditor = { hide() { hidden++; } };
    collage.onChange = () => { changes++; };
    collage.layout = { id: 'mesh', cells: [] };
    collage.resetArrangement();
    assert.equal(collage.layout.id, expected);
    assert.equal(collage.layout.cells.length, count);
    assert.deepEqual(collage.images, images);
    assert.deepEqual(collage.settings, settings);
    assert.equal(hidden, 1);
    assert.equal(changes, 1);
  }
});

test('angled sections retain image ownership through merge, split, resize and additions', async () => {
  const context = createLayoutContext();
  const collage = createSectionCollage(context, 'grid_2x2');
  const mesh = context.separatorMeshFromLayout(collage.layout, 1200, 800);
  const moved = context.separatorMoveHub(mesh.faces, { x: 0.5, y: 0 }, { x: 0.2, y: 0 });
  assert.ok(moved);
  collage.layout = context.separatorMeshLayout(moved, 1200, 800);
  assert.equal(collage.getImageAtPoint(780, 80), 0);
  assert.equal(collage.getImageAtPoint(900, 80), 1);
  const retained = collage.images[0];
  assert.equal(collage.mergeImage(0, 'right'), 1);
  assert.equal(collage.images[0], retained);
  assert.equal(collage.splitImage(0), 2);
  collage.setCanvasSize({ customWidth: 800, customHeight: 1200 });
  assert.equal(collage.layout.id, 'mesh');
  assert.equal(collage.getImageAtPoint(520, 120), 0);
  await collage.addImage('added');
  assert.equal(collage.layout.id, 'mesh');
  assert.equal(collage.images.length, 5);
  assert.equal(collage.layout.cells.length, 5);
});

test('adding beside or above preserves edited images and fills the new section, not other empty sections', async () => {
  for (const [direction, sourcePoint, addedPoint] of [
    ['right', [150, 200], [450, 200]],
    ['up', [300, 300], [300, 100]],
  ]) {
    const collage = createSectionCollage(createLayoutContext(), 'grid_2x2');
    collage.images.pop();
    const images = collage.images.slice();
    const empty = collage.addEmptySection(0, direction);
    assert.equal(empty, 4);
    assert.equal(collage.getImageAtPoint(...sourcePoint), 0);
    assert.equal(collage.getImageAtPoint(...addedPoint), empty);
    assert.equal(collage.getImageAtPoint(900, 600), 3);
    assert.deepEqual(collage.images, images);
    await collage.addImage('added', empty);
    assert.equal(collage.getImageAtPoint(...addedPoint), 3);
    assert.equal(collage.getImageAtPoint(900, 600), 4);
    assert.equal(collage.images[3].src, 'added');
    assert.equal(collage.images[0], images[0]);
    assert.equal(collage.images[0].rotation, 17);
  }
});

test('adding a section halves angled and merged sections by area and keeps other geometry', () => {
  const context = createLayoutContext();
  for (const direction of ['right', 'up']) {
    const collage = createSectionCollage(context, 'grid_2x2');
    const mesh = context.separatorMeshFromLayout(collage.layout, 1200, 800);
    const moved = context.separatorMoveHub(mesh.faces, { x: 0.5, y: 0 }, { x: 0.2, y: 0 });
    collage.layout = context.separatorMeshLayout(moved, 1200, 800);
    const before = collage.layout.faces.filter(face => face.owner !== 0).map(face => JSON.stringify(face));
    const newIndex = collage.addEmptySection(0, direction);
    const areas = [0, newIndex].map(owner => collage.layout.faces.filter(face => face.owner === owner)
      .reduce((sum, face) => sum + Math.abs(face.points.reduce((area, point, index, points) => {
        const next = points[(index + 1) % points.length];
        return area + point.x * next.y - point.y * next.x;
      }, 0) / 2), 0));
    assert.ok(Math.abs(areas[0] - areas[1]) < 1e-9);
    assert.deepEqual(collage.layout.faces.filter(face => face.owner !== 0 && face.owner !== newIndex)
      .map(face => JSON.stringify(face)), before);

    const merged = createSectionCollage(context, 'grid_2x2');
    merged.mergeImage(0, 'right');
    const added = merged.addEmptySection(0, direction);
    assert.equal(merged.layout.cells.length, 4);
    assert.equal(merged.getImageAtPoint(...(direction === 'right' ? [900, 200] : [600, 100])), added);
  }
});

test('adding a section rejects the image limit without changing the layout', () => {
  const collage = createSectionCollage(createLayoutContext(), 'grid_4x5');
  const layout = collage.layout;
  assert.throws(() => collage.addEmptySection(0, 'right'), /at most 20/);
  assert.equal(collage.layout, layout);
  assert.equal(collage.images.length, 20);
});

test('adding a section works in each triangular preset section', () => {
  const context = createLayoutContext();
  for (const direction of ['right', 'up']) {
    for (let index = 0; index < 3; index++) {
      const collage = createSectionCollage(context, 'preset_3_blades');
      const empty = collage.addEmptySection(index, direction);
      assert.equal(empty, 3);
      assert.equal(collage.layout.cells.length, 4);
      assert.equal(collage.images.length, 3);
    }
  }
});

test('rectangular merges retain the initiating image across multiple neighbors and split into independent pieces', () => {
  const collage = createSectionCollage(createLayoutContext(), 'grid_2x2');
  const retained = collage.images[0];
  assert.equal(collage.mergeImage(0, 'right'), 1);
  assert.equal(collage.images.length, 3);
  assert.equal(collage.mergeImage(0, 'down'), 2);
  assert.equal(collage.images.length, 1);
  assert.equal(collage.images[0], retained);
  assert.equal(collage.layout.cells[0].width, 1200);
  assert.equal(collage.layout.cells[0].height, 800);
  assert.equal(collage.splitImage(0), 4);
  assert.equal(collage.images.length, 4);
  assert.ok(collage.images.every(image => image.src === 'image-0' && image.rotation === 17));
  collage.images[1].flip.x = -1;
  collage.images[1].rotation = 90;
  assert.equal(collage.images[0].flip.x, 1);
  assert.equal(collage.images[0].rotation, 17);
  collage.setCanvasSize({ customWidth: 600, customHeight: 1000 });
  assert.equal(collage.layout.cells[3].x, 300);
  assert.equal(collage.layout.cells[3].y, 500);
});

test('merge availability excludes partial edges and split restores automatic merged cells', () => {
  const collage = createSectionCollage(createLayoutContext(), 'asymmetric_1');
  assert.equal(collage.getMergePlan(1, 'left'), null);
  assert.equal(collage.canSplitImage(0), true);
  assert.equal(collage.mergeImage(0, 'right'), 2);
  assert.equal(collage.splitImage(0), 4);
  assert.ok(collage.images.every(image => image.src === 'image-0'));
});

test('custom sections survive additions and removals without empty slots', async () => {
  const collage = createSectionCollage(createLayoutContext(), 'grid_2x2');
  collage.mergeImage(0, 'right');
  await collage.addImage('added');
  assert.equal(collage.images.length, 4);
  assert.equal(collage.layout.regions[0].parts.length, 2);
  assert.equal(collage.images[0].src, 'image-0');
  assert.equal(collage.images[3].src, 'added');
  assert.equal(collage.canRemoveImage(1), true);
  collage.removeImage(1);
  assert.equal(collage.images.length, 3);
  assert.equal(collage.layout.regions[0].parts.length, 2);
  assert.equal(collage.layout.cells.length, 3);
  const area = collage.layout.cells.reduce((sum, cell) => sum + cell.width * cell.height, 0);
  assert.ok(Math.abs(area - 1200 * 800) < 1e-6);
});

test('removal that cannot preserve a custom arrangement requires an explicit reset', () => {
  const { getLayout } = createLayoutContext();
  const collage = createSectionCollage(createLayoutContext(), 'grid_2x2');
  const rects = [
    [1, 1, 1, 1], [0, 0, 2, 1], [2, 0, 1, 2], [1, 2, 2, 1], [0, 1, 1, 2],
  ].map(([x, y, width, height]) => ({ x: x / 3, y: y / 3, width: width / 3, height: height / 3 }));
  collage.layout = getLayout({ id: 'custom', regions: rects.map(rect => ({ ...rect, parts: [rect] })) }, 1200, 800);
  collage.images.push({ ...collage.images[0] });
  assert.equal(collage.canRemoveImage(0), false);
  assert.throws(() => collage.removeImage(0), /requires resetting/);
  assert.equal(collage.images.length, 5);
  collage.removeImage(0, { resetLayout: true });
  assert.equal(collage.images.length, 4);
  assert.equal(collage.layout.id, 'grid_2x2');
});

test('splitting can exceed the import limit and remains resizable and editable', async () => {
  const collage = createSectionCollage(createLayoutContext(), 'grid_4x5');
  collage.mergeImage(0, 'right');
  await collage.addImage('added-1');
  collage.mergeImage(0, 'right');
  await collage.addImage('added-2');
  assert.equal(collage.images.length, 20);
  assert.equal(collage.splitImage(0), 3);
  assert.equal(collage.images.length, 22);
  await assert.rejects(collage.addImage('extra'), /at most 20/);
  collage.setCanvasSize({ customWidth: 800, customHeight: 600 });
  assert.equal(collage.layout.cells.length, 22);
  assert.equal(collage.images.length, 22);
  collage.removeImage(0, { resetLayout: true });
  assert.equal(collage.layout.cells.length, 21);
  assert.equal(collage.images.length, 21);
});

function createImageControlsFixture() {
  const context = createLayoutContext();
  const handlers = { canvas: {}, menu: {}, viewport: {} };
  const attributes = { 'aria-hidden': 'true' };
  const canvasRect = { left: 100, top: 50, width: 600, height: 400 };
  const panel = {
    style: {},
    getBoundingClientRect() {
      return {
        width: Math.min(180, parseFloat(this.style.maxWidth) || 180),
        height: Math.min(120, parseFloat(this.style.maxHeight) || 120),
      };
    },
  };
  const arrows = ['up', 'left', 'right', 'down'].map(direction => ({ dataset: { mergeDirection: direction } }));
  const split = {};
  const crop = { focus() { context.document.activeElement = crop; } };
  const menu = {
    dataset: {},
    getAttribute: name => attributes[name],
    setAttribute(name, value) { attributes[name] = value; },
    addEventListener(name, handler) { handlers.menu[name] = handler; },
    querySelectorAll: () => arrows,
    querySelector(selector) {
      if (selector === '.image-control-panel') return panel;
      if (selector === '[data-action="split"]') return split;
      if (selector === '[data-action="crop"]') return crop;
      return null;
    },
  };
  const timers = new Map();
  let nextTimer = 0;
  context.setTimeout = callback => { const id = ++nextTimer; timers.set(id, callback); return id; };
  context.clearTimeout = id => timers.delete(id);
  context.document = {
    activeElement: null,
    getElementById: id => ({ 'floating-menu': menu })[id],
    querySelector: selector => selector.includes('crop') ? crop : panel,
  };
  context.window = {
    addEventListener() {},
    visualViewport: {
      offsetLeft: 200, offsetTop: 100, width: 400, height: 300,
      addEventListener(name, handler) { handlers.viewport[name] = handler; },
    },
  };
  const collage = createSectionCollage(context, 'grid_2x2');
  delete collage.hideFloatingMenu;
  Object.assign(collage.settings, { borderWidth: 15, imageGap: 15 });
  collage.canvasElement = {
    width: 1200, height: 800,
    addEventListener(name, handler) { handlers.canvas[name] = handler; },
    getBoundingClientRect: () => canvasRect,
    focus() { context.document.activeElement = this; },
  };
  collage.setupEventListeners();
  return { context, collage, handlers, menu, panel, arrows, split, crop, canvasRect,
    runTimers() { for (const [id, callback] of timers) { timers.delete(id); callback(); } } };
}

test('one click selects a photo and shows its tools without taking focus', () => {
  const { context, collage, handlers, menu, arrows, split, crop } = createImageControlsFixture();
  const point = { pointerType: 'mouse', buttons: 0, clientX: 550, clientY: 150, timeStamp: 10 };
  handlers.canvas.pointermove(point);
  assert.equal(menu.getAttribute('aria-hidden'), 'true');
  handlers.canvas.click(point);
  assert.equal(collage.selectedImageIndex, 1);
  assert.equal(menu.dataset.selectedImage, 1);
  assert.equal(menu.getAttribute('aria-hidden'), 'false');
  assert.notEqual(context.document.activeElement, crop);
  assert.deepEqual(arrows.map(arrow => [arrow.dataset.mergeDirection, arrow.hidden]), [
    ['up', true], ['left', false], ['right', true], ['down', false],
  ]);
  assert.equal(split.hidden, true);
});

test('arrow keys move the photo tools and Enter focuses them', () => {
  const { context, collage, menu, crop } = createImageControlsFixture();
  collage.selectImage(1);
  collage.handleCanvasKeydown({ key: 'ArrowDown', preventDefault() {} });
  assert.equal(menu.dataset.selectedImage, 2);
  assert.notEqual(context.document.activeElement, crop);
  collage.handleCanvasKeydown({ key: 'Enter', preventDefault() {} });
  assert.equal(context.document.activeElement, crop);
});

test('double-click and double-tap crop only the same nearby image and hide its tools', () => {
  for (const pointerType of ['mouse', 'touch']) {
    const { collage, handlers, menu } = createImageControlsFixture();
    const cropped = [];
    collage.onCropRequest = index => { cropped.push(index); collage.hideFloatingMenu(); };
    const click = (timeStamp, clientX = 550, clientY = 150) => ({
      pointerType, timeStamp, clientX, clientY, preventDefault() {}, stopImmediatePropagation() {},
    });
    handlers.canvas.click(click(100));
    handlers.canvas.click(click(300, 555, 152));
    assert.deepEqual(cropped, [1]);
    assert.equal(menu.getAttribute('aria-hidden'), 'true');
  }
});

test('separate taps and a drag do not start cropping', () => {
  const { collage, handlers } = createImageControlsFixture();
  let crops = 0;
  collage.onCropRequest = () => { crops++; };
  const click = (timeStamp, clientX) => ({ pointerType: 'touch', timeStamp, clientX, clientY: 150 });
  handlers.canvas.click(click(100, 550));
  handlers.canvas.click(click(200, 200));
  handlers.canvas.pointerdown({ pointerId: 1, pointerType: 'touch', clientX: 200, clientY: 150 });
  handlers.canvas.pointermove({ pointerId: 1, pointerType: 'touch', clientX: 230, clientY: 150 });
  handlers.canvas.click(click(300, 200));
  handlers.canvas.click(click(1000, 200));
  assert.equal(crops, 0);
});

test('photo tools sit beside the photo and stay within the visual viewport', () => {
  const { context, collage, handlers, panel, canvasRect } = createImageControlsFixture();
  Object.assign(context.window.visualViewport, { offsetLeft: 0, offsetTop: 0, width: 1200, height: 800 });
  const photo = index => context.canvasScreenMapping(collage.canvasElement).bounds(collage.getInnerCell(collage.layout.cells[index]));
  collage.updateFloatingMenu(1);
  assert.equal(parseFloat(panel.style.top), photo(1).top + photo(1).height + 12);
  collage.updateFloatingMenu(3);
  assert.equal(parseFloat(panel.style.top) + 120 + 12, photo(3).top);
  canvasRect.left -= 80;
  handlers.viewport.scroll();
  assert.equal(parseFloat(panel.style.left), photo(3).left + photo(3).width / 2);
  Object.assign(context.window.visualViewport, { offsetLeft: 700, offsetTop: 100, width: 200, height: 300 });
  handlers.viewport.scroll();
  assert.equal(panel.style.left, '800px');
  assert.equal(panel.style.maxWidth, '176px');
  const top = parseFloat(panel.style.top);
  assert.ok(top >= 112 && top + 120 <= 388);
});

test('active crop frames follow scroll and visual viewport changes', () => {
  const context = createLayoutContext();
  const windowListeners = {};
  const viewportListeners = {};
  context.document = { getElementById: () => ({ addEventListener() {} }) };
  context.window = {
    addEventListener(type, handler) { windowListeners[type] = handler; },
    visualViewport: { addEventListener(type, handler) { viewportListeners[type] = handler; } },
  };
  const source = fs.readFileSync(path.join(__dirname, '../src/js/transform.js'), 'utf8');
  vm.runInContext(`${source}\nglobalThis.ImageTransformEditor = ImageTransformEditor;`, context);
  const editor = Object.create(context.ImageTransformEditor.prototype);
  let updates = 0;
  Object.assign(editor, {
    active: true,
    canvas: { addEventListener() {} },
    zoom: { addEventListener() {} },
    rotation: { addEventListener() {} },
    positionFrame() { updates++; },
  });
  editor.setupListeners();
  windowListeners.scroll();
  viewportListeners.resize();
  viewportListeners.scroll();
  assert.equal(updates, 3);
  editor.active = false;
  viewportListeners.scroll();
  assert.equal(updates, 3);
});

test('shuffled patterns are valid, legible and always change the segment count', () => {
  const { randomKaleidoscope, validateKaleidoscope, defaultKaleidoscope } = context;
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // Only the right half of this photo has any detail.
  const sample = (u, v) => (Math.abs(u) % 1 > 0.5 && Math.floor(v * 10) % 2 ? [255, 255, 255] : [0, 0, 0]);
  let previous = defaultKaleidoscope();
  for (let run = 0; run < 400; run++) {
    const next = randomKaleidoscope(previous, { width: 1600, height: 900 }, sample, random);
    validateKaleidoscope(next);
    assert.notEqual(next.segments, previous.segments);
    assert.ok(!next.mirror || next.segments % 2 === 0, 'mirrored joins need an even count');
    assert.ok(Math.abs(next.twirl) <= 220 - next.segments * 6 || Math.abs(next.twirl) <= 60);
    previous = next;
  }
});

test('filters can be shared, changed and removed without touching other edits', () => {
  const collage = Object.create(CollageCanvas.prototype);
  collage.render = () => {};
  collage.fitLayoutToImages = () => {};
  collage.images = [{ zoom: 120 }, { zoom: 80, filter: 'ink', filterAmount: 30 }];
  collage.setImageFilter(0, { filter: 'halftone', filterAmount: 100 });
  assert.equal(collage.images[1].filter, 'ink');
  collage.setFilterScope(true, 0);
  collage.setImageFilter(1, { filterAmount: 55 });
  collage.insertPreparedImage({ zoom: 100 }, null);
  assert.deepEqual(JSON.parse(JSON.stringify(collage.images)), [120, 80, 100].map(zoom => ({ zoom, filter: 'halftone', filterAmount: 55 })));
  collage.setImageFilter(0, { filter: null });
  assert.deepEqual(JSON.parse(JSON.stringify(collage.images)), [120, 80, 100].map(zoom => ({ zoom })));
});

test('a blended filter keeps the opacity of the photo', () => {
  const layers = [];
  const ctx = { globalAlpha: 1, drawImage: source => layers.push([source, ctx.globalAlpha]) };
  vm.runInContext("filteredPhotos.set(sample.img, { filter: 'ink', limit: 2048, canvas: 'effect' })",
    Object.assign(context, { sample: { img: { width: 10, height: 10 }, filter: 'ink', filterAmount: 25 } }));
  context.drawFilteredPhoto(ctx, context.sample, 0.6, 1, 0, 0, 10, 10);
  const [[photo, under], [effect, over]] = layers;
  assert.equal(photo, context.sample.img);
  assert.equal(effect, 'effect');
  assert.ok(Math.abs(over - 0.15) < 1e-9);
  assert.ok(Math.abs(under * (1 - over) - 0.45) < 1e-9);
});
