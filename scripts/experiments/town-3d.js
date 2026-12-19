// Town in 3D
// ==========
//
// A view of the same town, drawn with three.js. It owns nothing: the page
// tells it where each person is and what they are doing, and it walks them
// there along the roads. The simulation, the checks and the numbers are all
// in town-core.js, the same as in the flat map.
//
// The town is laid out on the flat map's grid, 640 by 400, at ten units of
// the map to one metre. Every building is a few boxes and prisms, made here.
// The people are the figures from the City experiment.
//
// Loaded only when the 3D view is shown.

import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { makePerson } from "./city-person.js";
// Shirt colours for the town, with no orange or red.
const TOPS = [0x2f6fde, 0x27ae60, 0xe2e0da, 0x8e44ad, 0x30343c, 0x7fa7c9, 0x4f6d7a, 0x9aa5ad];

// Streets on the flat map: two across, two down.
const ACROSS = [139, 272], DOWN = [170, 470];
const W = (x) => (x - 320) / 10, D = (y) => (y - 200) / 10;

// A small seeded generator, so each person always looks the same.
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const THEMES = {
  light: { bg: 0xfbfaf8, ground: 0xe4dfd4, road: 0xbdb8ae, lane: 0xf6f3ec, wall: 0xf3efe7, wall2: 0xe7e1d5, roof: 0x7d8c86, roof2: 0x5d6b70, accent: 0x0d7377, trim: 0x8b857a, grass: 0xb9cfa4, tree: 0x5f8f5a, trunk: 0x7a5e45, stone: 0xd8d2c6, water: 0x9cc7c8, glass: 0x8fb3bd, hemi: [0xffffff, 0x8a857c, 1.5], sun: 2.2 },
  dark: { bg: 0x111314, ground: 0x2c3135, road: 0x41474c, lane: 0x6d7378, wall: 0xb3ada3, wall2: 0x948f87, roof: 0x56625e, roof2: 0x4a565b, accent: 0x4fd1c5, trim: 0x5d5a55, grass: 0x3d5a3a, tree: 0x416a3e, trunk: 0x5a4433, stone: 0x5b5852, water: 0x3d6f73, glass: 0x5f7f88, hemi: [0xb8c4d0, 0x2a2a2a, 1.1], sun: 1.3 },
};

/**
 * Makes the 3D view in host. map: where each place sits on the flat map.
 * names: the label of each place. onPick(id) is called when a person's
 * label is clicked.
 */
