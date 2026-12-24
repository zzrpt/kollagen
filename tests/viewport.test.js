const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function fixture() {
  const handlers = { window: {}, workspace: {} };
  const outputs = [{}, {}];
  const buttons = ['out', 'in', 'fit', 'out', 'in', 'fit'].map(action => ({
    dataset: { viewAction: action }, addEventListener() {},
  }));
  const captures = new Set();
  const workspace = {
    getBoundingClientRect: () => ({ left: 30, top: 70, right: 630, bottom: 470, width: 600, height: 400 }),
    addEventListener(name, callback) { handlers.workspace[name] = callback; }, contains: () => true,
    setPointerCapture(id) { captures.add(id); },
    hasPointerCapture: id => captures.has(id),
    releasePointerCapture(id) { captures.delete(id); },
    clientHeight: 400,
  };
  const canvas = {
    parentElement: workspace, width: 2000, height: 1200, style: {},
    attributes: { 'aria-label': 'Edit artwork', title: 'Edit artwork' },
    getAttribute(name) { return this.attributes[name] ?? null; },
    setAttribute(name, value) { this.attributes[name] = value; },
    removeAttribute(name) { delete this.attributes[name]; },
    getBoundingClientRect() {
      const values = this.style.transform?.match(/translate\(([-.\d]+)px, ([-.\d]+)px\) scale\(([-.\d]+)\)/);
      const [, x, y, scale] = values ? values.map(Number) : [0, 0, 0, 1];
      const width = 500 * scale;
      const height = 300 * scale;
      const left = 330 + x - width / 2;
      const top = 270 + y - height / 2;
      return { left, top, width, height, right: left + width, bottom: top + height };
    },
  };
  const context = vm.createContext({
    window: { addEventListener(name, callback) { handlers.window[name] = callback; } },
    document: { querySelectorAll: selector => selector === '[data-view-value]' ? outputs : buttons },
  });
  for (const name of ['canvas', 'viewport']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, `../src/js/${name}.js`), 'utf8'), context);
  }
  const api = vm.runInContext('({ CanvasViewport, CollageCanvas, canvasScreenMapping })', context);
  const collage = {
    canvasElement: canvas, settings: { borderWidth: 15 }, layout: { id: 'grid_1x1' },
    images: [{ zoom: 100, panX: 0, brightness: 12 }],
    getCanvasPoint: api.CollageCanvas.prototype.getCanvasPoint,
    containsCanvasPoint: api.CollageCanvas.prototype.containsCanvasPoint,
    getCollageData: api.CollageCanvas.prototype.getCollageData,
  };
  const crop = {
    active: false, pointers: new Map(), wheels: [], gestures: [],
    handleWheel(event, owned, anchor) { this.wheels.push({ event, owned, anchor }); },
    gestureState(point, anchor) { return { point, anchor }; },
    applyGesture(...args) { this.gestures.push(args); },
  };
  const resize = {};
  const swap = { cancelDrag() { this.cancelled = true; } };
  const viewport = new api.CanvasViewport(collage, {
    crop: () => crop, resize: () => resize, swap: () => swap, change() {},
  });
  const event = (id, x, y, extra = {}) => ({
    pointerId: id, pointerType: 'touch', button: 0, clientX: x, clientY: y,
    target: { closest() { return null; } },
    preventDefault() { this.prevented = true; },
    stopImmediatePropagation() { this.stopped = true; },
    ...extra,
  });
  return { viewport, collage, canvas, workspace, crop, resize, swap, outputs, buttons, event, api, handlers };
}

