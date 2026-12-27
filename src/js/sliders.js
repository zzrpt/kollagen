const SLIDER_DEFINITIONS = Object.freeze({
  'outer-roundness': { label: 'Outer shape', min: 0, max: 100, defaultValue: 0, unit: '%' },
  'border-width': { label: 'Outer border', min: 0, max: 100, defaultValue: 15, unit: 'px' },
  'image-gap': { label: 'Image gap', min: 0, max: 100, defaultValue: 15, unit: 'px' },
  'corner-radius': { label: 'Image corners', min: 0, max: 1000, defaultValue: 0, unit: 'px' },
  'crop-zoom': { label: 'Image zoom', min: 50, max: 400, defaultValue: 100, unit: '%', output: 'crop-zoom-value' },
  'crop-rotation': { label: 'Image rotation', min: -180, max: 180, defaultValue: 0, unit: '\u00b0', output: 'crop-rotation-value' },
  'adj-brightness': { label: 'Brightness', min: -100, max: 100, defaultValue: 0, unit: '' },
  'adj-contrast': { label: 'Contrast', min: -100, max: 100, defaultValue: 0, unit: '' },
  'adj-saturation': { label: 'Saturation', min: -100, max: 100, defaultValue: 0, unit: '' },
  'adj-hue': { label: 'Hue', min: -180, max: 180, defaultValue: 0, unit: '\u00b0' },
  'adj-sharpness': { label: 'Sharpness', min: 0, max: 100, defaultValue: 0, unit: '%' },
  'adj-opacity': { label: 'Opacity', min: 0, max: 100, defaultValue: 100, unit: '%' },
  'adj-filter': { label: 'Filter amount', min: 0, max: 100, defaultValue: 100, unit: '%' },
  'pattern-segments': { label: 'Segments', min: 2, max: 32, defaultValue: 8, unit: '' },
  'pattern-rotation': { label: 'Pattern rotation', min: -180, max: 180, defaultValue: 0, unit: '\u00b0', snap: 15, precision: 'pattern-rotation-value' },
  'twirl-amount': { label: 'Twirl', min: -360, max: 360, defaultValue: 0, unit: '\u00b0' },
  'twirl-shift': { label: 'Ring shift', min: -100, max: 100, defaultValue: 0, unit: '%' },
  'twirl-shrink': { label: 'Ring shrink', min: 0, max: 100, defaultValue: 0, unit: '%' },
  'twirl-rings': { label: 'Rings', min: 2, max: 12, defaultValue: 4, unit: '' },
  'source-rotation': { label: 'Source rotation', min: -180, max: 180, defaultValue: 0, unit: '\u00b0', snap: 15, precision: 'source-rotation-value' },
  'source-zoom': { label: 'Source zoom', min: 25, max: 400, defaultValue: 100, unit: '%' },
  'source-pan-x': { label: 'Horizontal pan', min: -100, max: 100, defaultValue: 0, unit: '%' },
  'source-pan-y': { label: 'Vertical pan', min: -100, max: 100, defaultValue: 0, unit: '%' },
});
const SLIDER_DOUBLE_ACTION_DELAY = 400;
const SLIDER_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown']);

class SliderControls {
  constructor(root = document, callbacks = {}) {
    this.callbacks = callbacks;
    this.targets = new Map();
    this.blockedPointers = new Set();
    root.querySelectorAll('input[type="range"]').forEach(input => this.initialize(input));
    root.addEventListener('pointerdown', event => this.pointerDown(event), true);
    root.addEventListener('pointermove', event => this.pointerMove(event), true);
    root.addEventListener('pointerup', event => this.pointerUp(event), true);
    root.addEventListener('pointercancel', event => {
      if (this.active?.pointer?.id === event.pointerId) this.finish(true);
      this.blockedPointers.delete(event.pointerId);
    }, true);
    root.addEventListener('lostpointercapture', event => {
      if (this.active?.pointer?.id === event.pointerId) this.finish(true);
    }, true);
    window.addEventListener('blur', () => {
      this.finish(true);
      this.blockedPointers.clear();
    });
    root.addEventListener('keydown', event => this.keyDown(event), true);
    root.addEventListener('keyup', event => {
      if (!this.active?.keys?.delete(event.key)) return;
      if (!this.active.keys.size) this.finish();
    }, true);
    root.addEventListener('focusout', event => {
      if (this.active?.input === event.target && !this.active.pointer && !this.active.tap) this.finish();
    });
  }

