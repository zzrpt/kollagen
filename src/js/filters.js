/**
 * FILTERS.JS - Artistic photo filters
 *
 * WebGL draws the full-strength effect once per photo and keeps the result. The amount only
 * blends that result over the original, so moving the slider never runs a shader.
 */

const FILTER_COMMON = `#version 300 es
precision highp float;
uniform sampler2D source;
uniform vec2 size;
uniform float unit;     // one thousandth of the photo's average side, in pixels
uniform vec2 levels;    // darkest and lightest tone of the photo
out vec4 color;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}

// Transparent parts count as white paper.
vec3 photo(vec2 pixel, float blur) {
  vec4 texel = textureLod(source, pixel / size, log2(max(1.0, blur)));
  return texel.rgb + 1.0 - texel.a;
}

float tone(vec3 rgb) { return dot(rgb, vec3(0.299, 0.587, 0.114)); }
float leveled(float value) { return clamp((value - levels.x) / (levels.y - levels.x), 0.0, 1.0); }

vec4 onPhoto(vec3 rgb) { return vec4(rgb, 1.0) * texture(source, gl_FragCoord.xy / size).a; }
`;

const FILTER_HALFTONE = `${FILTER_COMMON}
vec4 inks(vec3 rgb) {
  float light = tone(rgb);
  rgb = clamp(mix(vec3(light), rgb, 1.3), 0.0, 1.0);
  rgb *= mix(1.0, leveled(light) / max(light, 0.02), 0.5);
  rgb = clamp(rgb, 0.0, 1.0);
  float key = 1.0 - max(rgb.r, max(rgb.g, rgb.b));
  vec3 cmy = (1.0 - rgb - key) / max(1.0 - key, 0.001);
  return vec4(cmy, key * key * (1.6 - 0.6 * key));
}

float screen(int ink, float angle, float pitch) {
  mat2 turn = mat2(cos(angle), sin(angle), -sin(angle), cos(angle));
  vec2 grid = gl_FragCoord.xy * turn / pitch;
  // Reading part of the tone right here lets dots take the shape of edges, which keeps faces readable.
  float here = inks(photo(gl_FragCoord.xy, pitch * 0.2))[ink];
  float covered = 0.0;
  for (int i = 0; i < 4; i++) {
    vec2 dotCenter = floor(grid - 0.5) + vec2(i & 1, i >> 1) + 0.5;
    float amount = mix(inks(photo(turn * dotCenter * pitch, pitch * 0.7))[ink], here, 0.45);
    float radius = sqrt(amount / 3.14159) * (1.0 + 0.32 * smoothstep(0.55, 1.0, amount));
    float edge = (radius - distance(grid, dotCenter)) * pitch;
    covered = max(covered, smoothstep(-0.7, 0.7, edge) * smoothstep(0.0, 0.03, amount));
  }
  return covered;
}

void main() {
  float pitch = max(3.0, unit * 10.5);
  vec3 rgb = vec3(0.985, 0.97, 0.935);
  rgb *= mix(vec3(1), vec3(1.0, 0.88, 0.12), screen(2, 0.0, pitch));
  rgb *= mix(vec3(1), vec3(0.05, 0.64, 0.88), screen(0, 0.2618, pitch));
  rgb *= mix(vec3(1), vec3(0.91, 0.14, 0.48), screen(1, 1.309, pitch));
  rgb *= mix(vec3(1), vec3(0.11, 0.1, 0.13), screen(3, 0.7854, pitch));
  color = onPhoto(rgb);
}`;

// Directions along contours: the gradient's structure tensor, blurred so that strokes stay calm.
const FILTER_TENSOR = `${FILTER_COMMON}
void main() {
  vec2 p = gl_FragCoord.xy;
  float d = max(1.0, unit);
  #define T(x, y) leveled(tone(photo(p + vec2(x, y) * d, d)))
  float a = T(-1, -1), b = T(0, -1), c = T(1, -1), e = T(-1, 0), f = T(1, 0), g = T(-1, 1), h = T(0, 1), i = T(1, 1);
  vec2 slope = vec2(c + 2.0 * f + i - a - 2.0 * e - g, g + 2.0 * h + i - a - 2.0 * b - c) / 4.0;
  color = vec4(slope * slope, slope.x * slope.y, 1.0);
}`;

