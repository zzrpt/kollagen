const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const context = vm.createContext({});
for (const name of ['grid', 'separator-geometry', 'canvas', 'separators']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, `../src/js/${name}.js`), 'utf8'), context);
}
vm.runInContext(`globalThis.api = {
  SeparatorEditor, CollageCanvas, separatorMeshLayout, separatorGraph, separatorSelectableEdges,
  separatorMoveHub, separatorPreservesConvexity, separatorArea
};`, context);
const api = context.api;

const rect = (x, y, width, height) => [
  { x, y }, { x: x + width, y }, { x: x + width, y: y + height }, { x, y: y + height },
];

test('clipped dividers are selectable on canvas without selecting hidden artwork', () => {
  const editor = Object.create(api.SeparatorEditor.prototype);
  editor.canvas = { width: 400, height: 400, getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 400 }) };
  editor.collage = Object.assign(Object.create(api.CollageCanvas.prototype), {
    canvasElement: editor.canvas, resizeActive: true, settings: { outerRoundness: 100 },
    layout: api.separatorMeshLayout([
      { owner: 0, points: rect(0, 0, 0.1, 1) },
      { owner: 1, points: rect(0.1, 0, 0.9, 1) },
    ], 400, 400),
  });
  assert.equal(editor.getClippedEdges().length, 1);
  editor.collage.resizeActive = false;
  assert.ok(editor.nearest({ clientX: 40, clientY: 1 }));
  assert.equal(editor.collage.getImageAtPoint(40, 1), null);
  assert.equal(editor.nearest({ clientX: 390, clientY: 1 }), null);
  assert.equal(editor.nearest({ clientX: 40, clientY: -1 }), null);
  assert.ok(editor.nearest({ clientX: 40, clientY: 200 }));
  editor.collage.settings.outerRoundness = 0;
  assert.equal(editor.getClippedEdges().length, 0);
});

test('clipped divider hints are editor-only and confined to outside the artwork', () => {
  const calls = [];
  const collage = Object.create(api.CollageCanvas.prototype);
  Object.assign(collage, {
    settings: { outerRoundness: 100, borderWidth: 0 }, layout: { cells: [] },
    canvasElement: { width: 400, height: 400 },
    separatorEditor: { getClippedEdges: () => [{ a: { x: 0.1, y: 0 }, b: { x: 0, y: 0.1 } }] },
    ctx: {
      save() {}, restore() {}, clearRect() {}, fillRect() {}, beginPath() {}, rect() {},
      ellipse() {}, closePath() {}, moveTo() {}, lineTo() {}, setLineDash() {},
      clip(rule) { if (rule) calls.push(rule); },
      stroke() { calls.push('hint'); },
    },
  });
  collage.render();
  assert.deepEqual(calls, ['evenodd', 'hint']);
  calls.length = 0;
  collage.render(false);
  assert.deepEqual(calls, []);
});

function editorFor(faces, hub) {
  const mesh = api.separatorMeshLayout(faces, 400, 400);
  const graph = api.separatorGraph(mesh.faces);
  const edge = api.separatorSelectableEdges(mesh.faces, graph).find(item =>
    item.hubs.some(point => Math.hypot(point.x - hub.x, point.y - hub.y) < 1e-8));
  assert.ok(edge);
  const editor = Object.create(api.SeparatorEditor.prototype);
  Object.assign(editor, {
    canvas: { width: 400, height: 400 },
    collage: { layout: mesh, render() {} },
    layer: { dataset: {} },
    guide: { hidden: true, dataset: {}, style: {}, parentElement: { getBoundingClientRect: () => ({ left: 0, top: 0 }) } },
    selected: edge,
    position() {},
    drag: {
      mesh, edge, hub, originalLayout: mesh, vertices: graph.vertices,
      rect: { width: 400, height: 400 },
    },
  });
  return editor;
}