  static setValue(id, value) {
    const definition = SLIDER_DEFINITIONS[id];
    if (!definition) throw new Error(`Unknown slider: ${id}`);
    const input = document.getElementById(id);
    input.value = value;
    const text = `${Math.round(Number(value))}${definition.unit}`;
    input.setAttribute('aria-valuetext', text);
    input.dataset.default = String(Number(value) === definition.defaultValue);
    const position = number => (number - definition.min) / (definition.max - definition.min) * 100;
    const origin = position(definition.min < 0 ? 0 : definition.min);
    const current = position(Number(value));
    input.style?.setProperty('--fill-start', `${Math.min(origin, current)}%`);
    input.style?.setProperty('--fill-end', `${Math.max(origin, current)}%`);
    const output = definition.output ? document.getElementById(definition.output) : input.nextElementSibling;
    if (definition.precision) {
      const precision = document.getElementById(definition.precision);
      if (precision.dataset.editing !== 'true') precision.value = Math.round(Number(value));
    } else if (output) output.textContent = text;
  }

  initialize(input) {
    const definition = SLIDER_DEFINITIONS[input.id];
    if (!definition) throw new Error(`Missing slider definition: ${input.id}`);
    if (input.dataset.sliderInitialized) return;
    input.dataset.sliderInitialized = 'true';
    input.min = definition.min;
    input.max = definition.max;
    input.step = 1;
    input.defaultValue = definition.defaultValue;
    input.setAttribute('aria-label', definition.label);
    input.title = `${definition.label}. ${definition.snap ? `Drag snaps to ${definition.snap}\u00b0; enter an exact value or use arrow keys. ` : ''}Double-click or double-tap to reset.`;
    SliderControls.setValue(input.id, definition.defaultValue);
    const output = definition.output ? document.getElementById(definition.output) : input.nextElementSibling;
    const reset = document.createElement('button');
    reset.type = 'button';
    reset.className = 'slider-reset';
    reset.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10a8.5 8.5 0 1 1 1.5 7M4 4.5V10h5.5"/></svg>';
    reset.title = `Reset ${definition.label.toLowerCase()} to ${definition.defaultValue}${definition.unit}`;
    reset.setAttribute('aria-label', reset.title);
    output.insertAdjacentElement('afterend', reset);
    const record = { input, output, reset, definition };
    for (const target of definition.precision ? [input, reset] : [input, output, reset]) this.targets.set(target, record);
    if (definition.precision) {
      const precision = document.getElementById(definition.precision);
      precision.min = definition.min;
      precision.max = definition.max;
      precision.step = 1;
      precision.addEventListener('input', () => { precision.dataset.editing = 'true'; });
      precision.addEventListener('change', () => {
        const value = Number(precision.value);
        precision.dataset.editing = 'false';
        if (precision.value.trim() === '' || !Number.isInteger(value) || value < definition.min || value > definition.max) {
          this.callbacks.invalid?.(definition.label, definition.min, definition.max);
          SliderControls.setValue(input.id, input.value);
          return;
        }
        this.begin(record);
        SliderControls.setValue(input.id, value);
        input.dispatchEvent(new Event('input', { bubbles: true }));
        this.finish();
      });
      precision.addEventListener('blur', () => {
        precision.dataset.editing = 'false';
        SliderControls.setValue(input.id, input.value);
      });
      precision.addEventListener('keydown', event => {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        event.stopPropagation();
        precision.value = input.value;
        precision.blur();
      });
    }
    reset.addEventListener('click', () => this.reset(record));
    input.addEventListener('input', event => {
      if (this.blockedPointers.size) {
        SliderControls.setValue(input.id, record.startValue);
        event.stopImmediatePropagation();
        return;
      }
      if (this.active !== record) {
        this.begin(record);
        this.deferFinish(0);
      }
      if (definition.snap && record.pointer) {
        const value = Number(input.value);
        const target = Math.round(value / definition.snap) * definition.snap;
        if (Math.abs(value - target) <= 2) input.value = target;
      }
      SliderControls.setValue(input.id, input.value);
    });
    input.addEventListener('change', () => {
      if (this.active === record && !record.pointer && !record.tap && !record.keys?.size) this.finish();
    });
  }

