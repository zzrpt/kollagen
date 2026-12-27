function defaultKaleidoscope() {
  return {
    ...defaultKaleidoscopeStart(), mirror: true, flipX: false, flipY: false, rotation: 0,
    ...defaultKaleidoscopeWarp(),
  };
}

function defaultKaleidoscopeStart() {
  return { segments: 8, sourceRotation: 60, sourceZoom: 50, panX: -0.35, panY: 0.65 };
}

function defaultKaleidoscopeWarp() {
  return { twirl: 0, ringShift: 0, ringShrink: 0, rings: 4 };
}

const PATTERN_SLIDERS = Object.freeze([
  ['pattern-segments', 'segments'], ['pattern-rotation', 'rotation'],
  ['twirl-amount', 'twirl'], ['twirl-shift', 'ringShift'], ['twirl-shrink', 'ringShrink'], ['twirl-rings', 'rings'],
  ['source-rotation', 'sourceRotation'], ['source-zoom', 'sourceZoom'],
  ['source-pan-x', 'panX', 100], ['source-pan-y', 'panY', 100],
]);

function validateKaleidoscope(value) {
  const defaults = defaultKaleidoscope();
  // Patterns saved before flips or twirling existed lack that whole group of fields.
  for (const added of [{ flipX: false, flipY: false }, defaultKaleidoscopeWarp()]) {
    if (value && !Object.keys(added).some(key => key in value)) value = { ...value, ...added };
  }
  const within = (number, slider) => Number.isFinite(number) &&
    number >= SLIDER_DEFINITIONS[slider].min && number <= SLIDER_DEFINITIONS[slider].max;
  if (!value || Object.keys(value).length !== Object.keys(defaults).length ||
      Object.keys(value).some(key => !(key in defaults)) ||
      !Number.isInteger(value.segments) || value.segments < 2 || value.segments > 32 ||
      typeof value.mirror !== 'boolean' ||
      typeof value.flipX !== 'boolean' || typeof value.flipY !== 'boolean' ||
      ![value.rotation, value.sourceRotation].every(v => Number.isFinite(v) && v >= -180 && v <= 180) ||
      !within(value.sourceZoom, 'source-zoom') || !within(value.twirl, 'twirl-amount') ||
      !within(value.ringShift, 'twirl-shift') || !within(value.ringShrink, 'twirl-shrink') ||
      !Number.isInteger(value.rings) || !within(value.rings, 'twirl-rings') ||
      ![value.panX, value.panY].every(v => Number.isFinite(v) && v >= -1 && v <= 1)) {
    throw new Error('Invalid Kaleidoscope pattern. Use 2-32 whole segments and valid source framing.');
  }
  return { ...value };
}

function kaleidoscopeTextureSize(collage, radius, zoom = collage.kaleidoscope.sourceZoom) {
  const image = collage.liveCameraSource ? { img: collage.liveCameraSource } : collage.images[0];
  const density = Math.min(1, radius * zoom / 100 / Math.min(image.img.width, image.img.height));
  return {
    width: Math.max(1, Math.ceil(image.img.width * density)),
    height: Math.max(1, Math.ceil(image.img.height * density)),
  };
}

