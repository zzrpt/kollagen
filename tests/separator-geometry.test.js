const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const context = vm.createContext({});
const source = fs.readFileSync(path.join(__dirname, '../src/js/separator-geometry.js'), 'utf8');
vm.runInContext(`${source}
globalThis.geometry = {
  separatorArea, separatorOverlap, separatorPolygonize,
  separatorSegmentsFromFaces, separatorGraph, separatorMoveHub,
  separatorSelectableEdges, separatorMoveConstrained, separatorPreservesConvexity, separatorUnionIsConvex,
  separatorContains, separatorMeshLayout,
};`, context);
const { separatorArea, separatorOverlap, separatorPolygonize,
  separatorSegmentsFromFaces, separatorGraph, separatorMoveHub,
  separatorSelectableEdges, separatorMoveConstrained, separatorPreservesConvexity, separatorUnionIsConvex,
  separatorContains, separatorMeshLayout } = context.geometry;

const rectangle = (x, y, width, height) => [
  { x, y }, { x: x + width, y }, { x: x + width, y: y + height }, { x, y: y + height },
];
const grid = () => [
  rectangle(0, 0, 0.5, 0.5),
  rectangle(0.5, 0, 0.5, 0.5),
  rectangle(0, 0.5, 0.5, 0.5),
  rectangle(0.5, 0.5, 0.5, 0.5),
];

function findEdge(graph, a, b) {
  return graph.edges.findIndex(([i, j]) => {
    const same = (p, q) => Math.abs(p.x - q.x) < 1e-8 && Math.abs(p.y - q.y) < 1e-8;
    return (same(graph.vertices[i], a) && same(graph.vertices[j], b)) ||
      (same(graph.vertices[j], a) && same(graph.vertices[i], b));
  });
}

test('polygonization splits shared edges and preserves the four grid sections', () => {
  const graph = separatorPolygonize(separatorSegmentsFromFaces(grid()));
  assert.equal(graph.faces.length, 4);
  assert.equal(graph.edges.length, 12);
  assert.ok(graph.faces.every(face => Math.abs(separatorArea(face) - 0.25) < 1e-8));
});

test('moving a segment keeps its junctions connected and sections convex', () => {
  const faces = grid().map((points, owner) => ({ points, owner }));
  const graph = separatorGraph(faces);
  const edge = separatorSelectableEdges(faces, graph)
    .find(item => item.a.x === 0.5 && item.b.x === 0.5 && Math.min(item.a.y, item.b.y) === 0);
  const moved = separatorMoveConstrained(faces, edge, { x: 0.1, y: 0 });
  assert.ok(moved);
  assert.equal(moved.length, 4);
  assert.ok(Math.abs(moved.reduce((sum, face) => sum + separatorArea(face.points), 0) - 1) < 1e-8);
  assert.ok(separatorPreservesConvexity(faces, moved));
  const updated = separatorPolygonize(separatorSegmentsFromFaces(moved.map(face => face.points)));
  assert.notEqual(findEdge(updated, { x: 0.6, y: 0.5 }, { x: 0.5, y: 1 }), -1);
});

test('canvas-edge hubs slide along the edge to angle a separator', () => {
  const faces = [rectangle(0, 0, 0.5, 1), rectangle(0.5, 0, 0.5, 1)]
    .map((points, owner) => ({ points, owner }));
  const hub = { x: 0.5, y: 0 };
  const moved = separatorMoveHub(faces, hub, { x: 0.2, y: 0 });
  assert.ok(moved);
  assert.equal(moved.length, 2);
  assert.ok(Math.abs(separatorArea(moved[0].points) - 0.6) < 1e-8);
  assert.ok(Math.abs(separatorArea(moved[1].points) - 0.4) < 1e-8);
  assert.equal(separatorMoveHub(faces, hub, { x: 0, y: 0.1 }), null);
});

test('an interior hub can move on both axes and return without trapping corners', () => {
  const faces = grid().map((points, owner) => ({ points, owner }));
  const moved = separatorMoveHub(faces, { x: 0.5, y: 0.5 }, { x: 0.1, y: 0.1 });
  assert.ok(moved);
  const restored = separatorMoveHub(moved, { x: 0.6, y: 0.6 }, { x: -0.1, y: -0.1 });
  assert.ok(restored);
  for (let i = 0; i < faces.length; i++) {
    assert.ok(Math.abs(separatorArea(restored[i].points) - separatorArea(faces[i].points)) < 1e-8);
  }
});

