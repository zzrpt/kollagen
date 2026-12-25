/**
 * Twirls a kaleidoscope and splits it into concentric rings that turn and shrink.
 *
 * Every output point is traced back to the undistorted pattern, so nothing is resampled twice.
 * The mapping exists in JavaScript (gestures and the fallback renderer) and in the shader below;
 * keep both in step.
 */
const KALEIDOSCOPE_TILE = 2048;

function kaleidoscopeRinged(pattern) {
  return Boolean(pattern.ringShift || pattern.ringShrink);
}

function kaleidoscopeWarped(pattern) {
  return Boolean(pattern.twirl) || kaleidoscopeRinged(pattern);
}

/** Maps a point relative to the center into the undistorted pattern. Pass a ring to stay on it. */
function kaleidoscopeUnwarp(x, y, radius, pattern, ring = null) {
  const distance = Math.hypot(x, y);
  if (ring === null) {
    ring = kaleidoscopeRinged(pattern)
      ? Math.min(pattern.rings - 1, Math.floor((1 - Math.min(1, distance / radius)) * pattern.rings)) : 0;
  }
  const scale = Math.pow(1 - ring / pattern.rings, pattern.ringShrink / 100);
  const turn = pattern.twirl * Math.PI / 180 * (1 - distance / scale / radius) +
    ring * pattern.ringShift / 100 * 2 * Math.PI / pattern.segments;
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  return { x: (x * cos + y * sin) / scale, y: (y * cos - x * sin) / scale, ring, scale };
}

const KALEIDOSCOPE_VERTEX_SHADER = `#version 300 es
void main() {
  gl_Position = vec4(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0, 0.0, 1.0);
}`;

const KALEIDOSCOPE_FRAGMENT_SHADER = `#version 300 es
precision highp float;
uniform sampler2D source;
uniform vec3 tile;      // left, top, height in output pixels
uniform vec2 unit;      // canvas units per output pixel
uniform vec2 center;
uniform float radius;
uniform vec4 wedge;     // count, angle, start, mirrored
uniform vec4 warp;      // twirl, turn per ring, shrink exponent, ring count (1 when unused)
uniform vec2 cell;      // gap, corner radius
uniform vec3 outline;   // corner radii of a shaped canvas, border
uniform mat2 frame;     // wedge units to source texels
uniform vec2 pan;
uniform vec2 size;
uniform float density;  // source texels per canvas unit
out vec4 color;

const int GRID = 3;
const float TAU = 6.283185307179586;

// An edge is its distance from the point, then its inward normal along and around the radius.
vec3 rounded(vec3 a, vec3 b, float r) {
  float facing = dot(a.yz, b.yz);
  float spread = 1.0 - facing * facing;
  vec3 nearest = a.x < b.x ? a : b;
  if (r <= 0.0 || spread < 1e-4) return nearest;
  vec2 inside = r - vec2(a.x, b.x);
  vec2 toward = (inside - inside.yx * facing) / spread;
  if (min(toward.x, toward.y) <= 0.0) return nearest;
  float reach = sqrt(max(1e-12, dot(inside, toward)));
  return vec3(r - reach, (toward.x * a.yz + toward.y * b.yz) / reach);
}

vec3 outlineEdge(vec2 point) {
  vec2 from = abs(point) - center + outline.xy;
  vec2 facing = point.x < 0.0 ? vec2(-1.0, 1.0) : vec2(1.0);
  if (point.y < 0.0) facing.y = -1.0;
  if (min(from.x, from.y) > 0.0) {
    vec2 slope = from / (outline.xy * outline.xy);
    float level = length(from / outline.xy);
    return vec3((1.0 - level) * level / length(slope), -facing * normalize(slope));
  }
  vec2 side = outline.xy - from;
  return side.x < side.y ? vec3(side.x, -facing.x, 0.0) : vec3(side.y, 0.0, -facing.y);
}

vec4 artwork(vec2 point) {
  float reach = length(point);
  float ring = min(warp.w - 1.0, floor((1.0 - min(1.0, reach / radius)) * warp.w));
  float scale = pow(1.0 - ring / warp.w, warp.z);
  float local = reach / scale;
  float angle = (reach > 0.0 ? atan(point.y, point.x) : 0.0)
    - warp.x * (1.0 - local / radius) - ring * warp.y - wedge.z;
  angle = mod(angle, TAU);
  float index = min(wedge.x - 1.0, floor(angle / wedge.y));
  float turn = angle - index * wedge.y;
  bool flipped = wedge.w > 0.5 && mod(index, 2.0) > 0.5;
  if (flipped) turn = wedge.y - turn;

  // Twirling shears the pattern: edges get closer together and the source is minified.
  float shear = warp.x * local / radius;
  float footprint = unit.x / scale;
  float coverage = 1.0;
  if (cell.x + cell.y > 0.0) {
    // Corners are rounded before twirling, so they bend with the pattern. Widening the gap there keeps it even here.
    float inset = cell.x / 2.0;
    float bent = inset * sqrt(1.0 + shear * shear);
    float rest = wedge.y - turn;
    float side = flipped ? -1.0 : 1.0;
    float rim = radius * (1.0 - ring / warp.w);
    vec3 edges[5];
    int count = 2;
    edges[0] = vec3(local * sin(turn) - bent, sin(turn), side * cos(turn));
    edges[1] = vec3(local * sin(rest) - bent, sin(rest), -side * cos(rest));
    if (ring > 0.0) edges[count++] = vec3((rim - reach) / scale - inset, -1.0, 0.0);
    if (ring < warp.w - 1.0) edges[count++] = vec3((reach - rim + radius / warp.w) / scale - inset, 1.0, 0.0);
    if (outline.x > 0.0 && cell.y > 0.0) {
      vec3 edge = outlineEdge(point);
      vec2 along = reach > 0.0 ? point / reach : vec2(1.0, 0.0);
      vec2 facing = vec2(dot(edge.yz, along), dot(edge.yz, vec2(-along.y, along.x)));
      facing.x -= shear * facing.y;
      edges[count++] = vec3((edge.x - outline.z) / scale, facing) / length(facing);
    }
    float r = cell.y;
    if (warp.w > 1.0) {
      float span = sin(wedge.y / 2.0);
      r = min(r, max(0.0, min(radius / warp.w / scale / 2.0 - inset, (rim / scale * span - inset) / (1.0 + span))));
    }
    vec3 depth = edges[0];
    for (int i = 0; i < count; i++) {
      for (int j = i + 1; j < count; j++) {
        vec3 edge = rounded(edges[i], edges[j], r);
        if (edge.x < depth.x) depth = edge;
      }
    }
    float slope = length(vec2(depth.y + shear * depth.z, depth.z));
    coverage = clamp(depth.x / slope * float(GRID) / footprint + (cell.x > 0.0 ? 0.5 : 1.0), 0.0, 1.0);
  }

  vec2 texel = frame * (local * vec2(cos(turn), sin(turn))) - pan;
  texel = abs(mod(texel + size, 2.0 * size) - size);
  float stretch = (abs(shear) + sqrt(shear * shear + 4.0)) / 2.0;
  float level = log2(max(1.0, density * footprint * stretch / float(GRID)));
  return textureLod(source, (texel + 1.0) / (size + 2.0), level) * coverage;
}

void main() {
  vec2 pixel = tile.xy + vec2(gl_FragCoord.x, tile.z - gl_FragCoord.y) - 0.5;
  color = vec4(0.0);
  for (int y = 0; y < GRID; y++) {
    for (int x = 0; x < GRID; x++) {
      color += artwork((pixel + (vec2(x, y) + 0.5) / float(GRID)) * unit - center);
    }
  }
  color /= float(GRID * GRID);
}`;