  begin(record) {
    if (this.active === record) {
      clearTimeout(this.timer);
      return;
    }
    this.finish();
    this.active = record;
    record.startValue = record.input.value;
    record.tap = null;
    record.keys = new Set();
    if (record.definition.document !== false) this.callbacks.begin?.(record.input.id);
  }

  deferFinish(delay) {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.finish(), delay);
  }

  finish(cancelled = false) {
    const record = this.active;
    clearTimeout(this.timer);
    if (!record) return;
    if (cancelled) {
      SliderControls.setValue(record.input.id, record.startValue);
      record.input.dispatchEvent(new Event('input', { bubbles: true }));
    }
    this.active = null;
    record.pointer = null;
    record.tap = null;
    record.keys.clear();
    if (record.definition.document !== false) {
      if (cancelled) this.callbacks.cancel?.(record.input.id);
      else this.callbacks.commit?.(record.input.id);
    }
  }

  reset(record) {
    this.begin(record);
    SliderControls.setValue(record.input.id, record.definition.defaultValue);
    record.input.dispatchEvent(new Event('input', { bubbles: true }));
    this.finish();
  }

  pointerDown(event) {
    if (event.isPrimary === false) {
      if (this.active?.pointer) {
        event.preventDefault();
        this.blockedPointers.add(this.active.pointer.id);
        this.blockedPointers.add(event.pointerId);
        this.finish(true);
      }
      return;
    }
    if (this.blockedPointers.size) {
      event.preventDefault();
      return;
    }
    const record = this.targets.get(event.target);
    if (!record) {
      this.finish();
      return;
    }
    if (event.target === record.reset || (event.pointerType === 'mouse' && event.button !== 0)) return;
    const tap = this.active === record ? record.tap : null;
    const second = tap && event.timeStamp - tap.time <= SLIDER_DOUBLE_ACTION_DELAY &&
      tap.type === event.pointerType && Math.hypot(event.clientX - tap.x, event.clientY - tap.y) <= 24;
    if (this.active === record && !second) this.finish();
    this.begin(record);
    record.tap = null;
    record.pointer = {
      id: event.pointerId, x: event.clientX, y: event.clientY, time: event.timeStamp,
      type: event.pointerType, second, moved: false,
    };
  }

  pointerMove(event) {
    const pointer = this.active?.pointer;
    if (pointer?.id !== event.pointerId) return;
    if (Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) > 6) pointer.moved = true;
  }

  pointerUp(event) {
    if (this.blockedPointers.delete(event.pointerId)) return;
    const record = this.active;
    const pointer = record?.pointer;
    if (pointer?.id !== event.pointerId) return;
    record.pointer = null;
    if (pointer.moved || event.timeStamp - pointer.time > SLIDER_DOUBLE_ACTION_DELAY) {
      this.finish();
    } else if (pointer.second) {
      event.preventDefault();
      this.reset(record);
    } else {
      // Wait for a second tap so its intermediate values never become separate Undo entries.
      record.tap = { x: event.clientX, y: event.clientY, time: event.timeStamp, type: pointer.type };
      this.deferFinish(SLIDER_DOUBLE_ACTION_DELAY);
    }
  }

  keyDown(event) {
    if (event.key === 'Escape' && this.active) {
      event.preventDefault();
      event.stopImmediatePropagation();
      this.finish(true);
      return;
    }
    const record = this.targets.get(event.target);
    if (record && event.target === record.input && SLIDER_KEYS.has(event.key) &&
        !event.ctrlKey && !event.metaKey && !event.altKey) {
      this.begin(record);
      record.keys.add(event.key);
    } else if (this.active && !['Shift', 'Control', 'Alt', 'Meta'].includes(event.key)) {
      this.finish();
    }
  }
}
