const CANVAS_VIEW_MIN = 0.25;
const CANVAS_VIEW_MAX = 8;

class CanvasViewport {
  constructor(collage, options) {
    this.collage = collage;
    this.canvas = collage.canvasElement;
    this.workspace = this.canvas.parentElement;
    this.options = options;
    this.scale = 1;
    this.x = 0;
    this.y = 0;
    this.pointers = new Map();
    this.bind();
    this.refresh();
  }

  bind() {
    const root = this.workspace;
    root.addEventListener('wheel', event => this.wheel(event), { passive: false, capture: true });
    root.addEventListener('pointerdown', event => this.pointerDown(event), true);
    root.addEventListener('pointermove', event => this.pointerMove(event), true);
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      window.addEventListener(type, event => this.pointerUp(event, type !== 'pointerup'), true);
    }
    for (const type of ['gesturestart', 'gesturechange', 'gestureend']) {
      root.addEventListener(type, event => this.nativeGesture(event), { passive: false, capture: true });
    }
    root.addEventListener('click', event => {
      if ((this.panMode && event.target === this.canvas) || (this.suppressClick && event.detail !== 0)) {
        this.suppressClick = false;
        this.consume(event);
      }
    }, true);
    window.addEventListener('blur', () => this.cancel());
    window.addEventListener('keydown', event => {
      if (this.panMode && event.target === this.canvas && !event.altKey && !event.ctrlKey && !event.metaKey) {
        const directions = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
        const direction = directions[event.key];
        if (direction) {
          const step = event.shiftKey ? 80 : 20;
          this.panBy(direction[0] * step, direction[1] * step);
          this.consume(event);
          return;
        }
        if (['+', '=', '-', '_'].includes(event.key)) {
          this.zoomAt(this.scale * (event.key === '+' || event.key === '=' ? 1.25 : 0.8), this.center());
          this.consume(event);
          return;
        }
        if (['Enter', ' ', 'c', 'C', 'Delete', 'Backspace'].includes(event.key)) {
          this.consume(event);
          return;
        }
      }
      if (event.code === 'Space' && !event.target.closest('input, textarea, select, button, a, [contenteditable="true"]')) {
        this.spaceHeld = true;
        if (root.contains(event.target)) event.preventDefault();
      }
      if (event.key === 'Escape' && this.gesture) {
        this.cancel(true);
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    }, true);
    window.addEventListener('keyup', event => {
      if (event.code === 'Space') this.spaceHeld = false;
    });
    observeViewportChanges(() => {
      this.cancel();
      this.resizeView();
    });
    if (typeof ResizeObserver !== 'undefined') {
      this.observer = new ResizeObserver(() => this.resizeView());
      this.observer.observe(root);
    }
    document.querySelectorAll('[data-view-action]').forEach(button => {
      button.addEventListener('click', () => {
        if (this.geometryBusy()) return;
        if (button.dataset.viewAction === 'fit') this.fit();
        else this.zoomAt(this.scale * (button.dataset.viewAction === 'in' ? 1.25 : 0.8), this.center());
      });
    });
  }

  consume(event) {
    event.preventDefault();
    event.stopImmediatePropagation();
  }

  center() {
    const rect = this.workspace.getBoundingClientRect();
    return { clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 };
  }

  geometryBusy() {
    return this.options.resize()?.drag || this.collage.separatorEditor?.drag || this.options.swap()?.drag?.active;
  }

  zoomAt(scale, point) {
    this.immersiveSnapped = false;
    const next = Math.max(CANVAS_VIEW_MIN, Math.min(this.maxScale(), scale));
    const rect = this.canvas.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2 - this.x;
    const centerY = rect.top + rect.height / 2 - this.y;
    const ratio = next / this.scale;
    this.x = point.clientX - centerX - (point.clientX - centerX - this.x) * ratio;
    this.y = point.clientY - centerY - (point.clientY - centerY - this.y) * ratio;
    this.scale = next;
    this.refresh();
  }

  fit() {
    this.cancel();
    this.immersiveSnapped = false;
    this.scale = 1;
    this.x = this.y = 0;
    this.refresh();
  }

  maxScale() {
    return Math.max(CANVAS_VIEW_MAX, this.immersive ? (this.coverScale || 1) : 1);
  }

