// Normalized coordinates keep separator geometry independent of canvas size.
const SEPARATOR_EPSILON = 1e-8;
const SEPARATOR_MAX_FACES = 400;

function separatorCross(a, b, c) {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

function separatorArea(points) {
  let area = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    area += a.x * b.y - a.y * b.x;
  }
  return area / 2;
}

function separatorPointAt(segment, t) {
  return {
    x: segment.a.x + (segment.b.x - segment.a.x) * t,
    y: segment.a.y + (segment.b.y - segment.a.y) * t,
  };
}

function separatorParameter(segment, point) {
  const dx = segment.b.x - segment.a.x;
  const dy = segment.b.y - segment.a.y;
  return Math.abs(dx) >= Math.abs(dy)
    ? (point.x - segment.a.x) / dx
    : (point.y - segment.a.y) / dy;
}

function separatorSplitAtIntersections(segments) {
  const parameters = segments.map(() => [0, 1]);
  const add = (index, value) => {
    if (value >= -SEPARATOR_EPSILON && value <= 1 + SEPARATOR_EPSILON) {
      parameters[index].push(Math.max(0, Math.min(1, value)));
    }
  };

  for (let i = 0; i < segments.length; i++) {
    const a = segments[i];
    const ax = a.b.x - a.a.x;
    const ay = a.b.y - a.a.y;
    for (let j = i + 1; j < segments.length; j++) {
      const b = segments[j];
      const bx = b.b.x - b.a.x;
      const by = b.b.y - b.a.y;
      const denominator = ax * by - ay * bx;
      const dx = b.a.x - a.a.x;
      const dy = b.a.y - a.a.y;
      if (Math.abs(denominator) > SEPARATOR_EPSILON) {
        const t = (dx * by - dy * bx) / denominator;
        const u = (dx * ay - dy * ax) / denominator;
        if (t >= -SEPARATOR_EPSILON && t <= 1 + SEPARATOR_EPSILON &&
            u >= -SEPARATOR_EPSILON && u <= 1 + SEPARATOR_EPSILON) {
          add(i, t);
          add(j, u);
        }
      } else if (Math.abs(separatorCross(a.a, a.b, b.a)) <= SEPARATOR_EPSILON) {
        add(i, separatorParameter(a, b.a));
        add(i, separatorParameter(a, b.b));
        add(j, separatorParameter(b, a.a));
        add(j, separatorParameter(b, a.b));
      }
    }
  }

  const vertices = [];
  const edges = [];
  const vertexByKey = new Map();
  const edgeKeys = new Set();
  const vertexId = point => {
    const key = `${Math.round(point.x / SEPARATOR_EPSILON)},${Math.round(point.y / SEPARATOR_EPSILON)}`;
    if (!vertexByKey.has(key)) {
      vertexByKey.set(key, vertices.length);
      vertices.push(point);
    }
    return vertexByKey.get(key);
  };
  segments.forEach((segment, index) => {
    const values = parameters[index].sort((a, b) => a - b);
    for (let i = 1; i < values.length; i++) {
      if (values[i] - values[i - 1] <= SEPARATOR_EPSILON) continue;
      const from = vertexId(separatorPointAt(segment, values[i - 1]));
      const to = vertexId(separatorPointAt(segment, values[i]));
      if (from === to) continue;
      const key = `${Math.min(from, to)},${Math.max(from, to)}`;
      if (!edgeKeys.has(key)) {
        edgeKeys.add(key);
        edges.push([from, to]);
      }
    }
  });
  return { vertices, edges };
}

function separatorPolygonize(segments) {
  if (!segments.length || segments.some(({ a, b }) =>
    !a || !b || ![a.x, a.y, b.x, b.y].every(Number.isFinite) ||
    Math.hypot(a.x - b.x, a.y - b.y) <= SEPARATOR_EPSILON ||
    [a.x, a.y, b.x, b.y].some(value => value < -SEPARATOR_EPSILON || value > 1 + SEPARATOR_EPSILON))) {
    throw new Error('Invalid separator geometry.');
  }

  const { vertices, edges } = separatorSplitAtIntersections(segments);
  const adjacent = vertices.map(() => []);
  for (const [a, b] of edges) {
    adjacent[a].push(b);
    adjacent[b].push(a);
  }
  adjacent.forEach((neighbors, vertex) => {
    const origin = vertices[vertex];
    neighbors.sort((a, b) =>
      Math.atan2(vertices[a].y - origin.y, vertices[a].x - origin.x) -
      Math.atan2(vertices[b].y - origin.y, vertices[b].x - origin.x));
  });
  const visited = new Set();
  const faces = [];
  for (const [a, b] of edges) {
    for (const [start, next] of [[a, b], [b, a]]) {
      if (visited.has(`${start},${next}`)) continue;
      const path = [];
      let from = start;
      let to = next;
      while (!visited.has(`${from},${to}`)) {
        visited.add(`${from},${to}`);
        path.push(from);
        const neighbors = adjacent[to];
        const incoming = neighbors.indexOf(from);
        const following = neighbors[(incoming + neighbors.length - 1) % neighbors.length];
        from = to;
        to = following;
      }
      if (from !== start || to !== next) throw new Error('Invalid separator topology.');
      const points = path.map(index => vertices[index]);
      if (separatorArea(points) > SEPARATOR_EPSILON) faces.push(points);
    }
  }
  return { vertices, edges, faces };
}

