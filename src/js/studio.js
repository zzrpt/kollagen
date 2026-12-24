/**
 * STUDIO.JS - Photo thumbnails, photo colors and animated layout changes
 */

const photoThumbnails = new WeakMap();
const photoColors = new WeakMap();
const LAYOUT_GLIDE_DURATION = 620;

function drawPhotoCover(ctx, source, x, y, width, height) {
  const sourceWidth = source.naturalWidth || source.width;
  const sourceHeight = source.naturalHeight || source.height;
  const scale = Math.max(width / sourceWidth, height / sourceHeight);
  const cropWidth = width / scale;
  const cropHeight = height / scale;
  ctx.drawImage(source, (sourceWidth - cropWidth) / 2, (sourceHeight - cropHeight) / 2, cropWidth, cropHeight, x, y, width, height);
}

function photoThumbnail(image) {
  if (!photoThumbnails.has(image.img)) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 160;
    drawPhotoCover(canvas.getContext('2d'), image.img, 0, 0, 160, 160);
    photoThumbnails.set(image.img, canvas.toDataURL('image/webp', 0.8));
  }
  return photoThumbnails.get(image.img);
}

/** The most prominent colors of one photo, strongest first. */
function photoPalette(image) {
  if (photoColors.has(image.img)) return photoColors.get(image.img);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 24;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  drawPhotoCover(ctx, image.img, 0, 0, 24, 24);
  const { data } = ctx.getImageData(0, 0, 24, 24);
  const buckets = new Map();
  for (let index = 0; index < data.length; index += 4) {
    const rgb = [data[index], data[index + 1], data[index + 2]];
    const key = rgb.map(value => value >> 5).join();
    const bucket = buckets.get(key) || { count: 0, sum: [0, 0, 0] };
    bucket.count++;
    rgb.forEach((value, channel) => { bucket.sum[channel] += value; });
    buckets.set(key, bucket);
  }
  const colors = [...buckets.values()].map(({ count, sum }) => {
    const rgb = sum.map(value => Math.round(value / count));
    const chroma = Math.max(...rgb) - Math.min(...rgb);
    return { rgb, weight: count * (1 + chroma / 64) };
  }).sort((a, b) => b.weight - a.weight).slice(0, 6).map(color => color.rgb);
  photoColors.set(image.img, colors);
  return colors;
}

/** Up to `limit` clearly different colors, taken from each photo in turn. */
function collagePalette(images, limit = 6) {
  const palettes = images.map(photoPalette);
  const chosen = [];
  for (let rank = 0; rank < 6 && chosen.length < limit; rank++) {
    for (const palette of palettes) {
      const color = palette[rank];
      if (!color || chosen.length >= limit) continue;
      if (chosen.every(other => Math.hypot(...color.map((value, channel) => value - other[channel])) > 56)) chosen.push(color);
    }
  }
  return chosen.map(rgb => `#${rgb.map(value => value.toString(16).padStart(2, '0')).join('')}`);
}

/** Plays a change to the collage as photos moving from their old places to the new ones. */
class LayoutGlide {
  constructor(collage) {
    this.collage = collage;
    this.canvas = collage.canvasElement;
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  }

  run(change) {
    this.stop();
    const before = this.capture();
    const result = change();
    if (typeof result?.then === 'function') {
      return result.then(value => {
        this.play(before);
        return value;
      });
    }
    this.play(before);
    return result;
  }

  /** Fades from the current artwork to the changed one, for changes without parts that can move. */
  dissolve(change) {
    this.stop();
    const { canvas } = this;
    const rect = canvas.getBoundingClientRect();
    let overlay = null;
    if (!this.reducedMotion.matches && rect.width && rect.height) {
      const parent = canvas.parentElement.getBoundingClientRect();
      const density = Math.min(2, window.devicePixelRatio || 1);
      overlay = document.createElement('canvas');
      overlay.className = 'layout-glide layout-dissolve';
      overlay.width = Math.max(1, Math.round(Math.min(canvas.width, rect.width * density)));
      overlay.height = Math.max(1, Math.round(overlay.width * rect.height / rect.width));
      overlay.getContext('2d').drawImage(canvas, 0, 0, overlay.width, overlay.height);
      Object.assign(overlay.style, {
        left: `${rect.left - parent.left}px`, top: `${rect.top - parent.top}px`, width: `${rect.width}px`, height: `${rect.height}px`,
      });
    }
    change();
    if (!overlay) return;
    canvas.after(overlay);
    this.overlay = overlay;
    overlay.animate({ opacity: [1, 0] }, { duration: 420, easing: 'ease-out', fill: 'forwards' }).onfinish = () => {
      if (this.overlay === overlay) this.stop();
    };
  }