test('large junction moves retain the image assigned to each outer corner', () => {
  const faces = grid().map((points, owner) => ({ points, owner }));
  const moved = separatorMoveHub(faces, { x: 0.5, y: 0.5 }, { x: 0.2, y: 0.2 });
  assert.ok(moved);
  const corners = [
    { x: 0.01, y: 0.01 }, { x: 0.99, y: 0.01 },
    { x: 0.01, y: 0.99 }, { x: 0.99, y: 0.99 },
  ];
  corners.forEach((point, index) => assert.ok(separatorContains(moved[index].points, point)));
});

test('a separator dragged past its original position does not swap images', () => {
  const faces = [
    { owner: 0, points: rectangle(0, 0, 0.2, 1) },
    { owner: 1, points: rectangle(0.2, 0, 0.8, 1) },
  ];
  const edge = separatorSelectableEdges(faces, separatorGraph(faces))[0];
  const moved = separatorMoveConstrained(faces, edge, { x: 0.6, y: 0 });
  assert.ok(moved);
  assert.ok(separatorContains(moved[0].points, { x: 0.01, y: 0.5 }));
  assert.ok(separatorContains(moved[1].points, { x: 0.99, y: 0.5 }));
  assert.equal(moved[0].owner, 0);
  assert.equal(moved[1].owner, 1);
});

test('hub movement is rejected when it would make a section concave', () => {
  const faces = grid().map((points, owner) => ({ points, owner }));
  const angled = separatorMoveHub(faces, { x: 0.5, y: 0 }, { x: -0.3, y: 0 });
  assert.ok(angled);
  assert.equal(separatorMoveHub(angled, { x: 0.5, y: 0.5 }, { x: 0, y: -0.4 }), null);
  assert.ok(separatorMoveHub(angled, { x: 0.5, y: 0.5 }, { x: 0, y: -0.1 }));
});

test('convexity is checked for a whole merged section, not just its individual parts', () => {
  const faces = [
    { owner: 0, points: rectangle(0, 0, 0.5, 1) },
    { owner: 0, points: rectangle(0.5, 0, 0.5, 0.5) },
  ];
  assert.ok(faces.every(face => separatorUnionIsConvex([face])));
  assert.equal(separatorUnionIsConvex(faces), false);
});

test('saved separator geometry rejects overlapping or out-of-bounds sections', () => {
  const overlap = [
    { owner: 0, points: rectangle(0, 0, 0.5, 1) },
    { owner: 1, points: rectangle(0, 0, 0.5, 1) },
  ];
  assert.throws(() => separatorMeshLayout(overlap, 400, 400), /tile the canvas/);
  const outside = [{ owner: 0, points: rectangle(0, 0, 1.1, 1) }];
  assert.throws(() => separatorMeshLayout(outside, 400, 400), /Invalid separator arrangement/);
});

test('polygon overlap works for concave and disjoint sections', () => {
  const concave = [
    { x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 0.5 },
    { x: 0.5, y: 0.5 }, { x: 0.5, y: 1 }, { x: 0, y: 1 },
  ];
  assert.ok(Math.abs(separatorOverlap(concave, rectangle(0, 0, 1, 1)) - 0.75) < 1e-8);
  assert.ok(Math.abs(separatorOverlap(concave, rectangle(0.5, 0.5, 0.5, 0.5))) < 1e-8);
});

test('a tall image constrains its entire shared separator across a T junction', () => {
  const faces = [
    { owner: 0, points: rectangle(0, 0, 0.5, 0.5) },
    { owner: 0, points: rectangle(0, 0.5, 0.5, 0.5) },
    { owner: 1, points: rectangle(0.5, 0, 0.5, 0.5) },
    { owner: 2, points: rectangle(0.5, 0.5, 0.5, 0.5) },
  ];
  const graph = separatorGraph(faces);
  const segments = separatorSelectableEdges(faces, graph);
  const divider = segments.find(edge => edge.a.x === 0.5 && edge.b.x === 0.5);
  assert.ok(divider);
  assert.equal(divider.indices.length, 2);
  assert.deepEqual([divider.a.y, divider.b.y].sort(), [0, 1]);
  assert.equal(divider.hubs.length, 3);
  const moved = separatorMoveConstrained(faces, divider, { x: 0.1, y: 0 });
  assert.ok(moved);
  assert.ok(separatorPreservesConvexity(faces, moved));
  const angled = separatorMoveHub(faces, divider.hubs[0], { x: 0.1, y: 0 }, divider);
  assert.ok(angled);
  const next = separatorSelectableEdges(angled, separatorGraph(angled)).find(edge => edge.indices.length === 2);
  assert.ok(next && Math.abs(next.a.x - next.b.x) > 0.09);
});