export function make3d(host, { map, names, kinds, onPick }) {
  const theme = () => (document.documentElement.dataset.theme === "dark" ? "dark" : "light");
  let T = THEMES[theme()];

  const canvas = document.createElement("canvas");
  canvas.className = "tw-3d-canvas";
  host.appendChild(canvas);
  const labels = document.createElement("div");
  labels.className = "tw-3d-labels";
  host.appendChild(labels);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.5, 400);
  camera.position.set(0, 50, 46);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.minDistance = 14;
  controls.maxDistance = 120;
  controls.maxPolarAngle = Math.PI * 0.45;
  controls.target.set(0, 0, 1);

  const hemi = new THREE.HemisphereLight(...T.hemi);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, T.sun);
  sun.position.set(-25, 50, 30);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 30, bottom: -30, near: 10, far: 140 });
  sun.shadow.bias = -0.0005;
  scene.add(sun);

  // Materials, one per colour of the theme, repainted when the theme changes.
  const mats = {};
  const mat = (k) => (mats[k] ||= new THREE.MeshStandardMaterial({ color: T[k], roughness: 0.85, flatShading: true }));
  function paint() {
    T = THEMES[theme()];
    for (const [k, m] of Object.entries(mats)) m.color.setHex(T[k]);
    scene.background = new THREE.Color(T.bg);
    hemi.color.setHex(T.hemi[0]); hemi.groundColor.setHex(T.hemi[1]); hemi.intensity = T.hemi[2];
    sun.intensity = T.sun;
  }

  const town = new THREE.Group();
  scene.add(town);
  const add = (geo, k, x, y, z, { shadow = true, ry = 0 } = {}) => {
    const m = new THREE.Mesh(geo, mat(k));
    m.position.set(x, y, z);
    m.rotation.y = ry;
    m.castShadow = shadow;
    m.receiveShadow = true;
    town.add(m);
    return m;
  };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  // A roof with two slopes, along x.
  const prism = (w, h, d) => {
    const s = new THREE.Shape();
    s.moveTo(-d / 2, 0); s.lineTo(d / 2, 0); s.lineTo(0, h); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false });
    g.translate(0, 0, -w / 2);
    g.rotateY(Math.PI / 2);
    return g;
  };

  // The ground and the streets.
  add(box(70, 0.4, 46), "ground", 0, -0.2, 0, { shadow: false });
  for (const y of ACROSS) {
    add(box(70, 0.06, 2.4), "road", 0, 0.03, D(y), { shadow: false });
    for (let x = -33; x < 34; x += 3) add(box(1.4, 0.07, 0.12), "lane", x, 0.04, D(y), { shadow: false });
  }
  for (const x of DOWN) {
    add(box(2.4, 0.06, 46), "road", W(x), 0.035, 0, { shadow: false });
    for (let z = -21; z < 22; z += 3) add(box(0.12, 0.075, 1.4), "lane", W(x), 0.045, z, { shadow: false });
  }

  // Each lot: the building at the back, a front strip by the street where people stand.
  const lots = {};
  for (const [k, b] of Object.entries(map)) {
    const cx = W(b.x + b.w / 2), w = b.w / 10, d = b.h / 10;
    const top = D(b.y), bottom = D(b.y + b.h);
    const nearest = ACROSS.map((y) => D(y)).sort((a, c) => Math.min(Math.abs(a - top), Math.abs(a - bottom)) - Math.min(Math.abs(c - top), Math.abs(c - bottom)))[0];
    const front = Math.abs(nearest - bottom) < Math.abs(nearest - top) ? 1 : -1;
    const open = kinds[k] === "open";
    const bd = open ? d : d * 0.56;
    const bz = open ? (top + bottom) / 2 : front > 0 ? top + bd / 2 : bottom - bd / 2;
    const standZ = open ? (top + bottom) / 2 + 0.8 * front : front > 0 ? bottom - 1.1 : top + 1.1;
    lots[k] = { cx, w, d, bz, bd, front, standZ, roadZ: nearest, top, bottom };
    add(box(w, 0.1, d), open ? (k === "park" ? "grass" : "stone") : "wall2", cx, 0.05, (top + bottom) / 2, { shadow: false });
    build(k, cx, bz, w - 1.2, bd, front);
  }

  function build(k, x, z, w, d, front) {
    const fz = z + (front * d) / 2;
    switch (k) {
      case "hill": case "river": case "garden": {
        // Houses side by side, each with a pitched roof.
        const n = k === "garden" ? 2 : 3, hw = w / n;
        for (let i = 0; i < n; i++) {
          const hx = x - w / 2 + hw * (i + 0.5), h = k === "garden" ? 3.2 : 2.6 + (i % 2) * 0.5;
          add(box(hw - 0.4, h, d - 0.4), "wall", hx, h / 2, z);
          add(prism(hw - 0.1, 1.4, d), i % 2 ? "roof2" : "roof", hx, h, z);
          add(box(0.7, 1.3, 0.1), "trim", hx, 0.65, fz - front * 0.15);
        }
        if (k === "garden") for (const dx of [-w / 2 - 0.1, w / 2 + 0.1]) tree(x + dx * 0.98, fz + front * 0.4, 0.7);
        break;
      }
      case "bakery": {
        add(box(w, 3.2, d), "wall", x, 1.6, z);
        add(prism(w + 0.2, 1.3, d + 0.2), "roof", x, 3.2, z);
        add(box(0.6, 1.6, 0.6), "trim", x + w * 0.3, 4.1, z);
        awning(x, fz, w * 0.8, front);
        break;
      }
      case "shop": {
        add(box(w, 3, d), "wall", x, 1.5, z);
        add(box(w + 0.3, 0.3, d + 0.3), "trim", x, 3.15, z);
        add(box(w * 0.7, 1.3, 0.1), "glass", x, 1.1, fz + front * 0.01);
        awning(x, fz, w * 0.9, front);
        break;
      }
      case "bank": {
        add(box(w, 0.4, d + 0.6), "stone", x, 0.2, z + front * 0.3);
        add(box(w - 1, 3.6, d - 1), "wall", x, 2.2, z - front * 0.3);
        for (let i = 0; i < 5; i++) add(new THREE.CylinderGeometry(0.22, 0.22, 3.4, 8), "wall", x - (w - 2) / 2 + ((w - 2) / 4) * i, 2.1, fz - front * 0.2);
        add(box(w, 0.4, d + 0.6), "stone", x, 4, z + front * 0.3);
        add(prism(w, 0.9, d + 0.6), "accent", x, 4.2, z + front * 0.3);
        break;
      }
      case "workshop": {
        add(box(w, 3, d), "wall2", x, 1.5, z);
        // A saw-tooth roof.
        for (let i = 0; i < 3; i++) {
          const s = new THREE.Shape();
          s.moveTo(0, 0); s.lineTo(d, 0); s.lineTo(0, 1.2); s.closePath();
          const g = new THREE.ExtrudeGeometry(s, { depth: w / 3 - 0.1, bevelEnabled: false });
          g.rotateY(-Math.PI / 2);
          add(g, "roof2", x - w / 2 + (w / 3) * (i + 1) - 0.05, 3, z - d / 2);
        }
        add(box(w * 0.4, 2, 0.1), "trim", x, 1, fz + front * 0.01);
        break;
      }
      case "clinic": {
        add(box(w, 4.2, d), "wall", x, 2.1, z);
        add(box(w + 0.2, 0.3, d + 0.2), "stone", x, 4.35, z);
        add(box(w * 0.5, 0.5, 0.12), "accent", x, 3.7, fz + front * 0.02);
        for (const r of [1.4, 2.9]) add(box(w * 0.8, 0.5, 0.1), "glass", x, r, fz + front * 0.01);
        add(box(1.8, 0.2, 1.4), "trim", x, 0.1, fz + front * 0.8);
        break;
      }
      case "school": {
        add(box(w, 3, d), "wall", x, 1.5, z);
        add(prism(w + 0.2, 1.2, d + 0.2), "roof2", x, 3, z);
        add(box(1.2, 2.2, 1.2), "wall", x, 4.2, z);
        add(new THREE.ConeGeometry(0.95, 1.2, 4), "roof", x, 5.9, z, { ry: Math.PI / 4 });
        for (const dx of [-w * 0.3, w * 0.3]) add(box(1.2, 1, 0.1), "glass", x + dx, 1.5, fz + front * 0.01);
        break;
      }
      case "square": {
        add(new THREE.CylinderGeometry(1.6, 1.8, 0.5, 12), "stone", x, 0.25, z - front * 0.6);
        add(new THREE.CylinderGeometry(1.3, 1.3, 0.1, 12), "water", x, 0.52, z - front * 0.6, { shadow: false });
        add(new THREE.CylinderGeometry(0.2, 0.25, 1.4, 8), "stone", x, 1, z - front * 0.6);
        for (const dx of [-8, -4.5, 4.5, 8]) bench(x + dx, z - front * 1.6);
        break;
      }
      case "park": {
        for (const [dx, dz, s] of [[-4, -2, 1], [-2, 2.2, 0.8], [3.5, -2.4, 1.1], [4.4, 1.6, 0.85], [0.3, -2.8, 0.7]]) tree(x + dx, z + dz, s);
        for (const dx of [-3, 2]) bench(x + dx, z);
        break;
      }
    }
  }
  function awning(x, fz, w, front) {
    const stripes = 5, sw = w / stripes;
    for (let i = 0; i < stripes; i++) {
      const m = add(box(sw, 0.08, 1), i % 2 ? "wall" : "accent", x - w / 2 + sw * (i + 0.5), 2.3, fz + front * 0.45);
      m.rotation.x = front * 0.35;
    }
  }
  function tree(x, z, s) {
    add(new THREE.CylinderGeometry(0.12 * s, 0.16 * s, 1.2 * s, 6), "trunk", x, 0.6 * s, z);
    add(new THREE.IcosahedronGeometry(0.9 * s, 0), "tree", x, 1.7 * s, z);
  }
  function bench(x, z) {
    add(box(1.6, 0.1, 0.45), "trunk", x, 0.45, z);
    add(box(1.6, 0.4, 0.08), "trunk", x, 0.75, z - 0.2);
    for (const dx of [-0.65, 0.65]) add(box(0.08, 0.45, 0.4), "trim", x + dx, 0.22, z);
  }

  // A label over each place.
  const placeLabels = Object.entries(map).map(([k]) => {
    const e = document.createElement("span");
    e.className = "tw-3d-place";
    e.textContent = names[k];
    labels.appendChild(e);
    const l = lots[k];
    const h = { bank: 5.6, clinic: 5, school: 7.4, bakery: 5.4, square: 2.2, park: 3 }[k] ?? 4.6;
    return { e, pos: new THREE.Vector3(l.cx, h, l.bz) };
  });

  // -------------------------------------------------------------------------
  // The people
  // -------------------------------------------------------------------------

  const people = new Map();
  function person(id, name, i) {
    const fig = makePerson(rng(9001 + i * 17), { tops: TOPS });
    fig.scale.setScalar(1.35);
    fig.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    scene.add(fig);
    const e = document.createElement("button");
    e.type = "button";
    e.className = "tw-3d-who";
    const b = document.createElement("b"), small = document.createElement("small");
    b.textContent = name;
    e.append(b, small);
    e.addEventListener("click", () => onPick?.(id));
    labels.appendChild(e);
    const p = { id, fig, e, small, path: [], phase: i, placed: false, w: 0, h: 0 };
    people.set(id, p);
    return p;
  }

  // Where each person stands at a place: in a row on the front strip.
  function standAt(k, i, n) {
    const l = lots[k] || lots.park;
    const per = Math.max(1, Math.floor((l.w - 1) / 1.9));
    const row = Math.floor(i / per), inRow = Math.min(per, n - row * per);
    return new THREE.Vector3(l.cx + ((i % per) - (inRow - 1) / 2) * 1.9, 0, l.standZ - l.front * row * 1.1);
  }

  // A way from a point to a place, along the streets.
  function route(from, k, to) {
    const l = lots[k] || lots.park;
    const roadFrom = ACROSS.map(D).sort((a, b) => Math.abs(a - from.z) - Math.abs(b - from.z))[0];
    const pts = [];
    if (Math.abs(from.z - roadFrom) > 0.01) pts.push(new THREE.Vector3(from.x, 0, roadFrom));
    if (Math.abs(roadFrom - l.roadZ) < 0.01) pts.push(new THREE.Vector3(to.x, 0, roadFrom));
    else {
      const mid = (from.x + to.x) / 2;
      const down = DOWN.map(W).sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid))[0];
      pts.push(new THREE.Vector3(down, 0, roadFrom), new THREE.Vector3(down, 0, l.roadZ), new THREE.Vector3(to.x, 0, l.roadZ));
    }
    pts.push(to.clone());
    return pts;
  }

  /** list: [{id, name, at, doing, home}]. Walks each person to where they are now. */
  function place(list) {
    const by = {};
    for (const q of list) (by[q.at] ||= []).push(q);
    list.forEach((q, i) => {
      const p = people.get(q.id) || person(q.id, q.name, i);
      const group = by[q.at];
      const to = standAt(q.at, group.indexOf(q), group.length);
      if (p.small.textContent !== (q.doing || "")) { p.small.textContent = q.doing || ""; p.w = 0; }
      if (p.e.classList.contains("is-crowd") !== group.length > 2) { p.e.classList.toggle("is-crowd", group.length > 2); p.w = 0; }
      p.e.classList.toggle("is-out", !q.home);
      p.e.classList.toggle("is-picked", !!q.picked);
      if (!p.placed) { p.fig.position.copy(to); p.placed = true; p.at = q.at; p.path = []; return; }
      const end = p.path.length ? p.path[p.path.length - 1] : p.fig.position;
      if (end.distanceTo(to) < 0.05) return;
      p.path = q.at === p.at ? [to] : route(p.fig.position, q.at, to);
      p.at = q.at;
    });
  }

  // -------------------------------------------------------------------------
  // Drawing
  // -------------------------------------------------------------------------

  const v = new THREE.Vector3();
  let width = 0, height = 0;
  // The town opens seen from the corner by the bank, at a slant.
  const VIEW_TALL = [51, 60, -48], VIEW_WIDE = [45, 50, -43];
  function resize() {
    const r = host.getBoundingClientRect();
    if (!r.width || !r.height) return;
    width = r.width; height = r.height;
    // Fonts may have loaded since the labels were measured.
    for (const o of [...placeLabels, ...people.values()]) o.w = 0;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // A narrow view stands farther back, so the whole town fits across.
    // A tall view looks at the town from its side, so the town runs down
    // the screen. Only until the visitor turns it.
    const tall = width / height < 1.1;
    camera.fov = tall ? 50 : width / height < 1.6 ? 44 : 38;
    if (!moved) camera.position.set(...(tall ? VIEW_TALL : VIEW_WIDE));
    camera.updateProjectionMatrix();
  }
  let moved = false;
  controls.addEventListener("start", () => { moved = true; });
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  resize();

  // Where a point lands on the screen, or null when it is out of view.
  function onScreen(pos) {
    v.copy(pos).project(camera);
    if (!(v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1)) return null;
    return { x: ((v.x + 1) / 2) * width, y: ((1 - v.y) / 2) * height };
  }
  function put(e, at) {
    e.style.visibility = at ? "visible" : "hidden";
    if (at) e.style.transform = `translate(${at.x}px, ${at.y}px) translate(-50%, -100%)`;
  }
  // A label's size changes only with its text, so it is measured then.
  const size = (o) => (o.w ? o : Object.assign(o, { w: o.e.offsetWidth, h: o.e.offsetHeight }));

  // The labels of people never cover each other or the name of a place.
  // Each one starts over its person. The one lowest on the screen keeps
  // its place, and each next one takes the clear spot nearest its person.
  // Spots around a label's own place, nearest first.
  function spots(o) {
    const out = [];
    for (let j = -2; j <= 4; j++) for (const k of [0, -1, 1, -2, 2]) out.push({ dx: k * (o.w / 2 + 3), dy: -j * (o.h + 3), d: (k * o.w / 2) ** 2 + (j * o.h * 1.3) ** 2 });
    return out.sort((a, b) => a.d - b.d);
  }
  function layout(list) {
    const GAP = 2;
    const taken = [];
    const box = (x, y, o) => ({ l: x - o.w / 2 - GAP, r: x + o.w / 2 + GAP, t: y - o.h - GAP, b: y + GAP });
    for (const l of placeLabels) {
      const at = onScreen(l.pos);
      put(l.e, at);
      if (at) taken.push(box(at.x, at.y, size(l)));
    }
    const shown = list.filter((x) => x.at).sort((a, b) => b.at.y - a.at.y);
    for (const x of shown) {
      const o = size(x.p);
      const clear = (cx, cy) => { const me = box(cx, cy, o); return me.t >= 0 && me.l >= 0 && me.r <= width && me.b <= height && !taken.some((t) => me.l < t.r && me.r > t.l && me.t < t.b && me.b > t.t); };
      // The spot it had last frame wins while it stays clear, so labels do not jump.
      let best = o.off && clear(x.at.x + o.off.dx, x.at.y + o.off.dy) ? o.off : null;
      if (!best) for (const c of spots(o)) if (clear(x.at.x + c.dx, x.at.y + c.dy)) { best = c; break; }
      o.off = best;
      if (best) { x.at.x += best.dx; x.at.y += best.dy; }
      else {
        // Nothing clear nearby: move straight up until it is clear.
        const y0 = x.at.y;
        for (let tries = 0; tries < 40 && !clear(x.at.x, x.at.y); tries++) x.at.y -= o.h / 2;
        if (!clear(x.at.x, x.at.y)) for (x.at.y = y0; x.at.y < height && !clear(x.at.x, x.at.y); ) x.at.y += o.h / 2;
      }
      taken.push(box(x.at.x, x.at.y, o));
    }
    for (const x of list) put(x.p.e, x.at);
  }

  const SPEED = 9;
  let last = performance.now(), running = true, raf = 0;
  const frames = [];
  function frame(now) {
    if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    frames.push(now);
    while (frames.length && now - frames[0] > 2000) frames.shift();
    const tags = [];
    for (const p of people.values()) {
      if (p.path.length) {
        const target = p.path[0];
        const dir = target.clone().sub(p.fig.position);
        const dist = dir.length(), step = SPEED * dt;
        if (dist <= step) { p.fig.position.copy(target); p.path.shift(); }
        else { dir.normalize(); p.fig.position.addScaledVector(dir, step); p.fig.rotation.y = Math.atan2(dir.x, dir.z); }
        p.phase += dt * 11;
        p.fig.userData.walk(p.phase, 1);
      } else {
        p.fig.userData.walk(0, 0);
        const face = lots[p.at] ? -lots[p.at].front : 1;
        p.fig.rotation.y += ((face > 0 ? 0 : Math.PI) - p.fig.rotation.y) * Math.min(1, dt * 6);
      }
      tags.push({ p, at: onScreen(new THREE.Vector3(p.fig.position.x, 2.9, p.fig.position.z)) });
    }
    layout(tags);
    controls.update();
    renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  }
  paint();
  raf = requestAnimationFrame(frame);

  const mo = new MutationObserver(paint);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

  return {
    place,
    /** Frames drawn per second over the last two seconds. */
    fps: () => (frames.length > 1 ? Math.round(((frames.length - 1) * 1000) / (frames[frames.length - 1] - frames[0])) : 0),
    pause() { running = false; cancelAnimationFrame(raf); },
    resume() { if (running) return; running = true; last = performance.now(); resize(); raf = requestAnimationFrame(frame); },
  };
}
