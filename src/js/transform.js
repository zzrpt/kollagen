/**
 * Direct manipulation of an image within its cell or a kaleidoscope source.
 */
class ImageTransformEditor {
  constructor(collage, onError) {
    this.collage = collage;
    this.onError = onError;
    this.canvas = collage.canvasElement;
    this.panel = document.getElementById('crop-panel');
    this.frame = document.getElementById('crop-frame');
    this.zoom = document.getElementById('crop-zoom');
    this.rotation = document.getElementById('crop-rotation');
    this.pointers = new Map();
    this.active = false;
    this.setupListeners();
  }

  setupListeners() {
    this.canvas.addEventListener('pointerdown', (event) => this.pointerDown(event));
    this.canvas.addEventListener('pointermove', (event) => this.pointerMove(event));
    this.canvas.addEventListener('pointerup', (event) => this.pointerUp(event));
    this.canvas.addEventListener('pointercancel', (event) => this.pointerUp(event));
    this.canvas.addEventListener('lostpointercapture', (event) => this.pointerUp(event));
    this.canvas.addEventListener('keydown', (event) => this.handleKeydown(event));
    observeViewportChanges(() => {
      if (this.active && !this.direct) this.positionFrame();
    });

    this.zoom.addEventListener('input', () => this.apply({ zoom: Number(this.zoom.value) }));
    this.rotation.addEventListener('input', () => this.apply({ rotation: Number(this.rotation.value) }));
    document.getElementById('crop-rotate-left').addEventListener('click', () => this.rotate(-90));
    document.getElementById('crop-rotate-right').addEventListener('click', () => this.rotate(90));
    document.getElementById('crop-flip-x').addEventListener('click', () => this.flip('x'));
    document.getElementById('crop-flip-y').addEventListener('click', () => this.flip('y'));
    document.getElementById('crop-reset').addEventListener('click', () => {
      this.apply({
        zoom: SLIDER_DEFINITIONS['crop-zoom'].defaultValue,
        rotation: SLIDER_DEFINITIONS['crop-rotation'].defaultValue,
        panX: 0, panY: 0, flip: { x: 1, y: 1 },
      });
    });
    document.getElementById('crop-done').addEventListener('click', () => this.finish(true));
    document.getElementById('crop-cancel').addEventListener('click', () => this.finish(false));
  }

  start(index, direct = false) {
    const image = this.collage.images[index];
    if (!image || !this.collage.layout?.cells[index]) return;
    this.collage.separatorEditor?.hide();
    if (this.active) this.finish(false, false);
    this.index = index;
    this.image = image;
    this.kaleidoscope = this.collage.mode === 'kaleidoscope';
    this.direct = direct && this.kaleidoscope;
    this.directFrame = null;
    this.directRenderedPattern = this.direct ? { ...this.collage.kaleidoscope } : null;
    this.lastWedge = null;
    this.original = this.kaleidoscope ? { ...this.collage.kaleidoscope } : {
      zoom: image.zoom,
      rotation: image.rotation,
      panX: image.panX ?? 0,
      panY: image.panY ?? 0,
      flip: { ...image.flip },
    };
    this.active = true;
    this.canvasClickMoved = false;
    this.collage.transformActive = true;
    this.collage.hideFloatingMenu();
    if (this.direct) return;
    if (!this.kaleidoscope) this.collage.selectImage(index);
    document.getElementById('editor').classList.add('crop-active');
    this.panel.querySelector('strong').textContent = this.kaleidoscope ? 'Crop source' : 'Crop image';
    this.canvasLabel = this.canvas.getAttribute('aria-label');
    this.canvasTitle = this.canvas.getAttribute('title');
    this.canvas.setAttribute('aria-label', `Crop ${this.kaleidoscope ? 'source' : 'image'}. Drag or use arrow keys to move; scroll or pinch to zoom, and twist to rotate. Press Escape to cancel.`);
    this.canvas.setAttribute('title', 'Drag to move, scroll or pinch to zoom, and twist to rotate. Escape cancels.');
    this.canvas.dataset.cropping = 'true';
    this.panel.setAttribute('aria-hidden', 'false');
    this.frame.dataset.sourceCrop = String(this.kaleidoscope);
    this.frame.setAttribute('aria-hidden', 'false');
    this.positionFrame();
    this.syncControls();
    this.canvas.focus();
  }