test('zoom anchors canvas pixels, synchronizes controls and leaves project data unchanged', () => {
  const { viewport, collage, outputs, buttons, api } = fixture();
  const project = JSON.stringify(collage.getCollageData());
  const point = { clientX: 250, clientY: 210 };
  const before = collage.getCanvasPoint(point);
  viewport.zoomAt(2.5, point);
  const after = collage.getCanvasPoint(point);
  assert.ok(Math.abs(before.x - after.x) < 1e-8);
  assert.ok(Math.abs(before.y - after.y) < 1e-8);
  assert.deepEqual(outputs.map(output => output.textContent), ['250%', '250%']);
  const mapping = api.canvasScreenMapping(collage.canvasElement);
  const client = mapping.toClient(before);
  assert.ok(Math.abs(client.x - point.clientX) < 1e-8);
  assert.ok(Math.abs(client.y - point.clientY) < 1e-8);
  viewport.zoomAt(100, viewport.center());
  assert.equal(viewport.scale, 8);
  assert.equal(buttons[1].disabled, true);
  viewport.zoomAt(0.001, viewport.center());
  assert.equal(viewport.scale, 0.25);
  assert.equal(buttons[0].disabled, true);
  viewport.fit();
  assert.equal(viewport.scale, 1);
  assert.equal(viewport.x, 0);
  assert.equal(viewport.y, 0);
  assert.equal(JSON.stringify(collage.getCollageData()), project);
});

test('immersive view covers the workspace, follows resizing while snapped, and restores the previous view', () => {
  const { viewport, canvas, workspace, collage } = fixture();
  const project = JSON.stringify(collage.getCollageData());
  viewport.zoomAt(1.5, viewport.center());
  const before = { scale: viewport.scale, x: viewport.x, y: viewport.y };
  viewport.setImmersive(true);
  const rect = canvas.getBoundingClientRect();
  const space = workspace.getBoundingClientRect();
  assert.ok(rect.width >= space.width);
  assert.ok(rect.height >= space.height);
  assert.ok(Math.abs(rect.width / rect.height - 5 / 3) < 1e-8);
  assert.equal(viewport.immersiveSnapped, true);
  viewport.resizeView();
  assert.equal(viewport.immersiveSnapped, true);
  viewport.zoomAt(2, viewport.center());
  assert.equal(viewport.immersiveSnapped, false);
  viewport.setImmersive(false);
  assert.equal(viewport.scale, before.scale);
  assert.equal(viewport.x, before.x);
  assert.equal(viewport.y, before.y);
  assert.equal(JSON.stringify(collage.getCollageData()), project);
});

test('immersive cover handles aspect ratios that require more than the normal maximum zoom', () => {
  const { viewport, canvas } = fixture();
  canvas.getBoundingClientRect = function() {
    const values = this.style.transform.match(/translate\(([-.\d]+)px, ([-.\d]+)px\) scale\(([-.\d]+)\)/);
    const [, x, y, scale] = values.map(Number);
    const width = 5 * scale, height = 300 * scale;
    const left = 330 + x - width / 2, top = 270 + y - height / 2;
    return { left, top, width, height, right: left + width, bottom: top + height };
  };
  viewport.setImmersive(true);
  assert.equal(viewport.scale, 120);
  assert.ok(canvas.getBoundingClientRect().width >= 600);
  viewport.zoomAt(1000, viewport.center());
  assert.equal(viewport.scale, 120);
  viewport.setImmersive(false);
  assert.equal(viewport.scale, 1);
});

test('view mode pans and pinches artwork without triggering Kaleidoscope source gestures', () => {
  const { viewport, collage, crop, event } = fixture();
  collage.mode = 'kaleidoscope';
  crop.active = true;
  viewport.setPanMode(true);
  const down = event(1, 330, 270);
  viewport.pointerDown(down);
  assert.equal(down.prevented, true);
  assert.equal(viewport.gesture.owner, 'pan');
  assert.equal(viewport.suppressClick, true);
  viewport.pointerMove(event(1, 360, 290));
  assert.equal(viewport.x, 30);
  assert.equal(viewport.y, 20);
  viewport.pointerDown(event(2, 400, 270));
  assert.equal(viewport.gesture.owner, 'view');
  viewport.pointerMove(event(2, 450, 270));
  assert.equal(crop.gestures.length, 0);
  viewport.setPanMode(false);
  assert.equal(viewport.panMode, false);
});

test('three-finger artwork drags adjust once and block remaining fingers until release', () => {
  const { viewport, event } = fixture();
  const updates = [], finishes = [];
  viewport.options.adjustment = {
    start: () => true,
    update: distance => updates.push(distance),
    finish: commit => finishes.push(commit),
  };
  for (let id = 1; id <= 3; id++) viewport.pointerDown(event(id, 180 + id * 40, 220));
  assert.equal(viewport.gesture.owner, 'adjustment');
  for (let id = 1; id <= 3; id++) viewport.pointerMove(event(id, 180 + id * 40, 172));
  assert.equal(updates.at(-1), -48);
  viewport.pointerUp(event(1, 220, 172), false);
  viewport.pointerMove(event(2, 260, 100));
  assert.deepEqual(finishes, [true]);
  assert.equal(updates.at(-1), -48);
  viewport.pointerUp(event(2, 260, 100), false);
  viewport.pointerUp(event(3, 300, 172), false);
  assert.equal(viewport.blocked, false);
});