function separatorSegmentsFromFaces(faces) {
  return faces.flatMap(face => face.map((a, index) => ({
    a,
    b: face[(index + 1) % face.length],
  })));
}

function separatorTriangulate(points) {
  const vertices = points.slice();
  let changed = true;
  while (changed && vertices.length > 3) {
    changed = false;
    for (let i = 0; i < vertices.length; i++) {
      if (Math.abs(separatorCross(vertices[(i + vertices.length - 1) % vertices.length],
        vertices[i], vertices[(i + 1) % vertices.length])) <= SEPARATOR_EPSILON) {
        vertices.splice(i, 1);
        changed = true;
        break;
      }
    }
  }
  const triangles = [];
  while (vertices.length > 3) {
    let found = false;
    for (let i = 0; i < vertices.length; i++) {
      const a = vertices[(i + vertices.length - 1) % vertices.length];
      const b = vertices[i];
      const c = vertices[(i + 1) % vertices.length];
      if (separatorCross(a, b, c) <= SEPARATOR_EPSILON) continue;
      if (vertices.some((point, index) => index !== i &&
          index !== (i + vertices.length - 1) % vertices.length &&
          index !== (i + 1) % vertices.length &&
          separatorCross(a, b, point) >= -SEPARATOR_EPSILON &&
          separatorCross(b, c, point) >= -SEPARATOR_EPSILON &&
          separatorCross(c, a, point) >= -SEPARATOR_EPSILON)) continue;
      triangles.push([a, b, c]);
      vertices.splice(i, 1);
      found = true;
      break;
    }
    if (!found) throw new Error('Invalid separator polygon.');
  }
  if (vertices.length !== 3 || separatorArea(vertices) <= SEPARATOR_EPSILON) {
    throw new Error('Invalid separator polygon.');
  }
  triangles.push(vertices);
  return triangles;
}

function separatorTriangleIntersection(subject, clip) {
  let polygon = subject;
  for (let i = 0; i < clip.length && polygon.length; i++) {
    const a = clip[i];
    const b = clip[(i + 1) % clip.length];
    const output = [];
    for (let j = 0; j < polygon.length; j++) {
      const p = polygon[j];
      const q = polygon[(j + 1) % polygon.length];
      const dp = separatorCross(a, b, p);
      const dq = separatorCross(a, b, q);
      if (dp >= -SEPARATOR_EPSILON) output.push(p);
      if ((dp < -SEPARATOR_EPSILON && dq > SEPARATOR_EPSILON) ||
          (dp > SEPARATOR_EPSILON && dq < -SEPARATOR_EPSILON)) {
        output.push(separatorPointAt({ a: p, b: q }, dp / (dp - dq)));
      }
    }
    polygon = output;
  }
  return polygon.length >= 3 ? Math.abs(separatorArea(polygon)) : 0;
}

function separatorOverlap(first, second) {
  const a = separatorTriangulate(first);
  const b = separatorTriangulate(second);
  return a.reduce((sum, triangle) => sum +
    b.reduce((total, other) => total + separatorTriangleIntersection(triangle, other), 0), 0);
}

function separatorMatchFaces(previous, next) {
  const count = previous.length;
  if (next.length !== count) return null;
  const weights = previous.map(face => next.map(other => separatorOverlap(face, other)));
  const potentialsA = Array(count + 1).fill(0);
  const potentialsB = Array(count + 1).fill(0);
  const matching = Array(count + 1).fill(0);
  const predecessor = Array(count + 1).fill(0);
  for (let i = 1; i <= count; i++) {
    matching[0] = i;
    let column = 0;
    const minimum = Array(count + 1).fill(Infinity);
    const visited = Array(count + 1).fill(false);
    do {
      visited[column] = true;
      const row = matching[column];
      let delta = Infinity;
      let nextColumn = 0;
      for (let j = 1; j <= count; j++) {
        if (visited[j]) continue;
        const cost = -weights[row - 1][j - 1] - potentialsA[row] - potentialsB[j];
        if (cost < minimum[j]) {
          minimum[j] = cost;
          predecessor[j] = column;
        }
        if (minimum[j] < delta) {
          delta = minimum[j];
          nextColumn = j;
        }
      }
      for (let j = 0; j <= count; j++) {
        if (visited[j]) {
          potentialsA[matching[j]] += delta;
          potentialsB[j] -= delta;
        } else {
          minimum[j] -= delta;
        }
      }
      column = nextColumn;
    } while (matching[column] !== 0);
    do {
      const previousColumn = predecessor[column];
      matching[column] = matching[previousColumn];
      column = previousColumn;
    } while (column !== 0);
  }
  const result = Array(count);
  for (let column = 1; column <= count; column++) {
    const row = matching[column] - 1;
    if (weights[row][column - 1] <= SEPARATOR_EPSILON) return null;
    result[row] = next[column - 1];
  }
  return result;
}