test('dragged junctions land on composition guides on both axes instead of stopping between lines', () => {
  const faces = [
    rect(0, 0, 0.5, 0.5), rect(0.5, 0, 0.5, 0.5),
    rect(0, 0.5, 0.5, 0.5), rect(0.5, 0.5, 0.5, 0.5),
  ].map((points, owner) => ({ points, owner }));
  const editor = editorFor(faces, { x: 0.5, y: 0.5 });
  editor.applyDrag(23, -22);
  assert.ok(editor.selected.hubs.some(point => Math.abs(point.x - 0.5625) < 1e-8 && Math.abs(point.y - 0.4375) < 1e-8));
  assert.equal(editor.guide.hidden, false);
  editor.applyDrag(12, -12);
  assert.ok(editor.selected.hubs.some(point => Math.abs(point.x - 0.5) < 1e-8 && Math.abs(point.y - 0.5) < 1e-8));
  assert.equal(editor.guide.hidden, true);
});

test('canvas-edge junctions snap to sixteenth-grid lines without leaving the edge', () => {
  const faces = [
    { owner: 0, points: rect(0, 0, 0.5, 1) },
    { owner: 1, points: rect(0.5, 0, 0.5, 1) },
  ];
  const editor = editorFor(faces, { x: 0.5, y: 0 });
  editor.applyDrag(23, 30);
  assert.ok(editor.selected.hubs.some(point => Math.abs(point.x - 0.5625) < 1e-8 && point.y === 0));
});

test('turning snapping off allows precise junction movement and hides snap guides', () => {
  const faces = [
    rect(0, 0, 0.5, 0.5), rect(0.5, 0, 0.5, 0.5),
    rect(0, 0.5, 0.5, 0.5), rect(0.5, 0.5, 0.5, 0.5),
  ].map((points, owner) => ({ points, owner }));
  const editor = editorFor(faces, { x: 0.5, y: 0.5 });
  editor.collage.snapToGrid = false;
  editor.applyDrag(23, -22);
  assert.ok(editor.selected.hubs.some(point =>
    Math.abs(point.x - 0.5575) < 1e-8 && Math.abs(point.y - 0.445) < 1e-8));
  assert.equal(editor.guide.hidden, true);
  editor.collage.snapToGrid = true;
  editor.applyDrag(23, -22);
  assert.ok(editor.selected.hubs.some(point =>
    Math.abs(point.x - 0.5625) < 1e-8 && Math.abs(point.y - 0.4375) < 1e-8));
  assert.equal(editor.guide.hidden, false);
});

test('junction movement slides before concavity and can be reversed', () => {
  const grid = [
    rect(0, 0, 0.5, 0.5), rect(0.5, 0, 0.5, 0.5),
    rect(0, 0.5, 0.5, 0.5), rect(0.5, 0.5, 0.5, 0.5),
  ].map((points, owner) => ({ points, owner }));
  const angled = api.separatorMoveHub(grid, { x: 0.5, y: 0 }, { x: -0.3, y: 0 });
  const editor = editorFor(angled, { x: 0.5, y: 0.5 });
  editor.applyDrag(0, -160, false);
  assert.equal(editor.layer.dataset.limited, 'true');
  assert.ok(api.separatorPreservesConvexity(angled, editor.collage.layout.faces));
  const limitedHub = editor.selected.hubs.find(point => point.x < 0.5 && point.y > 0 && point.y < 0.5);
  assert.ok(limitedHub);
  editor.applyDrag(0, -40, false);
  assert.equal(editor.layer.dataset.limited, 'false');
  const returnedHub = editor.selected.hubs.find(point => Math.abs(point.x - 0.5) < 1e-8 && point.y > 0);
  assert.ok(Math.abs(returnedHub.y - 0.4) < 1e-8);
  editor.applyDrag(0, 0, false);
  assert.equal(editor.collage.layout, editor.drag.originalLayout);

  const keyboard = editorFor(angled, { x: 0.5, y: 0.5 });
  keyboard.applyDrag(0, -160, false, false);
  assert.ok(keyboard.selected.hubs.some(point =>
    Math.abs(point.x - 0.5) < 1e-8 && point.y > 0.1 && point.y < 0.5));
});