  setImmersive(enabled) {
    this.cancel();
    if (enabled) {
      this.savedView = { scale: this.scale, x: this.x, y: this.y };
      this.immersive = true;
      this.snapToWorkspace();
    } else {
      this.immersive = false;
      this.immersiveSnapped = false;
      if (this.savedView) Object.assign(this, this.savedView);
      this.savedView = null;
      this.refresh();
    }
  }

  setPanMode(enabled) {
    this.cancel();
    if (enabled === !!this.panMode) return;
    if (enabled) {
      this.panMode = true;
      this.syncViewModeCanvasDescription();
    } else {
      this.panMode = false;
      if (this.editCanvasDescription) {
        const { label, title } = this.editCanvasDescription;
        if (label === null) this.canvas.removeAttribute('aria-label');
        else this.canvas.setAttribute('aria-label', label);
        if (title === null) this.canvas.removeAttribute('title');
        else this.canvas.setAttribute('title', title);
        this.editCanvasDescription = null;
      }
    }
  }

  syncViewModeCanvasDescription() {
    if (!this.panMode) return;
    this.editCanvasDescription = {
      label: this.canvas.getAttribute('aria-label'),
      title: this.canvas.getAttribute('title'),
    };
    this.canvas.setAttribute('aria-label', 'Canvas view mode. Drag to pan, pinch or scroll to zoom, and use arrow keys to pan.');
    this.canvas.setAttribute('title', 'View mode: drag to pan; scroll or pinch to zoom.');
  }

  panBy(x, y) {
    this.immersiveSnapped = false;
    this.x += x;
    this.y += y;
    this.refresh();
  }

  snapToWorkspace() {
    this.scale = 1;
    this.x = this.y = 0;
    this.canvas.style.transform = 'translate(0px, 0px) scale(1)';
    const rect = this.canvas.getBoundingClientRect();
    const space = this.workspace.getBoundingClientRect();
    if (!rect.width || !rect.height || !space.width || !space.height) return;
    this.coverScale = Math.max(space.width / rect.width, space.height / rect.height);
    this.scale = this.coverScale;
    this.immersiveSnapped = true;
    this.refresh();
  }

  resizeView() {
    if (this.immersive && this.immersiveSnapped && !this.geometryBusy()) this.snapToWorkspace();
    else this.refresh();
  }

  matchRect(target, anchor) {
    this.immersiveSnapped = false;
    const before = this.canvas.getBoundingClientRect();
    if (!before.width || !before.height) {
      this.refresh();
      return;
    }
    this.scale = Math.max(CANVAS_VIEW_MIN, Math.min(this.maxScale(), this.scale * target.width / before.width));
    this.canvas.style.transform = `translate(${this.x}px, ${this.y}px) scale(${this.scale})`;
    const after = this.canvas.getBoundingClientRect();
    this.x += target.left + target.width * anchor.x - (after.left + after.width * anchor.x);
    this.y += target.top + target.height * anchor.y - (after.top + after.height * anchor.y);
    this.refresh();
  }

  refresh() {
    if (this.options.resize()?.drag) return;
    this.canvas.style.transform = `translate(${this.x}px, ${this.y}px) scale(${this.scale})`;
    const rect = this.canvas.getBoundingClientRect();
    const space = this.workspace.getBoundingClientRect();
    if (!rect.width || !rect.height || !space.width || !space.height) return;
    const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
    const marginX = Math.min(48, rect.width / 2);
    const marginY = Math.min(48, rect.height / 2);
    this.x = clamp(this.x, space.left + marginX - (rect.right - this.x), space.right - marginX - (rect.left - this.x));
    this.y = clamp(this.y, space.top + marginY - (rect.bottom - this.y), space.bottom - marginY - (rect.top - this.y));
    this.canvas.style.transform = `translate(${this.x}px, ${this.y}px) scale(${this.scale})`;
    document.querySelectorAll('[data-view-value]').forEach(output => {
      output.textContent = `${Math.round(this.scale * 100)}%`;
      output.ariaLabel = `Canvas zoom ${output.textContent}. Fit canvas to workspace`;
    });
    document.querySelectorAll('[data-view-action]').forEach(button => {
      button.disabled = button.dataset.viewAction === 'in' ? this.scale >= this.maxScale() :
        button.dataset.viewAction === 'out' ? this.scale <= CANVAS_VIEW_MIN : false;
    });
    this.options.change();
  }

