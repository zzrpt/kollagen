const CANVAS_SIZE_PRESETS = {
  'square-edit': { width: 1200, height: 1200 },
  'mobile-edit-portrait': { width: 736, height: 1600, opposite: 'mobile-edit-landscape' },
  'mobile-edit-landscape': { width: 1600, height: 736, opposite: 'mobile-edit-portrait' },
  'a4-edit-portrait': { width: 1131, height: 1600, opposite: 'a4-edit-landscape' },
  'a4-edit-landscape': { width: 1600, height: 1131, opposite: 'a4-edit-portrait' },
  'square-hd': { width: 2000, height: 2000, legacy: true },
  'square-print': { width: 4000, height: 4000, legacy: true },
  'mobile-portrait': { width: 1206, height: 2622, opposite: 'mobile-landscape', legacy: true },
  'mobile-landscape': { width: 2622, height: 1206, opposite: 'mobile-portrait', legacy: true },
  'print-a4-landscape-300': { width: 3508, height: 2480, opposite: 'print-a4-300', legacy: true },
  'web-1920x1080': { width: 1920, height: 1080, legacy: true },
  'web-1280x720': { width: 1280, height: 720, legacy: true },
  'print-a4-300': { width: 2480, height: 3508, opposite: 'print-a4-landscape-300', legacy: true },
  'print-a3-300': { width: 3508, height: 4961, legacy: true },
  'insta-square': { width: 1080, height: 1080, legacy: true },
  'insta-story': { width: 1080, height: 1920, legacy: true },
};
const MAX_CUSTOM_DIMENSION = 8192;
const MAX_CUSTOM_AREA = 16777216;
const IMAGE_DOUBLE_CLICK_DELAY = 350;
const IMAGE_DOUBLE_CLICK_DISTANCE = 24;
const IMAGE_COLOR_PROPERTIES = Object.freeze(['brightness', 'contrast', 'saturation', 'hue', 'sharpness', 'opacity']);

function imageFilterValues(image) {
  return image?.filter ? { filter: image.filter, filterAmount: image.filterAmount } : {};
}

function defaultColorScope() {
  return { allImages: false, values: { brightness: 0, contrast: 0, saturation: 0, hue: 0, sharpness: 0, opacity: 100 } };
}

function insetImageCell(cell, width, height, border, imageGap) {
  const gap = imageGap / 2;
  const fitInsets = (size, start, end) => {
    const available = Math.max(0, size - Math.min(1, size));
    const total = start + end;
    const scale = total > available ? available / total : 1;
    return [start * scale, end * scale];
  };
  const [left, right] = fitInsets(
    cell.width, cell.x <= 1e-7 ? border : gap,
    cell.x + cell.width >= width - 1e-7 ? border : gap,
  );
  const [top, bottom] = fitInsets(
    cell.height, cell.y <= 1e-7 ? border : gap,
    cell.y + cell.height >= height - 1e-7 ? border : gap,
  );
  return {
    x: cell.x + left, y: cell.y + top,
    width: cell.width - left - right, height: cell.height - top - bottom,
  };
}

function isValidCustomSize(width, height) {
  return Number.isInteger(width) && Number.isInteger(height) &&
    width >= 1 && height >= 1 && width <= MAX_CUSTOM_DIMENSION &&
    height <= MAX_CUSTOM_DIMENSION && width * height <= MAX_CUSTOM_AREA;
}

function observeViewportChanges(callback) {
  window.addEventListener('resize', callback);
  window.addEventListener('scroll', callback, true);
  window.visualViewport?.addEventListener('resize', callback);
  window.visualViewport?.addEventListener('scroll', callback);
}

function canvasScreenMapping(canvas) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = rect.width / canvas.width;
  const scaleY = rect.height / canvas.height;
  return {
    rect, scaleX, scaleY,
    toCanvas: point => ({ x: (point.clientX - rect.left) / scaleX, y: (point.clientY - rect.top) / scaleY }),
    toClient: point => ({ x: rect.left + point.x * scaleX, y: rect.top + point.y * scaleY }),
    bounds: cell => ({
      left: rect.left + cell.x * scaleX, top: rect.top + cell.y * scaleY,
      width: cell.width * scaleX, height: cell.height * scaleY,
    }),
  };
}

function adjustImageColors(pixels, imageData) {
  const brightness = (100 + imageData.brightness) / 100;
  const contrast = (100 + imageData.contrast) / 100;
  const saturation = (100 + imageData.saturation) / 100;
  const angle = (imageData.hue ?? 0) * Math.PI / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const clamp = value => Math.max(0, Math.min(255, value));

  for (let i = 0; i < pixels.length; i += 4) {
    const r = clamp((clamp(pixels[i] * brightness) - 127.5) * contrast + 127.5);
    const g = clamp((clamp(pixels[i + 1] * brightness) - 127.5) * contrast + 127.5);
    const b = clamp((clamp(pixels[i + 2] * brightness) - 127.5) * contrast + 127.5);
    const gray = 0.213 * r + 0.715 * g + 0.072 * b;
    const red = clamp(gray + (r - gray) * saturation);
    const green = clamp(gray + (g - gray) * saturation);
    const blue = clamp(gray + (b - gray) * saturation);
    pixels[i] = (.213 + .787 * cos - .213 * sin) * red +
      (.715 - .715 * cos - .715 * sin) * green + (.072 - .072 * cos + .928 * sin) * blue;
    pixels[i + 1] = (.213 - .213 * cos + .143 * sin) * red +
      (.715 + .285 * cos + .140 * sin) * green + (.072 - .072 * cos - .283 * sin) * blue;
    pixels[i + 2] = (.213 - .213 * cos - .787 * sin) * red +
      (.715 - .715 * cos + .715 * sin) * green + (.072 + .928 * cos + .072 * sin) * blue;
  }
}

function sharpenImageData(image, amount) {
  if (!amount) return;
  const { data, width, height } = image;
  const source = new Uint8ClampedArray(data);
  const strength = amount * 3 / 100;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      if (!source[i + 3]) continue;
      const left = (y * width + Math.max(0, x - 1)) * 4;
      const right = (y * width + Math.min(width - 1, x + 1)) * 4;
      const top = (Math.max(0, y - 1) * width + x) * 4;
      const bottom = (Math.min(height - 1, y + 1) * width + x) * 4;
      for (let channel = 0; channel < 3; channel++) {
        const center = source[i + channel];
        const difference = (center - source[left + channel]) * source[left + 3] +
          (center - source[right + channel]) * source[right + 3] +
          (center - source[top + channel]) * source[top + 3] +
          (center - source[bottom + channel]) * source[bottom + 3];
        data[i + channel] = center + strength * difference / 1020;
      }
    }
  }
}

function drawArtworkOutput(target, source, matte = null) {
  const ctx = target.getContext('2d');
  if (!ctx) throw new Error('Could not allocate the output canvas.');
  ctx.clearRect(0, 0, target.width, target.height);
  if (matte) {
    ctx.fillStyle = matte === 'transparent' ? '#ffffff' : matte;
    ctx.fillRect(0, 0, target.width, target.height);
  }
  ctx.drawImage(source, 0, 0, target.width, target.height);
}

function roundedRectanglePath(ctx, x, y, width, height, radius) {
  const r = Math.min(Math.max(0, radius), width / 2, height / 2);
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, width, height, r);
  } else if (r === 0) {
    ctx.rect(x, y, width, height);
  } else {
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + width, y, x + width, y + height, r);
    ctx.arcTo(x + width, y + height, x, y + height, r);
    ctx.arcTo(x, y + height, x, y, r);
    ctx.arcTo(x, y, x + width, y, r);
    ctx.closePath();
  }
}

function outerShapeRadii(width, height, roundness) {
  const progress = Math.max(0, Math.min(100, roundness)) / 50;
  const radius = Math.min(width, height) / 2;
  if (progress <= 1) return { rx: radius * progress, ry: radius * progress };
  return {
    rx: radius + (width / 2 - radius) * (progress - 1),
    ry: radius + (height / 2 - radius) * (progress - 1),
  };
}

function outerShapeContains(width, height, roundness, x, y) {
  if (x < 0 || y < 0 || x > width || y > height) return false;
  if (!roundness) return true;
  const { rx, ry } = outerShapeRadii(width, height, roundness);
  const cx = Math.max(rx, Math.min(width - rx, x));
  const cy = Math.max(ry, Math.min(height - ry, y));
  return ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1 + 1e-12;
}

function outerShapePath(ctx, width, height, roundness) {
  if (!roundness) {
    ctx.rect(0, 0, width, height);
    return;
  }
  const { rx, ry } = outerShapeRadii(width, height, roundness);
  ctx.moveTo(rx, 0);
  ctx.lineTo(width - rx, 0);
  ctx.ellipse(width - rx, ry, rx, ry, 0, -Math.PI / 2, 0);
  ctx.lineTo(width, height - ry);
  ctx.ellipse(width - rx, height - ry, rx, ry, 0, 0, Math.PI / 2);
  ctx.lineTo(rx, height);
  ctx.ellipse(rx, height - ry, rx, ry, 0, Math.PI / 2, Math.PI);
  ctx.lineTo(0, ry);
  ctx.ellipse(rx, ry, rx, ry, 0, Math.PI, Math.PI * 1.5);
  ctx.closePath();
}