function kaleidoscopeTexture(collage, radius) {
  const image = collage.liveCameraSource
    ? { ...collage.images[0], img: collage.liveCameraSource, liveCamera: true }
    : collage.images[0];
  const { width, height } = kaleidoscopeTextureSize(collage, radius);
  const key = [width, height, image.brightness, image.contrast, image.saturation, image.hue, image.sharpness,
    image.filter, image.filterAmount, collage.settings.borderColor].join(':');
  if (collage.patternTexture?.image === image.img && collage.patternTexture.key === key) return collage.patternTexture;
  const canvas = document.createElement('canvas');
  canvas.width = width + 2;
  canvas.height = height + 2;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not allocate the Kaleidoscope source.');
  const drawPhoto = () => {
    if (image.filter) drawFilteredPhoto(ctx, image, 1, 1, 1, 1, width, height);
    else ctx.drawImage(image.img, 1, 1, width, height);
    ctx.globalAlpha = 1;
  };
  if ('filter' in ctx) {
    ctx.filter = `brightness(${100 + image.brightness}%) contrast(${100 + image.contrast}%) saturate(${100 + image.saturation}%) hue-rotate(${image.hue ?? 0}deg)`;
    drawPhoto();
    ctx.filter = 'none';
  } else {
    drawPhoto();
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
    adjustImageColors(pixels.data, image);
    ctx.putImageData(pixels, 0, 0);
  }
  if (image.sharpness > 0) {
    const pixels = ctx.getImageData(1, 1, width, height);
    sharpenImageData(pixels, image.sharpness);
    ctx.putImageData(pixels, 1, 1);
  }
  ctx.globalCompositeOperation = 'destination-over';
  ctx.fillStyle = collage.settings.borderColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.globalCompositeOperation = 'source-over';
  // Edge gutters overlap neighboring reflected tiles without moving source pixels.
  for (const [sx, sy, sw, sh, dx, dy] of [
    [1, 1, 1, height, 0, 1], [width, 1, 1, height, width + 1, 1],
    [1, 1, width, 1, 1, 0], [1, height, width, 1, 1, height + 1],
    [1, 1, 1, 1, 0, 0], [width, 1, 1, 1, width + 1, 0],
    [1, height, 1, 1, 0, height + 1], [width, height, 1, 1, width + 1, height + 1],
  ]) ctx.drawImage(canvas, sx, sy, sw, sh, dx, dy, sw, sh);
  collage.patternTexture = { image: image.img, key, canvas, width, height };
  return collage.patternTexture;
}

function kaleidoscopeRepeatPattern(ctx, texture) {
  if (texture.repeatPattern) return texture.repeatPattern;
  const width = texture.width * 2;
  const height = texture.height * 2;
  if (width > 8192 || height > 8192 || width * height > 4194304) return null;
  const tile = document.createElement('canvas');
  tile.width = width;
  tile.height = height;
  const tileContext = tile.getContext('2d');
  if (!tileContext) throw new Error('Could not allocate the Kaleidoscope repeat tile.');
  for (let y = 0; y < 2; y++) {
    for (let x = 0; x < 2; x++) {
      tileContext.save();
      tileContext.translate(x ? width : 0, y ? height : 0);
      tileContext.scale(x ? -1 : 1, y ? -1 : 1);
      tileContext.drawImage(texture.canvas, -1, -1);
      tileContext.restore();
    }
  }
  texture.repeatPattern = ctx.createPattern(tile, 'repeat');
  if (!texture.repeatPattern) throw new Error('Could not create the Kaleidoscope repeat pattern.');
  return texture.repeatPattern;
}

function drawKaleidoscopeSource(ctx, texture, radius, pattern) {
  const scale = radius / Math.min(texture.width, texture.height) * pattern.sourceZoom / 100;
  const offsetX = texture.width * (pattern.panX - 0.5);
  const offsetY = texture.height * (pattern.panY - 0.5);
  const extent = (radius + 4) / scale;
  ctx.save();
  ctx.rotate(pattern.sourceRotation * Math.PI / 180);
  ctx.scale(pattern.flipX ? -scale : scale, pattern.flipY ? -scale : scale);
  ctx.translate(offsetX, offsetY);
  const repeat = pattern.sourceZoom <= 50 ? kaleidoscopeRepeatPattern(ctx, texture) : null;
  if (repeat) {
    ctx.fillStyle = repeat;
    ctx.fillRect(-extent - offsetX, -extent - offsetY, extent * 2, extent * 2);
    ctx.restore();
    return;
  }
  for (let y = Math.floor((-extent - offsetY) / texture.height); y <= Math.floor((extent - offsetY) / texture.height); y++) {
    for (let x = Math.floor((-extent - offsetX) / texture.width); x <= Math.floor((extent - offsetX) / texture.width); x++) {
      ctx.save();
      ctx.translate((x + (x % 2 ? 1 : 0)) * texture.width, (y + (y % 2 ? 1 : 0)) * texture.height);
      ctx.scale(x % 2 ? -1 : 1, y % 2 ? -1 : 1);
      ctx.drawImage(texture.canvas, -1, -1);
      ctx.restore();
    }
  }
  ctx.restore();
}

