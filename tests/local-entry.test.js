const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function createApp({ blockStorage = false, systemDark = false, actionButtons = [], savedPreferences = {}, recoveryStore } = {}) {
  const elements = new Map();
  function element(id) {
    if (!elements.has(id)) {
      const classes = new Set();
      elements.set(id, {
        id,
        dataset: {},
        hidden: ['view-panel', 'recovery-notice', 'header-add-menu'].includes(id),
        value: '',
        attributes: {},
        style: {
          setProperty(name, value) { this[name] = value; },
          removeProperty(name) { delete this[name]; },
        },
        getBoundingClientRect() { return { height: 220 }; },
        listeners: {},
        classList: {
          add(name) { classes.add(name); },
          remove(name) { classes.delete(name); },
          contains(name) { return classes.has(name); },
          toggle(name, force) {
            const enabled = force ?? !classes.has(name);
            if (enabled) classes.add(name);
            else classes.delete(name);
            return enabled;
          },
        },
        setAttribute(name, value) { this.attributes[name] = value; },
        getAttribute(name) { return this.attributes[name]; },
        removeAttribute(name) { delete this.attributes[name]; },
        addEventListener(name, callback) { this.listeners[name] = callback; },
        click() { this.clicks = (this.clicks || 0) + 1; this.listeners.click?.(); },
        focus() { document.activeElement = this; },
        contains(target) { return target === this; },
        closest(selector) { return selector === `#${this.id}` ? this : null; },
        querySelector(selector) { return element(`${id} ${selector}`); },
        appendChild(child) { this.lastChild = child; },
        remove() { this.removed = true; },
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
      if (selector === '[data-creation-mode]') {
        return ['collage', 'kaleidoscope'].map(mode => {
          const button = element(`creation-mode-${mode}`);
          button.dataset.creationMode = mode;
          return button;
        });
      }
      if (selector === '[data-save-format]') {
        return ['project', 'png', 'jpeg'].map(format => {
          const button = element(`save-format-${format}`);
          button.dataset.saveFormat = format;
          return button;
        });
      }
      if (selector === '[data-spacing-tab]') {
        return ['measures', 'color'].map(name => {
          const button = element(`spacing-tab-${name}`);
          button.dataset.spacingTab = name;
          return button;
        });
      }
      return selector === '.header-action[data-action]' ? actionButtons.map(element) : [];
    },
    createElement() { return element(`created-${elements.size}`); },
    addEventListener(name, callback, options) {
      (this.listeners[name] ||= []).push({ callback, options });
    },
  };
  const saved = new Map(Object.entries(savedPreferences));
  const storage = {
    getItem(key) {
      if (blockStorage) throw new Error('Storage blocked');
      return saved.get(key) ?? null;
    },
    setItem(key, value) {
      if (blockStorage) throw new Error('Storage blocked');
      saved.set(key, String(value));
    },
    removeItem(key) {
      if (blockStorage) throw new Error('Storage blocked');
      saved.delete(key);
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
    window: {
      innerWidth: 1280, innerHeight: 900,
      matchMedia: query => query === '(prefers-color-scheme: dark)' ? systemTheme : { matches: false },
      dispatchEvent() {}, addEventListener() {},
    },
    navigator: { platform: 'Linux' },
    CustomEvent: class CustomEvent {},
    Blob,
    crypto: require('node:crypto').webcrypto,
    RecoveryStore: class {
      constructor(options) {
        const store = recoveryStore || {
          async read() { return null; },
          async claim() { this.owned = true; },
          async write(project, documentId) { this.saved = { project, documentId }; return Date.now(); },
          async forget() { this.saved = null; },
          async release() { this.owned = false; },
        };
        store.onLost = options.onLost;
        return store;
      }
    },
    URL: {
      createObjectURL(blob) { context.downloadedBlob = blob; return 'blob:project'; },
      revokeObjectURL() {},
    },
    console: { log() {}, warn() {}, error() {} },
    setTimeout() {},
    clearTimeout() {},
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
      getCollageData() { return { mode: 'collage', settings: { outerRoundness: 0 }, layout: this.layout, images: this.images }; }
    },
    ImageSwapController: class {},
    LandingShowcase: class { setMode(mode) { this.mode = mode; } },
    LayoutGlide: class { run(change) { return change(); } },
    landingTiles: () => [],
    collagePalette: () => [],
    ImageTransformEditor: class {},
    CanvasResizeEditor: class {},
    CanvasViewport: class {},
    SeparatorEditor: class {},
    CANVAS_SIZE_PRESETS: { 'web-1920x1080': {}, 'insta-square': {} },
    isValidCustomSize: (width, height) => Number.isInteger(width) && Number.isInteger(height) &&
      width > 0 && height > 0 && width <= 8192 && height <= 8192 && width * height <= 16777216,
    getLayoutIdForImageCount: count => count === 1 ? 'grid_1x1' : count === 2 ? 'grid_1x2' : 'asymmetric_1',
    defaultCollageSettings: () => ({ borderWidth: 15, imageGap: 15, outerRoundness: 0, canvasSize: 'web-1920x1080' }),
    IMAGE_COLOR_PROPERTIES: ['brightness', 'contrast', 'saturation', 'hue', 'sharpness', 'opacity'],
    SEPARATOR_MAX_FACES: 400,
    defaultColorScope: () => ({ allImages: false, values: { brightness: 0, contrast: 0, saturation: 0, hue: 0, sharpness: 0, opacity: 100 } }),
    LAYOUTS: { grid_1x1: {}, grid_1x2: {}, grid_2x2: {} },
    getLayout: id => ({ id, cells: Array(id === 'grid_1x2' ? 2 : 4).fill({}) }),
  };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../src/js/grid.js'), 'utf8'), context);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../src/js/sliders.js'), 'utf8'), context);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../src/js/kaleidoscope-warp.js'), 'utf8'), context);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../src/js/kaleidoscope.js'), 'utf8'), context);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../src/js/filters.js'), 'utf8'), context);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../src/js/live-camera.js'), 'utf8'), context);
  const source = fs.readFileSync(path.join(__dirname, '../src/js/app.js'), 'utf8');
  vm.runInContext(`${source}\nglobalThis.KollageeApp = KollageeApp;`, context);
  const app = new context.KollageeApp();
  app.yieldImport = async () => {};
  return { app, element, systemTheme, context, document };
}

function cameraTestApp() {
  const { app, context, document, element } = createApp();
  app.activeImportProgress = null;
  app.currentView = 'editor';
  app.collage = {
    mode: 'kaleidoscope', images: [{ src: 'original', img: { width: 400, height: 400 } }],
    kaleidoscope: { sourceZoom: 100 }, render() { this.renders = (this.renders || 0) + 1; },
  };
  app.importBlocked = () => false;
  app.closeComposePane = () => {};
  app.showToast = (message) => { app.cameraMessage = message; };
  context.window.requestAnimationFrame = callback => { context.nextFrame = callback; return 1; };
  context.window.cancelAnimationFrame = () => {};
  context.File = class File extends Blob {
    constructor(parts, name, options) { super(parts, options); this.name = name; }
  };
  const makeStream = facing => {
    const track = {
      stopped: false, stop() { this.stopped = true; },
      getSettings() { return { facingMode: facing }; },
      addEventListener(name, callback) { this[name] = callback; },
    };
    return { track, getTracks: () => [track], getVideoTracks: () => [track] };
  };
  document.createElement = name => {
    if (name === 'video') return {
      videoWidth: 640, videoHeight: 480,
      play: () => context.playVideo ? context.playVideo() : Promise.resolve(),
    };
    if (name === 'canvas') return {
      getContext: () => ({
        drawImage() { context.cameraDraws = (context.cameraDraws || 0) + 1; },
        fillRect() { context.neutralDraws = (context.neutralDraws || 0) + 1; },
      }),
      toBlob: callback => callback(new Blob(['frame'], { type: 'image/png' })),
    };
    return element(`created-${name}`);
  };
  return { app, context, document, element, makeStream };
}

test('live camera previews transient frames and captures through source replacement', async () => {
  const { app, context, element, makeStream } = cameraTestApp();
  const stream = makeStream('environment');
  context.navigator.mediaDevices = { getUserMedia: async () => stream };
  const imported = [];
  app.importImages = async (files, options) => { imported.push({ files, options }); return true; };
  await app.liveCamera.start();
  assert.equal(app.collage.liveCameraSource, app.liveCamera.video);
  assert.equal(app.collage.images[0].src, 'original');
  assert.equal(element('live-camera-controls').hidden, false);
  assert.deepEqual(
    { ...context.kaleidoscopeTextureSize(app.collage, 240) },
    { width: 320, height: 240 },
  );
  app.collage.patternTexture = {};
  context.nextFrame(100);
  assert.equal(app.collage.patternTexture, null);
  await app.liveCamera.capture();
  assert.equal(imported[0].files[0].name, 'camera.png');
  assert.equal(imported[0].options.replaceSource, true);
  assert.equal(app.liveCamera.active, false);
  assert.equal(stream.track.stopped, true);
  assert.equal(app.collage.liveCameraSource, null);
  assert.equal(element('live-camera-controls').hidden, true);
});

test('cancelling camera permission or playback stops late streams and keeps the original source', async () => {
  const { app, context, makeStream } = cameraTestApp();
  let grant;
  context.navigator.mediaDevices = { getUserMedia: () => new Promise(resolve => { grant = resolve; }) };
  const opening = app.liveCamera.start();
  app.liveCamera.stop();
  const lateStream = makeStream('environment');
  grant(lateStream);
  await opening;
  assert.equal(lateStream.track.stopped, true);

  const stream = makeStream('environment');
  let play;
  let playbackStarted;
  const playbackReady = new Promise(resolve => { playbackStarted = resolve; });
  context.navigator.mediaDevices.getUserMedia = async () => stream;
  context.playVideo = () => new Promise(resolve => { play = resolve; playbackStarted(); });
  const playing = app.liveCamera.start();
  await playbackReady;
  app.liveCamera.stop();
  assert.equal(stream.track.stopped, true);
  play();
  await playing;
  assert.equal(app.liveCamera.active, false);
  assert.equal(app.collage.images[0].src, 'original');
});

test('camera switch releases the old stream and restores it if the other camera is unavailable', async () => {
  const { app, context, makeStream } = cameraTestApp();
  const first = makeStream('environment');
  const restored = makeStream('environment');
  const requests = [];
  context.navigator.mediaDevices = {
    async getUserMedia(options) {
      requests.push(options.video.facingMode);
      if (requests.length === 2) throw new Error('No front camera');
      return requests.length === 1 ? first : restored;
    },
  };
  await app.liveCamera.start();
  await app.liveCamera.switchCamera();
  assert.equal(first.track.stopped, true);
  assert.equal(requests[1].exact, 'user');
  assert.equal(app.liveCamera.stream, restored);
  assert.match(app.cameraMessage, /Could not switch cameras/);
  app.liveCamera.stop();
});

test('a stopped camera or a cancelled shutter cannot replace the original image', async () => {
  const { app, context, document, makeStream } = cameraTestApp();
  const stream = makeStream('user');
  context.navigator.mediaDevices = { getUserMedia: async () => stream };
  await app.liveCamera.start();
  let finishBlob;
  document.createElement = () => ({
    getContext: () => ({ drawImage() {} }),
    toBlob: callback => { finishBlob = callback; },
  });
  let imports = 0;
  app.importImages = async () => { imports++; };
  const capture = app.liveCamera.capture();
  stream.track.ended();
  finishBlob(new Blob(['frame'], { type: 'image/png' }));
  await capture;
  assert.equal(imports, 0);
  assert.equal(app.liveCamera.active, false);
  assert.equal(app.collage.images[0].src, 'original');
  assert.match(app.cameraMessage, /camera stopped/i);
});

test('front page quick start opens a live Kaleidoscope with a neutral source, not a camera frame', async () => {
  const { app, context, element, makeStream } = cameraTestApp();
  app.currentView = 'landing';
  app.collage = null;
  const stream = makeStream('environment');
  context.navigator.mediaDevices = { getUserMedia: async () => stream };
  let options;
  app.importImages = async (files, settings) => {
    options = settings;
    assert.equal(files[0].name, 'camera.png');
    assert.equal(settings.shouldContinue(), true);
    app.collage = {
      mode: 'kaleidoscope', images: [{ src: 'neutral' }],
      kaleidoscope: { sourceZoom: 100 }, render() {},
    };
    app.currentView = 'editor';
    app.recoveryEpoch++;
    return true;
  };
  assert.equal(await app.liveCamera.start('environment', false, true), true);
  assert.equal(options.mode, 'kaleidoscope');
  assert.equal(options.liveStart, true);
  assert.equal(context.neutralDraws, 1);
  assert.equal(context.cameraDraws, undefined);
  assert.equal(app.collage.images[0].src, 'neutral');
  assert.equal(app.collage.liveCameraSource, app.liveCamera.video);
  assert.equal(element('live-camera-controls').hidden, false);
  app.liveCamera.stop();
  assert.equal(stream.track.stopped, true);
});

test('front page camera denial and cancellation do not create or replace a document', async () => {
  const { app, context, element, makeStream } = cameraTestApp();
  app.currentView = 'landing';
  app.collage = null;
  let imports = 0;
  app.importImages = async () => { imports++; };
  context.navigator.mediaDevices = { getUserMedia: async () => { throw new Error('Permission denied'); } };
  await app.liveCamera.start('environment', false, true);
  assert.equal(app.currentView, 'landing');
  assert.equal(app.collage, null);
  assert.match(app.cameraMessage, /permissions/);
  assert.equal(element('landing-live').getAttribute('aria-label'), 'Start live Kaleidoscope with camera');

  let finish;
  context.navigator.mediaDevices.getUserMedia = () => new Promise(resolve => { finish = resolve; });
  const opening = app.liveCamera.start('environment', false, true);
  assert.equal(element('landing-live').getAttribute('aria-label'), 'Cancel camera');
  app.liveCamera.stop();
  const stream = makeStream('environment');
  finish(stream);
  await opening;
  assert.equal(stream.track.stopped, true);
  assert.equal(imports, 0);
  assert.equal(app.collage, null);
});

test('front page camera initialization cannot commit after cancellation', async () => {
  const { app, context, makeStream } = cameraTestApp();
  app.currentView = 'landing';
  app.collage = null;
  const stream = makeStream('environment');
  context.navigator.mediaDevices = { getUserMedia: async () => stream };
  let resume;
  let began;
  const started = new Promise(resolve => { began = resolve; });
  app.importImages = async (files, options) => {
    began();
    await new Promise(resolve => { resume = resolve; });
    if (!options.shouldContinue()) return;
    app.collage = { mode: 'kaleidoscope' };
    return true;
  };
  const opening = app.liveCamera.start('environment', false, true);
  await started;
  app.liveCamera.stop();
  resume();
  await opening;
  assert.equal(stream.track.stopped, true);
  assert.equal(app.collage, null);
  assert.equal(app.currentView, 'landing');
});

test('adding a section opens the picker for the new empty section and reports failures', () => {
  const { app, element } = createApp();
  const layout = { id: 'mesh' };
  let received;
  app.collage = {
    layout,
    addEmptySection(index, direction) { received = [index, direction]; return 4; },
    hideFloatingMenu() {},
  };
  app.hideAdjustmentPanel = () => {};
  app.addImageSection(2, 'up');
  assert.deepEqual(received, [2, 'up']);
  assert.equal(app.pendingEmptyCell, 4);
  assert.equal(app.pendingSplitLayout, layout);
  assert.equal(element('add-image-input').clicks, 1);

  const messages = [];
  app.showToast = message => messages.push(message);
  app.collage.addEmptySection = () => { throw new Error('You can import at most 20 images.'); };
  app.addImageSection(0, 'right');
  assert.match(messages[0], /at most 20/);
  assert.equal(element('add-image-input').clicks, 1);
});

function toastClock(context) {
  let now = 0;
  let nextId = 0;
  const timers = new Map();
  context.Date = class extends Date { static now() { return now; } };
  context.setTimeout = (callback, delay) => {
    const id = ++nextId;
    timers.set(id, { callback, at: now + delay });
    return id;
  };
  context.clearTimeout = id => timers.delete(id);
  return ms => {
    const end = now + ms;
    while (true) {
      const next = [...timers.entries()].sort((a, b) => a[1].at - b[1].at)[0];
      if (!next || next[1].at > end) break;
      now = next[1].at;
      timers.delete(next[0]);
      next[1].callback();
    }
    now = end;
  };
}

test('notifications pause while hovered or focused and preserve their remaining time', () => {
  const { app, context } = createApp();
  const tick = toastClock(context);
  const toast = app.showToast('Warning', 'warning');
  assert.match(toast.innerHTML, /class="toast-icon" aria-hidden="true"><svg/);
  assert.doesNotMatch(toast.innerHTML, /[✓⚠✕ℹ•]/);
  assert.match(toast.lastChild.innerHTML, /<svg viewBox="0 0 24 24"/);
  tick(2000);
  toast.listeners.mouseenter();
  toast.listeners.focusin();
  tick(10000);
  toast.listeners.mouseleave();
  tick(10000);
  assert.equal(toast.removed, undefined);
  toast.listeners.focusout({ relatedTarget: null });
  tick(3999);
  assert.equal(toast.removed, undefined);
  tick(1);
  assert.equal(toast.removed, true);
});

test('notifications can be dismissed and queued notifications start their timer when shown', () => {
  const { app, context, element } = createApp();
  const tick = toastClock(context);
  const first = app.showToast('First', 'info', 2000);
  const second = app.showToast('Second', 'info', 10000);
  assert.equal(element('toast-container').lastChild, first);
  tick(1000);
  first.lastChild.click();
  assert.equal(first.removed, true);
  assert.equal(element('toast-container').lastChild, second);
  tick(9000);
  assert.equal(second.removed, undefined);
  tick(1000);
  assert.equal(second.removed, true);
});

test('a queued progress notification can be removed before it is shown', () => {
  const { app, context, element } = createApp();
  const tick = toastClock(context);
  const first = app.showToast('One');
  const progress = app.showToast('Opening', 'info', 60000);
  app.dismissToast(progress);
  tick(3000);
  assert.equal(progress.removed, true);
  assert.equal(element('toast-container').lastChild, first);
});

test('editor shortcuts crop, save, open and export without intercepting text or active edits', () => {
  const { app, element } = createApp();
  app.currentView = 'editor';
  app.collage = { images: [{}], selectedImageIndex: 0 };
  let crop = 0, save = 0, exportCount = 0;
  app.startCrop = index => { crop += index + 1; };
  app.saveProject = () => { save++; };
  app.showSavePane = format => { assert.equal(format, 'jpeg'); exportCount++; };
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
  assert.equal(element('open-file-input').clicks, 1);
  assert.equal(exportCount, 1);
  key('c', { target: { tagName: 'INPUT' } });
  app.transform = { active: true };
  key('c');
  key('s', { ctrlKey: true });
  assert.equal(crop, 1);
  assert.equal(save, 1);
});

test('immersive mode requests fullscreen, restores the view on browser exit and leaves external fullscreen alone', async () => {
  const { app, element, document } = createApp();
  const changes = [];
  app.currentView = 'editor';
  app.collage = {
    viewport: { setImmersive(value) { changes.push(value); } },
    hideFloatingMenu() {},
  };
  app.commitActiveEdit = () => true;
  app.closeMenu = app.closeSidePanes = () => {};
  app.showToast = () => {};
  let exits = 0;
  document.documentElement = {
    requestFullscreen() {
      document.fullscreenElement = this;
      document.listeners.fullscreenchange[0].callback();
      return Promise.resolve();
    },
  };
  document.exitFullscreen = () => {
    exits++;
    document.fullscreenElement = null;
    document.listeners.fullscreenchange[0].callback();
    return Promise.resolve();
  };
  element('immersive-toggle').click();
  await Promise.resolve();
  assert.equal(app.immersive, true);
  assert.equal(element('editor').classList.contains('immersive'), true);
  assert.equal(element('immersive-toggle').getAttribute('aria-label'), 'Exit immersive mode');
  document.fullscreenElement = null;
  document.listeners.fullscreenchange[0].callback();
  assert.equal(app.immersive, false);
  assert.equal(exits, 0);
  assert.deepEqual(changes, [true, false]);
  document.fullscreenElement = { external: true };
  element('immersive-toggle').click();
  element('immersive-toggle').click();
  assert.equal(exits, 0);
  assert.equal(element('immersive-toggle').getAttribute('aria-pressed'), 'false');
});