  wheel(event) {
    if (event.target.closest('button, input, select, textarea, a, .separator-controls, [data-view-controls]')) return;
    this.consume(event);
    if (this.geometryBusy() || this.gesture || this.native) return;
    const crop = this.options.crop();
    if (!this.wheelOwner || event.timeStamp - this.wheelOwner.time > 180 ||
        this.wheelOwner.cropActive !== !!crop?.active) {
      if (crop?.direct && crop.directTimer) crop.finishDirect?.(true);
      if (!this.panMode && !crop?.active && this.collage.mode === 'kaleidoscope' && this.collage.containsCanvasPoint(event)) {
        crop?.startSource?.();
      }
      this.wheelOwner = {
        crop: !this.panMode && crop?.active && this.collage.containsCanvasPoint(event) ? crop : null,
        cropActive: !!crop?.active,
        anchor: { clientX: event.clientX, clientY: event.clientY },
      };
    }
    this.wheelOwner.time = event.timeStamp;
    if (this.wheelOwner.crop) {
      this.wheelOwner.crop.handleWheel(event, true, this.wheelOwner.anchor);
      return;
    }
    const units = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? this.workspace.clientHeight : 1;
    this.zoomAt(this.scale * Math.exp(-event.deltaY * units * 0.0015), event);
  }

  pointerDown(event) {
    if (!this.pointers.size) this.suppressClick = false;
    if (event.target.closest('button, input, select, textarea, a, .separator-controls, [data-view-controls]') ||
        (event.pointerType === 'mouse' && event.button !== 0 && event.button !== 1)) return;
    if (this.geometryBusy() && !this.options.swap()?.drag?.active) return;
    const crop = this.options.crop();
    if (crop?.direct && crop.directTimer) crop.finishDirect?.(true);
    if (!this.pointers.size) {
      this.collage.viewGestureMoved = false;
    }
    this.pointers.set(event.pointerId, {
      clientX: event.clientX, clientY: event.clientY, type: event.pointerType,
      startClientX: event.clientX, startClientY: event.clientY,
    });
    if (this.pointers.size === 1 && this.panMode) {
      this.suppressClick = true;
      this.gesture = { owner: 'pan', point: this.pointers.get(event.pointerId), x: this.x, y: this.y, scale: this.scale };
      this.workspace.setPointerCapture(event.pointerId);
      this.consume(event);
      return;
    }
    if (!this.blocked && !this.panMode && this.pointers.size === 3 && !this.native?.moved &&
        Array.from(this.pointers.values()).every(point => point.type === 'touch' &&
          Math.hypot(point.clientX - point.startClientX, point.clientY - point.startClientY) <= 16 &&
          this.collage.containsCanvasPoint({ clientX: point.startClientX, clientY: point.startClientY })) &&
        this.options.adjustment?.start()) {
      const previous = this.native || this.gesture;
      if (previous?.owner === 'view') {
        this.scale = previous.scale;
        this.x = previous.x;
        this.y = previous.y;
        this.refresh();
      }
      crop?.pointers.clear();
      this.gesture = {
        owner: 'adjustment',
        x: Array.from(this.pointers.values()).reduce((sum, point) => sum + point.clientX, 0) / 3,
        y: Array.from(this.pointers.values()).reduce((sum, point) => sum + point.clientY, 0) / 3,
      };
      this.native = null;
      this.suppressClick = this.collage.viewGestureMoved = true;
      for (const id of this.pointers.keys()) this.workspace.setPointerCapture(id);
      this.consume(event);
      return;
    }
    if (this.blocked || this.pointers.size > 2) {
      if (this.gesture?.owner === 'adjustment') this.options.adjustment.finish(false);
      this.blocked = this.suppressClick = this.collage.viewGestureMoved = true;
      this.gesture = this.native = null;
      crop?.pointers.clear();
      this.workspace.setPointerCapture(event.pointerId);
      this.consume(event);
      return;
    }
    if (this.pointers.size === 2 && !this.native) {
      this.options.swap()?.cancelDrag();
      const points = Array.from(this.pointers.values());
      if (points.some(point => point.type !== 'touch')) {
        this.pointers.delete(event.pointerId);
        return;
      }
      const midpoint = this.midpoint(points);
      const cropAnchor = this.collage.mode === 'kaleidoscope'
        ? { clientX: points[0].startClientX, clientY: points[0].startClientY } : midpoint;
      crop?.pointers.clear();
      if (crop) crop.canvasClickMoved = true;
      this.suppressClick = true;
      this.gesture = {
        owner: !this.panMode && crop?.active && this.collage.containsCanvasPoint(cropAnchor) ? 'crop' : 'view',
        points, midpoint, distance: Math.max(1, this.distance(points)), angle: this.angle(points),
        scale: this.scale, x: this.x, y: this.y,
        crop: !this.panMode && crop?.active ? crop.gestureState(this.collage.getCanvasPoint(midpoint), this.collage.getCanvasPoint(cropAnchor)) : null,
        moved: false,
      };
      for (const id of this.pointers.keys()) this.workspace.setPointerCapture(id);
      this.consume(event);
    } else if (this.pointers.size === 1 && (event.button === 1 || this.spaceHeld ||
        (!this.collage.containsCanvasPoint(event) && !this.collage.separatorEditor?.isNearSeparator(event)))) {
      this.gesture = { owner: 'pan', point: this.pointers.get(event.pointerId), x: this.x, y: this.y, scale: this.scale };
      this.workspace.setPointerCapture(event.pointerId);
      this.consume(event);
    } else if (this.gesture || this.native) {
      this.consume(event);
    }
  }