const FILTER_SMOOTH = `${FILTER_COMMON}
uniform sampler2D flow;
uniform vec2 axis;
void main() {
  vec4 sum = vec4(0.0);
  float total = 0.0;
  for (int i = -6; i <= 6; i++) {
    float weight = exp(-float(i * i) / 14.0);
    sum += texture(flow, (gl_FragCoord.xy + axis * float(i) * max(1.0, unit * 1.2)) / size) * weight;
    total += weight;
  }
  color = sum / total;
}`;

const FILTER_FLOW = `
vec2 across(sampler2D flow, vec2 pixel) {
  vec3 t = texture(flow, pixel / size).xyz;
  float angle = 0.5 * atan(2.0 * t.z, t.x - t.y + 1e-9);
  return vec2(cos(angle), sin(angle));
}`;

// Difference of two blurs across the contour: negative on the dark side of an edge.
const FILTER_EDGES = `${FILTER_COMMON}
uniform sampler2D flow;
uniform float thickness;
${FILTER_FLOW}
void main() {
  vec2 normal = across(flow, gl_FragCoord.xy);
  float sigma = max(0.8, unit * thickness);
  vec2 sum = vec2(0.0), total = vec2(0.0);
  for (int i = -7; i <= 7; i++) {
    float x = float(i) * 0.5;
    vec2 weight = exp(-x * x / vec2(2.0, 5.12)) / vec2(1.0, 1.6);
    sum += leveled(tone(photo(gl_FragCoord.xy + normal * x * sigma, sigma * 0.6))) * weight;
    total += weight;
  }
  sum /= total;
  color = vec4(sum.x - sum.y, 0.0, 0.0, 1.0);
}`;

const FILTER_CONTOUR = `
uniform sampler2D edges;
float contour(float faint, float solid) {
  float sum = 0.0, total = 0.0;
  for (int side = -1; side <= 1; side += 2) {
    vec2 p = gl_FragCoord.xy;
    vec2 normal = across(flow, p);
    vec2 along = vec2(-normal.y, normal.x) * float(side);
    for (int i = 0; i < 9; i++) {
      float weight = exp(-float(i * i) / 30.0);
      sum += texture(edges, p / size).r * weight;
      total += weight;
      p += along * max(1.0, unit * 1.1);
      normal = across(flow, p);
      vec2 next = vec2(-normal.y, normal.x);
      along = dot(next, along) < 0.0 ? -next : next;
    }
  }
  return smoothstep(faint, solid, -sum / total);
}
`;

const FILTER_INK = `${FILTER_COMMON}
uniform sampler2D flow;
${FILTER_FLOW}
${FILTER_CONTOUR}
float hatch(float angle, float pitch, float darkness, float seed) {
  vec2 p = mat2(cos(angle), -sin(angle), sin(angle), cos(angle)) * gl_FragCoord.xy / unit;
  p.y += (noise(p * vec2(0.012, 0.02) + seed) - 0.5) * pitch * 1.5;
  float line = floor(p.y / pitch);
  float pressure = 0.55 + 0.75 * noise(vec2(p.x * 0.025 + line * 17.3, line * 3.1 + seed));
  float width = clamp(darkness, 0.0, 1.0) * pressure * 0.34;
  float offset = abs(fract(p.y / pitch) - 0.5);
  float soft = 0.7 / (pitch * unit);
  return smoothstep(-soft, soft, width - offset) * smoothstep(0.03, 0.16, darkness);
}

void main() {
  float light = pow(leveled(tone(photo(gl_FragCoord.xy, unit * 3.0))), 0.85);
  float ink = hatch(0.82, 6.4, (0.66 - light) * 2.0, 1.0);
  ink = max(ink, hatch(-0.7, 6.0, (0.42 - light) * 2.6, 9.0));
  ink = max(ink, hatch(0.08, 5.4, (0.24 - light) * 4.0, 21.0));
  ink = max(ink, smoothstep(0.09, 0.03, light) * 0.92);
  ink = max(ink, contour(0.012, 0.034));
  vec2 grain = gl_FragCoord.xy / unit;
  ink *= 0.86 + 0.14 * noise(grain * 0.9);
  vec3 paper = vec3(0.975, 0.96, 0.925) - 0.03 * noise(grain * 0.5) - 0.015 * noise(grain * 0.04);
  color = onPhoto(mix(paper, vec3(0.1, 0.1, 0.14), ink));
}`;

