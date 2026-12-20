const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function createApp({ blockStorage = false, systemDark = false, actionButtons = [] } = {}) {
  const elements = new Map();
  function element(id) {
    if (!elements.has(id)) {
      const classes = new Set();
      elements.set(id, {
        id,
        attributes: {},
        listeners: {},
        classList: {
          add(name) { classes.add(name); },
          remove(name) { classes.delete(name); },
          contains(name) { return classes.has(name); },
        },
        setAttribute(name, value) { this.attributes[name] = value; },
        getAttribute(name) { return this.attributes[name]; },
        removeAttribute(name) { delete this.attributes[name]; },
        addEventListener(name, callback) { this.listeners[name] = callback; },
        click() { this.clicks = (this.clicks || 0) + 1; this.listeners.click?.(); },
        focus() {},
        appendChild(child) { this.lastChild = child; },
        remove() {},
      });
    }
    return elements.get(id);
  }

  const document = {
    readyState: 'loading',
    listeners: {},
    body: element('body'),
    getElementById: element,
    querySelector(selector) { return element(selector); },
    querySelectorAll(selector) {
      return selector === '.menu-item, .header-action' ? actionButtons.map(element) : [];
    },
    createElement() { return element(`created-${elements.size}`); },
    addEventListener(name, callback, options) {
      (this.listeners[name] ||= []).push({ callback, options });
    },
  };
  const storage = {
    getItem() {
      if (blockStorage) throw new Error('Storage blocked');
      return null;
    },
    setItem() {
      if (blockStorage) throw new Error('Storage blocked');
    },
  };
  const systemTheme = {
    matches: systemDark,
    addEventListener(name, callback) { this.listeners[name] = callback; },
    listeners: {},
  };
  const context = {
    document,
    localStorage: storage,
    window: { matchMedia: () => systemTheme, dispatchEvent() {} },
    navigator: { platform: 'Linux' },
    CustomEvent: class CustomEvent {},
    Blob,
    URL: {
      createObjectURL(blob) { context.downloadedBlob = blob; return 'blob:project'; },
      revokeObjectURL() {},
    },
    console: { log() {}, warn() {}, error() {} },
    setTimeout() {},
    CollageCanvas: class {
      static async createImageData(src) {
        if (src.endsWith('broken')) throw new Error('Image decode failed');
        return { src, img: {} };
      }
      constructor(canvas) {
        this.canvasElement = canvas;
        this.canvasElement.width = 1920;
        this.canvasElement.height = 1080;
        this.images = [];
      }
      setLayout(layout) { this.layout = layout; }
    },
    ImageSwapController: class {},
    ImageTransformEditor: class {},
    CanvasResizeEditor: class {},
    SeparatorEditor: class {},
    CANVAS_SIZE_PRESETS: { 'web-1920x1080': {} },
    isValidCustomSize: (width, height) => Number.isInteger(width) && Number.isInteger(height) &&
      width > 0 && height > 0 && width <= 8192 && height <= 8192 && width * height <= 16777216,
    getLayoutIdForImageCount: count => count === 1 ? 'grid_1x1' : count === 2 ? 'grid_1x2' : 'asymmetric_1',
    LAYOUTS: { grid_1x2: {}, grid_2x2: {} },
    getLayout: id => ({ id, cells: Array(id === 'grid_1x2' ? 2 : 4).fill({}) }),
  };
  vm.createContext(context);
  const source = fs.readFileSync(path.join(__dirname, '../src/js/app.js'), 'utf8');
  vm.runInContext(`${source}\nglobalThis.KollageeApp = KollageeApp;`, context);
  return { app: new context.KollageeApp(), element, systemTheme, context, document };
}

test('editor shortcuts crop, save, open and export without intercepting text or active edits', () => {
  const { app, element } = createApp();
  app.currentView = 'editor';
  app.collage = { images: [{}], selectedImageIndex: 0 };
  let crop = 0, save = 0, exportCount = 0;
  app.startCrop = index => { crop += index + 1; };
  app.saveProject = () => { save++; };
  app.showExportDialog = () => { exportCount++; };
  const key = (name, options = {}) => {
    const event = { key: name, target: { tagName: 'CANVAS' }, preventDefault() { this.prevented = true; }, ...options };
    app.handleKeyboardShortcuts(event);
    return event;
  };
  assert.equal(key('c').prevented, true);
  assert.equal(crop, 1);
  assert.equal(key('s', { ctrlKey: true }).prevented, true);
  assert.equal(key('o', { ctrlKey: true }).prevented, true);
  assert.equal(key('e', { ctrlKey: true }).prevented, true);
  assert.equal(save, 1);
  assert.equal(element('project-file-input').clicks, 1);
  assert.equal(exportCount, 1);
  key('c', { target: { tagName: 'INPUT' } });
  app.transform = { active: true };
  key('c');
  key('s', { ctrlKey: true });
  assert.equal(crop, 1);
  assert.equal(save, 1);
});