  midpoint(points) {
    return { clientX: (points[0].clientX + points[1].clientX) / 2, clientY: (points[0].clientY + points[1].clientY) / 2 };
  }

  distance(points) {
    return Math.hypot(points[1].clientX - points[0].clientX, points[1].clientY - points[0].clientY);
  }

  angle(points) {
    return Math.atan2(points[1].clientY - points[0].clientY, points[1].clientX - points[0].clientX);
  }

  pointerMove(event) {
    const previous = this.pointers.get(event.pointerId);
    if (!previous) return;
    this.pointers.set(event.pointerId, { ...previous, clientX: event.clientX, clientY: event.clientY });
    if (this.blocked) {
      this.consume(event);
      return;
    }
    const start = this.gesture;
    if (!start || this.native) return;
    this.consume(event);
    const points = Array.from(this.pointers.values());
    if (start.owner === 'adjustment') {
      const x = points.reduce((sum, point) => sum + point.clientX, 0) / 3 - start.x;
      const y = points.reduce((sum, point) => sum + point.clientY, 0) / 3 - start.y;
      if (!start.axis && Math.hypot(x, y) >= 12) start.axis = Math.abs(y) > Math.abs(x) ? 'vertical' : 'horizontal';
      if (start.axis === 'vertical' && this.options.adjustment.update(y) === false) {
        this.gesture = null;
        this.blocked = true;
      }
    } else if (start.owner === 'pan') {
      const dx = event.clientX - start.point.clientX;
      const dy = event.clientY - start.point.clientY;
      if (Math.hypot(dx, dy) < 5 && !start.moved) return;
      start.moved = this.suppressClick = this.collage.viewGestureMoved = true;
      this.immersiveSnapped = false;
      this.x = start.x + dx;
      this.y = start.y + dy;
      this.refresh();
    } else if (points.length === 2) {
      const midpoint = this.midpoint(points);
      if (!start.moved && points.every((point, index) =>
        Math.hypot(point.clientX - start.points[index].clientX, point.clientY - start.points[index].clientY) < 5)) return;
      start.moved = this.collage.viewGestureMoved = true;
      const factor = this.distance(points) / start.distance;
      if (start.owner === 'crop') {
        this.options.crop().applyGesture(start.crop, this.collage.getCanvasPoint(midpoint),
          factor, (this.angle(points) - start.angle) * 180 / Math.PI);
      } else {
        this.scale = start.scale;
        this.x = start.x;
        this.y = start.y;
        this.canvas.style.transform = `translate(${this.x}px, ${this.y}px) scale(${this.scale})`;
        this.zoomAt(start.scale * factor, start.midpoint);
        this.x += midpoint.clientX - start.midpoint.clientX;
        this.y += midpoint.clientY - start.midpoint.clientY;
        this.refresh();
      }
    }
  }