let kaleidoscopeGpu;

function createKaleidoscopeGpu() {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { antialias: false, depth: false, stencil: false });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, code] of [[gl.VERTEX_SHADER, KALEIDOSCOPE_VERTEX_SHADER], [gl.FRAGMENT_SHADER, KALEIDOSCOPE_FRAGMENT_SHADER]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    if (!gl.isContextLost()) {
      const log = gl.getAttachedShaders(program).map(shader => gl.getShaderInfoLog(shader)).join('\n');
      console.warn('Kaleidoscope shader unavailable; using the slower renderer.', gl.getProgramInfoLog(program), log);
    }
    return null;
  }
  gl.useProgram(program);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  const uniforms = {};
  for (const name of ['tile', 'unit', 'center', 'radius', 'wedge', 'warp', 'cell', 'outline', 'frame', 'pan', 'size', 'density']) {
    uniforms[name] = gl.getUniformLocation(program, name);
  }
  return { canvas, gl, uniforms, limit: gl.getParameter(gl.MAX_TEXTURE_SIZE), texture: null };
}

/** Prepares the shader for one picture, or returns null when WebGL2 cannot draw it. */
function prepareKaleidoscopeGpu(texture, view) {
  if (kaleidoscopeGpu?.gl.isContextLost()) kaleidoscopeGpu = undefined;
  if (kaleidoscopeGpu === undefined) kaleidoscopeGpu = createKaleidoscopeGpu();
  const gpu = kaleidoscopeGpu;
  if (!gpu || Math.max(texture.canvas.width, texture.canvas.height) > gpu.limit) return null;
  const { gl, uniforms } = gpu;
  if (gpu.texture !== texture) {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, texture.canvas);
    gl.generateMipmap(gl.TEXTURE_2D);
    gpu.texture = texture;
  }
  const { pattern, frame } = view;
  const ringed = kaleidoscopeRinged(pattern);
  gl.uniform2f(uniforms.unit, view.unitX, view.unitY);
  gl.uniform2f(uniforms.center, view.width / 2, view.height / 2);
  gl.uniform1f(uniforms.radius, view.radius);
  gl.uniform4f(uniforms.wedge, pattern.segments, view.step, view.base, pattern.mirror ? 1 : 0);
  gl.uniform4f(uniforms.warp, pattern.twirl * Math.PI / 180, pattern.ringShift / 100 * view.step,
    pattern.ringShrink / 100, ringed ? pattern.rings : 1);
  gl.uniform2f(uniforms.cell, view.gap, view.corners);
  gl.uniform3f(uniforms.outline, view.outline.x, view.outline.y, view.outline.border);
  gl.uniformMatrix2fv(uniforms.frame, false, [frame.xx, frame.yx, frame.xy, frame.yy]);
  gl.uniform2f(uniforms.pan, frame.panX, frame.panY);
  gl.uniform2f(uniforms.size, texture.width, texture.height);
  gl.uniform1f(uniforms.density, frame.density);
  return gpu;
}