test('G toggles the grid without intercepting typing or modified shortcuts', () => {
  const { app, element } = createApp();
  app.currentView = 'editor';
  app.collage = {
    settings: { showGrid: false },
    updateSettings(key, value) { this.settings[key] = value; },
  };
  const key = (options = {}) => {
    const event = { key: 'g', target: { tagName: 'CANVAS' }, preventDefault() { this.prevented = true; }, ...options };
    app.handleKeyboardShortcuts(event);
    return event;
  };
  assert.equal(key().prevented, true);
  assert.equal(app.collage.settings.showGrid, true);
  assert.equal(element('show-grid').checked, true);
  key({ target: { tagName: 'INPUT' } });
  key({ ctrlKey: true });
  key({ shiftKey: true });
  assert.equal(app.collage.settings.showGrid, true);
  key();
  assert.equal(app.collage.settings.showGrid, false);
  assert.equal(element('show-grid').checked, false);
});

test('home confirmation is shared by desktop and mobile and preserves edits on navigation', () => {
  const { app, element } = createApp();
  let committed = 0;
  app.currentView = 'editor';
  app.collage = { images: [{}], canvasElement: element('canvas'), hideFloatingMenu() {} };
  app.transform = { finish(commit) { if (commit) committed++; } };
  app.resize = { finish() {} };
  element('back-btn').click();
  assert.equal(element('home-confirm-modal').getAttribute('aria-hidden'), 'false');
  element('home-cancel').click();
  assert.equal(app.currentView, 'editor');
  app.handleMenuAction('home');
  assert.equal(app.homeConfirmationOpen, true);
  element('home-confirm').click();
  assert.equal(app.currentView, 'landing');
  assert.equal(committed, 1);
});

test('adjustment cancellation restores image state while closing normally commits', () => {
  const { app, element } = createApp();
  const image = { brightness: 0, contrast: 0, saturation: 0, opacity: 100, zoom: 100, rotation: 0, panX: 0, panY: 0, flip: { x: 1, y: 1 } };
  app.collage = { images: [image], selectImage() {}, hideFloatingMenu() {}, render() {} };
  app.transform = { finish() {}, syncControls() {} };
  for (const property of ['brightness', 'contrast', 'saturation', 'opacity']) element(`adj-${property}`).nextElementSibling = {};
  app.showAdjustmentPanel(0);
  image.brightness = 42;
  image.flip = { x: -1, y: 1 };
  app.hideAdjustmentPanel(false);
  assert.equal(image.brightness, 0);
  assert.equal(image.flip.x, 1);
  app.showAdjustmentPanel(0);
  image.brightness = 24;
  app.hideAdjustmentPanel();
  assert.equal(image.brightness, 24);
});

test('cancelling settings restores the original settings and layout', () => {
  const { app, element } = createApp();
  const originalLayout = { id: 'mesh' };
  element('settings-dropdown').setAttribute('aria-hidden', 'true');
  app.collage = {
    settings: { borderWidth: 15 }, layout: originalLayout,
    canvasElement: element('canvas'), hideFloatingMenu() {}, render() {},
    setCanvasSize(settings) { this.settings = { ...settings }; this.layout = { id: 'changed' }; },
  };
  app.syncSettingsControls = () => {};
  app.toggleSettings();
  app.collage.settings.borderWidth = 40;
  app.collage.layout = { id: 'another' };
  app.closeAllMenus({ focusCanvas: false });
  assert.equal(app.collage.settings.borderWidth, 15);
  assert.equal(app.collage.layout, originalLayout);
});

test('Enter commits edit modes but does not intercept focused buttons or invalid resize', () => {
  const { app, document, element } = createApp();
  const enter = document.listeners.keydown.find(listener => listener.options === true).callback;
  let commits = 0;
  app.collage = { canvasElement: element('canvas') };
  app.resize = { active: true, finish() { commits++; return false; } };
  const event = {
    key: 'Enter', target: { closest: () => false },
    preventDefault() { this.prevented = true; }, stopImmediatePropagation() {},
  };
  enter(event);
  assert.equal(event.prevented, true);
  assert.equal(commits, 1);
  assert.equal(app.resize.active, true);
  enter({ ...event, target: { closest: () => true } });
  assert.equal(commits, 1);
});

test('clicking blank editor space deselects without interfering with controls', () => {
  const { app, document, element } = createApp();
  app.currentView = 'editor';
  app.collage = {
    selectedImageIndex: 0, canvasElement: element('canvas'), hideFloatingMenu() {},
    selectImage(index) { this.selectedImageIndex = index; },
  };
  const clickAway = document.listeners.click[0].callback;
  clickAway({ target: { closest: () => true } });
  assert.equal(app.collage.selectedImageIndex, 0);
  clickAway({ target: { closest: () => false } });
  assert.equal(app.collage.selectedImageIndex, null);
});

test('storage restrictions do not prevent editor initialization or theme changes', () => {
  const { app, element } = createApp({ blockStorage: true });
  assert.equal(app.currentTheme, 'light');
  assert.match(element('toast-container').lastChild.innerHTML, /Local storage is unavailable/);
  element('theme-toggle').click();
  assert.equal(app.currentTheme, 'dark');
  app.goToEditor('start-fresh');
  assert.equal(app.currentView, 'editor');
  assert.equal(element('editor').getAttribute('aria-hidden'), 'false');
});

test('add images opens the local bulk file picker', () => {
  const { app, element } = createApp();
  element('landing-browse').click();
  assert.equal(element('file-input').clicks, 1);
  assert.equal(app.currentView, 'landing');
});

