const IMAGE_SWAP_DRAG_THRESHOLD = 6;
const IMAGE_SWAP_TOUCH_HOLD = 450;
const IMAGE_SWAP_TOUCH_SLOP = 10;

class ImageSwapController {
  constructor(collage) {
    this.collage = collage;
    this.canvas = collage.canvasElement;
    this.trigger = document.getElementById('image-edit-trigger');
    this.sourceOutline = document.getElementById('image-swap-source');
    this.targetOutline = document.getElementById('image-swap-target');
    this.preview = document.getElementById('image-swap-preview');
    this.drag = null;
    this.setupListeners();
  }

  setupListeners() {
    observeViewportChanges(() => {
      if (this.drag) this.cancelDrag();
    });
    for (const element of [this.canvas, this.trigger]) {
      element.addEventListener('pointerdown', event => this.pointerDown(event));
      element.addEventListener('touchstart', event => this.touchStart(event), { passive: true });
      element.addEventListener('contextmenu', event => {
        if (this.drag?.kind === 'touch') event.preventDefault();
      });
    }
    window.addEventListener('pointermove', event => this.pointerMove(event));
    window.addEventListener('pointerup', event => this.pointerUp(event));
    window.addEventListener('pointercancel', event => this.pointerCancel(event));
    window.addEventListener('lostpointercapture', event => this.pointerCancel(event));
    window.addEventListener('touchstart', event => {
      if (event.touches.length > 1 && this.drag?.kind === 'touch') this.cancelDrag();
    }, { passive: true });
    window.addEventListener('touchmove', event => this.touchMove(event), { passive: false });
    window.addEventListener('touchend', event => this.touchEnd(event), { passive: false });
    window.addEventListener('touchcancel', event => {
      if (Array.from(event.changedTouches).some(item => item.identifier === this.cancelledTouchId)) {
        this.cancelledTouchId = null;
      }
      if (this.drag?.kind === 'touch') this.cancelDrag();
    });
    window.addEventListener('click', event => {
      if (!this.suppressClick) return;
      this.suppressClick = false;
      event.preventDefault();
      event.stopImmediatePropagation();
    }, true);
    window.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || !this.drag) return;
      if (this.drag.kind === 'pointer' && this.drag.active) this.cancelledPointerId = this.drag.id;
      if (this.drag.kind === 'touch' && this.drag.active) this.cancelledTouchId = this.drag.id;
      this.cancelDrag();
      event.preventDefault();
      event.stopPropagation();
    }, true);
    window.addEventListener('blur', () => {
      this.cancelledPointerId = null;
      this.cancelledTouchId = null;
      this.cancelDrag();
    });
  }

  beginDrag(kind, id, point) {
    if (this.collage.mode === 'kaleidoscope' || this.collage.viewport?.panMode) return false;
    const menu = document.getElementById('floating-menu');
    if (this.drag || this.collage.transformActive || this.collage.resizeActive ||
        menu?.getAttribute('aria-hidden') === 'false') return false;
    const canvasPoint = this.collage.getCanvasPoint(point);
    if (this.collage.separatorEditor?.isNearSeparator(point)) return false;
    const source = this.collage.getImageAtPoint(canvasPoint.x, canvasPoint.y);
    if (source === null || source >= this.collage.images.length) return false;
    this.drag = {
      kind, id, source, startX: point.clientX, startY: point.clientY,
      layout: this.collage.layout, image: this.collage.images[source], active: false,
    };
    return true;
  }

  pointerDown(event) {
    if (event.pointerType === 'touch' || event.button !== 0 || event.isPrimary === false) return;
    this.beginDrag('pointer', event.pointerId, event);
  }

  pointerMove(event) {
    const drag = this.drag;
    if (!drag || drag.kind !== 'pointer' || drag.id !== event.pointerId) return;
    if (!drag.active && Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) >= IMAGE_SWAP_DRAG_THRESHOLD) {
      this.canvas.setPointerCapture(event.pointerId);
      this.activateDrag(event);
    }
    if (drag.active) {
      event.preventDefault();
      this.updateDrag(event);
    }
  }

  pointerUp(event) {
    if (event.pointerId === this.cancelledPointerId) {
      this.cancelledPointerId = null;
      this.suppressNextClick();
      return;
    }
    const drag = this.drag;
    if (!drag || drag.kind !== 'pointer' || drag.id !== event.pointerId) return;
    if (drag.active) {
      this.finishDrag(event);
      this.suppressNextClick();
    } else {
      this.cancelDrag();
    }
  }

  pointerCancel(event) {
    if (event.type === 'pointercancel' && event.pointerId === this.cancelledPointerId) this.cancelledPointerId = null;
    if (this.drag?.kind === 'pointer' && this.drag.id === event.pointerId) this.cancelDrag();
  }

  touchStart(event) {
    if (event.touches.length !== 1) {
      if (this.drag?.kind === 'touch') this.cancelDrag();
      return;
    }
    const touch = event.changedTouches[0];
    if (!touch || !this.beginDrag('touch', touch.identifier, touch)) return;
    const drag = this.drag;
    drag.timer = setTimeout(() => {
      if (this.drag === drag && !this.collage.transformActive && !this.collage.resizeActive) {
        this.activateDrag({ clientX: drag.startX, clientY: drag.startY });
      }
    }, IMAGE_SWAP_TOUCH_HOLD);
  }

  touchMove(event) {
    const drag = this.drag;
    if (!drag || drag.kind !== 'touch') return;
    if (event.touches.length !== 1) {
      this.cancelDrag();
      return;
    }
    const touch = Array.from(event.touches).find(item => item.identifier === drag.id);
    if (!touch) return;
    if (!drag.active && Math.hypot(touch.clientX - drag.startX, touch.clientY - drag.startY) > IMAGE_SWAP_TOUCH_SLOP) {
      this.cancelDrag();
    } else if (drag.active) {
      event.preventDefault();
      this.updateDrag(touch);
    }
  }

  touchEnd(event) {
    const cancelledTouch = Array.from(event.changedTouches).find(item => item.identifier === this.cancelledTouchId);
    if (cancelledTouch) {
      this.cancelledTouchId = null;
      event.preventDefault();
      this.suppressNextClick();
      return;
    }
    const drag = this.drag;
    if (!drag || drag.kind !== 'touch') return;
    const touch = Array.from(event.changedTouches).find(item => item.identifier === drag.id);
    if (!touch) return;
    if (drag.active && event.touches.length === 0) {
      event.preventDefault();
      this.finishDrag(touch);
      this.suppressNextClick();
    } else {
      this.cancelDrag();
    }
  }

  activateDrag(point) {
    const drag = this.drag;
    if (!drag || this.collage.transformActive || this.collage.resizeActive ||
        drag.layout !== this.collage.layout || drag.image !== this.collage.images[drag.source]) {
      this.cancelDrag();
      return;
    }
    drag.active = true;
    clearTimeout(drag.timer);
    this.collage.hideFloatingMenu();
    this.canvas.classList.add('is-swapping');
    const cell = this.collage.getInnerCell(this.collage.layout.cells[drag.source]);
    const scale = Math.min(120 / cell.width, 90 / cell.height);
    this.preview.width = Math.max(1, Math.round(cell.width * scale));
    this.preview.height = Math.max(1, Math.round(cell.height * scale));
    const previewContext = this.preview.getContext('2d');
    if (this.collage.layout.id === 'mesh') {
      previewContext.beginPath();
      for (const face of this.collage.layout.faces.filter(face => face.owner === drag.source)) {
        face.points.forEach((point, index) => {
          const x = (point.x * this.canvas.width - cell.x) * this.preview.width / cell.width;
          const y = (point.y * this.canvas.height - cell.y) * this.preview.height / cell.height;
          if (index) previewContext.lineTo(x, y);
          else previewContext.moveTo(x, y);
        });
        previewContext.closePath();
      }
      previewContext.clip();
    }
    previewContext.drawImage(
      this.canvas, cell.x, cell.y, cell.width, cell.height,
      0, 0, this.preview.width, this.preview.height,
    );
    this.preview.dataset.touch = String(drag.kind === 'touch');
    this.preview.hidden = false;
    this.positionOutline(this.sourceOutline, drag.source);
    this.updateDrag(point);
  }

  positionOutline(element, index) {
    const mapping = canvasScreenMapping(this.canvas);
    const parent = element.parentElement.getBoundingClientRect();
    const cell = this.collage.getInnerCell(this.collage.layout.cells[index]);
    const rect = mapping.bounds(cell);
    element.style.left = `${rect.left - parent.left}px`;
    element.style.top = `${rect.top - parent.top}px`;
    element.style.width = `${rect.width}px`;
    element.style.height = `${rect.height}px`;
    element.hidden = false;
  }

  updateDrag(point) {
    const drag = this.drag;
    if (!drag?.active) return;
    if (this.collage.transformActive || this.collage.resizeActive ||
        drag.layout !== this.collage.layout || drag.image !== this.collage.images[drag.source]) {
      if (drag.kind === 'pointer') this.cancelledPointerId = drag.id;
      else this.cancelledTouchId = drag.id;
      this.cancelDrag();
      return;
    }
    const parent = this.preview.parentElement.getBoundingClientRect();
    this.preview.style.left = `${point.clientX - parent.left}px`;
    this.preview.style.top = `${point.clientY - parent.top}px`;
    const canvasPoint = this.collage.getCanvasPoint(point);
    const target = this.collage.getImageAtPoint(canvasPoint.x, canvasPoint.y);
    if (target !== null && target !== drag.source && target < this.collage.images.length) {
      this.positionOutline(this.targetOutline, target);
    } else {
      this.targetOutline.hidden = true;
    }
  }

  finishDrag(point) {
    const drag = this.drag;
    if (!drag?.active) return;
    const canvasPoint = this.collage.getCanvasPoint(point);
    const target = this.collage.getImageAtPoint(canvasPoint.x, canvasPoint.y);
    const canSwap = !this.collage.transformActive && !this.collage.resizeActive &&
      drag.layout === this.collage.layout && drag.image === this.collage.images[drag.source] &&
      target !== null && target !== drag.source && target < this.collage.images.length;
    this.cancelDrag();
    if (!canSwap) return;
    [this.collage.images[drag.source], this.collage.images[target]] =
      [this.collage.images[target], this.collage.images[drag.source]];
    if (this.collage.selectedImageIndex === drag.source) this.collage.selectedImageIndex = target;
    else if (this.collage.selectedImageIndex === target) this.collage.selectedImageIndex = drag.source;
    this.collage.render();
    this.collage.onChange?.();
  }

  cancelDrag() {
    const drag = this.drag;
    if (!drag) return;
    this.drag = null;
    clearTimeout(drag.timer);
    if (drag.kind === 'pointer' && this.canvas.hasPointerCapture?.(drag.id)) {
      this.canvas.releasePointerCapture(drag.id);
    }
    this.canvas.classList.remove('is-swapping');
    this.sourceOutline.hidden = true;
    this.targetOutline.hidden = true;
    this.preview.hidden = true;
  }

  suppressNextClick() {
    this.suppressClick = true;
    setTimeout(() => { this.suppressClick = false; }, 0);
  }
}
