const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function createControls() {
  let time = 0;
  let timerId = 0;
  const timers = new Map();
  const elements = new Map();
  class Element {
    constructor(id) {
      this.id = id;
      this.dataset = {};
      this.listeners = new Map();
      this.attributes = {};
      this.nextElementSibling = { insertAdjacentElement() {} };
    }
    addEventListener(type, callback, capture = false) {
      const listeners = this.listeners.get(type) || [];
      listeners.push({ callback, capture });
      this.listeners.set(type, listeners);
    }
    setAttribute(key, value) { this.attributes[key] = value; }
    insertAdjacentElement() {}
    dispatchEvent(event) { send(event.type, this, event); }
  }
  const root = new Element('document');
  const window = new Element('window');
  const document = Object.assign(root, {
    getElementById: id => elements.get(id),
    createElement: () => new Element(),
    querySelectorAll: () => [...elements.values()].filter(element => element.id in definitions),
  });
  const context = {
    document, window,
    Event: class { constructor(type, options) { Object.assign(this, options, { type }); } },
    setTimeout(callback, delay) {
      timers.set(++timerId, { callback, due: time + delay });
      return timerId;
    },
    clearTimeout(id) { timers.delete(id); },
  };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../src/js/sliders.js'), 'utf8') +
    '\nglobalThis.Controls = SliderControls; globalThis.definitions = SLIDER_DEFINITIONS;', context);
  const definitions = context.definitions;
  for (const [id, definition] of Object.entries(definitions)) {
    elements.set(id, new Element(id));
    if (definition.output) elements.set(definition.output, new Element(definition.output));
    if (definition.precision) elements.set(definition.precision, new Element(definition.precision));
  }
  const model = Object.fromEntries(Object.entries(definitions).map(([id, definition]) => [id, definition.defaultValue]));
  let before;
  const undo = [];
  const invalid = [];
  const controls = new context.Controls(document, {
    begin() { before = { ...model }; },
    commit() {
      if (JSON.stringify(before) !== JSON.stringify(model)) undo.push(before);
    },
    cancel() {
      Object.assign(model, before);
      for (const [id, value] of Object.entries(model)) context.Controls.setValue(id, value);
    },
    invalid(...args) { invalid.push(args); },
  });
  for (const [id] of Object.entries(definitions)) {
    elements.get(id).addEventListener('input', () => {
      model[id] = Number(elements.get(id).value);
      if (id === 'border-width') {
        model['image-gap'] = model[id];
        context.Controls.setValue('image-gap', model[id]);
      }
    });
  }
  function send(type, target, options = {}) {
    const event = {
      type, target, timeStamp: time, pointerId: 1, pointerType: 'mouse', isPrimary: true,
      clientX: 20, clientY: 20, button: 0,
      preventDefault() { this.defaultPrevented = true; },
      stopImmediatePropagation() { this.stopped = true; },
      ...options,
    };
    const invoke = (element, capture) => {
      for (const listener of element.listeners?.get(type) || []) {
        if (listener.capture === capture && !event.stopped) listener.callback(event);
      }
    };
    invoke(root, true);
    invoke(target, false);
    if (target !== root) invoke(root, false);
    return event;
  }
  function advance(delay) {
    time += delay;
    for (const [id, timer] of [...timers]) {
      if (timer.due <= time) {
        timers.delete(id);
        timer.callback();
      }
    }
  }
  function input(id, value) {
    const target = elements.get(id);
    target.value = value;
    send('input', target);
  }
  return { controls, elements, model, undo, invalid, send, input, advance, window };
}

test('a range drag groups live linked-spacing updates into one commit', () => {
  const { elements, model, undo, send, input } = createControls();
  const slider = elements.get('border-width');
  send('pointerdown', slider);
  for (const value of [20, 35, 60]) {
    send('pointermove', slider, { clientX: value + 20 });
    input(slider.id, value);
  }
  assert.equal(model['image-gap'], 60);
  assert.equal(undo.length, 0);
  send('pointerup', slider);
  send('change', slider);
  assert.equal(undo.length, 1);
  assert.equal(undo[0]['border-width'], 15);
  assert.equal(undo[0]['image-gap'], 15);
});

test('segment slider groups its full range into one edit and resets to eight', () => {
  const { controls, elements, model, undo, send, input } = createControls();
  const slider = elements.get('pattern-segments');
  assert.equal(slider.min, 2);
  assert.equal(slider.max, 32);
  send('pointerdown', slider);
  for (const value of [3, 7, 32]) {
    send('pointermove', slider, { clientX: value + 30 });
    input(slider.id, value);
  }
  send('pointerup', slider);
  assert.equal(model[slider.id], 32);
  assert.equal(undo.length, 1);
  assert.equal(undo[0][slider.id], 8);
  send('click', controls.targets.get(slider).reset);
  assert.equal(model[slider.id], 8);
  assert.equal(undo.length, 2);
});