test('opening adjust and transform synchronizes both sections for the selected image', () => {
  const { app, element } = createApp();
  const images = [
    { brightness: 10, contrast: 20, saturation: -5, opacity: 70, zoom: 150, rotation: 30, flip: { x: -1, y: 1 } },
    { brightness: -15, contrast: 0, saturation: 25, opacity: 100, zoom: 90, rotation: 0, flip: { x: 1, y: 1 } },
  ];
  let synced;
  app.collage = {
    images,
    selectImage(index) { this.selectedImageIndex = index; },
    hideFloatingMenu() {},
  };
  app.transform = { finish() {}, syncControls(image) { synced = image; } };
  for (const property of ['brightness', 'contrast', 'saturation', 'opacity']) {
    element(`adj-${property}`).nextElementSibling = {};
  }
  app.showAdjustmentPanel(1);
  assert.equal(app.collage.selectedImageIndex, 1);
  assert.equal(synced, images[1]);
  assert.equal(element('adj-brightness').value, -15);
  assert.equal(element('adj-saturation').nextElementSibling.textContent, '25');
  assert.equal(element('adj-opacity').nextElementSibling.textContent, '100%');
  assert.equal(element('adjustment-panel').getAttribute('aria-hidden'), 'false');
  app.hideAdjustmentPanel();
  assert.equal(element('adjustment-panel').getAttribute('aria-hidden'), 'true');
});

test('settings and export replace each other as editor side panes', () => {
  const { app, element } = createApp();
  for (const id of ['settings-dropdown', 'adjustment-panel', 'export-modal', 'menu-drawer']) {
    element(id).setAttribute('aria-hidden', 'true');
  }
  app.collage = { canvasElement: element('collage-canvas'), hideFloatingMenu() {} };
  app.transform = { finish() {} };
  app.resize = { finish() {} };
  app.syncSettingsControls = () => {};
  app.handleMenuAction('settings');
  assert.equal(element('settings-dropdown').getAttribute('aria-hidden'), 'false');
  assert.equal(element('settings-btn').getAttribute('aria-expanded'), 'true');
  assert.equal(element('editor').classList.contains('editor-pane-active'), true);

  app.handleMenuAction('export');
  assert.equal(element('settings-dropdown').getAttribute('aria-hidden'), 'true');
  assert.equal(element('settings-btn').getAttribute('aria-expanded'), 'false');
  assert.equal(element('export-modal').getAttribute('aria-hidden'), 'false');
  assert.equal(element('editor').classList.contains('editor-pane-active'), true);

  app.closeExportDialog();
  assert.equal(element('export-modal').getAttribute('aria-hidden'), 'true');
  assert.equal(element('editor').classList.contains('editor-pane-active'), false);
});

test('editor and mobile theme controls stay synchronized with the landing toggle', () => {
  const { app, element } = createApp();
  const originalTheme = app.currentTheme;
  element('editor-theme-toggle').click();
  assert.notEqual(app.currentTheme, originalTheme);
  assert.equal(element('menu-theme-label').textContent, element('theme-toggle').getAttribute('aria-label'));
  assert.equal(element('editor-theme-toggle').getAttribute('aria-label'), element('theme-toggle').getAttribute('aria-label'));
  app.handleMenuAction('theme');
  assert.equal(app.currentTheme, originalTheme);
  assert.equal(element('menu-theme-toggle').getAttribute('title'), element('theme-toggle').getAttribute('title'));
});

test('desktop and mobile navigation dispatch the same collage actions', () => {
  const { app, element } = createApp({ actionButtons: ['header-add', 'mobile-add', 'mobile-theme'] });
  element('header-add').dataset = { action: 'add-images' };
  element('mobile-add').dataset = { action: 'add-images' };
  element('mobile-theme').dataset = { action: 'theme' };
  app.setupEditorListeners();
  element('header-add').click();
  element('menu-drawer').setAttribute('aria-hidden', 'false');
  element('mobile-add').click();
  assert.equal(element('bulk-image-input').clicks, 2);
  assert.equal(element('menu-drawer').getAttribute('aria-hidden'), 'true');
  element('menu-drawer').setAttribute('aria-hidden', 'false');
  const previousTheme = app.currentTheme;
  element('mobile-theme').click();
  assert.notEqual(app.currentTheme, previousTheme);
  assert.equal(element('menu-drawer').getAttribute('aria-hidden'), 'false');
});

test('history controls remain disabled during an asynchronous restore', async () => {
  const { app, element } = createApp();
  let state = { value: 2 };
  let finishRestore;
  app.collage = { getCollageData: () => state };
  app.historyUndo = [{ value: 1 }];
  app.prepareProject = snapshot => new Promise(resolve => { finishRestore = () => resolve(snapshot); });
  app.applyPreparedProject = snapshot => { state = snapshot; };
  app.updateCollageStatus = () => {};
  app.syncSettingsControls = () => {};
  app.undo();
  assert.equal(element('[data-action="undo"]').disabled, true);
  assert.equal(element('[data-action="redo"]').disabled, true);
  app.redo();
  assert.equal(app.historyRedo.length, 1);
  finishRestore();
  await Promise.resolve();
  assert.equal(state.value, 1);
  assert.equal(element('[data-action="redo"]').disabled, false);
});