  finish(commit, focusCanvas = true) {
    if (!this.active) return;
    const direct = this.direct;
    if (this.directTimer) clearTimeout(this.directTimer);
    this.directTimer = null;
    const pending = direct && this.directFrame !== null;
    if (pending) {
      cancelAnimationFrame(this.directFrame);
      this.directFrame = null;
      if (commit) this.renderDirect();
    }
    if (!commit) Object.assign(this.kaleidoscope ? this.collage.kaleidoscope : this.image, this.original);
    this.active = false;
    this.direct = false;
    this.collage.transformActive = false;
    this.pointers.clear();
    this.gesture = null;
    if (direct) {
      if (commit) this.collage.onChange?.();
      else {
        this.collage.render();
        this.onSourcePreview?.();
      }
      return;
    }
    delete this.canvas.dataset.cropping;
    if (this.canvasLabel !== undefined) {
      if (this.canvasLabel === null) this.canvas.removeAttribute('aria-label');
      else this.canvas.setAttribute('aria-label', this.canvasLabel);
      if (this.canvasTitle === null) this.canvas.removeAttribute('title');
      else this.canvas.setAttribute('title', this.canvasTitle);
      this.canvasLabel = undefined;
      this.collage.viewport?.syncViewModeCanvasDescription();
      this.canvasTitle = undefined;
    }
    document.getElementById('editor').classList.remove('crop-active');
    this.panel.setAttribute('aria-hidden', 'true');
    this.frame.setAttribute('aria-hidden', 'true');
    this.collage.render();
    if (commit) this.collage.onChange?.();
    if (focusCanvas) this.canvas.focus();
  }

  startSource() {
    if (this.active || this.collage.mode !== 'kaleidoscope' || !this.collage.images[0] ||
        this.prepareSource?.() === false) return false;
    this.start(0, true);
    return this.active && this.direct;
  }

  finishDirect(commit = true) {
    if (this.active && this.direct) this.finish(commit, false);
  }

  scheduleDirectFinish() {
    if (!this.direct) return;
    clearTimeout(this.directTimer);
    this.directTimer = setTimeout(() => this.finishDirect(true), 180);
  }

  renderDirect() {
    try {
      this.collage.render();
      this.directRenderedPattern = { ...this.collage.kaleidoscope };
    } catch (error) {
      this.collage.kaleidoscope = this.directRenderedPattern;
      this.collage.render();
      if (this.onError) this.onError(error);
      else throw error;
    }
    this.onSourcePreview?.();
  }

  getCell() {
    if (this.kaleidoscope) return { x: 0, y: 0, width: this.canvas.width, height: this.canvas.height };
    return this.collage.getInnerCell(this.collage.layout.cells[this.index]);
  }

  positionFrame() {
    const cell = this.getCell();
    const mapping = canvasScreenMapping(this.canvas);
    const { scaleX, scaleY } = mapping;
    const rect = mapping.bounds(cell);
    for (const property of ['left', 'top', 'width', 'height']) this.frame.style[property] = `${rect[property]}px`;
    this.frame.style.maskImage = outerShapeMask(mapping.rect.width, mapping.rect.height,
      this.collage.settings.outerRoundness, {
        x: cell.x * scaleX, y: cell.y * scaleY, width: rect.width, height: rect.height,
      });
    if (!this.kaleidoscope && this.collage.layout.id === 'mesh') {
      const faces = this.collage.layout.faces.filter(face => face.owner === this.index);
      if (faces.length === 1) {
        const points = faces[0].points.map(point =>
          `${(point.x * this.canvas.width - cell.x) / cell.width * 100}% ` +
          `${(point.y * this.canvas.height - cell.y) / cell.height * 100}%`);
        this.frame.style.clipPath = `polygon(${points.join(', ')})`;
      } else {
        const paths = faces.map(face =>
          face.points.map((point, index) =>
            `${index ? 'L' : 'M'} ${(point.x * this.canvas.width - cell.x) * scaleX} ${(point.y * this.canvas.height - cell.y) * scaleY}`).join(' ') + ' Z');
        this.frame.style.clipPath = `path('${paths.join(' ')}')`;
      }
    } else {
      this.frame.style.clipPath = '';
    }
  }

  syncControls(image = this.image) {
    if (this.kaleidoscope && this.active) {
      const pattern = this.collage.kaleidoscope;
      image = { zoom: pattern.sourceZoom, rotation: pattern.sourceRotation,
        flip: { x: pattern.flipX ? -1 : 1, y: pattern.flipY ? -1 : 1 } };
    }
    SliderControls.setValue('crop-zoom', image.zoom);
    SliderControls.setValue('crop-rotation', this.normalizeAngle(image.rotation));
    document.getElementById('crop-flip-x').setAttribute('aria-pressed', String(image.flip.x === -1));
    document.getElementById('crop-flip-y').setAttribute('aria-pressed', String(image.flip.y === -1));
  }