test('a diagonal junction finds a valid aligned position instead of reverting to an off-grid drag', () => {
  const grid = [
    rect(0, 0, 0.5, 0.5), rect(0.5, 0, 0.5, 0.5),
    rect(0, 0.5, 0.5, 0.5), rect(0.5, 0.5, 0.5, 0.5),
  ].map((points, owner) => ({ points, owner }));
  const angled = api.separatorMoveHub(grid, { x: 0.5, y: 0 }, { x: 0.3, y: 0 });
  const faces = api.separatorMoveHub(angled, { x: 0.5, y: 0.5 }, { x: 0.4, y: -0.24 });
  assert.ok(faces);
  const editor = editorFor(faces, { x: 0.9, y: 0.26 });
  editor.applyDrag(-4, -13);
  assert.equal(editor.layer.dataset.limited, 'false');
  assert.ok(api.separatorPreservesConvexity(faces, editor.collage.layout.faces));
  assert.ok(editor.selected.hubs.some(point =>
    Math.abs(point.x - 0.875) < 1e-8 && Math.abs(point.y - 0.25) < 1e-8));
  assert.equal(editor.guide.hidden, false);
});

test('separator centers align their endpoints rather than arbitrary vertices or off-grid midpoints', () => {
  const faces = [
    { owner: 0, points: rect(0, 0, 0.3, 1) },
    { owner: 1, points: rect(0.3, 0, 0.7, 1) },
  ];
  const editor = editorFor(faces, { x: 0.3, y: 0 });
  editor.drag.hub = null;
  editor.drag.vertices.push({ x: 0.41, y: 0.37 });
  editor.applyDrag(44, 0);
  assert.ok(editor.selected.hubs.every(point => Math.abs(point.x - 0.4375) < 1e-8));
  assert.equal(editor.guide.hidden, false);

  const angled = [
    { owner: 0, points: [{ x: 0, y: 0 }, { x: 0.3125, y: 0 }, { x: 0.5, y: 1 }, { x: 0, y: 1 }] },
    { owner: 1, points: [{ x: 0.3125, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0.5, y: 1 }] },
  ];
  const slanted = editorFor(angled, { x: 0.3125, y: 0 });
  slanted.drag.hub = null;
  slanted.applyDrag(20, 0);
  assert.ok(slanted.selected.hubs.some(point => Math.abs(point.x - 0.375) < 1e-8));
  assert.ok(slanted.selected.hubs.some(point => Math.abs(point.x - 0.5625) < 1e-8));
  assert.ok(Math.abs((slanted.selected.a.x + slanted.selected.b.x) / 2 - 0.46875) < 1e-8);
});

test('exact thirds remain snap targets, including an unchanged off-grid axis of a dragged corner', () => {
  const faces = [
    rect(0, 0, 0.5, 0.47), rect(0.5, 0, 0.5, 0.47),
    rect(0, 0.47, 0.5, 0.53), rect(0.5, 0.47, 0.5, 0.53),
  ].map((points, owner) => ({ points, owner }));
  const editor = editorFor(faces, { x: 0.5, y: 0.47 });
  editor.applyDrag(-67, 0);
  assert.ok(editor.selected.hubs.some(point => Math.abs(point.x - 1 / 3) < 1e-8 &&
    Math.abs(point.y - 0.5) < 1e-8));
  assert.equal(editor.guide.hidden, false);
});

test('a junction slides along a convexity limit instead of sticking', () => {
  const grid = [
    rect(0, 0, 0.5, 0.5), rect(0.5, 0, 0.5, 0.5),
    rect(0, 0.5, 0.5, 0.5), rect(0.5, 0.5, 0.5, 0.5),
  ].map((points, owner) => ({ points, owner }));
  const angled = api.separatorMoveHub(grid, { x: 0.5, y: 0 }, { x: 0.3, y: 0 });
  const faces = api.separatorMoveHub(angled, { x: 0.5, y: 0.5 }, { x: 0.4, y: -0.24 });
  const editor = editorFor(faces, { x: 0.9, y: 0.26 });
  editor.applyDrag(20, 0);
  assert.equal(editor.layer.dataset.limited, 'true');
  assert.ok(api.separatorPreservesConvexity(faces, editor.collage.layout.faces));
  const moved = editor.selected.hubs.find(point => point.x > 0.9 && point.y > 0.26);
  assert.ok(moved);
  assert.ok(moved.x > 0.905);
  editor.applyDrag(0, 0);
  assert.equal(editor.collage.layout, editor.drag.originalLayout);
});

