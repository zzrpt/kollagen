/**
 * LAYOUTS.JS - Predefined Collage Layouts
 * Defines grid and special arrangement patterns
 */

const LAYOUTS = {
  grid_1x1: {
    id: 'grid_1x1',
    name: 'Single Image',
    description: 'One image filling the canvas',
    rows: 1,
    cols: 1,
    cells: (width, height) => [{ x: 0, y: 0, width, height }],
  },

  grid_2x2: {
    id: 'grid_2x2',
    name: '2×2 Grid',
    description: 'Simple 2x2 grid arrangement',
    rows: 2,
    cols: 2,
    cells: (width, height) => {
      const cellWidth = width / 2;
      const cellHeight = height / 2;
      return [
        { x: 0, y: 0, width: cellWidth, height: cellHeight },
        { x: cellWidth, y: 0, width: cellWidth, height: cellHeight },
        { x: 0, y: cellHeight, width: cellWidth, height: cellHeight },
        { x: cellWidth, y: cellHeight, width: cellWidth, height: cellHeight },
      ];
    },
  },

  grid_3x3: {
    id: 'grid_3x3',
    name: '3×3 Grid',
    description: 'Nine-image grid arrangement',
    rows: 3,
    cols: 3,
    cells: (width, height) => {
      const cellWidth = width / 3;
      const cellHeight = height / 3;
      const cells = [];
      for (let row = 0; row < 3; row++) {
        for (let col = 0; col < 3; col++) {
          cells.push({
            x: col * cellWidth,
            y: row * cellHeight,
            width: cellWidth,
            height: cellHeight,
          });
        }
      }
      return cells;
    },
  },

  grid_4x4: {
    id: 'grid_4x4',
    name: '4×4 Grid',
    description: 'Sixteen-image grid arrangement',
    rows: 4,
    cols: 4,
    cells: (width, height) => {
      const cellWidth = width / 4;
      const cellHeight = height / 4;
      const cells = [];
      for (let row = 0; row < 4; row++) {
        for (let col = 0; col < 4; col++) {
          cells.push({
            x: col * cellWidth,
            y: row * cellHeight,
            width: cellWidth,
            height: cellHeight,
          });
        }
      }
      return cells;
    },
  },

  grid_4x5: {
    id: 'grid_4x5',
    name: '4×5 Grid',
    description: 'Twenty-image grid arrangement',
    rows: 4,
    cols: 5,
    cells: (width, height) => {
      const cells = [];
      for (let row = 0; row < 4; row++) {
        for (let col = 0; col < 5; col++) {
          cells.push({ x: col * width / 5, y: row * height / 4, width: width / 5, height: height / 4 });
        }
      }
      return cells;
    },
  },

  grid_1x2: {
    id: 'grid_1x2',
    name: '1×2 Horizontal',
    description: 'Two images side by side',
    rows: 1,
    cols: 2,
    cells: (width, height) => [
      { x: 0, y: 0, width: width / 2, height: height },
      { x: width / 2, y: 0, width: width / 2, height: height },
    ],
  },

  grid_2x1: {
    id: 'grid_2x1',
    name: '2×1 Vertical',
    description: 'Two images stacked vertically',
    rows: 2,
    cols: 1,
    cells: (width, height) => [
      { x: 0, y: 0, width: width, height: height / 2 },
      { x: 0, y: height / 2, width: width, height: height / 2 },
    ],
  },

  asymmetric_1: {
    id: 'asymmetric_1',
    name: 'Asymmetric Left',
    description: 'Large image on left, smaller on right',
    rows: 2,
    cols: 2,
    cells: (width, height) => [
      { x: 0, y: 0, width: width / 2, height: height },
      { x: width / 2, y: 0, width: width / 2, height: height / 2 },
      { x: width / 2, y: height / 2, width: width / 2, height: height / 2 },
    ],
  },

  asymmetric_2: {
    id: 'asymmetric_2',
    name: 'Asymmetric Right',
    description: 'Large image on right, smaller on left',
    rows: 2,
    cols: 2,
    cells: (width, height) => [
      { x: 0, y: 0, width: width / 2, height: height / 2 },
      { x: 0, y: height / 2, width: width / 2, height: height / 2 },
      { x: width / 2, y: 0, width: width / 2, height: height },
    ],
  },

  asymmetric_3: {
    id: 'asymmetric_3',
    name: 'Asymmetric Center',
    description: 'Large center image with four corners',
    rows: 2,
    cols: 3,
    cells: (width, height) => {
      const size = width / 3;
      return [
        { x: 0, y: 0, width: size, height: height / 2 },
        { x: size * 2, y: 0, width: size, height: height / 2 },
        { x: size, y: 0, width: size, height },
        { x: 0, y: height / 2, width: size, height: height / 2 },
        { x: size * 2, y: height / 2, width: size, height: height / 2 },
      ];
    },
  },

  asymmetric_4: {
    id: 'asymmetric_4',
    name: 'Asymmetric Top',
    description: 'Wide top image, smaller bottom images',
    rows: 2,
    cols: 3,
    cells: (width, height) => [
      { x: 0, y: 0, width: width, height: height / 2 },
      { x: 0, y: height / 2, width: width / 2, height: height / 2 },
      { x: width / 2, y: height / 2, width: width / 2, height: height / 2 },
    ],
  },

  asymmetric_5: {
    id: 'asymmetric_5',
    name: 'Asymmetric Bottom',
    description: 'Smaller top images, wide bottom image',
    rows: 2,
    cols: 3,
    cells: (width, height) => [
      { x: 0, y: 0, width: width / 2, height: height / 2 },
      { x: width / 2, y: 0, width: width / 2, height: height / 2 },
      { x: 0, y: height / 2, width: width, height: height / 2 },
    ],
  },

  caleidoscope_4: {
    id: 'caleidoscope_4',
    name: 'Kaleidoscope 4',
    description: 'Mirrored pattern with 4 variations',
    rows: 2,
    cols: 2,
    cells: (width, height) => [
      { x: 0, y: 0, width: width / 2, height: height / 2, transform: 'none' },
      { x: width / 2, y: 0, width: width / 2, height: height / 2, transform: 'flipX' },
      { x: 0, y: height / 2, width: width / 2, height: height / 2, transform: 'flipY' },
      { x: width / 2, y: height / 2, width: width / 2, height: height / 2, transform: 'rotate180' },
    ],
  },

  caleidoscope_8: {
    id: 'caleidoscope_8',
    name: 'Kaleidoscope 8',
    description: 'Radial mirrored pattern with 8 variations',
    rows: 2,
    cols: 4,
    cells: (width, height) => {
      const size = width / 4;
      return [
        { x: 0, y: 0, width: size, height: height / 2, transform: 'none' },
        { x: size, y: 0, width: size, height: height / 2, transform: 'flipX' },
        { x: size * 2, y: 0, width: size, height: height / 2, transform: 'flipX' },
        { x: size * 3, y: 0, width: size, height: height / 2, transform: 'flipXY' },
        { x: 0, y: height / 2, width: size, height: height / 2, transform: 'flipY' },
        { x: size, y: height / 2, width: size, height: height / 2, transform: 'rotate180' },
        { x: size * 2, y: height / 2, width: size, height: height / 2, transform: 'rotate180' },
        { x: size * 3, y: height / 2, width: size, height: height / 2, transform: 'flipY' },
      ];
    },
  },
};