const patternDetailSamples = new WeakMap();

/** Reads the source photo's color at a fraction of its size, reflecting past the edges like the pattern does. */
function kaleidoscopeSampler(image, dynamic = false) {
  const size = 48;
  let data = dynamic ? null : patternDetailSamples.get(image);
  if (!data) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(image, 0, 0, size, size);
    data = ctx.getImageData(0, 0, size, size).data;
    if (!dynamic) patternDetailSamples.set(image, data);
  }
  const cell = value => {
    const wrapped = ((value % 2) + 2) % 2;
    return Math.min(size - 1, Math.floor((wrapped > 1 ? 2 - wrapped : wrapped) * size));
  };
  return (u, v) => {
    const offset = (cell(v) * size + cell(u)) * 4;
    return [data[offset], data[offset + 1], data[offset + 2]];
  };
}

/** How much color varies across the part of the photo that one wedge shows. */
function kaleidoscopeDetail(pattern, image, sample) {
  const angle = pattern.sourceRotation * Math.PI / 180;
  const reach = Math.min(image.width, image.height) * 100 / pattern.sourceZoom;
  const colors = [];
  for (const distance of [0.15, 0.35, 0.55, 0.75]) {
    for (const share of [0.1, 0.3, 0.5, 0.7, 0.9]) {
      const direction = share * 2 * Math.PI / pattern.segments - angle;
      colors.push(sample(
        (pattern.flipX ? -1 : 1) * distance * Math.cos(direction) * reach / image.width + 0.5 - pattern.panX,
        (pattern.flipY ? -1 : 1) * distance * Math.sin(direction) * reach / image.height + 0.5 - pattern.panY,
      ));
    }
  }
  return [0, 1, 2].reduce((total, channel) => {
    const mean = colors.reduce((sum, color) => sum + color[channel], 0) / colors.length;
    return total + colors.reduce((sum, color) => sum + (color[channel] - mean) ** 2, 0) / colors.length;
  }, 0);
}

/**
 * A random pattern within ranges that keep wedges legible: joins stay mirrored most of the time, strong
 * twirls need few segments, and the framing favors a lively part of the photo over flat areas.
 */
function randomKaleidoscope(previous, image, sample, random = Math.random, { live = false } = {}) {
  const pick = values => values[Math.floor(random() * values.length)];
  const between = (min, max) => Math.round(min + random() * (max - min));
  const sign = () => (random() < 0.5 ? -1 : 1);
  const mirror = random() < 0.85;
  const segments = pick((mirror ? [4, 6, 6, 8, 8, 10, 12, 12, 14, 16, 20, 24] : [3, 5, 6, 7, 8, 9, 10, 12])
    .filter(count => count !== previous.segments));
  const pattern = {
    ...defaultKaleidoscope(), segments, mirror,
    // Both angles keep a mirrored pattern upright: a join or a wedge center points up.
    rotation: pick([0, Math.round(180 / segments)]),
  };
  const style = random();
  if (style > 0.4) {
    const rings = style > 0.6;
    if (!rings || style > 0.85) {
      pattern.twirl = sign() * between(30, Math.max(60, (rings ? 130 : 220) - segments * 6));
    }
    if (rings) {
      const kind = pick(['shift', 'shrink', 'both']);
      pattern.rings = between(3, 6);
      if (kind !== 'shrink') pattern.ringShift = sign() * pick([25, 50, 50, 100]);
      if (kind !== 'shift') pattern.ringShrink = between(30, 90);
    }
  }
  let best = null;
  for (let attempt = 0; attempt < 8; attempt++) {
    const candidate = {
      ...pattern,
      flipX: random() < 0.5, flipY: random() < 0.5,
      sourceRotation: between(-180, 180),
      sourceZoom: live ? Math.round(25 * Math.pow(4, random())) : Math.round(70 * Math.pow(3, random())),
      panX: between(-50, 50) / 100, panY: between(-50, 50) / 100,
    };
    const detail = kaleidoscopeDetail(candidate, image, sample);
    if (!best || detail > best.detail) best = { candidate, detail };
  }
  return best.candidate;
}