  normalizeAngle(angle) {
    return ((angle + 180) % 360 + 360) % 360 - 180;
  }

  editingTarget() {
    if (this.active) return { image: this.image, index: this.index };
    if (document.getElementById('adjustment-panel').getAttribute('aria-hidden') !== 'false') return null;
    const index = this.collage.selectedImageIndex;
    const image = this.collage.images[index];
    return image && this.collage.layout?.cells[index] ? { image, index } : null;
  }

  apply(changes) {
    const target = this.editingTarget();
    if (!target) return;
    if (this.active && this.kaleidoscope) {
      const previous = this.collage.kaleidoscope;
      const next = { ...previous };
      if (changes.zoom !== undefined) {
        const { min, max } = SLIDER_DEFINITIONS['source-zoom'];
        next.sourceZoom = Math.max(min, Math.min(max, changes.zoom));
      }
      if (changes.rotation !== undefined) next.sourceRotation = this.normalizeAngle(changes.rotation);
      if (changes.panX !== undefined) next.panX = Math.max(-1, Math.min(1, changes.panX));
      if (changes.panY !== undefined) next.panY = Math.max(-1, Math.min(1, changes.panY));
      if (changes.flip) {
        next.flipX = changes.flip.x === -1;
        next.flipY = changes.flip.y === -1;
      }
      this.collage.kaleidoscope = next;
      if (this.direct) {
        if (this.directFrame === null) {
          this.directFrame = requestAnimationFrame(() => {
            this.directFrame = null;
            this.renderDirect();
          });
        }
        return;
      }
      try {
        this.collage.render();
      } catch (error) {
        this.collage.kaleidoscope = previous;
        this.collage.render();
        if (this.onError) this.onError(error);
        else throw error;
      }
      this.syncControls();
      if (this.direct) this.onSourcePreview?.();
      return;
    }
    const { image, index } = target;
    Object.assign(image, changes);
    image.zoom = Math.max(50, Math.min(400, image.zoom));
    image.rotation = this.normalizeAngle(image.rotation);
    const geometry = this.collage.getImageGeometry(image, this.collage.getInnerCell(this.collage.layout.cells[index]));
    image.panX = geometry.panX;
    image.panY = geometry.panY;
    this.collage.render();
    this.syncControls(image);
    if (!this.active) this.collage.onChange?.();
  }

  rotate(degrees) {
    const target = this.editingTarget();
    if (target) this.apply({ rotation: (this.active && this.kaleidoscope
      ? this.collage.kaleidoscope.sourceRotation : target.image.rotation) + degrees });
  }

  flip(axis) {
    const target = this.editingTarget();
    if (target) {
      const flip = this.active && this.kaleidoscope
        ? { x: this.collage.kaleidoscope.flipX ? -1 : 1, y: this.collage.kaleidoscope.flipY ? -1 : 1 }
        : target.image.flip;
      this.apply({ flip: { ...flip, [axis]: -flip[axis] } });
    }
  }

  contains(point) {
    if (!outerShapeContains(this.canvas.width, this.canvas.height, this.collage.settings.outerRoundness,
      point.x, point.y)) return false;
    if (!this.kaleidoscope && this.collage.layout.id === 'mesh') {
      const normalized = { x: point.x / this.canvas.width, y: point.y / this.canvas.height };
      return this.collage.layout.faces.some(face =>
        face.owner === this.index && separatorContains(face.points, normalized));
    }
    const cell = this.getCell();
    return point.x >= cell.x && point.x <= cell.x + cell.width &&
      point.y >= cell.y && point.y <= cell.y + cell.height;
  }

  pointerDown(event) {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (this.direct && this.directTimer) this.finishDirect(true);
    if (!this.active && this.collage.mode === 'kaleidoscope' && this.collage.containsCanvasPoint(event)) this.startSource();
    if (!this.active) return;
    if (!this.pointers.size) {
      this.canvasClickMoved = false;
      this.pointerStart = { x: event.clientX, y: event.clientY };
    } else {
      this.canvasClickMoved = true;
    }
    const point = this.collage.getCanvasPoint(event);
    if ((!this.pointers.size && !this.contains(point)) || this.pointers.size >= 2) return;
    event.preventDefault();
    this.canvas.setPointerCapture(event.pointerId);
    this.pointers.set(event.pointerId, point);
    this.captureGesture();
  }