test('dragging a junction along a diagonal limit moves it even when the pointer moves horizontally', () => {
  const a = { x: 0.375, y: 0.34 };
  const b = { x: 0.675, y: 0.46 };
  const c = { x: 1, y: 0.59 };
  const d = { x: 1, y: 0.4 };
  const faces = [
    { owner: 0, points: [{ x: 0, y: 0 }, { x: 1, y: 0 }, d, a, { x: 0, y: 0.34 }] },
    { owner: 1, points: [a, d, b] },
    { owner: 2, points: [b, d, c] },
    { owner: 3, points: [a, b, c, { x: 1, y: 1 }, { x: 0, y: 1 }, { x: 0, y: 0.34 }] },
  ];
  for (const snapping of [true, false]) {
    const editor = editorFor(faces, b);
    editor.applyDrag(-60, 0, snapping);
    const moved = editor.selected.hubs.find(point => point.x < b.x - 0.03 && point.y < b.y - 0.01);
    assert.ok(moved, `expected movement along the limit with snapping ${snapping}`);
    assert.ok(api.separatorPreservesConvexity(faces, editor.collage.layout.faces));
    editor.applyDrag(0, 0, snapping);
    assert.equal(editor.collage.layout, editor.drag.originalLayout);
  }
});

test('a stationary grid snap does not trap a junction at a diagonal limit', () => {
  const a = { x: 0.375, y: 0.375 };
  const b = { x: 0.625, y: 0.5 };
  const c = { x: 1, y: 0.6875 };
  const d = { x: 1, y: 0.4 };
  const faces = [
    { owner: 0, points: [{ x: 0, y: 0 }, { x: 1, y: 0 }, d, a, { x: 0, y: 0.375 }] },
    { owner: 1, points: [a, d, b] },
    { owner: 2, points: [b, d, c] },
    { owner: 3, points: [a, b, c, { x: 1, y: 1 }, { x: 0, y: 1 }, { x: 0, y: 0.375 }] },
  ];
  const editor = editorFor(faces, b);
  let previousX = b.x;
  for (const distance of [2, 4, 6, 8, 10]) {
    editor.applyDrag(-distance, 0);
    const moved = editor.selected.hubs.find(point =>
      point.x <= previousX && point.y < b.y && point.x > 0.5);
    assert.ok(moved);
    assert.ok(Math.hypot((moved.x - b.x) * 400, (moved.y - b.y) * 400) <= distance + 2);
    assert.ok(api.separatorPreservesConvexity(faces, editor.collage.layout.faces));
    previousX = moved.x;
  }
});

test('sliding a grouped boundary junction keeps the shared boundary straight', () => {
  const owners = [0, 1, 2, 3, 1, 4, 5, 6, 7];
  const faces = owners.map((owner, index) => ({
    owner,
    points: rect((index % 3) / 3, Math.floor(index / 3) / 3, 1 / 3, 1 / 3),
  }));
  const editor = editorFor(faces, { x: 1 / 3, y: 2 / 3 });
  const graph = api.separatorGraph(editor.drag.mesh.faces);
  const edge = api.separatorSelectableEdges(editor.drag.mesh.faces, graph).find(item =>
    item.indices.length === 2 && item.hubs.some(point =>
      Math.abs(point.x - 1 / 3) < 1e-8 && Math.abs(point.y - 2 / 3) < 1e-8));
  assert.ok(edge);
  editor.selected = edge;
  editor.drag.edge = edge;
  editor.applyDrag(120, 50);
  assert.equal(editor.layer.dataset.limited, 'true');
  assert.ok(api.separatorPreservesConvexity(faces, editor.collage.layout.faces));
  const [start, middle, end] = editor.selected.hubs;
  assert.ok(Math.abs((middle.x - start.x) * (end.y - start.y) -
    (middle.y - start.y) * (end.x - start.x)) < 1e-8);
  assert.ok(end.x > 0.5);
});