class KaleidoscopeControls {
  constructor(app) {
    this.app = app;
    this.pad = document.getElementById('source-pad');
    document.querySelectorAll('[data-creation-mode]').forEach(button => {
      button.addEventListener('click', () => this.chooseMode(button.dataset.creationMode));
    });
    document.getElementById('pattern-mirror').addEventListener('change', event => this.edit({ mirror: event.target.checked }, true));
    for (const [id, key] of [['pattern-flip-x', 'flipX'], ['pattern-flip-y', 'flipY']]) {
      document.getElementById(id).addEventListener('click', () => this.edit({ [key]: !app.collage.kaleidoscope[key] }, true));
    }
    for (const [id, key, scale = 1] of PATTERN_SLIDERS) {
      document.getElementById(id).addEventListener('input', event => this.edit({ [key]: Number(event.target.value) / scale }));
    }
    document.getElementById('symmetry-reset').addEventListener('click', () => {
      const { segments, rotation, mirror } = defaultKaleidoscope();
      this.edit({ segments, rotation, mirror }, true);
    });
    document.getElementById('twirl-reset').addEventListener('click', () => this.edit(defaultKaleidoscopeWarp(), true));
    document.getElementById('source-reset').addEventListener('click', () => this.edit({ sourceRotation: 0, sourceZoom: 100, panX: 0, panY: 0 }, true));
    document.getElementById('source-replace').addEventListener('click', () => app.openFiles());
    document.querySelectorAll('[data-pattern-tab]').forEach(button => {
      button.addEventListener('click', () => this.selectTab(button.dataset.patternTab));
      button.addEventListener('keydown', event => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
        event.preventDefault();
        const views = ['symmetry', 'twirl', 'source', 'preview'];
        const current = Math.max(0, views.indexOf(this.view));
        const view = event.key === 'Home' ? views[0] : event.key === 'End' ? views[views.length - 1]
          : views[(current + (event.key === 'ArrowRight' ? 1 : views.length - 1)) % views.length];
        this.selectTab(view, true);
      });
    });
    this.pad.addEventListener('pointerdown', event => {
      if (event.isPrimary === false) { this.finish(true); return; }
      if (event.button !== 0 || !this.app.collage?.kaleidoscope || this.drag) return;
      event.preventDefault();
      app.sliders?.finish();
      app.beginHistoryTransaction('source-pan');
      this.drag = { id: event.pointerId, x: event.clientX, y: event.clientY, pattern: { ...app.collage.kaleidoscope } };
      this.pad.setPointerCapture(event.pointerId);
      this.pad.focus();
    });
    this.pad.addEventListener('pointermove', event => {
      if (event.pointerId !== this.drag?.id) return;
      const rect = this.pad.getBoundingClientRect();
      const { sourceRotation, sourceZoom, flipX, flipY } = this.drag.pattern;
      const angle = sourceRotation * Math.PI / 180;
      const dx = event.clientX - this.drag.x;
      const dy = event.clientY - this.drag.y;
      const texture = app.collage.patternTexture;
      const scale = Math.hypot(rect.width, rect.height) / 2 / Math.min(texture.width, texture.height) * sourceZoom / 100;
      this.pending = {
        panX: Math.max(-1, Math.min(1, this.drag.pattern.panX + (flipX ? -1 : 1) * (dx * Math.cos(angle) + dy * Math.sin(angle)) / (scale * texture.width))),
        panY: Math.max(-1, Math.min(1, this.drag.pattern.panY + (flipY ? -1 : 1) * (-dx * Math.sin(angle) + dy * Math.cos(angle)) / (scale * texture.height))),
      };
      if (!this.frame) this.frame = requestAnimationFrame(() => { this.frame = null; this.flush(); });
    });
    this.pad.addEventListener('pointerup', event => { if (event.pointerId === this.drag?.id) this.finish(); });
    for (const event of ['pointercancel', 'lostpointercapture']) {
      this.pad.addEventListener(event, () => this.finish(true));
    }
    window.addEventListener('blur', () => this.finish(true));
    window.addEventListener('resize', () => this.sync());
    this.pad.addEventListener('keydown', event => {
      if (event.key === 'Escape' && this.drag) {
        this.finish(true);
      } else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
        const pattern = app.collage.kaleidoscope;
        const amount = event.shiftKey ? 0.05 : 0.01;
        const x = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
        const y = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0;
        const angle = pattern.sourceRotation * Math.PI / 180;
        const texture = app.collage.patternTexture;
        const reference = Math.min(texture.width, texture.height);
        this.edit({
          panX: Math.max(-1, Math.min(1, pattern.panX + amount * reference / texture.width * (pattern.flipX ? -1 : 1) * (x * Math.cos(angle) + y * Math.sin(angle)))),
          panY: Math.max(-1, Math.min(1, pattern.panY + amount * reference / texture.height * (pattern.flipY ? -1 : 1) * (-x * Math.sin(angle) + y * Math.cos(angle)))),
        }, true);
      } else return;
      event.preventDefault();
      event.stopPropagation();
    });
  }

  chooseMode(mode) {
    this.app.recoveryEpoch++;
    this.app.creationMode = mode;
    document.querySelectorAll('[data-creation-mode]').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.creationMode === mode));
    });
    document.getElementById('landing-layouts').hidden = mode === 'kaleidoscope';
    document.getElementById('landing-title').innerHTML = mode === 'kaleidoscope'
      ? 'A dozen perspectives.<br><span>..in one picture.</span>' : 'A thousand words.<br><span>..in one picture.</span>';
    document.getElementById('dropzone-title').textContent = mode === 'kaleidoscope'
      ? 'or drop it anywhere' : 'or drop them anywhere';
    document.getElementById('landing-open-label').textContent = mode === 'kaleidoscope' ? 'Open image' : 'Open images';
    document.querySelector('.drop-copy p').textContent = mode === 'kaleidoscope'
      ? 'One image or one .kollageen file.' : 'Up to 20 images or one .kollageen file.';
    this.app.landing.setMode(mode);
  }

  selectTab(view, focus = false) {
    this.app.sliders?.finish();
    this.finish();
    this.view = view;
    document.getElementById('arrangement-panel').setAttribute('data-pattern-view', view);
    document.querySelectorAll('[data-pattern-tab]').forEach(button => {
      const selected = button.dataset.patternTab === view;
      button.setAttribute('aria-selected', String(selected));
      button.tabIndex = selected ? 0 : -1;
      if (focus && selected) button.focus();
    });
    this.app.syncSidePaneLayout();
    document.querySelector('#arrangement-panel .panel-content').scrollTop = 0;
    this.sync();
    if (view === 'filter') this.app.filterControls?.open();
  }

  edit(values, transaction = false) {
    const collage = this.app.collage;
    if (collage?.mode !== 'kaleidoscope') return;
    const update = () => {
      const previous = collage.kaleidoscope;
      try {
        collage.kaleidoscope = validateKaleidoscope({ ...previous, ...values });
        collage.render();
      } catch (error) {
        collage.kaleidoscope = previous;
        collage.render();
        throw error;
      }
      collage.onChange?.();
    };
    try {
      if (transaction) this.app.withHistoryTransaction('pattern', update);
      else update();
      this.sync();
    } catch (error) {
      console.error('Could not update Kaleidoscope:', error);
      this.app.sliders?.finish(true);
      this.app.showToast('Could not render this pattern. Your previous pattern was kept. Try a smaller canvas.', 'error', 6000);
    }
  }

  flush() {
    const pending = this.pending;
    this.pending = null;
    if (pending) this.edit(pending);
  }

  finish(cancelled = false) {
    if (!this.drag) return;
    const { id } = this.drag;
    this.drag = null;
    if (this.frame) cancelAnimationFrame(this.frame);
    this.frame = null;
    if (cancelled) this.pending = null;
    else this.flush();
    if (cancelled) this.app.cancelHistoryTransaction('source-pan');
    else this.app.commitHistoryTransaction('source-pan');
    if (this.pad.hasPointerCapture(id)) this.pad.releasePointerCapture(id);
  }

  sync() {
    const collage = this.app.collage;
    if (collage?.mode !== 'kaleidoscope') return;
    const pattern = collage.kaleidoscope;
    // Shown as a tooltip: text in the tray would resize it on every other step of the segment slider.
    document.getElementById('pattern-mirror-field').title = pattern.mirror && pattern.segments % 2
      ? 'Mirror every other segment. With an odd number of segments, one join cannot be mirrored.' : 'Mirror every other segment';
    document.getElementById('pattern-mirror').checked = pattern.mirror;
    document.getElementById('pattern-flip-x').setAttribute('aria-pressed', String(pattern.flipX));
    document.getElementById('pattern-flip-y').setAttribute('aria-pressed', String(pattern.flipY));
    for (const [id, key, scale = 1] of PATTERN_SLIDERS) {
      SliderControls.setValue(id, pattern[key] * scale);
    }
    const ringed = kaleidoscopeRinged(pattern);
    document.getElementById('twirl-rings').disabled = !ringed;
    document.getElementById('twirl-rings-field').title = ringed ? '' : 'Use Shift or Shrink first; both work ring by ring';
    if (!collage.images.length) return;
    for (const property of IMAGE_COLOR_PROPERTIES) {
      SliderControls.setValue(`adj-${property}`, collage.images[0][property]);
    }
    const rect = this.pad.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const density = window.devicePixelRatio || 1;
    const pixelWidth = Math.round(rect.width * density);
    const pixelHeight = Math.round(rect.height * density);
    if (this.pad.width !== pixelWidth) this.pad.width = pixelWidth;
    if (this.pad.height !== pixelHeight) this.pad.height = pixelHeight;
    const ctx = this.pad.getContext('2d');
    if (!ctx) throw new Error('Could not render the source framing preview.');
    const { width, height } = this.pad;
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = collage.settings.borderColor;
    ctx.fillRect(0, 0, width, height);
    ctx.save();
    ctx.translate(width / 2, height / 2);
    drawKaleidoscopeSource(ctx, kaleidoscopeTexture(collage, Math.hypot(collage.canvasElement.width, collage.canvasElement.height) / 2),
      Math.hypot(width, height) / 2, pattern);
    ctx.beginPath();
    ctx.moveTo(-10, 0); ctx.lineTo(10, 0);
    ctx.moveTo(0, -10); ctx.lineTo(0, 10);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.strokeStyle = '#4169ff';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }
}