test('the canvas mode switch works outside immersive mode without finishing an active crop', () => {
  const { app, element } = createApp();
  let hidden = 0, cancelled = 0;
  const viewport = {
    panMode: false, geometryBusy: () => false,
    setPanMode(value) { this.panMode = value; },
  };
  app.currentView = 'editor';
  app.collage = {
    viewport, hideFloatingMenu() { hidden++; },
    separatorEditor: { hide() { hidden++; } },
  };
  app.imageSwap = { cancelDrag() { cancelled++; } };
  app.transform = { active: true };
  app.commitActiveEdit = () => { throw new Error('Crop must remain active'); };
  element('canvas-mode-toggle').click();
  assert.equal(viewport.panMode, true);
  assert.equal(element('canvas-mode-toggle').getAttribute('aria-checked'), 'true');
  assert.equal(element('editor').classList.contains('canvas-view-mode'), true);
  assert.equal(hidden, 2);
  assert.equal(cancelled, 1);
  assert.equal(app.transform.active, true);
  element('canvas-mode-toggle').click();
  assert.equal(viewport.panMode, false);
  assert.equal(element('canvas-mode-toggle').getAttribute('aria-checked'), 'false');
  assert.equal(element('editor').classList.contains('canvas-view-mode'), false);
});

test('Kaleidoscope framing hint waits until View mode ends', () => {
  const { app, element, context } = createApp();
  const viewport = { panMode: true, geometryBusy: () => false, setPanMode(value) { this.panMode = value; } };
  app.currentView = 'editor';
  app.collage = { mode: 'kaleidoscope', images: [{}], viewport };
  const hint = element('source-framing-hint');
  hint.hidden = true;
  app.showSourceFramingHint();
  assert.equal(hint.hidden, true);
  assert.equal(context.localStorage.getItem('kaleidoscope-framing-hint'), null);
  element('canvas-mode-toggle').click();
  assert.equal(hint.hidden, false);
  assert.equal(context.localStorage.getItem('kaleidoscope-framing-hint'), 'seen');
});

test('three-finger canvas adjustment respects limits, linking and one-step history', () => {
  const { app, element } = createApp();
  app.currentView = 'editor';
  app.collage = {
    mode: 'collage', images: [], settings: { borderWidth: 10, imageGap: 20, linkSpacing: false },
    getCollageData() { return { mode: this.mode, settings: { ...this.settings }, images: [] }; },
    updateSettings(key, value) {
      this.settings[key] = value;
      if (this.settings.linkSpacing) this.settings[key === 'borderWidth' ? 'imageGap' : 'borderWidth'] = value;
      app.recordHistoryChange();
    },
    hideFloatingMenu() {}, render() {},
  };
  app.syncSpacingControls = app.syncSettingsControls = app.syncColorScopeControls = () => {};
  app.updateHistoryButtons = app.queueRecovery = app.showToast = () => {};
  app.historyBaseline = app.getHistorySnapshot();
  assert.equal(app.beginCanvasAdjustment(), true);
  app.updateCanvasAdjustment(-40);
  app.updateCanvasAdjustment(-80);
  assert.equal(app.collage.settings.borderWidth, 30);
  assert.equal(app.collage.settings.imageGap, 40);
  assert.equal(element('canvas-adjustment-feedback').hidden, false);
  app.finishCanvasAdjustment(true);
  assert.equal(app.historyUndo.length, 1);
  assert.equal(element('canvas-adjustment-feedback').hidden, true);

  app.collage.settings.linkSpacing = true;
  assert.equal(app.beginCanvasAdjustment(), true);
  app.updateCanvasAdjustment(-400);
  assert.equal(app.collage.settings.borderWidth, 100);
  assert.equal(app.collage.settings.imageGap, 100);
  app.updateCanvasAdjustment(400);
  assert.equal(app.collage.settings.borderWidth, 0);
  assert.equal(app.collage.settings.imageGap, 0);
  app.finishCanvasAdjustment(false);
  assert.equal(app.collage.settings.borderWidth, 30);
  assert.equal(app.collage.settings.imageGap, 40);
  assert.equal(app.historyUndo.length, 1);
  app.transform = { active: true, direct: false };
  assert.equal(app.beginCanvasAdjustment(), false);
});

test('three-finger Kaleidoscope adjustment changes segments within their limits', () => {
  const { app } = createApp();
  app.currentView = 'editor';
  app.collage = {
    mode: 'kaleidoscope', images: [{}], settings: { borderWidth: 0, imageGap: 0 },
    kaleidoscope: { segments: 8 },
    getCollageData() { return { mode: this.mode, settings: { ...this.settings }, images: [], kaleidoscope: { ...this.kaleidoscope } }; },
    hideFloatingMenu() {},
  };
  app.patternControls = { finish() {}, edit(value) { Object.assign(app.collage.kaleidoscope, value); } };
  let sourceCommitted;
  app.transform = { active: true, direct: true, finishDirect(commit) { sourceCommitted = commit; this.active = false; } };
  app.updateHistoryButtons = app.queueRecovery = app.showToast = () => {};
  app.historyBaseline = app.getHistorySnapshot();
  assert.equal(app.beginCanvasAdjustment(), true);
  assert.equal(sourceCommitted, false);
  app.updateCanvasAdjustment(-2400);
  assert.equal(app.collage.kaleidoscope.segments, 32);
  app.updateCanvasAdjustment(2400);
  assert.equal(app.collage.kaleidoscope.segments, 2);
  app.finishCanvasAdjustment(true);
  assert.equal(app.historyUndo.length, 1);
});

test('immersive mode remains usable when fullscreen is denied', async () => {
  const { app, element, document } = createApp();
  const notices = [];
  app.currentView = 'editor';
  app.collage = { viewport: { setImmersive() {} }, hideFloatingMenu() {} };
  app.commitActiveEdit = () => true;
  app.closeMenu = app.closeSidePanes = () => {};
  app.showToast = text => notices.push(text);
  document.documentElement = { requestFullscreen: () => Promise.reject(new Error('denied')) };
  element('immersive-toggle').click();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(app.immersive, true);
  assert.ok(notices.some(text => text.includes('fullscreen is unavailable')));
  element('immersive-toggle').click();
  assert.equal(app.immersive, false);
});

test('a late fullscreen grant is undone after immersive mode was closed', async () => {
  const { app, element, document } = createApp();
  app.currentView = 'editor';
  app.collage = { viewport: { setImmersive() {} }, hideFloatingMenu() {} };
  app.commitActiveEdit = () => true;
  app.closeMenu = app.closeSidePanes = app.showToast = () => {};
  let grant;
  document.documentElement = { requestFullscreen: () => new Promise(resolve => { grant = resolve; }) };
  let exits = 0;
  document.exitFullscreen = () => {
    exits++;
    document.fullscreenElement = null;
    return Promise.resolve();
  };
  element('immersive-toggle').click();
  element('immersive-toggle').click();
  document.fullscreenElement = document.documentElement;
  grant();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(app.immersive, false);
  assert.equal(exits, 1);
});

test('G toggles the grid without intercepting typing or modified shortcuts', () => {
  const { app, element } = createApp();
  app.currentView = 'editor';
  app.collage = {
    settings: {},
    render() {},
  };
  const key = (options = {}) => {
    const event = { key: 'g', target: { tagName: 'CANVAS' }, preventDefault() { this.prevented = true; }, ...options };
    app.handleKeyboardShortcuts(event);
    return event;
  };
  assert.equal(key().prevented, true);
  assert.equal(app.collage.showGrid, true);
  assert.equal(app.collage.settings.showGrid, undefined);
  assert.equal(element('show-grid').checked, true);
  key({ target: { tagName: 'INPUT' } });
  key({ ctrlKey: true });
  key({ shiftKey: true });
  assert.equal(app.collage.showGrid, true);
  key();
  assert.equal(app.collage.showGrid, false);
  assert.equal(element('show-grid').checked, false);
});

test('the home logo uses confirmation, restores focus on cancel and preserves edits on navigation', () => {
  const { app, element, document } = createApp();
  let committed = 0;
  app.currentView = 'editor';
  app.collage = {
    images: [{}], canvasElement: element('canvas'), hideFloatingMenu() {},
    setCanvasSize(settings) {
      this.settings = { ...settings, borderColor: '#ffffff', imageGap: 15, cornerRadius: 0 };
      this.canvasElement.width = this.canvasElement.height = 2000;
    },
    clearImages() { this.images = []; },
    setLayout(layout) { this.layout = layout; },
    getCollageData() { return { images: this.images, settings: this.settings, layout: this.layout }; },
  };
  app.transform = { finish(commit) { if (commit) committed++; } };
  app.resize = { finish() {} };
  const event = { preventDefault() { this.prevented = true; } };
  element('home-logo').focus();
  element('home-logo').listeners.click(event);
  assert.equal(event.prevented, true);
  assert.equal(element('home-confirm-modal').getAttribute('aria-hidden'), 'false');
  element('home-cancel').click();
  assert.equal(app.currentView, 'editor');
  assert.equal(document.activeElement, element('home-logo'));
  app.handleMenuAction('home');
  assert.equal(app.homeConfirmationOpen, true);
  element('home-confirm').click();
  assert.equal(app.currentView, 'landing');
  assert.equal(committed, 1);
  assert.equal(app.collage.images.length, 0);
});

test('landing mode cards update selection, import guidance and picker policy without extra copy', () => {
  const { app, element, context, document } = createApp();
  const controls = { app };
  const chooseMode = vm.runInContext('KaleidoscopeControls.prototype.chooseMode', context);
  for (const mode of ['kaleidoscope', 'collage']) {
    chooseMode.call(controls, mode);
    const kaleidoscope = mode === 'kaleidoscope';
    assert.equal(app.creationMode, mode);
    assert.equal(element('landing-layouts').hidden, kaleidoscope);
    for (const button of document.querySelectorAll('[data-creation-mode]')) {
      assert.equal(button.getAttribute('aria-pressed'), String(button.dataset.creationMode === mode));
    }
    assert.equal(element('landing-title').innerHTML, kaleidoscope
      ? 'A dozen perspectives.<br><span>..in one picture.</span>'
      : 'A thousand words.<br><span>..in one picture.</span>');
    assert.equal(element('.drop-copy p').textContent, kaleidoscope
      ? 'One image or one .kollageen file.' : 'Up to 20 images or one .kollageen file.');
    app.openFiles();
    assert.equal(element('open-file-input').multiple, !kaleidoscope);
  }
});

test('dismissing Adjust retains live color and transform edits', () => {
  const { app, element } = createApp();
  const image = { brightness: 0, contrast: 0, saturation: 0, opacity: 100, zoom: 100, rotation: 0, panX: 0, panY: 0, flip: { x: 1, y: 1 } };
  app.collage = {
    images: [image], selectImage() {}, hideFloatingMenu() {}, render() {},
    getCollageData() { return { images: this.images }; },
  };
  app.transform = { finish() {}, syncControls() {} };
  for (const property of ['brightness', 'contrast', 'saturation', 'opacity']) element(`adj-${property}`).nextElementSibling = {};
  app.showAdjustmentPanel(0);
  image.brightness = 42;
  image.flip = { x: -1, y: 1 };
  app.hideAdjustmentPanel(false);
  assert.equal(image.brightness, 42);
  assert.equal(image.flip.x, -1);
  assert.equal(element('adjustment-panel').getAttribute('aria-hidden'), 'true');
  app.showAdjustmentPanel(0);
  image.brightness = 24;
  app.hideAdjustmentPanel();
  assert.equal(image.brightness, 24);
});

test('dismissing Canvas retains valid live settings and layout', () => {
  const { app, element } = createApp();
  const originalLayout = { id: 'mesh' };
  element('settings-dropdown').setAttribute('aria-hidden', 'true');
  app.collage = {
    settings: { borderWidth: 15 }, layout: originalLayout,
    getCollageData() { return { settings: this.settings, layout: this.layout, images: [] }; },
    canvasElement: element('canvas'), hideFloatingMenu() {}, render() {},
    setCanvasSize(settings) { this.settings = { ...settings }; this.layout = { id: 'changed' }; },
  };
  app.syncSettingsControls = () => {};
  app.toggleSettings();
  app.collage.settings.borderWidth = 40;
  app.collage.layout = { id: 'another' };
  app.closeAllMenus({ focusCanvas: false });
  assert.equal(app.collage.settings.borderWidth, 40);
  assert.equal(app.collage.layout.id, 'another');
  assert.equal(element('settings-dropdown').getAttribute('aria-hidden'), 'true');
});

test('Enter commits edit modes but does not intercept focused buttons or invalid resize', () => {
  const { app, document, element } = createApp();
  const enter = document.listeners.keydown.filter(listener => listener.options === true).at(-1).callback;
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
  const clickAway = document.listeners.click.find(listener => !listener.options).callback;
  clickAway({ target: { closest: () => true } });
  assert.equal(app.collage.selectedImageIndex, 0);
  clickAway({ target: { closest: () => false } });
  assert.equal(app.collage.selectedImageIndex, null);
});

test('clicking or tapping outside Layout closes it without changing the arrangement', () => {
  const { app, document, element } = createApp();
  app.currentView = 'editor';
  const layout = { id: 'mesh', faces: [] };
  app.collage = {
    layout, selectedImageIndex: null, canvasElement: element('canvas'), hideFloatingMenu() {},
  };
  const clickAway = document.listeners.click.find(listener => !listener.options).callback;
  for (const pointerType of ['mouse', 'touch']) {
    element('arrangement-panel').setAttribute('aria-hidden', 'false');
    clickAway({ pointerType, target: { closest: () => true } });
    assert.equal(element('arrangement-panel').getAttribute('aria-hidden'), 'false');
    clickAway({ pointerType, target: { closest: () => false } });
    assert.equal(element('arrangement-panel').getAttribute('aria-hidden'), 'true');
    assert.equal(app.collage.layout, layout);
  }
});

test('storage restrictions do not prevent editor initialization or theme changes', () => {
  const { app, element } = createApp({ blockStorage: true });
  assert.equal(app.currentTheme, 'light');
  assert.match(element('toast-container').lastChild.innerHTML, /Local storage is unavailable/);
  element('view-appearance').listeners.change({ target: { checked: true } });
  assert.equal(app.currentTheme, 'dark');
  app.goToEditor('start-fresh');
  assert.equal(app.currentView, 'editor');
  assert.equal(element('editor').getAttribute('aria-hidden'), 'false');
});

test('opening Adjust synchronizes the selected image transform', () => {
  const { app, element, document } = createApp();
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
  assert.equal(element('adjustment-panel').getAttribute('aria-hidden'), 'false');
  assert.equal(element('image-transform-controls').hidden, false);
  assert.equal(element('crop-reset').hidden, false);
  assert.equal(element('reset-adjustments').hidden, true);
  assert.equal(document.activeElement, element('crop-zoom'));
  assert.equal(images[1].zoom, 90);
  assert.equal(images[1].brightness, -15);
  app.hideAdjustmentPanel();
  assert.equal(element('adjustment-panel').getAttribute('aria-hidden'), 'true');
  app.showAdjustmentPanel(0);
  assert.equal(element('image-transform-controls').hidden, false);
  assert.equal(document.activeElement, element('crop-zoom'));
});

test('dock tools switch in place, close when repeated, and give way to Save', () => {
  const { app, element } = createApp();
  for (const id of ['settings-dropdown', 'adjustment-panel', 'arrangement-panel', 'export-modal']) {
    element(id).setAttribute('aria-hidden', 'true');
  }
  app.collage = { canvasElement: element('collage-canvas'), hideFloatingMenu() {} };
  app.transform = { finish() {} };
  app.resize = { start() {}, finish() {} };
  app.syncSettingsControls = () => {};
  app.updateColorSwatches = () => {};
  app.toggleSettings('spacing');
  assert.equal(element('settings-dropdown').getAttribute('aria-hidden'), 'false');
  app.toggleSettings('shape');
  assert.equal(element('settings-dropdown').getAttribute('aria-hidden'), 'false');
  app.toggleSettings('shape');
  assert.equal(element('settings-dropdown').getAttribute('aria-hidden'), 'true');
  app.toggleSettings('size');
  assert.equal(element('editor').classList.contains('editor-pane-active'), true);

  app.handleMenuAction('save');
  assert.equal(element('settings-dropdown').getAttribute('aria-hidden'), 'true');
  assert.equal(element('export-modal').getAttribute('aria-hidden'), 'false');
  assert.equal(element('editor').classList.contains('editor-pane-active'), false);

  app.closeSavePane();
  assert.equal(element('export-modal').getAttribute('aria-hidden'), 'true');
  assert.equal(element('editor').classList.contains('editor-pane-active'), false);
});