test('junctions beside merged tall sections move horizontally without trapping hidden subdivisions', () => {
  const owners = [0, 1, 2, 0, 1, 3, 4, 5, 6];
  const faces = owners.map((owner, index) => ({
    owner,
    points: rect((index % 3) / 3, Math.floor(index / 3) / 3, 1 / 3, 1 / 3),
  }));
  for (const [x, dx] of [[1 / 3, -0.1], [1 / 3, 0.1], [2 / 3, 0.1]]) {
    const hub = { x, y: 2 / 3 };
    const editor = editorFor(faces, hub);
    const graph = api.separatorGraph(editor.drag.mesh.faces);
    const edge = api.separatorSelectableEdges(editor.drag.mesh.faces, graph).find(item =>
      Math.abs(item.a.y - 2 / 3) < 1e-8 && Math.abs(item.b.y - 2 / 3) < 1e-8 &&
      Math.abs(Math.min(item.a.x, item.b.x) - 1 / 3) < 1e-8 &&
      Math.abs(Math.max(item.a.x, item.b.x) - 2 / 3) < 1e-8);
    editor.selected = editor.drag.edge = edge;
    editor.applyDrag(dx * 400, 0, false);
    assert.equal(editor.layer.dataset.limited, 'false');
    assert.ok(editor.selected.hubs.some(point =>
      Math.abs(point.x - x - dx) < 1e-8 && Math.abs(point.y - 2 / 3) < 1e-8));
    const moved = editor.collage.layout.faces;
    assert.ok(api.separatorPreservesConvexity(faces, moved));
    assert.deepEqual(Array.from(moved, face => face.owner), owners);
    const vertices = api.separatorGraph(moved).vertices;
    assert.ok(vertices.some(point =>
      Math.abs(point.x - x - dx / 2) < 1e-8 && Math.abs(point.y - 1 / 3) < 1e-8));
    editor.applyDrag(0, 0, false);
    assert.equal(editor.collage.layout, editor.drag.originalLayout);
  }
});

test('boundary junctions pass hidden subdivisions and reach each corner without losing merged faces', () => {
  const owners = [0, 1, 2, 0, 3, 4, 5, 6, 7];
  const original = owners.map((owner, index) => ({
    owner,
    points: rect((index % 3) / 3, Math.floor(index / 3) / 3, 1 / 3, 1 / 3),
  }));
  for (const transform of [
    ({ x, y }) => ({ x, y }),
    ({ x, y }) => ({ x: 1 - x, y }),
    ({ x, y }) => ({ x: y, y: 1 - x }),
    ({ x, y }) => ({ x: 1 - x, y: 1 - y }),
  ]) {
    const faces = original.map(face => {
      const points = face.points.map(transform);
      if ((points[1].x - points[0].x) * (points[2].y - points[1].y) -
          (points[1].y - points[0].y) * (points[2].x - points[1].x) < 0) points.reverse();
      return { owner: face.owner, points };
    });
    const hub = transform({ x: 0, y: 2 / 3 });
    const corner = transform({ x: 0, y: 0 });
    const editor = editorFor(faces, hub);
    const dx = (corner.x - hub.x) * 400;
    const dy = (corner.y - hub.y) * 400;
    editor.applyDrag(dx * 0.8, dy * 0.8, false);
    assert.equal(editor.layer.dataset.limited, 'false');
    editor.applyDrag(dx * 1.2, dy * 1.2, false);
    assert.equal(editor.layer.dataset.limited, 'false');
    assert.ok(editor.selected.hubs.some(point => Math.hypot(point.x - corner.x, point.y - corner.y) < 1e-8));
    const moved = editor.collage.layout.faces;
    assert.equal(moved.length, faces.length);
    assert.deepEqual(Array.from(moved, face => face.owner), owners);
    assert.ok(api.separatorPreservesConvexity(faces, moved));
    assert.equal(api.separatorMeshLayout(moved, 400, 400).faces.length, faces.length);
    original.forEach((face, index) => {
      const expected = face.points.map(point => point.x === 0 && point.y <= 2 / 3 + 1e-8
        ? { x: 0, y: 0 } : point);
      assert.ok(Math.abs(api.separatorArea(moved[index].points) - api.separatorArea(expected)) < 1e-8);
    });
    const collage = Object.assign(Object.create(api.CollageCanvas.prototype), { layout: editor.collage.layout });
    assert.equal(collage.canSplitImage(0), true);
    editor.canvas.getBoundingClientRect = () => ({ width: 400, height: 400 });
    editor.drag.handle = { classList: { remove() {} } };
    editor.show = edge => { editor.selected = edge; };
    editor.finishDrag(false);
    assert.ok(editor.selected.hubs.some(point => Math.hypot(point.x - corner.x, point.y - corner.y) < 1e-8));
    for (const destination of [transform({ x: 0, y: 0.2 }), transform({ x: 0.2, y: 0 })]) {
      const reopened = editorFor(JSON.parse(JSON.stringify(editor.collage.layout.faces)), corner);
      reopened.applyDrag((destination.x - corner.x) * 400, (destination.y - corner.y) * 400, false);
      assert.equal(reopened.layer.dataset.limited, 'false');
      assert.ok(reopened.selected.hubs.some(point =>
        Math.hypot(point.x - destination.x, point.y - destination.y) < 1e-8));
      const restored = reopened.collage.layout.faces;
      assert.deepEqual(Array.from(restored, face => face.owner), owners);
      assert.equal(api.separatorMeshLayout(restored, 400, 400).faces.length, faces.length);
      assert.ok(api.separatorPreservesConvexity(moved, restored));
      reopened.applyDrag(0, 0, false);
      assert.equal(reopened.collage.layout, reopened.drag.originalLayout);
    }
  }
});