// Three translucent inks, each printed slightly out of place and broken up by grain.
const FILTER_RISO = `${FILTER_COMMON}
float grained(float amount, float seed) {
  vec2 cell = floor(gl_FragCoord.xy / max(1.0, unit * 1.15));
  float density = 0.9 + 0.2 * noise(gl_FragCoord.xy / unit * 0.02 + seed);
  float threshold = mix(0.04, 0.96, hash(cell + seed * 71.0));
  return smoothstep(-0.22, 0.22, amount * density - threshold) * smoothstep(0.0, 0.08, amount);
}

vec3 ink(vec2 offset) { return photo(gl_FragCoord.xy + offset * unit, unit * 1.6); }

void main() {
  vec3 forBlue = ink(vec2(0.0)), forCoral = ink(vec2(2.6, -1.7)), forYellow = ink(vec2(-2.1, 2.3));
  float light = leveled(tone(forBlue));
  float cool = clamp((forBlue.b - forBlue.r) * 1.5, 0.0, 1.0);
  float warm = clamp((forCoral.r - max(forCoral.g, forCoral.b * 0.9)) * 2.1, 0.0, 1.0);
  // Coral already darkens warm areas, so blue holds back there.
  float blue = clamp((pow(1.0 - light, 1.5) + cool * 0.3 * (1.0 - light * 0.6)) * (1.0 - 0.75 * warm), 0.0, 0.97);
  float middle = leveled(tone(forCoral));
  float coral = clamp(warm + 0.3 * smoothstep(1.0, 0.35, middle) * (1.0 - cool), 0.0, 0.96);
  float yellow = clamp((min(forYellow.r, forYellow.g) - forYellow.b) * 1.9, 0.0, 0.95);
  vec3 rgb = vec3(0.97, 0.955, 0.915);
  rgb *= mix(vec3(1), vec3(1.0, 0.84, 0.2), grained(yellow, 3.0));
  rgb *= mix(vec3(1), vec3(1.0, 0.4, 0.4), grained(coral, 5.0));
  rgb *= mix(vec3(1), vec3(0.17, 0.27, 0.6), grained(blue, 7.0));
  color = onPhoto(rgb);
}`;

// Averages the calmest of eight directions around a point, stretched along contours: paint without blurred edges.
const FILTER_PAINT = `${FILTER_COMMON}
uniform sampler2D flow;
uniform float radius;
${FILTER_FLOW}
void main() {
  vec3 t = texture(flow, gl_FragCoord.xy / size).xyz;
  float stretch = 1.0 + sqrt((t.x - t.y) * (t.x - t.y) + 4.0 * t.z * t.z) / (t.x + t.y + 1e-5);
  vec2 normal = across(flow, gl_FragCoord.xy);
  float reach = max(2.0, radius * unit);
  mat2 brush = mat2(normal * reach / stretch, vec2(-normal.y, normal.x) * reach * stretch);
  vec4 mean[8];
  vec3 square[8];
  for (int k = 0; k < 8; k++) { mean[k] = vec4(0.0); square[k] = vec3(0.0); }
  for (int y = -4; y <= 4; y++) {
    for (int x = -4; x <= 4; x++) {
      vec2 v = vec2(x, y) / 4.0;
      if (dot(v, v) > 1.0) continue;
      vec3 c = photo(gl_FragCoord.xy + brush * v, reach / 4.0);
      float weights[8];
      float total = 0.0;
      vec2 d = v;
      for (int turn = 0; turn < 2; turn++) {
        vec2 bend = 0.5 - 4.45 * d * d;
        vec4 z = max(vec4(0.0), vec4(d.y + bend.x, -d.x + bend.y, -d.y + bend.x, d.x + bend.y));
        z *= z;
        for (int k = 0; k < 4; k++) weights[k * 2 + turn] = z[k];
        total += z.x + z.y + z.z + z.w;
        d = 0.70711 * vec2(v.x - v.y, v.x + v.y);
      }
      float fade = exp(-3.125 * dot(v, v)) / max(total, 1e-4);
      for (int k = 0; k < 8; k++) {
        float weight = weights[k] * fade;
        mean[k] += vec4(c * weight, weight);
        square[k] += c * c * weight;
      }
    }
  }
  vec4 sum = vec4(0.0);
  for (int k = 0; k < 8; k++) {
    float amount = max(mean[k].w, 1e-5);
    vec3 c = mean[k].rgb / amount;
    vec3 spread = abs(square[k] / amount - c * c);
    float weight = 1.0 / (1.0 + pow(3000.0 * (spread.r + spread.g + spread.b), 4.0));
    sum += vec4(c, 1.0) * max(weight, 1e-9);
  }
  color = vec4(sum.rgb / sum.a, 1.0);
}`;