  pointerUp(event, cancelled) {
    if (event.type === 'lostpointercapture' && this.workspace.hasPointerCapture(event.pointerId)) return;
    if (!this.pointers.has(event.pointerId)) return;
    if (this.gesture || this.native || this.blocked) this.consume(event);
    this.pointers.delete(event.pointerId);
    if (this.gesture?.owner === 'adjustment') {
      this.options.adjustment.finish(!cancelled);
      this.gesture = null;
      this.blocked = !!this.pointers.size;
    }
    if (cancelled) {
      this.collage.viewGestureMoved = true;
      this.cancel(true);
    } else if (this.pointers.size && (this.native || (this.gesture && this.gesture.owner !== 'pan'))) {
      this.gesture = this.native = null;
      this.blocked = true;
    } else if (!this.pointers.size) {
      this.gesture = null;
      this.blocked = false;
      this.options.crop()?.finishDirect?.(true);
    }
    if (this.workspace.hasPointerCapture(event.pointerId)) this.workspace.releasePointerCapture(event.pointerId);
  }

  cancel(cancelSource = false) {
    const gesture = this.gesture;
    const native = this.native;
    if (gesture?.owner === 'adjustment') this.options.adjustment.finish(!cancelSource);
    this.options.crop()?.finishDirect?.(!cancelSource);
    this.gesture = this.native = null;
    this.blocked = false;
    this.wheelOwner = null;
    this.spaceHeld = false;
    if (gesture || native) this.suppressClick = this.collage.viewGestureMoved = true;
    for (const id of this.pointers.keys()) {
      if (this.workspace.hasPointerCapture(id)) this.workspace.releasePointerCapture(id);
    }
    this.pointers.clear();
    // View navigation is not a document edit; cancellation leaves its last visible position.
  }

  nativeGesture(event) {
    if (event.target.closest('button, input, select, textarea, a, .separator-controls, [data-view-controls]')) return;
    this.consume(event);
    if (this.blocked) return;
    if (event.type === 'gestureend') {
      if (this.native?.owner === 'crop') this.options.crop()?.finishDirect?.(true);
      this.native = null;
      return;
    }
    if (this.gesture && this.gesture.owner !== 'pan') return;
    if (event.type === 'gesturestart') {
      if (this.geometryBusy()) return;
      this.options.swap()?.cancelDrag();
      const point = Number.isFinite(event.clientX) && Number.isFinite(event.clientY) ? event : this.center();
      const crop = this.options.crop();
      const first = this.pointers.values().next().value;
      const anchor = this.collage.mode === 'kaleidoscope' && first
        ? { clientX: first.startClientX, clientY: first.startClientY } : point;
      if (crop?.direct && crop.directTimer) crop.finishDirect?.(true);
      if (!this.panMode && !crop?.active && this.collage.mode === 'kaleidoscope' && this.collage.containsCanvasPoint(anchor)) {
        crop?.startSource?.();
      }
      this.native = {
        owner: !this.panMode && crop?.active && this.collage.containsCanvasPoint(anchor) ? 'crop' : 'view',
        point: { clientX: point.clientX, clientY: point.clientY },
        scale: this.scale, x: this.x, y: this.y,
        crop: !this.panMode && crop?.active ? crop.gestureState(this.collage.getCanvasPoint(point), this.collage.getCanvasPoint(anchor)) : null,
      };
      crop?.pointers.clear();
      if (crop) crop.canvasClickMoved = true;
      this.gesture = null;
      this.suppressClick = true;
    } else if (this.native) {
      this.collage.viewGestureMoved = true;
      const start = this.native;
      start.moved ||= Math.abs(event.scale - 1) > 0.06 || Math.abs(event.rotation || 0) > 5;
      if (start.owner === 'crop') {
        this.options.crop().applyGesture(start.crop, this.collage.getCanvasPoint(start.point), event.scale, event.rotation || 0);
      } else {
        this.scale = start.scale;
        this.x = start.x;
        this.y = start.y;
        this.canvas.style.transform = `translate(${this.x}px, ${this.y}px) scale(${this.scale})`;
        this.zoomAt(start.scale * event.scale, start.point);
      }
    }
  }
}