test('a saved corner junction supports arrow keys and cancellation without losing its position', () => {
  const faces = [
    { owner: 0, points: [{ x: 0, y: 0 }, { x: 0.5, y: 1 }, { x: 0, y: 1 }] },
    { owner: 1, points: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0.5, y: 1 }] },
  ];
  for (const [key, destination] of [['ArrowDown', { x: 0, y: 1 / 400 }], ['ArrowRight', { x: 1 / 400, y: 0 }]]) {
    const editor = editorFor(JSON.parse(JSON.stringify(faces)), { x: 0, y: 0 });
    const hubIndex = editor.selected.hubs.findIndex(point => point.x === 0 && point.y === 0);
    const handle = { dataset: { hub: String(hubIndex) }, classList: { add() {}, remove() {} }, focus() {} };
    editor.hubs = [handle, handle];
    editor.canvas.getBoundingClientRect = () => ({ width: 400, height: 400 });
    editor.show = edge => { editor.selected = edge; };
    editor.drag = null;
    editor.handleKeydown({ key, currentTarget: handle, preventDefault() {}, stopPropagation() {} });
    assert.ok(editor.selected.hubs.some(point =>
      Math.hypot(point.x - destination.x, point.y - destination.y) < 1e-8));
    assert.ok(editor.startDrag(handle, { width: 400, height: 400 }));
    editor.applyDrag(30, 30, false);
    editor.finishDrag(true);
    assert.ok(editor.selected.hubs.some(point =>
      Math.hypot(point.x - destination.x, point.y - destination.y) < 1e-8));
  }
});

test('hidden boundary subdivisions stop at the next visible junction', () => {
  const owners = [0, 1, 2, 3, 4, 5, 6, 7, 4, 8, 9, 10, 11, 12, 13, 14];
  const faces = owners.map((owner, index) => ({
    owner,
    points: rect((index % 4) / 4, Math.floor(index / 4) / 4, 1 / 4, 1 / 4),
  }));
  const editor = editorFor(faces, { x: 0, y: 3 / 4 });
  editor.applyDrag(0, -400, false);
  const moved = editor.selected.hubs.find(point => Math.abs(point.x) < 1e-8);
  assert.ok(moved && moved.y > 1 / 4);
  assert.equal(editor.layer.dataset.limited, 'true');
  assert.deepEqual(Array.from(editor.collage.layout.faces, face => face.owner), owners);
});

test('a boundary junction cannot pass another visible boundary junction', () => {
  const owners = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  const faces = owners.map((owner, index) => ({
    owner,
    points: rect((index % 3) / 3, Math.floor(index / 3) / 3, 1 / 3, 1 / 3),
  }));
  const editor = editorFor(faces, { x: 0, y: 2 / 3 });
  editor.applyDrag(0, -400, false);
  const moved = editor.selected.hubs.find(point => Math.abs(point.x) < 1e-8);
  assert.ok(moved && moved.y > 1 / 3);
  assert.equal(editor.layer.dataset.limited, 'true');
  assert.deepEqual(Array.from(editor.collage.layout.faces, face => face.owner), owners);
});

