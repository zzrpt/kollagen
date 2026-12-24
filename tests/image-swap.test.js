const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function createFixture() {
  const handlers = { window: {}, canvas: {}, trigger: {} };
  const timers = new Map();
  let nextTimer = 0;
  const parent = { getBoundingClientRect: () => ({ left: 0, top: 0 }) };
  const outline = () => ({ hidden: true, style: {}, parentElement: parent });
  const sourceOutline = outline();
  const targetOutline = outline();
  let previewDraws = 0;
  const preview = {
    hidden: true, style: {}, dataset: {}, parentElement: parent,
    getContext: () => ({ drawImage() { previewDraws++; } }),
  };
  const canvas = {
    width: 300, height: 100,
    classList: { add() {}, remove() {} },
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 300, height: 100 }),
    addEventListener(name, handler) { handlers.canvas[name] = handler; },
    setPointerCapture(id) { this.captured = id; },
    hasPointerCapture(id) { return this.captured === id; },
    releasePointerCapture() { this.captured = null; },
  };
  const trigger = { addEventListener(name, handler) { handlers.trigger[name] = handler; } };
  const menu = { getAttribute: () => 'true' };
  const elements = {
    'image-edit-trigger': trigger, 'image-swap-source': sourceOutline,
    'image-swap-target': targetOutline, 'image-swap-preview': preview, 'floating-menu': menu,
  };
  const context = {
    document: { getElementById: id => elements[id] },
    window: { addEventListener(name, handler) { handlers.window[name] = handler; } },
    setTimeout(callback, delay) {
      const id = ++nextTimer;
      timers.set(id, { callback, delay });
      return id;
    },
    clearTimeout(id) { timers.delete(id); },
  };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../src/js/canvas.js'), 'utf8'), context);
  const source = fs.readFileSync(path.join(__dirname, '../src/js/swap.js'), 'utf8');
  vm.runInContext(`${source}\nglobalThis.ImageSwapController = ImageSwapController;`, context);
  const layout = {
    id: 'custom',
    cells: [
      { x: 0, y: 0, width: 100, height: 100 },
      { x: 100, y: 0, width: 200, height: 100 },
    ],
  };
  const images = [
    { src: 'first', zoom: 130, panX: 0.2, flip: { x: -1, y: 1 } },
    { src: 'second', rotation: 90, brightness: 25 },
  ];
  const collage = {
    canvasElement: canvas, images, layout, selectedImageIndex: 0,
    getCanvasPoint: point => ({ x: point.clientX, y: point.clientY }),
    getImageAtPoint(x, y) {
      if (x < 0 || x >= 300 || y < 0 || y >= 100) return null;
      return x < 100 ? 0 : 1;
    },
    getInnerCell: cell => cell,
    hideFloatingMenu() { this.menuHidden = true; },
    render() { this.renderCount = (this.renderCount || 0) + 1; },
    onChange() { this.changeCount = (this.changeCount || 0) + 1; },
  };
  const controller = new context.ImageSwapController(collage);
  const fireHold = () => {
    const timer = [...timers.entries()].find(([, item]) => item.delay === 450);
    assert.ok(timer, 'touch hold timer was scheduled');
    timers.delete(timer[0]);
    timer[1].callback();
  };
  return { controller, collage, handlers, sourceOutline, targetOutline, preview, canvas, fireHold, previewDraws: () => previewDraws };
}

function pointer(x, y, overrides = {}) {
  return { pointerType: 'mouse', pointerId: 1, isPrimary: true, button: 0, clientX: x, clientY: y, preventDefault() {}, ...overrides };
}

function touch(x, y, identifier = 3) {
  return { identifier, clientX: x, clientY: y };
}

function touchEvent(touches, changedTouches = touches) {
  return {
    touches, changedTouches, prevented: false,
    preventDefault() { this.prevented = true; },
  };
}

test('dragging swaps images and their edits without changing section geometry', () => {
  const { controller, collage, handlers, sourceOutline, targetOutline, preview, previewDraws } = createFixture();
  const [first, second] = collage.images;
  const layout = collage.layout;
  handlers.canvas.pointerdown(pointer(25, 50));
  controller.pointerMove(pointer(160, 50));
  assert.equal(preview.hidden, false);
  assert.equal(sourceOutline.hidden, false);
  assert.equal(targetOutline.hidden, false);
  assert.equal(targetOutline.style.left, '100px');
  assert.equal(previewDraws(), 1);
  controller.pointerUp(pointer(160, 50));
  assert.equal(collage.images[0], second);
  assert.equal(collage.images[1], first);
  assert.equal(collage.layout, layout);
  assert.equal(collage.selectedImageIndex, 1);
  assert.equal(collage.renderCount, 1);
  assert.equal(collage.changeCount, 1);
  assert.equal(preview.hidden, true);
  assert.equal(targetOutline.hidden, true);
  let prevented = false;
  let stopped = false;
  handlers.window.click({ preventDefault() { prevented = true; }, stopImmediatePropagation() { stopped = true; } });
  assert.equal(prevented && stopped, true);
});