for (let count = 5; count <= 19; count++) {
  if (count === 9 || count === 16) continue;
  const cols = Math.ceil(Math.sqrt(count));
  const rows = Math.ceil(count / cols);
  const merged = rows * cols - count;
  const id = `auto_${count}`;
  LAYOUTS[id] = {
    id,
    name: `${count}-image grid`,
    description: 'A filled arrangement with merged cells',
    rows,
    cols,
    cells: (width, height) => {
      const cells = [];
      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          if (row === 1 && col < merged) continue;
          cells.push({
            x: col * width / cols,
            y: row * height / rows,
            width: width / cols,
            height: height / rows * (row === 0 && col < merged ? 2 : 1),
          });
        }
      }
      return cells;
    },
  };
}

function presetRows(count) {
  const rows = Math.round(Math.sqrt(count));
  return Array.from({ length: rows }, (_, row) =>
    Math.floor(count / rows) + (row < count % rows ? 1 : 0));
}

function presetStripFaces(columns, top, bottom, left = 0, right = 1, tilt = 0) {
  top = collageGridValue(top);
  bottom = collageGridValue(bottom);
  left = collageGridValue(left);
  right = collageGridValue(right);
  tilt = collageGridValue(tilt);
  const faces = [];
  for (let col = 0; col < columns; col++) {
    const edge = (index, offset) => {
      const value = left + (right - left) * index / columns;
      return tilt && index > 0 && index < columns
        ? Math.round(value * COLLAGE_GRID_DIVISIONS) / COLLAGE_GRID_DIVISIONS + offset * tilt
        : collageGridValue(value);
    };
    faces.push({ points: [
      { x: edge(col, -1), y: top },
      { x: edge(col + 1, -1), y: top },
      { x: edge(col + 1, 1), y: bottom },
      { x: edge(col, 1), y: bottom },
    ] });
  }
  return faces;
}

function presetFaces(count, style) {
  let faces;
  if (style === 'focus') {
    const columns = Math.ceil(Math.sqrt((count - 1) * 0.6));
    const rows = Math.ceil((count - 1) / columns);
    const focusWidth = 0.375;
    faces = presetStripFaces(1, 0, 1, 0, focusWidth);
    for (let row = 0; row < rows; row++) {
      const inRow = Math.min(columns, count - 1 - row * columns);
      faces.push(...presetStripFaces(inRow, row / rows, (row + 1) / rows, focusWidth, 1));
    }
  } else {
    const rows = presetRows(count);
    faces = rows.flatMap((columns, row) =>
      presetStripFaces(columns, row / rows.length, (row + 1) / rows.length, 0, 1,
        style === 'slanted' ? 0.06 : 0));
    if (style === 'stacked') {
      faces = faces.map(face => ({
        points: face.points.map(({ x, y }) => ({ x: y, y: x })).reverse(),
      }));
    }
  }
  return faces.map((face, owner) => ({ ...face, owner }));
}

