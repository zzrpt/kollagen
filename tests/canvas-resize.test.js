const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const editorElement = { classList: { add() {}, remove() {} } };
const context = {
  document: { getElementById: () => editorElement },
  MAX_CUSTOM_DIMENSION: 8192,
  MAX_CUSTOM_AREA: 16777216,
  isValidCustomSize: (w, h) => Number.isInteger(w) && Number.isInteger(h) &&
    w >= 1 && h >= 1 && w <= 8192 && h <= 8192 && w * h <= 16777216,
  cancelAnimationFrame() {},
};
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../src/js/canvas.js'), 'utf8'), context);
vm.runInContext(`${fs.readFileSync(path.join(__dirname, '../src/js/resize.js'), 'utf8')}\nglobalThis.CanvasResizeEditor = CanvasResizeEditor;`, context);

function createResizeEditor() {
  const canvas = {
    width: 1000, height: 500, style: {}, focus() {},
    getBoundingClientRect: () => ({ left: 100, top: 100, width: 200, height: 100 }),
  };
  const collage = {
    canvasElement: canvas, settings: { canvasSize: 'custom', customWidth: 1000, customHeight: 500 },
    setCanvasSize(settings) {
      this.settings = { ...settings };
      canvas.width = settings.customWidth;
      canvas.height = settings.customHeight;
    },
  };
  const editor = Object.create(context.CanvasResizeEditor.prototype);
  Object.assign(editor, {
    active: true, canvas, collage, frame: { style: {}, setAttribute() {} },
    panel: { setAttribute() {} }, error: {}, widthInput: { value: '1000' }, heightInput: { value: '500' },
    constrainInput: { checked: true }, ratio: 2,
    onFinish() {}, onError(error) { throw error; },
  });
  return { editor, collage, canvas };
}

test('dragging a corner resizes both axes while anchoring the opposite edges', () => {
  const { editor, canvas } = createResizeEditor();
  editor.drag = {
    edge: 'nw', x: 100, y: 100, next: { x: 80, y: 90 },
    rect: { left: 100, top: 100, width: 200, height: 100 }, width: 1000, height: 500,
  };
  editor.updateDrag();
  assert.equal(canvas.width, 1100);
  assert.equal(canvas.height, 550);
  assert.equal(editor.frame.style.left, '80px');
  assert.equal(editor.frame.style.top, '90px');
  assert.ok(Math.abs(parseFloat(editor.frame.style.width) - 220) < 1e-8);
  assert.ok(Math.abs(parseFloat(editor.frame.style.height) - 110) < 1e-8);
});

test('typed dimensions keep a stable ratio until unlocked or a handle is used', () => {
  const { editor, canvas } = createResizeEditor();
  editor.ratio = 3;
  canvas.width = 999;
  canvas.height = 333;
  editor.widthInput.value = '1000';
  editor.pendingDimension = 'width';
  assert.equal(editor.applyPending(), true);
  assert.equal(canvas.height, 333);
  editor.heightInput.value = '334';
  editor.pendingDimension = 'height';
  assert.equal(editor.applyPending(), true);
  assert.equal(canvas.width, 1002);
  editor.constrainInput.checked = false;
  editor.widthInput.value = '1200';
  editor.pendingDimension = 'width';
  assert.equal(editor.applyPending(), true);
  assert.equal(canvas.height, 334);
  editor.constrainInput.checked = true;
  editor.handleKeydown({
    key: 'ArrowDown', currentTarget: { dataset: { edge: 's' } }, preventDefault() {},
  });
  editor.heightInput.value = '670';
  editor.pendingDimension = 'height';
  assert.equal(editor.applyPending(), true);
  assert.equal(canvas.width, 2400);
});

test('resize handles freeze the zoomed display rectangle without applying the view transform twice', () => {
  const { editor, collage, canvas } = createResizeEditor();
  const transform = 'translate(30px, -10px) scale(2)';
  canvas.style.transform = transform;
  let refreshed = 0;
  collage.viewport = { refresh() { refreshed++; } };
  editor.pointerDown({
    pointerType: 'mouse', button: 0, pointerId: 1, clientX: 300, clientY: 200,
    currentTarget: { dataset: { edge: 'se' }, setPointerCapture() {} },
    preventDefault() {},
  });
  assert.equal(canvas.style.transform, 'none');
  assert.equal(canvas.style.left, '100px');
  assert.equal(canvas.style.width, '200px');
  editor.endDrag(false);
  assert.equal(canvas.style.transform, transform);
  assert.equal(refreshed, 1);
});