const FILTER_CARTOON = `${FILTER_COMMON}
uniform sampler2D flow;
uniform sampler2D paint;
${FILTER_FLOW}
${FILTER_CONTOUR}
void main() {
  vec3 rgb = texture(paint, gl_FragCoord.xy / size).rgb;
  float light = tone(rgb);
  float level = mix(light, leveled(light), 0.45) * 6.0;
  float banded = (floor(level) + smoothstep(0.38, 0.62, fract(level))) / 6.0;
  float target = mix(0.07, 0.985, pow(banded, 0.95));
  rgb = mix(vec3(light), rgb, 1.4) * target / max(light, 0.03);
  // Colors too bright to show fade toward their own lightness instead of clipping to another hue.
  float peak = max(rgb.r, max(rgb.g, rgb.b));
  if (peak > 1.0) rgb = mix(vec3(target), rgb, clamp((1.0 - target) / (peak - target), 0.0, 1.0));
  rgb = mix(clamp(rgb, 0.0, 1.0), vec3(0.07, 0.06, 0.1), contour(0.014, 0.03));
  color = onPhoto(rgb);
}`;

// Bristle streaks along the strokes. The last channel is the thickness of the paint.
const FILTER_BRISTLES = `${FILTER_COMMON}
uniform sampler2D flow;
uniform sampler2D paint;
${FILTER_FLOW}
void main() {
  vec4 sum = vec4(0.0);
  float total = 0.0;
  for (int side = -1; side <= 1; side += 2) {
    vec2 p = gl_FragCoord.xy;
    vec2 normal = across(flow, p);
    vec2 along = vec2(-normal.y, normal.x) * float(side);
    for (int i = 0; i < 14; i++) {
      float weight = exp(-float(i * i) / 60.0);
      vec2 grain = p / unit;
      float bristle = 0.55 * noise(grain * 0.42) + 0.45 * noise(grain * 0.18 + 40.0);
      sum += vec4(texture(paint, p / size).rgb, bristle) * weight;
      total += weight;
      p += along * max(1.0, unit * 2.2);
      normal = across(flow, p);
      vec2 next = vec2(-normal.y, normal.x);
      along = dot(next, along) < 0.0 ? -next : next;
    }
  }
  color = sum / total;
  color.a = (color.a - 0.5) * 2.2 + tone(color.rgb) * 0.7;
}`;

const FILTER_OIL = `${FILTER_COMMON}
uniform sampler2D strokes;
void main() {
  float d = max(1.0, unit * 1.2);
  #define PAINT(x, y) texture(strokes, (gl_FragCoord.xy + vec2(x, y) * d) / size)
  vec3 rgb = PAINT(0, 0).rgb;
  vec2 slope = vec2(PAINT(1, 0).a - PAINT(-1, 0).a, PAINT(0, 1).a - PAINT(0, -1).a);
  float shine = clamp(dot(slope, vec2(0.6, -0.8)), -0.5, 0.5);
  float light = tone(rgb);
  rgb = mix(vec3(light), rgb, 1.28);
  rgb = mix(rgb, rgb * rgb * (3.0 - 2.0 * rgb), 0.3);
  rgb *= 1.0 - shine * 0.85;
  rgb += max(0.0, -shine - 0.06) * 0.35;
  color = onPhoto(clamp(rgb, 0.0, 1.0));
}`;