function outerShapeMask(width, height, roundness, box) {
  if (!roundness) return '';
  const commands = [];
  const point = (x, y) => `${x - box.x} ${y - box.y}`;
  outerShapePath({
    moveTo: (x, y) => commands.push(`M ${point(x, y)}`),
    lineTo: (x, y) => commands.push(`L ${point(x, y)}`),
    ellipse: (x, y, rx, ry, rotation, start, end) => commands.push(
      `A ${rx} ${ry} 0 0 1 ${point(x + rx * Math.cos(end), y + ry * Math.sin(end))}`),
    closePath: () => commands.push('Z'),
  }, width, height, roundness);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${box.width}" height="${box.height}" viewBox="0 0 ${box.width} ${box.height}"><path fill="white" d="${commands.join(' ')}"/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

function clipSlicePolygon(points, lines) {
  let polygon = points;
  for (const line of lines) {
    const output = [];
    const side = point => line.dx * (point.y - line.y) - line.dy * (point.x - line.x);
    for (let i = 0; i < polygon.length; i++) {
      const a = polygon[i];
      const b = polygon[(i + 1) % polygon.length];
      const da = side(a);
      const db = side(b);
      if (da >= 0) output.push(a);
      if ((da < 0 && db > 0) || (da > 0 && db < 0)) {
        const t = da / (da - db);
        output.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
      }
    }
    polygon = output;
    if (!polygon.length) break;
  }
  return polygon.filter((point, index) => Math.hypot(
    point.x - polygon[(index + polygon.length - 1) % polygon.length].x,
    point.y - polygon[(index + polygon.length - 1) % polygon.length].y,
  ) >= 1e-6);
}

function sliceInsetLines(points, inset) {
  return points.map((a, index) => {
    const b = points[(index + 1) % points.length];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const length = Math.hypot(dx, dy);
    return { x: a.x - dy * inset / length, y: a.y + dx * inset / length, dx, dy };
  });
}

let sliceOuterBoundary = null;

function sliceOuterLines(width, height, roundness, border) {
  const key = `${width}:${height}:${roundness}:${border}`;
  if (sliceOuterBoundary?.key === key) return sliceOuterBoundary.lines;
  const points = [];
  const add = (x, y) => {
    const previous = points[points.length - 1];
    if (!previous || Math.hypot(x - previous.x, y - previous.y) > 1e-6) points.push({ x, y });
  };
  outerShapePath({
    moveTo: add, lineTo: add, closePath() {},
    ellipse(x, y, rx, ry, rotation, start, end) {
      // Keep the curved boundary within 0.15 document pixels at export resolution.
      const count = Math.ceil((end - start) / Math.sqrt(8 * 0.15 / Math.max(rx, ry)));
      for (let i = 0; i <= count; i++) {
        const angle = start + (end - start) * i / count;
        add(x + rx * Math.cos(angle), y + ry * Math.sin(angle));
      }
    },
  }, width, height, roundness);
  if (Math.hypot(points[0].x - points[points.length - 1].x,
    points[0].y - points[points.length - 1].y) <= 1e-6) points.pop();
  const lines = sliceInsetLines(points, border);
  sliceOuterBoundary = { key, lines };
  return lines;
}

function roundedConvexSlice(ctx, points, radius) {
  const inset = value => clipSlicePolygon(points, sliceInsetLines(points, value));
  const valid = polygon => polygon.length >= 3 && separatorArea(polygon) > 1e-6;
  let centers = inset(radius);
  if (!valid(centers)) {
    let low = 0;
    let high = radius;
    centers = points;
    for (let i = 0; i < 20; i++) {
      const middle = (low + high) / 2;
      const candidate = inset(middle);
      if (valid(candidate)) {
        low = middle;
        centers = candidate;
      } else high = middle;
    }
    radius = low;
  }
  // Inset then expand with circular joins: short curve segments cannot shrink all corner radii.
  centers.forEach((point, index) => {
    const previous = centers[(index + centers.length - 1) % centers.length];
    const next = centers[(index + 1) % centers.length];
    const ax = point.x - previous.x;
    const ay = point.y - previous.y;
    const bx = next.x - point.x;
    const by = next.y - point.y;
    const start = Math.atan2(previous.x - point.x, point.y - previous.y);
    // A nearly collinear edge must not turn a rounding error into a full-circle arc.
    const sweep = Math.max(0, Math.atan2(ax * by - ay * bx, ax * bx + ay * by));
    const x = point.x + radius * Math.cos(start);
    const y = point.y + radius * Math.sin(start);
    if (!index) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
    ctx.arc(point.x, point.y, radius, start, start + sweep);
  });
  ctx.closePath();
}

function roundedMeshOutline(ctx, outline, width, height, border, gap, radius, roundness = 0, outerBorder = border) {
  const points = outline.filter((point, index) => {
    const previous = outline[(index + outline.length - 1) % outline.length];
    const next = outline[(index + 1) % outline.length];
    return Math.abs(separatorCross(previous, point, next)) > SEPARATOR_EPSILON;
  }).map(point => ({ x: point.x * width, y: point.y * height }));
  if (points.length < 3) return;

  const lines = points.map((a, index) => {
    const b = points[(index + 1) % points.length];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const length = Math.hypot(dx, dy);
    const boundary = (Math.abs(a.x) < 1e-6 && Math.abs(b.x) < 1e-6) ||
      (Math.abs(a.y) < 1e-6 && Math.abs(b.y) < 1e-6) ||
      (Math.abs(a.x - width) < 1e-6 && Math.abs(b.x - width) < 1e-6) ||
      (Math.abs(a.y - height) < 1e-6 && Math.abs(b.y - height) < 1e-6);
    const inset = boundary ? border : gap / 2;
    return { x: a.x - dy * inset / length, y: a.y + dx * inset / length, dx, dy };
  });
  const area = separatorArea(points);
  let inset;
  if (area > 0 && separatorConvexDeficit(points, area) <= 1e-6) {
    inset = clipSlicePolygon(points, lines);
  } else {
    inset = lines.map((line, index) => {
      const previous = lines[(index + lines.length - 1) % lines.length];
      const cross = previous.dx * line.dy - previous.dy * line.dx;
      const t = ((line.x - previous.x) * line.dy - (line.y - previous.y) * line.dx) / cross;
      return { x: previous.x + t * previous.dx, y: previous.y + t * previous.dy };
    });
  }
  if (inset.length < 3) return;
  if (inset.some(point => !Number.isFinite(point.x) || !Number.isFinite(point.y)) ||
      separatorArea(inset) * area <= 0 ||
      inset.some((point, index) => Math.hypot(
        inset[(index + 1) % inset.length].x - point.x,
        inset[(index + 1) % inset.length].y - point.y,
      ) < 1e-6) ||
      (area > 0 && inset.some(point => !separatorContains(points, point)))) return;

  if (roundness > 0 && area > 0) {
    inset = clipSlicePolygon(inset, sliceOuterLines(width, height, roundness, outerBorder));
    if (inset.length < 3 || separatorArea(inset) <= 1e-6) return;
    if (separatorConvexDeficit(inset, separatorArea(inset)) <= 1e-6) {
      roundedConvexSlice(ctx, inset, radius);
      return;
    }
  }

  const tangents = inset.map((point, index) => {
    const previous = inset[(index + inset.length - 1) % inset.length];
    const next = inset[(index + 1) % inset.length];
    const ax = previous.x - point.x;
    const ay = previous.y - point.y;
    const bx = next.x - point.x;
    const by = next.y - point.y;
    const length = Math.hypot(ax, ay) * Math.hypot(bx, by);
    const cosine = Math.max(-1, Math.min(1, (ax * bx + ay * by) / length));
    return radius * Math.sqrt((1 + cosine) / Math.max(1e-12, 1 - cosine));
  });
  let scale = 1;
  inset.forEach((point, index) => {
    const next = inset[(index + 1) % inset.length];
    const total = tangents[index] + tangents[(index + 1) % inset.length];
    if (total > 0) scale = Math.min(scale, Math.hypot(next.x - point.x, next.y - point.y) / total);
  });
  const first = inset[0];
  const previous = inset[inset.length - 1];
  const distance = Math.hypot(previous.x - first.x, previous.y - first.y);
  const offset = tangents[0] * scale / distance;
  ctx.moveTo(first.x + (previous.x - first.x) * offset, first.y + (previous.y - first.y) * offset);
  inset.forEach((point, index) => {
    const next = inset[(index + 1) % inset.length];
    ctx.arcTo(point.x, point.y, next.x, next.y, radius * scale);
  });
  ctx.closePath();
}

/**
 * CANVAS.JS - Collage Canvas Controller
 * Handles canvas rendering, image placement, and editing
 */

function defaultCollageSettings() {
  return {
    borderWidth: 15,
    borderColor: '#ffffff',
    imageGap: 15,
    linkSpacing: true,
    cornerRadius: 0,
    outerRoundness: 0,
    backgroundColor: '#000000',
    canvasSize: 'square-edit',
    canvasOrientation: null,
    customWidth: 1200,
    customHeight: 1200,
  };
}

class CollageCanvas {
  constructor(canvasElement) {
    this.canvasElement = canvasElement;
    this.ctx = canvasElement.getContext('2d');
    this.images = [];
    this.mode = 'collage';
    this.kaleidoscope = null;
    this.colorScope = { ...defaultColorScope(), allImages: true };
    this.filterAll = true;
    this.layout = null;
    this.settings = defaultCollageSettings();
    this.showGrid = false;
    this.snapToGrid = true;
    this.projectVersion = 0;
    this.selectedImageIndex = null;
    
    this.setupCanvasDimensions();
    this.setupEventListeners();
  }

  /**
   * Setup canvas dimensions based on preset
   */
  setupCanvasDimensions() {
    const size = this.settings.canvasSize === 'custom'
      ? { width: this.settings.customWidth, height: this.settings.customHeight }
      : CANVAS_SIZE_PRESETS[this.settings.canvasSize] || CANVAS_SIZE_PRESETS['square-hd'];
    let { width, height } = size;
    if ((this.settings.canvasOrientation === 'landscape' && width < height) ||
        (this.settings.canvasOrientation === 'portrait' && width > height)) {
      [width, height] = [height, width];
    }
    this.canvasElement.width = width;
    this.canvasElement.height = height;
  }

  setCanvasSize(settings) {
    const previousSettings = { ...this.settings };
    Object.assign(this.settings, settings);
    try {
      this.setupCanvasDimensions();
      this.ctx.getImageData(0, 0, 1, 1);
    } catch (error) {
      this.settings = previousSettings;
      this.setupCanvasDimensions();
      this.render();
      throw error;
    }
    if (this.layout?.id) {
      this.layout = getLayout(['custom', 'mesh'].includes(this.layout.id) ? this.layout : this.layout.id, this.canvasElement.width, this.canvasElement.height);
    }
    this.render();
    this.onChange?.();
  }

  /**
   * Setup canvas event listeners for interactivity
   */
  setupEventListeners() {
    this.canvasElement.addEventListener('click', (e) => this.handleCanvasClick(e));
    this.canvasElement.addEventListener('pointerdown', e => {
      if (e.isPrimary === false) {
        this.lastImageClick = null;
        this.imageClickPointer = null;
        return;
      }
      this.imageClickPointer = { id: e.pointerId, type: e.pointerType, x: e.clientX, y: e.clientY };
    });
    this.canvasElement.addEventListener('pointermove', (e) => {
      if (this.viewport?.panMode) return;
      if (this.imageClickPointer && this.imageClickPointer.id === e.pointerId &&
          Math.hypot(e.clientX - this.imageClickPointer.x, e.clientY - this.imageClickPointer.y) > 10) {
        this.lastImageClick = null;
      }
      if (this.transformActive || this.resizeActive || e.pointerType === 'touch' || e.buttons) return;
      if (this.lastImageClick && e.timeStamp - this.lastImageClick.time < IMAGE_DOUBLE_CLICK_DELAY) return;
      this.separatorEditor?.hover(e);
    });
    this.canvasElement.addEventListener('pointercancel', () => {
      this.lastImageClick = null;
      this.imageClickPointer = null;
    });
    this.canvasElement.addEventListener('keydown', (e) => this.handleCanvasKeydown(e));
    const updateControlsPosition = () => {
      this.viewport?.refresh();
      this.updateControlsPosition();
    };
    observeViewportChanges(updateControlsPosition);
    if (typeof ResizeObserver !== 'undefined') {
      this.canvasResizeObserver = new ResizeObserver(updateControlsPosition);
      this.canvasResizeObserver.observe(this.canvasElement);
    }
  }

  getCanvasPoint(e) {
    return canvasScreenMapping(this.canvasElement).toCanvas(e);
  }

  containsCanvasPoint(event) {
    const point = this.getCanvasPoint(event);
    return outerShapeContains(this.canvasElement.width, this.canvasElement.height,
      this.settings.outerRoundness, point.x, point.y);
  }

  updateControlsPosition() {
    if (document.getElementById('floating-menu')?.getAttribute('aria-hidden') === 'false') {
      this.positionImageControls();
    }
  }

  /**
   * Handle canvas click for image selection
   */
  handleCanvasClick(e) {
    if (this.mode === 'kaleidoscope') return;
    if (this.transformActive || this.resizeActive) return;
    if (this.separatorEditor?.selectAt(e)) {
      this.lastImageClick = null;
      return;
    }
    const { x, y } = this.getCanvasPoint(e);

    const imageIndex = this.getImageAtPoint(x, y);
    if (imageIndex !== null && imageIndex < this.images.length) {
      const pointerType = e.pointerType || this.imageClickPointer?.type || 'mouse';
      const previous = this.lastImageClick;
      if (previous && previous.index === imageIndex && previous.type === pointerType &&
          e.timeStamp - previous.time >= 0 && e.timeStamp - previous.time <= IMAGE_DOUBLE_CLICK_DELAY &&
          Math.hypot(e.clientX - previous.x, e.clientY - previous.y) <= IMAGE_DOUBLE_CLICK_DISTANCE &&
          this.onCropRequest) {
        this.lastImageClick = null;
        e.preventDefault();
        e.stopImmediatePropagation();
        this.onCropRequest(imageIndex);
        return;
      }
      this.lastImageClick = { index: imageIndex, type: pointerType, time: e.timeStamp, x: e.clientX, y: e.clientY };
      this.selectImage(imageIndex);
      this.updateFloatingMenu(imageIndex);
    } else if (imageIndex !== null) {
      this.lastImageClick = null;
      this.hideFloatingMenu();
      this.canvasElement.dispatchEvent(new CustomEvent('emptycellclick', { detail: { index: imageIndex } }));
    } else {
      this.lastImageClick = null;
      this.hideFloatingMenu();
    }
  }

  handleCanvasKeydown(e) {
    if (this.mode === 'kaleidoscope') return;
    if (this.transformActive || this.resizeActive || !this.images.length) return;
    if (['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown'].includes(e.key)) {
      e.preventDefault();
      const direction = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1;
      const index = this.selectedImageIndex === null
        ? 0
        : Math.max(0, Math.min(this.images.length - 1, this.selectedImageIndex + direction));
      this.selectImage(index);
      this.updateFloatingMenu(index);
    } else if ((e.key === 'Enter' || e.key === ' ') && this.selectedImageIndex !== null) {
      e.preventDefault();
      this.updateFloatingMenu(this.selectedImageIndex);
      document.querySelector('#floating-menu [data-action="crop"]')?.focus();
    }
  }

  /**
   * Get image index at given canvas coordinates
   */
  getImageAtPoint(x, y) {
    if (this.mode === 'kaleidoscope') return null;
    if (!this.layout || !outerShapeContains(this.canvasElement.width, this.canvasElement.height,
      this.settings.outerRoundness, x, y)) return null;

    if (this.layout.id === 'mesh') {
      const point = { x: x / this.canvasElement.width, y: y / this.canvasElement.height };
      return this.layout.faces.find(face => separatorContains(face.points, point))?.owner ?? null;
    }

    for (let i = 0; i < this.layout.cells.length; i++) {
      const cell = this.layout.cells[i];
      if (x >= cell.x && x <= cell.x + cell.width &&
          y >= cell.y && y <= cell.y + cell.height) {
        return i;
      }
    }
    return null;
  }

  positionImageControls() {
    const menu = document.getElementById('floating-menu');
    const panel = menu?.querySelector('.image-control-panel');
    const index = Number(menu?.dataset.selectedImage);
    if (!panel || !Number.isInteger(index) || !this.layout?.cells[index]) return;
    if (window.innerWidth <= 768) {
      for (const property of ['left', 'top', 'maxWidth', 'maxHeight']) panel.style[property] = '';
      return;
    }
    const viewport = window.visualViewport;
    const width = viewport?.width ?? window.innerWidth;
    const height = viewport?.height ?? window.innerHeight;
    const left = viewport?.offsetLeft ?? 0;
    const top = viewport?.offsetTop ?? 0;
    panel.style.maxWidth = `${Math.max(1, width - 24)}px`;
    panel.style.maxHeight = `${Math.max(1, height - 24)}px`;
    const panelRect = panel.getBoundingClientRect();
    const cell = canvasScreenMapping(this.canvasElement).bounds(this.getInnerCell(this.layout.cells[index]));
    const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
    const gap = 12;
    // Prefer the space outside the photo so the toolbar never hides what is being edited.
    const above = cell.top - gap - panelRect.height;
    const below = cell.top + cell.height + gap;
    const dock = document.getElementById('dock')?.getBoundingClientRect();
    const floor = Math.min(top + height, dock?.height ? dock.top : Infinity) - gap - panelRect.height;
    const y = above >= top + gap ? above : below <= floor ? below : cell.top + gap;
    panel.style.left = `${clamp(cell.left + cell.width / 2, left + panelRect.width / 2 + gap, left + width - panelRect.width / 2 - gap)}px`;
    panel.style.top = `${clamp(y, top + gap, Math.max(top + gap, floor))}px`;
  }

  toggleImageMore(open) {
    const button = document.getElementById('image-more-btn');
    const list = document.getElementById('image-more');
    if (!button || !list) return;
    button.setAttribute('aria-expanded', String(open));
    list.hidden = !open;
    if (open) list.querySelector('button:not([hidden])')?.focus();
  }

  updateFloatingMenu(imageIndex) {
    const menu = document.getElementById('floating-menu');
    if (!menu) return;

    if (imageIndex !== null && imageIndex >= 0 && imageIndex < this.images.length && this.layout?.cells[imageIndex]) {
      this.separatorEditor?.hide();
      menu.setAttribute('aria-hidden', 'false');
      menu.dataset.selectedImage = imageIndex;
      menu.querySelectorAll('[data-merge-direction]').forEach(button => {
        button.hidden = !this.getMergePlan(imageIndex, button.dataset.mergeDirection);
      });
      const split = menu.querySelector('[data-action="split"]');
      if (split) split.hidden = !this.canSplitImage(imageIndex);
      this.toggleImageMore(false);
      const more = document.getElementById('image-more-btn');
      if (more) more.hidden = !menu.querySelector('#image-more button:not([hidden])');
      this.positionImageControls();
    } else {
      this.hideFloatingMenu();
    }
  }

  /**
   * Hide floating menu
   */
  hideFloatingMenu() {
    const menu = document.getElementById('floating-menu');
    if (menu) menu.setAttribute('aria-hidden', 'true');
  }

  /**
   * Select an image
   */
  selectImage(imageIndex) {
    this.selectedImageIndex = imageIndex;
    this.render();
  }

  /**
   * Add image to collage
   */
  static createImageData(imageUrl) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = async () => {
        try {
          // Finish decoding before the first canvas draw can block on it.
          if (typeof img.decode === 'function') await img.decode();
        } catch (error) {
          reject(error);
          return;
        }
        resolve({
          src: imageUrl,
          img,
          rotation: 0,
          flip: { x: 1, y: 1 },
          zoom: 100,
          panX: 0,
          panY: 0,
          brightness: 0,
          contrast: 0,
          saturation: 0,
          hue: 0,
          sharpness: 0,
          opacity: 100,
        });
      };
      img.onerror = () => {
        reject(new Error('The image could not be decoded.'));
      };
      img.src = imageUrl;
    });
  }

  async addImage(imageUrl, targetIndex = null) {
    const projectVersion = this.projectVersion;
    const image = await CollageCanvas.createImageData(imageUrl);
    if (this.projectVersion !== projectVersion) throw new Error('The collage was replaced while the image was loading.');
    this.addPreparedImages([image], targetIndex);
  }

  addPreparedImages(images, targetIndex = null) {
    const staged = Object.create(this);
    staged.images = this.images.slice();
    for (const image of images) staged.insertPreparedImage(image, targetIndex);
    const previous = { images: this.images, layout: this.layout };
    try {
      this.images = staged.images;
      this.layout = staged.layout;
      this.render();
    } catch (error) {
      this.images = previous.images;
      this.layout = previous.layout;
      this.render();
      throw error;
    }
    this.onChange?.();
  }

  insertPreparedImage(image, targetIndex) {
    if (this.images.length >= 20) throw new Error('You can import at most 20 images.');
    const nextLayout = this.layout?.id === 'mesh' && this.images.length < this.layout.cells.length
      ? Number.isInteger(targetIndex) && targetIndex >= this.images.length && targetIndex < this.layout.cells.length
        ? separatorMeshLayout(this.layout.faces.map(face => ({
          ...face,
          owner: face.owner === targetIndex ? this.images.length :
            face.owner === this.images.length ? targetIndex : face.owner,
        })), this.canvasElement.width, this.canvasElement.height)
        : this.layout
      : ['custom', 'mesh'].includes(this.layout?.id) && this.images.length
        ? this.layoutWithAddedImage()
        : null;
    this.images.push({
      ...image,
      ...(this.colorScope?.allImages ? this.colorScope.values : {}),
      ...(this.filterAll ? imageFilterValues(this.images[0]) : {}),
    });
    if (nextLayout) this.layout = nextLayout;
    else this.fitLayoutToImages();
  }

  fitLayoutToImages() {
    if (!this.layout || !this.images.length) return;
    if (this.images.length > 20) {
      this.layout = layoutForImageCount(this.images.length, this.canvasElement.width, this.canvasElement.height);
      return;
    }
    const layoutId = getLayoutIdForImageCount(this.images.length);
    if (this.layout.id !== layoutId || this.layout.cells.length !== this.images.length) {
      this.layout = getLayout(layoutId, this.canvasElement.width, this.canvasElement.height);
    }
  }

  getEditableLayout() {
    if (!this.layout || this.images.length !== this.layout.cells.length) return null;
    if (this.editableLayoutSource !== this.layout) {
      this.editableLayoutCache = makeEditableLayout(this.layout, this.canvasElement.width, this.canvasElement.height);
      this.editableLayoutSource = this.layout;
    }
    return this.editableLayoutCache;
  }

  getMergePlan(imageIndex, direction) {
    if (this.layout?.id === 'mesh') {
      if (!['left', 'right', 'up', 'down'].includes(direction)) return null;
      const { faces } = this.layout;
      const graph = separatorGraph(faces);
      const targets = new Set();
      for (const edge of graph.edges) {
        const faceIndex = edge.adjacent.find(index => faces[index].owner === imageIndex);
        const other = edge.adjacent.find(index => faces[index].owner !== imageIndex);
        if (faceIndex === undefined || other === undefined) continue;
        const points = faces[faceIndex].points;
        const midpoint = separatorPointAt(edge, 0.5);
        const boundary = points.findIndex((point, index) =>
          separatorPointOnSegment(midpoint, point, points[(index + 1) % points.length]));
        if (boundary < 0) continue;
        const from = points[boundary];
        const to = points[(boundary + 1) % points.length];
        const dx = (to.x - from.x) * this.canvasElement.width;
        const dy = (to.y - from.y) * this.canvasElement.height;
        const edgeDirection = Math.abs(dy) >= Math.abs(dx)
          ? (dy > 0 ? 'right' : 'left') : (dx > 0 ? 'up' : 'down');
        if (edgeDirection === direction && faces[other].owner < this.images.length) targets.add(faces[other].owner);
      }
      if (!targets.size || !separatorUnionIsConvex(faces.filter(face =>
        face.owner === imageIndex || targets.has(face.owner)))) return null;
      return { layout: this.layout, targets: [...targets] };
    }
    const layout = this.getEditableLayout();
    const source = layout?.regions[imageIndex];
    if (!source || !['left', 'right', 'up', 'down'].includes(direction)) return null;
    const horizontal = direction === 'left' || direction === 'right';
    const forward = direction === 'right' || direction === 'down';
    const axis = horizontal ? 'x' : 'y';
    const size = horizontal ? 'width' : 'height';
    const cross = horizontal ? 'y' : 'x';
    const crossSize = horizontal ? 'height' : 'width';
    const edge = source[axis] + (forward ? source[size] : 0);
    const adjacent = layout.regions.map((region, index) => ({ region, index })).filter(({ region, index }) =>
      index !== imageIndex &&
      Math.abs(region[axis] + (forward ? 0 : region[size]) - edge) < LAYOUT_EPSILON &&
      region[cross] < source[cross] + source[crossSize] - LAYOUT_EPSILON &&
      region[cross] + region[crossSize] > source[cross] + LAYOUT_EPSILON);
    if (!adjacent.length) return null;
    const farEdge = adjacent[0].region[axis] + (forward ? adjacent[0].region[size] : 0);
    if (adjacent.some(({ region }) =>
      Math.abs(region[axis] + (forward ? region[size] : 0) - farEdge) >= LAYOUT_EPSILON ||
      region[cross] < source[cross] - LAYOUT_EPSILON ||
      region[cross] + region[crossSize] > source[cross] + source[crossSize] + LAYOUT_EPSILON) ||
      Math.abs(adjacent.reduce((sum, item) => sum + item.region[crossSize], 0) - source[crossSize]) >= LAYOUT_EPSILON) {
      return null;
    }
    const merged = {
      ...source,
      [axis]: forward ? source[axis] : farEdge,
      [size]: Math.abs(farEdge - (forward ? source[axis] : source[axis] + source[size])),
      parts: source.parts.concat(...adjacent.map(item => item.region.parts)),
    };
    return { layout, merged, targets: adjacent.map(item => item.index) };
  }

  mergeImage(imageIndex, direction) {
    const plan = this.getMergePlan(imageIndex, direction);
    if (!plan) return 0;
    const removed = new Set(plan.targets);
    if (plan.layout.id === 'mesh') {
      const shift = owner => owner - plan.targets.filter(index => index < owner).length;
      const faces = plan.layout.faces.map(face => ({
        ...face, owner: shift(removed.has(face.owner) ? imageIndex : face.owner),
      }));
      const nextLayout = separatorMeshLayout(faces, this.canvasElement.width, this.canvasElement.height);
      this.images = this.images.filter((_, index) => !removed.has(index));
      this.selectedImageIndex = shift(imageIndex);
      this.layout = nextLayout;
      this.render();
      this.onChange?.();
      return plan.targets.length;
    }
    const regions = plan.layout.regions.map((region, index) => index === imageIndex ? plan.merged : region)
      .filter((_, index) => !removed.has(index));
    const nextLayout = customLayout(regions, this.canvasElement.width, this.canvasElement.height);
    this.images = this.images.filter((_, index) => !removed.has(index));
    this.selectedImageIndex = imageIndex - plan.targets.filter(index => index < imageIndex).length;
    this.layout = nextLayout;
    this.render();
    this.onChange?.();
    return plan.targets.length;
  }

  canSplitImage(imageIndex) {
    if (this.layout?.id === 'mesh') {
      const parts = this.layout.faces.filter(face => face.owner === imageIndex);
      return parts.length > 1 && parts.every(face => separatorUnionIsConvex([face]));
    }
    return (this.getEditableLayout()?.regions[imageIndex]?.parts.length || 0) > 1;
  }

  splitImage(imageIndex) {
    if (this.layout?.id === 'mesh') {
      const parts = this.layout.faces.filter(face => face.owner === imageIndex);
      if (parts.length < 2 || !parts.every(face => separatorUnionIsConvex([face]))) return 0;
      let next = imageIndex;
      const faces = this.layout.faces.map(face => ({
        ...face,
        owner: face.owner === imageIndex ? next++ :
          face.owner > imageIndex ? face.owner + parts.length - 1 : face.owner,
      }));
      const layout = separatorMeshLayout(faces, this.canvasElement.width, this.canvasElement.height);
      const image = this.images[imageIndex];
      this.images.splice(imageIndex, 1, ...parts.map((_, index) =>
        index ? { ...image, flip: { ...image.flip } } : image));
      this.layout = layout;
      this.selectedImageIndex = imageIndex;
      this.render();
      this.onChange?.();
      return parts.length;
    }
    const layout = this.getEditableLayout();
    const region = layout?.regions[imageIndex];
    if (!region || region.parts.length < 2) return 0;
    const parts = [...region.parts].sort((a, b) => a.y - b.y || a.x - b.x);
    const regions = layout.regions.slice();
    regions.splice(imageIndex, 1, ...parts.map(part => ({ ...part, parts: [{ ...part }] })));
    const nextLayout = customLayout(regions, this.canvasElement.width, this.canvasElement.height);
    const image = this.images[imageIndex];
    const copies = parts.map((_, index) => index ? { ...image, flip: { ...image.flip } } : image);
    this.images.splice(imageIndex, 1, ...copies);
    this.layout = nextLayout;
    this.selectedImageIndex = imageIndex;
    this.render();
    this.onChange?.();
    return parts.length;
  }

  addEmptySection(imageIndex, direction) {
    if (this.images.length >= 20) throw new Error('You can import at most 20 images.');
    if (!this.images[imageIndex] || !['right', 'up'].includes(direction)) {
      throw new Error('The selected section cannot be split.');
    }
    const { width, height } = this.canvasElement;
    const mesh = separatorMeshFromLayout(this.layout, width, height);
    const selected = mesh.faces.filter(face => face.owner === imageIndex);
    const axis = direction === 'right' ? 'x' : 'y';
    const values = selected.flatMap(face => face.points.map(point => point[axis]));
    let low = Math.min(...values);
    let high = Math.max(...values);
    const target = selected.reduce((sum, face) => sum + separatorArea(face.points), 0) / 2;
    const clip = (points, cut, lower) => clipArrangementPolygon(points,
      axis === 'x' ? (lower ? -1 : 1) : 0,
      axis === 'y' ? (lower ? -1 : 1) : 0,
      lower ? cut : -cut);
    let cut;
    for (let step = 0; step < 48; step++) {
      cut = (low + high) / 2;
      const area = selected.reduce((sum, face) => sum + Math.abs(separatorArea(clip(face.points, cut, true))), 0);
      if (Math.abs(area - target) < 1e-12) break;
      if (area < target) low = cut;
      else high = cut;
    }
    const emptyIndex = mesh.cells.length;
    const faces = mesh.faces.flatMap(face => {
      if (face.owner !== imageIndex) return [face];
      return [true, false].map(lower => ({
        owner: lower === (direction === 'up') ? emptyIndex : imageIndex,
        points: clip(face.points, cut, lower),
      })).filter(part => part.points.length >= 3 && separatorArea(part.points) > SEPARATOR_EPSILON);
    });
    const layout = separatorMeshLayout(faces, width, height);
    const previous = this.layout;
    try {
      this.layout = layout;
      this.render();
    } catch (error) {
      this.layout = previous;
      this.render();
      throw error;
    }
    this.onChange?.();
    return emptyIndex;
  }

  layoutWithAddedImage() {
    if (this.layout?.id === 'mesh') {
      const horizontal = this.canvasElement.width >= this.canvasElement.height;
      const scale = this.images.length / (this.images.length + 1);
      const faces = this.layout.faces.map(face => ({
        ...face,
        points: face.points.map(point => ({
          x: horizontal ? point.x * scale : point.x,
          y: horizontal ? point.y : point.y * scale,
        })),
      }));
      faces.push({
        owner: this.images.length,
        points: horizontal
          ? [{ x: scale, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: scale, y: 1 }]
          : [{ x: 0, y: scale }, { x: 1, y: scale }, { x: 1, y: 1 }, { x: 0, y: 1 }],
      });
      return separatorMeshLayout(faces, this.canvasElement.width, this.canvasElement.height);
    }
    const layout = this.getEditableLayout();
    if (!layout) throw new Error('The current arrangement cannot be extended.');
    const xs = new Set(layout.regions.flatMap(region => [region.x, region.x + region.width]));
    const ys = new Set(layout.regions.flatMap(region => [region.y, region.y + region.height]));
    const horizontal = xs.size <= ys.size;
    const axis = horizontal ? 'x' : 'y';
    const size = horizontal ? 'width' : 'height';
    const scale = this.images.length / (this.images.length + 1);
    const scaled = rect => ({ ...rect, [axis]: rect[axis] * scale, [size]: rect[size] * scale });
    const regions = layout.regions.map(region => ({
      ...scaled(region), parts: region.parts.map(scaled),
    }));
    const rect = horizontal
      ? { x: scale, y: 0, width: 1 - scale, height: 1 }
      : { x: 0, y: scale, width: 1, height: 1 - scale };
    regions.push({ ...rect, parts: [{ ...rect }] });
    return customLayout(regions, this.canvasElement.width, this.canvasElement.height);
  }

  getRemovalLayout(imageIndex) {
    if (this.layout?.id === 'mesh') {
      const graph = separatorGraph(this.layout.faces);
      const neighbors = new Set();
      for (const item of graph.edges) {
        const owners = item.adjacent.map(index => this.layout.faces[index].owner);
        if (owners.includes(imageIndex)) owners.filter(owner => owner !== imageIndex).forEach(owner => neighbors.add(owner));
      }
      const neighbor = [...neighbors].find(owner => separatorUnionIsConvex(this.layout.faces.filter(face =>
        face.owner === imageIndex || face.owner === owner)));
      if (neighbor === undefined) return null;
      const faces = this.layout.faces.map(face => {
        const owner = face.owner === imageIndex ? neighbor : face.owner;
        return { ...face, owner: owner > imageIndex ? owner - 1 : owner };
      });
      return separatorMeshLayout(faces, this.canvasElement.width, this.canvasElement.height);
    }
    const layout = this.getEditableLayout();
    const removed = layout?.regions[imageIndex];
    if (!removed) return null;
    for (const direction of ['left', 'right', 'up', 'down']) {
      const horizontal = direction === 'left' || direction === 'right';
      const before = direction === 'left' || direction === 'up';
      const axis = horizontal ? 'x' : 'y';
      const size = horizontal ? 'width' : 'height';
      const cross = horizontal ? 'y' : 'x';
      const crossSize = horizontal ? 'height' : 'width';
      const edge = removed[axis] + (before ? 0 : removed[size]);
      const neighbors = layout.regions.map((region, index) => ({ region, index })).filter(({ region, index }) =>
        index !== imageIndex &&
        Math.abs(region[axis] + (before ? region[size] : 0) - edge) < LAYOUT_EPSILON &&
        region[cross] < removed[cross] + removed[crossSize] - LAYOUT_EPSILON &&
        region[cross] + region[crossSize] > removed[cross] + LAYOUT_EPSILON);
      if (!neighbors.length || neighbors.some(({ region }) =>
        region[cross] < removed[cross] - LAYOUT_EPSILON ||
        region[cross] + region[crossSize] > removed[cross] + removed[crossSize] + LAYOUT_EPSILON) ||
        Math.abs(neighbors.reduce((sum, item) => sum + item.region[crossSize], 0) - removed[crossSize]) >= LAYOUT_EPSILON) continue;
      const indices = new Set(neighbors.map(item => item.index));
      const regions = layout.regions.map((region, index) => {
        if (!indices.has(index)) return region;
        const part = { ...removed, [cross]: region[cross], [crossSize]: region[crossSize] };
        delete part.parts;
        return {
          ...region, [axis]: before ? region[axis] : removed[axis],
          [size]: region[size] + removed[size], parts: [...region.parts, part],
        };
      }).filter((_, index) => index !== imageIndex);
      return customLayout(regions, this.canvasElement.width, this.canvasElement.height);
    }
    return null;
  }

  canRemoveImage(imageIndex) {
    if (this.layout?.id === 'mesh') {
      return this.layout.cells.length <= 1 || Boolean(this.getRemovalLayout(imageIndex));
    }
    return !['custom', 'mesh'].includes(this.layout?.id) || this.images.length <= 1 || Boolean(this.getRemovalLayout(imageIndex));
  }

  /**
   * Remove image from collage
   */
  removeImage(imageIndex, { resetLayout = false } = {}) {
    if (!Number.isInteger(imageIndex) || imageIndex < 0 || imageIndex >= this.images.length) return;
    let nextLayout = null;
    if ((this.layout?.id === 'custom' && this.images.length > 1 ||
         this.layout?.id === 'mesh' && this.layout.cells.length > 1) && !resetLayout) {
      nextLayout = this.getRemovalLayout(imageIndex);
      if (!nextLayout) throw new Error('Removing this image requires resetting the arrangement.');
    }
    this.images.splice(imageIndex, 1);
    if (this.selectedImageIndex === imageIndex) {
      this.selectedImageIndex = null;
    } else if (this.selectedImageIndex > imageIndex) {
      this.selectedImageIndex--;
    }
    if (nextLayout) this.layout = nextLayout;
    else if (!this.images.length && ['custom', 'mesh'].includes(this.layout?.id)) {
      this.layout = getLayout('grid_1x1', this.canvasElement.width, this.canvasElement.height);
    } else this.fitLayoutToImages();
    this.hideFloatingMenu();
    this.render();
    this.onChange?.();
  }

  clearImages() {
    this.images = [];
    this.selectedImageIndex = null;
    this.render();
    this.onChange?.();
  }

  /**
   * Set collage layout
   */
  setLayout(layout) {
    this.layout = layout;
    this.render();
    this.onChange?.();
  }

  resetArrangement() {
    const layout = layoutForImageCount(this.images.length, this.canvasElement.width, this.canvasElement.height);
    this.separatorEditor?.hide();
    this.hideFloatingMenu();
    this.setLayout(layout);
  }

  randomizeArrangement(random = Math.random, randomizeStyling = false, randomizeLayout = true) {
    const { width, height } = this.canvasElement;
    const settings = { ...this.settings };
    const draw = () => {
      const value = random();
      if (!Number.isFinite(value) || value < 0 || value >= 1) throw new Error('Invalid random spacing input.');
      return value;
    };
    if (randomizeStyling) {
      const sectionSize = Math.min(width, height) / Math.sqrt(this.images.length);
      settings.borderWidth = settings.imageGap = Math.floor(draw() * (Math.min(100, Math.floor(sectionSize * 0.025)) + 1));
      settings.linkSpacing = true;
      settings.outerRoundness = [0, 35, 65, 100][Math.floor(draw() * 4)];
      settings.cornerRadius = Math.floor(draw() * (Math.min(1000, Math.floor(sectionSize * 0.03)) + 1));
    }
    const next = randomizeLayout
      ? generateRandomArrangement(this.images.length, width, height, settings, this.layout, random)
      : this.layout;
    const previous = this.layout;
    const previousSettings = { ...this.settings };
    try {
      this.layout = next;
      Object.assign(this.settings, settings);
      this.render();
    } catch (error) {
      this.layout = previous;
      Object.assign(this.settings, previousSettings);
      this.render();
      throw error;
    }
    this.onChange?.();
  }

  /**
   * Update settings and re-render
   */
  updateSettings(key, value) {
    this.settings[key] = value;
    if (this.settings.linkSpacing && (key === 'borderWidth' || key === 'imageGap')) {
      this.settings[key === 'borderWidth' ? 'imageGap' : 'borderWidth'] = value;
    }
    if (key === 'canvasSize') {
      this.setupCanvasDimensions();
      if (this.layout?.id) {
        this.layout = getLayout(['custom', 'mesh'].includes(this.layout.id) ? this.layout : this.layout.id, this.canvasElement.width, this.canvasElement.height);
      }
    }
    this.render();
    this.onChange?.();
  }

  getOuterBorderWidth() {
    return Math.min(this.settings.borderWidth, this.canvasElement.width / 2, this.canvasElement.height / 2);
  }

  /**
   * Render collage to canvas
   */
  render(showSelection = true) {
    if (!this.layout) return;

    const { width, height } = this.canvasElement;
    if (!this.renderingTarget && Math.max(width, height) > 1600) {
      const scale = 1600 / Math.max(width, height);
      this.liveCanvas ||= document.createElement('canvas');
      const target = this.liveCanvas;
      const targetWidth = Math.max(1, Math.round(width * scale));
      const targetHeight = Math.max(1, Math.round(height * scale));
      if (target.width !== targetWidth) target.width = targetWidth;
      if (target.height !== targetHeight) target.height = targetHeight;
      this.renderToCanvas(target, showSelection);
      this.ctx.clearRect(0, 0, width, height);
      this.ctx.drawImage(target, 0, 0, width, height);
      return;
    }

    const ctx = this.ctx;
    const shaped = this.settings.outerRoundness > 0;
    const transparent = this.settings.borderColor === 'transparent';
    ctx.clearRect(0, 0, width, height);
    if (shaped) {
      ctx.save();
      ctx.beginPath();
      outerShapePath(ctx, width, height, this.settings.outerRoundness);
      ctx.clip();
    }

    try {
      if (!transparent) {
        ctx.fillStyle = this.settings.backgroundColor;
        ctx.fillRect(0, 0, width, height);
      }

      if (this.mode === 'kaleidoscope') {
        renderKaleidoscope(this);
        if (showSelection && this.showGrid) this.drawGrid();
        return;
      }

      if (this.layout.id === 'mesh') {
        const graph = separatorGraph(this.layout.faces);
        this.layout.cells.forEach((cell, index) => this.drawMeshCell(cell, index, graph, showSelection));
      } else {
        this.layout.cells.forEach((cell, index) => this.drawCell(cell, index, showSelection));
      }

      if (shaped && this.settings.borderWidth > 0) {
        ctx.save();
        ctx.beginPath();
        outerShapePath(ctx, width, height, this.settings.outerRoundness);
        if (transparent) ctx.globalCompositeOperation = 'destination-out';
        ctx.strokeStyle = transparent ? '#000000' : this.settings.borderColor;
        // Clipping the outer half of this stroke leaves a constant-width inset.
        ctx.lineWidth = this.getOuterBorderWidth() * 2;
        ctx.lineJoin = 'round';
        ctx.stroke();
        ctx.restore();
      }
      if (showSelection && this.showGrid) this.drawGrid();
    } finally {
      if (shaped) ctx.restore();
    }
    if (showSelection && shaped && !this.transformActive) this.drawDividerHints();
  }

  drawDividerHints() {
    const edges = this.separatorEditor?.getClippedEdges() || [];
    if (!edges.length) return;
    const { width, height } = this.canvasElement;
    const ctx = this.ctx;
    ctx.save();
    try {
      ctx.beginPath();
      ctx.rect(0, 0, width, height);
      outerShapePath(ctx, width, height, this.settings.outerRoundness);
      ctx.clip('evenodd');
      ctx.beginPath();
      for (const edge of edges) {
        ctx.moveTo(edge.a.x * width, edge.a.y * height);
        ctx.lineTo(edge.b.x * width, edge.b.y * height);
      }
      const unit = Math.max(width, height) / 600;
      ctx.lineWidth = unit;
      ctx.setLineDash([unit * 4, unit * 4]);
      ctx.strokeStyle = '#3355d1';
      ctx.stroke();
    } finally {
      ctx.restore();
    }
  }

  drawGrid() {
    const { width, height } = this.canvasElement;
    const ctx = this.ctx;
    ctx.save();
    ctx.beginPath();
    for (let i = 1; i < COLLAGE_GRID_DIVISIONS; i++) {
      ctx.moveTo(width * i / COLLAGE_GRID_DIVISIONS, 0);
      ctx.lineTo(width * i / COLLAGE_GRID_DIVISIONS, height);
      ctx.moveTo(0, height * i / COLLAGE_GRID_DIVISIONS);
      ctx.lineTo(width, height * i / COLLAGE_GRID_DIVISIONS);
    }
    for (const value of [1 / 3, 2 / 3]) {
      ctx.moveTo(width * value, 0);
      ctx.lineTo(width * value, height);
      ctx.moveTo(0, height * value);
      ctx.lineTo(width, height * value);
    }
    ctx.lineWidth = Math.max(width, height) / 800;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.6)';
    ctx.stroke();
    ctx.lineWidth /= 2;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.stroke();
    ctx.restore();
  }

  /**
   * Draw a single cell with image
   */
  drawCell(cell, index, showSelection = true) {
    const ctx = this.ctx;
    
    // Draw border
    ctx.fillStyle = this.settings.borderColor;
    ctx.fillRect(cell.x, cell.y, cell.width, cell.height);

    // Draw image with gap
    const { x: innerX, y: innerY, width: innerWidth, height: innerHeight } = this.getInnerCell(cell);
    const shapedCorners = this.settings.outerRoundness > 0 && this.settings.cornerRadius > 0;
    if (shapedCorners) {
      const { width, height } = this.canvasElement;
      ctx.save();
      ctx.beginPath();
      roundedMeshOutline(ctx, [
        { x: innerX / width, y: innerY / height },
        { x: (innerX + innerWidth) / width, y: innerY / height },
        { x: (innerX + innerWidth) / width, y: (innerY + innerHeight) / height },
        { x: innerX / width, y: (innerY + innerHeight) / height },
      ], width, height, 0, 0, this.settings.cornerRadius, this.settings.outerRoundness, this.getOuterBorderWidth());
      ctx.clip();
    }

    if (index < this.images.length) {
      const imageData = this.images[index];
      this.drawImage(ctx, imageData, innerX, innerY, innerWidth, innerHeight,
        shapedCorners ? 0 : this.settings.cornerRadius);
    } else {
      // Draw placeholder
      if (this.settings.cornerRadius > 0 && !shapedCorners) {
        ctx.save();
        ctx.beginPath();
        roundedRectanglePath(ctx, innerX, innerY, innerWidth, innerHeight, this.settings.cornerRadius);
        ctx.clip();
      }
      ctx.fillStyle = '#e0e0e0';
      ctx.fillRect(innerX, innerY, innerWidth, innerHeight);
      ctx.fillStyle = '#4b5563';
      ctx.font = '20px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Click to add image', innerX + innerWidth / 2, innerY + innerHeight / 2);
      if (this.settings.cornerRadius > 0 && !shapedCorners) ctx.restore();
    }
    if (shapedCorners) ctx.restore();

    // Highlight selected image
    if (showSelection && this.selectedImageIndex === index) {
      ctx.strokeStyle = '#3355d1';
      ctx.lineWidth = 3;
      ctx.strokeRect(cell.x, cell.y, cell.width, cell.height);
    }
  }

  drawMeshCell(cell, index, graph, showSelection) {
    const ctx = this.ctx;
    const { width, height } = this.canvasElement;
    const faces = this.layout.faces.filter(face => face.owner === index);
    ctx.save();
    ctx.beginPath();
    for (const { points } of faces) {
      ctx.moveTo(points[0].x * width, points[0].y * height);
      for (const point of points.slice(1)) ctx.lineTo(point.x * width, point.y * height);
      ctx.closePath();
    }
    ctx.clip();
    ctx.fillStyle = this.settings.borderColor;
    ctx.fillRect(cell.x, cell.y, cell.width, cell.height);
    if (this.settings.cornerRadius > 0) {
      ctx.save();
      ctx.beginPath();
      for (const outline of separatorOutlines(this.layout.faces, index, graph)) {
        roundedMeshOutline(ctx, outline, width, height, this.settings.borderWidth,
          this.settings.imageGap, this.settings.cornerRadius, this.settings.outerRoundness,
          this.getOuterBorderWidth());
      }
      ctx.clip();
    }
    if (index < this.images.length) {
      this.drawImage(ctx, this.images[index], cell.x, cell.y, cell.width, cell.height, 0);
    } else {
      ctx.fillStyle = '#e0e0e0';
      ctx.fillRect(cell.x, cell.y, cell.width, cell.height);
      ctx.fillStyle = '#4b5563';
      ctx.font = '20px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const labelFace = faces.reduce((largest, face) =>
        separatorArea(face.points) > separatorArea(largest.points) ? face : largest);
      const center = labelFace.points.reduce((sum, point) => ({
        x: sum.x + point.x / labelFace.points.length,
        y: sum.y + point.y / labelFace.points.length,
      }), { x: 0, y: 0 });
      ctx.fillText('Click to add image', center.x * width, center.y * height);
    }
    if (this.settings.cornerRadius > 0) ctx.restore();
    const transparent = this.settings.borderColor === 'transparent';
    if (transparent) ctx.globalCompositeOperation = 'destination-out';
    for (const edge of graph.edges) {
      const owners = edge.adjacent.map(face => this.layout.faces[face].owner);
      if (!owners.includes(index) || owners.filter(owner => owner === index).length > 1) continue;
      ctx.beginPath();
      ctx.moveTo(edge.a.x * width, edge.a.y * height);
      ctx.lineTo(edge.b.x * width, edge.b.y * height);
      ctx.strokeStyle = transparent ? '#000000' : this.settings.borderColor;
      const lineWidth = edge.adjacent.length === 1 ? this.settings.borderWidth * 2 : this.settings.imageGap;
      if (lineWidth <= 0) continue;
      ctx.lineWidth = lineWidth;
      ctx.lineCap = 'square';
      ctx.stroke();
    }
    ctx.restore();
    if (showSelection && this.selectedImageIndex === index) {
      ctx.save();
      ctx.strokeStyle = '#3355d1';
      ctx.lineWidth = 3;
      for (const edge of graph.edges) {
        const owners = edge.adjacent.map(face => this.layout.faces[face].owner);
        if (!owners.includes(index) || owners.filter(owner => owner === index).length > 1) continue;
        ctx.beginPath();
        ctx.moveTo(edge.a.x * width, edge.a.y * height);
        ctx.lineTo(edge.b.x * width, edge.b.y * height);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  getInnerCell(cell) {
    if (this.layout?.id === 'mesh') return cell;
    const { width, height } = this.canvasElement;
    return insetImageCell(cell, width, height, this.settings.borderWidth, this.settings.imageGap);
  }

  getImageGeometry(imageData, cell) {
    const angle = imageData.rotation * Math.PI / 180;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const cropWidth = Math.abs(cos) * cell.width + Math.abs(sin) * cell.height;
    const cropHeight = Math.abs(sin) * cell.width + Math.abs(cos) * cell.height;
    const baseScale = Math.max(cropWidth / imageData.img.width, cropHeight / imageData.img.height);
    const scale = baseScale * imageData.zoom / 100;
    const width = imageData.img.width * scale;
    const height = imageData.img.height * scale;

    // Clamp in image coordinates; zoom values below 100% can intentionally reveal the background.
    const dx = (imageData.panX ?? 0) * cell.width;
    const dy = (imageData.panY ?? 0) * cell.height;
    const maxX = Math.max(0, (width - cropWidth) / 2);
    const maxY = Math.max(0, (height - cropHeight) / 2);
    const localX = Math.max(-maxX, Math.min(maxX, cos * dx + sin * dy));
    const localY = Math.max(-maxY, Math.min(maxY, -sin * dx + cos * dy));
    return {
      width,
      height,
      scale,
      panX: (cos * localX - sin * localY) / cell.width,
      panY: (sin * localX + cos * localY) / cell.height,
    };
  }

  /**
   * Draw image with adjustments
   */
  drawImage(ctx, imageData, x, y, width, height, cornerRadius = this.settings.cornerRadius) {
    ctx.save();

    // Apply opacity
    ctx.globalAlpha = imageData.opacity / 100;

    // Clip image content to the cell
    ctx.beginPath();
    roundedRectanglePath(ctx, x, y, width, height, cornerRadius);
    ctx.clip();

    const geometry = this.getImageGeometry(imageData, { x, y, width, height });
    const needsColorFallback = !('filter' in ctx) &&
      (imageData.brightness !== 0 || imageData.contrast !== 0 || imageData.saturation !== 0 || imageData.hue);
    const needsFallback = needsColorFallback || imageData.sharpness > 0;
    let target = ctx;
    let fallbackCanvas;
    if (needsFallback) {
      fallbackCanvas = document.createElement('canvas');
      fallbackCanvas.width = Math.max(1, Math.ceil(width * (this.renderScale || 1)));
      fallbackCanvas.height = Math.max(1, Math.ceil(height * (this.renderScale || 1)));
      target = fallbackCanvas.getContext('2d');
      target.scale(fallbackCanvas.width / width, fallbackCanvas.height / height);
    }

    target.translate((needsFallback ? 0 : x) + width / 2 + geometry.panX * width,
      (needsFallback ? 0 : y) + height / 2 + geometry.panY * height);
    target.rotate((imageData.rotation * Math.PI) / 180);
    target.scale(imageData.flip.x, imageData.flip.y);

    if ('filter' in target) {
      target.filter = [
        `brightness(${100 + imageData.brightness}%)`,
        `contrast(${100 + imageData.contrast}%)`,
        `saturate(${100 + imageData.saturation}%)`,
        `hue-rotate(${imageData.hue ?? 0}deg)`,
      ].join(' ');
    }

    if (imageData.filter) {
      drawFilteredPhoto(target, imageData, needsFallback ? 1 : imageData.opacity / 100, this.images.length,
        -geometry.width / 2, -geometry.height / 2, geometry.width, geometry.height);
    } else {
      target.drawImage(imageData.img, -geometry.width / 2, -geometry.height / 2, geometry.width, geometry.height);
    }
    if (needsFallback) {
      const pixels = target.getImageData(0, 0, fallbackCanvas.width, fallbackCanvas.height);
      if (!('filter' in target)) adjustImageColors(pixels.data, imageData);
      sharpenImageData(pixels, imageData.sharpness);
      target.putImageData(pixels, 0, 0);
      ctx.drawImage(fallbackCanvas, x, y, width, height);
    }
    ctx.restore();
  }

  /**
   * Rotate selected image
   */
  rotateImage(imageIndex, degrees) {
    if (imageIndex < this.images.length) {
      this.images[imageIndex].rotation = (this.images[imageIndex].rotation + degrees) % 360;
      this.render();
      this.onChange?.();
    }
  }

  /**
   * Flip selected image
   */
  flipImage(imageIndex, axis = 'x') {
    if (imageIndex < this.images.length) {
      if (axis === 'x') {
        this.images[imageIndex].flip.x *= -1;
      } else {
        this.images[imageIndex].flip.y *= -1;
      }
      this.render();
      this.onChange?.();
    }
  }

  /**
   * Update image property
   */
  updateImage(imageIndex, property, value) {
    if (IMAGE_COLOR_PROPERTIES.includes(property)) {
      this.updateImageColors(imageIndex, { [property]: value });
      return;
    }
    if (imageIndex < this.images.length) {
      this.images[imageIndex][property] = value;
      this.render();
      this.onChange?.();
    }
  }

  updateImageColors(imageIndex, values) {
    if (!this.images[imageIndex]) throw new Error('Select an image before adjusting colors.');
    const colors = Object.fromEntries(IMAGE_COLOR_PROPERTIES
      .filter(property => Object.prototype.hasOwnProperty.call(values, property))
      .map(property => [property, values[property]]));
    if (this.colorScope?.allImages) {
      Object.assign(this.colorScope.values, colors);
      this.images.forEach(image => Object.assign(image, colors));
    } else {
      Object.assign(this.images[imageIndex], colors);
    }
    this.render();
    this.onChange?.();
  }

  setColorScope(allImages, imageIndex) {
    if (allImages && !this.images[imageIndex]) throw new Error('Add and select an image before applying colors to all images.');
    const values = allImages
      ? Object.fromEntries(IMAGE_COLOR_PROPERTIES.map(property => [property, this.images[imageIndex][property]]))
      : { ...(this.colorScope || defaultColorScope()).values };
    this.colorScope = { allImages, values };
    if (allImages) this.images.forEach(image => Object.assign(image, values));
    this.render();
    this.onChange?.();
  }

  /** Changes the filter, its amount, or both. A filter of null removes it. */
  setImageFilter(imageIndex, values) {
    const targets = this.filterAll ? this.images : [this.images[imageIndex]];
    for (const image of targets) {
      Object.assign(image, values);
      if (!image.filter) {
        delete image.filter;
        delete image.filterAmount;
      }
    }
    this.render();
    this.onChange?.();
  }

  setFilterScope(allImages, imageIndex) {
    this.filterAll = allImages;
    const { filter = null, filterAmount } = this.images[imageIndex];
    this.setImageFilter(imageIndex, { filter, filterAmount });
  }

  async replaceImage(imageIndex, imageUrl, isCurrent = () => true) {
    if (imageIndex < 0 || imageIndex >= this.images.length) return false;
    const projectVersion = this.projectVersion;
    const previous = this.images[imageIndex];
    let loaded;
    try {
      loaded = await CollageCanvas.createImageData(imageUrl);
    } catch {
      return false;
    }
    if (this.projectVersion !== projectVersion || this.images[imageIndex] !== previous || !isCurrent()) return false;
    this.images[imageIndex] = {
      ...loaded,
      rotation: previous?.rotation || 0,
      flip: previous?.flip ? { ...previous.flip } : { x: 1, y: 1 },
      zoom: previous?.zoom || 100,
      panX: previous?.panX ?? 0,
      panY: previous?.panY ?? 0,
      brightness: previous?.brightness || 0,
      contrast: previous?.contrast || 0,
      saturation: previous?.saturation || 0,
      hue: previous?.hue ?? 0,
      sharpness: previous?.sharpness ?? 0,
      opacity: previous?.opacity ?? 100,
      ...(this.colorScope?.allImages ? this.colorScope.values : {}),
      ...imageFilterValues(previous),
    };
    this.render();
    this.onChange?.();
    return true;
  }

  /**
   * Export collage as image
   */
  renderToCanvas(target, showSelection = false, matte = null) {
    const ctx = target.getContext('2d');
    if (!ctx) throw new Error('Could not allocate the output canvas.');
    const previousContext = this.ctx;
    const previousScale = this.renderScale;
    const previousTarget = this.renderingTarget;
    this.ctx = ctx;
    this.renderScale = Math.max(target.width / this.canvasElement.width, target.height / this.canvasElement.height);
    this.renderingTarget = true;
    ctx.save();
    try {
      ctx.scale(target.width / this.canvasElement.width, target.height / this.canvasElement.height);
      this.render(showSelection);
      if (matte) {
        ctx.globalCompositeOperation = 'destination-over';
        ctx.fillStyle = matte === 'transparent' ? '#ffffff' : matte;
        ctx.fillRect(0, 0, this.canvasElement.width, this.canvasElement.height);
      }
    } finally {
      ctx.restore();
      this.ctx = previousContext;
      this.renderScale = previousScale;
      this.renderingTarget = previousTarget;
    }
  }

  renderExportPreview(target, matte = null) {
    this.render(false);
    try {
      drawArtworkOutput(target, this.canvasElement, matte);
    } finally {
      this.render();
    }
  }

  createExportBlob(mimeType = 'image/png', quality = 1, matte = null, dimensions = null) {
    return new Promise((resolve, reject) => {
      const output = document.createElement('canvas');
      output.width = (dimensions || this.canvasElement).width;
      output.height = (dimensions || this.canvasElement).height;
      this.renderToCanvas(output, false, mimeType === 'image/jpeg' ? (matte ?? this.settings.borderColor) : null);
      output.toBlob((blob) => {
        if (!blob) {
          reject(new Error('Could not encode the collage.'));
          return;
        }
        resolve(blob);
      }, mimeType, quality);
    });
  }

  async exportAsImage(filename = 'collage.png', mimeType = 'image/png', quality = 1, matte = null, dimensions = null) {
    const blob = await this.createExportBlob(
      mimeType,
      quality,
      mimeType === 'image/jpeg' ? (matte ?? this.settings.borderColor) : null,
      dimensions,
    );
    let url;
    try {
      url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      if (url) URL.revokeObjectURL(url);
      throw error;
    }
  }

  /**
   * Get collage data for saving
   */
  getCollageData() {
    const { showGrid, ...settings } = this.settings;
    return {
      mode: this.mode || 'collage',
      ...(this.mode === 'kaleidoscope' ? { kaleidoscope: { ...this.kaleidoscope } } : {}),
      colorScope: {
        allImages: this.colorScope?.allImages ?? false,
        values: { ...(this.colorScope || defaultColorScope()).values },
      },
      ...(this.filterAll ? { filterAll: true } : {}),
      layout: this.layout,
      settings,
      images: this.images.map((img) => ({
        src: img.src,
        rotation: img.rotation,
        flip: img.flip,
        zoom: img.zoom,
        panX: img.panX ?? 0,
        panY: img.panY ?? 0,
        brightness: img.brightness,
        contrast: img.contrast,
        saturation: img.saturation,
        hue: img.hue ?? 0,
        sharpness: img.sharpness ?? 0,
        opacity: img.opacity,
        ...imageFilterValues(img),
      })),
    };
  }
}