function separatorPointOnSegment(point, a, b) {
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  return Math.abs(separatorCross(a, b, point)) <= SEPARATOR_EPSILON * length &&
    point.x >= Math.min(a.x, b.x) - SEPARATOR_EPSILON &&
    point.x <= Math.max(a.x, b.x) + SEPARATOR_EPSILON &&
    point.y >= Math.min(a.y, b.y) - SEPARATOR_EPSILON &&
    point.y <= Math.max(a.y, b.y) + SEPARATOR_EPSILON;
}

function separatorContains(points, point) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const a = points[j];
    const b = points[i];
    if (separatorPointOnSegment(point, a, b)) return true;
    if ((a.y > point.y) !== (b.y > point.y) &&
        point.x < (b.x - a.x) * (point.y - a.y) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

function separatorGraph(faces) {
  const graph = separatorPolygonize(separatorSegmentsFromFaces(faces.map(face => face.points)));
  graph.edges = graph.edges.map(([from, to]) => {
    const a = graph.vertices[from];
    const b = graph.vertices[to];
    const midpoint = separatorPointAt({ a, b }, 0.5);
    const adjacent = [];
    faces.forEach((face, index) => {
      if (face.points.some((point, i) =>
        separatorPointOnSegment(midpoint, point, face.points[(i + 1) % face.points.length]))) {
        adjacent.push(index);
      }
    });
    return { a, b, adjacent };
  });
  return graph;
}

function separatorSelectableEdges(faces, graph) {
  const visible = graph.edges.map((edge, index) => ({ ...edge, index }))
    .filter(edge => edge.adjacent.length === 2 &&
      faces[edge.adjacent[0]].owner !== faces[edge.adjacent[1]].owner);
  const parent = visible.map((_, index) => index);
  const root = index => {
    while (parent[index] !== index) index = parent[index];
    return index;
  };
  const samePoint = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) <= SEPARATOR_EPSILON;
  for (let i = 0; i < visible.length; i++) {
    for (let j = i + 1; j < visible.length; j++) {
      const a = visible[i];
      const b = visible[j];
      if (![a.a, a.b].some(point => samePoint(point, b.a) || samePoint(point, b.b))) continue;
      const length = Math.hypot(a.b.x - a.a.x, a.b.y - a.a.y);
      if (Math.abs(separatorCross(a.a, a.b, b.a)) > SEPARATOR_EPSILON * length ||
          Math.abs(separatorCross(a.a, a.b, b.b)) > SEPARATOR_EPSILON * length) continue;
      const owners = a.adjacent.map(index => faces[index].owner);
      if (!b.adjacent.some(index => owners.includes(faces[index].owner))) continue;
      parent[root(i)] = root(j);
    }
  }
  const groups = new Map();
  visible.forEach((edge, index) => {
    const key = root(index);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(edge);
  });
  return [...groups.values()].map(edges => {
    const first = edges[0];
    const line = { a: first.a, b: first.b };
    const points = edges.flatMap(edge => [edge.a, edge.b])
      .sort((a, b) => separatorParameter(line, a) - separatorParameter(line, b));
    const a = points[0];
    const b = points[points.length - 1];
    const hubs = graph.vertices.filter(point => {
      if (!edges.some(edge => samePoint(point, edge.a) || samePoint(point, edge.b))) return false;
      const onX = Math.abs(point.x) <= SEPARATOR_EPSILON || Math.abs(point.x - 1) <= SEPARATOR_EPSILON;
      const onY = Math.abs(point.y) <= SEPARATOR_EPSILON || Math.abs(point.y - 1) <= SEPARATOR_EPSILON;
      const incidence = visible.filter(edge => samePoint(point, edge.a) || samePoint(point, edge.b)).length;
      return onX || onY || samePoint(point, a) || samePoint(point, b) || incidence >= 3;
    }).sort((left, right) => separatorParameter({ a, b }, left) - separatorParameter({ a, b }, right));
    return { a, b, hubs, index: first.index, indices: edges.map(edge => edge.index) };
  });
}

function separatorConvexDeficit(points, area) {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  const unique = sorted.filter((point, index) => !index ||
    Math.hypot(point.x - sorted[index - 1].x, point.y - sorted[index - 1].y) > SEPARATOR_EPSILON);
  if (unique.length < 3) return Infinity;
  const half = list => {
    const result = [];
    for (const point of list) {
      while (result.length >= 2 &&
        separatorCross(result[result.length - 2], result[result.length - 1], point) <= SEPARATOR_EPSILON) result.pop();
      result.push(point);
    }
    return result;
  };
  const lower = half(unique);
  const upper = half([...unique].reverse());
  const hull = lower.slice(0, -1).concat(upper.slice(0, -1));
  return Math.max(0, Math.abs(separatorArea(hull)) - area);
}