test('opening Spacing refreshes the border and gap color suggestions', () => {
  const { app, context, element } = createApp();
  app.collage = { images: [{ color: '#123456' }] };
  context.collagePalette = images => images.map(image => image.color);
  app.syncCanvasColor = () => {};
  app.syncCanvasPresentation = () => {};
  app.syncSidePaneLayout = () => {};

  app.selectCanvasTab('spacing');
  assert.match(element('color-swatches').innerHTML, /data-swatch="#123456"/);
  app.collage.images = [{ color: '#abcdef' }];
  app.selectCanvasTab('shape');
  assert.doesNotMatch(element('color-swatches').innerHTML, /#abcdef/);
  app.selectCanvasTab('spacing');
  assert.match(element('color-swatches').innerHTML, /data-swatch="#abcdef"/);
  assert.doesNotMatch(element('color-swatches').innerHTML, /#123456/);
});

test('the main page shares View controls and restores focus to its own button', () => {
  const { app, element, document } = createApp();
  element('landing-view-btn').click();
  assert.equal(element('view-panel').hidden, false);
  assert.equal(element('landing-view-btn').getAttribute('aria-expanded'), 'true');
  element('view-appearance').listeners.change({ target: { checked: true } });
  assert.equal(app.currentTheme, 'dark');
  app.showShortcutsModal();
  assert.equal(element('view-panel').hidden, true);
  app.closeShortcutsModal();
  assert.equal(document.activeElement, element('landing-view-btn'));
  element('landing-view-btn').click();
  element('view-close').click();
  assert.equal(element('landing-view-btn').getAttribute('aria-expanded'), 'false');
  assert.equal(document.activeElement, element('landing-view-btn'));
  element('view-appearance').listeners.change({ target: { checked: false } });
  assert.equal(app.currentTheme, 'light');
  assert.equal(element('view-appearance').checked, false);
});

test('grid preference persists outside document history and survives unavailable storage', () => {
  const { app, element, context } = createApp({ savedPreferences: { 'show-grid': 'true' } });
  let renders = 0;
  app.collage = { settings: { borderWidth: 15 }, render() { renders++; } };
  app.recordHistoryChange = () => assert.fail('Guide preferences must not create history');
  assert.equal(app.showGrid, true);
  assert.equal(element('show-grid').checked, true);
  element('show-grid').listeners.change({ target: { checked: false } });
  assert.equal(context.localStorage.getItem('show-grid'), 'false');
  assert.equal(app.collage.showGrid, false);
  assert.deepEqual(app.collage.settings, { borderWidth: 15 });
  assert.equal(renders, 1);
  const denied = createApp({ blockStorage: true });
  denied.app.setShowGrid(true);
  assert.equal(denied.app.showGrid, true);
  assert.equal(denied.element('show-grid').checked, true);
});

test('snapping defaults on and persists independently of grid visibility and document edits', () => {
  const fresh = createApp();
  assert.equal(fresh.app.snapToGrid, true);
  assert.equal(fresh.element('snap-to-grid').checked, true);
  const { app, element, context } = createApp({ savedPreferences: { 'snap-to-grid': 'false', 'show-grid': 'true' } });
  app.collage = { settings: { borderWidth: 15 }, render() { assert.fail('Snapping is not a document edit'); } };
  app.recordHistoryChange = () => assert.fail('Snapping must not create history');
  assert.equal(app.snapToGrid, false);
  assert.equal(element('snap-to-grid').checked, false);
  element('snap-to-grid').listeners.change({ target: { checked: true } });
  assert.equal(app.collage.snapToGrid, true);
  assert.equal(context.localStorage.getItem('snap-to-grid'), 'true');
  assert.equal(app.showGrid, true);
  assert.deepEqual(app.collage.settings, { borderWidth: 15 });
  app.setSnapToGrid(false);
  assert.equal(app.collage.snapToGrid, false);
  assert.equal(context.localStorage.getItem('snap-to-grid'), 'false');
  const denied = createApp({ blockStorage: true });
  denied.app.setSnapToGrid(false);
  assert.equal(denied.app.snapToGrid, false);
  assert.equal(denied.element('snap-to-grid').checked, false);
});

test('View controls and Escape leave active Crop or Resize untouched', () => {
  const { app, element, document } = createApp();
  for (const tool of ['transform', 'resize']) {
    app[tool] = { active: true, finish() { assert.fail(`View finished ${tool}`); } };
  }
  element('view-btn').click();
  assert.equal(element('view-panel').hidden, false);
  assert.equal(element('view-btn').getAttribute('aria-expanded'), 'true');
  assert.equal(document.activeElement, element('view-close'));
  const escape = document.listeners.keydown.find(listener => !listener.options).callback;
  escape({ key: 'Escape', preventDefault() {} });
  assert.equal(element('view-panel').hidden, true);
  assert.equal(document.activeElement, element('view-btn'));
  app.handleMenuAction('view');
  element('view-close').click();
  assert.equal(app.transform.active, true);
  assert.equal(app.resize.active, true);
});

test('View light-dismiss consumes pointer and assistive clicks instead of acting on the canvas', async () => {
  const { app, element, document } = createApp();
  await app.recoveryReady;
  const pointer = document.listeners.pointerdown[1].callback;
  const click = document.listeners.click.filter(listener => listener.options === true).at(-1).callback;
  const outside = () => ({
    target: element('collage-canvas'),
    preventDefault() { this.prevented = true; },
    stopImmediatePropagation() { this.stopped = true; },
  });
  app.toggleView();
  const down = outside();
  pointer(down);
  assert.equal(down.prevented && down.stopped, true);
  const followingClick = outside();
  click(followingClick);
  assert.equal(followingClick.prevented && followingClick.stopped, true);
  assert.equal(element('view-panel').hidden, true);
  app.toggleView();
  const assistiveClick = outside();
  click(assistiveClick);
  assert.equal(assistiveClick.prevented && assistiveClick.stopped, true);
  assert.equal(document.activeElement, element('view-btn'));
  app.toggleView();
  app.showShortcutsModal();
  assert.equal(element('view-panel').hidden, true);
  app.closeShortcutsModal();
  assert.equal(document.activeElement, element('view-btn'));
});

test('Help opens the mode-aware guide without finishing edits and supports keyboard tabs', () => {
  const { app, element, document } = createApp();
  app.collage = { mode: 'collage', images: [{}], selectedImageIndex: null };
  app.transform = { active: true, finish() { assert.fail('Opening Help must not finish Crop'); } };
  app.toggleView();
  element('view-shortcuts').click();
  assert.equal(element('view-panel').hidden, true);
  assert.equal(element('shortcuts-modal').getAttribute('aria-hidden'), 'false');
  assert.equal(element('help-guide').hidden, false);
  assert.equal(element('help-reference').hidden, true);
  assert.equal(element('help-crop').disabled, true);
  assert.equal(document.activeElement, element('shortcuts-close'));
  const tab = element('help-tab-guide');
  tab.dataset.helpTab = 'guide';
  const key = { key: 'ArrowRight', target: { closest: () => tab }, preventDefault() { this.prevented = true; } };
  element('shortcuts-modal').listeners.keydown(key);
  assert.equal(key.prevented, true);
  assert.equal(element('help-reference').hidden, false);
  assert.equal(element('help-tab-reference').getAttribute('aria-selected'), 'true');
  assert.equal(document.activeElement, element('help-tab-reference'));
  app.closeShortcutsModal();
  assert.equal(document.activeElement, element('view-btn'));
  app.collage.mode = 'kaleidoscope';
  app.collage.selectedImageIndex = 0;
  app.showShortcutsModal();
  assert.equal(element('help-mode').textContent, 'Kaleidoscope');
  assert.equal(element('help-collage-guide').hidden, true);
  assert.equal(element('help-pattern-guide').hidden, false);
  assert.equal(element('help-guide').hidden, false);
  assert.equal(element('help-reference').hidden, true);
  assert.equal(element('help-source').disabled, false);
});

test('Help links open the intended tools and highlight destinations without changing the document', () => {
  const { app, element } = createApp();
  app.currentView = 'editor';
  app.collage = { mode: 'collage', images: [{ src: 'original' }], selectedImageIndex: 0, settings: { borderWidth: 15 } };
  const before = JSON.stringify(app.collage);
  const visits = [];
  app.commitActiveEdit = () => true;
  app.toggleSettings = name => visits.push(name);
  app.showArrangementPane = () => visits.push('layout');
  app.showSavePane = format => visits.push(format);
  app.startCrop = index => visits.push(`crop-${index}`);
  app.showAdjustmentPanel = index => visits.push(`adjust-${index}`);
  app.showComposePane = name => visits.push(`compose-${name}`);
  app.openFiles = () => visits.push('add');
  for (const [action, target] of [
    ['size', 'canvas-preset'], ['spacing', 'border-width'], ['shape', 'outer-roundness'],
    ['layout', 'arrangement-panel'], ['crop', 'crop-panel'], ['adjust', 'adjustment-panel'],
    ['save-image', 'export-modal'], ['save-project', 'export-modal'],
  ]) {
    app.showShortcutsModal();
    app.navigateHelp(action);
    assert.equal(element('shortcuts-modal').getAttribute('aria-hidden'), 'true');
    assert.equal(element(target).classList.contains('help-target'), true);
    assert.equal(JSON.stringify(app.collage), before);
  }
  app.showShortcutsModal();
  app.navigateHelp('add');
  assert.deepEqual(visits, ['size', 'spacing', 'shape', 'layout', 'crop-0', 'adjust-0', 'jpeg', 'project', 'add']);
  app.collage.mode = 'kaleidoscope';
  app.patternControls = { selectTab(name, focus) { visits.push(`${name}-${focus}`); } };
  app.showShortcutsModal();
  app.navigateHelp('source');
  assert.equal(visits.at(-1), 'source-true');
  app.showShortcutsModal();
  app.navigateHelp('color');
  assert.equal(visits.at(-1), 'compose-color');
  app.showShortcutsModal();
  app.navigateHelp('view');
  assert.equal(element('view-panel').hidden, false);
});

test('Help keeps its dialog open when a tool is unavailable or active edits cannot be committed', () => {
  const { app, element } = createApp();
  app.collage = { mode: 'collage', images: [], selectedImageIndex: null };
  const notices = [];
  app.showToast = message => notices.push(message);
  app.commitActiveEdit = () => false;
  app.toggleSettings = () => assert.fail('Invalid active edit must block navigation');
  app.showShortcutsModal();
  app.navigateHelp('size');
  assert.equal(element('shortcuts-modal').getAttribute('aria-hidden'), 'false');
  app.navigateHelp('crop');
  assert.match(notices.at(-1), /Select a photo/);
  app.navigateHelp('source');
  assert.match(notices.at(-1), /source photo/);
  app.navigateHelp('unknown');
  assert.match(notices.at(-1), /unavailable/);
  assert.equal(element('shortcuts-modal').getAttribute('aria-hidden'), 'false');
});

test('Help focus trapping includes explanation disclosures', () => {
  const { app, element, document } = createApp();
  const close = element('shortcuts-close');
  const explain = element('help-explain-summary');
  close.tagName = 'BUTTON';
  explain.tagName = 'SUMMARY';
  const controls = [close, explain];
  for (const control of controls) control.getClientRects = () => [{}];
  element('#shortcuts-modal .modal-content').querySelectorAll = selector =>
    controls.filter(control => selector.split(',').some(part =>
      part.trim().split(':')[0] === control.tagName.toLowerCase()));
  close.focus();
  const backwards = { shiftKey: true, preventDefault() { this.prevented = true; } };
  app.trapDialogFocus(backwards, '#shortcuts-modal .modal-content');
  assert.equal(backwards.prevented, true);
  assert.equal(document.activeElement, explain);
  const forwards = { shiftKey: false, preventDefault() { this.prevented = true; } };
  app.trapDialogFocus(forwards, '#shortcuts-modal .modal-content');
  assert.equal(forwards.prevented, true);
  assert.equal(document.activeElement, close);
});

test('a slider release outside does not dismiss panes or activate underlying controls', async () => {
  const { app, element, document } = createApp();
  await app.recoveryReady;
  const pointer = document.listeners.pointerdown[1].callback;
  const click = document.listeners.click.filter(listener => listener.options === true).at(-1).callback;
  const slider = element('border-width');
  slider.matches = selector => selector === 'input[type="range"]';
  const event = (target, detail = 1) => ({
    target, detail, pointerId: 1,
    preventDefault() { this.prevented = true; },
    stopImmediatePropagation() { this.stopped = true; },
  });
  pointer(event(slider));
  const releaseClick = event(element('collage-canvas'));
  click(releaseClick);
  assert.equal(releaseClick.prevented && releaseClick.stopped, true);

  const ordinaryClick = event(element('collage-canvas'));
  pointer(ordinaryClick);
  click(ordinaryClick);
  assert.equal(ordinaryClick.prevented, undefined);

  app.toggleView();
  element('view-panel').contains = target => target === element('view-panel') || target === slider;
  pointer(event(slider));
  const accessibleClick = event(element('collage-canvas'), 0);
  click(accessibleClick);
  assert.equal(accessibleClick.prevented && accessibleClick.stopped, true);
  assert.equal(element('view-panel').hidden, true);
});

test('unreadable local recovery is explicit and dismissible without falling back to legacy data', async () => {
  const { app, element, context } = createApp({
    savedPreferences: { 'kollageen-project': '{"images":[]}' },
    recoveryStore: { async read() { throw new Error('Unsupported recovery version'); } },
  });
  await app.recoveryReady;
  assert.equal(app.currentView, 'landing');
  assert.equal(app.recoveryBlocked, true);
  assert.equal(element('recovery-notice').hidden, false);
  assert.equal(element('import-progress').hidden, true);
  assert.match(context.localStorage.getItem('kollageen-project'), /images/);
  element('recovery-dismiss').click();
  assert.equal(element('recovery-notice').hidden, true);
});

test('header and dock buttons dispatch collage actions', () => {
  const { app, element } = createApp({ actionButtons: ['header-open', 'header-view'] });
  element('header-open').dataset = { action: 'open' };
  element('header-view').dataset = { action: 'view' };
  app.setupEditorListeners();
  app.currentView = 'editor';
  element('header-open').click();
  assert.equal(element('open-file-input').clicks, 1);
  assert.equal(element('open-file-input').multiple, true);
  element('header-view').click();
  assert.equal(element('view-panel').hidden, false);
});

test('top bar places the accessible Add icon between Shuffle and Save', () => {
  const html = fs.readFileSync(path.join(__dirname, '../src/index.html'), 'utf8');
  const actions = html.match(/<nav class="studio-actions"[\s\S]*?<\/nav>/)[0];
  assert.match(actions, /data-action="shuffle"[\s\S]*?<button class="header-action icon-button header-add"[^>]*data-action="add-menu"[^>]*aria-label="[^"]+"[^>]*><svg[\s\S]*?<\/button>[\s\S]*?<\/div>\s*<\/div>\s*<button[^>]*data-action="save"/);
});

test('dock presents Compose separately before the ordered editing tools', () => {
  const html = fs.readFileSync(path.join(__dirname, '../src/index.html'), 'utf8');
  const dock = html.match(/<nav class="dock"[\s\S]*?<\/nav>/)[0];
  const buttons = [...dock.matchAll(/<button\b[^>]*>/g)].map(match => match[0]);
  assert.deepEqual(buttons.slice(0, 5).map(button => button.match(/aria-label="([^"]+)"/)[1]),
    ['Compose', 'Size', 'Shape', 'Layout', 'Spacing']);
  assert.match(buttons[0], /data-action="compose"/);
  assert.match(dock, /<\/button>\s*<span class="dock-divider" aria-hidden="true"><\/span>/);
});

test('history controls remain disabled during an asynchronous restore', async () => {
  const { app, element } = createApp();
  let state = { value: 2, images: [] };
  let finishRestore;
  app.collage = { images: [], getCollageData: () => state };
  app.historyUndo = [{ value: 1, images: [] }];
  app.prepareProject = snapshot => new Promise(resolve => { finishRestore = () => resolve(snapshot); });
  app.applyPreparedProject = snapshot => { state = snapshot; };
  app.updateCollageStatus = () => {};
  app.syncSettingsControls = () => {};
  const restoration = app.undo();
  assert.equal(element('[data-action="undo"]').disabled, true);
  assert.equal(element('[data-action="redo"]').disabled, true);
  app.redo();
  assert.equal(app.historyRedo.length, 1);
  finishRestore();
  await restoration;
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

  app.collage.viewport = { panMode: true };
  fire('touchstart', [a, b], [a, b], 1400);
  assert.equal(fire('touchend', [], [a, b], 1450).prevented, undefined);
  assert.equal(undos, 2);
  app.collage.viewport.panMode = false;
  fire('touchstart', [a, b], [a, b], 1500);
  fire('touchend', [], [a, b], 1550);
  assert.equal(undos, 3);
});

test('reset to grid asks for confirmation and supports cancel', () => {
  const { app, element } = createApp();
  let resets = 0;
  app.collage = {
    images: [{}],
    canvasElement: element('canvas'),
    hideFloatingMenu() {},
    resetArrangement() { resets++; },
  };
  app.closeSidePanes = () => {};
  element('arrangement-reset').click();
  assert.equal(element('reset-grid-modal').getAttribute('aria-hidden'), 'false');
  element('reset-grid-cancel').click();
  assert.equal(resets, 0);
  assert.equal(element('reset-grid-modal').getAttribute('aria-hidden'), 'true');
  element('arrangement-reset').click();
  element('reset-grid-confirm').click();
  assert.equal(resets, 1);
  assert.equal(element('reset-grid-modal').getAttribute('aria-hidden'), 'true');
});

test('reset to grid reports when there are no images', () => {
  const { app, element } = createApp();
  app.collage = { images: [] };
  element('arrangement-reset').click();
  assert.match(element('toast-container').lastChild.innerHTML, /Add images before resetting/);
  assert.equal(app.resetGridOpen, undefined);
});

test('open collage on the landing page opens the local project picker', () => {
  const { app, element } = createApp();
  element('landing-open').click();
  assert.equal(element('open-file-input').clicks, 1);
  assert.equal(app.currentView, 'landing');
});

test('Open commits active edits and closes panes with one layout refresh before requesting files', () => {
  const { app, element } = createApp();
  const panes = ['settings-dropdown', 'export-modal', 'adjustment-panel', 'arrangement-panel'];
  panes.forEach(id => element(id).setAttribute('aria-hidden', 'false'));
  let transformCommitted = false;
  let resizeCommitted = false;
  let slidersCommitted = false;
  let patternCommitted = false;
  app.transform = { finish(commit) { transformCommitted = commit; } };
  app.resize = { finish(commit) { resizeCommitted = commit; } };
  app.sliders = { finish() { slidersCommitted = true; } };
  app.patternControls.finish = () => { patternCommitted = true; };
  let refreshes = 0;
  app.syncSidePaneLayout = () => {
    refreshes++;
    panes.forEach(id => assert.equal(element(id).getAttribute('aria-hidden'), 'true'));
  };
  app.openFiles();
  assert.equal(refreshes, 1);
  assert.equal(transformCommitted && resizeCommitted && slidersCommitted && patternCommitted, true);
  assert.equal(element('open-file-input').clicks, 1);
});

test('Drop and Open selection display image confirmation synchronously before reading any files', () => {
  const { app, context, element } = createApp();
  app.currentView = 'editor';
  app.collage = { images: [{}], mode: 'collage', layout: { id: 'grid_2x2' } };
  app.readFileAsDataUrl = () => { throw new Error('Files were read before confirmation'); };
  context.CollageCanvas.createImageData = () => { throw new Error('Images were decoded before confirmation'); };
  const files = [{ name: 'large.jpg', type: 'image/jpeg', size: 100000000 }];
  app.handleEditorDrop({
    preventDefault() {},
    dataTransfer: { types: ['Files'], files },
  });
  assert.equal(element('drop-confirm-modal').getAttribute('aria-hidden'), 'false');
  assert.equal(app.pendingDroppedFiles[0], files[0]);
  app.closeDropConfirmation();
  element('open-file-input').listeners.change({ target: { files, value: 'selected' } });
  assert.equal(element('drop-confirm-modal').getAttribute('aria-hidden'), 'false');
  assert.equal(app.pendingDroppedFiles[0], files[0]);
  assert.equal(app.isProcessingImages, undefined);
});

test('a single dropped project is opened instead of imported as images', () => {
  const { app, element } = createApp();
  const project = { name: 'Memories.KOLLAGEEN', type: '' };
  let opened;
  app.openProjectFile = file => { opened = file; };
  app.importImages = () => { throw new Error('Project was treated as images'); };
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
  app.importImages = () => { throw new Error('Unexpected image import'); };
  for (const files of [
    [{ name: 'one.kollageen' }, { name: 'photo.png', type: 'image/png' }],
    [{ name: 'one.kollageen' }, { name: 'two.kollageen' }],
  ]) {
    app.importFiles(files);
    assert.match(element('toast-container').lastChild.innerHTML, /one collage file by itself/);
    assert.equal(app.currentView, 'landing');
    assert.equal(app.collage, null);
  }
});

test('file drops are blocked while a project dialog is open', () => {
  const { app, element } = createApp();
  app.projectDialogOpen = true;
  app.importFiles = () => { throw new Error('Unexpected file import'); };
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

test('landing page accepts only complete supported image batches', () => {
  const { app, element } = createApp();
  let entry;
  app.importImages = files => { entry = files; };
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
  assert.equal(entry, undefined);
  assert.match(element('toast-container').lastChild.innerHTML, /Unsupported files/);
  app.importFiles(files.slice(0, 2));
  assert.equal(entry.length, 2);
});

test('landing page rejects more than 20 images', () => {
  const { app, element } = createApp();
  app.importFiles(Array(21).fill({ type: 'image/png' }));
  assert.equal(app.currentView, 'landing');
  assert.match(element('toast-container').lastChild.innerHTML, /up to 20 images/);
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

test('legacy System appearance resolves once and persists an explicit choice', () => {
  const { app, element, systemTheme, context } = createApp({ systemDark: true, savedPreferences: { theme: 'system' } });
  assert.equal(app.currentTheme, 'dark');
  assert.equal(element('view-appearance').checked, true);
  assert.equal(context.localStorage.getItem('theme'), 'dark');

  app.setTheme('light');
  assert.equal(element('view-appearance').checked, false);
  systemTheme.matches = false;
  systemTheme.listeners.change?.();
  systemTheme.matches = true;
  systemTheme.listeners.change?.();
  assert.equal(app.currentTheme, 'light');

  element('view-appearance').listeners.change({ target: { checked: true } });
  assert.equal(app.currentTheme, 'dark');
});

test('every button provides a hover description', () => {
  const html = fs.readFileSync(path.join(__dirname, '../src/index.html'), 'utf8');
  for (const tag of html.match(/<button\b[^>]*>/g)) {
    assert.match(tag, /\b(?:title|data-tooltip)="[^"]+"/, `Missing hover description: ${tag}`);
  }
});

test('live Canvas settings enter history while the unified pane remains open', () => {
  const { app } = createHistoryApp();
  app.resize = { active: true, drag: null };
  app.collage.settings.borderWidth = 40;
  app.recordHistoryChange();
  assert.equal(app.historyUndo.length, 1);
  assert.equal(app.getCommittedDocumentSnapshot().settings.borderWidth, 40);
  assert.equal(app.resize.active, true);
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
  const { app, element, document } = createApp();
  const original = { src: 'original' };
  app.currentView = 'editor';
  app.collage = {
    images: [original, { src: 'second' }],
    layout: { cells: [{}, {}] },
    hideFloatingMenu() {},
    addPreparedImages(images) {
      this.images.push(...images);
      this.layout = { id: 'asymmetric_1', cells: [{}, {}, {}] };
    },
  };
  app.readFileAsDataUrl = async file => file.name;
  const image = { name: 'added.png', type: 'image/png' };
  const drop = () => app.handleEditorDrop({
    preventDefault() {},
    dataTransfer: { types: ['Files'], files: [image] },
  });

  drop();
  assert.equal(app.collage.images.length, 2);
  assert.match(element('drop-add-detail').textContent, /without empty slots/i);
  assert.equal(element('drop-confirm-title').textContent, 'Open 1 image');
  assert.equal(document.activeElement, element('drop-confirm-title'));
  assert.equal(element('drop-confirm').disabled, false);
  assert.equal(element('drop-new').querySelector('small').textContent,
    'Start fresh with 1 selected image and default canvas settings.');
  assert.equal(element('drop-kaleidoscope-impact').textContent, 'Replaces current');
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

test('dialog focus trapping enters the choices from the import heading in either direction', () => {
  const { app, element, document } = createApp();
  const panel = element('#drop-confirm-modal .modal-content');
  const first = element('drop-confirm');
  const last = element('drop-cancel');
  first.getClientRects = last.getClientRects = () => [{}];
  panel.querySelectorAll = () => [first, last];
  const event = { shiftKey: false, preventDefault() { this.prevented = true; } };
  element('drop-confirm-title').focus();
  app.trapDialogFocus(event, '#drop-confirm-modal .modal-content');
  assert.equal(event.prevented, true);
  assert.equal(document.activeElement, first);
  element('drop-confirm-title').focus();
  event.shiftKey = true;
  app.trapDialogFocus(event, '#drop-confirm-modal .modal-content');
  assert.equal(document.activeElement, last);
});

test('a full collage disables adding but still offers a new collage; batches above 20 are rejected', () => {
  const { app, element } = createApp();
  app.currentView = 'editor';
  app.collage = { images: Array(20).fill({}), layout: { cells: Array(20).fill({}) } };
  app.handleEditorDrop({
    preventDefault() {},
    dataTransfer: { types: ['Files'], files: [{ type: 'image/png' }] },
  });
  assert.equal(app.collage.images.length, 20);
  assert.equal(app.pendingDroppedFiles.length, 1);
  assert.equal(element('drop-confirm').disabled, true);
  assert.match(element('drop-add-detail').textContent, /20-image limit/);
  app.closeDropConfirmation();
  app.importFiles(Array.from({ length: 21 }, () => ({ type: 'image/png' })));
  assert.equal(app.pendingDroppedFiles, null);
  assert.match(element('toast-container').lastChild.innerHTML, /up to 20 images/);
});

test('unreadable dropped images leave the existing collage and layout unchanged', async () => {
  const { app, element, context } = createApp();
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
  context.CollageCanvas.createImageData = async () => { throw new Error('Cannot decode'); };
  app.handleEditorDrop({
    preventDefault() {},
    dataTransfer: { types: ['Files'], files: [{ name: 'bad.png', type: 'image/png' }] },
  });
  await app.confirmDroppedImages();
  assert.equal(app.collage.images.length, 1);
  assert.equal(app.collage.images[0], original);
  assert.equal(app.collage.layout, layout);
  assert.match(element('toast-container').lastChild.innerHTML, /No images were added/);
});

test('unified picker confirms additions just like drop', async () => {
  const { app, element } = createApp();
  const original = { src: 'original' };
  app.currentView = 'editor';
  app.collage = {
    images: [original], layout: { cells: [{}, {}, {}] },
    hideFloatingMenu() {},
    addPreparedImages(images) { this.images.push(...images); },
  };
  app.readFileAsDataUrl = async file => file.name;
  app.handleMenuAction('open');
  assert.equal(element('open-file-input').clicks, 1);
  assert.equal(element('open-file-input').multiple, true);
  app.importFiles([{ name: 'one.png', type: 'image/png' }, { name: 'two.png', type: 'image/png' }]);
  assert.equal(app.collage.images.length, 1);
  await app.confirmDroppedImages();
  assert.deepEqual(app.collage.images.map(image => image.src), ['original', 'one.png', 'two.png']);
  assert.equal(element('drop-confirm-modal').getAttribute('aria-hidden'), 'true');
});

test('Open can create a fresh collage atomically with a new recovery document and empty history', async () => {
  const { app, context, element } = createHistoryApp();
  await app.recoveryReady;
  app.currentView = 'editor';
  app.collage.projectVersion = 2;
  app.collage.canvasElement = element('canvas');
  app.collage.hideFloatingMenu = () => {};
  app.transform.finish = () => {};
  app.collage.settings.outerRoundness = 80;
  app.collage.setCanvasSize = settings => { app.collage.settings = { ...settings }; };
  app.applyPreparedProject = Object.getPrototypeOf(app).applyPreparedProject;
  app.readFileAsDataUrl = async file => file.name;
  app.startRecoveryDocument();
  await app.flushRecovery();
  const previousId = app.recoveryDocumentId;
  const files = [{ name: 'one.png', type: 'image/png' }, { name: 'two.png', type: 'image/png' }];
  app.importFiles(files);
  app.closeDropConfirmation();
  assert.equal(app.collage.images.length, 1);
  assert.equal(app.recoveryDocumentId, previousId);
  app.importFiles(files);
  await app.confirmDroppedImages(true);
  assert.deepEqual(Array.from(app.collage.images, image => image.src), ['one.png', 'two.png']);
  assert.equal(app.collage.layout.id, 'grid_1x2');
  assert.equal(app.collage.settings.outerRoundness, 0);
  assert.equal(app.collage.projectVersion, 3);
  assert.equal(app.historyUndo.length, 0);
  assert.equal(app.historyRedo.length, 0);
  assert.notEqual(app.recoveryDocumentId, previousId);
  await app.flushRecovery();
  assert.equal(app.recovery.saved.project.collage.images.length, 2);
  assert.equal(element('drop-confirm-modal').getAttribute('aria-hidden'), 'true');

  const previous = app.getHistorySnapshot();
  const documentId = app.recoveryDocumentId;
  context.CollageCanvas.createImageData = async () => { throw new Error('Unreadable image'); };
  app.importFiles(files);
  await app.confirmDroppedImages(true);
  assert.equal(JSON.stringify(app.getHistorySnapshot()), JSON.stringify(previous));
  assert.equal(app.recoveryDocumentId, documentId);
  assert.equal(app.recoveryPending, null);
});

test('native clipboard files use Open routing once and preserve text-field paste', () => {
  const { app, element } = createApp();
  const image = { name: 'PHOTO.PNG', type: 'application/octet-stream' };
  let batch;
  app.importImages = files => { batch = files; };
  let prevented = false;
  const event = {
    target: { tagName: 'DIV' }, preventDefault() { prevented = true; },
    clipboardData: { files: [image], items: [{ kind: 'file', getAsFile: () => image }] },
  };
  app.handlePaste(event);
  assert.equal(prevented, true);
  assert.equal(batch.length, 1);
  assert.equal(batch[0], image);
  batch = null;
  prevented = false;
  app.handlePaste({ ...event, target: { tagName: 'INPUT' } });
  assert.equal(batch, null);
  assert.equal(prevented, false);
  const project = { name: 'work.KOLLAGEEN', type: '' };
  let opened;
  app.openProjectFile = file => { opened = file; };
  app.handlePaste({ ...event, clipboardData: { files: [project] } });
  assert.equal(opened, project);
  app.handlePaste({ ...event, clipboardData: { files: [project, image] } });
  assert.match(element('toast-container').lastChild.innerHTML, /one collage file by itself/);
});

test('generic image MIME types are normalized without changing source bytes', async () => {
  const { app, context } = createApp();
  const file = Object.assign(new Blob(['original'], { type: 'application/octet-stream' }), { name: 'PHOTO.PNG' });
  let contents;
  context.FileReader = class {
    async readAsDataURL(blob) {
      contents = await blob.text();
      this.result = `data:${blob.type};base64,YWJj`;
      this.onload();
    }
  };
  assert.equal(await app.readFileAsDataUrl(file), 'data:image/png;base64,YWJj');
  assert.equal(contents, 'original');
  assert.throws(() => app.classifyImport([file, file], 'kaleidoscope'), /exactly one/);
});

test('explicit Paste deduplicates formats, supports unnamed images, and reports denial', async () => {
  const { app, context, element } = createApp();
  const png = new Blob(['image'], { type: 'image/png' });
  let imported;
  app.importImages = files => { imported = files; };
  context.navigator.clipboard = { async read() {
    return [{ types: ['image/png', 'image/jpeg', 'text/html'], async getType(type) {
      assert.equal(type, 'image/png');
      return png;
    } }];
  } };
  await app.pasteFiles();
  assert.equal(imported.length, 1);
  assert.equal(imported[0], png);
  imported = null;
  context.navigator.clipboard.read = async () => { throw new Error('Permission denied'); };
  await app.pasteFiles();
  assert.equal(imported, null);
  assert.match(element('toast-container').lastChild.innerHTML, /Use native Paste, Add, or drop/);
  assert.equal(app.isReadingClipboard, false);
});

test('image batches decode before mutation and discard stale asynchronous results', async () => {
  const { app, context, element } = createApp();
  const images = [{ src: 'original' }];
  let additions = 0;
  app.collage = { images, projectVersion: 1, addPreparedImages() { additions++; } };
  app.currentView = 'editor';
  app.readFileAsDataUrl = async file => file.name;
  await app.importImages([{ name: 'good' }, { name: 'broken' }]);
  assert.equal(additions, 0);
  assert.equal(app.collage.images, images);
  assert.match(element('toast-container').lastChild.innerHTML, /No images were added/);
  element('toast-container').lastChild.lastChild.click();
  let release;
  let entered;
  const ready = new Promise(resolve => { entered = resolve; });
  context.CollageCanvas.createImageData = () => new Promise(resolve => { release = resolve; entered(); });
  const pending = app.importImages([{ name: 'waiting' }]);
  await ready;
  app.collage.projectVersion++;
  release({});
  await pending;
  assert.equal(additions, 0);
  assert.match(element('toast-container').lastChild.innerHTML, /document changed/);
});

test('imports show progress before decoding, limit concurrency and retain selection order', async () => {
  const { app, context, element } = createApp();
  let start;
  app.yieldImport = () => new Promise(resolve => { start = resolve; });
  const pending = app.importImages([{ name: 'broken' }]);
  assert.equal(element('import-progress').hidden, false);
  assert.equal(element('landing').inert, true);
  let reads = 0;
  app.readFileAsDataUrl = async file => { reads++; return file.name; };
  assert.equal(reads, 0);
  app.yieldImport = async () => {};
  start();
  await pending;
  assert.equal(element('import-progress').hidden, true);
  assert.equal(element('landing').inert, false);
  assert.equal(app.isProcessingImages, false);

  const releases = new Map();
  let active = 0;
  let peak = 0;
  context.CollageCanvas.createImageData = src => new Promise(resolve => {
    peak = Math.max(peak, ++active);
    releases.set(src, () => { active--; resolve({ src }); });
  });
  const batch = app.prepareImportImages(['a', 'b', 'c', 'd', 'e'], context.CollageCanvas.createImageData);
  assert.equal(releases.size, 3);
  releases.get('c')();
  await new Promise(setImmediate);
  assert.equal(element('import-progress-label').textContent, 'Loading images · 1 of 5');
  assert.equal(element('import-progress-meter').getAttribute('aria-valuenow'), '1');
  releases.get('d')();
  await new Promise(setImmediate);
  releases.get('e')();
  releases.get('b')();
  releases.get('a')();
  assert.deepEqual(Array.from(await batch, image => image.src), ['a', 'b', 'c', 'd', 'e']);
  assert.equal(peak, 3);
});

test('failed parallel imports drain in-flight work before removing the busy state', async () => {
  const { app, context, element } = createApp();
  app.readFileAsDataUrl = async file => file.name;
  const releases = new Map();
  context.CollageCanvas.createImageData = src => new Promise((resolve, reject) => {
    releases.set(src, { resolve, reject });
  });
  const pending = app.importImages(['a', 'b', 'c', 'd'].map(name => ({ name })));
  await new Promise(setImmediate);
  releases.get('a').reject(new Error('Unreadable'));
  await new Promise(setImmediate);
  assert.equal(app.isProcessingImages, true);
  assert.equal(element('import-progress').hidden, false);
  assert.equal(releases.has('d'), false);
  releases.get('b').resolve({});
  releases.get('c').resolve({});
  await pending;
  assert.equal(app.collage, null);
  assert.equal(app.isProcessingImages, false);
  assert.equal(element('import-progress').hidden, true);
  assert.match(element('toast-container').lastChild.innerHTML, /No images were added/);
});

test('history copies only metadata while preserving sources and detecting source replacements', () => {
  const { app, context } = createApp();
  const snapshot = {
    settings: { borderWidth: 15 }, layout: { cells: [{ x: 0 }] },
    images: [{ src: 'data:image/png;base64,' + 'A'.repeat(1000000), flip: { x: 1, y: 1 }, zoom: 100 }],
  };
  let serializedBytes = 0;
  context.JSON = {
    parse: JSON.parse,
    stringify(value) {
      const result = JSON.stringify(value);
      serializedBytes += result.length;
      return result;
    },
  };
  app.collage = { getCollageData: () => snapshot };
  const copy = app.getHistorySnapshot();
  assert.equal(copy.images[0].src, snapshot.images[0].src);
  assert.equal(app.historyStatesEqual(copy, snapshot), true);
  assert.ok(serializedBytes < 1000, 'Original image bytes must not enter metadata serialization');
  copy.images[0].flip.x = -1;
  copy.layout.cells[0].x = 25;
  assert.equal(snapshot.images[0].flip.x, 1);
  assert.equal(snapshot.layout.cells[0].x, 0);
  assert.equal(app.historyStatesEqual(copy, snapshot), false);
  const replacement = app.getHistorySnapshot();
  replacement.images[0].src = 'data:image/png;base64,replaced';
  assert.equal(app.historyStatesEqual(replacement, snapshot), false);
});

test('project imports share concurrent source decodes but keep independent section edits', async () => {
  const { app, context } = createApp();
  let yields = 0;
  app.yieldImport = async () => { yields++; };
  const releases = new Map();
  context.CollageCanvas.createImageData = src => new Promise(resolve => {
    assert.equal(releases.has(src), false, 'Each original should decode once');
    releases.set(src, () => resolve({ src, img: {} }));
  });
  const a = 'data:image/png;base64,YQ==';
  const b = 'data:image/png;base64,Yg==';
  const pending = app.prepareProject({
    settings: { canvasSize: 'web-1920x1080' }, layout: { id: 'grid_2x2' },
    images: [{ src: a, rotation: 15 }, { src: a, rotation: 30 }, { src: b }],
  });
  assert.equal(releases.size, 2);
  releases.get(b)();
  releases.get(a)();
  const prepared = await pending;
  assert.deepEqual(Array.from(prepared.images, image => image.rotation), [15, 30, 0]);
  assert.equal(prepared.images[0].img, prepared.images[1].img);
  assert.notEqual(prepared.images[0].flip, prepared.images[1].flip);
  assert.equal(yields, 2, 'Preparation should yield per original, not per repeated section');
});

test('project preparation reuses currently decoded sources without decoding again', async () => {
  const { app, context } = createApp();
  const src = 'data:image/png;base64,YQ==';
  const decodedImage = { ready: true };
  app.collage = { images: [{ src, img: decodedImage }] };
  app.decodedImageCache.clear();
  let decodeCount = 0;
  context.CollageCanvas.createImageData = async () => {
    decodeCount++;
    throw new Error('Already-decoded sources should be reused');
  };

  const prepared = await app.prepareProject({
    settings: context.defaultCollageSettings(),
    layout: { id: 'grid_1x1' },
    images: [{ src }],
  });
  assert.equal(decodeCount, 0);
  assert.equal(prepared.images[0].img, decodedImage);
});

test('prepared images await explicit decoding and propagate decode errors', async () => {
  let image;
  let finish;
  const context = {
    Image: class {
      constructor() { image = this; }
      decode() { return new Promise((resolve, reject) => { finish = { resolve, reject }; }); }
    },
  };
  vm.createContext(context);
  vm.runInContext(`${fs.readFileSync(path.join(__dirname, '../src/js/canvas.js'), 'utf8')}
    globalThis.CollageCanvas = CollageCanvas;`, context);
  let ready = false;
  const pending = context.CollageCanvas.createImageData('data:image/png;base64,YQ==');
  assert.equal(image.decoding, 'async');
  pending.then(() => { ready = true; });
  image.onload();
  await new Promise(setImmediate);
  assert.equal(ready, false);
  finish.resolve();
  assert.equal((await pending).img, image);
  const broken = context.CollageCanvas.createImageData('data:image/png;base64,Yg==');
  image.onload();
  finish.reject(new Error('Decode failed'));
  await assert.rejects(broken, /Decode failed/);
});

test('image replacement decodes before committing and does not replace a changed target', async () => {
  const context = {};
  vm.createContext(context);
  vm.runInContext(`${fs.readFileSync(path.join(__dirname, '../src/js/canvas.js'), 'utf8')}
    globalThis.CollageCanvas = CollageCanvas;`, context);
  const collage = Object.create(context.CollageCanvas.prototype);
  const original = { src: 'old', rotation: 20, flip: { x: -1, y: 1 }, zoom: 120 };
  collage.projectVersion = 1;
  collage.images = [original];
  collage.render = () => { collage.renderCount = (collage.renderCount || 0) + 1; };
  collage.onChange = () => { collage.changeCount = (collage.changeCount || 0) + 1; };
  context.CollageCanvas.createImageData = async src => ({ src, img: { decoded: true } });

  assert.equal(await collage.replaceImage(0, 'new'), true);
  assert.equal(collage.images[0].src, 'new');
  assert.equal(collage.images[0].rotation, 20);
  assert.deepEqual({ ...collage.images[0].flip }, { x: -1, y: 1 });
  assert.equal(collage.renderCount, 1);
  assert.equal(collage.changeCount, 1);

  let finish;
  context.CollageCanvas.createImageData = () => new Promise(resolve => { finish = resolve; });
  const pending = collage.replaceImage(0, 'late');
  const replacement = { src: 'other' };
  collage.images[0] = replacement;
  finish({ src: 'late', img: {} });
  assert.equal(await pending, false);
  assert.equal(collage.images[0], replacement);

  context.CollageCanvas.createImageData = async src => ({ src, img: {} });
  assert.equal(await collage.replaceImage(0, 'cancelled', () => false), false);
  assert.equal(collage.images[0], replacement);
});

test('editable project downloads include images and edits', async () => {
  const { app, context } = createApp();
  const collage = { settings: { canvasSize: 'custom' }, images: [{ src: 'data:image/png;base64,abc', panX: 0.2 }] };
  app.collage = { getCollageData: () => collage };
  app.saveProject();
  const saved = JSON.parse(await context.downloadedBlob.text());
  assert.equal(context.downloadedBlob.type, 'application/octet-stream');
  assert.equal(saved.format, 'kollageen-project');
  assert.equal(saved.version, 2);
  assert.equal(saved.collage.images[0].panX, 0.2);
});

test('project download links are attached and their Blob URLs survive mobile handoff', async () => {
  const { app, context, document } = createHistoryApp();
  await app.recoveryReady;
  const tick = toastClock(context);
  const revoked = [];
  context.URL.revokeObjectURL = url => revoked.push(url);
  assert.equal(app.saveProject('mobile.kollageen'), true);
  const link = document.body.lastChild;
  assert.equal(link.download, 'mobile.kollageen');
  assert.equal(link.clicks, 1);
  assert.equal(link.removed, true);
  tick(59999);
  assert.deepEqual(revoked, []);
  tick(1);
  assert.deepEqual(revoked, ['blob:project']);
});

test('Safari-renamed projects open through file imports and still require valid project content', async () => {
  const contents = fs.readFileSync(path.join(__dirname, 'fixtures/v1-rectangular.kollageen'), 'utf8');
  for (const name of ['work.kollageen', 'work.kollageen.json', 'work.kollagen.json', 'work.json', 'WORK.KOLLAGEN.JSON']) {
    const { app, context, element } = createHistoryApp();
    await app.recoveryReady;
    app.prepareProject = context.KollageeApp.prototype.prepareProject.bind(app);
    app.collage.hideFloatingMenu = () => {};
    app.transform.finish = () => {};
    context.FileReader = class {
      readAsText(file) { this.result = file.contents; this.onload(); }
    };
    const file = { name, type: 'application/json', contents };
    assert.equal(app.classifyImport([file]).project, file);
    assert.throws(() => app.classifyImport([file, { name: 'photo.png', type: 'image/png' }]), /by itself/);
    const original = app.collage.images;
    await app.openProjectFile(file);
    assert.ok(app.preparedProject);
    assert.equal(app.collage.images, original);
    app.confirmOpenProject();
    assert.equal(app.projectDialogOpen, false);
    assert.notEqual(app.collage.images, original);
    const opened = app.collage.images;
    await app.openProjectFile({ ...file, contents: '{"not":"a project"}' });
    assert.equal(app.collage.images, opened);
    assert.equal(element('import-progress').hidden, true);
  }
});

test('a stalled project reader or image decoder unblocks imports without replacing work', async () => {
  const { app, context, element } = createHistoryApp();
  await app.recoveryReady;
  const tick = toastClock(context);
  const original = app.collage.images;
  const reading = app.openProject(() => new Promise(() => {}));
  tick(30000);
  await reading;
  assert.equal(app.collage.images, original);
  assert.equal(app.projectDialogOpen, false);
  assert.equal(element('import-progress').hidden, true);
  assert.equal(!!element('landing').inert, false);
  const decoding = app.prepareImportImages(['image'], () => new Promise(() => {}));
  tick(30000);
  await assert.rejects(decoding, /Timed out loading an image/);
});

test('yielding remains responsive when Safari never delivers an animation frame', async () => {
  const { app, context } = createApp();
  await app.recoveryReady;
  const tick = toastClock(context);
  context.window.requestAnimationFrame = () => {};
  const yielding = context.KollageeApp.prototype.yieldImport.call(app);
  tick(100);
  await yielding;
});

test('downloads use the complete visible filename without adding or refreshing a hidden suffix', async () => {
  const { app, context, element, document } = createApp();
  let milliseconds = 7;
  context.Date = class extends Date {
    constructor() { super(2026, 11, 23, 21, 12, 53, milliseconds); }
  };
  app.collage = {
    settings: { borderColor: '#123456' }, canvasElement: { focus() {} },
    getCollageData: () => ({ settings: {}, images: [] }),
  };
  const createElement = document.createElement;
  let anchor;
  document.createElement = tag => {
    const node = createElement(tag);
    if (tag === 'a') anchor = node;
    return node;
  };
  app.updateSaveFilename('jpeg', true);
  const displayed = element('export-filename').value;
  assert.equal(displayed, 'kollageen-collage_2026-12-23_21-12-53-007.jpg');
  milliseconds = 8;
  let exported;
  app.collage.exportAsImage = async (...args) => { exported = args; };
  await app.downloadSave();
  assert.equal(exported[0], displayed);
  assert.equal(exported[1], 'image/jpeg');
  assert.equal(exported[2], 1);
  assert.equal(exported[3], '#123456');
  element('export-filename').value = 'my collage.jpg';
  app.updateSaveFilename('png');
  assert.equal(element('export-filename').value, 'my collage.png');
  app.saveFormat = 'png';
  await app.downloadSave();
  assert.equal(exported[0], element('export-filename').value);
  assert.equal(exported[1], 'image/png');
  app.saveFormat = 'project';
  app.updateSaveFilename('project');
  await app.downloadSave();
  assert.equal(anchor.download, element('export-filename').value);
  assert.equal(anchor.download, 'my collage.kollageen');
  milliseconds = 9;
  element('export-filename').value = '';
  app.saveProject();
  assert.equal(anchor.download, 'kollageen-collage_2026-12-23_21-12-53-009.kollageen');
  assert.equal(anchor.download, element('export-filename').value);
});

test('Save defaults to JPG and format buttons preview the border background without downloading', async () => {
  const { app, element } = createApp();
  let exports = 0;
  const mattes = [];
  app.collage = {
    canvasElement: { width: 2000, height: 2000, focus() {} },
    settings: { borderColor: '#123456' },
    renderExportPreview(canvas, matte) { mattes.push(matte); },
    exportAsImage: async () => { exports++; },
  };
  assert.equal(app.saveFormat, 'jpeg');
  app.updateSavePreview();
  assert.equal(element('save-format-jpeg').getAttribute('aria-pressed'), 'true');
  assert.equal(element('save-format-png').getAttribute('aria-pressed'), 'false');
  assert.equal(element('save-preview').hidden, false);
  assert.equal(mattes.at(-1), '#123456');
  assert.equal(element('export-download').textContent, 'Download JPG');
  assert.equal(element('export-copy').hidden, false);
  element('save-format-png').click();
  assert.equal(mattes.at(-1), null);
  assert.equal(element('export-download').textContent, 'Download PNG');
  element('save-format-project').click();
  assert.equal(element('save-preview').hidden, false);
  assert.equal(element('export-download').textContent, 'Download project');
  assert.equal(element('export-copy').hidden, true);
  assert.equal(exports, 0);
  element('save-format-jpeg').click();
  await app.downloadSave();
  assert.equal(exports, 1);
});

test('Save copies the selected image to the clipboard as PNG at the chosen resolution', async () => {
  const { app, context, element } = createApp();
  const clipboardWrites = [];
  const copiedBlobs = [];
  context.ClipboardItem = class {
    constructor(items) { this.items = items; }
  };
  context.navigator.clipboard = {
    async write(items) { clipboardWrites.push(items); },
  };
  app.collage = {
    canvasElement: { width: 1200, height: 800 },
    settings: { borderColor: '#123456' },
    createExportBlob(...args) {
      copiedBlobs.push(args);
      return Promise.resolve(new Blob(['image'], { type: 'image/png' }));
    },
  };
  app.saveResolution = 'large';
  app.closeSavePane = () => { app.closedSavePane = true; };
  app.showToast = (message, type) => { app.toast = { message, type }; };

  await app.copySave();

  assert.equal(copiedBlobs[0][0], 'image/png');
  assert.equal(copiedBlobs[0][2], '#123456');
  assert.deepEqual({ ...copiedBlobs[0][3] }, { width: 3840, height: 2560 });
  assert.equal(clipboardWrites.length, 1);
  assert.equal((await clipboardWrites[0][0].items['image/png']).type, 'image/png');
  assert.equal(app.closedSavePane, true);
  assert.deepEqual(app.toast, { message: 'Image copied to clipboard', type: 'success' });
  assert.equal(element('export-copy').disabled, false);

  app.saveFormat = 'png';
  await app.copySave();
  assert.equal(copiedBlobs[1][0], 'image/png');
  assert.equal(copiedBlobs[1][2], null);
});

test('Save reports clipboard write failures and keeps the dialog usable', async () => {
  const { app, context, element } = createApp();
  context.ClipboardItem = class {
    constructor(items) { this.items = items; }
  };
  context.navigator.clipboard = { async write() { throw new Error('Permission denied'); } };
  app.collage = {
    canvasElement: { width: 1200, height: 800 },
    settings: { borderColor: '#ffffff' },
    createExportBlob: async () => new Blob(['image'], { type: 'image/png' }),
  };
  app.showToast = (message, type) => { app.toast = { message, type }; };

  await app.copySave();

  assert.equal(app.toast.type, 'error');
  assert.match(app.toast.message, /clipboard permission/);
  assert.equal(element('export-download').disabled, false);
  assert.equal(element('export-copy').disabled, false);
});

test('image resolution changes output dimensions without changing the editable canvas', async () => {
  const { app, element } = createApp();
  let exported;
  app.collage = {
    canvasElement: { width: 1200, height: 800, focus() {} },
    settings: { borderColor: '#ffffff' },
    renderExportPreview() {},
    async exportAsImage(...args) { exported = args; },
  };
  app.updateSavePreview();
  assert.equal(element('save-dimensions').textContent, '1920 × 1280 px');
  element('save-resolution').listeners.change({ target: { value: 'print' } });
  assert.equal(element('save-dimensions').textContent, '4960 × 3307 px');
  app.updateSaveFilename('jpeg');
  await app.downloadSave();
  assert.equal(exported[4].width, 4960);
  assert.equal(exported[4].height, 3307);
  assert.equal(app.collage.canvasElement.width, 1200);
  app.saveFormat = 'project';
  app.updateSavePreview();
  assert.equal(element('save-resolution-row').hidden, true);
  app.saveFormat = 'png';
  element('save-resolution').listeners.change({ target: { value: 'canvas' } });
  assert.equal(element('save-resolution-row').hidden, false);
  assert.equal(element('save-dimensions').textContent, '1200 × 800 px');
});

test('shaped version 2 projects round-trip and reject unsupported or malformed features', async () => {
  const { app, context, element } = createApp();
  context.FileReader = class {
    readAsText(file) { this.result = file.contents; this.onload(); }
  };
  const snapshot = {
    settings: { canvasSize: 'web-1920x1080', outerRoundness: 100, borderColor: 'transparent' },
    layout: { id: 'grid_2x2' }, images: [{ src: 'data:image/png;base64,abc', rotation: 23 }],
  };
  app.collage = { images: snapshot.images, getCollageData: () => snapshot };
  app.saveProject();
  element('toast-container').lastChild.lastChild.click();
  const saved = JSON.parse(await context.downloadedBlob.text());
  assert.equal(saved.version, 2);
  assert.equal(saved.collage.mode, 'collage');
  await app.openProjectFile({ contents: JSON.stringify(saved) });
  assert.equal(app.preparedProject.settings.outerRoundness, 100);
  assert.equal(app.preparedProject.settings.borderColor, 'transparent');
  assert.equal(app.preparedProject.images[0].rotation, 23);
  app.closeProjectConfirmation();
  for (const value of [-1, 101, null, '100', Infinity]) {
    await assert.rejects(app.prepareProject({ ...snapshot, settings: { ...snapshot.settings, outerRoundness: value } }), /Invalid collage settings/);
  }
  for (const change of [{ mode: 'unsupported' }, { kaleidoscope: {} }]) {
    await assert.rejects(app.prepareProject({ ...snapshot, ...change }), /Unsupported collage/);
  }
  const legacy = { ...saved, version: 1 };
  await app.openProjectFile({ contents: JSON.stringify(legacy) });
  assert.equal(app.preparedProject.settings.outerRoundness, 0, 'Version 1 always retains rectangular artwork');
  app.closeProjectConfirmation();
  await app.openProjectFile({ contents: JSON.stringify({ ...saved, version: 3 }) });
  assert.equal(app.preparedProject, null);
  assert.equal(app.collage.images, snapshot.images);
  assert.match(element('toast-container').lastChild.innerHTML, /Could not open/);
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
  let release;
  const opening = app.openProject(() => new Promise(resolve => { release = resolve; }));
  assert.equal(app.isOpeningProject, true);
  assert.equal(element('landing').inert, true);
  assert.equal(element('project-confirm-modal').getAttribute('aria-hidden'), 'true');
  assert.equal(app.importBlocked(), true);
  release(project);
  await opening;
  assert.equal(app.collage.images[0], original);
  assert.equal(app.projectDialogOpen, true);
  assert.equal(element('landing').inert, false);
  assert.equal(element('project-confirm-modal').getAttribute('aria-hidden'), 'false');
  assert.equal(element('project-cancel').disabled, false);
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
  const modal = element('project-confirm-modal');
  const setAttribute = modal.setAttribute.bind(modal);
  let confirmationsShown = 0;
  modal.setAttribute = (name, value) => {
    if (name === 'aria-hidden' && value === 'false') confirmationsShown++;
    setAttribute(name, value);
  };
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
  assert.equal(confirmationsShown, 0);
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

test('spacing tabs switch panels and support keyboard navigation', () => {
  const { app, element, document } = createApp();
  app.syncSidePaneLayout = () => {};
  app.setupEditorListeners();
  const measures = element('spacing-tab-measures');
  const color = element('spacing-tab-color');
  color.click();
  assert.equal(element('spacing-measures').hidden, true);
  assert.equal(element('spacing-color').hidden, false);
  assert.equal(color.getAttribute('aria-selected'), 'true');
  assert.equal(measures.tabIndex, -1);
  let prevented = false;
  color.listeners.keydown({ key: 'ArrowRight', preventDefault() { prevented = true; } });
  assert.equal(prevented, true);
  assert.equal(document.activeElement, measures);
  assert.equal(element('spacing-measures').hidden, false);
  assert.equal(element('spacing-color').hidden, true);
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

function createHistoryApp(options) {
  const fixture = createApp(options);
  const { app } = fixture;
  app.collage = {
    settings: { borderWidth: 15, imageGap: 15, linkSpacing: true },
    layout: { id: 'grid_1x1' },
    images: [{ brightness: 30, contrast: -20, saturation: 40, hue: 0, sharpness: 0, opacity: 60, zoom: 150, panX: 0, panY: 0, flip: { x: 1, y: 1 } }],
    selectedImageIndex: 0,
    getCollageData() {
      return {
        mode: this.mode || 'collage',
        ...(this.mode === 'kaleidoscope' ? { kaleidoscope: { ...this.kaleidoscope } } : {}),
        settings: this.settings, layout: this.layout, images: this.images, colorScope: this.colorScope,
      };
    },
    render() {},
    updateImage(index, property, value) {
      this.images[index][property] = value;
      this.onChange();
    },
    updateImageColors(index, values) {
      Object.assign(this.images[index], values);
      this.onChange();
    },
    onChange() { app.recordHistoryChange(); },
  };
  app.transform = { syncControls() {} };
  app.syncSettingsControls = () => {};
  app.updateCollageStatus = () => {};
  app.prepareProject = async snapshot => structuredClone(snapshot);
  app.applyPreparedProject = snapshot => Object.assign(app.collage, snapshot);
  app.historyBaseline = app.getHistorySnapshot();
  return fixture;
}

test('new image and live Kaleidoscopes start without border or gap, and source replacement keeps spacing', async () => {
  for (const liveStart of [false, true]) {
    const { app, context } = createHistoryApp();
    await app.recoveryReady;
    app.currentView = 'landing';
    app.collage.projectVersion = 0;
    app.collage.hideFloatingMenu = () => {};
    app.transform.finish = () => true;
    app.patternControls = { sync() {} };
    app.showSourceFramingHint = () => {};
    app.showArrangementPane = () => {};
    app.readFileAsDataUrl = async file => file.name;
    context.CollageCanvas.createImageData = async src => ({
      src, img: {}, flip: { x: 1, y: 1 },
    });

    assert.equal(await app.importImages([{ name: 'source' }], {
      createNew: true, mode: 'kaleidoscope', liveStart,
    }), true);
    assert.equal(app.collage.settings.borderWidth, 0);
    assert.equal(app.collage.settings.imageGap, 0);
    assert.equal(app.collage.settings.linkSpacing, true);

    app.collage.settings.borderWidth = 20;
    app.collage.settings.imageGap = 30;
    assert.equal(await app.importImages([{ name: 'replacement' }], { replaceSource: true }), true);
    assert.equal(app.collage.settings.borderWidth, 20);
    assert.equal(app.collage.settings.imageGap, 30);
  }
});

test('live capture preserves pattern, image adjustments and canvas view without changing ordinary replacement', async () => {
  for (const capture of [true, false]) {
    const { app, context } = createHistoryApp();
    await app.recoveryReady;
    app.currentView = 'editor';
    app.collage.mode = 'kaleidoscope';
    app.collage.projectVersion = 0;
    app.collage.kaleidoscope = {
      ...context.defaultKaleidoscope(), segments: 13, sourceZoom: 175,
      sourceRotation: -45, panX: 0.4, panY: -0.6, twirl: 90, flipX: true,
    };
    Object.assign(app.collage.images[0], { src: 'original', filter: 'film', filterAmount: 55 });
    app.collage.hideFloatingMenu = () => {};
    app.collage.viewport = { scale: 2, x: 25, y: -30, fit() { this.fitted = true; } };
    app.transform.finish = () => true;
    app.patternControls = { sync() {} };
    app.readFileAsDataUrl = async file => file.name;
    context.CollageCanvas.createImageData = async src => ({ src, img: {}, flip: { x: 1, y: 1 } });
    app.historyBaseline = app.getHistorySnapshot();
    const before = app.getHistorySnapshot();

    if (capture) {
      app.liveCamera.stream = { getTracks: () => [{ stop() {} }] };
      app.liveCamera.sourceFile = async () => ({ name: 'photo' });
      await app.liveCamera.capture();
    } else {
      assert.equal(await app.importImages([{ name: 'photo' }], { replaceSource: true }), true);
    }

    assert.equal(app.collage.images[0].src, 'photo');
    for (const key of ['brightness', 'contrast', 'saturation', 'opacity', 'filter', 'filterAmount']) {
      assert.equal(app.collage.images[0][key], before.images[0][key]);
    }
    assert.deepEqual({ ...app.collage.settings }, { ...before.settings });
    if (capture) {
      assert.deepEqual({ ...app.collage.kaleidoscope }, { ...before.kaleidoscope });
      assert.deepEqual({ scale: app.collage.viewport.scale, x: app.collage.viewport.x, y: app.collage.viewport.y },
        { scale: 2, x: 25, y: -30 });
      assert.equal(app.collage.viewport.fitted, undefined);
      await app.undo();
      assert.equal(app.collage.images[0].src, 'original');
      assert.deepEqual({ ...app.collage.kaleidoscope }, { ...before.kaleidoscope });
    } else {
      assert.equal(app.collage.kaleidoscope.sourceZoom, context.defaultKaleidoscopeStart().sourceZoom);
      assert.equal(app.collage.kaleidoscope.segments, context.defaultKaleidoscopeStart().segments);
      assert.equal(app.collage.viewport.fitted, true);
    }
  }
});

test('a live-start placeholder is not preserved, but a captured or imported source is', async () => {
  for (const [action, previousRecovery] of [['stop', false], ['stop', true], ['capture', false], ['replace', false]]) {
    const { app, context, element } = createHistoryApp();
    await app.recoveryReady;
    if (previousRecovery) {
      app.collage.images[0].src = 'previous';
      app.startRecoveryDocument();
      await app.flushRecovery();
      app.recoveryDocumentActive = false;
    }
    const previous = app.recovery.saved;
    app.currentView = 'landing';
    app.collage.projectVersion = 0;
    app.collage.canvasElement = element('canvas');
    app.collage.hideFloatingMenu = () => {};
    app.collage.setCanvasSize = settings => { app.collage.settings = settings; };
    app.collage.clearImages = () => { app.collage.images = []; };
    app.collage.setLayout = layout => { app.collage.layout = layout; };
    app.transform.finish = () => true;
    app.patternControls = { sync() {} };
    app.showSourceFramingHint = () => {};
    app.syncModeControls = () => {};
    app.commitActiveEdit = () => true;
    app.closeAllMenus = () => {};
    app.readFileAsDataUrl = async file => file.name;
    context.CollageCanvas.createImageData = async src => ({
      src, img: {}, flip: { x: 1, y: 1 },
    });

    await app.importImages([{ name: 'neutral' }], {
      createNew: true, mode: 'kaleidoscope', liveStart: true,
    });
    app.liveCamera.placeholderSource = { collage: app.collage, src: 'neutral' };
    app.liveCamera.stream = { getTracks: () => [{ stop() {} }] };
    app.collage.kaleidoscope.segments = 12;
    app.recordHistoryChange();
    await app.flushRecovery();
    assert.equal(app.recovery.saved, previous);
    assert.ok(!app.recoveryPending);

    if (action !== 'stop') {
      if (action === 'capture') {
        app.liveCamera.sourceFile = async () => ({ name: 'photo' });
        await app.liveCamera.capture();
      } else {
        await app.importImages([{ name: 'photo' }], { replaceSource: true });
      }
      await app.flushRecovery();
      assert.equal(app.recovery.saved.project.collage.images[0].src, 'photo');
      await app.undo();
      await app.flushRecovery();
      assert.equal(app.recovery.saved.project.collage.images[0].src, 'photo');
    } else {
      app.liveCamera.stop();
      assert.equal(app.currentView, 'landing');
      await app.flushRecovery();
      assert.equal(app.recovery.saved, previous);
    }
  }
});

function createColorHistoryApp() {
  const fixture = createHistoryApp();
  const model = {};
  vm.createContext(model);
  vm.runInContext(`${fs.readFileSync(path.join(__dirname, '../src/js/canvas.js'), 'utf8')}
    globalThis.Canvas = CollageCanvas;`, model);
  const { app, context } = fixture;
  for (const method of ['updateImage', 'updateImageColors', 'setColorScope']) {
    app.collage[method] = model.Canvas.prototype[method];
  }
  app.collage.colorScope = context.defaultColorScope();
  app.collage.images[0].rotation = 23;
  app.collage.images.push({
    brightness: -15, contrast: 12, saturation: -30, hue: 0, sharpness: 0, opacity: 25,
    rotation: -42, zoom: 210, panX: 0.3, panY: -0.2, flip: { x: -1, y: 1 },
  });
  app.historyBaseline = app.getHistorySnapshot();
  app.setupEditorListeners();
  return fixture;
}

test('mode-switch grid fills the canvas with one balanced cell per segment', () => {
  const { context } = createApp();
  const model = vm.createContext({});
  for (const name of ['grid', 'layouts', 'separator-geometry']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, `../src/js/${name}.js`), 'utf8'), model);
  }
  context.separatorMeshLayout = vm.runInContext('separatorMeshLayout', model);
  for (let count = 2; count <= 32; count++) {
    const grid = context.modeSwitchGrid(count, 1200, 800);
    assert.equal(grid.layout.cells.length, count);
    assert.equal(grid.layout.faces.length, count);
    const rowCounts = Array.from({ length: grid.rows }, (_, row) =>
      grid.layout.cells.filter(cell => Math.abs(cell.y - row * 800 / grid.rows) < 1e-6).length);
    assert.equal(rowCounts.reduce((sum, value) => sum + value, 0), count);
    assert.ok(Math.max(...rowCounts) - Math.min(...rowCounts) <= 1);
    assert.ok(Math.abs(grid.layout.cells.reduce((sum, cell) => sum + cell.width * cell.height, 0) - 1200 * 800) < 1e-6);
  }
  const seven = context.modeSwitchGrid(7, 1200, 800);
  assert.equal(seven.rows, 2);
  assert.equal(seven.layout.cells.filter(cell => cell.y === 0).length, 3);
});

test('mode-switch confirmation explains losses and cancellation leaves the document intact', async () => {
  const { app, element, document } = createHistoryApp();
  await app.recoveryReady;
  app.commitActiveEdit = () => true;
  app.collage.images.push({ ...app.collage.images[0] });
  const before = JSON.stringify(app.getHistorySnapshot());
  document.activeElement = element('header-add');
  document.activeElement.isConnected = true;
  app.requestModeSwitch();
  assert.match(element('mode-switch-description').textContent, /first image.*1 other image/);
  assert.equal(element('mode-switch-modal').getAttribute('aria-hidden'), 'false');
  assert.equal(document.activeElement, element('mode-switch-cancel'));
  app.closeModeSwitch();
  assert.equal(document.activeElement, element('header-add'));
  assert.equal(JSON.stringify(app.getHistorySnapshot()), before);

  app.collage.mode = 'kaleidoscope';
  app.collage.kaleidoscope = { ...app.collage.kaleidoscope, segments: 7 };
  app.requestModeSwitch();
  assert.match(element('mode-switch-description').textContent, /repeated 7 times in a full grid/);
  assert.match(element('mode-switch-description').textContent, /without permanently cropping the photo/);
  assert.match(element('mode-switch-description').textContent, /Twirl, shift, shrink, rings and source wrapping will reset/);
  assert.match(element('mode-switch-description').textContent, /zoom and pan may be limited/);
});

test('pattern conversion preserves source, per-wedge orientation and editable color and filter', () => {
  const { app, context } = createApp();
  const model = vm.createContext({});
  for (const name of ['grid', 'layouts', 'separator-geometry', 'canvas']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, `../src/js/${name}.js`), 'utf8'), model);
  }
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../src/js/transform.js'), 'utf8'), model);
  context.separatorMeshLayout = vm.runInContext('separatorMeshLayout', model);
  app.transform = { normalizeAngle: vm.runInContext('ImageTransformEditor.prototype.normalizeAngle', model) };
  const source = {
    img: { width: 900, height: 600 }, src: 'original', brightness: 20, contrast: -5, saturation: 10, opacity: 60,
    filter: 'halftone', filterAmount: 35,
  };
  const collage = {
    canvasElement: { width: 1200, height: 900 },
    kaleidoscope: { ...context.defaultKaleidoscope(), segments: 7, rotation: 23, sourceRotation: 40,
      sourceZoom: 25, panX: 0.2, panY: -0.1, flipX: true, twirl: 90, rings: 5 },
    images: [source], settings: { borderWidth: 15 },
    getImageGeometry: vm.runInContext('CollageCanvas.prototype.getImageGeometry', model),
  };
  const project = app.preparePatternCollage(collage);
  assert.equal(source.brightness, 20);
  assert.equal(source.filter, 'halftone');
  assert.equal(project.layout.cells.length, 7);
  assert.equal(project.images.length, 7);
  assert.ok(project.images.every(image =>
    image.src === source.src && image.img === source.img && image !== source && image.zoom === 100 &&
    image.brightness === 20 && image.opacity === 60 && image.filter === 'halftone' && image.filterAmount === 35));
  const matrix = (rotation, x, y) => {
    const angle = rotation * Math.PI / 180;
    return [Math.cos(angle) * x, Math.sin(angle) * x, -Math.sin(angle) * y, Math.cos(angle) * y];
  };
  const multiply = (a, b) => [
    a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1],
    a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3],
  ];
  project.images.forEach((image, index) => {
    const reflected = index % 2 === 1;
    const angle = 23 - 90 + (index + (reflected ? 1 : 0)) * 360 / 7;
    const expected = multiply(matrix(angle, 1, reflected ? -1 : 1), matrix(40, -1, 1));
    const actual = matrix(image.rotation, image.flip.x, image.flip.y);
    actual.forEach((value, part) => assert.ok(Math.abs(value - expected[part]) < 1e-10));
    const bounded = collage.getImageGeometry(image, project.layout.cells[index]);
    assert.ok(Math.abs(bounded.panX - image.panX) < 1e-10);
    assert.ok(Math.abs(bounded.panY - image.panY) < 1e-10);
    const cell = project.layout.cells[index];
    const angleRadians = image.rotation * Math.PI / 180;
    assert.ok(bounded.width + 1e-8 >= Math.abs(Math.cos(angleRadians)) * cell.width + Math.abs(Math.sin(angleRadians)) * cell.height);
    assert.ok(bounded.height + 1e-8 >= Math.abs(Math.sin(angleRadians)) * cell.width + Math.abs(Math.cos(angleRadians)) * cell.height);
  });
  assert.equal(project.colorScope.allImages, true);
  assert.equal(project.filterAll, true);
  collage.kaleidoscope = { ...collage.kaleidoscope, mirror: false, flipY: true, sourceZoom: 300, panX: 0.1, panY: 0.05 };
  const unmirrored = app.preparePatternCollage(collage);
  assert.ok(unmirrored.images.every(image => image.zoom === 300 && image.flip.x === -1 && image.flip.y === -1));
  assert.ok(unmirrored.images.some(image => Math.abs(image.panX) + Math.abs(image.panY) > 0.001));
});

test('switching a collage uses its first image and can be undone and redone', async () => {
  const { app, element } = createHistoryApp();
  await app.recoveryReady;
  app.collage.images[0].src = 'first';
  app.collage.images.push({ ...app.collage.images[0], src: 'second' });
  app.collage.mode = 'collage';
  app.collage.projectVersion = 2;
  app.collage.canvasElement = element('canvas');
  app.historyBaseline = app.getHistorySnapshot();
  app.modeSwitchOpen = true;
  app.beginImportProgress = () => ({});
  app.endImportProgress = () => {};
  app.closeSidePanes = () => {};
  app.showToast = () => {};
  await app.confirmModeSwitch();
  assert.equal(app.collage.mode, 'kaleidoscope');
  assert.equal(app.collage.images.length, 1);
  assert.equal(app.collage.images[0].src, 'first');
  assert.equal(app.collage.images[0].zoom, 100);
  assert.equal(app.collage.images[0].brightness, 30);
  assert.equal(app.historyUndo.length, 1);
  await app.undo();
  assert.equal(app.collage.mode, 'collage');
  assert.deepEqual(app.collage.images.map(image => image.src), ['first', 'second']);
  await app.redo();
  assert.equal(app.collage.mode, 'kaleidoscope');
  assert.equal(app.collage.images.length, 1);
});

test('a failed mode conversion leaves the current artwork and history intact', async () => {
  const { app, context } = createHistoryApp();
  await app.recoveryReady;
  app.collage.mode = 'kaleidoscope';
  app.collage.kaleidoscope = context.defaultKaleidoscope();
  app.collage.projectVersion = 2;
  app.modeSwitchOpen = true;
  app.beginImportProgress = () => ({});
  app.endImportProgress = () => {};
  app.preparePatternCollage = () => { throw new Error('Layout failed'); };
  const messages = [];
  app.showToast = message => messages.push(message);
  const before = JSON.stringify(app.getHistorySnapshot());
  await app.confirmModeSwitch();
  assert.equal(JSON.stringify(app.getHistorySnapshot()), before);
  assert.equal(app.historyUndo.length, 0);
  assert.match(messages[0], /previous artwork was kept/);
});

test('Kaleidoscope projects validate a single source and complete bounded pattern parameters', async () => {
  const { app, context } = createApp();
  const snapshot = {
    mode: 'kaleidoscope', kaleidoscope: context.defaultKaleidoscope(),
    settings: { canvasSize: 'insta-square', outerRoundness: 100 },
    layout: { id: 'grid_1x1' }, images: [{ src: 'data:image/png;base64,abc', opacity: 0 }],
  };
  const envelope = app.projectEnvelope(snapshot);
  const prepared = await app.prepareProject(app.projectDocument(JSON.parse(JSON.stringify(envelope))));
  assert.equal(envelope.version, 2);
  assert.equal(prepared.mode, 'kaleidoscope');
  assert.equal(prepared.images.length, 1);
  assert.equal(prepared.images[0].opacity, 0);
  assert.equal(JSON.stringify(prepared.kaleidoscope), JSON.stringify(snapshot.kaleidoscope));
  const { flipX, flipY, ...legacyPattern } = snapshot.kaleidoscope;
  const legacy = await app.prepareProject({ ...snapshot, kaleidoscope: legacyPattern });
  assert.equal(legacy.kaleidoscope.flipX, false);
  assert.equal(legacy.kaleidoscope.flipY, false);
  await assert.rejects(app.prepareProject({ ...snapshot, kaleidoscope: { ...legacyPattern, flipX: true } }), /Invalid Kaleidoscope/);
  const { twirl, ringShift, ringShrink, rings, ...untwirled } = snapshot.kaleidoscope;
  const beforeTwirl = await app.prepareProject({ ...snapshot, kaleidoscope: { ...untwirled, flipX: true } });
  assert.equal(JSON.stringify(beforeTwirl.kaleidoscope), JSON.stringify({ ...snapshot.kaleidoscope, flipX: true }));
  await assert.rejects(app.prepareProject({ ...snapshot, kaleidoscope: { ...untwirled, twirl: 90 } }), /Invalid Kaleidoscope/);
  for (const segments of [3, 7, 17, 31, 32]) {
    const roundTrip = await app.prepareProject(app.projectDocument(app.projectEnvelope({
      ...snapshot, kaleidoscope: { ...snapshot.kaleidoscope, segments },
    })));
    assert.equal(roundTrip.kaleidoscope.segments, segments);
  }
  for (const sourceZoom of [5, 24.9]) {
    const restored = await app.prepareProject({
      ...snapshot, kaleidoscope: { ...snapshot.kaleidoscope, sourceZoom },
    });
    assert.equal(restored.kaleidoscope.sourceZoom, 25);
    assert.equal(restored.sourceZoomClamped, true);
  }
  const minimum = await app.prepareProject({
    ...snapshot, kaleidoscope: { ...snapshot.kaleidoscope, sourceZoom: 25 },
  });
  assert.equal(minimum.kaleidoscope.sourceZoom, 25);
  assert.equal(minimum.sourceZoomClamped, undefined);
  assert.throws(() => context.validateKaleidoscope({ ...snapshot.kaleidoscope, sourceZoom: 24 }), /Invalid Kaleidoscope/);
  for (const change of [
    { segments: 1 }, { segments: 33 }, { segments: 3.5 }, { mirror: 'true' }, { flipX: 1 }, { flipY: null },
    { rotation: 181 }, { sourceRotation: NaN }, { sourceZoom: 4 }, { panX: 1.1 }, { extra: 1 },
    { twirl: 361 }, { ringShift: -101 }, { ringShrink: -1 }, { ringShrink: 101 }, { rings: 1 }, { rings: 4.5 },
  ]) {
    await assert.rejects(app.prepareProject({ ...snapshot, kaleidoscope: { ...snapshot.kaleidoscope, ...change } }), /Invalid Kaleidoscope/);
  }
  await assert.rejects(app.prepareProject({ ...snapshot, kaleidoscope: undefined }), /Invalid Kaleidoscope/);
  await assert.rejects(app.prepareProject({ ...snapshot, images: [...snapshot.images, ...snapshot.images] }), /exactly one/);
  await assert.rejects(app.prepareProject({ ...snapshot, images: [{ ...snapshot.images[0], zoom: 150 }] }), /framing/);
  await assert.rejects(app.prepareProject({ ...snapshot, mode: 'collage' }), /Unsupported collage/);
});

test('Kaleidoscope flips are independent, undoable and preserved in projects and recovery', async () => {
  const { app, context, element } = createHistoryApp();
  await app.recoveryReady;
  app.patternControls.sync = () => {};
  app.collage.mode = 'kaleidoscope';
  app.collage.kaleidoscope = context.defaultKaleidoscope();
  app.historyBaseline = app.getHistorySnapshot();
  app.startRecoveryDocument();
  element('pattern-flip-x').click();
  element('pattern-flip-y').click();
  assert.equal(app.collage.kaleidoscope.flipX, true);
  assert.equal(app.collage.kaleidoscope.flipY, true);
  assert.equal(app.collage.kaleidoscope.mirror, true);
  assert.equal(app.historyUndo.length, 2);
  await app.flushRecovery();
  assert.equal(app.recovery.saved.project.collage.kaleidoscope.flipX, true);
  assert.equal(app.recovery.saved.project.collage.kaleidoscope.flipY, true);
  await app.undo();
  assert.equal(app.collage.kaleidoscope.flipX, true);
  assert.equal(app.collage.kaleidoscope.flipY, false);
  await app.redo();
  assert.equal(app.collage.kaleidoscope.flipY, true);
  app.saveProject();
  const saved = JSON.parse(await context.downloadedBlob.text());
  assert.equal(saved.collage.kaleidoscope.flipX, true);
  assert.equal(saved.collage.kaleidoscope.flipY, true);
});

test('Kaleidoscope framing arrow keys follow screen direction after rotation and flips', async () => {
  const { app, context, element } = createHistoryApp();
  await app.recoveryReady;
  app.patternControls.sync = () => {};
  app.collage.mode = 'kaleidoscope';
  app.collage.kaleidoscope = { ...context.defaultKaleidoscope(), flipX: true, flipY: true, sourceRotation: 90 };
  app.collage.patternTexture = { width: 400, height: 300 };
  app.historyBaseline = app.getHistorySnapshot();
  const event = { key: 'ArrowRight', preventDefault() {}, stopPropagation() {} };
  element('source-pad').listeners.keydown(event);
  assert.ok(Math.abs(app.collage.kaleidoscope.panX) < 1e-10);
  assert.ok(Math.abs(app.collage.kaleidoscope.panY - 0.01) < 1e-10);
  assert.equal(app.historyUndo.length, 1);
});

test('Kaleidoscope color controls edit the source without an image selection', async () => {
  const { app, context, element } = createHistoryApp();
  await app.recoveryReady;
  app.collage.mode = 'kaleidoscope';
  app.collage.kaleidoscope = context.defaultKaleidoscope();
  app.collage.selectedImageIndex = null;
  app.historyBaseline = app.getHistorySnapshot();
  app.setupEditorListeners();
  app.beginHistoryTransaction('adj-brightness');
  element('adj-brightness').listeners.input({ target: { value: '55' } });
  app.commitHistoryTransaction('adj-brightness');
  assert.equal(app.collage.images[0].brightness, 55);
  assert.equal(app.historyUndo.length, 1);
  await app.undo();
  assert.equal(app.collage.images[0].brightness, 30);
  await app.redo();
  assert.equal(app.collage.images[0].brightness, 55);
  element('reset-adjustments').click();
  assert.equal(app.collage.images[0].brightness, 0);
  assert.equal(app.collage.images[0].opacity, 100);
});

test('Kaleidoscope edits, resets and cancellation retain one source and exact history and recovery', async () => {
  const { app, context } = createHistoryApp();
  await app.recoveryReady;
  app.patternControls.sync = () => {};
  app.collage.mode = 'kaleidoscope';
  app.collage.kaleidoscope = context.defaultKaleidoscope();
  app.historyBaseline = app.getHistorySnapshot();
  app.startRecoveryDocument();
  await app.flushRecovery();
  app.patternControls.edit({ segments: 12, mirror: false, rotation: 25 }, true);
  assert.equal(app.historyUndo.length, 1);
  await app.flushRecovery();
  assert.equal(app.recovery.saved.project.collage.images.length, 1);
  assert.equal(app.recovery.saved.project.collage.mode, 'kaleidoscope');
  assert.equal(app.recovery.saved.project.collage.kaleidoscope.segments, 12);
  await app.undo();
  assert.equal(app.collage.kaleidoscope.segments, 8);
  await app.redo();
  assert.equal(app.collage.kaleidoscope.rotation, 25);
  await app.flushRecovery();
  app.beginHistoryTransaction('source-zoom');
  app.patternControls.edit({ sourceZoom: 175, panX: 0.6 });
  assert.equal(app.recoveryPending, null);
  app.cancelHistoryTransaction('source-zoom');
  assert.equal(app.collage.kaleidoscope.sourceZoom, 100);
  assert.equal(app.collage.kaleidoscope.panX, 0);
  assert.equal(app.collage.kaleidoscope.rotation, 25);
  app.saveProject();
  const saved = JSON.parse(await context.downloadedBlob.text());
  assert.equal(saved.collage.images.length, 1);
  assert.equal(saved.collage.kaleidoscope.segments, 12);
});

test('Kaleidoscope Open accepts batches and replaces its source from the first selected image', async () => {
  const { app, context, element } = createHistoryApp();
  await app.recoveryReady;
  app.currentView = 'editor';
  app.collage.mode = 'kaleidoscope';
  app.transform.finish = () => true;
  app.closeSidePanes = () => {};
  app.openFiles();
  assert.equal(element('open-file-input').multiple, true);
  app.collage.kaleidoscope = { ...context.defaultKaleidoscope(), segments: 6, panX: 0.25, flipX: true };
  app.collage.projectVersion = 0;
  app.collage.hideFloatingMenu = () => {};
  app.transform.finish = () => true;
  Object.assign(app.collage.images[0], { src: 'old', rotation: 0, zoom: 100 });
  app.patternControls.sync = () => {};
  app.readFileAsDataUrl = async file => file.name;
  context.CollageCanvas.createImageData = async src => ({ ...app.collage.images[0], src, img: {} });
  app.historyBaseline = app.getHistorySnapshot();
  app.startRecoveryDocument();
  const documentId = app.recoveryDocumentId;
  const files = [
    { type: 'image/png', name: 'source.png' },
    { type: 'image/png', name: 'unused.png' },
  ];
  app.importFiles(files);
  assert.equal(app.pendingDroppedFiles.length, 2);
  assert.equal(element('drop-confirm').hidden, true);
  assert.equal(element('drop-new').querySelector('strong').textContent, 'Create new Collage');
  assert.equal(element('drop-kaleidoscope').querySelector('strong').textContent, 'Replace current Kaleidoscope source');
  assert.equal(element('drop-kaleidoscope-impact').textContent, 'Keeps pattern');
  assert.match(element('drop-new').querySelector('small').textContent, /2 selected images/);
  assert.match(element('drop-kaleidoscope-detail').textContent, /first selected image/i);
  await element('drop-kaleidoscope').listeners.click();
  assert.equal(app.collage.images.length, 1);
  assert.equal(app.collage.images[0].src, 'source.png');
  assert.equal(app.collage.images[0].brightness, 30);
  assert.equal(app.collage.kaleidoscope.panX, 0.25);
  assert.equal(app.collage.kaleidoscope.segments, 6);
  assert.equal(app.collage.kaleidoscope.flipX, true);
  assert.equal(app.historyUndo.length, 1);
  assert.equal(app.recoveryDocumentId, documentId);
  await app.undo();
  assert.equal(app.collage.images[0].src, 'old');
});

test('active projects can switch modes from a multi-image import', async () => {
  const { app, context, element } = createHistoryApp();
  app.currentView = 'editor';
  app.collage.mode = 'collage';
  app.collage.projectVersion = 0;
  app.collage.hideFloatingMenu = () => {};
  app.transform.finish = () => true;
  app.readFileAsDataUrl = async file => file.name;
  context.CollageCanvas.createImageData = async src => ({ src, img: {} });
  app.applyPreparedProject = project => Object.assign(app.collage, project);
  app.getHistorySnapshot = () => ({});
  app.updateHistoryButtons = () => {};
  app.startRecoveryDocument = () => {};

  const files = [
    { type: 'image/png', name: 'first.png' },
    { type: 'image/png', name: 'second.png' },
  ];
  app.importFiles(files);
  assert.equal(element('drop-confirm').hidden, false);
  assert.equal(element('drop-new').querySelector('strong').textContent, 'Create new Collage');
  assert.equal(element('drop-kaleidoscope').querySelector('strong').textContent, 'Create new Kaleidoscope');
  assert.equal(element('drop-kaleidoscope-impact').textContent, 'Replaces current');
  assert.match(element('drop-kaleidoscope-detail').textContent, /first selected image/i);
  await element('drop-kaleidoscope').listeners.click();
  assert.equal(app.collage.mode, 'kaleidoscope');
  assert.deepEqual(Array.from(app.collage.images, image => image.src), ['first.png']);

  app.importFiles(files);
  assert.equal(element('drop-confirm').hidden, true);
  assert.equal(element('drop-kaleidoscope').querySelector('strong').textContent, 'Replace current Kaleidoscope source');
  await element('drop-new').listeners.click();
  assert.equal(app.collage.mode, 'collage');
  assert.deepEqual(Array.from(app.collage.images, image => image.src), ['first.png', 'second.png']);
});

test('arrangement initialization follows the recovered image count and recognizes saved presets', async () => {
  const model = vm.createContext({});
  for (const name of ['grid', 'layouts', 'separator-geometry']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, `../src/js/${name}.js`), 'utf8'), model);
  }
  const { layouts, getLayout } = vm.runInContext('({ layouts: LAYOUTS, getLayout })', model);
  for (const [count, style] of [[2, 'golden'], [5, 'diamond'], [20, 'balanced']]) {
    let finishRead;
    const recoveryStore = {
      read: () => new Promise(resolve => { finishRead = resolve; }),
      async claim() {},
    };
    const { app, context, element } = createHistoryApp({ recoveryStore });
    context.LAYOUTS = layouts;
    app.commitActiveEdit = () => true;
    app.syncSidePaneLayout = () => {};
    app.collage.hideFloatingMenu = () => {};
    element('shuffle-layout').checked = true;
    app.showArrangementPane();
    assert.equal(element('arrangement-grid').dataset.empty, 'true');
    app.closeArrangementPane(false);
    const presetId = `preset_${count}_${style}`;
    const snapshot = app.getHistorySnapshot();
    snapshot.images = Array.from({ length: count }, () => ({ ...snapshot.images[0] }));
    snapshot.layout = getLayout(presetId, 1920, 1080);
    finishRead({ project: app.projectEnvelope(snapshot), documentId: 'recovered' });
    await app.recoveryReady;
    assert.notEqual(app.recoveryState, 'error');
    app.showArrangementPane();
    const markup = element('arrangement-grid').innerHTML;
    assert.equal(element('arrangement-grid').dataset.empty, 'false');
    assert.doesNotMatch(markup, /<small>/);
    const ids = [...markup.matchAll(/data-layout="([^"]+)"/g)].map(match => match[1]);
    assert.ok(ids.length > 0);
    assert.ok(ids.every(id => layouts[id].count === count));
    assert.equal((markup.match(/aria-pressed="true"/g) || []).length, 1);
    assert.match(markup, new RegExp(`data-layout="${presetId}"[^>]+aria-pressed="true"`));
    assert.equal(element('arrangement-random').disabled, false);
    assert.equal(element('arrangement-reset').disabled, false);
    assert.equal(app.historyUndo.length, 0);
  }
});

test('arrangement refresh updates the active preset without rebuilding same-count cards', async () => {
  const { app, context, element, document } = createHistoryApp();
  await app.recoveryReady;
  const model = vm.createContext({});
  for (const name of ['grid', 'layouts', 'separator-geometry']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, `../src/js/${name}.js`), 'utf8'), model);
  }
  const { layouts, getLayout } = vm.runInContext('({ layouts: LAYOUTS, getLayout })', model);
  context.LAYOUTS = layouts;
  app.collage.images = [{}, {}, {}];
  app.collage.layout = getLayout('preset_3_cover');
  app.updateArrangementPane();
  const markup = element('arrangement-grid').innerHTML;
  const cards = Object.values(layouts).filter(layout => layout.count === 3).map(layout => {
    const card = element(layout.id);
    card.dataset = { layout: layout.id };
    return card;
  });
  const querySelectorAll = document.querySelectorAll;
  document.querySelectorAll = selector => selector === '#arrangement-grid .layout-item'
    ? cards : querySelectorAll(selector);
  app.collage.layout = getLayout('preset_3_trio');
  app.updateArrangementPane();
  assert.equal(element('arrangement-grid').innerHTML, markup);
  assert.equal(cards.filter(card => card.getAttribute('aria-pressed') === 'true').length, 1);
  assert.equal(element('preset_3_trio').getAttribute('aria-pressed'), 'true');
  app.collage.images.push({}, {});
  app.updateArrangementPane();
  const ids = [...element('arrangement-grid').innerHTML.matchAll(/data-layout="([^"]+)"/g)].map(match => match[1]);
  assert.ok(ids.length > 0 && ids.every(id => layouts[id].count === 5));
  assert.doesNotMatch(element('arrangement-grid').innerHTML, /aria-pressed="true"/);
});

