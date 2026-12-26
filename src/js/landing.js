/**
 * LANDING.JS - Start page showcase
 * Animates sample photos through the real layout presets and renders the layout picker.
 */

const LANDING_SCENES = ['arch', 'sea', 'dunes', 'coast', 'moon', 'ridges'];
const LANDING_HERO_LAYOUTS = ['pinwheel', 'shards', 'big_picture', 'diamond', 'gallery'].map(style => `preset_5_${style}`);
const LANDING_COUNTS = [2, 3, 4, 5, 6, 7, 8, 9];
const LANDING_LAYOUT_INTERVAL = 4600;
// Tiles need the same number of points for clip-path to interpolate between layouts.
const LANDING_TILE_POINTS = 6;

/** Shrink a convex, clockwise polygon by the same distance on every side. */
function insetLandingFace(points, distance) {
  const edges = points.map((point, index) => {
    const next = points[(index + 1) % points.length];
    const dx = next.x - point.x;
    const dy = next.y - point.y;
    const length = Math.hypot(dx, dy);
    return { x: point.x - dy / length * distance, y: point.y + dx / length * distance, dx, dy };
  });
  return edges.map((edge, index) => {
    const previous = edges[(index + edges.length - 1) % edges.length];
    const cross = previous.dx * edge.dy - previous.dy * edge.dx;
    if (Math.abs(cross) < 1e-9) return { x: edge.x, y: edge.y };
    const t = ((edge.x - previous.x) * edge.dy - (edge.y - previous.y) * edge.dx) / cross;
    return { x: previous.x + previous.dx * t, y: previous.y + previous.dy * t };
  });
}

/** Describe each layout section as a positioned box with a clip path. */
function landingTiles(layoutId, gap) {
  return LAYOUTS[layoutId].faces().map(face => {
    const first = face.points.reduce((best, point, index) =>
      point.x + point.y < face.points[best].x + face.points[best].y - 1e-9 ? index : best, 0);
    const ordered = face.points.map((_, index) => face.points[(first + index) % face.points.length]);
    const points = insetLandingFace(ordered, gap / 2).map(({ x, y }) => ({
      x: gap / 2 + x * (1 - gap), y: gap / 2 + y * (1 - gap),
    }));
    const left = Math.min(...points.map(point => point.x));
    const top = Math.min(...points.map(point => point.y));
    const width = Math.max(...points.map(point => point.x)) - left;
    const height = Math.max(...points.map(point => point.y)) - top;
    const corners = points.map(({ x, y }) =>
      `${((x - left) / width * 100).toFixed(2)}% ${((y - top) / height * 100).toFixed(2)}%`);
    while (corners.length < LANDING_TILE_POINTS) corners.push(corners[corners.length - 1]);
    const percent = value => `${(value * 100).toFixed(3)}%`;
    return {
      left: percent(left), top: percent(top), width: percent(width), height: percent(height),
      clipPath: `polygon(${corners.join(', ')})`,
    };
  });
}

function landingLayoutMarkup(layout, index) {
  const tiles = landingTiles(layout.id, 0.03).map((tile, position) => {
    const scene = LANDING_SCENES[(position + index) % LANDING_SCENES.length];
    return `<span class="photo-tile" style="left:${tile.left};top:${tile.top};width:${tile.width};height:${tile.height};clip-path:${tile.clipPath}"><img src="assets/landing/${scene}.webp" alt="" loading="lazy" decoding="async" draggable="false"></span>`;
  }).join('');
  return `<button class="start-layout" type="button" data-layout="${layout.id}" title="${layout.description}" style="--index:${index}">
    <span class="start-layout-print" aria-hidden="true">${tiles}</span>
    <span class="start-layout-name">${layout.name}</span>
  </button>`;
}

class LandingShowcase {
  constructor({ onLayout }) {
    this.stage = document.getElementById('hero-stage');
    this.tileHost = document.getElementById('hero-tiles');
    this.canvas = document.getElementById('hero-kaleidoscope');
    this.motionButton = document.getElementById('hero-motion');
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.mode = 'collage';
    this.step = 0;
    this.drift = 0;
    this.paused = false;
    this.visible = false;

    this.setupPicker(onLayout);
    this.setupStage();
  }

