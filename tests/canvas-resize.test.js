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
    originalSettings: { ...collage.settings }, onFinish() {}, onError(error) { throw error; },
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

test('invalid pending typed dimensions block commit but can be cancelled', () => {
  const { editor, canvas } = createResizeEditor();
  editor.widthInput.value = '9000';
  editor.pendingDimension = 'width';
  assert.equal(editor.finish(true, false), false);
  assert.equal(editor.active, true);
  assert.equal(editor.error.hidden, false);
  assert.equal(canvas.width, 1000);
  editor.handleKeydown({
    key: 'ArrowRight', currentTarget: { dataset: { edge: 'e' } }, preventDefault() {},
  });
  assert.equal(canvas.width, 1000);
  assert.equal(editor.widthInput.value, '9000');
  editor.finish(false, false);
  assert.equal(editor.active, false);
  assert.equal(canvas.width, 1000);
});

test('resize limits reject oversized dimensions and cancel restores the original settings', () => {
  const { editor, canvas, collage } = createResizeEditor();
  assert.equal(editor.apply(8192, 8192), false);
  assert.equal(canvas.width, 1000);
  assert.equal(editor.error.hidden, false);
  assert.equal(editor.apply(1400, 900), true);
  assert.equal(canvas.width, 1400);
  editor.finish(false, false);
  assert.equal(canvas.width, 1000);
  assert.equal(canvas.height, 500);
  assert.equal(collage.settings.canvasSize, 'custom');
  assert.equal(editor.active, false);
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