for (const randomizeStyling of [false, true]) {
test(`random arrangement ${randomizeStyling ? 'with styling ' : ''}is one undo step and persists in projects and recovery`, async () => {
  const { app, context, element } = createHistoryApp();
  await app.recoveryReady;
  const model = vm.createContext({});
  for (const name of ['grid', 'layouts', 'separator-geometry', 'canvas']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, `../src/js/${name}.js`), 'utf8'), model);
  }
  const randomize = vm.runInContext('CollageCanvas.prototype.randomizeArrangement', model);
  app.collage.images.push({ ...app.collage.images[0], flip: { x: -1, y: 1 } });
  app.collage.canvasElement = element('canvas');
  app.collage.canvasElement.width = 1200;
  app.collage.canvasElement.height = 1200;
  app.collage.hideFloatingMenu = () => {};
  Object.assign(app.collage.settings, { outerRoundness: 0, cornerRadius: 0 });
  app.collage.randomizeArrangement = function (random, styling) { randomize.call(this, () => 0.2, styling); };
  element('shuffle-styling').checked = randomizeStyling;
  element('shuffle-layout').checked = true;
  app.syncSpacingControls = () => {};
  context.SliderControls = { setValue() {} };
  app.commitActiveEdit = () => true;
  app.historyBaseline = app.getHistorySnapshot();
  const original = JSON.stringify(app.collage.layout);
  const originalSettings = JSON.stringify(app.collage.settings);
  app.startRecoveryDocument();
  app.applyRandomArrangement();
  assert.equal(app.historyUndo.length, 1);
  assert.equal(element('arrangement-random-label').textContent, 'Shuffle again');
  assert.equal(app.collage.layout.id, 'mesh');
  assert.ok(app.collage.layout.faces.some(face => face.points.some((point, index) => {
    const next = face.points[(index + 1) % face.points.length];
    return Math.abs(point.x - next.x) > 1e-6 && Math.abs(point.y - next.y) > 1e-6;
  })));
  const generated = JSON.stringify(app.collage.layout);
  const generatedSettings = JSON.stringify(app.collage.settings);
  if (randomizeStyling) {
    assert.notEqual(generatedSettings, originalSettings);
    assert.equal(app.collage.settings.borderWidth, app.collage.settings.imageGap);
    assert.equal(app.collage.settings.linkSpacing, true);
  } else assert.equal(generatedSettings, originalSettings);
  app.collage.randomizeArrangement = () => { throw new Error('History must not regenerate'); };
  await app.undo();
  assert.equal(JSON.stringify(app.collage.layout), original);
  assert.equal(JSON.stringify(app.collage.settings), originalSettings);
  await app.redo();
  assert.equal(JSON.stringify(app.collage.layout), generated);
  assert.equal(JSON.stringify(app.collage.settings), generatedSettings);
  app.updateArrangementPane();
  assert.equal(element('arrangement-random-label').textContent, 'Shuffle again');
  app.saveProject();
  assert.equal(JSON.stringify(JSON.parse(await context.downloadedBlob.text()).collage.layout), generated);
  await app.flushRecovery();
  assert.equal(JSON.stringify(app.recovery.saved.project.collage.layout), generated);
  assert.equal(JSON.stringify(app.recovery.saved.project.collage.settings), generatedSettings);
  app.collage.images = [];
  app.updateArrangementPane();
  assert.equal(element('arrangement-random').disabled, true);
  assert.match(element('arrangement-random-hint').textContent, /Add images/);
});
}