function separatorUnionIsConvex(faces) {
  return separatorConvexDeficit(faces.flatMap(face => face.points),
    faces.reduce((sum, face) => sum + separatorArea(face.points), 0)) <= SEPARATOR_EPSILON;
}

function separatorPreservesConvexity(previous, next) {
  const owners = new Set(previous.map(face => face.owner));
  for (const owner of owners) {
    const before = previous.filter(face => face.owner === owner);
    const after = next.filter(face => face.owner === owner);
    const deficit = faces => separatorConvexDeficit(faces.flatMap(face => face.points),
      faces.reduce((sum, face) => sum + separatorArea(face.points), 0));
    if (deficit(after) > Math.max(SEPARATOR_EPSILON, deficit(before))) return false;
  }
  return previous.every((face, index) => {
    const before = separatorConvexDeficit(face.points, separatorArea(face.points));
    const after = separatorConvexDeficit(next[index].points, separatorArea(next[index].points));
    return after <= Math.max(SEPARATOR_EPSILON, before);
  });
}

function separatorMapMovedFaces(faces, graph, vertices, next, collapsedBoundary = false, movedEdges = null) {
  if ((!collapsedBoundary && (next.edges.length !== graph.edges.length || next.vertices.length !== graph.vertices.length)) ||
      next.faces.length !== faces.length) return null;
  const used = new Set();
  const mapped = [];
  for (const face of faces) {
    let result = -1;
    for (const [edgeIndex, [from, to]] of graph.edges.entries()) {
      const before = { a: graph.vertices[from], b: graph.vertices[to] };
      const midpoint = separatorPointAt(before, 0.5);
      const side = face.points.findIndex((point, index) =>
        separatorPointOnSegment(midpoint, point, face.points[(index + 1) % face.points.length]));
      if (side < 0) continue;
      const previous = face.points[side];
      const following = face.points[(side + 1) % face.points.length];
      const direction = Math.sign((following.x - previous.x) * (before.b.x - before.a.x) +
        (following.y - previous.y) * (before.b.y - before.a.y));
      const after = movedEdges ? movedEdges[edgeIndex] : { a: vertices[from], b: vertices[to] };
      if (Math.hypot(after.a.x - after.b.x, after.a.y - after.b.y) <= SEPARATOR_EPSILON) continue;
      const nextMidpoint = separatorPointAt(after, 0.5);
      result = next.faces.findIndex((points, index) => !used.has(index) && points.some((point, i) => {
        const end = points[(i + 1) % points.length];
        const dot = (end.x - point.x) * (after.b.x - after.a.x) +
          (end.y - point.y) * (after.b.y - after.a.y);
        return separatorPointOnSegment(nextMidpoint, point, end) && Math.sign(dot) === direction;
      }));
      if (result >= 0) break;
    }
    if (result < 0) return null;
    used.add(result);
    mapped.push(next.faces[result]);
  }
  return mapped;
}

function separatorApplyVertices(faces, graph, vertices, allowCorner = false) {
  if (vertices.some(point => point.x < -SEPARATOR_EPSILON || point.x > 1 + SEPARATOR_EPSILON ||
      point.y < -SEPARATOR_EPSILON || point.y > 1 + SEPARATOR_EPSILON)) return null;
  const segments = [];
  let collapsedBoundary = false;
  for (const [from, to] of graph.edges) {
    const a = vertices[from];
    const b = vertices[to];
    if (Math.hypot(a.x - b.x, a.y - b.y) <= SEPARATOR_EPSILON) {
      const before = [graph.vertices[from], graph.vertices[to]];
      const onBoundary = ['x', 'y'].some(axis => [0, 1].some(value =>
        before.every(point => Math.abs(point[axis] - value) <= SEPARATOR_EPSILON)));
      const atCorner = ['x', 'y'].every(axis => [0, 1].some(value =>
        Math.abs(a[axis] - value) <= SEPARATOR_EPSILON));
      if (!allowCorner || !onBoundary || !atCorner) return null;
      collapsedBoundary = true;
    } else {
      segments.push({ a, b });
    }
  }
  return separatorApplySegments(faces, graph, vertices, segments, collapsedBoundary);
}

function separatorApplySegments(faces, graph, vertices, segments, topologyChange, movedEdges = null) {
  let moved;
  try {
    const next = separatorPolygonize(segments);
    if (Math.abs(next.faces.reduce((sum, face) => sum + separatorArea(face), 0) - 1) > SEPARATOR_EPSILON) return null;
    moved = separatorMapMovedFaces(faces, graph, vertices, next, topologyChange, movedEdges);
  } catch (error) {
    if (['Invalid separator topology.', 'Invalid separator polygon.'].includes(error.message)) return null;
    throw error;
  }
  if (!moved) return null;
  const next = faces.map((face, index) => ({ ...face, points: moved[index] }));
  return separatorPreservesConvexity(faces, next) ? next : null;
}