/**
 * Template building blocks. Each returns a function that divides a convex region into sections.
 * Positions are fractions of the region's bounding box; a [start, end] pair slants the cut.
 */
function presetSplit(vertical, cuts, cells = []) {
  return region => {
    const xs = region.map(point => point.x);
    const ys = region.map(point => point.y);
    const x = Math.min(...xs), y = Math.min(...ys);
    const width = Math.max(...xs) - x, height = Math.max(...ys) - y;
    const sections = [];
    let rest = region;
    for (const cut of cuts) {
      const [start, end] = Array.isArray(cut) ? cut : [cut, cut];
      const slope = vertical ? (end - start) * width / height : (end - start) * height / width;
      const line = vertical
        ? [-1, slope, x + start * width - slope * y]
        : [slope, -1, y + start * height - slope * x];
      const aligned = presetGridCut(rest, line);
      sections.push(clipArrangementPolygon(rest, ...aligned));
      rest = clipArrangementPolygon(rest, ...aligned.map(value => -value));
    }
    sections.push(rest);
    return sections.flatMap((section, index) => cells[index] ? cells[index](section) : [section]);
  };
}

function presetGridCut(region, line) {
  // Keep each new junction on the existing boundary so neighboring sections still tile.
  const intersections = [];
  const [a, b, c] = line;
  for (let index = 0; index < region.length; index++) {
    const start = region[index], end = region[(index + 1) % region.length];
    const from = a * start.x + b * start.y + c;
    const to = a * end.x + b * end.y + c;
    if (from * to > 1e-12 || Math.abs(from - to) < 1e-12) continue;
    const t = Math.max(0, Math.min(1, from / (from - to)));
    const target = { x: start.x + (end.x - start.x) * t, y: start.y + (end.y - start.y) * t };
    const point = collageGridSegmentPoints(start, end).reduce((best, point) =>
      Math.hypot(point.x - target.x, point.y - target.y) <
        Math.hypot(best.x - target.x, best.y - target.y) ? point : best);
    if (!intersections.some(other => Math.hypot(other.x - point.x, other.y - point.y) < 1e-8)) {
      intersections.push(point);
    }
  }
  if (intersections.length !== 2) throw new Error('A template cut must join two distinct grid points.');
  const [start, end] = intersections;
  const normal = [start.y - end.y, end.x - start.x];
  const direction = normal[0] * a + normal[1] * b < 0 ? -1 : 1;
  return [...normal, -normal[0] * start.x - normal[1] * start.y].map(value => value * direction);
}

const presetColumns = (cuts, cells) => presetSplit(true, cuts, cells);
const presetStack = (cuts, cells) => presetSplit(false, cuts, cells);

/** Four interlocking sections around a center: center, top, right, bottom, left. */
function presetPinwheel(inset, cells = []) {
  const near = collageGridValue(inset), far = 1 - near;
  const sections = [
    [near, near, far, far], [0, 0, far, near], [far, 0, 1, far], [near, far, 1, 1], [0, near, near, 1],
  ].map(([left, top, right, bottom]) => [
    { x: left, y: top }, { x: right, y: top }, { x: right, y: bottom }, { x: left, y: bottom },
  ]);
  return () => sections.flatMap((section, index) => cells[index] ? cells[index](section) : [section]);
}

function arrangementEdge(value) {
  const position = ((value % 4) + 4) % 4;
  if (position < 1) return { x: position, y: 0 };
  if (position < 2) return { x: 1, y: position - 1 };
  if (position < 3) return { x: 3 - position, y: 1 };
  return { x: 0, y: 4 - position };
}

/**
 * Sections radiating from the middle, with an optional center section scaled by `core`.
 * Spokes run clockwise along the edge: 0 is the top left corner, 1 the top right, up to 4.
 */
function presetBurst(spokes, core = 0, center = { x: 0.5, y: 0.5 }) {
  const divisions = core ? COLLAGE_GRID_DIVISIONS / 2 : COLLAGE_GRID_DIVISIONS;
  spokes = spokes.map(value => Math.round(value * divisions) / divisions);
  center = { x: collageGridValue(center.x), y: collageGridValue(center.y) };
  if (core) core = 0.5;
  const edge = arrangementEdge;
  const inner = spokes.map(edge).map(({ x, y }) => ({
    x: center.x + (x - center.x) * core, y: center.y + (y - center.y) * core,
  }));
  return () => {
    const sections = spokes.map((start, index) => {
      const next = (index + 1) % spokes.length;
      const end = spokes[next] + (next ? 0 : 4);
      const points = [inner[index], edge(start)];
      for (let corner = Math.floor(start) + 1; corner < end; corner++) points.push(edge(corner));
      points.push(edge(end));
      if (core) points.push(inner[next]);
      return points;
    });
    return core ? [inner, ...sections] : sections;
  };
}