test('three-finger adjustment cancels on interruption and is unavailable in View mode', () => {
  const { viewport, event } = fixture();
  const finishes = [];
  let starts = 0;
  viewport.options.adjustment = {
    start: () => { starts++; return true; }, update() {}, finish: commit => finishes.push(commit),
  };
  for (let id = 1; id <= 3; id++) viewport.pointerDown(event(id, 180 + id * 40, 220));
  viewport.pointerUp(event(1, 220, 220), true);
  assert.deepEqual(finishes, [false]);
  viewport.setPanMode(true);
  for (let id = 1; id <= 3; id++) viewport.pointerDown(event(id, 180 + id * 40, 220));
  assert.equal(starts, 1);
});

test('a third finger can replace a small provisional pinch without changing the canvas view', () => {
  const { viewport, event } = fixture();
  viewport.options.adjustment = { start: () => true, update() {}, finish() {} };
  viewport.pointerDown(event(1, 220, 220));
  viewport.pointerDown(event(2, 300, 220));
  viewport.pointerMove(event(2, 309, 220));
  assert.notEqual(viewport.scale, 1);
  viewport.pointerDown(event(3, 380, 220));
  assert.equal(viewport.gesture.owner, 'adjustment');
  assert.equal(viewport.scale, 1);
  assert.equal(viewport.x, 0);
  assert.equal(viewport.y, 0);
});

test('a fourth finger cancels adjustment and a touch outside the artwork cannot start it', () => {
  const { viewport, event } = fixture();
  const finishes = [];
  let starts = 0;
  viewport.options.adjustment = {
    start: () => { starts++; return true; }, update() {}, finish: commit => finishes.push(commit),
  };
  for (let id = 1; id <= 3; id++) viewport.pointerDown(event(id, 180 + id * 40, 220));
  viewport.pointerDown(event(4, 360, 220));
  assert.deepEqual(finishes, [false]);
  viewport.cancel();
  viewport.pointerDown(event(1, 35, 100));
  viewport.pointerDown(event(2, 220, 220));
  viewport.pointerDown(event(3, 300, 220));
  assert.equal(starts, 1);
});

test('view mode owns wheel, native pinch, clicks and canvas keys while preserving crop edits', () => {
  const { viewport, collage, canvas, crop, event, handlers } = fixture();
  collage.mode = 'kaleidoscope';
  crop.active = true;
  const original = JSON.stringify(collage.getCollageData());
  viewport.setPanMode(true);
  assert.match(canvas.getAttribute('aria-label'), /Canvas view mode/);
  const wheel = event(1, 330, 220, { deltaY: -100, deltaMode: 0, timeStamp: 10 });
  viewport.wheel(wheel);
  assert.ok(viewport.scale > 1);
  assert.equal(crop.wheels.length, 0);
  viewport.nativeGesture(event(0, 330, 220, { type: 'gesturestart' }));
  assert.equal(viewport.native.owner, 'view');
  viewport.nativeGesture(event(0, 330, 220, { type: 'gesturechange', scale: 2 }));
  viewport.nativeGesture(event(0, 330, 220, { type: 'gestureend' }));
  assert.equal(crop.gestures.length, 0);
  const click = event(0, 330, 220, { target: canvas, detail: 0 });
  handlers.workspace.click(click);
  assert.equal(click.prevented, true);
  const key = event(0, 0, 0, { target: canvas, key: 'ArrowRight' });
  const before = viewport.x;
  handlers.window.keydown(key);
  assert.equal(key.prevented, true);
  assert.equal(viewport.x, before + 20);
  viewport.setImmersive(true);
  viewport.setImmersive(false);
  assert.equal(viewport.panMode, true);
  viewport.setPanMode(false);
  assert.equal(canvas.getAttribute('aria-label'), 'Edit artwork');
  assert.equal(JSON.stringify(collage.getCollageData()), original);
  viewport.wheel(event(1, 330, 220, { deltaY: -100, deltaMode: 0, timeStamp: 500 }));
  assert.equal(crop.wheels.length, 1);
});

