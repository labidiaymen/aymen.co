// Workbook: a small spreadsheet in 3D. Three sheets float one above the
// other: inputs at the bottom, a year of months in the middle, a summary on
// top. Every formula that reads another cell is a line between the two.
// When an input changes, a pulse runs up those lines and every cell it
// reaches lights up and takes its new value.

import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

// ---------------------------------------------------------------- the book

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const k = (v) => {
  const a = Math.abs(v), s = v < 0 ? "−" : "";
  if (a >= 1e6) return s + (a / 1e6).toFixed(2) + "M";
  if (a >= 1e4) return s + (a / 1e3).toFixed(1) + "k";
  return s + Math.round(a).toLocaleString("en-US");
};
const money = (v) => k(v);
const pctf = (v) => (v * 100).toFixed(1) + "%";

// A sheet is a grid: a header row, a label column, then value columns.
const SHEETS = [
  { id: "in", name: "Inputs", head: ["", "Value"], rows: ["Price per cup", "Cups a day, first month", "Growth a month", "Cost per cup", "Rent a month", "Staff a month"], y: 0 },
  { id: "mo", name: "Months", head: ["", ...MONTHS], rows: ["Cups", "Revenue", "Cost of goods", "Rent and staff", "Profit"], y: 3.2 },
  { id: "su", name: "Summary", head: ["", "Year"], rows: ["Revenue", "Costs", "Profit", "Margin", "Best month", "First profit"], y: 6.4 },
];

function buildBook() {
  const cells = new Map();
  const add = (id, sheet, c, r, deps, f, fmt, text, input) => cells.set(id, { id, sheet, c, r, deps, f, fmt, text, input, v: 0, level: 0 });
  const I = (n) => "in." + n;
  add(I(0), "in", 1, 0, [], null, (v) => v.toFixed(2), "an input", { min: 2, max: 8, step: 0.1, v: 4 });
  add(I(1), "in", 1, 1, [], null, (v) => Math.round(v), "an input", { min: 20, max: 400, step: 10, v: 120 });
  add(I(2), "in", 1, 2, [], null, pctf, "an input", { min: -0.05, max: 0.1, step: 0.005, v: 0.03 });
  add(I(3), "in", 1, 3, [], null, (v) => v.toFixed(2), "an input", { min: 0.3, max: 4, step: 0.1, v: 1.2 });
  add(I(4), "in", 1, 4, [], null, money, "an input", { min: 0, max: 10000, step: 250, v: 3000 });
  add(I(5), "in", 1, 5, [], null, money, "an input", { min: 0, max: 20000, step: 500, v: 6000 });
  const M = (row, m) => "mo." + row + "." + m;
  for (let m = 0; m < 12; m++) {
    if (m === 0) add(M(0, 0), "mo", 1, 0, [I(1)], (g) => g(I(1)) * 30, money, "Cups a day × 30");
    else add(M(0, m), "mo", m + 1, 0, [M(0, m - 1), I(2)], (g) => g(M(0, m - 1)) * (1 + g(I(2))), money, "Last month's cups × (1 + growth)");
    add(M(1, m), "mo", m + 1, 1, [M(0, m), I(0)], (g) => g(M(0, m)) * g(I(0)), money, "Cups × price");
    add(M(2, m), "mo", m + 1, 2, [M(0, m), I(3)], (g) => g(M(0, m)) * g(I(3)), money, "Cups × cost per cup");
    add(M(3, m), "mo", m + 1, 3, [I(4), I(5)], (g) => g(I(4)) + g(I(5)), money, "Rent + staff");
    add(M(4, m), "mo", m + 1, 4, [M(1, m), M(2, m), M(3, m)], (g) => g(M(1, m)) - g(M(2, m)) - g(M(3, m)), money, "Revenue − cost of goods − rent and staff");
  }
  const row = (r) => MONTHS.map((_, m) => M(r, m));
  const sum = (ids) => (g) => ids.reduce((a, id) => a + g(id), 0);
  add("su.0", "su", 1, 0, row(1), sum(row(1)), money, "Sum of revenue");
  add("su.1", "su", 1, 1, [...row(2), ...row(3)], sum([...row(2), ...row(3)]), money, "Sum of cost of goods, rent and staff");
  add("su.2", "su", 1, 2, row(4), sum(row(4)), money, "Sum of profit");
  add("su.3", "su", 1, 3, ["su.2", "su.0"], (g) => (g("su.0") ? g("su.2") / g("su.0") : 0), pctf, "Profit ÷ revenue");
  add("su.4", "su", 1, 4, row(4), (g) => row(4).reduce((b, id, m) => (g(id) > g(row(4)[b]) ? m : b), 0), (v) => MONTHS[v], "The month with the highest profit");
  add("su.5", "su", 1, 5, row(4), (g) => { const i = row(4).findIndex((id) => g(id) > 0); return i; }, (v) => (v < 0 ? "none" : MONTHS[v]), "The first month with a profit");
  for (const c of cells.values()) if (c.input) c.v = c.input.v;
  // Cells are added in an order where every cell comes after what it reads,
  // so one pass in that order recomputes the book, and gives each cell its
  // depth: one more than the deepest cell it reads.
  for (const c of cells.values()) c.level = c.deps.length ? 1 + Math.max(...c.deps.map((d) => cells.get(d).level)) : 0;
  return cells;
}