const PRESET_THIRDS = [1 / 3, 2 / 3];
const PRESET_TEMPLATES = {
  2: {
    Golden: presetColumns([0.62]),
    Horizon: presetStack([0.62]),
    Diptych: presetColumns([0.5]),
    Slash: presetColumns([[11 / 16, 5 / 16]]),
    Rise: presetStack([[0.64, 0.36]]),
  },
  3: {
    Cover: presetStack([0.62], [null, presetColumns([0.5])]),
    'Side story': presetColumns([0.62], [null, presetStack([0.42])]),
    Blades: presetColumns([[0.42, 0.26], [0.74, 0.58]]),
    Ribbon: presetStack([[0.5, 0.14], [0.86, 0.5]]),
    Trio: presetBurst([1.25, 2.5, 3.75]),
  },
  4: {
    Feature: presetStack([0.64], [null, presetColumns(PRESET_THIRDS)]),
    Filmstrip: presetColumns([0.68], [null, presetStack(PRESET_THIRDS)]),
    Staggered: presetColumns([0.5], [presetStack([0.62]), presetStack([0.38])]),
    Chevron: presetStack([0.5], [presetColumns([[0.62, 0.42]]), presetColumns([[0.42, 0.62]])]),
    Windmill: presetBurst([0.375, 1.375, 2.375, 3.375]),
  },
  5: {
    'Big picture': presetStack([0.64], [
      presetColumns([0.64], [null, presetStack([0.5])]), presetColumns([0.5]),
    ]),
    Pinwheel: presetPinwheel(0.31),
    Gallery: presetStack([0.56], [presetColumns([0.62]), presetColumns(PRESET_THIRDS)]),
    Shards: presetStack([[0.6, 0.44]], [
      presetColumns([[0.6, 0.46]]), presetColumns([[0.27, 0.37], [0.61, 0.71]]),
    ]),
    Diamond: presetStack([[0.5, -0.5]], [null,
      presetStack([[-0.5, 0.5]], [null,
        presetStack([[0.5, 1.5]], [presetStack([[1.5, 0.5]])]),
      ]),
    ]),
  },
  6: {
    'Big picture': presetStack([2 / 3], [
      presetColumns([2 / 3], [null, presetStack([0.5])]), presetColumns(PRESET_THIRDS),
    ]),
    Staggered: presetColumns(PRESET_THIRDS, [presetStack([0.62]), presetStack([0.38]), presetStack([0.62])]),
    Panorama: presetStack([0.3, 0.7], [presetColumns([0.5]), null, presetColumns(PRESET_THIRDS)]),
    Chevron: presetStack([0.5], [
      presetColumns([[0.4, 0.27], [0.73, 0.6]]), presetColumns([[0.27, 0.4], [0.6, 0.73]]),
    ]),
    Starburst: presetBurst([0.22, 0.78, 1.5, 2.22, 2.78, 3.5]),
  },
  7: {
    'Big picture': presetStack([0.62], [
      presetColumns([0.62], [null, presetStack([0.5])]), presetColumns([0.25, 0.5, 0.75]),
    ]),
    'Center stage': presetColumns([0.27, 0.73], [presetStack(PRESET_THIRDS), null, presetStack(PRESET_THIRDS)]),
    Staggered: presetColumns(PRESET_THIRDS, [
      presetStack([0.6]), presetStack([0.28, 0.72]), presetStack([0.4]),
    ]),
    Zigzag: presetStack(PRESET_THIRDS, [
      presetColumns([[0.56, 0.44]]), presetColumns([[0.27, 0.39], [0.61, 0.73]]), presetColumns([[0.56, 0.44]]),
    ]),
    Honeycomb: presetBurst([0.22, 0.78, 1.5, 2.22, 2.78, 3.5], 0.54),
  },
  8: {
    'Center stage': presetColumns([0.28, 0.72], [
      presetStack(PRESET_THIRDS), presetStack([0.6]), presetStack(PRESET_THIRDS),
    ]),
    Staggered: presetColumns([0.25, 0.5, 0.75], [
      presetStack([0.62]), presetStack([0.38]), presetStack([0.62]), presetStack([0.38]),
    ]),
    Panorama: presetStack([0.3, 0.7], [
      presetColumns([0.25, 0.5, 0.75]), null, presetColumns(PRESET_THIRDS),
    ]),
    Chevron: presetStack([0.5], [
      presetColumns([[0.3, 0.2], [0.55, 0.45], [0.8, 0.7]]), presetColumns([[0.2, 0.3], [0.45, 0.55], [0.7, 0.8]]),
    ]),
    Iris: presetBurst([0.5, 1.25, 1.75, 2.25, 2.75, 3.25, 3.75], 0.5),
  },
  9: {
    'Big picture': presetStack([0.62], [
      presetColumns([0.62], [null, presetStack(PRESET_THIRDS)]), presetColumns([0.2, 0.4, 0.6, 0.8]),
    ]),
    Pinwheel: presetPinwheel(0.27, [
      null, presetColumns([0.5]), presetStack([0.5]), presetColumns([0.5]), presetStack([0.5]),
    ]),
    Staggered: presetColumns(PRESET_THIRDS, [
      presetStack([0.4, 0.74]), presetStack([0.26, 0.6]), presetStack([0.4, 0.74]),
    ]),
    Zigzag: presetStack(PRESET_THIRDS, [
      presetColumns([[0.39, 0.28], [0.72, 0.61]]), presetColumns([[0.28, 0.39], [0.61, 0.72]]),
      presetColumns([[0.39, 0.28], [0.72, 0.61]]),
    ]),
    Iris: presetBurst([0.26, 0.74, 1.26, 1.74, 2.26, 2.74, 3.26, 3.74], 0.54),
  },
};