  capture() {
    const { collage, canvas } = this;
    if (this.reducedMotion.matches || collage.mode === 'kaleidoscope' || !collage.images.length ||
        collage.settings.outerRoundness > 0 || !canvas.getClientRects().length) return null;
    collage.render(false);
    const { width, height } = canvas;
    const scale = Math.min(1, 640 / Math.max(width, height));
    const occurrences = new Map();
    const tiles = new Map();
    collage.images.forEach((image, index) => {
      const cell = collage.layout?.cells[index];
      if (!cell || cell.width < 1 || cell.height < 1) return;
      const repeat = occurrences.get(image.src) || 0;
      occurrences.set(image.src, repeat + 1);
      const snapshot = document.createElement('canvas');
      snapshot.width = Math.max(1, Math.round(cell.width * scale));
      snapshot.height = Math.max(1, Math.round(cell.height * scale));
      snapshot.getContext('2d').drawImage(canvas, cell.x, cell.y, cell.width, cell.height, 0, 0, snapshot.width, snapshot.height);
      const faces = collage.layout.id === 'mesh' ? collage.layout.faces.filter(face => face.owner === index) : [];
      const points = faces.length === 1
        ? faces[0].points.map(({ x, y }) => ({ x, y }))
        : [[0, 0], [1, 0], [1, 1], [0, 1]].map(([x, y]) => ({ x: (cell.x + x * cell.width) / width, y: (cell.y + y * cell.height) / height }));
      const first = points.reduce((best, point, i) => point.x + point.y < points[best].x + points[best].y - 1e-9 ? i : best, 0);
      tiles.set(`${repeat}:${image.src}`, {
        snapshot,
        points: points.map((_, i) => points[(first + i) % points.length]),
        box: { x: cell.x / width, y: cell.y / height, width: cell.width / width, height: cell.height / height },
      });
    });
    collage.render();
    return { width, height, tiles };
  }

  play(before) {
    const after = before && this.capture();
    if (!after || before.width !== after.width || before.height !== after.height) return;
    const moved = [...after.tiles].some(([key, tile]) =>
      JSON.stringify(tile.points) !== JSON.stringify(before.tiles.get(key)?.points)) || before.tiles.size !== after.tiles.size;
    if (!moved) return;
    const rect = this.canvas.getBoundingClientRect();
    const parent = this.canvas.parentElement.getBoundingClientRect();
    const density = Math.min(2, window.devicePixelRatio || 1);
    const overlay = document.createElement('canvas');
    overlay.className = 'layout-glide';
    overlay.width = Math.round(Math.min(this.canvas.width, rect.width * density));
    overlay.height = Math.round(overlay.width * rect.height / rect.width);
    Object.assign(overlay.style, {
      left: `${rect.left - parent.left}px`, top: `${rect.top - parent.top}px`, width: `${rect.width}px`, height: `${rect.height}px`,
    });
    this.canvas.after(overlay);
    this.canvas.classList.add('is-gliding');
    this.overlay = overlay;
    const started = performance.now();
    const frame = now => {
      const time = Math.min(1, Math.max(0, now - started) / LAYOUT_GLIDE_DURATION);
      if (time >= 1) {
        this.stop();
        return;
      }
      this.draw(before.tiles, after.tiles, time < 0.5 ? 4 * time ** 3 : 1 - (2 - 2 * time) ** 3 / 2);
      this.frame = requestAnimationFrame(frame);
    };
    frame(started);
  }

  draw(before, after, progress) {
    const ctx = this.overlay.getContext('2d');
    const { width, height } = this.overlay;
    const { borderColor } = this.collage.settings;
    ctx.clearRect(0, 0, width, height);
    if (borderColor !== 'transparent') {
      ctx.fillStyle = borderColor;
      ctx.fillRect(0, 0, width, height);
    }
    const mix = (from, to) => from + (to - from) * progress;
    for (const key of new Set([...before.keys(), ...after.keys()])) {
      const from = before.get(key) || after.get(key);
      const to = after.get(key) || before.get(key);
      const presence = !before.has(key) ? progress : !after.has(key) ? 1 - progress : 1;
      ctx.save();
      ctx.beginPath();
      for (let i = 0; i < Math.max(from.points.length, to.points.length); i++) {
        const a = from.points[Math.min(i, from.points.length - 1)];
        const b = to.points[Math.min(i, to.points.length - 1)];
        ctx.lineTo(mix(a.x, b.x) * width, mix(a.y, b.y) * height);
      }
      ctx.clip();
      const box = [
        mix(from.box.x, to.box.x) * width, mix(from.box.y, to.box.y) * height,
        mix(from.box.width, to.box.width) * width, mix(from.box.height, to.box.height) * height,
      ];
      ctx.globalAlpha = presence;
      drawPhotoCover(ctx, from.snapshot, ...box);
      ctx.globalAlpha = presence * progress;
      drawPhotoCover(ctx, to.snapshot, ...box);
      ctx.restore();
    }
  }

  stop() {
    cancelAnimationFrame(this.frame);
    this.overlay?.remove();
    this.overlay = null;
    this.canvas.classList.remove('is-gliding');
  }
}