test('all-images color scope copies absolute values and groups bulk reset, Undo and recovery', async () => {
  const { app, element } = createColorHistoryApp();
  await app.recoveryReady;
  app.startRecoveryDocument();
  const transforms = () => JSON.stringify(app.collage.images.map(({ rotation, zoom, panX, panY, flip }) =>
    ({ rotation, zoom, panX, panY, flip })));
  const originalTransforms = transforms();
  const checkbox = element('color-all-images');
  checkbox.checked = true;
  checkbox.listeners.change({ target: checkbox });
  assert.equal(app.historyUndo.length, 1);
  for (const image of app.collage.images) {
    assert.equal(image.brightness, 30);
    assert.equal(image.opacity, 60);
  }
  assert.equal(transforms(), originalTransforms);
  await app.undo();
  assert.equal(app.collage.colorScope.allImages, false);
  assert.equal(app.collage.images[1].brightness, -15);
  await app.redo();
  assert.equal(app.collage.colorScope.allImages, true);
  app.beginHistoryTransaction('adj-brightness');
  for (const value of [40, 80]) {
    element('adj-brightness').value = value;
    element('adj-brightness').listeners.input({ target: element('adj-brightness') });
  }
  app.commitHistoryTransaction('adj-brightness');
  assert.equal(app.historyUndo.length, 2);
  assert.equal(app.collage.colorScope.values.brightness, 80);
  assert.equal(app.collage.images[1].brightness, 80);
  element('reset-adjustments').click();
  assert.equal(app.historyUndo.length, 3);
  assert.equal(app.collage.images[1].brightness, 0);
  assert.equal(app.collage.images[1].opacity, 100);
  await app.undo();
  assert.equal(app.collage.images[1].brightness, 80);
  assert.equal(app.collage.colorScope.values.opacity, 60);
  assert.equal(transforms(), originalTransforms);
  await app.flushRecovery();
  assert.equal(app.recovery.saved.project.collage.colorScope.allImages, true);
  assert.equal(app.recovery.saved.project.collage.colorScope.values.brightness, 80);
});