function drawKaleidoscopeGpuTile(gpu, x, y, width, height) {
  const { canvas, gl, uniforms } = gpu;
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  if (gl.drawingBufferWidth !== width || gl.drawingBufferHeight !== height) return null;
  gl.viewport(0, 0, width, height);
  gl.uniform3f(uniforms.tile, x, y, height);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  return gl.isContextLost() ? null : canvas;
}

/** Distance into the shape where two edges meet, given as [distance, normal along, normal around the radius]. */
function kaleidoscopeRounded([a, ar, at], [b, br, bt], radius) {
  const facing = ar * br + at * bt;
  const spread = 1 - facing * facing;
  if (radius <= 0 || spread < 1e-4) return Math.min(a, b);
  const u = radius - a;
  const v = radius - b;
  const s = (u - v * facing) / spread;
  const t = (v - u * facing) / spread;
  return s > 0 && t > 0 ? radius - Math.sqrt(Math.max(0, u * s + v * t)) : Math.min(a, b);
}

function kaleidoscopeOutlineEdge(x, y, { width, height, outline }) {
  const dx = Math.abs(x) - width / 2 + outline.x;
  const dy = Math.abs(y) - height / 2 + outline.y;
  const signX = x < 0 ? -1 : 1;
  const signY = y < 0 ? -1 : 1;
  if (dx > 0 && dy > 0) {
    const slopeX = dx / outline.x ** 2;
    const slopeY = dy / outline.y ** 2;
    const slope = Math.hypot(slopeX, slopeY);
    const level = Math.hypot(dx / outline.x, dy / outline.y);
    return [(1 - level) * level / slope, -signX * slopeX / slope, -signY * slopeY / slope];
  }
  return outline.x - dx < outline.y - dy ? [outline.x - dx, -signX, 0] : [outline.y - dy, 0, -signY];
}

/** Shows whether a point lies inside its wedge or ring section rather than in the gap around it. */
function kaleidoscopeInCell(x, y, local, turn, flipped, ring, scale, view) {
  const { pattern, radius, step, gap, corners, outline } = view;
  if (!gap && !corners) return true;
  const reach = Math.hypot(x, y);
  const shear = pattern.twirl * Math.PI / 180 * local / radius;
  const bent = gap / 2 * Math.hypot(1, shear);
  const side = flipped ? -1 : 1;
  const rest = step - turn;
  const edges = [
    [local * Math.sin(turn) - bent, Math.sin(turn), side * Math.cos(turn)],
    [local * Math.sin(rest) - bent, Math.sin(rest), -side * Math.cos(rest)],
  ];
  let rounding = corners;
  if (kaleidoscopeRinged(pattern)) {
    const rim = radius * (1 - ring / pattern.rings);
    const width = radius / pattern.rings;
    if (ring > 0) edges.push([(rim - reach) / scale - gap / 2, -1, 0]);
    if (ring < pattern.rings - 1) edges.push([(reach - rim + width) / scale - gap / 2, 1, 0]);
    const span = Math.sin(step / 2);
    rounding = Math.min(corners, Math.max(0, Math.min(width / scale / 2 - gap / 2, (rim / scale * span - gap / 2) / (1 + span))));
  }
  if (outline.x && corners) {
    const [distance, nx, ny] = kaleidoscopeOutlineEdge(x, y, view);
    const cos = reach ? x / reach : 1;
    const sin = reach ? y / reach : 0;
    const around = ny * cos - nx * sin;
    const along = nx * cos + ny * sin - shear * around;
    const length = Math.hypot(along, around);
    edges.push([(distance - outline.border) / scale / length, along / length, around / length]);
  }
  return edges.every((edge, index) => edge[0] >= 0 &&
    edges.slice(index + 1).every(other => kaleidoscopeRounded(edge, other, rounding) >= 0));
}

