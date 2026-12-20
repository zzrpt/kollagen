/**
 * Direct manipulation of the image within its fixed collage cell.
 */
class ImageTransformEditor {
  constructor(collage) {
    this.collage = collage;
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
    this.canvas.addEventListener('wheel', (event) => this.handleWheel(event), { passive: false });
    this.canvas.addEventListener('keydown', (event) => this.handleKeydown(event));
    this.canvas.addEventListener('gesturestart', (event) => this.gestureStart(event), { passive: false });
    this.canvas.addEventListener('gesturechange', (event) => this.gestureChange(event), { passive: false });
    this.canvas.addEventListener('gestureend', (event) => this.gestureEnd(event), { passive: false });
    observeViewportChanges(() => {
      if (this.active) this.positionFrame();
    });

    this.zoom.addEventListener('input', () => this.apply({ zoom: Number(this.zoom.value) }));
    this.rotation.addEventListener('input', () => this.apply({ rotation: Number(this.rotation.value) }));
    document.getElementById('crop-rotate-left').addEventListener('click', () => this.rotate(-90));
    document.getElementById('crop-rotate-right').addEventListener('click', () => this.rotate(90));
    document.getElementById('crop-flip-x').addEventListener('click', () => this.flip('x'));
    document.getElementById('crop-flip-y').addEventListener('click', () => this.flip('y'));
    document.getElementById('crop-reset').addEventListener('click', () => {
      this.apply({ zoom: 100, rotation: 0, panX: 0, panY: 0, flip: { x: 1, y: 1 } });
    });
    document.getElementById('crop-done').addEventListener('click', () => this.finish(true));
    document.getElementById('crop-cancel').addEventListener('click', () => this.finish(false));
  }