test('a junction can move past a visible T-junction beside one tall section', () => {
  const faces = [
    rect(0, 0, 1 / 3, 2 / 3), rect(1 / 3, 0, 1 / 3, 2 / 3),
    rect(2 / 3, 0, 1 / 3, 1 / 3), rect(2 / 3, 1 / 3, 1 / 3, 1 / 3),
    rect(0, 2 / 3, 1 / 3, 1 / 3), rect(1 / 3, 2 / 3, 1 / 3, 1 / 3),
    rect(2 / 3, 2 / 3, 1 / 3, 1 / 3),
  ].map((points, owner) => ({ owner, points }));
  const hub = { x: 2 / 3, y: 2 / 3 };
  const editor = editorFor(faces, hub);
  const edge = api.separatorSelectableEdges(editor.drag.mesh.faces, api.separatorGraph(editor.drag.mesh.faces))
    .find(item => Math.abs(item.a.y - 2 / 3) < 1e-8 && Math.abs(item.b.y - 2 / 3) < 1e-8 &&
      Math.abs(Math.min(item.a.x, item.b.x) - 1 / 3) < 1e-8 &&
      Math.abs(Math.max(item.a.x, item.b.x) - 2 / 3) < 1e-8);
  editor.selected = editor.drag.edge = edge;
  editor.applyDrag(40, 0, false);
  assert.equal(editor.layer.dataset.limited, 'false');
  assert.ok(editor.selected.hubs.some(point => Math.abs(point.x - (2 / 3 + 0.1)) < 1e-8));
  assert.ok(api.separatorPreservesConvexity(faces, editor.collage.layout.faces));
});

test('a connected junction can reach a valid edge grid point without collapsing its sections', () => {
  const owners = [0, 1, 2, 0, 1, 3, 4, 5, 6];
  const faces = owners.map((owner, index) => ({
    owner,
    points: rect((index % 3) / 3, Math.floor(index / 3) / 3, 1 / 3, 1 / 3),
  }));
  const hub = { x: 1 / 3, y: 2 / 3 };
  const editor = editorFor(faces, hub);
  const edge = api.separatorSelectableEdges(editor.drag.mesh.faces, api.separatorGraph(editor.drag.mesh.faces))
    .find(item => Math.abs(item.a.y - 2 / 3) < 1e-8 && Math.abs(item.b.y - 2 / 3) < 1e-8 &&
      Math.abs(Math.min(item.a.x, item.b.x) - 1 / 3) < 1e-8 &&
      Math.abs(Math.max(item.a.x, item.b.x) - 2 / 3) < 1e-8);
  editor.selected = editor.drag.edge = edge;
  editor.applyDrag(-400, 0);
  const moved = editor.selected.hubs.find(point => point.x < hub.x);
  assert.ok(moved && moved.x >= 0);
  assert.ok(Math.abs(moved.x * 16 - Math.round(moved.x * 16)) < 1e-8);
  assert.ok(editor.collage.layout.faces.every(face => api.separatorArea(face.points) > 0));
  assert.equal(editor.layer.dataset.limited, 'true');
  assert.ok(api.separatorPreservesConvexity(faces, editor.collage.layout.faces));
});

test('an edge hub slides along the canvas while preserving a tall shared boundary', () => {
  const faces = [
    { owner: 0, points: rect(0, 0, 0.5, 0.5) },
    { owner: 0, points: rect(0, 0.5, 0.5, 0.5) },
    { owner: 1, points: rect(0.5, 0, 0.5, 0.5) },
    { owner: 2, points: rect(0.5, 0.5, 0.5, 0.5) },
  ];
  const editor = editorFor(faces, { x: 0.5, y: 0 });
  editor.applyDrag(40, 100, false);
  const divider = editor.selected;
  assert.equal(divider.a.y, 0);
  assert.ok(Math.abs(divider.a.x - 0.6) < 1e-8);
  assert.ok(Math.abs(divider.hubs[1].x - 0.55) < 1e-8);
  assert.equal(divider.b.y, 1);
});