const FILTER_FLOW_PASSES = [
  { code: FILTER_TENSOR, to: 'a' },
  { code: FILTER_SMOOTH, from: { flow: 'a' }, to: 'b', set: { axis: [1, 0] } },
  { code: FILTER_SMOOTH, from: { flow: 'b' }, to: 'a', set: { axis: [0, 1] } },
];

/** Each pass draws into a named buffer; the last one, without a target, draws the result. */
const IMAGE_FILTERS = Object.freeze({
  halftone: [{ code: FILTER_HALFTONE }],
  riso: [{ code: FILTER_RISO }],
  cartoon: [
    ...FILTER_FLOW_PASSES,
    { code: FILTER_PAINT, from: { flow: 'a' }, to: 'c', set: { radius: 5 } },
    { code: FILTER_EDGES, from: { flow: 'a' }, to: 'b', set: { thickness: 1.9 } },
    { code: FILTER_CARTOON, from: { flow: 'a', edges: 'b', paint: 'c' } },
  ],
  ink: [
    ...FILTER_FLOW_PASSES,
    { code: FILTER_EDGES, from: { flow: 'a' }, to: 'b', set: { thickness: 1.25 } },
    { code: FILTER_INK, from: { flow: 'a', edges: 'b' } },
  ],
  oil: [
    ...FILTER_FLOW_PASSES,
    { code: FILTER_PAINT, from: { flow: 'a' }, to: 'c', set: { radius: 13 } },
    { code: FILTER_BRISTLES, from: { flow: 'a', paint: 'c' }, to: 'b' },
    { code: FILTER_OIL, from: { strokes: 'b' } },
  ],
});

let filterGpu;
const filteredPhotos = new WeakMap();

function createFilterGpu() {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { antialias: false, depth: false, stencil: false });
  if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) return null;
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  const texture = filter => {
    const created = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, created);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return created;
  };
  const buffers = {};
  for (const name of ['a', 'b', 'c']) buffers[name] = { texture: texture(gl.LINEAR), frame: gl.createFramebuffer() };
  return { canvas, gl, source: texture(gl.LINEAR_MIPMAP_LINEAR), buffers, programs: new Map() };
}

function getFilterGpu() {
  if (filterGpu?.gl.isContextLost()) filterGpu = undefined;
  if (filterGpu === undefined) filterGpu = createFilterGpu();
  return filterGpu;
}

/** Starts building a shader. Asking for its status would wait, so that is left to filterProgram. */
function startFilterProgram({ gl, programs }, code) {
  if (programs.has(code)) return programs.get(code);
  const program = gl.createProgram();
  for (const [type, text] of [[gl.VERTEX_SHADER, KALEIDOSCOPE_VERTEX_SHADER], [gl.FRAGMENT_SHADER, code]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, text);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  const entry = { program, checked: false };
  programs.set(code, entry);
  return entry;
}

function filterProgram(gpu, code) {
  const { gl } = gpu;
  const entry = startFilterProgram(gpu, code);
  const { program } = entry;
  if (!entry.checked && !gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const log = gl.getAttachedShaders(program).map(shader => gl.getShaderInfoLog(shader)).join('\n');
    throw new Error(`Filter shader unavailable. ${gl.getProgramInfoLog(program)} ${log}`);
  }
  entry.checked = true;
  return program;
}

/** Builds all shaders in the background where the browser can, so opening the tab stays smooth. */
async function prepareFilterShaders() {
  const gpu = getFilterGpu();
  if (!gpu) return;
  const { gl } = gpu;
  const parallel = gl.getExtension('KHR_parallel_shader_compile');
  const entries = Object.values(IMAGE_FILTERS).flat().map(({ code }) => startFilterProgram(gpu, code));
  while (parallel && !gl.isContextLost() &&
      entries.some(({ program }) => !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR))) {
    await new Promise(resolve => setTimeout(resolve, 30));
  }
}

