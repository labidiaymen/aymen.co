// Angular render: an app drawn as a tree of components, each one a block of
// small cubes. Tap a block to change its data, then watch which blocks Angular
// checks under three strategies.
//
// Zone.js: any change checks every component, from the root down.
// OnPush (on every component): the changed one and the ones above it.
// Signals: Angular walks down to the component that reads the signal and
// refreshes only that one. The ones above it are passed through, not checked.
//
// Every cube in the scene is one instance of one mesh, so the whole tree is a
// single draw call. Each frame moves the cubes from the clock.

import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let x = state;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

// The app: a small shop. Short names are used on narrow screens.
const TREE = ["app-root", "root", [
  ["app-header", "header"],
  ["app-main", "main", [
    ["product-list", "list", [["product-card", "card"], ["product-card", "card"], ["product-card", "card"]]],
    ["app-cart", "cart", [["cart-item", "item"], ["cart-total", "total"]]],
  ]],
  ["app-footer", "footer"],
]];

const PITCH = 0.2;
const CUBE = 0.172;
const STEP = 0.34; // seconds for the check to move down one level
const WHITE = new THREE.Color("#f4f1eb");
const ORANGE = new THREE.Color("#ff5a1f");
const WARM = new THREE.Color("#ffb08a");
const EDGE = new THREE.Color("#b8b2a8");
const WALK = new THREE.Color("#5f5a52");
const MODES = ["zone", "onpush", "signals"];