function separatorMoveConstrained(faces, group, delta) {
  if (!Number.isFinite(delta.x) || !Number.isFinite(delta.y)) throw new Error('Invalid separator movement.');
  const graph = separatorPolygonize(separatorSegmentsFromFaces(faces.map(face => face.points)));
  const moving = new Set(group.indices.flatMap(index => graph.edges[index]));
  const vertices = graph.vertices.map((point, index) => moving.has(index)
    ? { x: point.x + delta.x, y: point.y + delta.y } : point);
  return separatorApplyVertices(faces, graph, vertices);
}

function separatorMoveHub(faces, hub, delta, group = null) {
  if (!Number.isFinite(delta.x) || !Number.isFinite(delta.y)) throw new Error('Invalid junction movement.');
  const onX = Math.abs(hub.x) <= SEPARATOR_EPSILON || Math.abs(hub.x - 1) <= SEPARATOR_EPSILON;
  const onY = Math.abs(hub.y) <= SEPARATOR_EPSILON || Math.abs(hub.y - 1) <= SEPARATOR_EPSILON;
  if (onX && onY) return group ? separatorMoveCornerHub(faces, hub, delta, group) : null;
  if ((onX && Math.abs(delta.x) > SEPARATOR_EPSILON) ||
      (onY && Math.abs(delta.y) > SEPARATOR_EPSILON)) return null;
  const graph = separatorPolygonize(separatorSegmentsFromFaces(faces.map(face => face.points)));
  const index = graph.vertices.findIndex(point => Math.hypot(point.x - hub.x, point.y - hub.y) <= SEPARATOR_EPSILON);
  if (index < 0) throw new Error('Junction does not exist.');
  const same = point => Math.hypot(point.x - hub.x, point.y - hub.y) <= SEPARATOR_EPSILON;
  const isStart = group && same(group.a);
  const isEnd = group && same(group.b);
  const moving = group && group.indices.length > 1 && (isStart || isEnd)
    ? new Set(group.indices.flatMap(edgeIndex => graph.edges[edgeIndex])) : new Set([index]);
  const start = isStart ? { x: group.a.x + delta.x, y: group.a.y + delta.y } : group?.a;
  const end = isEnd ? { x: group.b.x + delta.x, y: group.b.y + delta.y } : group?.b;
  const vertices = graph.vertices.map((point, i) => {
    if (!moving.has(i)) return point;
    if (moving.size > 1) return separatorPointAt({ a: start, b: end }, separatorParameter(group, point));
    return { x: point.x + delta.x, y: point.y + delta.y };
  });
  const reachesCorner = (onX && [0, 1].some(value => Math.abs(hub.y + delta.y - value) <= SEPARATOR_EPSILON)) ||
    (onY && [0, 1].some(value => Math.abs(hub.x + delta.x - value) <= SEPARATOR_EPSILON));
  return separatorApplyVertices(faces, graph, vertices, reachesCorner);
}

function separatorMoveCornerHub(faces, hub, delta, group) {
  if ((Math.abs(delta.x) > SEPARATOR_EPSILON) === (Math.abs(delta.y) > SEPARATOR_EPSILON)) return null;
  const axis = Math.abs(delta.x) > SEPARATOR_EPSILON ? 'x' : 'y';
  const fixed = axis === 'x' ? 'y' : 'x';
  const target = { x: hub.x + delta.x, y: hub.y + delta.y };
  if (target[axis] < 0 || target[axis] > 1) return null;
  const graph = separatorPolygonize(separatorSegmentsFromFaces(faces.map(face => face.points)));
  const adjacency = separatorGraph(faces);
  const same = point => Math.hypot(point.x - hub.x, point.y - hub.y) <= SEPARATOR_EPSILON;
  const selected = graph.edges.findIndex(([from, to], index) =>
    group.indices.includes(index) && (same(graph.vertices[from]) || same(graph.vertices[to])));
  if (selected < 0) return null;
  const ray = graph.edges[selected].map(index => graph.vertices[index]).find(point => !same(point));
  const ratio = Math.abs((ray[axis] - hub[axis]) / (ray[fixed] - hub[fixed]));
  if (!Number.isFinite(ratio) || ratio <= SEPARATOR_EPSILON) return null;
  const support = separatorHubWeights(graph, hub, [group]);
  if (!support) return null;
  const vertices = graph.vertices.map((point, index) => same(point) ? point : ({
    x: point.x + delta.x * support.weights[index],
    y: point.y + delta.y * support.weights[index],
  }));
  if (vertices.some(point => point.x < 0 || point.x > 1 || point.y < 0 || point.y > 1)) return null;
  const movedEdges = graph.edges.map(([from, to], index) => {
    if (!same(graph.vertices[from]) && !same(graph.vertices[to])) return { a: vertices[from], b: vertices[to] };
    const other = same(graph.vertices[from]) ? graph.vertices[to] : graph.vertices[from];
    const edge = adjacency.edges[index];
    const visible = edge.adjacent.length === 2 &&
      faces[edge.adjacent[0]].owner !== faces[edge.adjacent[1]].owner;
    // Reopen hidden fan subdivisions between the corner and the selected divider.
    const slope = Math.abs((other[axis] - hub[axis]) / (other[fixed] - hub[fixed]));
    const weight = index === selected ? 1 : visible ? 0 : Math.min(1, slope / ratio);
    const point = { x: hub.x + delta.x * weight, y: hub.y + delta.y * weight };
    return {
      a: same(graph.vertices[from]) ? point : vertices[from],
      b: same(graph.vertices[to]) ? point : vertices[to],
    };
  });
  if (movedEdges.some(edge => Math.hypot(edge.b.x - edge.a.x, edge.b.y - edge.a.y) <= SEPARATOR_EPSILON)) return null;
  const segments = [...movedEdges, { a: hub, b: target }];
  return separatorApplySegments(faces, graph, vertices, segments, true, movedEdges);
}