  start(index) {
    const image = this.collage.images[index];
    if (!image || !this.collage.layout?.cells[index]) return;
    this.collage.separatorEditor?.hide();
    if (this.active) this.finish(false, false);
    this.index = index;
    this.image = image;
    this.original = {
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
    this.collage.selectImage(index);
    document.getElementById('editor').classList.add('crop-active');
    this.canvasLabel = this.canvas.getAttribute('aria-label');
    this.canvasTitle = this.canvas.getAttribute('title');
    this.canvas.setAttribute('aria-label', 'Crop image. Drag or use arrow keys to move; scroll or pinch to zoom, and twist to rotate. Press Escape to cancel.');
    this.canvas.setAttribute('title', 'Drag to move, scroll or pinch to zoom, and twist to rotate. Escape cancels.');
    this.canvas.dataset.cropping = 'true';
    this.panel.setAttribute('aria-hidden', 'false');
    this.frame.setAttribute('aria-hidden', 'false');
    this.positionFrame();
    this.syncControls();
    this.canvas.focus();
  }

  finish(commit, focusCanvas = true) {
    if (!this.active) return;
    if (!commit) Object.assign(this.image, this.original);
    this.active = false;
    this.collage.transformActive = false;
    this.pointers.clear();
    this.gesture = null;
    this.nativeGesture = null;
    delete this.canvas.dataset.cropping;
    if (this.canvasLabel !== undefined) {
      if (this.canvasLabel === null) this.canvas.removeAttribute('aria-label');
      else this.canvas.setAttribute('aria-label', this.canvasLabel);
      if (this.canvasTitle === null) this.canvas.removeAttribute('title');
      else this.canvas.setAttribute('title', this.canvasTitle);
      this.canvasLabel = undefined;
      this.canvasTitle = undefined;
    }
    document.getElementById('editor').classList.remove('crop-active');
    this.panel.setAttribute('aria-hidden', 'true');
    this.frame.setAttribute('aria-hidden', 'true');
    this.collage.render();
    if (commit) this.collage.onChange?.();
    if (focusCanvas) this.canvas.focus();
  }

  getCell() {
    return this.collage.getInnerCell(this.collage.layout.cells[this.index]);
  }

  positionFrame() {
    const cell = this.getCell();
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = rect.width / this.canvas.width;
    const scaleY = rect.height / this.canvas.height;
    this.frame.style.left = `${rect.left + cell.x * scaleX}px`;
    this.frame.style.top = `${rect.top + cell.y * scaleY}px`;
    this.frame.style.width = `${cell.width * scaleX}px`;
    this.frame.style.height = `${cell.height * scaleY}px`;
    if (this.collage.layout.id === 'mesh') {
      const paths = this.collage.layout.faces.filter(face => face.owner === this.index).map(face =>
        face.points.map((point, index) =>
          `${index ? 'L' : 'M'} ${(point.x * this.canvas.width - cell.x) * scaleX} ${(point.y * this.canvas.height - cell.y) * scaleY}`).join(' ') + ' Z');
      this.frame.style.clipPath = `path('${paths.join(' ')}')`;
    } else {
      this.frame.style.clipPath = '';
    }
  }

  syncControls(image = this.image) {
    this.zoom.value = image.zoom;
    this.rotation.value = this.normalizeAngle(image.rotation);
    document.getElementById('crop-zoom-value').textContent = `${Math.round(image.zoom)}%`;
    document.getElementById('crop-rotation-value').textContent = `${Math.round(this.normalizeAngle(image.rotation))}°`;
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
    const { image, index } = target;
    Object.assign(image, changes);
    image.zoom = Math.max(50, Math.min(400, image.zoom));
    image.rotation = this.normalizeAngle(image.rotation);
    const geometry = this.collage.getImageGeometry(image, this.collage.getInnerCell(this.collage.layout.cells[index]));
    image.panX = geometry.panX;
    image.panY = geometry.panY;
    this.collage.render();
    this.syncControls(image);
  }

  rotate(degrees) {
    const target = this.editingTarget();
    if (target) this.apply({ rotation: target.image.rotation + degrees });
  }

  flip(axis) {
    const target = this.editingTarget();
    if (target) this.apply({ flip: { ...target.image.flip, [axis]: -target.image.flip[axis] } });
  }

  contains(point) {
    if (this.collage.layout.id === 'mesh') {
      const normalized = { x: point.x / this.canvas.width, y: point.y / this.canvas.height };
      return this.collage.layout.faces.some(face =>
        face.owner === this.index && separatorContains(face.points, normalized));
    }
    const cell = this.getCell();
    return point.x >= cell.x && point.x <= cell.x + cell.width &&
      point.y >= cell.y && point.y <= cell.y + cell.height;
  }

  pointerDown(event) {
    if (!this.active || (event.pointerType === 'mouse' && event.button !== 0)) return;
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
    if (this.pointers.size) this.captureGesture();
    else this.gesture = null;
  }

  captureGesture() {
    const points = Array.from(this.pointers.values());
    const cell = this.getCell();
    const geometry = this.collage.getImageGeometry(this.image, cell);
    if (points.length === 1) {
      this.gesture = { type: 'pan', point: points[0], panX: geometry.panX, panY: geometry.panY };
    } else if (points.length === 2) {
      const midpoint = this.midpoint(points[0], points[1]);
      this.gesture = {
        ...this.gestureState(midpoint),
        type: 'pinch',
        distance: Math.max(1, Math.hypot(points[1].x - points[0].x, points[1].y - points[0].y)),
        angle: Math.atan2(points[1].y - points[0].y, points[1].x - points[0].x),
      };
    }
  }

  midpoint(a, b) {
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  }

  gestureState(point) {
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

  handleWheel(event) {
    if (!this.active) return;
    const point = this.collage.getCanvasPoint(event);
    if (!this.contains(point)) return;
    event.preventDefault();
    const multiplier = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? this.canvas.clientHeight : 1;
    this.applyGesture(this.gestureState(point), point, Math.exp(-event.deltaY * multiplier * 0.0015), 0);
  }

  gestureStart(event) {
    if (!this.active) return;
    event.preventDefault();
    this.canvasClickMoved = true;
    if (this.pointers.size >= 2) return;
    const point = this.collage.getCanvasPoint(event);
    if (this.contains(point)) this.nativeGesture = this.gestureState(point);
  }

  gestureChange(event) {
    if (!this.active) return;
    event.preventDefault();
    if (this.nativeGesture && this.pointers.size < 2) {
      this.applyGesture(this.nativeGesture, this.nativeGesture.point, event.scale, event.rotation);
    }
  }

  gestureEnd(event) {
    if (!this.active) return;
    event.preventDefault();
    this.nativeGesture = null;
  }

  handleKeydown(event) {
    if (!this.active || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    const step = event.shiftKey ? 0.05 : 0.01;
    this.apply({
      panX: (this.image.panX ?? 0) + (event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0),
      panY: (this.image.panY ?? 0) + (event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0),
    });
  }
}