function renderKaleidoscope(collage) {
  if (!collage.images.length) return;
  const { width, height } = collage.canvasElement;
  const pattern = collage.kaleidoscope;
  const radius = Math.hypot(width, height) / 2;
  const scale = collage.renderScale || 1;
  const texture = kaleidoscopeTexture(collage, radius * scale);
  const buffer = collage.patternBuffer || (collage.patternBuffer = document.createElement('canvas'));
  const bufferWidth = Math.max(1, Math.round(width * scale));
  const bufferHeight = Math.max(1, Math.round(height * scale));
  if (buffer.width !== bufferWidth || buffer.height !== bufferHeight) {
    buffer.width = bufferWidth;
    buffer.height = bufferHeight;
  }
  const ctx = buffer.getContext('2d');
  if (!ctx) throw new Error('Could not allocate the Kaleidoscope preview.');
  ctx.clearRect(0, 0, bufferWidth, bufferHeight);
  ctx.save();
  ctx.scale(bufferWidth / width, bufferHeight / height);
  ctx.fillStyle = collage.settings.borderColor;
  ctx.fillRect(0, 0, width, height);
  const step = 2 * Math.PI / pattern.segments;
  const gap = Math.min(collage.settings.imageGap, Math.min(width, height) * Math.sin(step / 2) / 2);
  const corners = collage.settings.outerRoundness > 0 ? collage.settings.cornerRadius
    : Math.min(collage.settings.cornerRadius, radius * Math.sin(step / 2) / 2);
  const base = pattern.rotation * Math.PI / 180 - Math.PI / 2;
  const warped = kaleidoscopeWarped(pattern);
  if (warped) drawWarpedKaleidoscope(ctx, texture, pattern, {
    width, height, radius, step, base, gap, corners,
    roundness: collage.settings.outerRoundness, border: collage.getOuterBorderWidth(),
  });
  for (let segment = 0; !warped && segment < pattern.segments; segment++) {
    const angle = base + segment * step;
    // Opaque source tiles and a subpixel overlap avoid hairline seams; opacity is applied once below.
    const overlap = !gap && !corners ? 0.75 : 0;
    const local = pattern.segments === 2 ? [
      { x: -radius * 2, y: -overlap },
      { x: radius * 2, y: -overlap },
      { x: radius * 2, y: radius * 2 },
      { x: -radius * 2, y: radius * 2 },
    ] : [
      { x: -overlap / Math.tan(step / 2), y: -overlap },
      { x: radius * 2, y: -overlap },
      { x: radius * 2 * Math.cos(step) - overlap * Math.sin(step), y: radius * 2 * Math.sin(step) + overlap * Math.cos(step) },
    ];
    const points = local.map(point => ({
      x: (width / 2 + point.x * Math.cos(angle) - point.y * Math.sin(angle)) / width,
      y: (height / 2 + point.x * Math.sin(angle) + point.y * Math.cos(angle)) / height,
    }));
    ctx.save();
    ctx.beginPath();
    if (gap || corners) roundedMeshOutline(ctx, points, width, height, 0, gap, corners,
      collage.settings.outerRoundness, collage.getOuterBorderWidth());
    else {
      ctx.moveTo(points[0].x * width, points[0].y * height);
      points.slice(1).forEach(point => ctx.lineTo(point.x * width, point.y * height));
      ctx.closePath();
    }
    ctx.clip();
    ctx.translate(width / 2, height / 2);
    ctx.rotate(base + (pattern.mirror && segment % 2 ? segment + 1 : segment) * step);
    if (pattern.mirror && segment % 2) ctx.scale(1, -1);
    drawKaleidoscopeSource(ctx, texture, radius, pattern);
    ctx.restore();
  }
  ctx.restore();
  const target = collage.ctx;
  target.fillStyle = collage.settings.borderColor;
  target.fillRect(0, 0, width, height);
  target.save();
  target.globalAlpha = collage.images[0].opacity / 100;
  target.drawImage(buffer, 0, 0, width, height);
  target.restore();
  const border = collage.getOuterBorderWidth();
  if (border > 0) {
    target.save();
    target.beginPath();
    outerShapePath(target, width, height, collage.settings.outerRoundness);
    target.clip();
    const transparent = collage.settings.borderColor === 'transparent';
    if (transparent) target.globalCompositeOperation = 'destination-out';
    target.strokeStyle = transparent ? '#000000' : collage.settings.borderColor;
    target.lineWidth = border * 2;
    target.stroke();
    target.restore();
  }
}