test('both rotation sliders snap pointer edits to nearby 15-degree angles while keyboard edits remain precise', () => {
  for (const id of ['pattern-rotation', 'source-rotation']) {
    for (const pointerType of ['mouse', 'touch']) {
      const { elements, model, undo, send, input } = createControls();
      const slider = elements.get(id);
      send('pointerdown', slider, { pointerType });
      for (const [value, expected] of [[13, 15], [28, 30], [47, 45], [88, 90], [-44, -45], [-91, -90], [42, 42]]) {
        send('pointermove', slider, { clientX: value + 120, pointerType });
        input(id, value);
        assert.equal(model[id], expected);
      }
      send('pointerup', slider, { pointerType });
      assert.equal(undo.length, 1);
      send('keydown', slider, { key: 'ArrowRight' });
      input(id, 44);
      send('keyup', slider, { key: 'ArrowRight' });
      assert.equal(model[id], 44);
      assert.equal(undo.length, 2);
    }
  }
});

test('exact rotation entry preserves nearby angles and rejects invalid values without changing history', () => {
  for (const id of ['pattern-rotation', 'source-rotation']) {
    const { controls, elements, model, undo, invalid, send } = createControls();
    const precision = elements.get(`${id}-value`);
    send('focus', precision);
    precision.value = '-44';
    send('change', precision);
    assert.equal(model[id], -44);
    assert.equal(undo.length, 1);
    precision.value = '-43';
    send('input', precision);
    controls.constructor.setValue(id, -44);
    assert.equal(precision.value, '-43');
    send('change', precision);
    assert.equal(model[id], -43);
    assert.equal(undo.length, 2);
    for (const value of ['', '181', '-181', '2.5']) {
      precision.value = value;
      send('change', precision);
      assert.equal(model[id], -43);
      assert.equal(precision.value, -43);
    }
    assert.equal(invalid.length, 4);
    assert.equal(undo.length, 2);

  }
});

test('double-clicks and double-taps on the track or value reset without intermediate commits', () => {
  for (const pointerType of ['mouse', 'touch']) {
    const { elements, model, undo, send, input, advance } = createControls();
    const slider = elements.get('adj-brightness');
    model[slider.id] = 45;
    slider.value = 45;
    for (let tap = 0; tap < 2; tap++) {
      const target = tap ? slider.nextElementSibling : slider;
      send('pointerdown', target, { pointerType });
      if (!tap) input(slider.id, 80);
      advance(30);
      send('pointerup', target, { pointerType });
      advance(70);
    }
    advance(500);
    assert.equal(model[slider.id], 0);
    assert.equal(undo.length, 1);
    assert.equal(undo[0][slider.id], 45);
  }
});

test('a drag following a tap and distant taps do not accidentally reset', () => {
  for (const moved of [false, true]) {
    const { elements, model, undo, send, input, advance } = createControls();
    const slider = elements.get('border-width');
    send('pointerdown', slider);
    input(slider.id, 30);
    send('pointerup', slider);
    advance(80);
    send('pointerdown', slider, { clientX: moved ? 20 : 100 });
    send('pointermove', slider, { clientX: 120 });
    input(slider.id, 70);
    send('pointerup', slider, { clientX: 120 });
    advance(500);
    assert.equal(model[slider.id], 70);
    assert.equal(undo.length, moved ? 1 : 2);
  }
});

test('repeated keyboard changes group until release; explicit Reset is one accessible action', () => {
  const { controls, elements, model, undo, send, input } = createControls();
  const slider = elements.get('adj-opacity');
  for (const value of [99, 98, 97]) {
    send('keydown', slider, { key: 'ArrowLeft' });
    input(slider.id, value);
    send('change', slider);
  }
  assert.equal(undo.length, 0);
  send('keyup', slider, { key: 'ArrowLeft' });
  assert.equal(undo.length, 1);
  const reset = controls.targets.get(slider).reset;
  assert.match(reset.attributes['aria-label'], /opacity.*100%/);
  send('click', reset);
  assert.equal(model[slider.id], 100);
  assert.equal(undo.length, 2);
  send('click', reset);
  assert.equal(undo.length, 2);
});

test('Escape, pointer cancellation, capture loss and window blur restore linked values without history', () => {
  for (const type of ['keydown', 'pointercancel', 'lostpointercapture', 'blur']) {
    const { elements, model, undo, send, input, window } = createControls();
    const slider = elements.get('border-width');
    send('pointerdown', slider);
    input(slider.id, 60);
    send(type, type === 'blur' ? window : slider, { key: 'Escape' });
    assert.equal(model[slider.id], 15);
    assert.equal(model['image-gap'], 15);
    assert.equal(undo.length, 0);
  }
});

test('a second touch cancels rather than resetting and blocks stray input until both fingers lift', () => {
  const { elements, model, undo, send, input } = createControls();
  const slider = elements.get('border-width');
  send('pointerdown', slider, { pointerType: 'touch' });
  input(slider.id, 70);
  send('pointerdown', slider, { pointerType: 'touch', pointerId: 2, isPrimary: false });
  input(slider.id, 80);
  send('pointerup', slider, { pointerId: 1 });
  input(slider.id, 90);
  send('pointerup', slider, { pointerId: 2 });
  assert.equal(model[slider.id], 15);
  assert.equal(model['image-gap'], 15);
  assert.equal(undo.length, 0);
});

test('assistive input changes commit once', () => {
  const { elements, undo, input, advance } = createControls();
  input('crop-rotation', -40);
  input('adj-brightness', 20);
  advance(0);
  assert.equal(undo.length, 2);
  assert.equal(elements.get('crop-rotation-value').textContent, '-40\u00b0');
});