test('matching a resize preview preserves its rectangle within view limits', () => {
  const { viewport, canvas } = fixture();
  const target = { left: 125, top: 140, width: 400, height: 240 };
  viewport.matchRect(target, { x: 1, y: 1 });
  const rect = canvas.getBoundingClientRect();
  for (const property of ['left', 'top', 'width', 'height']) {
    assert.ok(Math.abs(rect[property] - target[property]) < 1e-8, property);
  }
  assert.equal(viewport.scale, 0.8);
});

test('matching a resize preview respects zoom limits and anchors the fixed edge', () => {
  const { viewport, canvas } = fixture();
  const target = { left: 80, top: 120, width: 5000, height: 3000 };
  viewport.matchRect(target, { x: 0, y: 0 });
  const rect = canvas.getBoundingClientRect();
  assert.equal(viewport.scale, 8);
  assert.ok(Math.abs(rect.left - target.left) < 1e-8);
  assert.ok(Math.abs(rect.top - target.top) < 1e-8);
});

test('wheel locks its Crop or view owner until the wheel burst ends', () => {
  const { viewport, crop, event } = fixture();
  crop.active = true;
  const wheel = (x, timeStamp) => event(1, x, 220, { deltaY: -100, deltaMode: 0, timeStamp });
  viewport.wheel(wheel(450, 10));
  viewport.wheel(wheel(40, 100));
  assert.equal(crop.wheels.length, 2);
  assert.equal(crop.wheels[1].owned, true);
  assert.equal(crop.wheels[1].anchor.clientX, 450);
  assert.equal(crop.wheels[1].anchor.clientY, 220);
  assert.equal(viewport.scale, 1);
  viewport.wheel(wheel(40, 400));
  const scale = viewport.scale;
  viewport.wheel(wheel(450, 450));
  assert.ok(viewport.scale > scale);
  assert.equal(crop.wheels.length, 2);
});

test('pinch locks initial midpoint ownership, even across the collage boundary', () => {
  const { viewport, crop, event, swap } = fixture();
  crop.active = true;
  viewport.pointerDown(event(1, 35, 100));
  viewport.pointerDown(event(2, 55, 100));
  viewport.pointerMove(event(2, 300, 180));
  assert.equal(viewport.gesture.owner, 'view');
  assert.ok(viewport.scale > 1);
  assert.equal(crop.gestures.length, 0);
  assert.equal(swap.cancelled, true);
  viewport.cancel();
  viewport.fit();
  viewport.pointerDown(event(1, 430, 220));
  viewport.pointerDown(event(2, 510, 220));
  viewport.pointerMove(event(1, 40, 100));
  assert.equal(viewport.gesture.owner, 'crop');
  assert.equal(crop.gestures.length, 1);
  assert.equal(viewport.scale, 1);
});

test('kaleidoscope pinch uses the first touch for ownership and wedge anchoring', () => {
  const { viewport, collage, crop, event } = fixture();
  collage.mode = 'kaleidoscope';
  crop.active = true;
  viewport.pointerDown(event(1, 35, 220));
  viewport.pointerDown(event(2, 400, 220));
  assert.equal(viewport.gesture.owner, 'view');
  viewport.cancel();
  viewport.pointerDown(event(1, 400, 220));
  viewport.pointerMove(event(1, 40, 220));
  viewport.pointerDown(event(2, 35, 220));
  assert.equal(viewport.gesture.owner, 'crop');
  assert.deepEqual(viewport.gesture.crop.anchor, collage.getCanvasPoint({ clientX: 400, clientY: 220 }));
  viewport.pointerMove(event(2, 300, 220));
  assert.equal(crop.gestures.length, 1);
});

