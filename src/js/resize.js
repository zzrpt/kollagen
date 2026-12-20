class CanvasResizeEditor {
  constructor(collage, onFinish, onError) {
    this.collage = collage;
    this.canvas = collage.canvasElement;
    this.onFinish = onFinish;
    this.onError = onError;
    this.frame = document.getElementById('resize-frame');
    this.panel = document.getElementById('resize-panel');
    this.preview = document.getElementById('resize-preview');
    this.canvasWrapper = this.canvas.parentElement;
    this.canvasHome = this.canvasWrapper?.parentElement;
    this.canvasNextSibling = this.canvasWrapper?.nextSibling;
    this.frameHome = this.frame.parentElement;
    this.frameNextSibling = this.frame.nextSibling;
    this.widthInput = document.getElementById('resize-width');
    this.heightInput = document.getElementById('resize-height');
    this.constrainInput = document.getElementById('resize-constrain');
    this.error = document.getElementById('resize-error');
    this.active = false;

    this.frame.querySelectorAll('.resize-handle').forEach(handle => {
      handle.addEventListener('pointerdown', event => this.pointerDown(event));
      handle.addEventListener('pointermove', event => this.pointerMove(event));
      handle.addEventListener('pointerup', event => this.pointerUp(event));
      handle.addEventListener('pointercancel', event => this.pointerUp(event, true));
      handle.addEventListener('lostpointercapture', event => this.pointerUp(event, true));
      handle.addEventListener('keydown', event => this.handleKeydown(event));
    });
    document.getElementById('resize-size-form').addEventListener('submit', event => {
      event.preventDefault();
      this.finish(true);
    });
    for (const [dimension, input] of [['width', this.widthInput], ['height', this.heightInput]]) {
      input.addEventListener('input', () => { this.pendingDimension = dimension; });
      input.addEventListener('blur', () => { if (this.active) this.applyPending(); });
    }
    this.constrainInput.addEventListener('change', () => {
      if (this.constrainInput.checked && !this.pendingDimension) this.updateRatio();
    });
    document.getElementById('resize-done').addEventListener('click', () => this.finish(true));
    document.getElementById('resize-cancel').addEventListener('click', () => this.finish(false));
    observeViewportChanges(() => {
      if (!this.active) return;
      if (this.drag) this.endDrag(true);
      this.syncMobilePreview();
      this.positionFrame();
    });
  }

  start() {
    if (this.active) return;
    this.collage.separatorEditor?.hide();
    this.originalSettings = { ...this.collage.settings };
    this.active = true;
    this.collage.resizeActive = true;
    this.collage.hideFloatingMenu();
    document.getElementById('editor').classList.add('resize-active');
    this.frame.setAttribute('aria-hidden', 'false');
    this.panel.setAttribute('aria-hidden', 'false');
    this.syncMobilePreview();
    if (window.innerWidth <= 768) this.preview.parentElement.scrollTop = 0;
    this.error.hidden = true;
    this.pendingDimension = null;
    this.constrainInput.checked = true;
    this.updateRatio();
    this.syncInputs();
    this.positionFrame();
    document.getElementById(window.innerWidth <= 768 ? 'resize-cancel' : 'resize-width').focus();
  }

  finish(commit, focusCanvas = true) {
    if (!this.active) return true;
    if (this.drag) this.endDrag(true);
    if (commit && !this.applyPending()) return false;
    if (!commit) {
      try {
        this.collage.setCanvasSize(this.originalSettings);
      } catch (error) {
        this.onError(error);
      }
    }
    this.active = false;
    this.collage.resizeActive = false;
    document.getElementById('editor').classList.remove('resize-active');
    this.syncMobilePreview();
    this.frame.setAttribute('aria-hidden', 'true');
    this.panel.setAttribute('aria-hidden', 'true');
    this.onFinish();
    if (focusCanvas) this.canvas.focus();
    return true;
  }

  syncMobilePreview() {
    if (!this.canvasHome || !this.frameHome) return;
    const mobile = this.active && window.innerWidth <= 768;
    if (mobile && this.canvasWrapper.parentElement !== this.preview) {
      this.preview.append(this.canvasWrapper, this.frame);
    } else if (!mobile && this.canvasWrapper.parentElement === this.preview) {
      this.canvasHome.insertBefore(this.canvasWrapper, this.canvasNextSibling);
      this.frameHome.insertBefore(this.frame, this.frameNextSibling);
    }
  }

  updateRatio() {
    this.ratio = this.canvas.width / this.canvas.height;
  }

  applyPending() {
    if (!this.pendingDimension) return true;
    let width = Number(this.widthInput.value);
    let height = Number(this.heightInput.value);
    if (this.constrainInput.checked) {
      if (this.pendingDimension === 'width') height = Math.round(width / this.ratio);
      else width = Math.round(height * this.ratio);
    }
    if (!this.apply(width, height)) return false;
    this.pendingDimension = null;
    if (!this.constrainInput.checked) this.updateRatio();
    this.positionFrame();
    return true;
  }

  positionFrame(rect = this.canvas.getBoundingClientRect()) {
    const origin = this.preview && this.frame.parentElement === this.preview
      ? this.preview.getBoundingClientRect() : { left: 0, top: 0 };
    Object.assign(this.frame.style, {
      left: `${rect.left - origin.left}px`, top: `${rect.top - origin.top}px`,
      width: `${rect.width}px`, height: `${rect.height}px`,
    });
  }

  syncInputs() {
    this.widthInput.value = this.canvas.width;
    this.heightInput.value = this.canvas.height;
  }

  apply(width, height) {
    if (!isValidCustomSize(width, height)) {
      this.error.textContent = 'Enter whole numbers from 1 to 8192, with no more than 16.7 megapixels total.';
      this.error.hidden = false;
      return false;
    }
    if (width === this.canvas.width && height === this.canvas.height) {
      this.error.hidden = true;
      this.syncInputs();
      return true;
    }
    try {
      this.collage.setCanvasSize({
        canvasSize: 'custom', canvasOrientation: null, customWidth: width, customHeight: height,
      });
    } catch (error) {
      this.onError(error);
      this.error.textContent = 'This canvas size could not be applied. Try a smaller size.';
      this.error.hidden = false;
      return false;
    }
    this.error.hidden = true;
    this.syncInputs();
    return true;
  }

  pointerDown(event) {
    if (!this.active || this.drag || (event.pointerType === 'mouse' && event.button !== 0)) return;
    event.preventDefault();
    if (!this.applyPending()) return;
    const rect = this.canvas.getBoundingClientRect();
    this.drag = {
      handle: event.currentTarget, edge: event.currentTarget.dataset.edge, pointerId: event.pointerId,
      x: event.clientX, y: event.clientY, rect,
      width: this.canvas.width, height: this.canvas.height,
      settings: { ...this.collage.settings },
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    Object.assign(this.canvas.style, {
      position: 'fixed', left: `${rect.left}px`, top: `${rect.top}px`,
      width: `${rect.width}px`, height: `${rect.height}px`, maxWidth: 'none', maxHeight: 'none', zIndex: '70',
    });
  }

  pointerMove(event) {
    if (!this.drag || event.pointerId !== this.drag.pointerId) return;
    event.preventDefault();
    this.drag.next = { x: event.clientX, y: event.clientY };
    if (!this.frameRequest) {
      this.frameRequest = requestAnimationFrame(() => {
        this.frameRequest = null;
        this.updateDrag();
      });
    }
  }

  updateDrag() {
    const drag = this.drag;
    if (!drag?.next) return;
    const { edge, rect } = drag;
    const dx = (drag.next.x - drag.x) * drag.width / rect.width;
    const dy = (drag.next.y - drag.y) * drag.height / rect.height;
    let width = Math.max(1, Math.min(MAX_CUSTOM_DIMENSION, Math.round(drag.width +
      (edge.includes('e') ? dx : edge.includes('w') ? -dx : 0))));
    let height = Math.max(1, Math.min(MAX_CUSTOM_DIMENSION, Math.round(drag.height +
      (edge.includes('s') ? dy : edge.includes('n') ? -dy : 0))));
    if (width * height > MAX_CUSTOM_AREA) {
      if (!/[ew]/.test(edge)) height = Math.max(1, Math.floor(MAX_CUSTOM_AREA / width));
      else if (!/[ns]/.test(edge)) width = Math.max(1, Math.floor(MAX_CUSTOM_AREA / height));
      else {
        const scale = Math.sqrt(MAX_CUSTOM_AREA / (width * height));
        width = Math.max(1, Math.floor(width * scale));
        height = Math.max(1, Math.floor(height * scale));
      }
    }
    if (!this.apply(width, height)) return;
    const displayWidth = rect.width * width / drag.width;
    const displayHeight = rect.height * height / drag.height;
    const nextRect = {
      left: edge.includes('w') ? rect.left + rect.width - displayWidth : rect.left,
      top: edge.includes('n') ? rect.top + rect.height - displayHeight : rect.top,
      width: displayWidth, height: displayHeight,
    };
    Object.assign(this.canvas.style, {
      left: `${nextRect.left}px`, top: `${nextRect.top}px`,
      width: `${nextRect.width}px`, height: `${nextRect.height}px`,
    });
    this.positionFrame(nextRect);
  }

  pointerUp(event, cancelled = false) {
    if (!this.drag || event.pointerId !== this.drag.pointerId) return;
    if (!cancelled) {
      this.drag.next = { x: event.clientX, y: event.clientY };
      this.updateDrag();
    }
    this.endDrag(cancelled);
  }

  endDrag(cancelled) {
    if (!this.drag) return;
    if (this.frameRequest) cancelAnimationFrame(this.frameRequest);
    this.frameRequest = null;
    const drag = this.drag;
    this.drag = null;
    if (drag.handle.hasPointerCapture?.(drag.pointerId)) drag.handle.releasePointerCapture(drag.pointerId);
    if (cancelled) {
      try {
        this.collage.setCanvasSize(drag.settings);
      } catch (error) {
        this.onError(error);
      }
      this.syncInputs();
    }
    for (const property of ['position', 'left', 'top', 'width', 'height', 'maxWidth', 'maxHeight', 'zIndex']) {
      this.canvas.style[property] = '';
    }
    this.positionFrame();
    this.updateRatio();
  }

  handleKeydown(event) {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
    if (!this.applyPending()) {
      event.preventDefault();
      return;
    }
    const edge = event.currentTarget.dataset.edge;
    const step = event.shiftKey ? 10 : 1;
    let width = this.canvas.width;
    let height = this.canvas.height;
    if (event.key === 'ArrowRight' && /[ew]/.test(edge)) width += edge.includes('e') ? step : -step;
    else if (event.key === 'ArrowLeft' && /[ew]/.test(edge)) width += edge.includes('e') ? -step : step;
    else if (event.key === 'ArrowDown' && /[ns]/.test(edge)) height += edge.includes('s') ? step : -step;
    else if (event.key === 'ArrowUp' && /[ns]/.test(edge)) height += edge.includes('s') ? -step : step;
    else return;
    event.preventDefault();
    if (this.apply(width, height)) {
      this.updateRatio();
      this.positionFrame();
    }
  }
}
