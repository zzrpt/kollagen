const CANVAS_SIZE_PRESETS = {
  'web-1920x1080': { width: 1920, height: 1080 },
  'web-1280x720': { width: 1280, height: 720 },
  'print-a4-300': { width: 2480, height: 3508 },
  'print-a3-300': { width: 3508, height: 4961 },
  'insta-square': { width: 1080, height: 1080 },
  'insta-story': { width: 1080, height: 1920 },
};
const MAX_CUSTOM_DIMENSION = 8192;
const MAX_CUSTOM_AREA = 16777216;
const COLLAGE_GRID_DIVISIONS = 16;
const IMAGE_DOUBLE_CLICK_DELAY = 350;
const IMAGE_DOUBLE_CLICK_DISTANCE = 24;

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

function adjustImageColors(pixels, imageData) {
  const brightness = (100 + imageData.brightness) / 100;
  const contrast = (100 + imageData.contrast) / 100;
  const saturation = (100 + imageData.saturation) / 100;
  const clamp = value => Math.max(0, Math.min(255, value));

  for (let i = 0; i < pixels.length; i += 4) {
    const r = clamp((clamp(pixels[i] * brightness) - 127.5) * contrast + 127.5);
    const g = clamp((clamp(pixels[i + 1] * brightness) - 127.5) * contrast + 127.5);
    const b = clamp((clamp(pixels[i + 2] * brightness) - 127.5) * contrast + 127.5);
    const gray = 0.213 * r + 0.715 * g + 0.072 * b;
    pixels[i] = gray + (r - gray) * saturation;
    pixels[i + 1] = gray + (g - gray) * saturation;
    pixels[i + 2] = gray + (b - gray) * saturation;
  }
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

function roundedMeshOutline(ctx, outline, width, height, border, gap, radius) {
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
    inset = points;
    for (const line of lines) {
      const output = [];
      const side = point => line.dx * (point.y - line.y) - line.dy * (point.x - line.x);
      for (let i = 0; i < inset.length; i++) {
        const a = inset[i];
        const b = inset[(i + 1) % inset.length];
        const da = side(a);
        const db = side(b);
        if (da >= 0) output.push(a);
        if ((da < 0 && db > 0) || (da > 0 && db < 0)) {
          const t = da / (da - db);
          output.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
        }
      }
      inset = output;
    }
    inset = inset.filter((point, index) =>
      Math.hypot(point.x - inset[(index + inset.length - 1) % inset.length].x,
        point.y - inset[(index + inset.length - 1) % inset.length].y) >= 1e-6);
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
    backgroundColor: '#000000',
    canvasSize: 'web-1920x1080',
    canvasOrientation: null,
    customWidth: 1920,
    customHeight: 1080,
    showGrid: false,
  };
}