test('cancelled bulk sliders restore canonical values; disabling color scope keeps values and independent editing', () => {
  const { app, element } = createColorHistoryApp();
  app.collage.setColorScope(true, 0);
  app.beginHistoryTransaction('adj-opacity');
  app.collage.updateImage(0, 'opacity', 0);
  app.cancelHistoryTransaction('adj-opacity');
  assert.equal(app.collage.colorScope.values.opacity, 60);
  assert.equal(app.collage.images[1].opacity, 60);
  element('color-all-images').checked = false;
  element('color-all-images').listeners.change({ target: element('color-all-images') });
  assert.equal(app.collage.images[1].brightness, 30);
  app.collage.updateImage(0, 'brightness', -20);
  assert.equal(app.collage.images[1].brightness, 30);
  app.collage.images = [];
  app.syncColorScopeControls();
  assert.equal(element('color-all-images').disabled, true);
  assert.match(element('color-scope-hint').textContent, /Add an image/);
  assert.equal(element('reset-adjustments').getAttribute('aria-label'), 'Reset color adjustments for this image');
});

test('color scope projects validate consistency and normalize legacy colors', async () => {
  const { app, context } = createApp();
  const project = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/v1-rectangular.kollageen'), 'utf8')).collage;
  const legacy = await app.prepareProject(project);
  assert.equal(legacy.colorScope.allImages, true);
  assert.ok(legacy.images.every(image =>
    ['brightness', 'contrast', 'saturation', 'opacity'].every(property =>
      image[property] === legacy.images[0][property])));
  const different = await app.prepareProject({
    ...project,
    images: project.images.map((image, index) => ({ ...image, brightness: index ? 20 : -20 })),
  });
  assert.ok(different.images.every(image => image.brightness === 0));
  const values = Object.fromEntries(['brightness', 'contrast', 'saturation', 'opacity']
    .map(property => [property, legacy.images[0][property]]));
  const global = {
    ...project, colorScope: { allImages: true, values },
    images: project.images.map(image => ({ ...image, ...values })),
  };
  const prepared = await app.prepareProject(global);
  assert.equal(prepared.colorScope.allImages, true);
  assert.equal(prepared.images[1].opacity, values.opacity);
  app.collage = { images: global.images, getCollageData: () => global };
  app.saveProject();
  const downloaded = JSON.parse(await context.downloadedBlob.text());
  const reopened = await app.prepareProject(app.projectDocument(downloaded));
  assert.equal(reopened.colorScope.allImages, true);
  assert.equal(reopened.colorScope.values.opacity, values.opacity);
  for (const colorScope of [
    null, { allImages: 'true', values },
    { allImages: true, values: { ...values, opacity: -1 } },
    { allImages: true, values: { ...values, rotation: 90 } },
  ]) {
    await assert.rejects(app.prepareProject({ ...global, colorScope }), /Invalid global color/);
  }
  await assert.rejects(app.prepareProject({
    ...global, images: [{ ...global.images[0], opacity: values.opacity === 0 ? 100 : 0 }, global.images[1]],
  }), /do not match/);
  const migrated = app.projectDocument({ format: 'kollageen-project', version: 1, collage: global });
  assert.equal(migrated.colorScope.allImages, false);
});