test('history buttons commit active edits before navigating history', () => {
  const { app, element } = createApp({ actionButtons: ['undo-button', 'redo-button'] });
  element('undo-button').dataset = { action: 'undo' };
  element('redo-button').dataset = { action: 'redo' };
  let commits = 0, undos = 0, redos = 0;
  app.hasActiveEdit = () => true;
  app.commitActiveEdit = () => { commits++; return true; };
  app.undo = () => { undos++; };
  app.redo = () => { redos++; };
  app.setupEditorListeners();
  element('undo-button').click();
  element('redo-button').click();
  assert.equal(commits, 2);
  assert.equal(undos, 1);
  assert.equal(redos, 1);
  app.commitActiveEdit = () => false;
  element('undo-button').click();
  assert.equal(undos, 1);
});

test('two-finger canvas taps undo without treating movement or active edits as taps', () => {
  const { app, element, context } = createApp();
  const listeners = {};
  context.window.addEventListener = (name, callback) => { listeners[name] = callback; };
  const canvas = element('canvas');
  app.currentView = 'editor';
  app.collage = {};
  let undos = 0;
  app.undo = () => { undos++; };
  app.setupCanvasUndoGesture(canvas);
  const touch = (id, x = 20, target = canvas) => ({ identifier: id, clientX: x, clientY: 20, target });
  const fire = (type, touches, changedTouches, timeStamp, target = canvas) => {
    const event = { touches, changedTouches, timeStamp, target, preventDefault() { this.prevented = true; } };
    listeners[type](event);
    return event;
  };
  const a = touch(1), b = touch(2, 40);
  fire('touchstart', [a], [a], -100);
  assert.equal(fire('touchend', [], [a], -50).prevented, undefined);
  fire('touchstart', [a], [a], 0);
  fire('touchstart', [a, b], [b], 20);
  assert.equal(fire('touchend', [b], [a], 80).prevented, true);
  assert.equal(fire('touchend', [], [b], 100).prevented, true);
  assert.equal(undos, 1);

  fire('touchstart', [a, b], [a, b], 200);
  fire('touchend', [], [a, b], 250);
  assert.equal(undos, 2);

  fire('touchstart', [a, b], [a, b], 300);
  fire('touchmove', [touch(1, 40), b], [touch(1, 40)], 320);
  fire('touchend', [], [a, b], 340);
  fire('touchstart', [a, b], [a, b], 400);
  fire('touchend', [], [a, b], 800);
  fire('touchstart', [a, b], [a, b], 900);
  fire('touchcancel', [], [a, b], 920);
  fire('touchend', [], [a, b], 940);
  fire('touchstart', [a, b], [a, b], 1000);
  const c = touch(3, 60);
  fire('touchstart', [a, b, c], [c], 1020);
  fire('touchend', [], [a, b, c], 1040);
  app.transform = { active: true };
  fire('touchstart', [a, b], [a, b], 1100);
  fire('touchend', [], [a, b], 1150);
  app.transform.active = false;
  const outside = touch(2, 40, element('outside'));
  fire('touchstart', [a, outside], [a, outside], 1200);
  fire('touchend', [], [a, outside], 1250);
  fire('touchstart', [a], [a], 1300);
  fire('touchstart', [a, outside], [outside], 1320, outside.target);
  fire('touchend', [], [a, outside], 1350);
  assert.equal(undos, 2);
});

test('reset to grid asks for confirmation and supports cancel from either navigation', () => {
  const { app, element } = createApp({ actionButtons: ['header-reset', 'mobile-reset'] });
  element('header-reset').dataset = { action: 'reset-grid' };
  element('mobile-reset').dataset = { action: 'reset-grid' };
  let resets = 0;
  app.collage = {
    images: [{}],
    canvasElement: element('canvas'),
    hideFloatingMenu() {},
    resetArrangement() { resets++; },
  };
  app.closeSidePanes = () => {};
  app.setupEditorListeners();
  element('header-reset').click();
  assert.equal(element('reset-grid-modal').getAttribute('aria-hidden'), 'false');
  element('reset-grid-cancel').click();
  assert.equal(resets, 0);
  assert.equal(element('reset-grid-modal').getAttribute('aria-hidden'), 'true');
  element('mobile-reset').click();
  element('reset-grid-confirm').click();
  assert.equal(resets, 1);
  assert.equal(element('reset-grid-modal').getAttribute('aria-hidden'), 'true');
});

test('reset to grid reports when there are no images', () => {
  const { app, element } = createApp();
  app.collage = { images: [] };
  app.handleMenuAction('reset-grid');
  assert.match(element('toast-container').lastChild.innerHTML, /Add images before resetting/);
  assert.equal(app.resetGridOpen, undefined);
});

test('open collage on the landing page opens the local project picker', () => {
  const { app, element } = createApp();
  element('landing-open').click();
  assert.equal(element('project-file-input').clicks, 1);
  assert.equal(app.currentView, 'landing');
});

test('a single dropped project is opened instead of imported as images', () => {
  const { app, element } = createApp();
  const project = { name: 'Memories.KOLLAGEEN', type: '' };
  let opened;
  app.openProjectFile = file => { opened = file; };
  app.processFiles = () => { throw new Error('Project was treated as images'); };
  let prevented = false;
  let stopped = false;
  element('landing').listeners.drop({
    preventDefault() { prevented = true; },
    stopPropagation() { stopped = true; },
    dataTransfer: { types: ['Files'], files: [project] },
  });
  assert.equal(opened, project);
  assert.equal(prevented, true);
  assert.equal(stopped, true);
  assert.equal(app.currentView, 'landing');
});