test('a completed resize passes the final preview and opposite anchor to the viewport', () => {
  const { editor, collage, canvas } = createResizeEditor();
  canvas.getBoundingClientRect = () => canvas.style.position === 'fixed' ? {
    left: parseFloat(canvas.style.left), top: parseFloat(canvas.style.top),
    width: parseFloat(canvas.style.width), height: parseFloat(canvas.style.height),
  } : { left: 100, top: 100, width: 200, height: 100 };
  let matched;
  collage.viewport = { matchRect(rect, anchor) { matched = { rect, anchor }; } };
  editor.pointerDown({
    pointerType: 'mouse', button: 0, pointerId: 1, clientX: 100, clientY: 100,
    currentTarget: { dataset: { edge: 'nw' }, setPointerCapture() {} },
    preventDefault() {},
  });
  editor.drag.next = { x: 80, y: 90 };
  editor.updateDrag();
  editor.endDrag(false);
  assert.equal(matched.rect.left, 80);
  assert.equal(matched.rect.top, 90);
  assert.ok(Math.abs(matched.rect.width - 220) < 1e-8);
  assert.ok(Math.abs(matched.rect.height - 110) < 1e-8);
  assert.equal(matched.anchor.x, 1);
  assert.equal(matched.anchor.y, 1);
  assert.equal(canvas.style.position, '');
});

test('invalid dimensions leave the preview intact and dismissal retains the last valid size', () => {
  const { editor, canvas } = createResizeEditor();
  editor.widthInput.value = '9000';
  editor.pendingDimension = 'width';
  assert.equal(editor.applyPending(), false);
  assert.equal(editor.error.hidden, false);
  assert.equal(canvas.width, 1000);
  editor.handleKeydown({
    key: 'ArrowRight', currentTarget: { dataset: { edge: 'e' } }, preventDefault() {},
  });
  assert.equal(canvas.width, 1000);
  assert.equal(editor.widthInput.value, '9000');
  assert.equal(editor.finish(true, false), true);
  assert.equal(editor.active, false);
  assert.equal(canvas.width, 1000);
});

test('resize limits reject oversized dimensions and Escape retains valid live edits', () => {
  const { editor, canvas, collage } = createResizeEditor();
  assert.equal(editor.apply(8192, 8192), false);
  assert.equal(canvas.width, 1000);
  assert.equal(editor.error.hidden, false);
  assert.equal(editor.apply(1400, 900), true);
  assert.equal(canvas.width, 1400);
  editor.finish(false, false);
  assert.equal(canvas.width, 1400);
  assert.equal(canvas.height, 900);
  assert.equal(collage.settings.canvasSize, 'custom');
  assert.equal(editor.active, false);
});

test('a cancelled handle drag restores only its own starting size', () => {
  const { editor, canvas, collage } = createResizeEditor();
  editor.apply(1400, 900);
  editor.drag = {
    settings: { ...collage.settings }, handle: {}, canvasTransform: '',
  };
  editor.apply(1600, 1000);
  editor.endDrag(true);
  assert.equal(canvas.width, 1400);
  assert.equal(canvas.height, 900);
  assert.equal(editor.active, true);
});

test('keyboard handles change only the appropriate axis and honor shift steps', () => {
  const { editor, canvas } = createResizeEditor();
  let prevented = false;
  editor.handleKeydown({
    key: 'ArrowRight', shiftKey: true, currentTarget: { dataset: { edge: 'w' } },
    preventDefault() { prevented = true; },
  });
  assert.equal(prevented, true);
  assert.equal(canvas.width, 990);
  assert.equal(canvas.height, 500);
});

test('active resize frames follow viewport changes and cancel an interrupted drag', () => {
  let onViewportChange;
  context.observeViewportChanges = callback => { onViewportChange = callback; };
  const element = { addEventListener() {}, querySelectorAll: () => [] };
  context.document.getElementById = () => element;
  const editor = new context.CanvasResizeEditor({ canvasElement: {} }, () => {}, () => {});
  let positioned = 0;
  let cancelled = false;
  editor.positionFrame = () => { positioned++; };
  editor.endDrag = cancel => { cancelled = cancel; editor.drag = null; };
  editor.active = true;
  editor.drag = {};
  onViewportChange();
  assert.equal(cancelled, true);
  assert.equal(positioned, 1);
  editor.active = false;
  onViewportChange();
  assert.equal(positioned, 1);
});
