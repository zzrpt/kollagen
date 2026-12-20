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
    rows: 3,
    cols: 3,
    cells: (width, height) => {
      const size = width / 3;
      return [
        { x: 0, y: 0, width: size, height: size },
        { x: size * 2, y: 0, width: size, height: size },
        { x: size, y: size, width: size, height: size },
        { x: 0, y: size * 2, width: size, height: size },
        { x: size * 2, y: size * 2, width: size, height: size },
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
  const faces = [];
  for (let col = 0; col < columns; col++) {
    const edge = (index, offset) => left + (right - left) * index / columns +
      (index > 0 && index < columns ? offset * tilt : 0);
    faces.push({ points: [
      { x: edge(col, -1), y: top },
      { x: edge(col + 1, -1), y: top },
      { x: edge(col + 1, 1), y: bottom },
      { x: edge(col, 1), y: bottom },
    ] });
  }
  return faces;
}

function presetCenteredFaces(count) {
  const boundary = value => {
    const position = ((value % 4) + 4) % 4;
    if (position < 1) return { x: position, y: 0 };
    if (position < 2) return { x: 1, y: position - 1 };
    if (position < 3) return { x: 3 - position, y: 1 };
    return { x: 0, y: 4 - position };
  };
  return Array.from({ length: count }, (_, owner) => {
    const start = 0.5 + owner * 4 / count;
    const end = 0.5 + (owner + 1) * 4 / count;
    const points = [{ x: 0.5, y: 0.5 }, boundary(start)];
    for (let corner = Math.floor(start) + 1; corner < end - 1e-8; corner++) {
      points.push(boundary(corner));
    }
    points.push(boundary(end));
    return { owner, points };
  });
}

function presetFaces(count, style) {
  if (style === 'centered') return presetCenteredFaces(count);
  let faces;
  if (style === 'focus' && count > 1) {
    const columns = count > 9 ? Math.ceil(Math.sqrt((count - 1) * 0.6)) : count > 5 ? 2 : 1;
    const rows = Math.ceil((count - 1) / columns);
    const focusWidth = count > 5 ? 0.55 : 0.65;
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

for (let count = 2; count <= 20; count++) {
  for (const style of count === 2
    ? ['balanced', 'stacked', 'focus', 'slanted']
    : count <= 9 ? ['balanced', 'stacked', 'focus', 'slanted', 'centered']
      : ['balanced', 'stacked', 'focus', 'slanted']) {
    const id = `preset_${count}_${style}`;
    const name = {
      balanced: 'Balanced', stacked: 'Turned', focus: 'In focus',
      slanted: 'Parallel', centered: 'Centered',
    }[style];
    LAYOUTS[id] = {
      id, name, count,
      description: `${name} arrangement for ${count} image${count === 1 ? '' : 's'}`,
      faces: () => presetFaces(count, style),
    };
  }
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
