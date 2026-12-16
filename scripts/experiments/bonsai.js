// Bonsai: a small tree that grows from a fixed set of rules and a seed.
// Every tap draws a new seed, so the same rules grow a different tree.
// The randomness setting scales every random choice: at zero the seed
// stops mattering and every tree comes out the same.

import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// A small seeded random number generator, so a seed always grows the same tree.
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

const SEASONS = {
  summer: { leaves: ["#3f6b2f", "#5a8a3c", "#76a548"], fall: null },
  autumn: { leaves: ["#a63d22", "#d0752a", "#e0a13a"], fall: ["#c4562a", "#e09a3a", "#a63d22"] },
  blossom: { leaves: ["#efb3c4", "#e68aa5", "#f8d6df"], fall: ["#f4c2cf", "#fbe3e9", "#e68aa5"] },
};

const GROW_SECONDS = 3.6;
const SOIL_Y = 0.47;
const TABLE_Y = 0.12;

export function start(host, { onTree } = {}) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const debug = location.search.includes("debug");
  const canvas = document.createElement("canvas");
  canvas.className = "bz-canvas";
  host.appendChild(canvas);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: debug });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const backdrop = new THREE.Color("#d8d1c3");
  scene.background = backdrop;
  scene.fog = new THREE.Fog(backdrop, 9, 22);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;

  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  camera.position.set(4.0, 2.0, 4.6);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.target.set(0, 1.0, 0);
  controls.minDistance = 2.2;
  controls.maxDistance = 9;
  controls.maxPolarAngle = Math.PI * 0.52;
  controls.autoRotate = !reduce;
  controls.autoRotateSpeed = 0.6;

  scene.add(new THREE.HemisphereLight(0xfff6e8, 0x6b6257, 0.9));
  const sun = new THREE.DirectionalLight(0xfff1dc, 2.2);
  sun.position.set(3, 7, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 4, bottom: -2, near: 1, far: 20 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  scene.add(sun);

  const standard = (color, roughness = 0.7, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const materials = {
    floor: standard("#d2cabb", 1),
    wood: standard("#4a3326", 0.55),
    glaze: new THREE.MeshPhysicalMaterial({ color: "#2f3d4f", roughness: 0.28, clearcoat: 0.6, clearcoatRoughness: 0.2 }),
    soil: standard("#3a2d22", 1),
    moss: new THREE.MeshStandardMaterial({ color: "#4d6a2e", roughness: 1 }),
    stone: new THREE.MeshStandardMaterial({ color: "#8a877f", roughness: 0.9, flatShading: true }),
    bark: new THREE.MeshStandardMaterial({ color: "#5d4a3b", roughness: 0.95 }),
    leaves: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, flatShading: true }),
    petal: new THREE.MeshStandardMaterial({ roughness: 0.8, side: THREE.DoubleSide }),
  };

  // ------------------------------------------------------------ the set

  const floor = new THREE.Mesh(new THREE.CircleGeometry(30, 64), materials.floor);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const stand = new THREE.Mesh(new RoundedBoxGeometry(2.5, TABLE_Y, 1.5, 3, 0.03), materials.wood);
  stand.position.y = TABLE_Y / 2;
  stand.castShadow = stand.receiveShadow = true;
  scene.add(stand);

  const pot = new THREE.Group();
  scene.add(pot);
  const potBody = new THREE.Mesh(new RoundedBoxGeometry(1.6, 0.3, 1.05, 4, 0.06), materials.glaze);
  potBody.position.y = TABLE_Y + 0.04 + 0.15;
  potBody.castShadow = potBody.receiveShadow = true;
  pot.add(potBody);
  for (const [x, z] of [[-0.62, -0.38], [0.62, -0.38], [-0.62, 0.38], [0.62, 0.38]]) {
    const foot = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.06, 0.12, 2, 0.02), materials.glaze);
    foot.position.set(x, TABLE_Y + 0.03, z);
    foot.castShadow = true;
    pot.add(foot);
  }
  const soil = new THREE.Mesh(new THREE.PlaneGeometry(1.48, 0.93), materials.soil);
  soil.rotation.x = -Math.PI / 2;
  soil.position.y = SOIL_Y;
  soil.receiveShadow = true;
  pot.add(soil);

  // Moss and a stone never change, so they use a fixed seed.
  const setRandom = seededRandom(7);
  for (let i = 0; i < 40; i++) {
    const moss = new THREE.Mesh(new THREE.IcosahedronGeometry(0.03 + setRandom() * 0.04, 1), materials.moss);
    moss.position.set(-0.68 + setRandom() * 1.36, SOIL_Y, -0.4 + setRandom() * 0.8);
    moss.scale.y = 0.6;
    moss.receiveShadow = true;
    pot.add(moss);
  }
  const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.13, 0), materials.stone);
  stone.position.set(0.48, SOIL_Y + 0.04, 0.18);
  stone.scale.set(1.3, 0.75, 1);
  stone.rotation.set(0.3, 0.8, 0.1);
  stone.castShadow = stone.receiveShadow = true;
  pot.add(stone);

  // ------------------------------------------------------------ the tree

  // A branch is a group whose local +y axis points along the branch. Its
  // children hang off points along it, so they move when it sways.
  const treeRoot = new THREE.Group();
  treeRoot.position.set(-0.18, SOIL_Y, 0);
  scene.add(treeRoot);

  const leafBlob = new THREE.IcosahedronGeometry(1, 1);
  const branches = [];
  const pads = [];
  let season = "summer";
  let seed = 1 + Math.floor(Math.random() * 9999);
  let randomness = 0.5;
  let growStart = 0;

  function addBranch(parent, spec) {
    const group = new THREE.Group();
    group.rotation.order = "YXZ";
    const geometry = new THREE.CylinderGeometry(spec.radiusTop, spec.radiusBottom, 1, 12, 1);
    geometry.translate(0, 0.5, 0);
    const mesh = new THREE.Mesh(geometry, materials.bark);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    const joint = new THREE.Mesh(new THREE.SphereGeometry(spec.radiusBottom, 12, 8), materials.bark);
    joint.castShadow = true;
    group.add(joint);
    (parent ? parent.group : treeRoot).add(group);
    const branch = { ...spec, parent, group, mesh, joint, grown: 0, phase: Math.random() * Math.PI * 2 };
    branches.push(branch);
    return branch;
  }

  function addPad(branch, size, random, jitter) {
    const blobs = [];
    const shades = [];
    const count = 7;
    for (let i = 0; i < count; i++) {
      const blob = leafBlob.clone();
      const r = size * (0.42 + 0.18 * i / count + jitter(0.08));
      const angle = (i / count) * Math.PI * 2 + jitter(0.6);
      const spread = i === 0 ? 0 : size * 0.62;
      blob.scale(r, r * 0.55, r);
      blob.translate(Math.cos(angle) * spread, (i === 0 ? 0.08 : 0) * size + jitter(0.04), Math.sin(angle) * spread);
      const colors = new Float32Array(blob.attributes.position.count * 3);
      blob.setAttribute("color", new THREE.BufferAttribute(colors, 3));
      blobs.push(blob);
      shades.push({ from: 0, to: blob.attributes.position.count, tone: Math.floor(random() * 3), light: 0.88 + random() * 0.22 });
    }
    const geometry = mergeGeometries(blobs);
    blobs.forEach((b) => b.dispose());
    let offset = 0;
    shades.forEach((s) => { s.from = offset; offset += s.to; s.to = offset; });
    const mesh = new THREE.Mesh(geometry, materials.leaves);
    mesh.castShadow = true;
    mesh.position.y = branch.length;
    branch.group.add(mesh);
    const pad = { branch, mesh, shades, size };
    pads.push(pad);
    return pad;
  }

  // The rules. Every random draw is scaled by the randomness setting.
  function buildTree() {
    clearTree();
    const random = seededRandom(seed);
    const jitter = (amount) => (random() * 2 - 1) * randomness * amount;
    const chance = (p) => random() < p * randomness;

    const trunkSegments = 5 + (chance(0.7) ? 1 : 0);
    let parent = null;
    let radius = 0.2;
    let side = 1;
    let height = 0;
    for (let i = 0; i < trunkSegments; i++) {
      const length = 0.27 + jitter(0.07);
      const radiusTop = radius * 0.8;
      const trunk = addBranch(parent, {
        length, radiusBottom: radius, radiusTop, at: 1, depth: 0,
        azimuth: i === 0 ? jitter(Math.PI) : jitter(0.5),
        pitch: (i === 0 ? 0.1 : 0.3 * side) + jitter(0.3),
      });
      height += length;
      if (i >= 1) {
        // One side branch per trunk segment, turning around the trunk.
        const main = addBranch(trunk, {
          length: 0.78 * (1 - (i / trunkSegments) * 0.5) + jitter(0.2),
          radiusBottom: radiusTop * 0.62, radiusTop: radiusTop * 0.4, at: 0.65, depth: 1,
          azimuth: i * 2.4 + jitter(0.8),
          pitch: 1.3 + jitter(0.25),
        });
        growTwigs(main, 2, random, jitter, chance);
      }
      parent = trunk;
      radius = radiusTop;
      side = -side;
    }
    addPad(parent, 0.4 + jitter(0.06), random, jitter);
    schedule();
    applySeason(true);
    onTree?.({ seed, randomness });
  }

  function growTwigs(branch, depth, random, jitter, chance) {
    if (depth === 0) {
      addPad(branch, 0.24 + jitter(0.07), random, jitter);
      return;
    }
    const count = 2 + (chance(0.6) ? 1 : 0);
    const turn = jitter(Math.PI);
    for (let k = 0; k < count; k++) {
      const twig = addBranch(branch, {
        length: branch.length * 0.6 + jitter(0.08),
        radiusBottom: branch.radiusTop, radiusTop: branch.radiusTop * 0.6,
        at: 0.55 + (k / count) * 0.45, depth: branch.depth + 1,
        azimuth: turn + (k / count) * Math.PI * 2 + jitter(0.6),
        pitch: 0.6 + jitter(0.3),
      });
      growTwigs(twig, depth - 1, random, jitter, chance);
    }
  }

  // Each branch starts when its parent reaches it. The whole tree is then
  // squeezed into the same few seconds.
  function schedule() {
    // A parent always comes before its children in the list. Trunk
    // segments hang off the end of the one below, so they follow each other.
    let end = 0;
    for (const b of branches) {
      b.duration = 0.25 + b.length * 0.9;
      b.start = b.parent ? b.parent.start + b.parent.duration * b.at : 0;
      end = Math.max(end, b.start + b.duration);
    }
    const scale = GROW_SECONDS / (end + 0.6);
    for (const b of branches) { b.start *= scale; b.duration *= scale; }
    for (const p of pads) { p.start = p.branch.start + p.branch.duration; p.duration = 0.6; }
    // Pads face up in the world, whatever angle their branch has.
    treeRoot.updateMatrixWorld(true);
    for (const b of branches) b.group.rotation.set(0, b.azimuth, b.pitch);
    treeRoot.updateMatrixWorld(true);
    const q = new THREE.Quaternion();
    for (const p of pads) p.mesh.quaternion.copy(p.branch.group.getWorldQuaternion(q).invert());
  }

  function clearTree() {
    for (const b of branches) { b.mesh.geometry.dispose(); b.joint.geometry.dispose(); }
    for (const p of pads) p.mesh.geometry.dispose();
    treeRoot.clear();
    branches.length = 0;
    pads.length = 0;
  }

  // ------------------------------------------------------------ seasons

  const colorFrom = new THREE.Color();
  const colorTo = new THREE.Color();
  let seasonBlend = 1;
  let previousSeason = season;

  function applySeason(instant) {
    if (instant) seasonBlend = 1;
    const now = SEASONS[season].leaves.map((c) => new THREE.Color(c));
    const before = SEASONS[previousSeason].leaves.map((c) => new THREE.Color(c));
    const k = seasonBlend * seasonBlend * (3 - 2 * seasonBlend);
    for (const p of pads) {
      const colors = p.mesh.geometry.attributes.color;
      for (const s of p.shades) {
        colorFrom.copy(before[s.tone]).multiplyScalar(s.light);
        colorTo.copy(now[s.tone]).multiplyScalar(s.light);
        colorFrom.lerp(colorTo, k);
        for (let v = s.from; v < s.to; v++) colors.setXYZ(v, colorFrom.r, colorFrom.g, colorFrom.b);
      }
      colors.needsUpdate = true;
    }
  }

  // Falling leaves or petals, for autumn and blossom.
  const FALLING = 70;
  const fallGeometry = new THREE.PlaneGeometry(0.045, 0.03);
  const falling = new THREE.InstancedMesh(fallGeometry, materials.petal, FALLING);
  falling.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  falling.castShadow = true;
  scene.add(falling);
  const fallers = Array.from({ length: FALLING }, () => ({ alive: false, wait: Math.random() * 6, p: new THREE.Vector3(), v: new THREE.Vector3(), spin: new THREE.Euler(), rate: new THREE.Vector3() }));
  const fallMatrix = new THREE.Matrix4();
  const fallQuat = new THREE.Quaternion();
  const fallScale = new THREE.Vector3();
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < FALLING; i++) falling.setMatrixAt(i, hidden);
  function paintFallers() {
    const palette = SEASONS[season].fall;
    if (!palette) return;
    const c = new THREE.Color();
    for (let i = 0; i < FALLING; i++) falling.setColorAt(i, c.set(palette[i % palette.length]));
    falling.instanceColor.needsUpdate = true;
  }

  function stepFallers(dt) {
    const active = SEASONS[season].fall && !reduce && pads.length;
    for (let i = 0; i < FALLING; i++) {
      const f = fallers[i];
      if (!f.alive) {
        f.wait -= dt;
        if (f.wait > 0 || !active || elapsed() < GROW_SECONDS) { falling.setMatrixAt(i, hidden); continue; }
        const pad = pads[Math.floor(Math.random() * pads.length)];
        pad.mesh.getWorldPosition(f.p);
        f.p.x += (Math.random() - 0.5) * pad.size * 1.4;
        f.p.z += (Math.random() - 0.5) * pad.size * 1.4;
        f.v.set((Math.random() - 0.5) * 0.08, -0.12 - Math.random() * 0.1, (Math.random() - 0.5) * 0.08);
        f.rate.set(Math.random() * 4, Math.random() * 4, Math.random() * 4);
        f.alive = true;
      }
      f.p.addScaledVector(f.v, dt);
      f.p.x += Math.sin(clock.elapsedTime * 1.3 + i) * 0.12 * dt;
      f.spin.x += f.rate.x * dt; f.spin.y += f.rate.y * dt; f.spin.z += f.rate.z * dt;
      const ground = Math.abs(f.p.x + 0.18) < 0.74 && Math.abs(f.p.z) < 0.46 ? SOIL_Y + 0.01 : 0.01;
      if (f.p.y <= ground) { f.alive = false; f.wait = 1 + Math.random() * 5; }
      fallMatrix.compose(f.p, fallQuat.setFromEuler(f.spin), fallScale.set(1, 1, 1));
      falling.setMatrixAt(i, fallMatrix);
    }
    falling.instanceMatrix.needsUpdate = true;
  }

  // ------------------------------------------------------------ growth and wind

  const clock = new THREE.Clock();
  const elapsed = () => clock.elapsedTime - growStart;
  const ease = (x) => 1 - Math.pow(1 - x, 3);
  const easeBack = (x) => { const c = 1.6; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };

  function stepTree() {
    const t = reduce ? Infinity : elapsed();
    const time = clock.elapsedTime;
    for (const b of branches) {
      const g = b.duration ? ease(Math.min(1, Math.max(0, (t - b.start) / b.duration))) : 1;
      b.grown = g;
      b.group.visible = g > 0;
      const thick = 0.25 + 0.75 * g;
      b.mesh.scale.set(thick, Math.max(1e-4, b.length * g), thick);
      b.joint.scale.setScalar(thick);
      if (b.parent) b.group.position.y = b.parent.length * b.at * b.parent.grown;
      // A light wind. Thin branches move more than the trunk.
      const sway = reduce ? 0 : (0.006 + b.depth * 0.012) * (0.7 + 0.3 * Math.sin(time * 0.37));
      b.group.rotation.set(Math.sin(time * 0.9 + b.phase) * sway * 0.6, b.azimuth, b.pitch + Math.sin(time * 1.3 + b.phase) * sway);
    }
    for (const p of pads) {
      const g = Math.min(1, Math.max(0, (t - p.start) / p.duration));
      p.mesh.visible = g > 0;
      p.mesh.scale.setScalar(Math.max(1e-4, g < 1 ? easeBack(g) : 1));
      p.mesh.position.y = p.branch.length * p.branch.grown;
    }
  }

  // ------------------------------------------------------------ controls

  // Until someone touches it, it grows a new tree every few seconds.
  let demo = !reduce;
  const DEMO_EVERY = 9;
  function endDemo() { demo = false; }

  function grow() {
    seed = 1 + Math.floor(Math.random() * 9999);
    growStart = clock.elapsedTime;
    buildTree();
  }

  let down = null;
  canvas.addEventListener("pointerdown", (e) => { endDemo(); down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  canvas.addEventListener("pointerup", (e) => {
    if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6 && performance.now() - down.t < 350) grow();
    down = null;
  });
  canvas.addEventListener("wheel", endDemo, { passive: true });
  for (const type of ["selectstart", "dblclick", "contextmenu"]) host.addEventListener(type, (e) => e.preventDefault());

  // ------------------------------------------------------------ loop

  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05);
    if (demo && elapsed() > DEMO_EVERY) grow();
    if (seasonBlend < 1) { seasonBlend = Math.min(1, seasonBlend + dt * 1.2); applySeason(false); }
    stepTree();
    stepFallers(dt);
    controls.update();
    renderer.render(scene, camera);
  }

  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Step back on narrow screens so the whole tree fits.
    camera.fov = w / h < 0.9 ? 46 : 34;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(host);
  resize();

  growStart = clock.getElapsedTime();
  buildTree();
  paintFallers();
  renderer.setAnimationLoop(frame);

  const api = {
    grow() { endDemo(); grow(); },
    setRandomness(value) {
      endDemo();
      randomness = value;
      growStart = clock.elapsedTime - GROW_SECONDS - 1;
      buildTree();
    },
    setSeason(name) {
      if (!SEASONS[name] || name === season) return;
      previousSeason = season;
      season = name;
      seasonBlend = reduce ? 1 : 0;
      applySeason(reduce);
      paintFallers();
      for (const f of fallers) if (!f.alive) f.wait = Math.random() * 3;
    },
  };
  if (debug) window.__bz = { api, branches, pads, camera, renderer, controls, step: frame };
  return api;
}