test('nearby junction handles overlap at their actual positions without pushing boundary handles outside', () => {
  for (const size of [300, 600]) {
    for (const transform of [
      ({ x, y }) => ({ x, y }),
      ({ x, y }) => ({ x, y: 1 - y }),
      ({ x, y }) => ({ x: y, y: x }),
      ({ x, y }) => ({ x: 1 - y, y: x }),
    ]) {
      const editor = Object.create(api.SeparatorEditor.prototype);
      editor.canvas = {
        width: 2000, height: 2000,
        getBoundingClientRect: () => ({ left: 80, top: 60, width: size, height: size }),
      };
      editor.layer = { dataset: {}, parentElement: { getBoundingClientRect: () => ({ left: 10, top: 20 }) } };
      editor.center = { style: {} };
      editor.hubs = Array.from({ length: 3 }, () => ({ style: {} }));
      editor.lines = { children: Array.from({ length: 4 }, () => ({ style: {}, setAttribute() {} })) };
      const a = transform({ x: 0.3, y: 0 });
      const b = transform({ x: 0.5, y: 0.4 });
      for (const point of [{ x: 0.305, y: 0.01 }, { x: 0.3, y: 0 }]) {
        editor.selected = { a, b, hubs: [a, transform(point), b] };
        editor.position();
        editor.selected.hubs.forEach((hub, index) => {
          assert.ok(Math.abs(parseFloat(editor.hubs[index].style.left) - (70 + hub.x * size)) < 1e-8);
          assert.ok(Math.abs(parseFloat(editor.hubs[index].style.top) - (40 + hub.y * size)) < 1e-8);
        });
      }
    }
  }
});

test('center handles are hidden only when neither direction can move', () => {
  const faces = [
    { owner: 0, points: [{ x: 0, y: 0 }, { x: 0.5, y: 0 }, { x: 0, y: 0.5 }] },
    { owner: 1, points: [{ x: 0.5, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }, { x: 0, y: 0.5 }] },
  ];
  const mesh = api.separatorMeshLayout(faces, 400, 400);
  const edge = api.separatorSelectableEdges(mesh.faces, api.separatorGraph(mesh.faces))[0];
  const editor = Object.create(api.SeparatorEditor.prototype);
  editor.canvas = { getBoundingClientRect: () => ({ width: 400, height: 400 }) };
  editor.getState = () => ({ mesh });
  assert.equal(editor.canMoveCenter(edge), false);

  const grid = [
    rect(0, 0, 0.5, 0.5), rect(0.5, 0, 0.5, 0.5),
    rect(0, 0.5, 0.5, 0.5), rect(0.5, 0.5, 0.5, 0.5),
  ].map((points, owner) => ({ points, owner }));
  const straightMesh = api.separatorMeshLayout(grid, 400, 400);
  const straightEdge = api.separatorSelectableEdges(straightMesh.faces, api.separatorGraph(straightMesh.faces))[0];
  editor.getState = () => ({ mesh: straightMesh });
  assert.equal(editor.canMoveCenter(straightEdge), true);

  const narrowMesh = api.separatorMeshLayout([
    { owner: 0, points: rect(0, 0, 0.00015, 1) },
    { owner: 1, points: rect(0.00015, 0, 0.99985, 1) },
  ], 400, 400);
  const narrowEdge = api.separatorSelectableEdges(narrowMesh.faces, api.separatorGraph(narrowMesh.faces))[0];
  editor.getState = () => ({ mesh: narrowMesh });
  assert.equal(editor.canMoveCenter(narrowEdge), true);
});

test('keyboard focus moves to a junction when the center is hidden', () => {
  const editor = Object.create(api.SeparatorEditor.prototype);
  let focused = '';
  editor.center = { hidden: true, focus() { focused = 'center'; } };
  editor.hubs = [{ focus() { focused = 'junction'; } }];
  editor.canvas = { focus() { focused = 'canvas'; } };
  editor.focusFirstHandle();
  assert.equal(focused, 'junction');
  editor.center.hidden = false;
  editor.focusFirstHandle();
  assert.equal(focused, 'center');
});