test('hue and sharpness participate in color editing, reset and undo', async () => {
  const { app, element } = createColorHistoryApp();
  await app.recoveryReady;
  app.collage.setColorScope(true, 0);
  app.beginHistoryTransaction('adj-hue');
  element('adj-hue').listeners.input({ target: { value: '120' } });
  app.commitHistoryTransaction('adj-hue');
  app.beginHistoryTransaction('adj-sharpness');
  element('adj-sharpness').listeners.input({ target: { value: '65' } });
  app.commitHistoryTransaction('adj-sharpness');
  assert.ok(app.collage.images.every(image => image.hue === 120 && image.sharpness === 65));
  element('reset-adjustments').click();
  assert.ok(app.collage.images.every(image => image.hue === 0 && image.sharpness === 0));
  await app.undo();
  assert.ok(app.collage.images.every(image => image.hue === 120 && image.sharpness === 65));
});

test('projects preserve hue and sharpness and migrate older color scopes', async () => {
  const { app } = createApp();
  const project = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/v1-rectangular.kollageen'), 'utf8')).collage;
  const legacy = await app.prepareProject(project);
  assert.equal(legacy.images[0].hue, 0);
  assert.equal(legacy.colorScope.values.sharpness, 0);
  const values = { ...legacy.colorScope.values, hue: -135, sharpness: 75 };
  const updated = {
    ...project, colorScope: { allImages: true, values },
    images: project.images.map(image => ({ ...image, ...values })),
  };
  const prepared = await app.prepareProject(updated);
  assert.equal(prepared.images[0].hue, -135);
  assert.equal(prepared.colorScope.values.sharpness, 75);
  for (const changes of [{ hue: 181 }, { sharpness: -1 }, { sharpness: 101 }]) {
    await assert.rejects(app.prepareProject({ ...updated, colorScope: { allImages: true, values: { ...values, ...changes } } }), /Invalid global color/);
    await assert.rejects(app.prepareProject({ ...updated, images: [{ ...updated.images[0], ...changes }, ...updated.images.slice(1)] }), /Invalid image adjustments/);
  }
});

test('Compose reset restores kaleidoscope pattern and shuffleable style as one undo step', async () => {
  const { app, context } = createHistoryApp();
  await app.recoveryReady;
  app.commitActiveEdit = () => true;
  app.updateArrangementPane = () => {};
  app.collage.mode = 'kaleidoscope';
  app.collage.kaleidoscope = { ...context.defaultKaleidoscope(), segments: 12, twirl: 90 };
  Object.assign(app.collage.settings, {
    borderWidth: 3, imageGap: 3, linkSpacing: true, outerRoundness: 65, cornerRadius: 12,
  });
  context.defaultCollageSettings = () => ({
    borderWidth: 15, imageGap: 15, linkSpacing: true, outerRoundness: 0, cornerRadius: 0,
  });
  app.historyBaseline = app.getHistorySnapshot();
  app.resetShuffle();
  assert.equal(app.historyUndo.length, 1);
  assert.equal(app.collage.kaleidoscope.segments, 8);
  assert.equal(app.collage.kaleidoscope.twirl, 0);
  assert.equal(app.collage.settings.borderWidth, 15);
  assert.equal(app.collage.settings.imageGap, 0);
  assert.equal(app.collage.settings.linkSpacing, true);
  assert.equal(app.collage.settings.cornerRadius, 0);
  assert.equal(app.collage.images[0].brightness, 30);
  await app.undo();
  assert.equal(app.collage.kaleidoscope.segments, 12);
  assert.equal(app.collage.settings.cornerRadius, 12);
});

test('opening images or a project from landing starts local recovery without selecting a layout', async () => {
  for (const entry of ['images-open', 'project-open']) {
    const { app } = createHistoryApp();
    await app.recoveryReady;
    app.goToEditor(entry);
    await app.flushRecovery();
    assert.equal(app.recoveryDocumentActive, true);
    assert.equal(app.recovery.saved.project.collage.images.length, 1);
  }
});

test('local recovery captures completed edits, not later Crop or slider previews', async () => {
  const { app } = createHistoryApp();
  await app.recoveryReady;
  app.startRecoveryDocument();
  await app.flushRecovery();
  app.collage.settings.borderWidth = 25;
  app.recordHistoryChange();
  app.transform.active = true;
  app.collage.images[0].zoom = 300;
  app.recordHistoryChange();
  await app.flushRecovery();
  assert.equal(app.recovery.saved.project.collage.settings.borderWidth, 25);
  assert.equal(app.recovery.saved.project.collage.images[0].zoom, 150);
  app.collage.images[0].zoom = 150;
  app.transform.active = false;
  app.beginHistoryTransaction('border-width');
  app.collage.settings.borderWidth = 45;
  app.collage.onChange();
  assert.equal(app.recoveryPending, null);
  app.commitHistoryTransaction('border-width');
  await app.flushRecovery();
  assert.equal(app.recovery.saved.project.collage.settings.borderWidth, 45);
  await app.undo();
  await app.flushRecovery();
  assert.equal(app.recovery.saved.project.collage.settings.borderWidth, 25);
  await app.redo();
  await app.flushRecovery();
  assert.equal(app.recovery.saved.project.collage.settings.borderWidth, 45);
});

test('a queued local checkpoint cannot claim newer edits are preserved or reorder their writes', async () => {
  const { app } = createHistoryApp();
  await app.recoveryReady;
  app.startRecoveryDocument();
  let release, entered, secondEntered;
  const writing = new Promise(resolve => { entered = resolve; });
  const secondWriting = new Promise(resolve => { secondEntered = resolve; });
  const writes = [];
  app.recovery.write = async project => {
    writes.push(project.collage.settings.borderWidth);
    entered();
    if (writes.length === 2) secondEntered();
    await new Promise(resolve => { release = resolve; });
    return Date.now();
  };
  const first = app.flushRecovery();
  await writing;
  app.collage.settings.borderWidth = 80;
  app.recordHistoryChange();
  release();
  await first;
  assert.equal(app.recoveryState, 'saving');
  const second = app.flushRecovery();
  await secondWriting;
  release();
  await second;
  assert.deepEqual(writes, [15, 80]);
  assert.equal(app.recoveryState, 'preserved');
});

test('failed local preservation retains the previous copy and retries the latest completed state', async () => {
  const { app, element } = createHistoryApp();
  await app.recoveryReady;
  app.startRecoveryDocument();
  await app.flushRecovery();
  const previous = app.recovery.saved;
  const write = app.recovery.write;
  app.recovery.write = async () => { throw new Error('Quota exhausted'); };
  app.collage.settings.borderWidth = 65;
  app.recordHistoryChange();
  await app.flushRecovery();
  assert.equal(app.recovery.saved, previous);
  assert.equal(app.recoveryState, 'error');
  assert.match(element('view-recovery-detail').textContent, /Last complete copy/);
  app.collage.settings.borderWidth = 75;
  app.recordHistoryChange();
  app.recovery.write = write;
  await app.retryRecovery();
  assert.equal(app.recovery.saved.project.collage.settings.borderWidth, 75);
  assert.equal(app.recoveryState, 'preserved');
});

test('forgetting local recovery requires confirmation and only the next completed edit recreates it', async () => {
  const { app, context, element, document } = createHistoryApp();
  await app.recoveryReady;
  app.startRecoveryDocument();
  await app.flushRecovery();
  context.localStorage.setItem('theme', 'dark');
  const images = app.collage.images;
  element('view-panel').hidden = false;
  element('view-recovery-forget').click();
  assert.equal(app.recoveryAction, 'forget');
  assert.equal(element('view-panel').hidden, true);
  app.closeRecoveryConfirmation();
  assert.equal(document.activeElement, element('view-btn'));
  assert.ok(app.recovery.saved);
  app.requestRecoveryAction('forget');
  await app.confirmRecoveryAction();
  assert.equal(app.recovery.saved, null);
  assert.equal(app.recoveryState, 'forgotten');
  assert.equal(app.collage.images, images);
  assert.equal(context.localStorage.getItem('theme'), 'dark');
  app.saveProject();
  await app.flushRecovery();
  assert.equal(app.recovery.saved, null);
  app.collage.settings.borderWidth = 55;
  app.recordHistoryChange();
  await app.flushRecovery();
  assert.equal(app.recovery.saved.project.collage.settings.borderWidth, 55);
});

test('forget waits for an in-flight checkpoint and does not recreate it afterward', async () => {
  const { app } = createHistoryApp();
  await app.recoveryReady;
  app.startRecoveryDocument();
  let release, entered;
  const writing = new Promise(resolve => { entered = resolve; });
  app.recovery.write = async project => {
    entered();
    await new Promise(resolve => { release = resolve; });
    app.recovery.saved = project;
    return Date.now();
  };
  const checkpoint = app.flushRecovery();
  await writing;
  app.requestRecoveryAction('forget');
  const forget = app.confirmRecoveryAction();
  release();
  await checkpoint;
  await forget;
  await app.flushRecovery();
  assert.equal(app.recovery.saved, null);
  assert.equal(app.recoveryPending, null);
  assert.equal(app.recoveryState, 'forgotten');
});

test('startup recovery shows reading and restoration feedback until preserved work is ready', async () => {
  let finishRead;
  let finishPrepare;
  const recoveryStore = {
    read: () => new Promise(resolve => { finishRead = resolve; }),
    async claim() { this.owned = true; },
  };
  const { app, element } = createHistoryApp({ recoveryStore });
  app.prepareProject = () => new Promise(resolve => { finishPrepare = resolve; });
  assert.equal(element('import-progress').hidden, false);
  assert.equal(element('import-progress-label').textContent, 'Checking for a preserved collage');
  assert.equal(element('landing').inert, true);
  assert.equal(element('editor').inert, true);
  assert.equal(element('import-progress-cancel').hidden, false);
  assert.equal(app.activeImportProgress.cancelled, undefined);
  const checkpoint = {
    project: app.projectEnvelope(app.getHistorySnapshot()), documentId: 'preserved-document', savedAt: 100,
  };
  finishRead(checkpoint);
  await new Promise(setImmediate);
  assert.equal(element('import-progress').hidden, false);
  assert.equal(element('import-progress-label').textContent, 'Restoring preserved collage');
  finishPrepare(checkpoint.project.collage);
  await app.recoveryReady;
  assert.equal(element('import-progress').hidden, true);
  assert.equal(element('landing').inert, false);
  assert.equal(element('editor').inert, false);
  assert.equal(app.currentView, 'editor');
  assert.equal(app.recoveryState, 'preserved');
  assert.equal(app.recoveryDocumentId, 'preserved-document');
});