test('mixed or multiple project drops are rejected without changing the collage', () => {
  const { app, element } = createApp();
  app.openProjectFile = () => { throw new Error('Unexpected project open'); };
  app.processFiles = () => { throw new Error('Unexpected image import'); };
  for (const files of [
    [{ name: 'one.kollageen' }, { name: 'photo.png', type: 'image/png' }],
    [{ name: 'one.kollageen' }, { name: 'two.kollageen' }],
  ]) {
    app.processLandingDrop(files);
    assert.match(element('toast-container').lastChild.innerHTML, /one collage file by itself/);
    assert.equal(app.currentView, 'landing');
    assert.equal(app.collage, null);
  }
});

test('file drops are blocked while a project dialog is open', () => {
  const { app, element } = createApp();
  app.projectDialogOpen = true;
  app.processLandingDrop = () => { throw new Error('Unexpected file import'); };
  let prevented = false;
  element('landing').listeners.drop({
    preventDefault() { prevented = true; },
    stopPropagation() {},
    dataTransfer: { types: ['Files'], files: [{ name: 'other.kollageen' }] },
  });
  assert.equal(prevented, true);
  assert.match(element('toast-container').lastChild.innerHTML, /Finish opening/);
  prevented = false;
  app.handleEditorDrop({
    preventDefault() { prevented = true; },
    dataTransfer: { types: ['Files'], files: [{ name: 'other.kollageen' }] },
  });
  assert.equal(prevented, true);
  assert.equal(app.currentView, 'landing');
});

test('landing page accepts image drops and recommends a layout', () => {
  const { app, element } = createApp();
  let entry;
  app.goToEditor = (point, data) => { entry = { point, data }; };
  let stopped = false;
  const files = [
    { type: 'image/png' },
    { type: 'image/jpeg' },
    { type: 'text/plain' },
  ];
  element('landing').listeners.drop({
    preventDefault() {},
    stopPropagation() { stopped = true; },
    dataTransfer: { types: ['Files'], files },
  });
  assert.equal(stopped, true);
  assert.equal(entry.point, 'browse-files');
  assert.equal(entry.data.files.length, 2);
  assert.equal(entry.data.layoutId, 'grid_1x2');
});

test('landing page rejects more than 20 images', () => {
  const { app, element } = createApp();
  app.processFiles(Array(21).fill({ type: 'image/png' }));
  assert.equal(app.currentView, 'landing');
  assert.match(element('toast-container').lastChild.innerHTML, /no more than 20 images/);
});

test('choosing a layout never hides images already in the collage', () => {
  const { app, element } = createApp();
  app.goToEditor('start-fresh');
  app.collage.images = [{}, {}, {}];
  app.goToEditor('layout-selected', 'grid_1x2');
  assert.equal(app.currentView, 'editor');
  assert.equal(app.collage.layout.id, 'grid_2x2');
  assert.match(element('toast-container').lastChild.innerHTML, /current layout was kept to show all 3/);
});

test('theme toggle and system changes respect manual choices', () => {
  const { app, element, systemTheme } = createApp({ systemDark: true });
  assert.equal(app.currentTheme, 'dark');
  assert.equal(element('theme-toggle').getAttribute('aria-label'), 'Switch to light theme');
  assert.equal(element('theme-toggle').getAttribute('title'), 'Switch to light theme');

  app.setTheme('light');
  assert.equal(element('theme-toggle').getAttribute('title'), 'Switch to dark theme');
  systemTheme.matches = false;
  systemTheme.listeners.change();
  systemTheme.matches = true;
  systemTheme.listeners.change();
  assert.equal(app.currentTheme, 'light');

  app.setTheme('system');
  systemTheme.matches = false;
  systemTheme.listeners.change();
  assert.equal(app.currentTheme, 'light');
  element('theme-toggle').click();
  assert.equal(app.currentTheme, 'dark');
});

test('every button provides a hover description', () => {
  const html = fs.readFileSync(path.join(__dirname, '../src/index.html'), 'utf8');
  for (const tag of html.match(/<button\b[^>]*>/g)) {
    assert.match(tag, /\b(?:title|data-tooltip)="[^"]+"/, `Missing hover description: ${tag}`);
  }
});

test('custom canvas dimensions reject invalid values without changing the canvas', () => {
  const { app, element } = createApp();
  const updates = [];
  app.collage = { setCanvasSize(settings) { updates.push(settings); } };
  app.syncSettingsControls = () => {};
  app.setupEditorListeners();
  const submit = () => element('custom-size-form').listeners.submit({ preventDefault() {} });

  element('custom-width').value = '8192';
  element('custom-height').value = '8192';
  submit();
  assert.equal(updates.length, 0);
  assert.equal(element('custom-size-error').hidden, false);
  assert.match(element('custom-size-error').textContent, /16.7 megapixels/);

  element('custom-width').value = '2400';
  element('custom-height').value = '1800';
  submit();
  assert.equal(updates.length, 1);
  assert.equal(updates[0].customWidth, 2400);
  assert.equal(updates[0].customHeight, 1800);
});

