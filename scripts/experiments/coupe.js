// Coupe: an original boxy two-door from the 1980s school of rear-drive
// cars, built from simple shapes in three.js. In the garage it comes apart
// into its parts, so you can see the engine, the exhaust and everything
// under the shell. On the lot you can drive it and hold it in a slide.

import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

const Y = new THREE.Vector3(0, 1, 0);

export function start(host, { onPart, onTelemetry, onMode } = {}) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canvas = document.createElement("canvas");
  canvas.className = "cp-canvas";
  host.appendChild(canvas);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: location.search.includes("debug") });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 400);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.target.set(0, 0.7, 0);
  controls.minDistance = 3;
  controls.maxDistance = 16;
  controls.maxPolarAngle = Math.PI * 0.49;
  controls.autoRotate = !reduce;
  controls.autoRotateSpeed = 0.7;
  camera.position.set(5.6, 2.6, 6.2);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x445055, 0.7));
  const sun = new THREE.DirectionalLight(0xffffff, 1.8);
  sun.position.set(5, 10, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 30 });
  sun.shadow.bias = -0.0005;
  scene.add(sun, sun.target);

  // ------------------------------------------------------------ materials

  const std = (color, roughness = 0.6, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const mat = {
    paint: new THREE.MeshPhysicalMaterial({ color: "#a8322b", metalness: 0.25, roughness: 0.38, clearcoat: 1, clearcoatRoughness: 0.06 }),
    trim: std("#1a1b1d", 0.55),
    rubber: std("#141414", 0.92),
    chrome: std("#d9dcdf", 0.14, 1),
    metal: std("#8c9196", 0.42, 0.8),
    dark: std("#3a3d41", 0.5, 0.6),
    block: std("#7a7f84", 0.55, 0.7),
    cover: std("#2c2d2f", 0.35, 0.4),
    glass: new THREE.MeshPhysicalMaterial({ color: "#8fa6b0", roughness: 0.04, metalness: 0, transparent: true, opacity: 0.32, depthWrite: false }),
    lamp: new THREE.MeshStandardMaterial({ color: "#f4f1e6", emissive: "#fff6d8", emissiveIntensity: 0.25, roughness: 0.1 }),
    tail: new THREE.MeshStandardMaterial({ color: "#8f141a", emissive: "#a3121a", emissiveIntensity: 0.35, roughness: 0.25 }),
    amber: new THREE.MeshStandardMaterial({ color: "#d8862a", emissive: "#a35a10", emissiveIntensity: 0.25, roughness: 0.25 }),
    seat: std("#2a2725", 0.85),
    copper: std("#a8693e", 0.45, 0.7),
    spring: std("#c9a227", 0.4, 0.5),
    bronze: std("#a8814a", 0.28, 0.9),
    cage: std("#dcdcdc", 0.35, 0.6),
    stripe: std("#f1efe8", 0.4),
    strap: std("#c8202a", 0.7),
  };

  // ------------------------------------------------------------ the car

  // The car faces +z. Its own +x is its left side.
  const car = new THREE.Group();
  const sprung = new THREE.Group();
  car.add(sprung);
  sprung.position.y = -0.05;
  scene.add(car);

  const parts = [];
  function part(name, note, dir, parent = sprung) {
    const g = new THREE.Group();
    parent.add(g);
    const p = { name, note, group: g, dir: new THREE.Vector3(...dir), order: parts.length, meshes: [], e: 0 };
    parts.push(p);
    return p;
  }
  // Every mesh gets its own copy of its material, so a part can be lit up
  // on its own when it is picked.
  function add(p, geo, m, x = 0, y = 0, z = 0) {
    const mesh = new THREE.Mesh(geo, m.clone());
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.part = p;
    mesh.userData.lamp = m === mat.lamp || m === mat.tail || m === mat.amber;
    p.group.add(mesh);
    p.meshes.push(mesh);
    return mesh;
  }
  const rbox = (w, h, d, r = 0.03) => new RoundedBoxGeometry(w, h, d, 3, r);
  function beam(p, a, b, r, m, seg = 14) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
    const len = A.distanceTo(B);
    const mesh = add(p, new THREE.CylinderGeometry(r, r, len, seg), m);
    mesh.position.copy(A).add(B).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(Y, B.clone().sub(A).normalize());
    return mesh;
  }
  const tube = (p, pts, r, m) => add(p, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q))), 64, r, 12), m);
  // A side profile in (z, y), pushed out across the width of the car.
  function profile(pts, width, bevel = 0.035) {
    const s = new THREE.Shape();
    s.moveTo(pts[0][0], pts[0][1]);
    for (const q of pts.slice(1)) {
      if (q.arc) s.absarc(q.arc[0], q.arc[1], q.arc[2], q.arc[3], q.arc[4], q.arc[5]);
      else s.lineTo(q[0], q[1]);
    }
    const geo = new THREE.ExtrudeGeometry(s, { depth: width - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: 28 });
    geo.rotateY(-Math.PI / 2);
    geo.translate((width - bevel * 2) / 2, 0, 0);
    return geo;
  }

  // Built as a drift car: a wider track, wider tyres, and the body set low.
  const WB_F = 1.28, WB_R = -1.29, TRACK = 0.77, WR = 0.31, TW = 0.125;

  // The body skin: a rounded section, swept along the length of the car.
  // Its width, roof line and floor line change along the way, the corners
  // round off at the nose and tail, and the sides lift over the wheels.
  const skin = (() => {
    const NZ = 150, NU = 80, Z0 = -2.16, Z1 = 2.18, HW = 0.82, n = 5;
    const lerpT = (t, z) => { for (let i = 1; i < t.length; i++) if (z <= t[i][0]) { const [a, va] = t[i - 1], [b, vb] = t[i]; const k = (z - a) / (b - a); return va + (vb - va) * k * k * (3 - 2 * k); } return t[t.length - 1][1]; };
    const TOP = [[-2.16, 0.9], [-2.04, 0.965], [-1.15, 0.975], [0.95, 0.955], [1.95, 0.84], [2.18, 0.79]];
    const BOT = [[-2.16, 0.4], [-1.9, 0.31], [-1.6, 0.29], [1.7, 0.29], [2.0, 0.3], [2.18, 0.34]];
    const arch = (z) => { for (const zw of [WB_F, WB_R]) { const d = z - zw; if (Math.abs(d) < 0.46) return 0.31 + Math.sqrt(0.46 * 0.46 - d * d); } return -1; };
    const pos = [], top = [];
    for (let i = 0; i <= NZ; i++) {
      const z = Z0 + ((Z1 - Z0) * i) / NZ;
      const yt = lerpT(TOP, z), yb = lerpT(BOT, z), yc = (yt + yb) / 2, hh = (yt - yb) / 2;
      // The corners of the car round off in plan, so the nose and tail narrow.
      const e = Math.min(1, Math.min(z - Z0, Z1 - z) / 0.22);
      const hw = HW * (0.9 + 0.1 * Math.sqrt(Math.max(0, 1 - (1 - e) * (1 - e))));
      const ay = arch(z);
      for (let j = 0; j < NU; j++) {
        const u = (j / NU) * Math.PI * 2, cu = Math.cos(u), su = Math.sin(u);
        let x = hw * Math.sign(cu) * Math.pow(Math.abs(cu), 2 / n);
        let y = yc + hh * Math.sign(su) * Math.pow(Math.abs(su), 2 / n);
        // Each side tucks in a little above the belt line.
        if (y > yc) x *= 1 - 0.05 * ((y - yc) / hh) ** 2;
        if (ay > 0 && y < ay && Math.abs(x) > hw * 0.55) y = ay;
        pos.push(x, y, z);
        top.push(y > yt - 0.035 && Math.abs(x) < hw - 0.04);
      }
    }
    const full = new THREE.BufferGeometry();
    full.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    const quads = [];
    for (let i = 0; i < NZ; i++) for (let j = 0; j < NU; j++) {
      const a = i * NU + j, b = i * NU + ((j + 1) % NU), c = (i + 1) * NU + j, d = (i + 1) * NU + ((j + 1) % NU);
      quads.push([a, b, c, b, d, c]);
    }
    full.setIndex(quads.flat());
    full.computeVertexNormals();
    const nrm = full.getAttribute("normal").array;
    // A panel is the part of the skin a test picks out, raised along the
    // normal so it sits just proud of the shell under it.
    function geo(keep, lift = 0, caps = false) {
      const p2 = new Float32Array(pos.length);
      for (let k = 0; k < pos.length; k++) p2[k] = pos[k] + nrm[k] * lift;
      const idx = [];
      quads.forEach((q, k) => {
        const i = Math.floor(k / NU), j = k % NU, v = i * NU + j;
        const zc = Z0 + ((Z1 - Z0) * (i + 0.5)) / NZ;
        if (keep(zc, pos[v * 3 + 1], pos[v * 3], top[v] && top[(i + 1) * NU + j])) idx.push(...q);
      });
      const g = new THREE.BufferGeometry();
      const extra = [];
      if (caps) for (const i of [0, NZ]) {
        let cx = 0, cy = 0;
        for (let j = 0; j < NU; j++) cy += pos[(i * NU + j) * 3 + 1] / NU;
        const c = p2.length / 3 + extra.length / 3;
        extra.push(cx, cy, pos[i * NU * 3 + 2]);
        for (let j = 0; j < NU; j++) { const a = i * NU + j, b = i * NU + ((j + 1) % NU); idx.push(...(i ? [a, b, c] : [b, a, c])); }
      }
      g.setAttribute("position", new THREE.Float32BufferAttribute([...p2, ...extra], 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      return g;
    }
    return { geo };
  })();

  // The shell is the skin, open over the engine bay and the cabin.
  const shell = part("Body shell", "The welded steel shell. Everything else bolts to it.", [0, 1.7, 0]);
  add(shell, skin.geo((zc, y, x, top) => !(top && zc > -1.15), 0, true), mat.paint);
  add(shell, rbox(0.03, 0.05, 3.0, 0.012), mat.trim, 0.835, 0.62, 0);
  add(shell, rbox(0.03, 0.05, 3.0, 0.012), mat.trim, -0.835, 0.62, 0);
  // Front: a black grille across the nose, with four round lamps.
  add(shell, rbox(1.36, 0.3, 0.06, 0.02), mat.trim, 0, 0.62, 2.13);
  for (const x of [-0.6, -0.4, 0.4, 0.6]) {
    const ring = add(shell, new THREE.CylinderGeometry(0.088, 0.088, 0.05, 28), mat.chrome, x, 0.63, 2.155);
    ring.rotation.x = Math.PI / 2;
    const lens = add(shell, new THREE.CylinderGeometry(0.074, 0.074, 0.05, 28), mat.lamp, x, 0.63, 2.165);
    lens.rotation.x = Math.PI / 2;
  }
  for (let i = 0; i < 4; i++) add(shell, rbox(0.42, 0.014, 0.02, 0.006), mat.chrome, 0, 0.55 + i * 0.045, 2.165);
  // Lips round the wheel arches, an air dam and side repeaters.
  for (const z of [WB_F, WB_R]) for (const sx of [1, -1]) {
    // Flares bolted over the arches to cover the wider wheels.
    const lip = add(shell, new THREE.TorusGeometry(0.47, 0.055, 10, 40, Math.PI), mat.paint, sx * 0.83, 0.31, z);
    lip.rotation.y = Math.PI / 2;
    lip.scale.set(1, 1, 1.6);
  }
  add(shell, rbox(1.56, 0.09, 0.1, 0.03), mat.trim, 0, 0.29, 2.08);
  add(shell, rbox(1.5, 0.08, 0.08, 0.03), mat.trim, 0, 0.32, -2.08);
  for (const sx of [1, -1]) {
    add(shell, rbox(0.02, 0.03, 0.07, 0.01), mat.amber, sx * 0.83, 0.72, 1.86);
    add(shell, rbox(0.04, 0.06, 2.0, 0.02), mat.trim, sx * 0.8, 0.31, -0.01);
  }
  add(shell, rbox(0.5, 0.11, 0.012, 0.01), std("#ecebe6", 0.4), 0, 0.6, -2.15);
  // A splitter under the nose, and a stripe down each side.
  add(shell, rbox(1.72, 0.022, 0.16, 0.008), mat.trim, 0, 0.245, 2.17);
  for (const sx of [1, -1]) {
    add(shell, rbox(0.006, 0.05, 2.9, 0.003), mat.stripe, sx * 0.823, 0.5, 0.05);
    add(shell, rbox(0.006, 0.018, 2.9, 0.003), mat.stripe, sx * 0.823, 0.455, 0.05);
  }
  // Rear: a band of tail lamps.
  for (const s of [1, -1]) {
    add(shell, rbox(0.46, 0.15, 0.04, 0.015), mat.tail, s * 0.5, 0.79, -2.135);
    add(shell, rbox(0.14, 0.15, 0.04, 0.015), mat.amber, s * 0.2, 0.79, -2.135);
  }
  add(shell, rbox(0.26, 0.15, 0.04, 0.015), mat.trim, 0, 0.79, -2.135);

  const cabin = part("Roof and glass", "The greenhouse: roof, pillars and windows.", [0, 2.6, 0]);
  {
    const glassGeo = profile([[0.95, 0.96], [0.27, 1.36], [-0.66, 1.37], [-1.12, 0.98]], 1.38, 0.02);
    const g = add(cabin, glassGeo, mat.glass);
    g.castShadow = false;
    g.renderOrder = 2;
    add(cabin, profile([[0.3, 1.355], [-0.68, 1.362], [-0.66, 1.395], [0.28, 1.39]], 1.4, 0.03), mat.paint);
    for (const s of [1, -1]) {
      beam(cabin, [s * 0.69, 0.97, 0.95], [s * 0.68, 1.36, 0.27], 0.03, mat.paint);
      beam(cabin, [s * 0.7, 0.97, -0.32], [s * 0.69, 1.37, -0.3], 0.03, mat.trim);
      beam(cabin, [s * 0.7, 0.97, -1.08], [s * 0.68, 1.36, -0.64], 0.06, mat.paint);
      add(cabin, rbox(0.12, 0.08, 0.14, 0.03), mat.trim, s * 0.86, 1.03, 0.72);
      // Rubber seals and a bright strip along the bottom of the side glass.
      beam(cabin, [s * 0.705, 0.975, 0.93], [s * 0.705, 0.975, -1.06], 0.012, mat.chrome);
      beam(cabin, [s * 0.69, 1.37, 0.26], [s * 0.69, 1.375, -0.65], 0.014, mat.trim);
      beam(cabin, [s * 0.05, 0.99, 0.9], [s * 0.55, 1.02, 0.86], 0.008, mat.trim);
    }
    beam(cabin, [-0.67, 0.965, 0.955], [0.67, 0.965, 0.955], 0.016, mat.trim);
    beam(cabin, [-0.66, 1.36, 0.275], [0.66, 1.36, 0.275], 0.014, mat.trim);
    beam(cabin, [-0.66, 0.98, -1.115], [0.66, 0.98, -1.115], 0.016, mat.trim);
    beam(cabin, [-0.64, 1.365, -0.655], [0.64, 1.365, -0.655], 0.014, mat.trim);
  }

  const hood = part("Hood", "The bonnet over the engine bay.", [0, 2.3, 1.3]);
  {
    // Hinged at the windscreen, so it can open for the engine to come out.
    hood.pivot = new THREE.Group();
    hood.pivot.position.set(0, 0.955, 0.95);
    hood.group.add(hood.pivot);
    const m = add(hood, skin.geo((zc, y, x, top) => top && zc > 0.97 && zc < 2.12, 0.006), mat.paint, 0, -0.955, -0.95);
    m.material.side = THREE.DoubleSide;
    hood.pivot.add(m);
  }
  const trunk = part("Trunk lid", "The lid over the boot at the back.", [0, 2.2, -1.3]);
  add(trunk, skin.geo((zc, y, x, top) => top && zc < -1.17 && zc > -2.06, 0.006), mat.paint).material.side = THREE.DoubleSide;
  { const tail = add(trunk, rbox(1.5, 0.05, 0.16, 0.02), mat.paint, 0, 1.02, -2.02); tail.rotation.x = 0.32; }

  for (const s of [1, -1]) {
    const d = part(s > 0 ? "Left door" : "Right door", "A long door, as two-door cars have, so the back seats can be reached.", [s * 1.5, 1.6, 0.1]);
    add(d, skin.geo((zc, y, x) => zc > -0.34 && zc < 0.9 && y > 0.36 && y < 0.95 && x * s > 0.6, 0.006), mat.paint).material.side = THREE.DoubleSide;
    add(d, rbox(0.03, 0.03, 0.16, 0.01), mat.chrome, s * 0.855, 0.84, -0.12);
    for (const z of [0.905, -0.345]) add(d, rbox(0.03, 0.46, 0.008, 0.003), mat.trim, s * 0.818, 0.64, z);
  }

  for (const [z, name] of [[2.22, "Front bumper"], [-2.22, "Rear bumper"]]) {
    const b = part(name, "A steel bar with a rubber face, mounted on its own brackets.", [0, 0.2, Math.sign(z) * 1.4]);
    add(b, rbox(1.7, 0.16, 0.16, 0.05), mat.trim, 0, 0.42, z);
    add(b, rbox(1.66, 0.03, 0.1, 0.012), mat.chrome, 0, 0.51, z);
    if (z > 0) {
      add(b, rbox(0.5, 0.11, 0.012, 0.01), std("#ecebe6", 0.4), 0, 0.41, z + 0.085);
      add(b, rbox(0.05, 0.012, 0.12, 0.004), mat.strap, -0.62, 0.36, z + 0.1);
    }
  }

  const floor = part("Floor pan", "The floor of the shell, with a tunnel down the middle for the driveshaft.", [0, -0.2, 0]);
  add(floor, rbox(1.52, 0.03, 3.1, 0.01), mat.dark, 0, 0.27, -0.1);
  add(floor, rbox(0.3, 0.16, 2.2, 0.06), mat.dark, 0, 0.34, -0.2);

  // The engine: six cylinders in a row, along the car, set well back. It is
  // a small assembly of its own: it lifts out of the bay, comes apart, and
  // while it is out its crank turns and its pistons run.
  const engine = part("Engine", "An inline six: six cylinders in one row, with the intake on one side and the exhaust on the other.", [0, 0.9, 1.5]);
  engine.group.position.y = -0.18;
  const eparts = [];
  function epart(name, note, dir) {
    const g = new THREE.Group();
    engine.group.add(g);
    const p = { name, note, group: g, dir: new THREE.Vector3(...dir), meshes: [], base: new THREE.Vector3() };
    eparts.push(p);
    return p;
  }
  const CY = (i) => 1.03 + i * 0.108, C = 0.42, THROW = 0.04, ROD = 0.17;
  // Cylinders 1 and 6, 2 and 5, 3 and 4 share a crank angle, a third of a turn apart.
  const PHASE = [0, 240, 120, 120, 240, 0].map((d) => (d * Math.PI) / 180);
  const along = (m) => { m.rotation.x = Math.PI / 2; return m; };

  const pan = epart("Oil pan", "The sump under the crank. It holds the oil the pump sends round the engine.", [0, -0.6, 0]);
  add(pan, rbox(0.3, 0.12, 0.64, 0.03), mat.dark, 0, 0.33, 1.32);
  const filter = epart("Oil filter", "Cleans the oil on its way round. It screws onto the side of the block.", [0.45, -0.25, 0]);
  { const m = add(filter, new THREE.CylinderGeometry(0.045, 0.045, 0.11, 20), mat.amber, 0.25, 0.47, 1.46); m.rotation.z = Math.PI / 2; m.userData.lamp = false; }

  const block = epart("Engine block", "The cast iron block. Six bores in a row, one for each piston.", [0, 0, 0]);
  add(block, rbox(0.38, 0.36, 0.74, 0.03), mat.block, 0, 0.56, 1.3);
  for (let i = 0; i < 6; i++) {
    add(block, new THREE.CylinderGeometry(0.044, 0.044, 0.004, 24), mat.trim, 0, 0.742, CY(i));
    const plug = add(block, new THREE.CylinderGeometry(0.016, 0.016, 0.01, 12), mat.metal, -0.192, 0.52, CY(i) + 0.05);
    plug.rotation.z = Math.PI / 2;
  }
  for (const sx of [1, -1]) add(block, new THREE.CylinderGeometry(0.035, 0.035, 0.06, 16), mat.rubber, sx * 0.22, 0.5, 1.18).rotation.z = Math.PI / 2;
  beam(block, [0.2, 0.5, 1.12], [0.24, 0.86, 1.08], 0.006, mat.metal);
  add(block, new THREE.TorusGeometry(0.014, 0.005, 8, 16), mat.amber, 0.24, 0.87, 1.08).userData.lamp = false;

  const crank = epart("Crankshaft", "Turns the up and down of the pistons into rotation. With six in a row the pistons balance each other, which is why the engine runs smooth.", [0, -0.32, 0]);
  const crankSpin = new THREE.Group();
  crankSpin.position.set(0, C, 1.3);
  crank.group.add(crankSpin);
  {
    const shaft = add(crank, new THREE.CylinderGeometry(0.022, 0.022, 0.84, 16), mat.metal);
    along(shaft); crankSpin.add(shaft);
    for (let i = 0; i < 6; i++) {
      const z = CY(i) - 1.3, f = PHASE[i];
      const pin = add(crank, new THREE.CylinderGeometry(0.017, 0.017, 0.05, 12), mat.chrome, THROW * Math.sin(f), THROW * Math.cos(f), z);
      along(pin); crankSpin.add(pin);
      for (const dz of [-0.03, 0.03]) {
        const web = add(crank, rbox(0.05, 0.1, 0.014, 0.008), mat.metal, 0, 0, z + dz);
        web.rotation.z = -f; crankSpin.add(web);
      }
    }
  }
  const pistons = epart("Pistons and rods", "Six pistons on connecting rods. Each is pushed down in turn and turns the crank.", [0, 0.42, 0]);
  const rods = [];
  for (let i = 0; i < 6; i++) {
    const pis = add(pistons, new THREE.CylinderGeometry(0.04, 0.04, 0.06, 24), mat.chrome, 0, 0, CY(i));
    add(pistons, new THREE.CylinderGeometry(0.041, 0.041, 0.006, 24), mat.dark, 0, 0, CY(i)); // a ring groove, placed each frame
    const ring = pistons.meshes[pistons.meshes.length - 1];
    const rod = add(pistons, rbox(0.018, ROD, 0.014, 0.005), mat.metal, 0, 0, CY(i));
    rods.push({ pis, ring, rod, f: PHASE[i] });
  }
  function runEngine(theta) {
    crankSpin.rotation.z = theta;
    for (const r of rods) {
      const a = r.f - theta, px = THROW * Math.sin(a), py = THROW * Math.cos(a);
      const yp = py + Math.sqrt(ROD * ROD - px * px);
      r.pis.position.set(0, C + yp + 0.02, r.pis.position.z);
      r.ring.position.set(0, C + yp + 0.04, r.ring.position.z);
      r.rod.position.set(px / 2, C + (py + yp) / 2, r.rod.position.z);
      r.rod.rotation.z = Math.asin(px / ROD);
    }
    camSpin.rotation.z = theta / 2;
  }

  const gasket = epart("Head gasket", "A thin seal between the block and the head.", [0, 0.62, 0]);
  add(gasket, rbox(0.37, 0.008, 0.73, 0.003), mat.copper, 0, 0.746, 1.3);
  const head = epart("Cylinder head", "Closes the top of each cylinder and holds the valves that let the air in and the burnt gas out.", [0, 0.8, 0]);
  add(head, rbox(0.35, 0.12, 0.72, 0.03), mat.block, 0, 0.81, 1.3);
  const cam = epart("Camshaft", "Its lobes open the valves. It turns at half the speed of the crank.", [0, 1.02, 0]);
  const camSpin = new THREE.Group();
  camSpin.position.set(0, 0.85, 1.3);
  cam.group.add(camSpin);
  {
    const shaft = add(cam, new THREE.CylinderGeometry(0.016, 0.016, 0.78, 12), mat.metal);
    along(shaft); camSpin.add(shaft);
    for (let i = 0; i < 12; i++) {
      const lobe = add(cam, rbox(0.03, 0.05, 0.016, 0.012), mat.chrome, 0, 0.008, CY(Math.floor(i / 2)) - 1.3 + (i % 2 ? 0.025 : -0.025));
      lobe.geometry.translate(0, 0.012, 0);
      lobe.position.set(0, 0, lobe.position.z);
      const pivot = new THREE.Group();
      pivot.rotation.z = PHASE[Math.floor(i / 2)] / 2 + (i % 2) * 1.3;
      pivot.add(lobe);
      camSpin.add(pivot);
    }
  }
  const cover = epart("Valve cover", "The lid over the camshaft and valves, with the oil filler cap on top.", [0, 1.24, 0]);
  add(cover, rbox(0.29, 0.07, 0.68, 0.03), mat.cover, 0, 0.905, 1.3);
  for (let i = 0; i < 5; i++) add(cover, rbox(0.006, 0.012, 0.6, 0.003), mat.metal, -0.1 + i * 0.05, 0.942, 1.3);
  add(cover, new THREE.CylinderGeometry(0.03, 0.03, 0.02, 20), mat.trim, 0.08, 0.948, 1.55);

  const spark = epart("Spark plugs and distributor", "One plug for each cylinder. The distributor sends each its spark in turn.", [0, 1.45, 0.2]);
  add(spark, new THREE.CylinderGeometry(0.03, 0.035, 0.07, 20), mat.trim, 0.12, 0.9, 1.69);
  add(spark, new THREE.CylinderGeometry(0.038, 0.038, 0.02, 20), mat.trim, 0.12, 0.94, 1.69);
  for (let i = 0; i < 6; i++) {
    add(spark, new THREE.CylinderGeometry(0.009, 0.009, 0.05, 10), mat.lamp, 0, 0.955, CY(i)).userData.lamp = false;
    add(spark, new THREE.CylinderGeometry(0.014, 0.014, 0.03, 10), mat.trim, 0, 0.985, CY(i));
    tube(spark, [[0, 1.0, CY(i)], [0.05, 1.03, (CY(i) + 1.69) / 2], [0.11, 0.97, 1.69]], 0.006, mat.trim);
  }

  const intake = epart("Intake", "Air comes in through the filter box and the throttle, then six runners carry it to each cylinder.", [0.8, 0.45, 0]);
  for (let i = 0; i < 6; i++) tube(intake, [[0.17, 0.79, CY(i)], [0.25, 0.86, CY(i)], [0.31, 0.93, CY(i) * 0.9 + 0.13]], 0.024, mat.metal);
  add(intake, rbox(0.12, 0.12, 0.66, 0.04), mat.metal, 0.33, 0.95, 1.3);
  along(add(intake, new THREE.CylinderGeometry(0.045, 0.045, 0.1, 24), mat.chrome, 0.33, 0.95, 1.68));
  tube(intake, [[0.33, 0.95, 1.72], [0.38, 0.93, 1.8], [0.5, 0.88, 1.72], [0.52, 0.86, 1.6]], 0.04, mat.trim);
  add(intake, rbox(0.22, 0.13, 0.32, 0.03), mat.trim, 0.52, 0.86, 1.45);

  const manifold = epart("Exhaust manifold", "Six pipes take the burnt gas out of the head and join into one.", [-0.8, 0.3, 0]);
  for (let i = 0; i < 6; i++) tube(manifold, [[-0.17, 0.78, CY(i)], [-0.26, 0.7, CY(i)], [-0.27, 0.5, (CY(i) + 1.3) / 2], [-0.24, 0.32, 0.92]], 0.022, mat.copper);

  const timing = epart("Timing belt", "A toothed belt that keeps the camshaft in step with the crank, behind its cover.", [0, 0.15, 0.6]);
  along(add(timing, new THREE.CylinderGeometry(0.05, 0.05, 0.03, 28), mat.metal, 0, C, 1.72));
  along(add(timing, new THREE.CylinderGeometry(0.075, 0.075, 0.03, 28), mat.metal, 0, 0.85, 1.72));
  {
    const pts = [];
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const top = Math.sin(a) > 0;
      pts.push(new THREE.Vector3(Math.cos(a) * (top ? 0.08 : 0.055), (top ? 0.85 : C) + Math.sin(a) * (top ? 0.08 : 0.055), 1.72));
    }
    add(timing, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 96, 0.008, 6, true), mat.trim);
  }
  add(timing, rbox(0.24, 0.6, 0.03, 0.02), mat.cover, 0, 0.63, 1.76);

  const alt = epart("Alternator and water pump", "Driven by a belt from the crank. The pump moves the coolant and the alternator charges the battery.", [-0.6, 0.15, 0.6]);
  along(add(alt, new THREE.CylinderGeometry(0.07, 0.07, 0.14, 24), mat.metal, -0.25, 0.62, 1.66));
  along(add(alt, new THREE.CylinderGeometry(0.04, 0.04, 0.03, 20), mat.dark, -0.25, 0.62, 1.75));
  along(add(alt, new THREE.CylinderGeometry(0.055, 0.055, 0.03, 20), mat.dark, 0, 0.62, 1.8));
  along(add(alt, new THREE.CylinderGeometry(0.08, 0.08, 0.03, 28), mat.dark, 0, C, 1.8));
  tube(alt, [[-0.25, 0.66, 1.785], [0, 0.68, 1.81], [0.08, 0.42, 1.81], [0, 0.34, 1.81], [-0.29, 0.6, 1.785], [-0.25, 0.66, 1.785]], 0.008, mat.trim);

  const fly = epart("Flywheel", "A heavy wheel on the back of the crank. It smooths the pulses and carries the clutch.", [0, 0, -0.5]);
  along(add(fly, new THREE.CylinderGeometry(0.16, 0.16, 0.03, 40), mat.metal, 0, C, 0.9));
  along(add(fly, new THREE.TorusGeometry(0.16, 0.008, 6, 60), mat.chrome, 0, C, 0.9)).rotation.x = 0;
  const starter = epart("Starter motor", "Turns the engine over until it fires.", [-0.5, -0.2, -0.3]);
  along(add(starter, new THREE.CylinderGeometry(0.045, 0.045, 0.2, 20), mat.dark, -0.21, 0.42, 1.0));
  for (const p of eparts) p.base.copy(p.group.position);

  const radiator = part("Radiator", "Cools the water that runs through the engine.", [0, 0.8, 2.4]);
  add(radiator, rbox(0.66, 0.42, 0.05, 0.01), mat.dark, 0, 0.6, 1.98);
  const fan = add(radiator, new THREE.CylinderGeometry(0.17, 0.17, 0.03, 28), mat.trim, 0, 0.6, 1.9);
  fan.rotation.x = Math.PI / 2;

  // The exhaust: six pipes from the head, joined, then one pipe to the back.
  const exhaust = part("Exhaust", "The pipe from the manifold runs under the floor to a silencer at the back.", [-1.5, 0.1, 0]);
  tube(exhaust, [[-0.24, 0.32, 0.92], [-0.24, 0.24, 0.6], [-0.26, 0.24, -0.3], [-0.3, 0.26, -0.9], [-0.42, 0.3, -1.55], [-0.45, 0.3, -1.75]], 0.032, mat.metal);
  add(exhaust, rbox(0.3, 0.17, 0.5, 0.07), mat.metal, -0.45, 0.31, -1.95);
  beam(exhaust, [-0.5, 0.29, -2.15], [-0.52, 0.28, -2.34], 0.05, mat.chrome);

  const gearbox = part("Gearbox", "Five gears, bolted to the back of the engine.", [0, 0.7, 0.6]);
  {
    const m = add(gearbox, new THREE.CylinderGeometry(0.17, 0.1, 0.62, 24), mat.block, 0, 0.47, 0.62);
    m.rotation.x = -Math.PI / 2;
    beam(gearbox, [0, 0.62, 0.5], [0, 0.92, 0.38], 0.012, mat.trim);
    add(gearbox, new THREE.SphereGeometry(0.03, 16, 12), mat.trim, 0, 0.93, 0.375);
  }
  const shaft = part("Driveshaft", "Carries the turn from the gearbox to the back axle.", [0, 0.35, 0]);
  beam(shaft, [0, 0.42, 0.3], [0, 0.34, WB_R + 0.18], 0.04, mat.metal);

  const diff = part("Differential", "Lets the two back wheels turn at different speeds in a corner. These are rear-drive cars.", [0, 0.6, -0.8]);
  add(diff, new THREE.SphereGeometry(0.15, 24, 16), mat.block, 0, 0.33, WB_R);
  for (const s of [1, -1]) beam(diff, [0, 0.33, WB_R], [s * 0.58, 0.31, WB_R], 0.028, mat.metal);

  const tank = part("Fuel tank", "Under the back seat, ahead of the rear axle.", [1.1, 0.4, -0.4]);
  add(tank, rbox(0.62, 0.2, 0.42, 0.06), mat.dark, 0.35, 0.38, -0.78);

  const frontSus = part("Front suspension", "A strut on each side: a spring around a damper, holding the wheel hub.", [0, 0.45, 0.3]);
  add(frontSus, rbox(1.1, 0.08, 0.12, 0.02), mat.dark, 0, 0.3, WB_F);
  for (const s of [1, -1]) {
    beam(frontSus, [s * 0.6, 0.3, WB_F], [s * 0.56, 0.9, WB_F - 0.05], 0.03, mat.dark);
    const pts = [];
    for (let i = 0; i <= 120; i++) { const a = i / 120 * Math.PI * 2 * 6; pts.push([s * 0.58 + Math.cos(a) * 0.065, 0.48 + i / 120 * 0.3, WB_F - 0.03 + Math.sin(a) * 0.065]); }
    add(frontSus, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q))), 240, 0.011, 6), mat.spring);
    beam(frontSus, [s * 0.2, 0.28, WB_F + 0.05], [s * 0.6, 0.26, WB_F], 0.018, mat.metal);
  }
  const rearSus = part("Rear suspension", "Trailing arms and a coil spring on each side.", [0, 0.45, -0.3]);
  for (const s of [1, -1]) {
    const pts = [];
    for (let i = 0; i <= 100; i++) { const a = i / 100 * Math.PI * 2 * 5; pts.push([s * 0.5 + Math.cos(a) * 0.07, 0.3 + i / 100 * 0.25, WB_R + 0.12 + Math.sin(a) * 0.07]); }
    add(rearSus, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q))), 200, 0.012, 6), mat.spring);
    beam(rearSus, [s * 0.32, 0.3, WB_R + 0.6], [s * 0.6, 0.3, WB_R], 0.03, mat.dark);
    beam(rearSus, [s * 0.56, 0.3, WB_R - 0.05], [s * 0.54, 0.62, WB_R - 0.08], 0.022, mat.dark);
  }

  const seats = part("Seats", "Two buckets in front and a bench behind them.", [0, 1.1, -0.1]);
  for (const s of [1, -1]) {
    add(seats, rbox(0.46, 0.12, 0.5, 0.05), mat.seat, s * 0.36, 0.45, -0.1);
    // Racing buckets: a tall back with bolsters, and a slot for the harness.
    const back = add(seats, rbox(0.46, 0.78, 0.1, 0.05), mat.seat, s * 0.36, 0.84, -0.4);
    back.rotation.x = -0.14;
    for (const b of [-1, 1]) { const w = add(seats, rbox(0.06, 0.6, 0.2, 0.03), mat.seat, s * 0.36 + b * 0.21, 0.8, -0.32); w.rotation.x = -0.14; }
    for (const b of [-1, 1]) add(seats, rbox(0.05, 0.6, 0.012, 0.004), mat.strap, s * 0.36 + b * 0.09, 0.85, -0.335).rotation.x = -0.14;
  }
  add(seats, rbox(1.26, 0.14, 0.5, 0.05), mat.seat, 0, 0.47, -0.92);
  const bench = add(seats, rbox(1.26, 0.52, 0.12, 0.05), mat.seat, 0, 0.74, -1.16);
  bench.rotation.x = -0.25;

  // A roll cage: a hoop behind the front seats, with bars back to the rear.
  const cage = part("Roll cage", "Steel tubes inside the shell. They stiffen the body and protect the driver if the car rolls.", [0, 1.85, -0.2]);
  for (const s of [1, -1]) {
    beam(cage, [s * 0.64, 0.32, -0.5], [s * 0.6, 1.28, -0.5], 0.022, mat.cage);
    beam(cage, [s * 0.6, 1.28, -0.5], [s * 0.6, 1.3, 0.2], 0.02, mat.cage);
    beam(cage, [s * 0.6, 1.3, 0.2], [s * 0.66, 0.9, 0.9], 0.02, mat.cage);
    beam(cage, [s * 0.6, 1.26, -0.52], [s * 0.55, 0.5, -1.55], 0.02, mat.cage);
  }
  beam(cage, [-0.6, 1.28, -0.5], [0.6, 1.28, -0.5], 0.022, mat.cage);
  beam(cage, [-0.62, 0.35, -0.5], [0.6, 1.26, -0.5], 0.018, mat.cage);
  beam(cage, [-0.6, 1.3, 0.2], [0.6, 1.3, 0.2], 0.02, mat.cage);
  const dash = part("Dashboard", "The dash, the dials and the steering wheel, on the left.", [0, 1.4, 0.6]);
  add(dash, rbox(1.42, 0.2, 0.34, 0.06), mat.trim, 0, 0.86, 0.72);
  {
    const wheel = add(dash, new THREE.TorusGeometry(0.17, 0.018, 12, 40), mat.trim, 0.36, 0.95, 0.42);
    wheel.rotation.x = -0.45;
    beam(dash, [0.36, 0.95, 0.42], [0.36, 0.86, 0.62], 0.02, mat.trim);
    for (const x of [0.28, 0.44]) {
      const dial = add(dash, new THREE.CylinderGeometry(0.045, 0.045, 0.01, 24), mat.lamp, x, 0.94, 0.56);
      dial.rotation.x = Math.PI / 2 - 0.35;
    }
  }

  // Wheels sit in the car, not the shell, so the body can lean over them.
  const wheels = [];
  for (const [z, front] of [[WB_F, true], [WB_R, false]]) for (const s of [1, -1]) {
    const name = (front ? "Front " : "Rear ") + (s > 0 ? "left" : "right") + " wheel";
    const p = part(name, front ? "A front wheel: it steers, and a disc brake sits behind the rim." : "A back wheel: the engine drives these two.", [s * 1.1, 0.1, Math.sign(z) * 0.3], car);
    p.group.position.set(s * TRACK, WR, z);
    // Negative camber: the tops of the wheels lean in, as drift cars set them.
    p.group.rotation.z = s * (front ? -0.06 : -0.035);
    const spin = new THREE.Group();
    p.group.add(spin);
    const put = (geo, m, x = 0) => { const mesh = add(p, geo, m, x); spin.add(mesh); mesh.rotation.z = Math.PI / 2; return mesh; };
    const tyre = [[0.19, -TW], [0.27, -TW - 0.004], [0.296, -TW + 0.005], [WR, -TW + 0.04], [WR, TW - 0.04], [0.296, TW - 0.005], [0.27, TW + 0.004], [0.19, TW]].map(([r, y]) => new THREE.Vector2(r, y));
    put(new THREE.LatheGeometry(tyre, 48), mat.rubber);
    // Deep-dish rims: a wide polished lip, and the spokes set far back.
    const lip = put(new THREE.TorusGeometry(0.194, 0.014, 8, 48), mat.chrome, s * (TW + 0.002));
    put(new THREE.CylinderGeometry(0.194, 0.194, 0.08, 40, 1, true), mat.chrome, s * (TW - 0.04));
    lip.rotation.set(0, Math.PI / 2, 0);
    put(new THREE.CylinderGeometry(0.2, 0.2, TW * 2 + 0.005, 32, 1, true), mat.dark);
    put(new THREE.CylinderGeometry(0.185, 0.185, 0.02, 32), mat.bronze, s * (TW - 0.085));
    for (let k = 0; k < 10; k++) {
      // A mesh of crossed spokes, the rim most cars of this school wore.
      const a = (k / 10) * Math.PI * 2;
      const sp = add(p, rbox(0.012, 0.36, 0.02, 0.005), mat.bronze, s * (TW - 0.075));
      sp.rotation.x = a + (k % 2 ? 0.35 : -0.35);
      spin.add(sp);
    }
    put(new THREE.CylinderGeometry(0.045, 0.045, 0.23, 16), mat.chrome);
    const disc = add(p, new THREE.CylinderGeometry(0.15, 0.15, 0.02, 32), mat.metal, -s * 0.06);
    disc.rotation.z = Math.PI / 2;
    wheels.push({ p, spin, front, s, z });
  }

  for (const p of parts) p.base = p.group.position.clone();
  car.traverse((o) => { if (o.isMesh) o.castShadow = true; });

  // ------------------------------------------------------------ the floors

  const garage = new THREE.Mesh(new THREE.CircleGeometry(9, 64), new THREE.ShadowMaterial({ opacity: 0.2 }));
  garage.rotation.x = -Math.PI / 2;
  garage.receiveShadow = true;
  scene.add(garage);

  const lot = new THREE.Group();
  lot.visible = false;
  scene.add(lot);
  {
    const cv = document.createElement("canvas");
    cv.width = cv.height = 256;
    const x = cv.getContext("2d");
    x.fillStyle = "#3b3d40"; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2600; i++) { const v = 50 + Math.random() * 30; x.fillStyle = `rgb(${v},${v},${v + 3})`; x.fillRect(Math.random() * 256, Math.random() * 256, 1.5, 1.5); }
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(60, 60);
    tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    lot.add(ground);
    const paintMat = new THREE.MeshBasicMaterial({ color: "#d8d4c8", transparent: true, opacity: 0.55 });
    for (const r of [9, 22]) { const ring = new THREE.Mesh(new THREE.RingGeometry(r - 0.08, r + 0.08, 128), paintMat); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.005; lot.add(ring); }
    const coneG = new THREE.ConeGeometry(0.17, 0.5, 20), coneM = std("#e8682a", 0.5), bandM = std("#f2f2f2", 0.5);
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2, r = 15.5;
      const c = new THREE.Mesh(coneG, coneM); c.position.set(Math.cos(a) * r, 0.25, Math.sin(a) * r); c.castShadow = true; lot.add(c);
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.125, 0.07, 20), bandM); b.position.set(c.position.x, 0.3, c.position.z); lot.add(b);
    }
  }
  // Tyre marks: small dark strips laid down while the back wheels slide.
  const SKIDS = 2400;
  const skidMat = new THREE.MeshBasicMaterial({ color: "#111", transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const skids = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.19, 1).rotateX(-Math.PI / 2), skidMat, SKIDS);
  skids.frustumCulled = false;
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < SKIDS; i++) skids.setMatrixAt(i, zero);
  lot.add(skids);
  let skidAt = 0;
  // Tyre smoke: soft sprites that grow and fade.
  const puff = document.createElement("canvas"); puff.width = puff.height = 64;
  { const x = puff.getContext("2d"); const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, "rgba(255,255,255,.9)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }
  const puffTex = new THREE.CanvasTexture(puff);
  const smoke = [];
  for (let i = 0; i < 140; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: "#e9e9e9", transparent: true, opacity: 0, depthWrite: false }));
    s.visible = false;
    lot.add(s);
    smoke.push({ s, life: 0, v: new THREE.Vector3() });
  }
  let smokeAt = 0;
  function emitSmoke(p, vel) {
    const q = smoke[smokeAt++ % smoke.length];
    q.life = 1;
    q.s.position.copy(p);
    q.v.set((Math.random() - 0.5) * 0.8, 0.5 + Math.random() * 0.5, (Math.random() - 0.5) * 0.8).addScaledVector(vel, 0.15);
    q.s.visible = true;
  }

  // ------------------------------------------------------------ theme

  function readTheme() {
    const cs = getComputedStyle(document.documentElement);
    const bg = (cs.getPropertyValue("--bg-elevated") || "#fff").trim();
    const c = new THREE.Color().setStyle(bg, THREE.SRGBColorSpace);
    scene.background = c;
    scene.fog = new THREE.Fog(c, 25, 80);
    accent.setStyle((cs.getPropertyValue("--accent") || "#0d7377").trim(), THREE.SRGBColorSpace);
  }
  const accent = new THREE.Color();
  readTheme();
  new MutationObserver(readTheme).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

  // ------------------------------------------------------------ taking it apart

  let mode = "apart", explode = 0, spread = 0, picked = null, engineOut = 0, eK = 0, crankAngle = 0;
  function pick(p) {
    // Lamps keep their own glow, so only the rest of a part is lit.
    if (picked) for (const m of picked.meshes) if (!m.userData.lamp && m.material.emissive) m.material.emissive.setRGB(0, 0, 0);
    picked = p;
    if (p) for (const m of p.meshes) if (!m.userData.lamp && m.material.emissive) { m.material.emissive.copy(accent); m.material.emissiveIntensity = 0.35; }
    onPart && onPart(p ? { name: p.name, note: p.note } : null);
  }
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let down = null;
  canvas.addEventListener("pointerdown", (e) => { down = [e.clientX, e.clientY]; });
  canvas.addEventListener("pointerup", (e) => {
    if (!down || mode !== "apart") return;
    const moved = Math.hypot(e.clientX - down[0], e.clientY - down[1]);
    down = null;
    if (moved > 6) return;
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects([...parts, ...eparts].flatMap((p) => p.meshes))[0];
    pick(hit ? hit.object.userData.part : null);
  });

  // ------------------------------------------------------------ driving

  // A two-wheel model of the car: one tyre for the front axle, one for the
  // back. Each tyre pushes against its slip up to the grip it has. Power on
  // the back wheels uses up their grip, which is what lets the tail step out.
  const S = { x: 0, z: 0, h: 0, vx: 0, vz: 0, w: 0, steer: 0, roll: 0, pitch: 0, spin: 0 };
  const K = { m: 1200, I: 1700, a: 1.2, b: 1.37, C: 62000, mu: 1.05, g: 9.81 };
  const input = { left: 0, right: 0, gas: 0, brake: 0, hand: 0 };
  const keys = { ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right", ArrowUp: "gas", KeyW: "gas", ArrowDown: "brake", KeyS: "brake", Space: "hand" };
  addEventListener("keydown", (e) => { if (mode === "drift" && keys[e.code]) { input[keys[e.code]] = 1; e.preventDefault(); } });
  addEventListener("keyup", (e) => { if (keys[e.code]) input[keys[e.code]] = 0; });
  const lastMark = [null, null];

  function step(dt) {
    const fx = Math.sin(S.h), fz = Math.cos(S.h), lx = Math.cos(S.h), lz = -Math.sin(S.h);
    const vLong = S.vx * fx + S.vz * fz, vLat = S.vx * lx + S.vz * lz, speed = Math.hypot(S.vx, S.vz);
    const want = (input.left - input.right) * (0.55 / (1 + speed / 22));
    S.steer += (want - S.steer) * Math.min(1, dt * 9);
    const L = K.a + K.b, Nf = K.m * K.g * K.b / L, Nr = K.m * K.g * K.a / L;
    const u = Math.max(Math.abs(vLong), 2), dirn = vLong >= 0 ? 1 : -1;
    const af = Math.atan2(vLat + S.w * K.a, u) - S.steer * dirn;
    const ar = Math.atan2(vLat - S.w * K.b, u);
    let Fx = 0;
    if (input.gas) Fx += 5600 * Math.max(0.3, 1 - Math.max(0, vLong) / 48);
    if (input.brake) Fx += vLong > 0.6 ? -9000 : -3200;
    if (input.hand) Fx += -Math.sign(vLong) * Math.min(5000, Math.abs(vLong) * 3000);
    Fx -= 0.42 * vLong * Math.abs(vLong) + 25 * vLong;
    const capR = K.mu * Nr * (input.hand ? 0.38 : 1);
    Fx = Math.max(-capR * 1.6, Math.min(capR, Fx));
    // Power takes some of the back tyres' grip. Past a wide angle they bite
    // again, which is the help an arcade car gets so a slide can be held.
    const used = Math.min(1, Math.abs(Fx * 0.8) / capR);
    let latCapR = capR * Math.sqrt(Math.max(0.12, 1 - used * used));
    const slipAngle = speed > 2 ? Math.abs(Math.atan2(vLat, Math.abs(vLong))) : 0;
    if (slipAngle > 0.55) latCapR *= 1 + (slipAngle - 0.55) * 2.2;
    const Ff = Math.max(-K.mu * Nf, Math.min(K.mu * Nf, -K.C * af));
    const Fr = Math.max(-latCapR, Math.min(latCapR, -K.C * ar));
    const long = Fx - Ff * Math.sin(S.steer), lat = Ff * Math.cos(S.steer) + Fr;
    S.vx += ((fx * long + lx * lat) / K.m) * dt;
    S.vz += ((fz * long + lz * lat) / K.m) * dt;
    S.w += ((K.a * Ff * Math.cos(S.steer) - K.b * Fr) / K.I - S.w * 0.9) * dt;
    // At walking pace the tyre model has nothing to work with, so the car
    // simply rolls where its wheels point.
    if (speed < 3) {
      const k = Math.min(1, dt * 10) * (1 - speed / 3);
      S.w += (vLong * Math.tan(S.steer) / L - S.w) * k;
      S.vx -= lx * vLat * k; S.vz -= lz * vLat * k;
      if (speed < 0.2 && !input.gas && !input.brake) { S.vx = S.vz = 0; S.w = 0; }
    }
    S.h += S.w * dt;
    S.x += S.vx * dt;
    S.z += S.vz * dt;
    // The lot has a soft edge: the car is turned back gently.
    const d = Math.hypot(S.x, S.z);
    if (d > 70) { S.x *= 70 / d; S.z *= 70 / d; S.vx *= 0.5; S.vz *= 0.5; }
    S.spin += (vLong / WR) * dt;
    S.roll += (THREE.MathUtils.clamp(-lat / K.m * 0.012, -0.07, 0.07) - S.roll) * Math.min(1, dt * 6);
    S.pitch += (THREE.MathUtils.clamp(long / K.m * 0.008, -0.05, 0.05) - S.pitch) * Math.min(1, dt * 6);
    return { slide: Math.abs(ar) > 0.14 && speed > 3.5, speed, angle: speed > 2 ? Math.atan2(vLat, Math.abs(vLong)) : 0 };
  }

  const tmp = new THREE.Vector3(), vel = new THREE.Vector3(), camGoal = new THREE.Vector3(), lookGoal = new THREE.Vector3();
  const look = new THREE.Vector3();
  let last = performance.now(), tele = 0;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (mode === "apart") {
      for (const p of parts) {
        const e = THREE.MathUtils.clamp(explode * 1.35 - (p.order / parts.length) * 0.35, 0, 1);
        p.e += (e - p.e) * Math.min(1, dt * 5);
        const k = p.e * p.e * (3 - 2 * p.e);
        p.group.position.copy(p.base).addScaledVector(p.dir, k);
      }
      // Lifting the engine out: the hood opens, the engine rises clear of
      // the bay and moves forward, then its own parts spread apart.
      eK += (engineOut - eK) * Math.min(1, dt * 2.2);
      const sm = (v) => { v = THREE.MathUtils.clamp(v, 0, 1); return v * v * (3 - 2 * v); };
      const k0 = sm(eK * 3), k1 = sm(eK * 2 - 0.15), k2 = sm(eK * 2 - 1);
      hood.pivot.rotation.x = -1.2 * k0;
      engine.group.position.y += 1.7 * k1;
      engine.group.position.z += 2.3 * k1 * k1;
      for (const q of eparts) q.group.position.copy(q.base).addScaledVector(q.dir, k2 * 0.62);
      if (!reduce) { crankAngle += dt * Math.PI * 2 * (0.4 + 0.8 * k1); runEngine(crankAngle); }
      // The view widens and lifts as the parts spread, so all of them stay in frame.
      spread += (explode - spread) * Math.min(1, dt * 4);
      const ek = THREE.MathUtils.smoothstep(eK, 0, 1);
      camera.zoom = (1 / (1 + 0.55 * spread)) * (1 + 0.25 * ek);
      camera.updateProjectionMatrix();
      controls.target.set(0, THREE.MathUtils.lerp(0.7 + spread * 0.9, 2.1, ek), THREE.MathUtils.lerp(0, 2.6, ek));
      controls.update();
    } else {
      let r = { slide: false, speed: 0, angle: 0 };
      for (let i = 0; i < 4; i++) r = step(dt / 4);
      car.position.set(S.x, 0, S.z);
      car.rotation.y = S.h;
      sprung.rotation.set(S.pitch, 0, S.roll);
      for (const w of wheels) {
        w.spin.rotation.x = S.spin;
        if (w.front) w.p.group.rotation.y = S.steer;
      }
      vel.set(S.vx, 0, S.vz);
      for (const [i, w] of wheels.filter((q) => !q.front).entries()) {
        tmp.set(w.s * TRACK, 0.02, w.z).applyMatrix4(car.matrixWorld);
        if (r.slide) {
          if (Math.random() < dt * 40) emitSmoke(tmp.clone().setY(0.25), vel);
          const lm = lastMark[i];
          if (lm && lm.distanceTo(tmp) > 0.25) {
            const len = lm.distanceTo(tmp);
            const m4 = new THREE.Matrix4().compose(lm.clone().add(tmp).multiplyScalar(0.5).setY(0.012), new THREE.Quaternion().setFromAxisAngle(Y, Math.atan2(tmp.x - lm.x, tmp.z - lm.z)), new THREE.Vector3(1, 1, len));
            skids.setMatrixAt(skidAt++ % SKIDS, m4);
            skids.instanceMatrix.needsUpdate = true;
            lastMark[i] = tmp.clone();
          } else if (!lm) lastMark[i] = tmp.clone();
        } else lastMark[i] = null;
      }
      const fx = Math.sin(S.h), fz = Math.cos(S.h);
      camGoal.set(S.x - fx * 7 - S.vx * 0.12, 4.2, S.z - fz * 7 - S.vz * 0.12);
      camera.position.lerp(camGoal, Math.min(1, dt * 3));
      lookGoal.set(S.x + fx * 2.5, 0.2, S.z + fz * 2.5);
      look.lerp(lookGoal, Math.min(1, dt * 6));
      camera.lookAt(look);
      sun.position.set(S.x + 5, 10, S.z + 4);
      sun.target.position.set(S.x, 0, S.z);
      if ((tele += dt) > 0.1 && onTelemetry) { tele = 0; onTelemetry({ kmh: Math.round(r.speed * 3.6), angle: Math.round(Math.abs(r.angle) * 180 / Math.PI), slide: r.slide }); }
    }
    for (const q of smoke) {
      if (q.life <= 0) continue;
      q.life -= dt / 1.6;
      q.s.position.addScaledVector(q.v, dt);
      q.v.multiplyScalar(1 - dt * 1.2);
      const k = 1 - q.life;
      q.s.scale.setScalar(0.5 + k * 2.6);
      q.s.material.opacity = Math.max(0, q.life) * 0.32;
      if (q.life <= 0) q.s.visible = false;
    }
    renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  }

  function setMode(m) {
    mode = m;
    pick(null);
    const drive = m === "drift";
    lot.visible = drive;
    garage.visible = !drive;
    controls.enabled = !drive;
    for (const p of parts) { p.e = 0; p.group.position.copy(p.base); }
    for (const q of eparts) q.group.position.copy(q.base);
    hood.pivot.rotation.x = 0;
    explode = 0; engineOut = 0; eK = 0;
    Object.assign(S, { x: 0, z: 0, h: 0, vx: 0, vz: 0, w: 0, steer: 0, roll: 0, pitch: 0 });
    car.position.set(0, 0, 0);
    car.rotation.set(0, 0, 0);
    sprung.rotation.set(0, 0, 0);
    for (const w of wheels) w.p.group.rotation.y = 0;
    if (drive) {
      camera.position.set(0, 4.2, -7);
      look.set(0, 0.2, 2.5);
    } else {
      sun.position.set(5, 10, 4);
      sun.target.position.set(0, 0, 0);
      camera.position.set(5.6, 2.6, 6.2);
      controls.target.set(0, 0.7, 0);
      for (const k in input) input[k] = 0;
    }
    onMode && onMode(m);
  }

  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // A narrow stage pulls the garage camera back so the whole car fits.
    camera.fov = camera.aspect < 0.9 ? 50 : 36;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(host);
  resize();
  let raf = requestAnimationFrame(frame);
  document.addEventListener("visibilitychange", () => { if (document.hidden) cancelAnimationFrame(raf); else { last = performance.now(); raf = requestAnimationFrame(frame); } });
  if (location.search.includes("debug")) window.__cp = { S, input, parts, camera, renderer, step };

  return {
    parts: parts.map((p) => p.name),
    setMode,
    setExplode: (v) => { explode = v; },
    setEngineOut: (v) => { engineOut = v; },
    press: (k, v) => { input[k] = v ? 1 : 0; },
  };
}