function drawKaleidoscopePixelTile(texture, view, left, top, width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not allocate the Kaleidoscope preview.');
  const source = texture.pixels ||= texture.canvas.getContext('2d')
    .getImageData(0, 0, texture.canvas.width, texture.canvas.height);
  const output = ctx.createImageData(width, height);
  const { pattern, radius, step, base, frame } = view;
  const wrap = (value, length) => Math.abs(((value + length) % (2 * length) + 2 * length) % (2 * length) - length);
  const grid = 2;
  for (let row = 0; row < height; row++) {
    for (let column = 0; column < width; column++) {
      let red = 0, green = 0, blue = 0, alpha = 0;
      for (let sample = 0; sample < grid * grid; sample++) {
        const x = (left + column + (sample % grid + 0.5) / grid) * view.unitX - view.width / 2;
        const y = (top + row + (Math.floor(sample / grid) + 0.5) / grid) * view.unitY - view.height / 2;
        const point = kaleidoscopeUnwarp(x, y, radius, pattern);
        const local = Math.hypot(point.x, point.y);
        const angle = ((Math.atan2(point.y, point.x) - base) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
        const index = Math.min(pattern.segments - 1, Math.floor(angle / step));
        let turn = angle - index * step;
        const flipped = pattern.mirror && index % 2 === 1;
        if (flipped) turn = step - turn;
        if (!kaleidoscopeInCell(x, y, local, turn, flipped, point.ring, point.scale, view)) continue;
        const px = local * Math.cos(turn);
        const py = local * Math.sin(turn);
        const u = 1 + Math.min(texture.width - 1, Math.floor(wrap(frame.xx * px + frame.xy * py - frame.panX, texture.width)));
        const v = 1 + Math.min(texture.height - 1, Math.floor(wrap(frame.yx * px + frame.yy * py - frame.panY, texture.height)));
        const offset = (v * source.width + u) * 4;
        const opacity = source.data[offset + 3];
        red += source.data[offset] * opacity;
        green += source.data[offset + 1] * opacity;
        blue += source.data[offset + 2] * opacity;
        alpha += opacity;
      }
      if (!alpha) continue;
      const target = (row * width + column) * 4;
      output.data[target] = red / alpha;
      output.data[target + 1] = green / alpha;
      output.data[target + 2] = blue / alpha;
      output.data[target + 3] = alpha / (grid * grid);
    }
  }
  ctx.putImageData(output, 0, 0);
  return canvas;
}

/** Draws the warped wedges over the gap color already in the buffer. */
function drawWarpedKaleidoscope(ctx, texture, pattern, { width, height, radius, step, base, gap, corners, roundness, border }) {
  const output = ctx.canvas;
  const zoom = radius / Math.min(texture.width, texture.height) * pattern.sourceZoom / 100;
  const rotation = pattern.sourceRotation * Math.PI / 180;
  const flipX = pattern.flipX ? -1 : 1;
  const flipY = pattern.flipY ? -1 : 1;
  if (roundness) {
    // The largest circle that fits a wedge of the shaped canvas.
    const half = Math.sin(step / 2);
    corners = Math.min(corners, Math.max(0, ((Math.min(width, height) / 2 - border) * half - gap / 2) / (1 + half)));
  }
  const { rx, ry } = outerShapeRadii(width, height, roundness);
  const view = {
    pattern, width, height, radius, step, base, gap, corners,
    outline: { x: rx, y: ry, border },
    unitX: width / output.width,
    unitY: height / output.height,
    frame: {
      xx: Math.cos(rotation) * flipX / zoom, xy: Math.sin(rotation) * flipX / zoom,
      yx: -Math.sin(rotation) * flipY / zoom, yy: Math.cos(rotation) * flipY / zoom,
      panX: texture.width * (pattern.panX - 0.5),
      panY: texture.height * (pattern.panY - 0.5),
      density: 1 / zoom,
    },
  };
  let gpu = prepareKaleidoscopeGpu(texture, view);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  for (let y = 0; y < output.height; y += KALEIDOSCOPE_TILE) {
    for (let x = 0; x < output.width; x += KALEIDOSCOPE_TILE) {
      const tileWidth = Math.min(KALEIDOSCOPE_TILE, output.width - x);
      const tileHeight = Math.min(KALEIDOSCOPE_TILE, output.height - y);
      let tile = gpu && drawKaleidoscopeGpuTile(gpu, x, y, tileWidth, tileHeight);
      if (!tile) {
        gpu = null;
        tile = drawKaleidoscopePixelTile(texture, view, x, y, tileWidth, tileHeight);
      }
      ctx.drawImage(tile, x, y);
    }
  }
  ctx.restore();
}
