/**
 * LAYOUTS.JS - Predefined Collage Layouts
 * Defines grid and special arrangement patterns
 */

const LAYOUTS = {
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

/**
 * Get layout by ID
 */
function getLayout(layoutId, canvasWidth = 1920, canvasHeight = 1080) {
  const layout = LAYOUTS[layoutId];
  if (!layout) return null;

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