export function start(host, { onMode, onCount } = {}) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const debug = location.search.includes("debug");
  const canvas = document.createElement("canvas");
  host.appendChild(canvas);
  const labelLayer = document.createElement("div");
  labelLayer.className = "ar-labels";
  host.appendChild(labelLayer);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: debug });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  scene.add(new THREE.HemisphereLight(0xffffff, 0xcfc8bc, 1.1));
  const sun = new THREE.DirectionalLight(0xffffff, 2.1);
  sun.position.set(2.5, 5, 10);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 6, bottom: -7, near: 1, far: 30 });
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.02;
  scene.add(sun);

  // A back wall that only shows shadows, so the blocks sit on the page.
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(40, 30), new THREE.ShadowMaterial({ opacity: 0.07, depthWrite: false }));
  wall.position.z = -0.55;
  wall.receiveShadow = true;
  scene.add(wall);

  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 200);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.minPolarAngle = Math.PI * 0.32;
  controls.maxPolarAngle = Math.PI * 0.56;
  controls.minAzimuthAngle = -0.7;
  controls.maxAzimuthAngle = 0.7;

  // ------------------------------------------------------------ the tree

  const nodes = [];
  (function walk(def, parent, depth) {
    const node = { name: def[0], short: def[1], parent, depth, children: [], index: nodes.length };
    nodes.push(node);
    if (parent) parent.children.push(node);
    for (const child of def[2] || []) walk(child, node, depth + 1);
  })(TREE, null, 0);
  const edges = nodes.filter((n) => n.parent).map((n) => ({ from: n.parent, to: n, heat: 0, walk: 0, line: null, points: [] }));
  const ancestors = (n) => { const path = []; for (let p = n; p; p = p.parent) path.unshift(p); return path; };

  // Each component is a block of cubes. Bigger near the root, with a few top
  // cubes missing so every block has its own shape.
  const rand = seededRandom(7);
  const cubes = [];
  for (const node of nodes) {
    const [nx, ny, nz] = node.depth === 0 ? [6, 3, 3] : node.children.length ? [4, 3, 2] : [3, 2, 2];
    node.size = { w: nx * PITCH, h: ny * PITCH };
    node.cubes = [];
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) for (let z = 0; z < nz; z++) {
      if (y === ny - 1 && rand() < 0.3) continue;
      const cube = {
        node,
        local: new THREE.Vector3((x - (nx - 1) / 2) * PITCH, (y - (ny - 1) / 2) * PITCH, (z - (nz - 1) / 2) * PITCH),
        scatter: new THREE.Vector3(),
        spin: new THREE.Quaternion().setFromEuler(new THREE.Euler(rand() * 6, rand() * 6, rand() * 6)),
        delay: rand() * 0.7,
        popDelay: (y * 0.06) + rand() * 0.12,
        shade: 0.93 + rand() * 0.07,
      };
      cubes.push(cube);
      node.cubes.push(cube);
    }
  }

  const mesh = new THREE.InstancedMesh(new RoundedBoxGeometry(CUBE, CUBE, CUBE, 2, 0.022), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72 }), cubes.length);
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(mesh);
  for (let i = 0; i < cubes.length; i++) mesh.setColorAt(i, WHITE);

  const edgeGroup = new THREE.Group();
  scene.add(edgeGroup);
  for (const e of edges) {
    e.line = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: EDGE.clone(), transparent: true, opacity: 0 }));
    edgeGroup.add(e.line);
  }

  // The dots that carry the check down an edge.
  const MAX_PULSES = 24;
  const pulseMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.045, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffffff }), MAX_PULSES);
  pulseMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  pulseMesh.frustumCulled = false;
  for (let i = 0; i < MAX_PULSES; i++) pulseMesh.setColorAt(i, ORANGE);
  scene.add(pulseMesh);

  for (const node of nodes) {
    node.label = document.createElement("span");
    labelLayer.appendChild(node.label);
  }

  let narrow = false;
  let width = 1, height = 1;
  function layout() {
    const gap = narrow ? 0.74 : 1.62;
    const rise = narrow ? 1.75 : 1.55;
    let leaf = 0;
    (function place(n) {
      if (!n.children.length) n.x = leaf++ * gap;
      else { n.children.forEach(place); n.x = (n.children[0].x + n.children[n.children.length - 1].x) / 2; }
      n.y = -n.depth * rise;
    })(nodes[0]);
    const mid = (leaf - 1) * gap / 2;
    for (const n of nodes) { n.x -= mid; n.y += rise * 1.5; n.home = new THREE.Vector3(n.x, n.y, 0); }
    for (const n of nodes) n.label.textContent = narrow ? n.short : n.name;
    // Elbow edges: down from the parent, across, down into the child.
    for (const e of edges) {
      const a = e.from, b = e.to;
      const top = a.y - a.size.h / 2 - 0.06, bottom = b.y + b.size.h / 2 + 0.06, mid = (top + bottom) / 2 + 0.1;
      e.points = [new THREE.Vector3(a.x, top, 0), new THREE.Vector3(a.x, mid, 0), new THREE.Vector3(b.x, mid, 0), new THREE.Vector3(b.x, bottom, 0)];
      e.line.geometry.setFromPoints(e.points);
      e.lengths = [0];
      for (let i = 1; i < e.points.length; i++) e.lengths.push(e.lengths[i - 1] + e.points[i].distanceTo(e.points[i - 1]));
    }
    const r = seededRandom(3);
    for (const c of cubes) {
      // The loose cubes start in a cloud on the left, like parts not yet built.
      const a = r() * Math.PI * 2, d = Math.sqrt(r());
      c.scatter.set(-(narrow ? 3.2 : 6.2) + Math.cos(a) * d * 1.8, 0.2 + Math.sin(a) * d * 2.6, (r() - 0.5) * 2.2);
    }
    return { w: (leaf - 1) * gap + 1.4, h: rise * 3 + 2.2 };
  }
  let bounds = layout();

  // ------------------------------------------------------------ state

  let mode = "zone";
  let speed = 1;
  let time = 0;
  let buildAt = reduce ? -100 : 0.2;
  let events = [];
  let pulses = [];
  let demo = true;
  let demoAt = 0;
  let demoStep = 0;
  let count = { checked: 0, updated: 0, total: nodes.length };
  for (const n of nodes) { n.heat = 0; n.bump = 0; n.press = 0; n.popAt = -100; n.updated = false; }

  const buildTime = (n) => buildAt + n.depth * 0.45;
  const builtAt = () => buildAt + 3 * 0.45 + 1.6;

  function check(node, changed) {
    node.heat = 1;
    node.bump = 1;
    node.updated = changed;
    count.checked++;
    if (changed) { node.popAt = time; count.updated++; }
    onCount?.({ ...count, mode });
  }

  function fire(target) {
    events = [];
    pulses = [];
    count = { checked: 0, updated: 0, total: nodes.length };
    onCount?.({ ...count, mode });
    target.press = 1;
    for (const n of nodes) { n.heat *= 0.3; n.updated = false; }
    const at = time + 0.12;
    const path = ancestors(target);
    const visit = mode === "zone" ? nodes : mode === "onpush" ? path : [target];
    for (const n of visit) events.push({ at: at + n.depth * STEP, run: () => check(n, n === target) });
    events.sort((a, b) => a.at - b.at);
    const walked = mode === "zone" ? edges : edges.filter((e) => path.includes(e.to));
    // With signals the check passes through the ancestors without refreshing them.
    for (const e of walked) pulses.push({ edge: e, at: at + e.from.depth * STEP, faint: mode === "signals" });
  }

  function setMode(name, fromUser) {
    if (!MODES.includes(name)) return;
    if (fromUser) demo = false;
    mode = name;
    onMode?.(name);
  }

  function rebuild() {
    buildAt = reduce ? -100 : time + 0.1;
    events = [];
    pulses = [];
    for (const n of nodes) { n.heat = 0; n.popAt = -100; }
    demoAt = time;
  }

  // ------------------------------------------------------------ input

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  function pick(e) {
    const rect = canvas.getBoundingClientRect();
    pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    mesh.computeBoundingSphere();
    const hit = raycaster.intersectObject(mesh)[0];
    return hit ? cubes[hit.instanceId].node : null;
  }
  let down = null;
  canvas.addEventListener("pointerdown", (e) => { demo = false; down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  canvas.addEventListener("pointerup", (e) => {
    if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6 && performance.now() - down.t < 400 && time > builtAt() - 0.8) {
      const node = pick(e);
      if (node) fire(node);
    }
    down = null;
  });
  canvas.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse" && !down) canvas.style.cursor = pick(e) ? "pointer" : "grab"; });
  canvas.addEventListener("wheel", () => { demo = false; }, { passive: true });
  for (const type of ["selectstart", "dblclick", "contextmenu"]) host.addEventListener(type, (e) => e.preventDefault());

  // The idle loop: tap a component under each strategy in turn.
  const demoTargets = [5, 9, 4, 8, 1, 6, 3];
  function demoTick() {
    if (time < builtAt() || time - demoAt < 3.4) return;
    demoAt = time;
    setMode(MODES[demoStep % 3]);
    fire(nodes[demoTargets[Math.floor(demoStep / 3) % demoTargets.length]]);
    demoStep++;
  }

  // ------------------------------------------------------------ frame

  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1);
  const identity = new THREE.Quaternion(), tilt = new THREE.Quaternion(), axis = new THREE.Vector3(1, 0, 0.4).normalize();
  const color = new THREE.Color(), v = new THREE.Vector3();
  const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.pow(1 - x, 3));
  const clock = new THREE.Clock();

  function pointOn(e, k) {
    const d = k * e.lengths[e.lengths.length - 1];
    for (let i = 1; i < e.points.length; i++) {
      if (d <= e.lengths[i] || i === e.points.length - 1) {
        const seg = e.lengths[i] - e.lengths[i - 1] || 1;
        return v.lerpVectors(e.points[i - 1], e.points[i], Math.min(1, (d - e.lengths[i - 1]) / seg));
      }
    }
    return v;
  }

  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05) * speed;
    time += dt;
    if (demo) demoTick();
    while (events.length && events[0].at <= time) events.shift().run();

    for (const n of nodes) {
      n.heat = Math.max(0, n.heat - dt * (n.updated ? 0.55 : 0.85));
      n.bump = Math.max(0, n.bump - dt * 3);
      n.press = Math.max(0, n.press - dt * 5);
    }

    for (let i = 0; i < cubes.length; i++) {
      const c = cubes[i], n = c.node;
      const k = ease((time - buildTime(n) - c.delay) / 1.1);
      p.copy(c.scatter).lerp(v.copy(n.home).add(c.local), k);
      q.slerpQuaternions(c.spin, identity, k);
      // A checked block lifts a little. A block that changed rebuilds itself.
      p.y += Math.sin(n.bump * Math.PI) * 0.06 - n.press * 0.05;
      const pt = (time - n.popAt - c.popDelay) / 0.55;
      if (pt > 0 && pt < 1) {
        const lift = Math.sin(pt * Math.PI);
        p.y += lift * 0.24;
        p.z += lift * 0.12;
        q.multiply(tilt.setFromAxisAngle(axis, lift * 1.2));
      }
      m.compose(p, q, s);
      mesh.setMatrixAt(i, m);
      const heat = n.updated ? n.heat : n.heat * 0.85;
      color.copy(WHITE).lerp(n.updated ? ORANGE : WARM, Math.min(1, heat * 1.3)).multiplyScalar(c.shade);
      mesh.setColorAt(i, color);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;

    for (const e of edges) {
      e.heat = Math.max(0, e.heat - dt * 1.2);
      e.walk = Math.max(0, e.walk - dt * 0.9);
      e.line.material.opacity = 0.9 * ease((time - buildTime(e.to) - 0.6) / 0.6);
      e.line.material.color.copy(EDGE).lerp(WALK, e.walk).lerp(ORANGE, e.heat);
    }
    let shown = 0;
    for (const pulse of pulses) {
      const k = (time - pulse.at) / STEP;
      if (k < 0 || k > 1 || shown >= MAX_PULSES) continue;
      if (pulse.faint) pulse.edge.walk = 1; else pulse.edge.heat = 1;
      m.compose(pointOn(pulse.edge, k), identity, s.setScalar(pulse.faint ? 0.8 : 1));
      pulseMesh.setMatrixAt(shown, m);
      pulseMesh.setColorAt(shown, pulse.faint ? WALK : ORANGE);
      shown++;
    }
    s.setScalar(1);
    pulseMesh.count = shown;
    pulseMesh.instanceMatrix.needsUpdate = true;
    if (pulseMesh.instanceColor) pulseMesh.instanceColor.needsUpdate = true;

    controls.update();
    renderer.render(scene, camera);

    for (const n of nodes) {
      v.set(n.x, n.y + n.size.h / 2 + 0.17, 0).project(camera);
      const shown = ease((time - buildTime(n) - 0.9) / 0.5);
      n.label.style.transform = `translate(${((v.x + 1) / 2) * width}px, ${((1 - v.y) / 2) * height}px) translate(-50%, -100%)`;
      n.label.style.opacity = shown;
      n.label.className = n.heat > 0.25 ? (n.updated ? "is-updated" : "is-checked") : "";
    }
  }

  function frameCamera() {
    const aspect = width / height;
    const fov = THREE.MathUtils.degToRad(camera.fov);
    const fitH = bounds.h / (2 * Math.tan(fov / 2));
    const fitW = bounds.w / aspect / (2 * Math.tan(fov / 2));
    const dist = Math.max(fitH, fitW) * 1.08 + 1;
    const dir = new THREE.Vector3(0.26, 0.2, 1).normalize();
    controls.target.set(0, -0.3, 0);
    camera.position.copy(controls.target).addScaledVector(dir, dist);
  }

  function resize() {
    width = host.clientWidth; height = host.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    const wasNarrow = narrow;
    narrow = width < 620;
    if (narrow !== wasNarrow) bounds = layout();
    camera.fov = narrow ? 32 : 26;
    camera.updateProjectionMatrix();
    controls.minDistance = 4;
    controls.maxDistance = 40;
    frameCamera();
  }
  new ResizeObserver(resize).observe(host);
  resize();
  renderer.setAnimationLoop(frame);

  const api = {
    setMode(name) { setMode(name, true); },
    tap(i) { demo = false; fire(nodes[i]); },
    setSpeed(value) { speed = value; },
    rebuild() { demo = false; rebuild(); },
  };
  if (debug) window.__ar = { api, nodes, step: frame, get time() { return time; }, set demo(v) { demo = v; } };
  return api;
}
