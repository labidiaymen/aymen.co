// Glass: clear shapes that bend whatever is behind them, and melt into each
// other when they touch. Everything is one fragment shader. Each shape is a
// distance function, the shapes are blended with a smooth minimum, and the
// glass is a flat top with a rounded edge: the edge bends the light, the top
// lets it through.

const MAX_SHAPES = 8;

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
uniform float uBend;                 // how hard the edge bends the light
uniform float uFrost;                // how milky the top is
uniform float uRainbow;              // how far the colours split on the rim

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
    vec2 bend = -grad * edge * 38.0 * uScale * uBend;
    vec3 seen;
    seen.r = scene(p + bend * 1.00).r;
    seen.g = scene(p + bend * (1.0 + 0.06 * uRainbow)).g;
    seen.b = scene(p + bend * (1.0 + 0.12 * uRainbow)).b;
    // A light frost on top.
    float fr = (1.0 + 7.0 * uFrost) * uScale;
    vec3 frost = (scene(p + vec2(fr, fr * 0.3)) + scene(p - vec2(fr, fr * 0.3)) + scene(p + vec2(-fr * 0.3, fr)) + scene(p - vec2(-fr * 0.3, fr))) * 0.25;
    seen = mix(seen, frost, min(1.0, 0.7 * uFrost) * depth);
    seen += 0.06 * uFrost * depth;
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
  const uniforms = { res: u("uRes"), time: u("uTime"), scale: u("uScale"), scene: u("uScene"), box: u("uBox"), round: u("uRound"), melt: u("uMelt"), bend: u("uBend"), frost: u("uFrost"), rainbow: u("uRainbow") };
  // The settings on the page. 1 is the default look.
  const settings = { bend: 1, frost: 0.5, melt: 1, rainbow: 1 };

  // ------------------------------------------------------------ shapes

  // Positions are fractions of the stage, sizes are multiples of the scale.
  // Every shape has a velocity, so it can be thrown, and a stretch that
  // follows its speed, so it moves like something soft.
  const make = (kind, fx, fy, w, h, r) => ({ kind, fx, fy, w, h, r, x: 0, y: 0, vx: 0, vy: 0, sx: 1, sy: 1, grow: 1, alive: true });
  const shapes = [
    make("pill", 0.42, 0.5, 190, 74, 74),
    make("circle", 0.72, 0.42, 78, 78, 78),
    make("square", 0.2, 0.76, 64, 64, 26),
  ];
  // A small drop that follows the cursor. It melts into whatever it passes over.
  const drop = make("drop", 0.5, 0.5, 24, 24, 24);
  drop.grow = 0;
  drop.alive = false;
  const BUBBLES = 4;
  let W = 1, H = 1, scale = 1, dpr = 1;

  function place() { for (const s of shapes) { s.x = s.fx * W; s.y = s.fy * H; } }

  function inside(s, px, py) {
    const qx = Math.abs(px - s.x) - s.w * scale * s.sx + s.r * scale;
    const qy = Math.abs(py - s.y) - s.h * scale * s.sy + s.r * scale;
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - s.r * scale < 0;
  }

  // ------------------------------------------------------------ input

  let dragging = null, grabX = 0, grabY = 0, sceneIndex = 0;
  // Back to the loop after this long without a touch.
  const IDLE_MS = 4500;
  let lastTouch = -Infinity, looping = !reduce;
  let pointerX = 0, pointerY = 0, pointerIn = false, fineCursor = matchMedia("(hover: hover) and (pointer: fine)").matches;
  let lastMove = { x: 0, y: 0, t: 0 }, throwVX = 0, throwVY = 0;
  const local = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };

  canvas.addEventListener("pointerdown", (e) => {
    const [x, y] = local(e);
    lastTouch = performance.now();
    for (let i = shapes.length - 1; i >= 0; i--) {
      if (shapes[i].alive && inside(shapes[i], x, y)) {
        dragging = shapes[i];
        grabX = x - dragging.x;
        grabY = y - dragging.y;
        throwVX = throwVY = 0;
        lastMove = { x, y, t: performance.now() };
        canvas.setPointerCapture(e.pointerId);
        return;
      }
    }
    // A tap on empty space drops a new bubble there. The oldest one leaves.
    const bubbles = shapes.filter((s) => s.kind === "bubble");
    if (bubbles.length >= BUBBLES) shapes.splice(shapes.indexOf(bubbles[0]), 1);
    const r = 44 + Math.random() * 26;
    const b = make("bubble", 0, 0, r, r, r);
    b.x = x; b.y = y; b.grow = 0;
    shapes.push(b);
  });
  canvas.addEventListener("pointermove", (e) => {
    const [x, y] = local(e);
    pointerX = x; pointerY = y; pointerIn = e.pointerType === "mouse";
    canvas.style.cursor = dragging ? "grabbing" : shapes.some((s) => inside(s, x, y)) ? "grab" : "default";
    if (!dragging) return;
    lastTouch = performance.now();
    const now = performance.now(), dt = Math.max(1, now - lastMove.t) / 1000;
    throwVX = THREE_LERP(throwVX, (x - lastMove.x) / dt, 0.5);
    throwVY = THREE_LERP(throwVY, (y - lastMove.y) / dt, 0.5);
    lastMove = { x, y, t: now };
  });
  canvas.addEventListener("pointerleave", () => { pointerIn = false; });
  const release = () => {
    if (dragging && performance.now() - lastMove.t < 80) {
      // Let go while moving and it keeps going.
      dragging.vx = Math.max(-2600, Math.min(2600, throwVX));
      dragging.vy = Math.max(-2600, Math.min(2600, throwVY));
    }
    dragging = null;
  };
  canvas.addEventListener("pointerup", release);
  canvas.addEventListener("pointercancel", release);
  for (const type of ["selectstart", "dblclick", "contextmenu"]) host.addEventListener(type, (e) => e.preventDefault());
  function THREE_LERP(a, b, k) { return a + (b - a) * k; }

  // ------------------------------------------------------------ motion

  // The loop: the circle drifts into the pill and back out, and the square
  // floats, so the melting shows on its own. It runs whenever nobody has
  // touched the glass for a few seconds. It moves targets, and springs pull
  // the shapes toward them, so it picks up from wherever they were left.
  function choreograph(t) {
    const [pill, circle, square] = shapes;
    const k = 0.5 - 0.5 * Math.cos(t * 0.55);
    pill.tx = pill.fx * W;
    pill.ty = pill.fy * H;
    const bx = circle.fx * W, by = circle.fy * H;
    const dx = bx - pill.tx, dy = by - pill.ty, len = Math.hypot(dx, dy) || 1;
    const reach = (Math.abs(dx / len) * pill.w + Math.abs(dy / len) * pill.h + circle.w * 0.82) * scale;
    const tx = pill.tx + (dx / len) * reach, ty = pill.ty + (dy / len) * reach;
    circle.tx = bx + (tx - bx) * k;
    circle.ty = by + (ty - by) * k;
    square.tx = square.fx * W + Math.sin(t * 0.4) * 24 * scale;
    square.ty = square.fy * H + Math.cos(t * 0.33) * 14 * scale;
  }

  function move(s, dt, t) {
    if (s === dragging) {
      // The held shape follows the finger on a stiff spring, so it lags a touch.
      const tx = pointerX - grabX, ty = pointerY - grabY;
      s.vx = (tx - s.x) * 22;
      s.vy = (ty - s.y) * 22;
    } else {
      const drag = Math.pow(0.18, dt);
      s.vx *= drag;
      s.vy *= drag;
      // Bubbles rise slowly, the rest drift a little.
      if (s.kind === "bubble") s.vy -= 30 * dt;
      s.vx += Math.sin(t * 0.5 + s.w) * 4 * dt;
      s.vy += Math.cos(t * 0.43 + s.h) * 4 * dt;
      if (looping && s.tx !== undefined) {
        s.vx += ((s.tx - s.x) * 10 - s.vx * 3) * dt;
        s.vy += ((s.ty - s.y) * 10 - s.vy * 3) * dt;
      }
    }
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    // Bounce off the edges. A hard hit squashes the shape for a moment.
    const hw = s.w * scale * s.sx, hh = s.h * scale * s.sy;
    if (s.x < hw) { s.x = hw; if (s.vx < 0) { s.vx *= -0.62; s.sx = 0.82; s.sy = 1.12; } }
    if (s.x > W - hw) { s.x = W - hw; if (s.vx > 0) { s.vx *= -0.62; s.sx = 0.82; s.sy = 1.12; } }
    if (s.y < hh) { s.y = hh; if (s.vy < 0) { s.vy *= -0.62; s.sy = 0.82; s.sx = 1.12; } }
    if (s.y > H - hh) { s.y = H - hh; if (s.vy > 0) { s.vy *= -0.62; s.sy = 0.82; s.sx = 1.12; } }
    // Stretch along the direction of travel, then settle back.
    const speed = Math.hypot(s.vx, s.vy);
    const st = Math.min(0.28, speed / 4000);
    const ax = speed ? Math.abs(s.vx) / speed : 0, ay = speed ? Math.abs(s.vy) / speed : 0;
    const wantX = 1 + st * ax - st * 0.55 * ay, wantY = 1 + st * ay - st * 0.55 * ax;
    const k = 1 - Math.pow(0.002, dt);
    s.sx += (wantX - s.sx) * k;
    s.sy += (wantY - s.sy) * k;
    s.grow += (1 - s.grow) * (1 - Math.pow(0.001, dt));
  }

  // Shapes that nearly touch pull together a little, like drops of water.
  function attract(dt) {
    const list = shapes.filter((s) => s.kind !== "drop");
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j];
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
      const reach = (Math.min(a.w, a.h) + Math.min(b.w, b.h)) * scale * 1.25;
      if (d > reach) continue;
      const f = (1 - d / reach) * 60 * dt;
      if (a !== dragging) { a.vx += (dx / d) * f; a.vy += (dy / d) * f; }
      if (b !== dragging) { b.vx -= (dx / d) * f; b.vy -= (dy / d) * f; }
    }
  }

  const box = new Float32Array(MAX_SHAPES * 4);
  const round = new Float32Array(MAX_SHAPES);
  const start = performance.now();
  let last = start;
  function frame() {
    const now = performance.now();
    const t = (now - start) / 1000;
    const dt = Math.min(0.033, (now - last) / 1000);
    last = now;
    looping = !reduce && !dragging && now - lastTouch > IDLE_MS;
    choreograph(t);
    for (const s of shapes) move(s, dt, t);
    if (!looping) attract(dt);
    // The cursor drop.
    const showDrop = fineCursor && pointerIn && !dragging && !reduce;
    drop.x += (pointerX - drop.x) * (1 - Math.pow(0.0005, dt));
    drop.y += (pointerY - drop.y) * (1 - Math.pow(0.0005, dt));
    drop.grow += ((showDrop ? 1 : 0) - drop.grow) * (1 - Math.pow(0.002, dt));

    box.fill(0);
    round.fill(0);
    const all = [...shapes, drop];
    all.forEach((s, i) => {
      if (i >= MAX_SHAPES || s.grow < 0.02) return;
      const g = s.grow;
      box.set([s.x * dpr, s.y * dpr, s.w * scale * s.sx * g * dpr, s.h * scale * s.sy * g * dpr], i * 4);
      round[i] = s.r * scale * Math.min(s.sx, s.sy) * g * dpr;
    });
    gl.uniform2f(uniforms.res, canvas.width, canvas.height);
    gl.uniform1f(uniforms.time, reduce ? 0 : t);
    gl.uniform1f(uniforms.scale, scale * dpr);
    gl.uniform1i(uniforms.scene, sceneIndex);
    gl.uniform4fv(uniforms.box, box);
    gl.uniform1fv(uniforms.round, round);
    gl.uniform1f(uniforms.melt, Math.max(1, 70 * settings.melt) * scale * dpr);
    gl.uniform1f(uniforms.bend, settings.bend);
    gl.uniform1f(uniforms.frost, settings.frost);
    gl.uniform1f(uniforms.rainbow, settings.rainbow);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    requestAnimationFrame(frame);
  }

  function resize() {
    const first = W === 1;
    const oldW = W, oldH = H;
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
    if (first) { place(); choreograph(0); for (const sh of shapes) if (sh.tx !== undefined) { sh.x = sh.tx; sh.y = sh.ty; } }
    else for (const s of shapes) { s.x *= W / oldW; s.y *= H / oldH; }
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
    set(name, value) { if (name in settings) settings[name] = value; },
    // Put the three shapes back where they started and pop the bubbles.
    reset() {
      for (let i = shapes.length - 1; i >= 0; i--) if (shapes[i].kind === "bubble") shapes.splice(i, 1);
      lastTouch = -Infinity;
    },
    // For checks: throw a shape as if flicked.
    fling(i, vx, vy) { lastTouch = performance.now(); shapes[i].vx = vx; shapes[i].vy = vy; },
  };
}