test('a click, an invalid drop, and interrupted or disabled drags do not swap', () => {
  const { controller, collage } = createFixture();
  const [first, second] = collage.images;
  controller.pointerDown(pointer(25, 50));
  controller.pointerUp(pointer(25, 50));
  assert.equal(controller.suppressClick, undefined);
  controller.pointerDown(pointer(25, 50));
  controller.pointerMove(pointer(160, 50));
  controller.pointerUp(pointer(400, 50));
  assert.deepEqual(collage.images, [first, second]);
  controller.pointerDown(pointer(25, 50));
  controller.pointerMove(pointer(160, 50));
  controller.pointerCancel(pointer(160, 50));
  controller.pointerUp(pointer(160, 50));
  assert.deepEqual(collage.images, [first, second]);
  collage.transformActive = true;
  controller.pointerDown(pointer(25, 50));
  assert.equal(controller.drag, null);
  collage.transformActive = false;
  collage.resizeActive = true;
  controller.pointerDown(pointer(25, 50));
  assert.equal(controller.drag, null);
});

test('view mode prevents touch holds and pointer drags from starting image swaps', () => {
  const { controller, collage } = createFixture();
  collage.viewport = { panMode: true };
  controller.pointerDown(pointer(25, 50));
  controller.touchStart(touchEvent([touch(25, 50)]));
  assert.equal(controller.drag, null);
  collage.viewport.panMode = false;
  controller.pointerDown(pointer(25, 50));
  assert.ok(controller.drag);
});

test('a touch hold enables dragging while taps, early movement and pinch remain available', () => {
  const { controller, collage, fireHold, preview } = createFixture();
  const [first, second] = collage.images;
  controller.touchStart(touchEvent([touch(25, 50)]));
  const tapEnd = touchEvent([], [touch(25, 50)]);
  controller.touchEnd(tapEnd);
  assert.equal(tapEnd.prevented, false);

  controller.touchStart(touchEvent([touch(25, 50)]));
  const earlyMove = touchEvent([touch(50, 50)]);
  controller.touchMove(earlyMove);
  assert.equal(earlyMove.prevented, false);
  assert.equal(controller.drag, null);

  controller.touchStart(touchEvent([touch(25, 50)]));
  controller.touchMove(touchEvent([touch(25, 50), touch(50, 50, 4)]));
  assert.equal(controller.drag, null);

  controller.touchStart(touchEvent([touch(25, 50)]));
  fireHold();
  assert.equal(preview.hidden, false);
  const move = touchEvent([touch(160, 50)]);
  controller.touchMove(move);
  assert.equal(move.prevented, true);
  const end = touchEvent([], [touch(160, 50)]);
  controller.touchEnd(end);
  assert.equal(end.prevented, true);
  assert.equal(collage.images[0], second);
  assert.equal(collage.images[1], first);
});

test('dragging from the edit button works and a changed layout cancels the drop', () => {
  const { controller, collage, handlers } = createFixture();
  const [first, second] = collage.images;
  handlers.trigger.pointerdown(pointer(25, 50));
  controller.pointerMove(pointer(160, 50));
  collage.layout = { ...collage.layout };
  controller.pointerUp(pointer(160, 50));
  assert.deepEqual(collage.images, [first, second]);
});

test('changing modes or the layout during a drag cancels it without opening controls', () => {
  const { controller, collage, handlers } = createFixture();
  const [first, second] = collage.images;
  controller.pointerDown(pointer(25, 50));
  collage.transformActive = true;
  controller.pointerMove(pointer(160, 50));
  assert.equal(controller.drag, null);
  collage.transformActive = false;

  controller.pointerDown(pointer(25, 50));
  controller.pointerMove(pointer(160, 50));
  collage.layout = { ...collage.layout };
  controller.pointerMove(pointer(170, 50));
  handlers.window.lostpointercapture(pointer(170, 50, { type: 'lostpointercapture' }));
  controller.pointerUp(pointer(170, 50));
  assert.equal(controller.suppressClick, true);
  assert.deepEqual(collage.images, [first, second]);
});

test('escaping an active touch drag suppresses its release without affecting later taps', () => {
  const { controller, collage, handlers, fireHold } = createFixture();
  const [first, second] = collage.images;
  controller.touchStart(touchEvent([touch(25, 50)]));
  fireHold();
  handlers.window.keydown({ key: 'Escape', preventDefault() {}, stopPropagation() {} });
  const end = touchEvent([], [touch(160, 50)]);
  controller.touchEnd(end);
  assert.equal(end.prevented, true);
  assert.deepEqual(collage.images, [first, second]);
  controller.touchStart(touchEvent([touch(25, 50)]));
  const tapEnd = touchEvent([], [touch(25, 50)]);
  controller.touchEnd(tapEnd);
  assert.equal(tapEnd.prevented, false);
});