function addPreset(count, style, name, faces) {
  const id = `preset_${count}_${style}`;
  LAYOUTS[id] = { id, name, count, description: `${name} arrangement for ${count} images`, faces };
}

for (const [count, templates] of Object.entries(PRESET_TEMPLATES)) {
  for (const [name, divide] of Object.entries(templates)) {
    addPreset(Number(count), name.toLowerCase().replace(' ', '_'), name, () =>
      divide([{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }])
        .map((points, owner) => ({ owner, points })));
  }
}

for (let count = 10; count <= 20; count++) {
  for (const [style, name] of Object.entries({
    balanced: 'Balanced', stacked: 'Turned', focus: 'In focus', slanted: 'Parallel',
  })) addPreset(count, style, name, () => presetFaces(count, style));
}

for (const layout of Object.values(LAYOUTS)) {
  if (!layout.cells) continue;
  const cells = layout.cells;
  layout.cells = (width, height) => cells(width, height).map(cell => {
    const left = collageGridValue(cell.x / width) * width;
    const top = collageGridValue(cell.y / height) * height;
    return {
      ...cell, x: left, y: top,
      width: collageGridValue((cell.x + cell.width) / width) * width - left,
      height: collageGridValue((cell.y + cell.height) / height) * height - top,
    };
  });
}

function getLayoutIdForImageCount(count) {
  if (!Number.isInteger(count) || count < 1 || count > 20) {
    throw new RangeError('A collage must contain between 1 and 20 images.');
  }
  const standard = {
    1: 'grid_1x1', 2: 'grid_1x2', 3: 'asymmetric_1', 4: 'grid_2x2',
    9: 'grid_3x3', 16: 'grid_4x4', 20: 'grid_4x5',
  };
  return standard[count] || `auto_${count}`;
}

const LAYOUT_EPSILON = 1e-8;

function rectanglesTile(rectangles, bounds) {
  let area = 0;
  for (let i = 0; i < rectangles.length; i++) {
    const rect = rectangles[i];
    if (!rect || ![rect.x, rect.y, rect.width, rect.height].every(Number.isFinite) ||
        rect.width <= 0 || rect.height <= 0 ||
        rect.x < bounds.x - LAYOUT_EPSILON || rect.y < bounds.y - LAYOUT_EPSILON ||
        rect.x + rect.width > bounds.x + bounds.width + LAYOUT_EPSILON ||
        rect.y + rect.height > bounds.y + bounds.height + LAYOUT_EPSILON) return false;
    area += rect.width * rect.height;
    for (let j = 0; j < i; j++) {
      const other = rectangles[j];
      const overlapX = Math.min(rect.x + rect.width, other.x + other.width) - Math.max(rect.x, other.x);
      const overlapY = Math.min(rect.y + rect.height, other.y + other.height) - Math.max(rect.y, other.y);
      if (overlapX > LAYOUT_EPSILON * bounds.width && overlapY > LAYOUT_EPSILON * bounds.height) return false;
    }
  }
  return Math.abs(area - bounds.width * bounds.height) < LAYOUT_EPSILON * bounds.width * bounds.height;
}

function customLayout(regions, canvasWidth, canvasHeight) {
  const bounds = { x: 0, y: 0, width: 1, height: 1 };
  if (!Array.isArray(regions) || !regions.length || !rectanglesTile(regions, bounds) ||
      regions.some(region => !Array.isArray(region.parts) || !region.parts.length ||
        !rectanglesTile(region.parts, region))) {
    throw new Error('Invalid custom collage layout.');
  }
  const copyRect = ({ x, y, width, height }) => ({ x, y, width, height });
  const copies = regions.map(region => ({
    ...copyRect(region),
    parts: region.parts.map(copyRect),
  }));
  return {
    id: 'custom',
    name: 'Custom arrangement',
    description: 'An editable arrangement of image sections',
    regions: copies,
    cells: copies.map(region => ({
      x: region.x * canvasWidth,
      y: region.y * canvasHeight,
      width: region.width * canvasWidth,
      height: region.height * canvasHeight,
    })),
  };
}