// ---------------------------------------------------------------- the scene

const CW = 1.05, CH = 0.52, LW = 2.5, P = 128;

export function start(host, { onSelect, onInput } = {}) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const book = buildBook();
  const g = (id) => book.get(id).v;
  for (const c of book.values()) if (c.f) c.v = c.f(g);

  const canvas = document.createElement("canvas");
  canvas.className = "wb-canvas";
  host.appendChild(canvas);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: location.search.includes("debug") });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  // Everything in the piece hangs from one group, so the stack can open up
  // on arrival and float as a whole.
  const world = new THREE.Group();
  scene.add(world);
  // A soft studio room, reflected in the glass.
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.minDistance = 6;
  controls.maxDistance = 45;

  const colors = {};
  const font = getComputedStyle(document.body).fontFamily || "sans-serif";
  function readTheme() {
    const cs = getComputedStyle(document.documentElement);
    const v = (n, f) => (cs.getPropertyValue(n) || f).trim();
    colors.bg = v("--bg-elevated", "#fff");
    colors.text = v("--text", "#111");
    colors.muted = v("--text-muted", "#777");
    colors.line = v("--hairline", "#ddd");
    colors.accent = v("--accent", "#0d7377");
    colors.dark = document.documentElement.dataset.theme === "dark";
    paintWash();
    scene.background = washTex;
    renderer.toneMappingExposure = colors.dark ? 0.9 : 1.05;
    for (const g of glassMats) { g.color.setStyle(colors.dark ? "#c8dcdc" : "#ffffff", THREE.SRGBColorSpace); g.attenuationColor.setStyle(colors.accent, THREE.SRGBColorSpace); }
    linkMat.color.setStyle(colors.muted, THREE.SRGBColorSpace);
    linkMat.opacity = colors.dark ? 0.2 : 0.22;
    bgC.setStyle(colors.bg, THREE.SRGBColorSpace);
    acC.setStyle(colors.accent, THREE.SRGBColorSpace);
    hotMat.color.setStyle(colors.accent, THREE.SRGBColorSpace);
    pulseMat.color.setStyle(colors.accent, THREE.SRGBColorSpace);
    for (const s of sheets) s.dirty = true;
  }

  // Each sheet is a plane with its grid drawn into a canvas texture. The
  // texture is drawn again only when a value or a highlight changes.
  const glassMats = [];
  // Behind the glass, a soft wash of colour for it to bend. It is drawn
  // into the background, so it never sits in front of a cell.
  const wash = document.createElement("canvas");
  wash.width = 512; wash.height = 320;
  const washTex = new THREE.CanvasTexture(wash);
  washTex.colorSpace = THREE.SRGBColorSpace;
  function paintWash() {
    const x = wash.getContext("2d"), W = wash.width, H = wash.height;
    x.globalAlpha = 1;
    x.fillStyle = colors.bg; x.fillRect(0, 0, W, H);
    const blob = (cx, cy, r, c, a) => {
      const g = x.createRadialGradient(cx * W, cy * H, 0, cx * W, cy * H, r * W);
      g.addColorStop(0, c); g.addColorStop(1, "rgba(0,0,0,0)");
      x.globalAlpha = a; x.fillStyle = g; x.fillRect(0, 0, W, H);
    };
    const k = colors.dark ? 0.5 : 0.32;
    blob(0.72, 0.62, 0.42, colors.accent, k);
    blob(0.25, 0.38, 0.36, "#f2a541", k * 0.8);
    blob(0.58, 0.22, 0.3, "#8b7cf6", k * 0.75);
    x.globalAlpha = 1;
    washTex.needsUpdate = true;
  }
  const sheets = SHEETS.map((def) => {
    const cols = def.head.length - 1, nr = def.rows.length;
    const w = LW + cols * CW, h = (nr + 1) * CH;
    const cv = document.createElement("canvas");
    cv.width = Math.round(w * P); cv.height = Math.round(h * P);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }));
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(0, def.y, 0);
    mesh.renderOrder = 1;
    mesh.userData.sheet = def.id;
    world.add(mesh);
    // Under the printed grid, a slab of frosted glass.
    const gm = new THREE.MeshPhysicalMaterial({ transmission: 1, roughness: 0.2, thickness: 0.4, ior: 1.45, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08, attenuationDistance: 4, specularIntensity: 1 });
    glassMats.push(gm);
    const slab = new THREE.Mesh(new RoundedBoxGeometry(w + 0.12, 0.16, h + 0.12, 4, 0.07), gm);
    slab.position.set(0, def.y - 0.095, 0);
    world.add(slab);
    return { ...def, cols, nr, w, h, cv, tex, mesh, dirty: true };
  });
  const sheetOf = Object.fromEntries(sheets.map((s) => [s.id, s]));
  function cellPos(c, out = new THREE.Vector3()) {
    const s = sheetOf[c.sheet];
    return out.set(-s.w / 2 + LW + (c.c - 0.5) * CW, s.y + 0.01, -s.h / 2 + (c.r + 1.5) * CH);
  }

  let selected = null;
  const glow = new Map(); // cell id -> time it was reached
  function draw(s, now) {
    const x = s.cv.getContext("2d"), W = s.cv.width, H = s.cv.height, cw = CW * P, ch = CH * P, lw = LW * P;
    x.clearRect(0, 0, W, H);
    x.globalAlpha = colors.dark ? 0.42 : 0.5;
    x.fillStyle = colors.bg;
    x.beginPath(); x.roundRect(0, 0, W, H, 18); x.fill();
    // A faint tint of the accent sets the sheet apart from the stage.
    x.globalAlpha = colors.dark ? 0.05 : 0.04;
    x.fillStyle = colors.accent;
    x.beginPath(); x.roundRect(0, 0, W, H, 18); x.fill();
    x.globalAlpha = 1;
    x.strokeStyle = colors.line; x.lineWidth = 2;
    x.beginPath(); x.roundRect(1, 1, W - 2, H - 2, 18); x.stroke();
    x.save(); x.globalAlpha = 0.5; x.strokeStyle = colors.muted; x.lineWidth = 3;
    x.beginPath(); x.roundRect(1.5, 1.5, W - 3, H - 3, 18); x.stroke(); x.restore();
    x.strokeStyle = colors.line; x.lineWidth = 2;
    for (let r = 1; r <= s.nr; r++) { x.beginPath(); x.moveTo(12, r * ch); x.lineTo(W - 12, r * ch); x.stroke(); }
    for (let c = 0; c < s.cols; c++) { x.beginPath(); x.moveTo(lw + c * cw, ch * 0.2); x.lineTo(lw + c * cw, H - ch * 0.2); x.stroke(); }
    x.textBaseline = "middle";
    x.font = `600 ${Math.round(ch * 0.4)}px ${font}`;
    x.fillStyle = colors.text;
    x.textAlign = "left";
    x.fillText(s.name, 22, ch / 2);
    x.font = `500 ${Math.round(ch * 0.34)}px ${font}`;
    x.fillStyle = colors.muted;
    x.textAlign = "center";
    s.head.slice(1).forEach((t, c) => x.fillText(t, lw + (c + 0.5) * cw, ch / 2));
    x.textAlign = "left";
    x.font = `400 ${Math.round(ch * 0.36)}px ${font}`;
    s.rows.forEach((t, r) => x.fillText(t, 22, (r + 1.5) * ch, lw - 34));
    let busy = false;
    for (const c of book.values()) {
      if (c.sheet !== s.id) continue;
      const cx = lw + (c.c - 1) * cw, cy = (c.r + 1) * ch;
      // A cell keeps its old value, unlit, until the pulse reaches it.
      const t0 = glow.get(c.id), since = t0 == null ? Infinity : now - t0;
      const a = since < 0 ? 0 : Math.max(0, 1 - since / 1100);
      if (since < 1100) busy = true;
      const shown = since < 0 && c.old != null ? c.old : c.v;
      const isSel = selected && selected.id === c.id;
      const isNear = selected && !isSel && (selected.deps.includes(c.id) || c.deps.includes(selected.id));
      if (a > 0 || isSel || isNear || c.input) {
        x.save();
        x.globalAlpha = Math.max(a * 0.85, isSel ? 0.55 : isNear ? 0.22 : c.input ? 0.1 : 0);
        x.fillStyle = colors.accent;
        x.beginPath(); x.roundRect(cx + 5, cy + 5, cw - 10, ch - 10, 8); x.fill();
        x.restore();
      }
      if (isSel) { x.strokeStyle = colors.text; x.lineWidth = 3; x.beginPath(); x.roundRect(cx + 4, cy + 4, cw - 8, ch - 8, 8); x.stroke(); }
      x.fillStyle = a > 0.35 && !colors.dark ? "#fff" : colors.text;
      x.font = `${c.input ? 600 : 500} ${Math.round(ch * 0.36)}px ${font}`;
      x.textAlign = "right";
      x.fillText(c.fmt(shown), cx + cw - 14, cy + ch / 2, cw - 20);
    }
    s.tex.needsUpdate = true;
    s.dirty = busy;
  }

  // Links: one curve for every cell a formula reads. Within a sheet the
  // curve arcs over it. Between sheets it rises straight, then bends over.
  const links = [];
  const a3 = new THREE.Vector3(), b3 = new THREE.Vector3();
  for (const c of book.values()) for (const d of c.deps) {
    const from = book.get(d);
    const p0 = cellPos(from, new THREE.Vector3()), p1 = cellPos(c, new THREE.Vector3());
    let curve;
    if (from.sheet === c.sheet) {
      const lift = 0.35 + p0.distanceTo(p1) * 0.18;
      curve = new THREE.CubicBezierCurve3(p0, p0.clone().setY(p0.y + lift), p1.clone().setY(p1.y + lift), p1);
    } else {
      const dy = p1.y - p0.y;
      curve = new THREE.CubicBezierCurve3(p0, p0.clone().setY(p0.y + dy * 0.55), p1.clone().setY(p1.y - dy * 0.55), p1);
    }
    links.push({ from: d, to: c.id, curve, pts: curve.getPoints(24) });
  }
  const linkMat = new THREE.LineBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false });
  const linkGeo = new THREE.BufferGeometry();
  {
    const v = [];
    for (const l of links) for (let i = 0; i < l.pts.length - 1; i++) v.push(l.pts[i].x, l.pts[i].y, l.pts[i].z, l.pts[i + 1].x, l.pts[i + 1].y, l.pts[i + 1].z);
    linkGeo.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
  }
  world.add(new THREE.LineSegments(linkGeo, linkMat));
  const hotMat = new THREE.LineBasicMaterial({ transparent: true, opacity: 0.95, depthWrite: false, toneMapped: false });
  const hot = new THREE.LineSegments(new THREE.BufferGeometry(), hotMat);
  world.add(hot);
  function setHot(c) {
    const v = [];
    if (c) for (const l of links) if (l.to === c.id || l.from === c.id) for (let i = 0; i < l.pts.length - 1; i++) v.push(l.pts[i].x, l.pts[i].y, l.pts[i].z, l.pts[i + 1].x, l.pts[i + 1].y, l.pts[i + 1].z);
    hot.geometry.dispose();
    hot.geometry = new THREE.BufferGeometry();
    hot.geometry.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
  }

  // Pulses: points that run along a link, one link after the other, in the
  // order the book recomputes.
  const MAXP = 900;
  const pulseGeo = new THREE.BufferGeometry();
  const pulsePos = new Float32Array(MAXP * 3);
  pulseGeo.setAttribute("position", new THREE.BufferAttribute(pulsePos, 3));
  pulseGeo.setDrawRange(0, 0);
  const dot = document.createElement("canvas"); dot.width = dot.height = 64;
  { const x = dot.getContext("2d"); const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.35, "rgba(255,255,255,.9)"); gr.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); }
  const pulseMat = new THREE.PointsMaterial({ size: 0.32, map: new THREE.CanvasTexture(dot), transparent: true, depthWrite: false, sizeAttenuation: true, toneMapped: false });
  const pulses = new THREE.Points(pulseGeo, pulseMat);
  pulses.renderOrder = 3;
  world.add(pulses);

  // Trails: each pulse inks its link in the accent as it runs, and the ink
  // fades back into the stage once the pulse has arrived.
  const SEG = 24, FADE = reduce ? 0 : 1.4;
  const bgC = new THREE.Color(), acC = new THREE.Color(), tmpC = new THREE.Color();
  const trailPos = new Float32Array(MAXP * SEG * 6), trailCol = new Float32Array(MAXP * SEG * 6);
  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute("position", new THREE.BufferAttribute(trailPos, 3));
  trailGeo.setAttribute("color", new THREE.BufferAttribute(trailCol, 3));
  trailGeo.setDrawRange(0, 0);
  const trail = new THREE.LineSegments(trailGeo, new THREE.LineBasicMaterial({ vertexColors: true, depthWrite: false, toneMapped: false }));
  trail.renderOrder = 2;
  trail.frustumCulled = false;
  world.add(trail);
  let live = [];
  const STEP = reduce ? 0 : 0.2, RUN = reduce ? 0 : 0.36;

  function change(id, value) {
    const src = book.get(id);
    if (!src || !src.input) return;
    src.input.v = src.v = value;
    const before = new Map([...book.values()].map((c) => [c.id, c.v]));
    for (const c of book.values()) if (c.f) c.v = c.f(g);
    // Everything downstream of the input is reached, changed or not, so the
    // pulse shows the whole chain a change runs through.
    const reach = new Set([id]);
    for (const c of book.values()) if (c.deps.some((d) => reach.has(d))) reach.add(c.id);
    const now = performance.now() / 1000;
    glow.set(id, now * 1000);
    for (const l of links) {
      if (!reach.has(l.from) || !reach.has(l.to)) continue;
      const t0 = now + (book.get(l.from).level - src.level) * STEP;
      if (live.length < MAXP) live.push({ l, t0 });
    }
    for (const c of book.values()) {
      if (!reach.has(c.id) || c.id === id) continue;
      c.old = before.get(c.id);
      glow.set(c.id, (now + (c.level - 1 - src.level) * STEP + RUN) * 1000);
    }
    for (const s of sheets) s.dirty = true;
    if (selected) onSelect && onSelect(info(selected));
    return before;
  }

  function info(c) {
    const s = sheetOf[c.sheet];
    const where = s.name + ", " + s.rows[c.r] + (s.cols > 1 ? ", " + s.head[c.c] : "");
    const reads = c.deps.length, readBy = links.filter((l) => l.from === c.id).length;
    return { where, value: c.fmt(c.v), formula: c.text, reads, readBy, input: !!c.input, id: c.id };
  }

  // Taps pick the cell under the finger; a drag turns the view.
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let down = null, userAt = 0;
  canvas.addEventListener("pointerdown", (e) => { down = [e.clientX, e.clientY]; userAt = performance.now(); });
  canvas.addEventListener("pointerup", (e) => {
    if (!down) return;
    const moved = Math.hypot(e.clientX - down[0], e.clientY - down[1]);
    down = null;
    if (moved > 6) return;
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(sheets.map((s) => s.mesh))[0];
    let pick = null;
    if (hit) {
      const s = sheets.find((q) => q.mesh === hit.object);
      const px = hit.uv.x * s.w, py = (1 - hit.uv.y) * s.h;
      const col = Math.floor((px - LW) / CW) + 1, row = Math.floor(py / CH) - 1;
      for (const c of book.values()) if (c.sheet === s.id && c.c === col && c.r === row) pick = c;
    }
    select(pick);
  });
  function select(c) {
    selected = c;
    setHot(c);
    for (const s of sheets) s.dirty = true;
    onSelect && onSelect(c ? info(c) : null);
  }
  // The camera keeps moving on its own, and holds still only while dragged.
  let dragging = false, swing = 0;
  controls.addEventListener("start", () => { userAt = performance.now(); dragging = true; });
  controls.addEventListener("end", () => { dragging = false; });

  // The camera frames the whole stack, and sways slowly while nobody
  // touches it.
  const center = new THREE.Vector3(0, SHEETS[1].y, 0.2);
  // Fit the stack to the stage: aim at the middle, then move the camera so
  // the corners of every sheet land inside the frame with a margin.
  function frameIt() {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    camera.fov = camera.aspect < 0.9 ? 50 : 38;
    camera.updateProjectionMatrix();
    // Measure the stack at rest, not mid-way through opening.
    const keep = [world.scale.clone(), world.position.clone(), world.rotation.clone()];
    world.scale.set(1, 1, 1); world.position.set(0, 0, 0); world.rotation.set(0, 0, 0);
    world.updateMatrixWorld(true);
    const box = new THREE.Box3();
    scene.traverse((o) => { if (o.isMesh && o.userData.sheet) box.expandByObject(o); });
    world.scale.copy(keep[0]); world.position.copy(keep[1]); world.rotation.copy(keep[2]);
    if (box.isEmpty()) box.setFromCenterAndSize(center, new THREE.Vector3(16, 7, 6));
    const pts = [];
    for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) pts.push(new THREE.Vector3(x, y, z));
    // A portrait stage looks along the year, so the long sheet runs into depth.
    const dir = (camera.aspect < 0.9 ? new THREE.Vector3(-1.05, 0.95, 0.5) : new THREE.Vector3(-0.55, 0.62, 0.85)).normalize();
    const target = box.getCenter(new THREE.Vector3());
    let d = 20;
    for (let i = 0; i < 6; i++) {
      camera.position.copy(target).addScaledVector(dir, d);
      camera.lookAt(target);
      camera.updateMatrixWorld();
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const p of pts) { const q = p.clone().project(camera); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }
      // Shift the aim so the projected box is centred, then scale the distance.
      const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
      const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
      const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * d;
      target.addScaledVector(right, ((x0 + x1) / 2) * halfH * camera.aspect);
      target.addScaledVector(up, ((y0 + y1) / 2) * halfH);
      const span = Math.max((x1 - x0) / 2, (y1 - y0) / 2) / 0.9;
      d *= span;
    }
    controls.target.copy(target);
    camera.position.copy(target).addScaledVector(dir, d);
    controls.update();
  }
  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(() => { resize(); frameIt(); });
  ro.observe(host);
  const mo = new MutationObserver(readTheme);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

  // When nobody has touched it for a while, the piece changes an input on
  // its own, so it is never still.
  const inputs = [...book.values()].filter((c) => c.input);
  let nextAuto = performance.now() + 3200;
  function auto(now) {
    if (reduce || now < nextAuto) return;
    nextAuto = now + 4200;
    if (now - userAt < 9000) return;
    const c = inputs[Math.floor(Math.random() * inputs.length)];
    const { min, max, step } = c.input;
    const base = c.input.v, span = (max - min) * 0.18;
    let v = Math.round((base + (Math.random() * 2 - 1) * span) / step) * step;
    v = Math.min(max, Math.max(min, v));
    change(c.id, v);
    onInput && onInput(c.id, v);
  }

  const Y = new THREE.Vector3(0, 1, 0), off = new THREE.Vector3();
  let last = performance.now(), raf = 0;
  const born = performance.now();
  function frame(nowMs) {
    const dt = Math.min(0.1, (nowMs - last) / 1000);
    last = nowMs;
    auto(nowMs);
    const t = (nowMs - born) / 1000;
    if (!reduce) {
      // On arrival the sheets rise apart from one flat stack and turn into place.
      const e = 1 - Math.pow(1 - Math.min(1, t / 2.4), 3);
      world.scale.y = 0.03 + 0.97 * e;
      world.rotation.y = (1 - e) * -0.5;
      // Then the whole stack floats, and the camera swings slowly from side
      // to side. It never goes round to the back,
      // where the text would read mirrored.
      world.position.y = Math.sin(t * 0.7) * 0.09 * e;
      if (!dragging) {
        swing += dt;
        off.copy(camera.position).sub(controls.target).applyAxisAngle(Y, dt * 0.13 * Math.sin(swing / 4.4));
        camera.position.copy(controls.target).add(off);
      }
    }
    controls.update();
    for (const s of sheets) if (s.dirty) draw(s, nowMs);
    const now = nowMs / 1000;
    let n = 0;
    live = live.filter((p) => now < p.t0 + RUN + FADE);
    let m = 0;
    for (const p of live) {
      const t = Math.min(1, (now - p.t0) / RUN);
      if (t <= 0) continue;
      const f = now < p.t0 + RUN ? 1 : 1 - (now - p.t0 - RUN) / FADE;
      tmpC.copy(bgC).lerp(acC, Math.max(0, f) * 0.85);
      const upto = Math.ceil(t * SEG);
      for (let i = 0; i < upto; i++) {
        const q0 = p.l.pts[i], q1 = p.l.pts[i + 1], o = m * 6;
        trailPos[o] = q0.x; trailPos[o + 1] = q0.y; trailPos[o + 2] = q0.z;
        trailPos[o + 3] = q1.x; trailPos[o + 4] = q1.y; trailPos[o + 5] = q1.z;
        for (let j = 0; j < 6; j += 3) { trailCol[o + j] = tmpC.r; trailCol[o + j + 1] = tmpC.g; trailCol[o + j + 2] = tmpC.b; }
        m++;
      }
    }
    trailGeo.attributes.position.needsUpdate = true;
    trailGeo.attributes.color.needsUpdate = true;
    trailGeo.setDrawRange(0, m * 2);
    for (const p of live) {
      const t = (now - p.t0) / RUN;
      if (t < 0 || t > 1) continue;
      p.l.curve.getPoint(t, a3);
      pulsePos[n * 3] = a3.x; pulsePos[n * 3 + 1] = a3.y; pulsePos[n * 3 + 2] = a3.z;
      n++;
    }
    pulseGeo.attributes.position.needsUpdate = true;
    pulseGeo.setDrawRange(0, n);
    renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  }
  if (location.search.includes("debug")) window.__wb = { renderer, scene, camera, sheets };
  readTheme();
  resize();
  frameIt();
  raf = requestAnimationFrame(frame);
  document.addEventListener("visibilitychange", () => { if (document.hidden) cancelAnimationFrame(raf); else { last = performance.now(); raf = requestAnimationFrame(frame); } });

  return {
    inputs: inputs.map((c) => ({ id: c.id, label: sheetOf.in.rows[c.r], ...c.input, fmt: c.fmt })),
    set: (id, v) => { userAt = performance.now(); change(id, v); },
    select: (id) => select(id ? book.get(id) : null),
    reframe: frameIt,
    count: { cells: book.size, links: links.length },
  };
}