  pointerMove(event) {
    if (!this.active || !this.pointers.has(event.pointerId)) return;
    event.preventDefault();
    if (this.pointerStart && Math.hypot(event.clientX - this.pointerStart.x, event.clientY - this.pointerStart.y) > 5) {
      this.canvasClickMoved = true;
    }
    this.pointers.set(event.pointerId, this.collage.getCanvasPoint(event));
    const points = Array.from(this.pointers.values());
    if (points.length === 1 && this.gesture?.type === 'pan') {
      if (this.kaleidoscope) {
        this.applyGesture(this.gesture, points[0], 1, 0);
        return;
      }
      const cell = this.getCell();
      this.apply({
        panX: this.gesture.panX + (points[0].x - this.gesture.point.x) / cell.width,
        panY: this.gesture.panY + (points[0].y - this.gesture.point.y) / cell.height,
      });
    } else if (points.length === 2 && this.gesture?.type === 'pinch') {
      const midpoint = this.midpoint(points[0], points[1]);
      const distance = Math.hypot(points[1].x - points[0].x, points[1].y - points[0].y);
      const angle = Math.atan2(points[1].y - points[0].y, points[1].x - points[0].x);
      this.applyGesture(this.gesture, midpoint, distance / this.gesture.distance, (angle - this.gesture.angle) * 180 / Math.PI);
    }
  }

  pointerUp(event) {
    if (!this.pointers.delete(event.pointerId)) return;
    if (this.direct && event.type === 'pointercancel') {
      this.finishDirect(false);
      return;
    }
    if (this.pointers.size) this.captureGesture();
    else {
      this.gesture = null;
      this.finishDirect(true);
    }
  }

  captureGesture() {
    const points = Array.from(this.pointers.values());
    if (points.length === 1) {
      if (this.kaleidoscope) {
        this.gesture = { ...this.gestureState(points[0]), type: 'pan' };
      } else {
        const geometry = this.collage.getImageGeometry(this.image, this.getCell());
        this.gesture = { type: 'pan', point: points[0], panX: geometry.panX, panY: geometry.panY };
      }
    } else if (points.length === 2) {
      const midpoint = this.midpoint(points[0], points[1]);
      this.gesture = {
        ...this.gestureState(midpoint, points[0]),
        type: 'pinch',
        distance: Math.max(1, Math.hypot(points[1].x - points[0].x, points[1].y - points[0].y)),
        angle: Math.atan2(points[1].y - points[0].y, points[1].x - points[0].x),
      };
    }
  }

  midpoint(a, b) {
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  }