function makeEditableLayout(layout, canvasWidth, canvasHeight) {
  if (layout.id === 'custom') return customLayout(layout.regions, canvasWidth, canvasHeight);
  const original = getLayout(layout.id, 1, 1);
  if (!original || !rectanglesTile(original.cells, { x: 0, y: 0, width: 1, height: 1 })) return null;
  const edges = axis => {
    const length = axis === 'x' ? 'width' : 'height';
    const values = original.cells.flatMap(cell => [cell[axis], cell[axis] + cell[length]]).sort((a, b) => a - b);
    return values.filter((value, index) => !index || value - values[index - 1] > LAYOUT_EPSILON);
  };
  const xs = edges('x');
  const ys = edges('y');
  const regions = original.cells.map(cell => {
    const parts = [];
    for (let row = 0; row < ys.length - 1; row++) {
      for (let col = 0; col < xs.length - 1; col++) {
        if (xs[col] >= cell.x - LAYOUT_EPSILON && xs[col + 1] <= cell.x + cell.width + LAYOUT_EPSILON &&
            ys[row] >= cell.y - LAYOUT_EPSILON && ys[row + 1] <= cell.y + cell.height + LAYOUT_EPSILON) {
          parts.push({ x: xs[col], y: ys[row], width: xs[col + 1] - xs[col], height: ys[row + 1] - ys[row] });
        }
      }
    }
    return { x: cell.x, y: cell.y, width: cell.width, height: cell.height, parts };
  });
  return customLayout(regions, canvasWidth, canvasHeight);
}

function layoutForImageCount(count, width, height) {
  if (count <= 20) return getLayout(getLayoutIdForImageCount(count), width, height);
  const rows = Math.ceil(Math.sqrt(count));
  const regions = [];
  for (let row = 0; row < rows; row++) {
    const columns = Math.floor(count / rows) + (row < count % rows ? 1 : 0);
    for (let col = 0; col < columns; col++) {
      const rect = { x: col / columns, y: row / rows, width: 1 / columns, height: 1 / rows };
      regions.push({ ...rect, parts: [{ ...rect }] });
    }
  }
  return customLayout(regions, width, height);
}

function clipArrangementPolygon(points, a, b, c) {
  const output = [];
  for (let i = 0; i < points.length; i++) {
    const start = points[i];
    const end = points[(i + 1) % points.length];
    const from = a * start.x + b * start.y + c;
    const to = a * end.x + b * end.y + c;
    if (from >= 0) output.push(start);
    if ((from < 0 && to > 0) || (from > 0 && to < 0)) {
      const t = from / (from - to);
      output.push({ x: start.x + t * (end.x - start.x), y: start.y + t * (end.y - start.y) });
    }
  }
  return output;
}

function randomArrangementMask(width, height, settings) {
  let polygon = [];
  outerShapePath({
    rect: () => { polygon = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }]; },
    moveTo: (x, y) => polygon.push({ x, y }),
    lineTo: (x, y) => polygon.push({ x, y }),
    ellipse: (x, y, rx, ry, rotation, start, end) => {
      for (let step = 1; step <= 16; step++) {
        const angle = start + (end - start) * step / 16;
        polygon.push({ x: x + rx * Math.cos(angle), y: y + ry * Math.sin(angle) });
      }
    },
    closePath() {},
  }, 1, 1, settings.outerRoundness || 0);
  const outline = polygon;
  const border = Math.min(settings.borderWidth || 0, width / 2, height / 2);
  for (let i = 0; border > 0 && i < outline.length && polygon.length; i++) {
    const start = outline[i], end = outline[(i + 1) % outline.length];
    const dx = end.x - start.x, dy = end.y - start.y;
    if (Math.hypot(dx, dy) < 1e-12) continue;
    const inset = border * Math.hypot(dx * width, dy * height) / (width * height);
    polygon = clipArrangementPolygon(polygon, -dy, dx, dy * start.x - dx * start.y - inset);
  }
  return polygon;
}

function randomArrangementImagePolygon(points, polygon, width, height, settings) {
  const outline = [];
  const append = (x, y) => outline.push({ x, y });
  roundedMeshOutline({
    moveTo: append,
    arcTo: (x, y, nextX, nextY, radius) => {
      const previous = outline[outline.length - 1];
      const ax = previous.x - x, ay = previous.y - y;
      const bx = nextX - x, by = nextY - y;
      const aLength = Math.hypot(ax, ay), bLength = Math.hypot(bx, by);
      if (!radius || !aLength || !bLength) {
        append(x, y);
        return;
      }
      const ux = ax / aLength, uy = ay / aLength, vx = bx / bLength, vy = by / bLength;
      const cosine = Math.max(-1, Math.min(1, ux * vx + uy * vy));
      const sine = Math.sqrt(Math.max(0, 1 - cosine * cosine));
      if (sine < 1e-10) {
        append(x, y);
        return;
      }
      const distance = radius * (1 + cosine) / sine;
      const cx = x + (ux + vx) * radius / sine, cy = y + (uy + vy) * radius / sine;
      const start = Math.atan2(y + uy * distance - cy, x + ux * distance - cx);
      const sweep = -Math.sign(ux * vy - uy * vx) * (Math.PI - Math.acos(cosine));
      append(x + ux * distance, y + uy * distance);
      for (let step = 1; step <= 8; step++) {
        const angle = start + sweep * step / 8;
        append(cx + radius * Math.cos(angle), cy + radius * Math.sin(angle));
      }
    },
    closePath() {},
  }, points, width, height, settings.borderWidth || 0, settings.imageGap || 0, settings.cornerRadius || 0);
  if (outline.length < 3) return [];
  // Inscribed arc chords keep this footprint inside the renderer's rounded path.
  for (let i = 0; i < outline.length && polygon.length; i++) {
    const start = outline[i], end = outline[(i + 1) % outline.length];
    const dx = (end.x - start.x) / width, dy = (end.y - start.y) / height;
    if (Math.hypot(dx, dy) < 1e-12) continue;
    polygon = clipArrangementPolygon(polygon, -dy, dx, dy * start.x / width - dx * start.y / height);
  }
  return polygon;
}