/** The tones that count as black and white, ignoring small dark and light spots. */
function photoLevels(source) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 48;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 48, 48);
  ctx.drawImage(source, 0, 0, 48, 48);
  const { data } = ctx.getImageData(0, 0, 48, 48);
  const tones = [];
  for (let i = 0; i < data.length; i += 4) tones.push((data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114) / 255);
  tones.sort((a, b) => a - b);
  const low = Math.min(0.35, tones[Math.floor(tones.length * 0.03)]);
  // Flat photos keep some of their flatness instead of turning noise into strokes.
  return [low, Math.max(low + 0.35, tones[Math.floor(tones.length * 0.97)])];
}

/** Draws one filter at full strength over the photo already in `canvas`. Zoom enlarges dots and strokes. */
function applyPhotoFilter(canvas, filter, zoom = 1) {
  const gpu = getFilterGpu();
  if (!gpu) return false;
  const { gl } = gpu;
  const { width, height } = canvas;
  const levels = photoLevels(canvas);
  if (gpu.canvas.width !== width) gpu.canvas.width = width;
  if (gpu.canvas.height !== height) gpu.canvas.height = height;
  gl.viewport(0, 0, width, height);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, gpu.source);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
  gl.generateMipmap(gl.TEXTURE_2D);
  const passes = IMAGE_FILTERS[filter];
  for (const name of new Set(passes.map(pass => pass.to).filter(Boolean))) {
    const buffer = gpu.buffers[name];
    gl.bindTexture(gl.TEXTURE_2D, buffer.texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, width, height, 0, gl.RGBA, gl.HALF_FLOAT, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer.frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, buffer.texture, 0);
  }
  for (const { code, from = {}, to, set = {} } of passes) {
    const program = filterProgram(gpu, code);
    const at = name => gl.getUniformLocation(program, name);
    gl.useProgram(program);
    gl.bindFramebuffer(gl.FRAMEBUFFER, to ? gpu.buffers[to].frame : null);
    gl.uniform2f(at('size'), width, height);
    gl.uniform1f(at('unit'), Math.sqrt(width * height) / 1000 * zoom);
    gl.uniform2f(at('levels'), ...levels);
    for (const [name, value] of Object.entries(set)) {
      if (Array.isArray(value)) gl.uniform2f(at(name), ...value);
      else gl.uniform1f(at(name), value);
    }
    [['source', gpu.source], ...Object.entries(from).map(([name, buffer]) => [name, gpu.buffers[buffer].texture])]
      .forEach(([name, texture], index) => {
        gl.activeTexture(gl.TEXTURE0 + index);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.uniform1i(at(name), index);
      });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  // Intermediate results are only needed while drawing.
  for (const { texture } of Object.values(gpu.buffers)) {
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, 1, 1, 0, gl.RGBA, gl.HALF_FLOAT, null);
  }
  if (gl.isContextLost()) return false;
  const ctx = canvas.getContext('2d');
  ctx.globalCompositeOperation = 'copy';
  ctx.drawImage(gpu.canvas, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  return true;
}