  /** Finds the touched wedge. Unwarped points are already in the plain pattern, before any twirl. */
  wedgeAt(point, warped = true) {
    const pattern = this.collage.kaleidoscope;
    let ring = null;
    if (warped && kaleidoscopeWarped(pattern)) {
      point = this.unwarp(point, pattern);
      ring = point.ring;
    }
    const step = 2 * Math.PI / pattern.segments;
    const base = pattern.rotation * Math.PI / 180 - Math.PI / 2;
    const angle = Math.atan2(point.y - this.canvas.height / 2, point.x - this.canvas.width / 2);
    const index = Math.min(pattern.segments - 1,
      Math.floor((((angle - base) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) / step));
    const reflected = pattern.mirror && index % 2 === 1;
    return { index, reflected, ring, angle: base + (reflected ? index + 1 : index) * step };
  }

  unwarp(point, pattern, ring = null) {
    const centerX = this.canvas.width / 2;
    const centerY = this.canvas.height / 2;
    const plain = kaleidoscopeUnwarp(point.x - centerX, point.y - centerY, Math.hypot(centerX, centerY), pattern, ring);
    return { x: plain.x + centerX, y: plain.y + centerY, ring: plain.ring };
  }

  wedgePoint(point, wedge) {
    if (wedge.ring !== null) point = this.unwarp(point, this.collage.kaleidoscope, wedge.ring);
    const x = point.x - this.canvas.width / 2;
    const y = point.y - this.canvas.height / 2;
    const cos = Math.cos(wedge.angle);
    const sin = Math.sin(wedge.angle);
    return { x: x * cos + y * sin, y: (-x * sin + y * cos) * (wedge.reflected ? -1 : 1) };
  }

  sourcePoint(point, wedge, pattern) {
    const local = this.wedgePoint(point, wedge);
    const angle = pattern.sourceRotation * Math.PI / 180;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const radius = Math.hypot(this.canvas.width, this.canvas.height) / 2;
    const texture = kaleidoscopeTextureSize(this.collage, radius, pattern.sourceZoom);
    const scale = radius / Math.min(texture.width, texture.height) * pattern.sourceZoom / 100;
    return {
      x: (local.x * cos + local.y * sin) * (pattern.flipX ? -1 : 1) / (scale * texture.width),
      y: (-local.x * sin + local.y * cos) * (pattern.flipY ? -1 : 1) / (scale * texture.height),
    };
  }

  gestureState(point, anchorPoint = point, warped = true) {
    if (this.kaleidoscope) {
      const pattern = { ...this.collage.kaleidoscope };
      const wedge = this.wedgeAt(anchorPoint, warped);
      this.lastWedge = wedge;
      const source = this.sourcePoint(point, wedge, pattern);
      return { pattern, wedge, source: {
        x: source.x - (pattern.panX - 0.5),
        y: source.y - (pattern.panY - 0.5),
      } };
    }
    const cell = this.getCell();
    const geometry = this.collage.getImageGeometry(this.image, cell);
    return {
      point,
      zoom: this.image.zoom,
      rotation: this.image.rotation,
      scale: geometry.scale,
      centerX: cell.x + cell.width / 2 + geometry.panX * cell.width,
      centerY: cell.y + cell.height / 2 + geometry.panY * cell.height,
    };
  }

  applyGesture(start, point, zoomFactor, rotationDelta) {
    if (this.kaleidoscope) {
      const { min, max } = SLIDER_DEFINITIONS['source-zoom'];
      const zoom = Math.max(min, Math.min(max, start.pattern.sourceZoom * zoomFactor));
      const rotation = this.normalizeAngle(start.pattern.sourceRotation + rotationDelta * (start.wedge.reflected ? -1 : 1));
      const source = this.sourcePoint(point, start.wedge, { ...start.pattern, sourceZoom: zoom, sourceRotation: rotation });
      this.apply({ zoom, rotation, panX: source.x - start.source.x + 0.5, panY: source.y - start.source.y + 0.5 });
      return;
    }
    const cell = this.getCell();
    const zoom = Math.max(50, Math.min(400, start.zoom * zoomFactor));
    const rotation = this.normalizeAngle(start.rotation + rotationDelta);
    const newScale = this.collage.getImageGeometry({ ...this.image, zoom, rotation }, cell).scale;
    const scale = newScale / start.scale;
    const angle = rotationDelta * Math.PI / 180;
    const dx = start.point.x - start.centerX;
    const dy = start.point.y - start.centerY;
    const centerX = point.x - scale * (Math.cos(angle) * dx - Math.sin(angle) * dy);
    const centerY = point.y - scale * (Math.sin(angle) * dx + Math.cos(angle) * dy);
    this.apply({
      zoom,
      rotation,
      panX: (centerX - cell.x - cell.width / 2) / cell.width,
      panY: (centerY - cell.y - cell.height / 2) / cell.height,
    });
  }

  handleWheel(event, owned = false, anchor = event) {
    if (!this.active) return;
    const point = this.collage.getCanvasPoint(event);
    if (!owned && !this.collage.containsCanvasPoint(event)) return;
    event.preventDefault();
    const multiplier = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? this.canvas.clientHeight : 1;
    this.applyGesture(this.gestureState(point, this.collage.getCanvasPoint(anchor)), point, Math.exp(-event.deltaY * multiplier * 0.0015), 0);
    this.scheduleDirectFinish();
  }

  handleKeydown(event) {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
    if (!this.active && this.collage.mode === 'kaleidoscope') this.startSource();
    if (!this.active) return;
    event.preventDefault();
    const step = event.shiftKey ? 0.05 : 0.01;
    if (this.kaleidoscope) {
      const pattern = this.collage.kaleidoscope;
      const index = this.lastWedge?.index ?? 0;
      const angle = pattern.rotation * Math.PI / 180 - Math.PI / 2 + (index + 0.5) * 2 * Math.PI / pattern.segments;
      const point = { x: this.canvas.width / 2 + Math.cos(angle), y: this.canvas.height / 2 + Math.sin(angle) };
      const start = this.gestureState(point, point, false);
      this.applyGesture(start, {
        x: point.x + (event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0) * this.canvas.width,
        y: point.y + (event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0) * this.canvas.height,
      }, 1, 0);
      this.scheduleDirectFinish();
      return;
    }
    this.apply({
      panX: (this.image.panX ?? 0) + (event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0),
      panY: (this.image.panY ?? 0) + (event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0),
    });
  }
}