test('two-finger taps do not zoom; moved, cancelled and third-finger sequences cannot undo', () => {
  const { viewport, collage, event } = fixture();
  viewport.pointerDown(event(1, 200, 200));
  viewport.pointerDown(event(2, 260, 200));
  viewport.pointerUp(event(1, 200, 200), false);
  viewport.pointerUp(event(2, 260, 200), false);
  assert.equal(viewport.scale, 1);
  assert.equal(collage.viewGestureMoved, false);
  viewport.pointerDown(event(1, 200, 200));
  viewport.pointerDown(event(2, 260, 200));
  viewport.pointerMove(event(2, 290, 200));
  assert.ok(viewport.scale > 1);
  assert.equal(collage.viewGestureMoved, true);
  viewport.pointerDown(event(3, 300, 200));
  const scale = viewport.scale;
  viewport.nativeGesture(event(0, 300, 200, { type: 'gesturestart' }));
  viewport.nativeGesture(event(0, 300, 200, { type: 'gesturechange', scale: 3 }));
  viewport.pointerUp(event(3, 300, 200), false);
  viewport.pointerMove(event(2, 350, 200));
  assert.equal(viewport.scale, scale);
  viewport.pointerUp(event(2, 350, 200), true);
  assert.equal(viewport.pointers.size, 0);
  assert.equal(viewport.gesture, null);
});

test('Safari gesture and pointer paths never both apply a pinch', () => {
  const { viewport, event } = fixture();
  const control = event(0, 300, 220, { type: 'gesturestart', target: { closest: () => ({}) } });
  viewport.nativeGesture(control);
  assert.equal(control.prevented, undefined);
  assert.equal(viewport.native, undefined);
  viewport.nativeGesture(event(0, 300, 220, { type: 'gesturestart' }));
  viewport.pointerDown(event(1, 200, 220));
  viewport.pointerDown(event(2, 300, 220));
  viewport.pointerMove(event(2, 400, 220));
  assert.equal(viewport.scale, 1);
  viewport.nativeGesture(event(0, 300, 220, { type: 'gesturechange', scale: 2 }));
  assert.equal(viewport.scale, 2);
  viewport.nativeGesture(event(0, 300, 220, { type: 'gestureend' }));
  viewport.cancel();
  viewport.fit();
  viewport.pointerDown(event(1, 200, 220));
  viewport.pointerDown(event(2, 300, 220));
  viewport.nativeGesture(event(0, 300, 220, { type: 'gesturestart' }));
  viewport.nativeGesture(event(0, 300, 220, { type: 'gesturechange', scale: 3 }));
  assert.equal(viewport.scale, 1);
  viewport.pointerMove(event(2, 400, 220));
  assert.equal(viewport.scale, 2);
});

test('replacing one pinch finger cannot retarget the remaining gesture', () => {
  const { viewport, crop, event } = fixture();
  crop.active = true;
  viewport.pointerDown(event(1, 200, 220));
  viewport.pointerDown(event(2, 300, 220));
  viewport.pointerMove(event(2, 320, 220));
  assert.equal(crop.gestures.length, 1);
  viewport.pointerUp(event(1, 200, 220), false);
  viewport.pointerMove(event(2, 40, 100));
  viewport.pointerDown(event(3, 60, 100));
  viewport.pointerMove(event(3, 200, 100));
  assert.equal(viewport.scale, 1);
  assert.equal(crop.gestures.length, 1);
  viewport.pointerUp(event(2, 40, 100), false);
  viewport.pointerUp(event(3, 200, 100), false);
  viewport.pointerDown(event(4, 35, 100));
  viewport.pointerDown(event(5, 55, 100));
  viewport.pointerMove(event(5, 100, 100));
  assert.ok(viewport.scale > 1);
});

test('pan remains recoverable and geometry-handle drags exclude view navigation', () => {
  const { viewport, canvas, workspace, event, resize } = fixture();
  viewport.pointerDown(event(1, 40, 100));
  viewport.pointerMove(event(1, 10000, 10000));
  const rect = canvas.getBoundingClientRect();
  const space = workspace.getBoundingClientRect();
  assert.ok(rect.left <= space.right - 48);
  assert.ok(rect.top <= space.bottom - 48);
  viewport.cancel();
  resize.drag = {};
  const scale = viewport.scale;
  const wheel = event(2, 300, 220, { deltaY: -200, deltaMode: 0 });
  viewport.wheel(wheel);
  assert.equal(wheel.prevented, true);
  assert.equal(viewport.scale, scale);
});
