const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const context = vm.createContext({});
for (const name of ['separator-geometry', 'canvas', 'separators']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, `../src/js/${name}.js`), 'utf8'), context);
}
vm.runInContext(`globalThis.api = {
  SeparatorEditor, separatorMeshLayout, separatorGraph, separatorSelectableEdges,
  separatorMoveHub, separatorPreservesConvexity
};`, context);
const api = context.api;

const rect = (x, y, width, height) => [
  { x, y }, { x: x + width, y }, { x: x + width, y: y + height }, { x, y: y + height },
];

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

test('dragged junctions snap independently to nearby sixteenth-grid lines', () => {
  const faces = [
    rect(0, 0, 0.5, 0.5), rect(0.5, 0, 0.5, 0.5),
    rect(0, 0.5, 0.5, 0.5), rect(0.5, 0.5, 0.5, 0.5),
  ].map((points, owner) => ({ points, owner }));
  const editor = editorFor(faces, { x: 0.5, y: 0.5 });
  editor.applyDrag(23, -22);
  assert.ok(editor.selected.hubs.some(point => Math.abs(point.x - 0.5625) < 1e-8 && Math.abs(point.y - 0.4375) < 1e-8));
  assert.equal(editor.guide.hidden, false);
  editor.applyDrag(12, -12);
  assert.ok(editor.selected.hubs.some(point => Math.abs(point.x - 0.53) < 1e-8 && Math.abs(point.y - 0.47) < 1e-8));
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

test('junction movement clamps before concavity and can be reversed', () => {
  const grid = [
    rect(0, 0, 0.5, 0.5), rect(0.5, 0, 0.5, 0.5),
    rect(0, 0.5, 0.5, 0.5), rect(0.5, 0.5, 0.5, 0.5),
  ].map((points, owner) => ({ points, owner }));
  const angled = api.separatorMoveHub(grid, { x: 0.5, y: 0 }, { x: -0.3, y: 0 });
  const editor = editorFor(angled, { x: 0.5, y: 0.5 });
  editor.applyDrag(0, -160, false);
  assert.equal(editor.layer.dataset.limited, 'true');
  assert.ok(api.separatorPreservesConvexity(angled, editor.collage.layout.faces));
  const limitedHub = editor.selected.hubs.find(point => Math.abs(point.x - 0.5) < 1e-8 && point.y > 0);
  assert.ok(limitedHub.y > 0.1);
  editor.applyDrag(0, -40, false);
  assert.equal(editor.layer.dataset.limited, 'false');
  const returnedHub = editor.selected.hubs.find(point => Math.abs(point.x - 0.5) < 1e-8 && point.y > 0);
  assert.ok(Math.abs(returnedHub.y - 0.4) < 1e-8);
  editor.applyDrag(0, 0, false);
  assert.equal(editor.collage.layout, editor.drag.originalLayout);
});

test('a valid diagonal drag is not blocked by an invalid snap', () => {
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
    Math.abs(point.x - 0.89) < 1e-8 && Math.abs(point.y - 0.2275) < 1e-8));
  assert.equal(editor.guide.hidden, true);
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