test('collage status reflects its dimensions, resolution and image count', () => {
  const { app, element } = createApp();
  app.collage = { canvasElement: { width: 2400, height: 1800 }, images: [{}, {}] };
  app.updateCollageStatus();
  assert.equal(element('status-dimensions').textContent, '2400 × 1800 px');
  assert.equal(element('status-resolution').textContent, '4.32 MP');
  assert.equal(element('status-images').textContent, '2 images');
  app.collage.canvasElement.width = 1;
  app.collage.canvasElement.height = 1;
  app.collage.images.pop();
  app.updateCollageStatus();
  assert.equal(element('status-resolution').textContent, '<0.01 MP');
  assert.equal(element('status-images').textContent, '1 image');
});

test('dropped images require confirmation and expand the layout without replacing existing images', async () => {
  const { app, element } = createApp();
  const original = { src: 'original' };
  app.currentView = 'editor';
  app.collage = {
    images: [original, { src: 'second' }],
    layout: { cells: [{}, {}] },
    hideFloatingMenu() {},
    async addImage(src) {
      this.images.push({ src });
      this.layout = { id: 'asymmetric_1', cells: [{}, {}, {}] };
    },
  };
  app.readFileAsDataUrl = async file => file.name;
  const image = { name: 'added.png', type: 'image/png' };
  const other = { name: 'notes.txt', type: 'text/plain' };
  const drop = () => app.handleEditorDrop({
    preventDefault() {},
    dataTransfer: { types: ['Files'], files: [image, other] },
  });

  drop();
  assert.equal(app.collage.images.length, 2);
  assert.match(element('drop-confirm-note').textContent, /without empty slots/i);
  assert.match(element('drop-confirm-note').textContent, /1 non-image file/);
  app.closeDropConfirmation();
  assert.equal(app.collage.images.length, 2);

  drop();
  await app.confirmDroppedImages();
  assert.equal(app.collage.images.length, 3);
  assert.equal(app.collage.images[0], original);
  assert.equal(app.collage.images[2].src, 'added.png');
  assert.equal(app.collage.layout.id, 'asymmetric_1');
  assert.equal(element('drop-confirm-modal').getAttribute('aria-hidden'), 'true');
});

test('drops above the collage limit do not change images or open confirmation', () => {
  const { app, element } = createApp();
  app.currentView = 'editor';
  app.collage = { images: Array(20).fill({}), layout: { cells: Array(20).fill({}) } };
  app.handleEditorDrop({
    preventDefault() {},
    dataTransfer: { types: ['Files'], files: [{ type: 'image/png' }] },
  });
  assert.equal(app.collage.images.length, 20);
  assert.equal(app.pendingDroppedFiles, undefined);
  assert.match(element('toast-container').lastChild.innerHTML, /up to 20 images/);
});

test('unreadable dropped images leave the existing collage and layout unchanged', async () => {
  const { app, element } = createApp();
  const original = { src: 'original' };
  const layout = { id: 'grid_1x1', cells: [{}] };
  app.currentView = 'editor';
  app.collage = {
    images: [original],
    layout,
    hideFloatingMenu() {},
    async addImage() { throw new Error('Cannot decode'); },
  };
  app.readFileAsDataUrl = async () => 'invalid image data';
  app.handleEditorDrop({
    preventDefault() {},
    dataTransfer: { types: ['Files'], files: [{ name: 'bad.png', type: 'image/png' }] },
  });
  await app.confirmDroppedImages();
  assert.equal(app.collage.images.length, 1);
  assert.equal(app.collage.images[0], original);
  assert.equal(app.collage.layout, layout);
  assert.match(element('toast-container').lastChild.innerHTML, /Added 0 of 1/);
});

test('menu image picker appends multiple images without a drop confirmation', async () => {
  const { app, element } = createApp();
  const original = { src: 'original' };
  app.currentView = 'editor';
  app.collage = {
    images: [original], layout: { cells: [{}, {}, {}] },
    hideFloatingMenu() {},
    async addImage(src) { this.images.push({ src }); },
  };
  app.readFileAsDataUrl = async file => file.name;
  app.handleMenuAction('add-images');
  assert.equal(element('bulk-image-input').clicks, 1);
  await app.queueEditorImages([{ name: 'one.png', type: 'image/png' }, { name: 'two.png', type: 'image/png' }], false);
  assert.deepEqual(app.collage.images.map(image => image.src), ['original', 'one.png', 'two.png']);
  assert.equal(element('drop-confirm-modal').getAttribute('aria-hidden'), 'true');
});

test('editable project downloads include images and edits', async () => {
  const { app, context } = createApp();
  const collage = { settings: { canvasSize: 'custom' }, images: [{ src: 'data:image/png;base64,abc', panX: 0.2 }] };
  app.collage = { getCollageData: () => collage };
  app.saveProject();
  const saved = JSON.parse(await context.downloadedBlob.text());
  assert.equal(saved.format, 'kollageen-project');
  assert.equal(saved.version, 1);
  assert.equal(saved.collage.images[0].panX, 0.2);
});