function arrangementAreaCut(polygon, a, b, low, high, target) {
  for (let step = 0; step < 16; step++) {
    const middle = (low + high) / 2;
    if (Math.abs(separatorArea(clipArrangementPolygon(polygon, -a, -b, middle))) < target) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
}

function randomHeroArrangement(count, width, height, mask, draw) {
  const turn = Math.floor(draw() * 4);
  const fraction = 0.38 + draw() * 0.12;
  const rotate = (point, turns) => {
    for (let step = 0; step < turns; step++) point = { x: 1 - point.y, y: point.x };
    return point;
  };
  const gridMask = clipArrangementPolygon(mask.map(point => rotate(point, (4 - turn) % 4)), 1, 0, -fraction);
  const gridWidth = (turn % 2 ? height : width) * (1 - fraction);
  const gridHeight = turn % 2 ? width : height;
  const rows = Math.max(1, Math.min(count - 1, Math.round(Math.sqrt((count - 1) * gridHeight / gridWidth))));
  const points = [
    [{ x: 0, y: 0 }, { x: fraction, y: 0 }, { x: fraction, y: 1 }, { x: 0, y: 1 }],
  ];
  let top = 0, completed = 0;
  const area = Math.abs(separatorArea(gridMask));
  for (let row = 0; row < rows; row++) {
    const columns = Math.floor((count - 1) / rows) + (row < (count - 1) % rows ? 1 : 0);
    completed += columns;
    const bottom = row === rows - 1 ? 1 : arrangementAreaCut(gridMask, 0, 1, top, 1, area * completed / (count - 1));
    const rowMask = clipArrangementPolygon(clipArrangementPolygon(gridMask, 0, 1, -top), 0, -1, bottom);
    const rowArea = Math.abs(separatorArea(rowMask));
    let left = fraction;
    for (let column = 0; column < columns; column++) {
      const right = column === columns - 1 ? 1
        : arrangementAreaCut(rowMask, 1, 0, left, 1, rowArea * (column + 1) / columns);
      points.push([
        { x: left, y: top }, { x: right, y: top },
        { x: right, y: bottom }, { x: left, y: bottom },
      ]);
      left = right;
    }
    top = bottom;
  }
  return points.map(face => face.map(point => rotate(point, turn)));
}

function randomStarburstArrangement(count, draw) {
  const center = { x: 0.44 + draw() * 0.12, y: 0.44 + draw() * 0.12 };
  const offset = draw() * 4 / count;
  return Array.from({ length: count }, (_, index) => {
    const start = offset + 4 * index / count;
    const end = offset + 4 * (index + 1) / count;
    const points = [center, arrangementEdge(start)];
    for (let corner = Math.floor(start) + 1; corner < end; corner++) points.push(arrangementEdge(corner));
    points.push(arrangementEdge(end));
    return points;
  });
}

function generateRandomArrangement(count, width, height, settings, previous = null, random = Math.random) {
  if (!Number.isInteger(count) || count < 2 || count > SEPARATOR_MAX_FACES) {
    throw new Error(`Random arrangement needs 2 to ${SEPARATOR_MAX_FACES} image sections.`);
  }
  if (![width, height].every(value => Number.isFinite(value) && value > 0)) {
    throw new Error('Random arrangement needs valid canvas dimensions.');
  }
  const mask = randomArrangementMask(width, height, settings);
  const area = Math.abs(separatorArea(mask));
  const scale = Math.min(288 / width, 240 / height);
  const minimumSpan = Math.max(scale, Math.min(24, 0.45 * Math.sqrt(area * width * height * scale * scale / count)));
  if (area < 1e-8 || area * width * height < count || Math.min(width, height) * scale < minimumSpan) {
    throw new Error('Not enough visible canvas. Reduce the border or use less extreme dimensions.');
  }
  const draw = () => {
    const value = random();
    if (!Number.isFinite(value) || value < 0 || value >= 1) throw new Error('Invalid random arrangement input.');
    return value;
  };
  const style = count < 3 ? 'aligned' : ['starburst', 'hero', 'aligned'][Math.floor(draw() * 3)];
  for (let attempt = 0; attempt < 12; attempt++) {
    const leaves = [];
    let diagonals = 0;
    const split = (points, polygon, remaining) => {
      if (remaining === 1) {
        leaves.push({ points, polygon });
        return;
      }
      const spanX = Math.max(...points.map(p => p.x)) - Math.min(...points.map(p => p.x));
      const spanY = Math.max(...points.map(p => p.y)) - Math.min(...points.map(p => p.y));
      const aspect = spanX * width / (spanY * height);
      const vertical = aspect > 1.5 || (aspect >= 2 / 3 && draw() < 0.5);
      const firstCount = Math.max(1, Math.min(remaining - 1, Math.round(remaining * (0.4 + draw() * 0.2))));
      const target = Math.abs(separatorArea(polygon)) * firstCount / remaining * (0.94 + draw() * 0.12);
      let angle = 0;
      if (diagonals < Math.ceil((count - 1) / 3) && draw() < 0.35) {
        angle = (10 + 5 * draw()) * (draw() < 0.5 ? -1 : 1) * Math.PI / 180;
        diagonals++;
      }
      const a = (vertical ? Math.cos(angle) : -Math.sin(angle)) * width;
      const b = (vertical ? Math.sin(angle) : Math.cos(angle)) * height;
      const projected = points.map(point => a * point.x + b * point.y);
      const cut = arrangementAreaCut(polygon, a, b, Math.min(...projected), Math.max(...projected), target);
      split(clipArrangementPolygon(points, -a, -b, cut),
        clipArrangementPolygon(polygon, -a, -b, cut), firstCount);
      split(clipArrangementPolygon(points, a, b, -cut),
        clipArrangementPolygon(polygon, a, b, -cut), remaining - firstCount);
    };
    // Dense starbursts may be too narrow; retain aligned layouts as a bounded fallback.
    const candidateStyle = attempt < 8 ? style : 'aligned';
    if (candidateStyle === 'aligned') {
      split([{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }], mask, count);
    } else {
      const faces = candidateStyle === 'hero'
        ? randomHeroArrangement(count, width, height, mask, draw) : randomStarburstArrangement(count, draw);
      for (const points of faces) leaves.push({ points, polygon: mask });
    }
    const usable = leaves.every(({ points, polygon }) => {
      const visible = randomArrangementImagePolygon(points, polygon, width, height, settings);
      if (Math.abs(separatorArea(visible)) < Math.max(1 / (width * height), 0.4 * area / count)) return false;
      const spanX = (Math.max(...visible.map(p => p.x)) - Math.min(...visible.map(p => p.x))) * width * scale;
      const spanY = (Math.max(...visible.map(p => p.y)) - Math.min(...visible.map(p => p.y))) * height * scale;
      return Math.min(spanX, spanY) >= minimumSpan && Math.max(spanX, spanY) <= 6 * Math.min(spanX, spanY);
    });
    const unchanged = previous?.id === 'mesh' && previous.faces.length === count && leaves.every(({ points }, index) => {
      const face = previous.faces[index];
      return face.owner === index && face.points.length === points.length && points.every((point, i) =>
        Math.hypot(point.x - face.points[i].x, point.y - face.points[i].y) < SEPARATOR_EPSILON);
    });
    if (usable && !unchanged) {
      return separatorMeshLayout(leaves.map(({ points }, owner) => ({ owner, points })), width, height);
    }
  }
  throw new Error('Could not find a usable new arrangement. Reduce gaps, corners or border, then try again.');
}

/**
 * Get layout by ID
 */
function getLayout(layoutId, canvasWidth = 1920, canvasHeight = 1080) {
  if (layoutId && typeof layoutId === 'object' && layoutId.id === 'custom') {
    return customLayout(layoutId.regions, canvasWidth, canvasHeight);
  }
  if (layoutId && typeof layoutId === 'object' && layoutId.id === 'mesh') {
    return separatorMeshLayout(layoutId.faces, canvasWidth, canvasHeight);
  }
  const layout = LAYOUTS[layoutId];
  if (!layout) return null;
  if (layout.faces) return separatorMeshLayout(layout.faces(), canvasWidth, canvasHeight);

  return {
    id: layout.id,
    name: layout.name,
    description: layout.description,
    rows: layout.rows,
    cols: layout.cols,
    cells: layout.cells(canvasWidth, canvasHeight),
  };
}

/**
 * Get all available layouts
 */
function getAllLayouts() {
  return Object.values(LAYOUTS).map((layout) => ({
    id: layout.id,
    name: layout.name,
    description: layout.description,
    rows: layout.rows,
    cols: layout.cols,
  }));
}

/**
 * Get layouts by category
 */
function getLayoutsByCategory(category) {
  const layouts = getAllLayouts();
  if (category === 'grid') {
    return layouts.filter((l) => l.id.startsWith('grid_'));
  } else if (category === 'asymmetric') {
    return layouts.filter((l) => l.id.startsWith('asymmetric_'));
  } else if (category === 'kaleidoscope') {
    return layouts.filter((l) => l.id.startsWith('caleidoscope_'));
  }
  return layouts;
}