class CollageCanvas {
  constructor(canvasElement) {
    this.canvasElement = canvasElement;
    this.ctx = canvasElement.getContext('2d');
    this.images = [];
    this.layout = null;
    this.settings = defaultCollageSettings();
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
      : CANVAS_SIZE_PRESETS[this.settings.canvasSize] || CANVAS_SIZE_PRESETS['web-1920x1080'];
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
    const trigger = document.getElementById('image-edit-trigger');
    const menu = document.getElementById('floating-menu');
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
      if (this.imageClickPointer && this.imageClickPointer.id === e.pointerId &&
          Math.hypot(e.clientX - this.imageClickPointer.x, e.clientY - this.imageClickPointer.y) > 10) {
        this.lastImageClick = null;
      }
      if (this.transformActive || this.resizeActive || e.pointerType === 'touch' || e.buttons ||
          menu?.getAttribute('aria-hidden') === 'false') return;
      if (this.lastImageClick && e.timeStamp - this.lastImageClick.time < IMAGE_DOUBLE_CLICK_DELAY) return;
      if (this.separatorEditor?.hover(e)) {
        this.scheduleHideImageEditTrigger();
        return;
      }
      const { x, y } = this.getCanvasPoint(e);
      const index = this.getImageAtPoint(x, y);
      if (index !== null && index < this.images.length) {
        this.showImageEditTrigger(index);
      } else {
        this.scheduleHideImageEditTrigger();
      }
    });
    this.canvasElement.addEventListener('pointerleave', (e) => {
      if (e.relatedTarget !== trigger && !trigger?.contains(e.relatedTarget)) this.scheduleHideImageEditTrigger();
    });
    this.canvasElement.addEventListener('pointercancel', () => {
      this.lastImageClick = null;
      this.imageClickPointer = null;
    });
    trigger?.addEventListener('pointerenter', () => clearTimeout(this.menuHideTimer));
    trigger?.addEventListener('pointerleave', (e) => {
      if (e.relatedTarget !== this.canvasElement) this.scheduleHideImageEditTrigger();
    });
    trigger?.addEventListener('click', () => {
      this.lastImageClick = null;
      const index = Number(trigger.dataset.imageIndex);
      if (index >= 0 && index < this.images.length) {
        this.selectImage(index);
        this.updateFloatingMenu(index);
      }
    });
    menu?.addEventListener('click', (e) => {
      if (e.target === menu) {
        this.hideFloatingMenu();
        this.canvasElement.focus();
      }
    });
    document.getElementById('image-controls-close')?.addEventListener('click', () => {
      this.hideFloatingMenu();
      this.canvasElement.focus();
    });
    this.canvasElement.addEventListener('keydown', (e) => this.handleCanvasKeydown(e));
    const updateControlsPosition = () => {
      if (trigger && !trigger.hidden) this.showImageEditTrigger(Number(trigger.dataset.imageIndex));
      if (menu?.getAttribute('aria-hidden') === 'false') {
        this.positionImageControls();
      }
    };
    observeViewportChanges(updateControlsPosition);
    if (typeof ResizeObserver !== 'undefined') {
      this.canvasResizeObserver = new ResizeObserver(updateControlsPosition);
      this.canvasResizeObserver.observe(this.canvasElement);
    }
  }

  getCanvasPoint(e) {
    const rect = this.canvasElement.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (this.canvasElement.width / rect.width),
      y: (e.clientY - rect.top) * (this.canvasElement.height / rect.height),
    };
  }

  /**
   * Handle canvas click for image selection
   */
  handleCanvasClick(e) {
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
      this.hideFloatingMenu();
      this.editTriggerTimer = setTimeout(() => {
        if (this.selectedImageIndex === imageIndex && !this.transformActive && !this.resizeActive) {
          this.showImageEditTrigger(imageIndex);
        }
      }, IMAGE_DOUBLE_CLICK_DELAY);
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
    if (this.transformActive || this.resizeActive || !this.images.length) return;
    if (['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown'].includes(e.key)) {
      e.preventDefault();
      const direction = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1;
      const index = this.selectedImageIndex === null
        ? 0
        : Math.max(0, Math.min(this.images.length - 1, this.selectedImageIndex + direction));
      this.selectImage(index);
      this.showImageEditTrigger(index);
    } else if ((e.key === 'Enter' || e.key === ' ') && this.selectedImageIndex !== null) {
      e.preventDefault();
      this.showImageEditTrigger(this.selectedImageIndex);
      document.getElementById('image-edit-trigger')?.focus();
    }
  }

  /**
   * Get image index at given canvas coordinates
   */
  getImageAtPoint(x, y) {
    if (!this.layout) return null;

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

  showImageEditTrigger(imageIndex) {
    const trigger = document.getElementById('image-edit-trigger');
    const cell = this.layout?.cells[imageIndex];
    if (!trigger || !cell || imageIndex < 0 || imageIndex >= this.images.length) return;
    clearTimeout(this.menuHideTimer);
    const rect = this.canvasElement.getBoundingClientRect();
    const parentRect = trigger.parentElement.getBoundingClientRect();
    const inner = this.getInnerCell(cell);
    const scaleX = rect.width / this.canvasElement.width;
    const scaleY = rect.height / this.canvasElement.height;
    const size = Math.min(40, inner.width * scaleX, inner.height * scaleY);
    const center = this.getImageControlsCenter(imageIndex);
    trigger.style.left = `${rect.left - parentRect.left + center.x * scaleX}px`;
    trigger.style.top = `${rect.top - parentRect.top + center.y * scaleY}px`;
    trigger.style.width = `${size}px`;
    trigger.style.height = `${size}px`;
    trigger.dataset.imageIndex = imageIndex;
    trigger.hidden = false;
  }

  getImageControlsCenter(imageIndex) {
    const inner = this.getInnerCell(this.layout.cells[imageIndex]);
    let center = { x: inner.x + inner.width / 2, y: inner.y + inner.height / 2 };
    if (this.layout.id === 'mesh') {
      const triangles = this.layout.faces.filter(face => face.owner === imageIndex)
        .flatMap(face => separatorTriangulate(face.points));
      const largest = triangles.reduce((best, triangle) =>
        !best || separatorArea(triangle) > separatorArea(best) ? triangle : best, null);
      if (largest) center = {
        x: largest.reduce((sum, point) => sum + point.x, 0) * this.canvasElement.width / 3,
        y: largest.reduce((sum, point) => sum + point.y, 0) * this.canvasElement.height / 3,
      };
    }
    return center;
  }

  scheduleHideImageEditTrigger() {
    clearTimeout(this.menuHideTimer);
    this.menuHideTimer = setTimeout(() => {
      const trigger = document.getElementById('image-edit-trigger');
      if (trigger && document.activeElement !== trigger) trigger.hidden = true;
    }, 180);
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
    const canvasRect = this.canvasElement.getBoundingClientRect();
    const center = this.getImageControlsCenter(index);
    const x = canvasRect.left + center.x * canvasRect.width / this.canvasElement.width;
    const y = canvasRect.top + center.y * canvasRect.height / this.canvasElement.height;
    const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
    panel.style.left = `${clamp(x, left + panelRect.width / 2 + 12, left + width - panelRect.width / 2 - 12)}px`;
    panel.style.top = `${clamp(y, top + panelRect.height / 2 + 12, top + height - panelRect.height / 2 - 12)}px`;
  }

  updateFloatingMenu(imageIndex) {
    const menu = document.getElementById('floating-menu');
    if (!menu) return;

    if (imageIndex !== null && imageIndex >= 0 && imageIndex < this.images.length && this.layout?.cells[imageIndex]) {
      this.separatorEditor?.hide();
      clearTimeout(this.menuHideTimer);
      clearTimeout(this.editTriggerTimer);
      const wasHidden = menu.getAttribute('aria-hidden') !== 'false';
      menu.setAttribute('aria-hidden', 'false');
      const trigger = document.getElementById('image-edit-trigger');
      if (trigger) trigger.hidden = true;
      menu.dataset.selectedImage = imageIndex;
      menu.querySelectorAll('[data-merge-direction]').forEach(button => {
        button.hidden = !this.getMergePlan(imageIndex, button.dataset.mergeDirection);
      });
      const split = menu.querySelector('[data-action="split"]');
      if (split) split.hidden = !this.canSplitImage(imageIndex);
      this.positionImageControls();
      if (wasHidden || document.activeElement?.hidden) menu.querySelector('[data-action="crop"]')?.focus();
    } else {
      this.hideFloatingMenu();
    }
  }

  /**
   * Hide floating menu
   */
  hideFloatingMenu() {
    clearTimeout(this.menuHideTimer);
    clearTimeout(this.editTriggerTimer);
    const menu = document.getElementById('floating-menu');
    if (menu) menu.setAttribute('aria-hidden', 'true');
    const trigger = document.getElementById('image-edit-trigger');
    if (trigger) trigger.hidden = true;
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
      img.onload = () => {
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
    this.images.push(image);
    if (nextLayout) this.layout = nextLayout;
    else this.fitLayoutToImages();
    this.render();
    this.onChange?.();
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

  /**
   * Render collage to canvas
   */
  render(showSelection = true) {
    if (!this.layout) return;

    const ctx = this.ctx;
    
    // Clear canvas with background color
    ctx.fillStyle = this.settings.backgroundColor;
    ctx.fillRect(0, 0, this.canvasElement.width, this.canvasElement.height);

    // Draw each cell
    if (this.layout.id === 'mesh') {
      const graph = separatorGraph(this.layout.faces);
      this.layout.cells.forEach((cell, index) => this.drawMeshCell(cell, index, graph, showSelection));
    } else {
      this.layout.cells.forEach((cell, index) => {
        this.drawCell(cell, index, showSelection);
      });
    }

    if (showSelection && this.settings.showGrid) {
      this.drawGrid();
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

    if (index < this.images.length) {
      const imageData = this.images[index];
      this.drawImage(ctx, imageData, innerX, innerY, innerWidth, innerHeight);
    } else {
      // Draw placeholder
      if (this.settings.cornerRadius > 0) {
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
      if (this.settings.cornerRadius > 0) ctx.restore();
    }

    // Highlight selected image
    if (showSelection && this.selectedImageIndex === index) {
      ctx.strokeStyle = '#4169ff';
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
          this.settings.imageGap, this.settings.cornerRadius);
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
    for (const edge of graph.edges) {
      const owners = edge.adjacent.map(face => this.layout.faces[face].owner);
      if (!owners.includes(index) || owners.filter(owner => owner === index).length > 1) continue;
      ctx.beginPath();
      ctx.moveTo(edge.a.x * width, edge.a.y * height);
      ctx.lineTo(edge.b.x * width, edge.b.y * height);
      ctx.strokeStyle = this.settings.borderColor;
      const lineWidth = edge.adjacent.length === 1 ? this.settings.borderWidth * 2 : this.settings.imageGap;
      if (lineWidth <= 0) continue;
      ctx.lineWidth = lineWidth;
      ctx.lineCap = 'square';
      ctx.stroke();
    }
    ctx.restore();
    if (showSelection && this.selectedImageIndex === index) {
      ctx.save();
      ctx.strokeStyle = '#4169ff';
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
    const gap = this.settings.imageGap / 2;
    const border = this.settings.borderWidth;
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
      x: cell.x + left,
      y: cell.y + top,
      width: cell.width - left - right,
      height: cell.height - top - bottom,
    };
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
    const needsFallback = !('filter' in ctx) &&
      (imageData.brightness !== 0 || imageData.contrast !== 0 || imageData.saturation !== 0);
    let target = ctx;
    let fallbackCanvas;
    if (needsFallback) {
      fallbackCanvas = document.createElement('canvas');
      fallbackCanvas.width = Math.ceil(width);
      fallbackCanvas.height = Math.ceil(height);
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
      ].join(' ');
    }

    target.drawImage(imageData.img, -geometry.width / 2, -geometry.height / 2, geometry.width, geometry.height);
    if (needsFallback) {
      const pixels = target.getImageData(0, 0, fallbackCanvas.width, fallbackCanvas.height);
      adjustImageColors(pixels.data, imageData);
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
    if (imageIndex < this.images.length) {
      this.images[imageIndex][property] = value;
      this.render();
      this.onChange?.();
    }
  }

  replaceImage(imageIndex, imageUrl) {
    if (imageIndex >= this.images.length) return Promise.resolve(false);
    const projectVersion = this.projectVersion;

    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        if (this.projectVersion !== projectVersion) {
          resolve(false);
          return;
        }
        const previous = this.images[imageIndex];
        this.images[imageIndex] = {
          src: imageUrl,
          img,
          rotation: previous?.rotation || 0,
          flip: previous?.flip ? { ...previous.flip } : { x: 1, y: 1 },
          zoom: previous?.zoom || 100,
          panX: previous?.panX ?? 0,
          panY: previous?.panY ?? 0,
          brightness: previous?.brightness || 0,
          contrast: previous?.contrast || 0,
          saturation: previous?.saturation || 0,
          opacity: previous?.opacity ?? 100,
        };
        this.render();
        this.onChange?.();
        resolve(true);
      };
      img.onerror = () => resolve(false);
      img.src = imageUrl;
    });
  }

  /**
   * Export collage as image
   */
  exportAsImage(filename = 'collage.png', mimeType = 'image/png', quality = 0.92) {
    return new Promise((resolve, reject) => {
      this.render(false);
      try {
        this.canvasElement.toBlob((blob) => {
          if (!blob) {
            reject(new Error('Could not encode the collage.'));
            return;
          }
          let url;
          try {
            url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = filename;
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            resolve();
          } catch (error) {
            if (url) URL.revokeObjectURL(url);
            reject(error);
          }
        }, mimeType, quality);
      } finally {
        this.render();
      }
    });
  }

  /**
   * Get collage data for saving
   */
  getCollageData() {
    return {
      layout: this.layout,
      settings: this.settings,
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
        opacity: img.opacity,
      })),
    };
  }
}