function separatorHubWeights(graph, hub, groups) {
  const same = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) <= SEPARATOR_EPSILON;
  const weights = graph.vertices.map(point => same(point, hub) ? 1 : 0);
  const assigned = new Set(graph.vertices.flatMap((point, index) => same(point, hub) ? [index] : []));
  for (const edge of groups) {
    const start = same(edge.a, hub);
    if (edge.indices.length <= 1 || (!start && !same(edge.b, hub))) continue;
    for (const index of new Set(edge.indices.flatMap(edgeIndex => graph.edges[edgeIndex]))) {
      const t = separatorParameter(edge, graph.vertices[index]);
      const weight = start ? 1 - t : t;
      if (assigned.has(index) && Math.abs(weights[index] - weight) > SEPARATOR_EPSILON) return null;
      weights[index] = weight;
      assigned.add(index);
    }
  }
  return { weights, assigned };
}

function separatorConnectedHubSupport(faces, hub, group) {
  const graph = separatorPolygonize(separatorSegmentsFromFaces(faces.map(face => face.points)));
  const same = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) <= SEPARATOR_EPSILON;
  const connected = separatorSelectableEdges(faces, separatorGraph(faces)).filter(edge =>
    edge.index !== group.index && edge.indices.length > 1 && (same(edge.a, hub) || same(edge.b, hub)));
  if (!connected.length) return null;
  const result = separatorHubWeights(graph, hub, [group, ...connected]);
  return result ? { graph, weights: result.weights } : null;
}

function separatorBoundaryHubSupport(faces, hub, group, direction) {
  const onX = Math.abs(hub.x) <= SEPARATOR_EPSILON || Math.abs(hub.x - 1) <= SEPARATOR_EPSILON;
  const onY = Math.abs(hub.y) <= SEPARATOR_EPSILON || Math.abs(hub.y - 1) <= SEPARATOR_EPSILON;
  if (onX === onY || !direction) return null;
  const axis = onX ? 'y' : 'x';
  const fixed = onX ? 'x' : 'y';
  const graph = separatorPolygonize(separatorSegmentsFromFaces(faces.map(face => face.points)));
  const adjacency = separatorGraph(faces);
  const same = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) <= SEPARATOR_EPSILON;
  const candidates = graph.vertices.map((point, index) => ({ point, index }))
    .filter(({ point }) => Math.abs(point[fixed] - hub[fixed]) <= SEPARATOR_EPSILON &&
      direction * (point[axis] - hub[axis]) > SEPARATOR_EPSILON)
    .sort((a, b) => direction * (a.point[axis] - b.point[axis]));
  let anchor = direction < 0 ? 0 : 1;
  const hidden = [];
  for (const candidate of candidates) {
    if (Math.abs(candidate.point[axis] - anchor) <= SEPARATOR_EPSILON) break;
    const visible = adjacency.edges.some(edge =>
      (same(edge.a, candidate.point) || same(edge.b, candidate.point)) &&
      edge.adjacent.length === 2 &&
      faces[edge.adjacent[0]].owner !== faces[edge.adjacent[1]].owner);
    if (visible) {
      anchor = candidate.point[axis];
      break;
    }
    hidden.push(candidate);
  }
  if (!hidden.length) return null;
  const result = separatorHubWeights(graph, hub, [group]);
  if (!result) return null;
  for (const { point, index } of hidden) {
    const weight = (point[axis] - anchor) / (hub[axis] - anchor);
    if (result.assigned.has(index) && Math.abs(result.weights[index] - weight) > SEPARATOR_EPSILON) return null;
    result.weights[index] = weight;
  }
  return { graph, weights: result.weights, anchor };
}