test('opening a collage stages edits and asks before replacing current work', async () => {
  const { app, element } = createApp();
  const original = { src: 'original' };
  app.collage = {
    canvasElement: element('canvas'), images: [original], selectedImageIndex: 0,
    settings: { canvasSize: 'web-1920x1080' }, layout: { id: 'grid_2x2', cells: [{}, {}, {}, {}] },
    hideFloatingMenu() {}, render() {},
    setCanvasSize(settings) { this.settings = { ...settings }; this.canvasElement.width = 1920; this.canvasElement.height = 1080; },
  };
  app.syncSettingsControls = () => {};
  const project = {
    settings: { canvasSize: 'web-1920x1080' }, layout: { id: 'grid_2x2' },
    images: [{ src: 'data:image/png;base64,abc', rotation: 37, zoom: 150, panX: 0.2, flip: { x: -1, y: 1 } }],
  };
  await app.openProject(async () => project);
  assert.equal(app.collage.images[0], original);
  assert.equal(app.projectDialogOpen, true);
  app.closeProjectConfirmation();
  assert.equal(app.collage.images[0], original);
  assert.equal(app.currentView, 'landing');
  await app.openProject(async () => project);
  app.confirmOpenProject();
  assert.equal(app.currentView, 'editor');
  assert.equal(app.collage.images[0].rotation, 37);
  assert.equal(app.collage.images[0].zoom, 150);
  assert.equal(app.collage.images[0].panX, 0.2);
  assert.equal(app.collage.images[0].flip.x, -1);
  assert.equal(app.collage.selectedImageIndex, null);
});

test('invalid or unreadable collage files do not replace the current work', async () => {
  const { app, element, context } = createApp();
  const original = { src: 'original' };
  app.collage = { canvasElement: element('canvas'), images: [original] };
  for (const src of ['https://example.com/image.png', 'data:image/png;base64,broken']) {
    await app.openProject(async () => ({
      settings: { canvasSize: 'web-1920x1080' }, layout: { id: 'grid_2x2' }, images: [{ src }],
    }));
    assert.equal(app.collage.images[0], original);
    assert.equal(app.projectDialogOpen, false);
    assert.match(element('toast-container').lastChild.innerHTML, /Could not open/);
  }
  context.FileReader = class {
    readAsText(file) { this.result = file.contents; this.onload(); }
  };
  await app.openProjectFile({ contents: '{"format": "not-kollageen"}' });
  assert.equal(app.collage.images[0], original);
  assert.match(element('toast-container').lastChild.innerHTML, /Could not open/);
});

test('landing project loads only after validation and leaves invalid files on the landing page', async () => {
  const { app, element, context } = createApp();
  context.FileReader = class {
    readAsText(file) { this.result = file.contents; this.onload(); }
  };
  let initialized = 0;
  app.initializeEditor = () => {
    initialized++;
    app.collage = {
      canvasElement: element('canvas'), images: [], selectedImageIndex: null,
      settings: { canvasSize: 'web-1920x1080' }, layout: { id: 'grid_2x2', cells: [{}, {}, {}, {}] },
      hideFloatingMenu() {}, render() {},
      setCanvasSize(settings) {
        this.settings = { ...settings };
        this.canvasElement.width = 1920;
        this.canvasElement.height = 1080;
      },
    };
  };
  app.syncSettingsControls = () => {};
  await app.openProjectFile({ contents: '{invalid' });
  assert.equal(initialized, 0);
  assert.equal(app.collage, null);
  assert.equal(app.currentView, 'landing');
  assert.match(element('toast-container').lastChild.innerHTML, /Could not open/);

  const file = {
    contents: JSON.stringify({
      format: 'kollageen-project', version: 1,
      collage: {
        settings: { canvasSize: 'web-1920x1080' }, layout: { id: 'grid_2x2' },
        images: [{ src: 'data:image/png;base64,abc', rotation: 37 }],
      },
    }),
  };
  await app.openProjectFile(file);
  assert.equal(initialized, 1);
  assert.equal(app.currentView, 'editor');
  assert.equal(app.collage.images.length, 1);
  assert.equal(app.collage.images[0].rotation, 37);
});

test('a canvas allocation failure rolls back the previously open collage', () => {
  const { app, element } = createApp();
  const original = { src: 'original' };
  const layout = { id: 'grid_2x2', cells: [{}, {}, {}, {}] };
  app.collage = {
    canvasElement: element('canvas'), images: [original], selectedImageIndex: 0,
    settings: { canvasSize: 'custom', customWidth: 1000, customHeight: 500 }, layout,
    setCanvasSize(settings) {
      this.settings = { ...settings };
      if (settings.customWidth === 2000) throw new Error('Unsupported size');
    },
  };
  assert.throws(() => app.applyPreparedProject({
    settings: { canvasSize: 'custom', customWidth: 2000, customHeight: 1000 },
    images: [], layoutId: 'grid_2x2',
  }), /Unsupported size/);
  assert.equal(app.collage.images[0], original);
  assert.equal(app.collage.layout, layout);
  assert.equal(app.collage.settings.customWidth, 1000);
  assert.equal(app.collage.selectedImageIndex, 0);
});