/** The photo with its filter at full strength, or null when this device cannot draw it. */
function filteredPhoto({ img, filter }, limit) {
  const cached = filteredPhotos.get(img);
  if (cached?.filter === filter && cached.limit === limit) return cached.canvas;
  if (!getFilterGpu()) return null;
  const longest = Math.max(img.width, img.height);
  // Small photos are enlarged so that dots and strokes stay crisp.
  const scale = Math.min(limit, Math.max(1280, longest)) / longest;
  const canvas = cached?.canvas || document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(img.width * scale));
  canvas.height = Math.max(1, Math.round(img.height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  filteredPhotos.delete(img);
  try {
    if (!applyPhotoFilter(canvas, filter)) return null;
  } catch (error) {
    console.error('Could not draw the filter:', error);
    filterGpu = null;
    return null;
  }
  filteredPhotos.set(img, { filter, limit, canvas });
  return canvas;
}

/**
 * Draws a photo with its filter blended in. Both layers together are exactly as opaque as asked.
 * Many photos share a smaller working size, which bounds memory without changing the look.
 */
function drawFilteredPhoto(ctx, image, opacity, photoCount, x, y, width, height) {
  const effect = image.filterAmount > 0 ? filteredPhoto(image, photoCount > 8 ? 1280 : 2048) : null;
  const strength = effect ? opacity * image.filterAmount / 100 : 0;
  if (strength < 1) {
    ctx.globalAlpha = opacity * (1 - (effect ? image.filterAmount / 100 : 0)) / (1 - strength);
    ctx.drawImage(image.img, x, y, width, height);
  }
  if (!effect) return;
  ctx.globalAlpha = strength;
  // Smooth downscaling keeps small dots from forming moire patterns.
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(effect, x, y, width, height);
}

function validateImageFilter({ filter, filterAmount = 100 }) {
  if (!Object.prototype.hasOwnProperty.call(IMAGE_FILTERS, filter) ||
      !Number.isFinite(filterAmount) || filterAmount < 0 || filterAmount > 100) {
    throw new Error('Unsupported image filter.');
  }
  return { filter, filterAmount };
}

function drawFilterTile(tile, image) {
  const canvas = tile.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawPhotoCover(ctx, image.img, 0, 0, canvas.width, canvas.height);
  return canvas;
}

class FilterControls {
  constructor(app) {
    this.app = app;
    this.root = document.getElementById('adjustment-filter');
    this.tiles = [...document.querySelectorAll('[data-image-filter]')];
    this.tiles.forEach(tile => tile.addEventListener('click', () => this.choose(tile.dataset.imageFilter || null)));
    document.getElementById('reset-filter').addEventListener('click', () => this.choose(null));
    document.getElementById('adj-filter').addEventListener('input', event => {
      if (this.image?.filter) app.collage.setImageFilter(this.index, { filterAmount: Number(event.target.value) });
    });
    document.getElementById('filter-all-images').addEventListener('change', event => {
      app.withHistoryTransaction('filter-scope', () => app.collage.setFilterScope(event.target.checked, this.index));
      this.sync();
    });
  }

  get index() {
    const { collage } = this.app;
    if (collage?.mode === 'kaleidoscope') return 0;
    // Undo clears the selection but leaves the tray open; it keeps working on the same photo.
    return collage?.selectedImageIndex ?? this.lastIndex ?? null;
  }

  get image() {
    return this.app.collage?.images[this.index];
  }

  choose(filter) {
    const { image, app } = this;
    if (!image || (image.filter || null) === filter) return;
    app.sliders?.finish();
    const values = { filter, filterAmount: image.filterAmount || 100 };
    const change = () => app.withHistoryTransaction('filter', () => app.collage.setImageFilter(this.index, values));
    if (app.glide) app.glide.dissolve(change);
    else change();
    this.sync();
  }

  sync() {
    this.lastIndex = this.index;
    const { image } = this;
    this.tiles.forEach(tile => {
      tile.setAttribute('aria-pressed', String((tile.dataset.imageFilter || null) === (image?.filter || null)));
    });
    SliderControls.setValue('adj-filter', image?.filterAmount ?? 100);
    document.getElementById('adj-filter').disabled = !image?.filter;
    const shared = this.app.collage?.filterAll ?? false;
    document.getElementById('filter-all-images').checked = shared;
    const reset = document.getElementById('reset-filter');
    reset.title = shared ? 'Reset filter for all images' : 'Reset filter for this image';
    reset.setAttribute('aria-label', reset.title);
  }

  /** Shows the filters on this photo: first the plain photo, then each look once its shader is ready. */
  open() {
    this.sync();
    const { image } = this;
    if (image && this.previewed !== image.img) {
      this.previewed = null;
      for (const tile of this.tiles) drawFilterTile(tile, image);
    }
    prepareFilterShaders().then(() => requestAnimationFrame(() => {
      const { image } = this;
      if (!image || this.previewed === image.img || !this.root.getClientRects().length) return;
      this.previewed = image.img;
      let supported = Boolean(getFilterGpu());
      for (const tile of this.tiles) {
        const filter = tile.dataset.imageFilter;
        const canvas = drawFilterTile(tile, image);
        try {
          if (filter && supported) supported = applyPhotoFilter(canvas, filter, 3.2);
        } catch (error) {
          console.error('Could not preview the filter:', error);
          filterGpu = null;
          supported = false;
        }
      }
      this.tiles.forEach(tile => { tile.disabled = Boolean(tile.dataset.imageFilter) && !supported; });
      document.getElementById('filter-unsupported').hidden = supported;
    }));
  }
}