function separatorMoveConnectedHub(faces, support, delta, allowCorner = false) {
  const vertices = support.graph.vertices.map((point, index) => ({
    x: point.x + delta.x * support.weights[index],
    y: point.y + delta.y * support.weights[index],
  }));
  return separatorApplyVertices(faces, support.graph, vertices, allowCorner);
}

function separatorHubMovementRegion(faces, hub, group, width, height, support = null) {
  const graph = support?.graph || separatorPolygonize(separatorSegmentsFromFaces(faces.map(face => face.points)));
  const mapped = separatorMapMovedFaces(faces, graph, graph.vertices, graph);
  if (!mapped) return null;
  const same = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) <= SEPARATOR_EPSILON;
  const isStart = group && same(group.a, hub);
  const isEnd = group && same(group.b, hub);
  const moving = group && group.indices.length > 1 && (isStart || isEnd)
    ? new Set(group.indices.flatMap(index => graph.edges[index])) : null;
  const weights = support?.weights || graph.vertices.map((point, index) => {
    if (!moving) return same(point, hub) ? 1 : 0;
    if (!moving.has(index)) return 0;
    const t = separatorParameter(group, point);
    return isStart ? 1 - t : t;
  });
  const key = point => `${Math.round(point.x / SEPARATOR_EPSILON)},${Math.round(point.y / SEPARATOR_EPSILON)}`;
  const byPoint = new Map(graph.vertices.map((point, index) => [key(point), weights[index]]));
  const weight = point => byPoint.get(key(point)) || 0;
  let region = [
    { x: -width * 2, y: -height * 2 }, { x: width * 2, y: -height * 2 },
    { x: width * 2, y: height * 2 }, { x: -width * 2, y: height * 2 },
  ];
  const clip = (base, dx, dy) => {
    if (Math.abs(dx) + Math.abs(dy) < 1e-14) return;
    const minimum = Math.min(0, base);
    const value = point => base + dx * point.x + dy * point.y - minimum;
    const output = [];
    for (let i = 0; i < region.length; i++) {
      const a = region[i];
      const b = region[(i + 1) % region.length];
      const da = value(a);
      const db = value(b);
      if (da >= 0) output.push(a);
      if ((da < 0 && db > 0) || (da > 0 && db < 0)) {
        const t = da / (da - db);
        output.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
      }
    }
    region = output;
  };
  graph.vertices.forEach((point, index) => {
    const w = weights[index];
    if (!w) return;
    clip(point.x, w / width, 0);
    clip(1 - point.x, -w / width, 0);
    clip(point.y, 0, w / height);
    clip(1 - point.y, 0, -w / height);
  });
  const constrainPolygon = points => {
    if (separatorConvexDeficit(points, separatorArea(points)) > SEPARATOR_EPSILON) return;
    for (let i = 0; i < points.length; i++) {
      const triple = [points[(i + points.length - 1) % points.length], points[i], points[(i + 1) % points.length]];
      const base = separatorCross(...triple);
      // Each moving vertex follows the same delta, so its convexity constraint is linear.
      const shifted = (x, y) => triple.map(point => ({
        x: point.x + weight(point) * x / width,
        y: point.y + weight(point) * y / height,
      }));
      clip(base, separatorCross(...shifted(1, 0)) - base, separatorCross(...shifted(0, 1)) - base);
    }
  };
  mapped.forEach(constrainPolygon);
  const adjacency = separatorGraph(faces);
  for (const owner of new Set(faces.map(face => face.owner))) {
    const parts = faces.filter(face => face.owner === owner);
    if (!separatorUnionIsConvex(parts)) continue;
    separatorOutlines(faces, owner, adjacency).forEach(constrainPolygon);
  }
  return region.length ? region : null;
}

function separatorProjectMovement(region, desired) {
  if (!region || separatorContains(region, desired)) return null;
  let closest = null;
  for (let i = 0; i < region.length; i++) {
    const a = region[i];
    const b = region[(i + 1) % region.length];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const length = dx * dx + dy * dy;
    const t = length ? Math.max(0, Math.min(1, ((desired.x - a.x) * dx + (desired.y - a.y) * dy) / length)) : 0;
    const point = { x: a.x + t * dx, y: a.y + t * dy };
    const distance = Math.hypot(point.x - desired.x, point.y - desired.y);
    if (!closest || distance < closest.distance) closest = { point, distance };
  }
  return closest?.point || null;
}

