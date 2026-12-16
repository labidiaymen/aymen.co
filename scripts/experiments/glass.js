// Glass: clear shapes that bend whatever is behind them, and melt into each
// other when they touch. Everything is one fragment shader. Each shape is a
// distance function, the shapes are blended with a smooth minimum, and the
// glass is a flat top with a rounded edge: the edge bends the light, the top
// lets it through.

const MAX_SHAPES = 4;

const VERTEX = /* glsl */ `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`;

const FRAGMENT = /* glsl */ `#version 300 es
precision highp float;
out vec4 outColor;
uniform vec2 uRes;
uniform float uTime;
uniform float uScale;
uniform int uScene;
uniform vec4 uBox[${MAX_SHAPES}];     // centre x, y, half width, half height (pixels)
uniform float uRound[${MAX_SHAPES}];  // corner radius
uniform float uMelt;                 // how far the shapes reach to merge

// ---------------------------------------------------------------- backgrounds

float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }

vec3 gridScene(vec2 p) {
  vec2 uv = p / uRes;
  vec3 c = mix(vec3(0.93, 0.93, 0.95), vec3(0.36, 0.38, 0.43), smoothstep(0.1, 1.25, uv.x * 0.55 + uv.y * 0.75));
  float cell = 190.0 * uScale;
  vec2 g = abs(fract(p / cell + 0.5) - 0.5) * cell;
  float line = 1.0 - smoothstep(0.0, 1.2, min(g.x, g.y));
  return mix(c, vec3(0.12, 0.13, 0.16), line * 0.55);
}

vec3 sunsetScene(vec2 p) {
  vec2 uv = p / uRes;
  float t = uv.x * 0.62 - uv.y * 0.55 + 0.45 + 0.04 * sin(uTime * 0.3 + uv.y * 3.0);
  vec3 a = vec3(0.98, 0.36, 0.12), b = vec3(0.99, 0.80, 0.35), c = vec3(0.30, 0.82, 0.92), d = vec3(0.10, 0.55, 0.95);
  vec3 col = t < 0.35 ? mix(a, b, t / 0.35) : t < 0.6 ? mix(b, c, (t - 0.35) / 0.25) : mix(c, d, clamp((t - 0.6) / 0.4, 0.0, 1.0));
  return col + (hash(p) - 0.5) * 0.015;
}

// Soft warm petals turning slowly on a blue field.
vec3 bloomScene(vec2 p) {
  vec2 uv = (p - uRes * 0.5) / (uRes.y * 0.5);
  vec3 col = mix(vec3(0.42, 0.60, 0.78), vec3(0.16, 0.27, 0.42), clamp(length(uv - vec2(0.6, -0.6)) * 0.6, 0.0, 1.0));
  float a = atan(uv.y, uv.x) + uTime * 0.08;
  float r = length(uv);
  for (int i = 0; i < 6; i++) {
    float k = float(i);
    float ang = k * 1.0472 + 0.2 * sin(uTime * 0.25 + k);
    vec2 dir = vec2(cos(ang + uTime * 0.08), sin(ang + uTime * 0.08));
    vec2 q = uv - dir * 0.42;
    float along = dot(q, dir), across = dot(q, vec2(-dir.y, dir.x));
    float petal = smoothstep(0.25, 0.7, exp(-(along * along) / 0.05 - (across * across) / 0.012));
    vec3 warm = mix(vec3(1.0, 0.42, 0.18), vec3(1.0, 0.72, 0.45), 0.5 + 0.5 * sin(k * 1.7));
    col = mix(col, warm * (0.8 + 0.35 * petal), petal);
  }
  float core = exp(-r * r / 0.02);
  col = mix(col, vec3(1.0, 0.85, 0.55), core * 0.8);
  // The stem.
  float stem = exp(-pow((uv.x + 0.04 * uv.y) / 0.012, 2.0)) * step(0.12, uv.y);
  col = mix(col, vec3(0.85, 0.45, 0.2), stem * 0.9);
  return col;
}

vec3 scene(vec2 p) {
  if (uScene == 0) return gridScene(p);
  if (uScene == 1) return sunsetScene(p);
  return bloomScene(p);
}

// ---------------------------------------------------------------- shapes

float roundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

float smin(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - h * h * k * 0.25;
}

float field(vec2 p) {
  float d = 1e5;
  for (int i = 0; i < ${MAX_SHAPES}; i++) {
    vec4 b = uBox[i];
    if (b.z <= 0.0) continue;
    d = smin(d, roundBox(p - b.xy, b.zw, uRound[i]), uMelt);
  }
  return d;
}

// ---------------------------------------------------------------- glass

void main() {
  vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  float d = field(p);
  vec3 back = scene(p);

  // A soft shadow under the glass.
  float shadow = exp(-max(field(p - vec2(0.0, 14.0) * uScale), 0.0) / (28.0 * uScale)) * 0.16;
  vec3 col = back * (1.0 - shadow * step(0.0, d));

  if (d < 1.5) {
    float e = 1.0;
    vec2 grad = normalize(vec2(field(p + vec2(e, 0.0)) - field(p - vec2(e, 0.0)), field(p + vec2(0.0, e)) - field(p - vec2(0.0, e))) + 1e-6);
    float bevel = 46.0 * uScale;
    float depth = clamp(-d / bevel, 0.0, 1.0);     // 0 at the edge, 1 on the flat top
    float edge = pow(1.0 - depth, 2.2);

    // The edge pulls the background inward, like a thick lens. Each colour bends
    // a little differently, which leaves a thin rainbow on the rim.
    vec2 bend = -grad * edge * 38.0 * uScale;
    vec3 seen;
    seen.r = scene(p + bend * 1.00).r;
    seen.g = scene(p + bend * 1.06).g;
    seen.b = scene(p + bend * 1.12).b;
    // A light frost on top.
    vec3 frost = (scene(p + vec2(3.0, 1.0)) + scene(p - vec2(3.0, 1.0)) + scene(p + vec2(-1.0, 3.0)) + scene(p - vec2(-1.0, 3.0))) * 0.25;
    seen = mix(seen, frost, 0.35 * depth);
    seen = seen * 1.04 + 0.035;

    // Light from the top left catches the upper edge; the lower edge darkens.
    vec2 light = normalize(vec2(-0.6, -0.8));
    float facing = dot(-grad, light);
    seen += vec3(1.0) * pow(edge, 3.0) * max(facing, 0.0) * 0.45;
    seen -= vec3(0.12) * pow(edge, 2.0) * max(-facing, 0.0);
    // A thin bright line right on the rim.
    float rim = 1.0 - smoothstep(0.0, 2.2, abs(d + 1.0));
    seen = mix(seen, vec3(1.0), rim * 0.55);

    float inside = 1.0 - smoothstep(-0.75, 0.75, d);
    col = mix(col, seen, inside);
  }
  outColor = vec4(col, 1.0);
}`;