  setupPicker(onLayout) {
    const counts = document.getElementById('layout-counts');
    const row = document.getElementById('layout-row');
    counts.innerHTML = LANDING_COUNTS.map(count =>
      `<button type="button" data-count="${count}" aria-label="${count} images">${count}</button>`).join('');
    const show = count => {
      counts.querySelectorAll('button').forEach(button =>
        button.setAttribute('aria-pressed', String(Number(button.dataset.count) === count)));
      row.innerHTML = Object.values(LAYOUTS).filter(layout => layout.count === count)
        .map(landingLayoutMarkup).join('');
      row.scrollLeft = 0;
    };
    counts.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (button) show(Number(button.dataset.count));
    });
    row.addEventListener('click', event => {
      const card = event.target.closest('.start-layout');
      if (card) onLayout(card.dataset.layout);
    });
    show(5);
  }

  setupStage() {
    this.tiles = LANDING_SCENES.slice(0, 5).map((scene, index) => {
      const tile = document.createElement('div');
      tile.className = 'photo-tile';
      tile.style.setProperty('--index', index);
      const image = new Image();
      image.alt = '';
      image.draggable = false;
      image.src = `assets/landing/${scene}.webp`;
      tile.append(image);
      this.tileHost.append(tile);
      return { tile, image };
    });
    this.source = this.tiles[LANDING_SCENES.indexOf('coast')].image;
    this.arrange();

    Promise.allSettled(this.tiles.map(({ image }) => image.decode())).then(() => {
      this.stage.classList.add('is-ready');
      this.drawKaleidoscope();
    });
    this.motionButton.addEventListener('click', () => {
      this.paused = !this.paused;
      this.sync();
    });
    this.reducedMotion.addEventListener('change', () => this.sync());
    // Also stops the animation while the editor is open, because the stage is then not rendered.
    new IntersectionObserver(([entry]) => {
      this.visible = entry.isIntersecting;
      this.sync();
    }).observe(this.stage);
    this.sync();
  }

  setMode(mode) {
    this.mode = mode;
    this.stage.dataset.mode = mode;
    this.sync();
  }

  sync() {
    const label = this.paused ? 'Play animation' : 'Pause animation';
    this.motionButton.setAttribute('aria-label', label);
    this.motionButton.title = label;
    this.motionButton.dataset.paused = String(this.paused);
    this.motionButton.hidden = this.reducedMotion.matches;

    clearInterval(this.timer);
    cancelAnimationFrame(this.frame);
    if (this.paused || !this.visible || this.reducedMotion.matches) return;
    if (this.mode === 'collage') {
      this.timer = setInterval(() => {
        this.step++;
        this.arrange();
      }, LANDING_LAYOUT_INTERVAL);
      return;
    }
    let previous = null;
    const animate = now => {
      // Clamped so returning from a background tab does not jump the pattern.
      if (previous !== null) this.drift += Math.min(now - previous, 50) / 1000;
      previous = now;
      this.drawKaleidoscope();
      this.frame = requestAnimationFrame(animate);
    };
    this.frame = requestAnimationFrame(animate);
  }

  arrange() {
    const places = landingTiles(LANDING_HERO_LAYOUTS[this.step % LANDING_HERO_LAYOUTS.length], 0.022);
    this.tiles.forEach(({ tile }, index) => Object.assign(tile.style, places[(index + this.step) % places.length]));
  }

  drawKaleidoscope() {
    if (!this.source.naturalWidth) return;
    const ctx = this.canvas.getContext('2d');
    const size = this.canvas.width;
    const segments = 12;
    const wedge = Math.PI * 2 / segments;
    const imageSize = size * 1.9;
    const time = this.drift * 0.11;
    const x = imageSize * (0.5 + 0.09 * Math.sin(time * 1.3));
    const y = imageSize * (0.5 + 0.09 * Math.cos(time));
    for (let index = 0; index < segments; index++) {
      const mirrored = index % 2 === 1;
      ctx.save();
      ctx.translate(size / 2, size / 2);
      ctx.rotate((index + (mirrored ? 1 : 0)) * wedge + time * 0.35);
      if (mirrored) ctx.scale(1, -1);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      // A slight overlap hides antialiased seams between wedges.
      ctx.arc(0, 0, size * 0.72, -0.004, wedge + 0.004);
      ctx.clip();
      ctx.rotate(time * 0.8);
      ctx.drawImage(this.source, -x, -y, imageSize, imageSize);
      ctx.restore();
    }
  }
}