function separatorOutlines(faces, owner, graph) {
  const directed = [];
  for (const edge of graph.edges) {
    const own = edge.adjacent.filter(index => faces[index].owner === owner);
    if (own.length !== 1) continue;
    const points = faces[own[0]].points;
    const midpoint = separatorPointAt(edge, 0.5);
    const index = points.findIndex((point, i) =>
      separatorPointOnSegment(midpoint, point, points[(i + 1) % points.length]));
    if (index < 0) throw new Error('Invalid separator boundary.');
    const from = points[index];
    const to = points[(index + 1) % points.length];
    const sameDirection = (to.x - from.x) * (edge.b.x - edge.a.x) +
      (to.y - from.y) * (edge.b.y - edge.a.y) > 0;
    directed.push(sameDirection ? { a: edge.a, b: edge.b } : { a: edge.b, b: edge.a });
  }
  const key = point => `${Math.round(point.x / SEPARATOR_EPSILON)},${Math.round(point.y / SEPARATOR_EPSILON)}`;
  const byStart = new Map();
  directed.forEach((edge, index) => {
    const start = key(edge.a);
    if (!byStart.has(start)) byStart.set(start, []);
    byStart.get(start).push(index);
  });
  const used = new Set();
  const outlines = [];
  for (let start = 0; start < directed.length; start++) {
    if (used.has(start)) continue;
    const points = [];
    let current = start;
    while (!used.has(current)) {
      used.add(current);
      const edge = directed[current];
      points.push(edge.a);
      const candidates = (byStart.get(key(edge.b)) || []).filter(index => !used.has(index));
      if (!candidates.length) {
        if (key(edge.b) !== key(directed[start].a)) throw new Error('Open separator boundary.');
        break;
      }
      const incomingAngle = Math.atan2(edge.a.y - edge.b.y, edge.a.x - edge.b.x);
      candidates.sort((a, b) => {
        const angle = candidate => {
          const next = directed[candidate];
          return (incomingAngle - Math.atan2(next.b.y - next.a.y, next.b.x - next.a.x) + 2 * Math.PI) % (2 * Math.PI);
        };
        return angle(a) - angle(b);
      });
      current = candidates[0];
    }
    if (points.length < 3) throw new Error('Invalid separator boundary.');
    outlines.push(points);
  }
  return outlines;
}

function separatorMeshLayout(sourceFaces, canvasWidth, canvasHeight) {
  if (!Array.isArray(sourceFaces) || !sourceFaces.length || sourceFaces.length > SEPARATOR_MAX_FACES ||
      sourceFaces.some(face => !face || !Number.isInteger(face.owner) || face.owner < 0 ||
        face.owner >= sourceFaces.length || !Array.isArray(face.points) ||
        face.points.length < 3 || face.points.length > 400 ||
        face.points.some(point => !point || !Number.isFinite(point.x) || !Number.isFinite(point.y) ||
          point.x < -SEPARATOR_EPSILON || point.x > 1 + SEPARATOR_EPSILON ||
          point.y < -SEPARATOR_EPSILON || point.y > 1 + SEPARATOR_EPSILON))) {
    throw new Error('Invalid separator arrangement.');
  }
  const faces = sourceFaces.map(face => ({
    owner: face.owner,
    points: face.points.map(({ x, y }) => ({ x, y })),
  }));
  for (const face of faces) separatorTriangulate(face.points);
  const graph = separatorGraph(faces);
  const total = faces.reduce((sum, face) => sum + separatorArea(face.points), 0);
  const matched = separatorMatchFaces(faces.map(face => face.points), graph.faces);
  if (Math.abs(total - 1) > SEPARATOR_EPSILON || !matched ||
      matched.some((face, index) =>
        Math.abs(separatorOverlap(face, faces[index].points) - separatorArea(face)) > SEPARATOR_EPSILON)) {
    throw new Error('Separator sections must tile the canvas without overlap.');
  }
  const count = Math.max(...faces.map(face => face.owner)) + 1;
  const cells = Array.from({ length: count }, (_, owner) => {
    const points = faces.filter(face => face.owner === owner).flatMap(face => face.points);
    if (!points.length) throw new Error('Separator arrangement has a missing section.');
    const left = Math.min(...points.map(point => point.x));
    const right = Math.max(...points.map(point => point.x));
    const top = Math.min(...points.map(point => point.y));
    const bottom = Math.max(...points.map(point => point.y));
    return {
      x: left * canvasWidth, y: top * canvasHeight,
      width: (right - left) * canvasWidth, height: (bottom - top) * canvasHeight,
    };
  });
  return {
    id: 'mesh',
    name: 'Custom arrangement',
    description: 'An editable arrangement of image sections',
    faces,
    cells,
  };
}

function separatorMeshFromLayout(layout, width, height) {
  if (layout.id === 'mesh') return separatorMeshLayout(layout.faces, width, height);
  const editable = makeEditableLayout(layout, width, height);
  if (!editable) throw new Error('This arrangement cannot be edited.');
  const faces = editable.regions.flatMap((region, owner) => region.parts.map(part => ({
    owner,
    points: [
      { x: part.x, y: part.y },
      { x: part.x + part.width, y: part.y },
      { x: part.x + part.width, y: part.y + part.height },
      { x: part.x, y: part.y + part.height },
    ],
  })));
  return separatorMeshLayout(faces, width, height);
}