export function start(host, { onScene } = {}) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canvas = document.createElement("canvas");
  canvas.className = "gs-canvas";
  host.appendChild(canvas);
  const gl = canvas.getContext("webgl2", { antialias: false, preserveDrawingBuffer: location.search.includes("debug") });
  if (!gl) throw new Error("WebGL2 is not available");

  const compile = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const program = gl.createProgram();
  gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(program, "aPos");
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
  const u = (name) => gl.getUniformLocation(program, name);
  const uniforms = { res: u("uRes"), time: u("uTime"), scale: u("uScale"), scene: u("uScene"), box: u("uBox"), round: u("uRound"), melt: u("uMelt") };

  // ------------------------------------------------------------ shapes

  // Positions are fractions of the stage, sizes are multiples of the scale.
  const shapes = [
    { name: "pill", fx: 0.42, fy: 0.5, w: 190, h: 74, r: 74 },
    { name: "circle", fx: 0.72, fy: 0.42, w: 78, h: 78, r: 78 },
    { name: "square", fx: 0.2, fy: 0.76, w: 64, h: 64, r: 26 },
  ];
  let W = 1, H = 1, scale = 1, dpr = 1;
  for (const s of shapes) { s.x = 0; s.y = 0; s.placed = false; }

  function layout() {
    for (const s of shapes) {
      if (!s.placed || s.userMoved !== true) { s.x = s.fx * W; s.y = s.fy * H; s.placed = true; }
      s.x = Math.min(W - s.w * scale, Math.max(s.w * scale, s.x));
      s.y = Math.min(H - s.h * scale, Math.max(s.h * scale, s.y));
    }
  }

  function inside(s, px, py) {
    const qx = Math.abs(px - s.x) - s.w * scale + s.r * scale;
    const qy = Math.abs(py - s.y) - s.h * scale + s.r * scale;
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - s.r * scale < 0;
  }

  // ------------------------------------------------------------ input

  let dragging = null, grabX = 0, grabY = 0, demo = !reduce, sceneIndex = 0;
  const local = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  canvas.addEventListener("pointerdown", (e) => {
    const [x, y] = local(e);
    for (let i = shapes.length - 1; i >= 0; i--) {
      if (inside(shapes[i], x, y)) {
        demo = false;
        dragging = shapes[i];
        grabX = x - dragging.x;
        grabY = y - dragging.y;
        canvas.setPointerCapture(e.pointerId);
        return;
      }
    }
  });
  canvas.addEventListener("pointermove", (e) => {
    const [x, y] = local(e);
    canvas.style.cursor = dragging ? "grabbing" : shapes.some((s) => inside(s, x, y)) ? "grab" : "default";
    if (!dragging) return;
    dragging.x = x - grabX;
    dragging.y = y - grabY;
    dragging.userMoved = true;
  });
  const release = () => { dragging = null; };
  canvas.addEventListener("pointerup", release);
  canvas.addEventListener("pointercancel", release);
  for (const type of ["selectstart", "dblclick", "contextmenu"]) host.addEventListener(type, (e) => e.preventDefault());

  // ------------------------------------------------------------ loop

  // Until someone touches it, the circle drifts into the pill and back out,
  // and the square floats, so the melting shows on its own.
  function choreograph(t) {
    const [pill, circle, square] = shapes;
    const k = 0.5 - 0.5 * Math.cos(t * 0.55);
    pill.x = pill.fx * W;
    pill.y = pill.fy * H;
    const bx = circle.fx * W, by = circle.fy * H;
    const dx = bx - pill.x, dy = by - pill.y, len = Math.hypot(dx, dy) || 1;
    const reach = (Math.abs(dx / len) * pill.w + Math.abs(dy / len) * pill.h + circle.w * 0.82) * scale;
    const tx = pill.x + (dx / len) * reach, ty = pill.y + (dy / len) * reach;
    circle.x = bx + (tx - bx) * k;
    circle.y = by + (ty - by) * k;
    square.x = square.fx * W + Math.sin(t * 0.4) * 24 * scale;
    square.y = square.fy * H + Math.cos(t * 0.33) * 14 * scale;
  }

  const box = new Float32Array(MAX_SHAPES * 4);
  const round = new Float32Array(MAX_SHAPES);
  const start = performance.now();
  function frame() {
    const t = (performance.now() - start) / 1000;
    if (demo) choreograph(t);
    box.fill(0);
    shapes.forEach((s, i) => {
      box.set([s.x * dpr, s.y * dpr, s.w * scale * dpr, s.h * scale * dpr], i * 4);
      round[i] = s.r * scale * dpr;
    });
    gl.uniform2f(uniforms.res, canvas.width, canvas.height);
    gl.uniform1f(uniforms.time, reduce ? 0 : t);
    gl.uniform1f(uniforms.scale, scale * dpr);
    gl.uniform1i(uniforms.scene, sceneIndex);
    gl.uniform4fv(uniforms.box, box);
    gl.uniform1fv(uniforms.round, round);
    gl.uniform1f(uniforms.melt, 70 * scale * dpr);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    requestAnimationFrame(frame);
  }

  function resize() {
    W = host.clientWidth;
    H = host.clientHeight;
    if (!W || !H) return;
    dpr = Math.min(devicePixelRatio, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = W + "px";
    canvas.style.height = H + "px";
    gl.viewport(0, 0, canvas.width, canvas.height);
    // Size the glass to the stage, a little smaller on a phone.
    scale = Math.min(W / 1000, H / 620, 1);
    if (W < 600) {
      // On a narrow screen, stack them: pill on top, the others below.
      Object.assign(shapes[0], { fx: 0.5, fy: 0.36 });
      Object.assign(shapes[1], { fx: 0.3, fy: 0.66 });
      Object.assign(shapes[2], { fx: 0.74, fy: 0.84 });
      scale = Math.min(W / 460, 1);
    }
    layout();
  }
  new ResizeObserver(resize).observe(host);
  resize();
  requestAnimationFrame(frame);

  const SCENES = ["grid", "sunset", "bloom"];
  return {
    setScene(name) {
      const i = SCENES.indexOf(name);
      if (i < 0) return;
      sceneIndex = i;
      onScene?.(name);
    },
  };
}