test('spacing controls stay synchronized when linked and work independently when unlinked', () => {
  const { app, element } = createApp();
  const canvasContext = {};
  vm.createContext(canvasContext);
  const source = fs.readFileSync(path.join(__dirname, '../src/js/canvas.js'), 'utf8');
  vm.runInContext(`${source}\nglobalThis.CollageCanvas = CollageCanvas;`, canvasContext);
  app.collage = Object.create(canvasContext.CollageCanvas.prototype);
  app.collage.settings = { borderWidth: 15, imageGap: 15, linkSpacing: true };
  app.collage.render = () => {};
  const border = element('border-width');
  const gap = element('image-gap');
  const link = element('link-spacing');
  const radius = element('corner-radius');
  border.nextElementSibling = {};
  gap.nextElementSibling = {};
  radius.nextElementSibling = {};
  app.setupEditorListeners();
  app.syncSpacingControls();
  assert.equal(link.checked, true);

  border.value = '24';
  border.listeners.input({ target: border });
  assert.equal(gap.value, 24);
  assert.equal(gap.nextElementSibling.textContent, '24px');
  gap.value = '100';
  gap.listeners.input({ target: gap });
  assert.equal(border.value, 100);
  assert.equal(border.nextElementSibling.textContent, '100px');

  link.checked = false;
  link.listeners.change({ target: link });
  gap.value = '8';
  gap.listeners.input({ target: gap });
  assert.equal(border.value, 100);
  assert.equal(gap.nextElementSibling.textContent, '8px');
  assert.equal(app.collage.settings.linkSpacing, false);
  radius.value = '50';
  radius.listeners.input({ target: radius });
  assert.equal(app.collage.settings.cornerRadius, 50);
  assert.equal(radius.nextElementSibling.textContent, '50px');
});

test('project settings preserve the spacing link and do not alter legacy widths', async () => {
  const { app } = createApp();
  const project = {
    settings: { canvasSize: 'web-1920x1080', borderWidth: 25, imageGap: 10 },
    layout: { id: 'grid_2x2' },
    images: [],
  };
  const legacy = await app.prepareProject(project);
  assert.equal(legacy.settings.borderWidth, 25);
  assert.equal(legacy.settings.imageGap, 10);
  assert.equal(legacy.settings.linkSpacing, true);
  project.settings.linkSpacing = false;
  const unlinked = await app.prepareProject(project);
  assert.equal(unlinked.settings.linkSpacing, false);
  project.settings.linkSpacing = 'false';
  await assert.rejects(app.prepareProject(project), /Invalid collage settings/);
});

test('custom sections with more than 20 images round-trip and reject invalid geometry', async () => {
  const { app, context, element } = createApp();
  const source = fs.readFileSync(path.join(__dirname, '../src/js/layouts.js'), 'utf8');
  vm.runInContext(source, context);
  let decodes = 0;
  context.CollageCanvas.createImageData = async src => {
    decodes++;
    return { src, img: {} };
  };
  const regions = Array.from({ length: 21 }, (_, index) => {
    const rect = { x: index / 21, y: 0, width: 1 / 21, height: 1 };
    return { ...rect, parts: [rect] };
  });
  const project = {
    settings: { canvasSize: 'web-1920x1080' },
    layout: { id: 'custom', regions },
    images: regions.map((_, index) => ({ src: 'data:image/png;base64,abc', rotation: index })),
  };
  const prepared = await app.prepareProject(project);
  assert.equal(prepared.images.length, 21);
  assert.equal(decodes, 1);
  assert.notEqual(prepared.images[0].flip, prepared.images[1].flip);
  app.collage = {
    canvasElement: element('canvas'), images: [], selectedImageIndex: null,
    settings: {}, layout: { id: 'grid_2x2' },
    setCanvasSize(settings) {
      this.settings = settings;
      this.canvasElement.width = 1200;
      this.canvasElement.height = 800;
    },
    render() {},
  };
  app.syncSettingsControls = () => {};
  app.applyPreparedProject(prepared);
  assert.equal(app.collage.images.length, 21);
  assert.equal(app.collage.layout.regions.length, 21);
  assert.ok(Math.abs(app.collage.layout.cells[20].x - 1200 * 20 / 21) < 1e-8);

  const invalid = structuredClone(project);
  invalid.layout.regions[1].x = 0;
  await assert.rejects(app.prepareProject(invalid), /Invalid custom collage layout/);
  const tiny = { x: 0, y: 0, width: 0.00001, height: 0.00001 };
  const right = { x: tiny.width, y: 0, width: 1 - tiny.width, height: tiny.height };
  const bottom = { x: 0, y: tiny.height, width: 1, height: 1 - tiny.height };
  const incomplete = {
    ...project,
    layout: { id: 'custom', regions: [
      { ...tiny, parts: [{ ...tiny, width: tiny.width / 2 }] },
      { ...right, parts: [right] },
      { ...bottom, parts: [bottom] },
    ] },
    images: project.images.slice(0, 3),
  };
  await assert.rejects(app.prepareProject(incomplete), /Invalid custom collage layout/);
  assert.equal(app.collage.images.length, 21);
});

test('a removal that needs a reset can be cancelled or confirmed', () => {
  const { app, element } = createApp();
  const removals = [];
  app.collage = {
    canvasElement: element('canvas'),
    canRemoveImage: () => false,
    hideFloatingMenu() {},
    removeImage(index, options) { removals.push({ index, options }); },
  };
  app.requestRemoveImage(3);
  assert.equal(element('remove-confirm-modal').getAttribute('aria-hidden'), 'false');
  app.closeRemoveConfirmation();
  assert.equal(removals.length, 0);
  app.requestRemoveImage(3);
  app.confirmRemoveImage();
  assert.equal(removals.length, 1);
  assert.equal(removals[0].index, 3);
  assert.equal(removals[0].options.resetLayout, true);
  assert.equal(element('remove-confirm-modal').getAttribute('aria-hidden'), 'true');
});