test('loading blocks background clicks, shortcuts, paste and drops while trapping focus', async () => {
  let finishRead;
  const { app, element, document } = createApp({
    recoveryStore: { read: () => new Promise(resolve => { finishRead = resolve; }) },
  });
  for (const [type, key] of [['pointerdown'], ['click'], ['keydown', 'g'], ['paste'], ['dragover'], ['drop']]) {
    const event = {
      target: element('landing-upload-btn'), key, dataTransfer: {},
      preventDefault() { this.prevented = true; },
      stopImmediatePropagation() { this.stopped = true; },
    };
    document.listeners[type][0].callback(event);
    assert.equal(event.stopped, true, type);
    if (type !== 'keydown') assert.equal(event.prevented, true, type);
    if (type === 'dragover') assert.equal(event.dataTransfer.dropEffect, 'none');
  }
  const tab = {
    key: 'Tab',
    preventDefault() { this.prevented = true; },
    stopImmediatePropagation() {},
  };
  document.listeners.keydown[0].callback(tab);
  assert.equal(tab.prevented, true);
  assert.equal(document.activeElement, element('import-progress-cancel'));
  const cancelClick = {
    target: element('import-progress-cancel'),
    preventDefault() { assert.fail('Cancel must remain clickable'); },
    stopImmediatePropagation() { assert.fail('Cancel must reach its handler'); },
  };
  document.listeners.click[0].callback(cancelClick);
  finishRead(null);
  await app.recoveryReady;
});

test('cancel and Escape unblock startup immediately without restoring or deleting the stored copy', async () => {
  for (const escape of [false, true]) {
    let finishRead;
    const { app, element, document } = createHistoryApp({
      recoveryStore: {
        read: () => new Promise(resolve => { finishRead = resolve; }),
        forget() { assert.fail('Cancellation must not delete recovery data'); },
        write() { assert.fail('Cancellation must not change recovery data'); },
      },
    });
    const checkpoint = { project: app.projectEnvelope(app.getHistorySnapshot()) };
    app.prepareProject = () => { assert.fail('Cancelled storage reads must not start decoding'); };
    app.applyPreparedProject = () => { assert.fail('Cancelled recovery must not replace work'); };
    if (escape) document.listeners.keydown[0].callback({
      key: 'Escape', preventDefault() {}, stopImmediatePropagation() {},
    });
    else element('import-progress-cancel').click();
    assert.equal(element('import-progress').hidden, true);
    assert.equal(element('landing').inert, false);
    assert.equal(element('editor').inert, false);
    assert.equal(app.recoveryState, 'cancelled');
    const next = app.beginImportProgress('Opening new images');
    finishRead(checkpoint);
    await app.recoveryReady;
    assert.equal(element('import-progress').hidden, false);
    assert.equal(element('import-progress-label').textContent, 'Opening new images');
    app.endImportProgress(next);
    assert.equal(element('landing').inert, false);
  }
});

test('cancelling image preparation finishes recovery without waiting for decoders or scheduling more sources', async () => {
  let finishRead;
  const { app, context, element } = createApp({
    recoveryStore: { read: () => new Promise(resolve => { finishRead = resolve; }) },
  });
  const releases = new Map();
  context.CollageCanvas.createImageData = src => new Promise(resolve => {
    releases.set(src, () => resolve({ src, img: {} }));
  });
  app.applyPreparedProject = () => { assert.fail('Cancelled decodes must not replace the document'); };
  finishRead({ project: app.projectEnvelope({
    settings: { canvasSize: 'web-1920x1080' }, layout: { id: 'grid_2x2' },
    images: ['YQ==', 'Yg==', 'Yw==', 'ZA=='].map(data => ({ src: `data:image/png;base64,${data}` })),
  }) });
  await new Promise(setImmediate);
  assert.equal(releases.size, 3);
  element('import-progress-cancel').click();
  await app.recoveryReady;
  assert.equal(element('import-progress').hidden, true);
  assert.equal(app.recoveryState, 'cancelled');
  for (const release of releases.values()) release();
  await new Promise(setImmediate);
  assert.equal(releases.size, 3);
  assert.equal(app.collage, null);
  assert.equal(app.recoveryState, 'cancelled');
});

test('startup without a preserved collage clears feedback and does not block the landing page', async () => {
  const { app, element } = createApp();
  await app.recoveryReady;
  assert.equal(element('import-progress').hidden, true);
  assert.equal(!!element('landing').inert, false);
  assert.equal(app.currentView, 'landing');
  assert.equal(app.recoveryState, 'empty');
});

test('startup times out a stalled read and ignores its late result, then can retry', async () => {
  const recoveryStore = {
    async read() { return null; },
    async claim() { this.owned = true; },
    async release() { this.owned = false; },
  };
  const { app, context, element } = createHistoryApp({ recoveryStore });
  await app.recoveryReady;
  const tick = toastClock(context);
  const original = app.collage.images;
  let finishRead;
  app.recovery.read = () => new Promise(resolve => { finishRead = resolve; });
  app.recoveryReady = app.loadState();
  const checkpoint = { project: app.projectEnvelope(app.getHistorySnapshot()) };
  tick(60000);
  await app.recoveryReady;
  assert.equal(element('import-progress').hidden, true);
  assert.equal(element('landing').inert, false);
  assert.equal(app.recoveryState, 'error');
  assert.equal(element('view-recovery-retry').hidden, false);
  finishRead(checkpoint);
  await new Promise(setImmediate);
  assert.equal(app.collage.images, original);
  assert.equal(app.recoveryState, 'error');
  app.recovery.read = async () => checkpoint;
  await app.retryRecovery();
  assert.equal(app.recoveryState, 'preserved');
  assert.equal(app.currentView, 'editor');
});

test('cancelling a stalled storage read settles recovery readiness before the read completes', async () => {
  const { app, element } = createApp({
    recoveryStore: { read: () => new Promise(() => {}) },
  });
  element('import-progress-cancel').click();
  await app.recoveryReady;
  assert.equal(app.recoveryState, 'cancelled');
  assert.equal(element('import-progress').hidden, true);
});

test('recovery storage bounds stalled opens and transactions and closes late connections', async () => {
  const context = vm.createContext({ crypto: require('node:crypto').webcrypto, structuredClone });
  const tick = toastClock(context);
  vm.runInContext(`${fs.readFileSync(path.join(__dirname, '../src/js/recovery.js'), 'utf8')}
    globalThis.Store = RecoveryStore;`, context);
  let request;
  const store = new context.Store({ indexedDB: { open() { request = {}; return request; } } });
  const opening = store.open();
  tick(15000);
  await assert.rejects(opening, /timed out/);
  let closed = false;
  request.result = { close() { closed = true; } };
  request.onsuccess();
  assert.equal(closed, true);
  assert.equal(store.db, undefined);
  assert.equal(store.opening, null);
  for (const method of ['read', 'change']) {
    let aborted = false;
    store.open = async () => ({
      transaction() {
        return {
          objectStore: () => ({ get: () => ({}) }),
          abort() { aborted = true; },
        };
      },
    });
    const pending = store[method](() => {});
    await new Promise(setImmediate);
    tick(15000);
    await assert.rejects(pending, /timed out/);
    assert.equal(aborted, true);
  }
});

test('an unreadable preserved image clears feedback and keeps the current document', async () => {
  let finishRead;
  const { app, element } = createHistoryApp({
    recoveryStore: { read: () => new Promise(resolve => { finishRead = resolve; }) },
  });
  const original = app.collage.images;
  app.prepareProject = async () => { throw new Error('Image decode failed'); };
  finishRead({ project: app.projectEnvelope(app.getHistorySnapshot()) });
  await app.recoveryReady;
  assert.equal(element('import-progress').hidden, true);
  assert.equal(app.collage.images, original);
  assert.equal(app.recoveryState, 'error');
  assert.equal(element('recovery-notice').hidden, false);
});

test('startup recovery cannot replace work or dismiss progress for files opened while its read is pending', async () => {
  let finishRead;
  const recoveryStore = { read: () => new Promise(resolve => { finishRead = resolve; }) };
  const { app, element } = createHistoryApp({ recoveryStore });
  let applied = false;
  app.applyPreparedProject = () => { applied = true; };
  app.prepareProject = () => { throw new Error('Stale recovery should not decode'); };
  let progress;
  app.importImages = () => { progress = app.beginImportProgress('Opening new images'); };
  app.importFiles([{ type: 'image/png', name: 'new.png' }]);
  finishRead({ project: app.projectEnvelope(app.getHistorySnapshot()) });
  await app.recoveryReady;
  assert.equal(applied, false);
  assert.notEqual(app.recoveryState, 'error');
  assert.equal(app.collage.images[0].zoom, 150);
  assert.equal(element('import-progress').hidden, false);
  assert.equal(element('import-progress-label').textContent, 'Opening new images');
  app.endImportProgress(progress);
});

test('recovery reads each shared source once and rejects missing originals without returning partial work', async () => {
  const context = vm.createContext({ crypto: require('node:crypto').webcrypto, structuredClone, setTimeout, clearTimeout });
  vm.runInContext(`${fs.readFileSync(path.join(__dirname, '../src/js/recovery.js'), 'utf8')}
    globalThis.Store = RecoveryStore;`, context);
  const checkpoint = {
    version: 1,
    project: { format: 'kollageen-project', version: 2, collage: {
      images: [{ sourceId: 'a', rotation: 15 }, { sourceId: 'a', rotation: 30 }, { sourceId: 'b', rotation: 45 }],
    } },
  };
  for (const missing of [false, true]) {
    const records = {
      state: new Map([['head', { revision: 7 }], ['checkpoint', checkpoint]]),
      sources: new Map(missing ? [['a', 'source-a']] : [['a', 'source-a'], ['b', 'source-b']]),
    };
    const reads = [];
    const store = new context.Store();
    store.open = async () => ({
      transaction() {
        const tx = {
          active: 0, aborted: false,
          abort() { this.aborted = true; queueMicrotask(() => this.onabort()); },
          objectStore(name) {
            return {
              get(key) {
                if (name === 'sources') reads.push(key);
                const request = {};
                tx.active++;
                queueMicrotask(() => {
                  if (tx.aborted) return;
                  request.result = records[name].get(key);
                  request.onsuccess();
                  if (--tx.active === 0) queueMicrotask(() => { if (!tx.aborted) tx.oncomplete(); });
                });
                return request;
              },
            };
          },
        };
        return tx;
      },
    });
    if (missing) await assert.rejects(store.read(), /original image is missing/);
    else {
      const restored = await store.read();
      assert.deepEqual(Array.from(restored.project.collage.images, image => image.src), ['source-a', 'source-a', 'source-b']);
      assert.deepEqual(Array.from(restored.project.collage.images, image => image.rotation), [15, 30, 45]);
      assert.equal(store.revision, 7);
      assert.equal(store.sources.size, 2);
    }
    assert.deepEqual(reads, ['a', 'b']);
    assert.equal(checkpoint.project.collage.images[0].sourceId, 'a');
    assert.equal(checkpoint.project.collage.images[0].src, undefined);
  }
});

test('a competing recovery writer requires confirmed takeover before replacing its copy', async () => {
  const { app, element } = createHistoryApp();
  await app.recoveryReady;
  app.startRecoveryDocument();
  await app.flushRecovery();
  const previous = app.recovery.saved;
  app.recovery.owned = false;
  app.recovery.claim = async takeover => {
    if (!takeover) {
      const error = new Error('Another writer');
      error.name = 'RecoveryConflictError';
      throw error;
    }
    app.recovery.owned = true;
  };
  app.collage.settings.borderWidth = 70;
  app.recordHistoryChange();
  await app.flushRecovery();
  assert.equal(app.recovery.saved, previous);
  assert.equal(app.recoveryConflict, true);
  assert.equal(element('view-recovery-takeover').hidden, false);
  app.requestRecoveryAction('takeover');
  app.closeRecoveryConfirmation();
  assert.equal(app.recovery.saved, previous);
  app.requestRecoveryAction('takeover');
  await app.confirmRecoveryAction();
  assert.equal(app.recovery.saved.project.collage.settings.borderWidth, 70);
  assert.equal(app.recoveryState, 'preserved');
});

test('returning from the page cache checks ownership without rewriting or recreating a forgotten copy', async () => {
  const { app } = createHistoryApp();
  await app.recoveryReady;
  app.startRecoveryDocument();
  await app.flushRecovery();
  let claims = 0;
  app.recovery.claim = async () => {
    claims++;
    const error = new Error('Another tab changed the copy');
    error.name = 'RecoveryConflictError';
    throw error;
  };
  await app.resumeRecoveryWriter();
  assert.equal(app.recoveryState, 'error');
  assert.equal(app.recoveryPending, null);
  app.recoveryBlocked = false;
  app.recoveryState = 'forgotten';
  await app.resumeRecoveryWriter();
  assert.equal(claims, 1);
  assert.equal(app.recoveryState, 'forgotten');
});

test('legacy recovery resumes automatically and removes the old copy only after a successful checkpoint', async () => {
  const project = { settings: { borderWidth: 42 }, layout: { id: 'grid_1x1' }, images: [] };
  const { app, context } = createHistoryApp({
    savedPreferences: { 'kollageen-project': JSON.stringify(project) },
  });
  await app.recoveryReady;
  assert.equal(app.currentView, 'editor');
  assert.equal(app.historyUndo.length, 0);
  assert.equal(app.collage.settings.borderWidth, 42);
  assert.ok(context.localStorage.getItem('kollageen-project'));
  await app.flushRecovery();
  assert.equal(context.localStorage.getItem('kollageen-project'), null);
  assert.equal(app.recovery.saved.project.collage.images.length, 0);
});

test('one slider transaction undoes and redoes both linked widths while previews remain uncommitted', async () => {
  const { app } = createHistoryApp();
  app.beginHistoryTransaction('border-width');
  for (const value of [20, 40, 70]) {
    Object.assign(app.collage.settings, { borderWidth: value, imageGap: value });
    app.collage.onChange();
  }
  assert.equal(app.historyUndo.length, 0);
  const committed = app.getCommittedDocumentSnapshot();
  assert.equal(committed.settings.borderWidth, 15);
  committed.settings.borderWidth = 99;
  assert.equal(app.historyBaseline.settings.borderWidth, 15);
  app.commitHistoryTransaction('border-width');
  assert.equal(app.historyUndo.length, 1);
  await app.undo();
  assert.equal(app.collage.settings.borderWidth, 15);
  assert.equal(app.collage.settings.imageGap, 15);
  await app.redo();
  assert.equal(app.collage.settings.borderWidth, 70);
  assert.equal(app.collage.settings.imageGap, 70);
});

test('cancelling a slider restores linked settings and image edits without clearing Redo', () => {
  const { app } = createHistoryApp();
  const before = app.getHistorySnapshot();
  app.historyRedo = [before];
  app.beginHistoryTransaction('crop-zoom');
  app.collage.images[0].zoom = 300;
  app.collage.images[0].panX = 0.3;
  app.collage.settings.borderWidth = app.collage.settings.imageGap = 60;
  app.cancelHistoryTransaction('crop-zoom');
  assert.equal(app.collage.images[0].zoom, 150);
  assert.equal(app.collage.images[0].panX, 0);
  assert.equal(app.collage.settings.imageGap, 15);
  assert.equal(app.historyUndo.length, 0);
  assert.equal(app.historyRedo.length, 1);
  assert.equal(app.restoringHistory, false);
});

test('a slider transaction restores its actual starting state after an older pane rollback', async () => {
  const { app } = createHistoryApp();
  app.collage.settings.borderWidth = 40;
  app.beginHistoryTransaction('border-width');
  app.collage.settings.borderWidth = 80;
  assert.equal(app.getCommittedDocumentSnapshot().settings.borderWidth, 40);
  app.commitHistoryTransaction('border-width');
  await app.undo();
  assert.equal(app.collage.settings.borderWidth, 40);
});

test('the color Reset button commits all four properties as one reversible edit', async () => {
  const { app, element } = createHistoryApp();
  app.setupEditorListeners();
  element('reset-adjustments').click();
  assert.deepEqual(['brightness', 'contrast', 'saturation', 'opacity'].map(key => app.collage.images[0][key]),
    [0, 0, 0, 100]);
  assert.equal(app.historyUndo.length, 1);
  await app.undo();
  assert.deepEqual(['brightness', 'contrast', 'saturation', 'opacity'].map(key => app.collage.images[0][key]),
    [30, -20, 40, 60]);
});

test('unfinished Crop and resize handle previews stay outside snapshots until completion', () => {
  for (const owner of ['transform', 'resize']) {
    const { app } = createHistoryApp();
    app[owner] = { active: true, drag: owner === 'resize' ? {} : null };
    app.collage.images[0].zoom = 250;
    app.collage.settings.borderWidth = 90;
    app.recordHistoryChange();
    assert.equal(app.historyUndo.length, 0);
    const snapshot = app.getCommittedDocumentSnapshot();
    assert.equal(snapshot.images[0].zoom, 150);
    assert.equal(snapshot.settings.borderWidth, 15);
    app[owner].active = false;
    app[owner].drag = null;
    app.recordHistoryChange();
    assert.equal(app.historyUndo.length, 1);
    assert.equal(app.getCommittedDocumentSnapshot().images[0].zoom, 250);
  }
});

test('failed history restoration preserves the document and both history stacks', async () => {
  const { app } = createHistoryApp();
  app.collage.images[0].zoom = 200;
  app.recordHistoryChange();
  app.prepareProject = async () => { throw new Error('Decode failed'); };
  await app.undo();
  assert.equal(app.collage.images[0].zoom, 200);
  assert.equal(app.historyUndo.length, 1);
  assert.equal(app.historyRedo.length, 0);
  assert.equal(app.restoringHistory, false);
});

test('version 1 baseline fixtures retain geometry, empty slots and independent edits through save and reopen', async () => {
  const { app, context, element } = createApp();
  for (const name of ['separator-geometry', 'layouts']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, `../src/js/${name}.js`), 'utf8'), context);
  }
  context.CANVAS_SIZE_PRESETS['insta-square'] = {};
  const canvasContext = vm.createContext({});
  const canvasSource = fs.readFileSync(path.join(__dirname, '../src/js/canvas.js'), 'utf8');
  const getCollageData = vm.runInContext(`${canvasSource}\nCollageCanvas.prototype.getCollageData;`, canvasContext);
  app.syncSettingsControls = () => {};
  for (const name of ['rectangular', 'custom', 'mesh', 'kaleidoscope-layout']) {
    const project = JSON.parse(fs.readFileSync(path.join(__dirname, `fixtures/v1-${name}.kollageen`), 'utf8'));
    const prepared = await app.prepareProject(project.collage);
    assert.equal(prepared.settings.showGrid, undefined, 'Legacy guides are not document settings');
    assert.equal(app.showGrid, false, 'Opening projects must retain the workspace preference');
    app.collage = {
      canvasElement: element('canvas'), settings: {}, images: [], layout: {},
      render() {}, getCollageData,
      setCanvasSize(settings) {
        this.settings = settings;
        this.canvasElement.width = settings.canvasSize === 'custom' ? settings.customWidth : 1920;
        this.canvasElement.height = settings.canvasSize === 'custom' ? settings.customHeight : 1080;
      },
    };
    app.applyPreparedProject(prepared);
    const before = JSON.parse(JSON.stringify(app.getHistorySnapshot()));
    app.saveProject();
    const saved = JSON.parse(await context.downloadedBlob.text());
    assert.equal(saved.collage.settings.showGrid, undefined);
    const reopened = await app.prepareProject(saved.collage);
    app.applyPreparedProject(reopened);
    assert.deepEqual(JSON.parse(JSON.stringify(app.getHistorySnapshot())), before, name);
    assert.equal(app.collage.images.length, project.collage.images.length);
    assert.equal(saved.version, 2);
  }
});

test('filters round-trip through projects, reject unknown looks and share scope only when images agree', async () => {
  const { app, context } = createHistoryApp();
  await app.recoveryReady;
  const image = { src: 'data:image/png;base64,AA==', filter: 'halftone', filterAmount: 40 };
  const base = app.getHistorySnapshot();
  const project = images => ({
    ...base, filterAll: true, settings: { canvasSize: 'web-1920x1080' }, layout: { id: 'grid_1x2' },
    images: images.map(values => ({ ...base.images[0], ...values })),
  });
  context.CollageCanvas.createImageData = async src => ({ src, img: {} });
  const prepare = value => context.KollageeApp.prototype.prepareProject.call(app, value);
  const shared = await prepare(project([image, image]));
  assert.equal(shared.filterAll, true);
  assert.deepEqual([shared.images[1].filter, shared.images[1].filterAmount], ['halftone', 40]);
  const mixed = await prepare(project([image, { src: image.src }]));
  assert.equal(mixed.filterAll, true);
  assert.equal('filter' in mixed.images[0], false);
  assert.equal('filter' in mixed.images[1], false);
  await assert.rejects(prepare(project([{ ...image, filter: 'constructor' }])), /image filter/);
  await assert.rejects(prepare(project([{ ...image, filterAmount: 101 }])), /image filter/);
});
