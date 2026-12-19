// Coupe: an original boxy two-door from the 1980s school of rear-drive
// cars, built from simple shapes in three.js. In the garage it comes apart
// into its parts, so you can see the engine, the exhaust and everything
// under the shell. On the lot you can drive it and hold it in a slide.

import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

const Y = new THREE.Vector3(0, 1, 0);

export function start(host, { onPart, onTelemetry, onMode, onDemo, onRun } = {}) {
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
    paint: new THREE.MeshPhysicalMaterial({ color: "#2f3439", metalness: 0.3, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05 }),
    rim: std("#6e5524", 0.32, 0.85),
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
    mesh.userData.paint = m === mat.paint;
    p.group.add(mesh);
    p.meshes.push(mesh);
    return mesh;
  }
  const rbox = (w, h, d, r = 0.03) => new RoundedBoxGeometry(w, h, d, 3, r);
  // A number plate in the Tunisian style: white characters on black, a
  // number on each side and the word Tunis in Arabic in the middle. The
  // numbers are made up.
  mat.plate = std("#111214", 0.45);
  mat.plateFace = new THREE.MeshStandardMaterial({ map: (() => {
    const cv = document.createElement("canvas");
    cv.width = 1024; cv.height = 224;
    const x = cv.getContext("2d");
    x.direction = "ltr";
    x.fillStyle = "#111214"; x.fillRect(0, 0, cv.width, cv.height);
    x.strokeStyle = "#e9e9e4"; x.lineWidth = 8; x.strokeRect(14, 14, cv.width - 28, cv.height - 28);
    x.fillStyle = "#f1f1ec"; x.textBaseline = "middle"; x.textAlign = "center";
    x.font = "600 150px system-ui, sans-serif";
    x.fillText("142", 205, 118);
    x.fillText("8137", 820, 118);
    x.font = "600 120px 'Noto Naskh Arabic', 'Geeza Pro', 'Arial', sans-serif";
    x.fillText("تونس", 512, 112);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  })(), roughness: 0.4 });
  const plateFace = () => new THREE.PlaneGeometry(0.47, 0.095);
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
  const WB_F = 1.28, WB_R = -1.29, TRACK = 0.77, WR = 0.323, TW = 0.125;
  // 19 inch rims: a 0.483 m rim, so a radius of 0.241, under a low-profile tyre.
  const RR = 0.241;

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
  // The wide body kit: bolt-on fenders over all four arches, riveted to the
  // shell, and skirts that fill the gap between them. It slides out with the
  // wheels when it is fitted.
  const wideKit = new THREE.Group();
  wideKit.visible = false;
  shell.group.add(wideKit);
  {
    const kit = { group: wideKit, meshes: shell.meshes };
    for (const z of [WB_F, WB_R]) for (const sx of [1, -1]) {
      const f = add(kit, new THREE.TorusGeometry(0.5, 0.075, 6, 40, Math.PI), mat.paint, sx * 0.88, 0.3, z);
      f.rotation.y = Math.PI / 2;
      f.scale.set(1, 1, 2.1);
      f.userData.part = shell;
      for (let k = 0; k < 9; k++) {
        const a = 0.2 + (k / 8) * (Math.PI - 0.4);
        const rv = add(kit, new THREE.CylinderGeometry(0.011, 0.011, 0.012, 10), mat.chrome, sx * 1.04, 0.3 + Math.sin(a) * 0.5, z - Math.cos(a) * 0.5);
        rv.rotation.z = Math.PI / 2;
        rv.userData.part = shell;
      }
    }
    for (const sx of [1, -1]) {
      const sk = add(kit, rbox(0.2, 0.1, 1.55, 0.03), mat.paint, sx * 0.9, 0.31, -0.01);
      sk.userData.part = shell;
      // Corner pieces close the fenders off to the bumpers, front and back.
      for (const cz of [1.99, -1.99]) {
        const c = add(kit, rbox(0.2, 0.34, 0.44, 0.1), mat.paint, sx * 0.92, 0.43, cz);
        c.userData.part = shell;
      }
    }
    const sp = add(kit, rbox(2.06, 0.024, 0.2, 0.008), mat.trim, 0, 0.245, 2.14);
    sp.userData.part = shell;
  }
  add(shell, rbox(1.56, 0.09, 0.1, 0.03), mat.trim, 0, 0.29, 2.08);
  add(shell, rbox(1.5, 0.08, 0.08, 0.03), mat.trim, 0, 0.32, -2.08);
  for (const sx of [1, -1]) {
    add(shell, rbox(0.02, 0.03, 0.07, 0.01), mat.amber, sx * 0.83, 0.72, 1.86);
    add(shell, rbox(0.04, 0.06, 2.0, 0.02), mat.trim, sx * 0.8, 0.31, -0.01);
  }
  add(shell, rbox(0.5, 0.11, 0.012, 0.01), mat.plate, 0, 0.6, -2.15);
  add(shell, plateFace(), mat.plateFace, 0, 0.6, -2.157).rotation.y = Math.PI;
  // A splitter under the nose.
  add(shell, rbox(1.72, 0.022, 0.16, 0.008), mat.trim, 0, 0.245, 2.17);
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
      add(b, rbox(0.5, 0.11, 0.012, 0.01), mat.plate, 0, 0.41, z + 0.085);
      add(b, plateFace(), mat.plateFace, 0, 0.41, z + 0.092);
      add(b, rbox(0.05, 0.012, 0.12, 0.004), mat.strap, -0.62, 0.36, z + 0.1);
    }
  }

  const floor = part("Floor pan", "The floor of the shell, with a tunnel down the middle for the driveshaft.", [0, -0.2, 0]);
  add(floor, rbox(1.52, 0.03, 3.1, 0.01), mat.dark, 0, 0.27, -0.1);
  add(floor, rbox(0.3, 0.16, 2.2, 0.06), mat.dark, 0, 0.34, -0.2);

  // The engine: six cylinders in a row, along the car, set well back. It is
  // a small assembly of its own: it lifts out of the bay, comes apart, and
  // while it is out its crank turns, its pistons run and its belts drive
  // the pulleys at the front.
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
  const across = (m) => { m.rotation.z = Math.PI / 2; return m; };
  const into = (grp, m) => { grp.add(m); return m; };
  const spinners = [];

  // Cast metal gets a fine grain, so it reads as casting rather than plastic.
  const grain = (() => {
    const cv = document.createElement("canvas"); cv.width = cv.height = 128;
    const x = cv.getContext("2d"), img = x.createImageData(128, 128);
    for (let i = 0; i < img.data.length; i += 4) { const v = 128 + (Math.random() - 0.5) * 110; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; }
    x.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 4);
    return t;
  })();
  const cast = (color, r, m) => new THREE.MeshStandardMaterial({ color, roughness: r, metalness: m, bumpMap: grain, bumpScale: 0.35 });
  const E = {
    iron: cast("#4f5357", 0.8, 0.55),
    alu: cast("#b9bcbf", 0.5, 0.75),
    hot: cast("#5d4c42", 0.9, 0.45),
    black: cast("#1d1e20", 0.75, 0.3),
    steel: std("#c4c8cc", 0.25, 0.95),
    bright: std("#e2e4e6", 0.12, 1),
    ceramic: std("#f1efe8", 0.3),
    hose: std("#17181a", 0.85),
    plastic: std("#262729", 0.55),
    belt: std("#121212", 0.9),
    brass: std("#b88a3c", 0.35, 0.85),
    blue: std("#2f5d9b", 0.5, 0.2),
  };

  // ---- the bottom end
  const pan = epart("Oil pan", "The sump under the crank. It holds the oil the pump sends round the engine.", [0, -0.6, 0]);
  add(pan, rbox(0.3, 0.13, 0.64, 0.03), E.alu, 0, 0.33, 1.32);
  add(pan, rbox(0.34, 0.016, 0.7, 0.006), E.alu, 0, 0.395, 1.32);
  for (let i = 0; i < 6; i++) add(pan, rbox(0.006, 0.05, 0.5, 0.002), E.alu, -0.12 + i * 0.048, 0.25, 1.32);
  add(pan, new THREE.CylinderGeometry(0.014, 0.014, 0.012, 6), E.steel, 0.05, 0.262, 1.55);

  const filter = epart("Oil filter", "Cleans the oil on its way round. It screws onto the side of the block.", [0.45, -0.25, 0]);
  across(add(filter, new THREE.CylinderGeometry(0.045, 0.045, 0.11, 24), E.blue, 0.25, 0.47, 1.46));
  across(add(filter, new THREE.CylinderGeometry(0.047, 0.047, 0.01, 24), E.steel, 0.2, 0.47, 1.46));
  across(add(filter, new THREE.CylinderGeometry(0.055, 0.055, 0.03, 20), E.iron, 0.19, 0.47, 1.46));

  const block = epart("Engine block", "The cast iron block. Six bores in a row, one for each piston, with water passages around them.", [0, 0, 0]);
  add(block, rbox(0.36, 0.34, 0.74, 0.02), E.iron, 0, 0.57, 1.3);
  add(block, rbox(0.4, 0.02, 0.76, 0.006), E.iron, 0, 0.405, 1.3);
  add(block, rbox(0.38, 0.016, 0.75, 0.004), E.iron, 0, 0.735, 1.3);
  for (let i = 0; i < 7; i++) for (const sx of [1, -1]) add(block, rbox(0.014, 0.3, 0.022, 0.006), E.iron, sx * 0.185, 0.57, 0.976 + i * 0.108);
  for (let i = 0; i < 6; i++) {
    add(block, new THREE.TorusGeometry(0.043, 0.004, 8, 32), E.steel, 0, 0.744, CY(i)).rotation.x = Math.PI / 2;
    add(block, new THREE.CylinderGeometry(0.042, 0.042, 0.002, 28), E.black, 0, 0.741, CY(i));
    add(block, rbox(0.03, 0.004, 0.012, 0.002), E.black, 0.12, 0.744, CY(i) + 0.054);
    across(add(block, new THREE.CylinderGeometry(0.016, 0.016, 0.01, 14), E.brass, -0.192, 0.55, CY(i) + 0.054));
  }
  // The bell housing flange at the back, and the engine mounts on the sides.
  add(block, rbox(0.44, 0.4, 0.025, 0.02), E.iron, 0, 0.52, 0.925);
  for (const sx of [1, -1]) {
    add(block, rbox(0.06, 0.08, 0.1, 0.01), E.iron, sx * 0.21, 0.5, 1.18);
    across(add(block, new THREE.CylinderGeometry(0.035, 0.035, 0.05, 16), E.hose, sx * 0.265, 0.48, 1.18));
  }
  beam(block, [0.2, 0.5, 1.12], [0.24, 0.86, 1.08], 0.006, E.steel);
  add(block, new THREE.TorusGeometry(0.014, 0.005, 8, 16), mat.amber, 0.24, 0.87, 1.08).userData.lamp = false;

  const crank = epart("Crankshaft", "Turns the up and down of the pistons into rotation. Seven main bearings hold it, and counterweights balance each throw.", [0, -0.32, 0]);
  const crankSpin = new THREE.Group();
  crankSpin.position.set(0, C, 1.3);
  crank.group.add(crankSpin);
  for (let i = 0; i < 7; i++) into(crankSpin, along(add(crank, new THREE.CylinderGeometry(0.026, 0.026, 0.03, 20), E.bright, 0, 0, 0.976 + i * 0.108 - 1.3)));
  into(crankSpin, along(add(crank, new THREE.CylinderGeometry(0.02, 0.02, 0.84, 16), E.steel)));
  into(crankSpin, along(add(crank, new THREE.CylinderGeometry(0.055, 0.055, 0.014, 28), E.steel, 0, 0, -0.39)));
  for (let i = 0; i < 6; i++) {
    const z = CY(i) - 1.3, f = PHASE[i];
    into(crankSpin, along(add(crank, new THREE.CylinderGeometry(0.018, 0.018, 0.036, 16), E.bright, THROW * Math.sin(f), THROW * Math.cos(f), z)));
    for (const dz of [-0.026, 0.026]) {
      const web = add(crank, rbox(0.05, 0.075, 0.013, 0.008), E.steel, (THROW / 2) * Math.sin(f), (THROW / 2) * Math.cos(f), z + dz);
      web.rotation.z = -f; into(crankSpin, web);
      const cw = add(crank, new THREE.CylinderGeometry(0.058, 0.058, 0.013, 24, 1, false, Math.PI / 2 - 0.9, 1.8), E.steel, 0, 0, z + dz);
      cw.rotation.set(Math.PI / 2, 0, -f + Math.PI); into(crankSpin, cw);
    }
  }

  const pistons = epart("Pistons and rods", "Six aluminium pistons, each with three rings, on steel connecting rods. Each is pushed down in turn and turns the crank.", [0, 0.42, 0]);
  const rods = [];
  for (let i = 0; i < 6; i++) {
    const pis = new THREE.Group(), rod = new THREE.Group();
    pistons.group.add(pis, rod);
    into(pis, add(pistons, new THREE.CylinderGeometry(0.04, 0.04, 0.055, 28), E.alu));
    for (let k = 0; k < 3; k++) into(pis, add(pistons, new THREE.CylinderGeometry(0.0405, 0.0405, 0.003, 28), E.black, 0, 0.018 - k * 0.008));
    into(pis, add(pistons, new THREE.CylinderGeometry(0.036, 0.04, 0.004, 28), E.alu, 0, 0.029));
    into(pis, across(add(pistons, new THREE.CylinderGeometry(0.009, 0.009, 0.082, 12), E.bright, 0, -0.012)));
    into(rod, add(pistons, rbox(0.016, ROD - 0.03, 0.01, 0.004), E.steel));
    into(rod, add(pistons, rbox(0.006, ROD - 0.05, 0.014, 0.002), E.steel));
    into(rod, along(add(pistons, new THREE.TorusGeometry(0.024, 0.008, 8, 20), E.steel, 0, -ROD / 2))).rotation.x = 0;
    into(rod, add(pistons, rbox(0.07, 0.014, 0.014, 0.004), E.steel, 0, -ROD / 2 - 0.022));
    for (const bx of [-0.026, 0.026]) into(rod, add(pistons, new THREE.CylinderGeometry(0.004, 0.004, 0.03, 8), E.bright, bx, -ROD / 2 - 0.02));
    into(rod, add(pistons, new THREE.TorusGeometry(0.013, 0.005, 8, 16), E.steel, 0, ROD / 2));
    pis.position.z = rod.position.z = CY(i);
    rods.push({ pis, rod, f: PHASE[i] });
  }
  function runEngine(theta) {
    crankSpin.rotation.z = theta;
    for (const r of rods) {
      const a = r.f - theta, px = THROW * Math.sin(a), py = THROW * Math.cos(a);
      const yp = py + Math.sqrt(ROD * ROD - px * px);
      r.pis.position.y = C + yp + 0.012;
      r.rod.position.set(px / 2, C + (py + yp) / 2, r.rod.position.z);
      r.rod.rotation.z = Math.asin(px / ROD);
    }
    camSpin.rotation.z = theta / 2;
    for (const s of spinners) s.obj.rotation[s.axis] = theta * s.ratio;
  }

  // ---- the top end
  const gasket = epart("Head gasket", "A thin steel and fibre seal between the block and the head, with a ring round each bore.", [0, 0.62, 0]);
  add(gasket, rbox(0.37, 0.006, 0.73, 0.002), E.black, 0, 0.746, 1.3);
  for (let i = 0; i < 6; i++) add(gasket, new THREE.TorusGeometry(0.043, 0.003, 6, 28), E.bright, 0, 0.75, CY(i)).rotation.x = Math.PI / 2;

  const head = epart("Cylinder head", "Closes the top of each cylinder and holds two valves per cylinder, with their springs and rocker arms.", [0, 0.8, 0]);
  add(head, rbox(0.35, 0.1, 0.72, 0.015), E.alu, 0, 0.8, 1.3);
  add(head, rbox(0.37, 0.012, 0.73, 0.004), E.alu, 0, 0.854, 1.3);
  for (let i = 0; i < 6; i++) {
    for (const sx of [0.055, -0.055]) {
      const pts = [];
      for (let k = 0; k <= 30; k++) { const a = (k / 30) * Math.PI * 8; pts.push(new THREE.Vector3(sx + Math.cos(a) * 0.012, 0.862 + (k / 30) * 0.03, CY(i) + Math.sin(a) * 0.012)); }
      add(head, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.0025, 5), E.steel);
      add(head, new THREE.CylinderGeometry(0.004, 0.004, 0.05, 8), E.bright, sx, 0.87, CY(i));
      add(head, new THREE.CylinderGeometry(0.015, 0.015, 0.004, 14), E.bright, sx, 0.893, CY(i));
      const rocker = add(head, rbox(0.06, 0.01, 0.014, 0.004), E.steel, sx * 0.55, 0.9, CY(i));
      rocker.rotation.z = sx > 0 ? -0.12 : 0.12;
    }
  }
  for (const sx of [0.04, -0.04]) beam(head, [sx, 0.905, 0.95], [sx, 0.905, 1.66], 0.007, E.bright);
  for (let i = 0; i < 7; i++) for (const sx of [1, -1]) add(head, new THREE.CylinderGeometry(0.009, 0.009, 0.012, 6), E.bright, sx * 0.16, 0.862, 0.976 + i * 0.108);

  const cam = epart("Camshaft", "A lobe for every valve, driven by the timing belt. It turns at half the speed of the crank.", [0, 1.02, 0]);
  const camSpin = new THREE.Group();
  camSpin.position.set(0, 0.92, 1.3);
  cam.group.add(camSpin);
  into(camSpin, along(add(cam, new THREE.CylinderGeometry(0.014, 0.014, 0.78, 12), E.bright)));
  for (let i = 0; i < 7; i++) into(camSpin, along(add(cam, new THREE.CylinderGeometry(0.019, 0.019, 0.02, 16), E.bright, 0, 0, 0.976 + i * 0.108 - 1.3)));
  for (let i = 0; i < 12; i++) {
    const lobe = add(cam, rbox(0.032, 0.048, 0.014, 0.014), E.bright);
    lobe.geometry.translate(0, 0.01, 0);
    lobe.position.set(0, 0, CY(Math.floor(i / 2)) - 1.3 + (i % 2 ? 0.024 : -0.024));
    const pivot = new THREE.Group();
    pivot.rotation.z = PHASE[Math.floor(i / 2)] / 2 + (i % 2) * 1.3;
    pivot.add(lobe);
    camSpin.add(pivot);
  }

  const cover = epart("Valve cover", "The finned lid over the camshaft and valves, with the oil filler cap and a breather hose.", [0, 1.24, 0]);
  add(cover, rbox(0.3, 0.06, 0.7, 0.03), E.alu, 0, 0.935, 1.3);
  add(cover, rbox(0.1, 0.012, 0.66, 0.005), E.black, 0, 0.97, 1.3);
  for (let i = 0; i < 4; i++) for (const sx of [1, -1]) add(cover, rbox(0.006, 0.014, 0.62, 0.002), E.black, sx * (0.07 + i * 0.016), 0.963, 1.3);
  for (let i = 0; i < 6; i++) add(cover, new THREE.CylinderGeometry(0.02, 0.02, 0.004, 18), E.black, 0, 0.977, CY(i));
  add(cover, new THREE.CylinderGeometry(0.028, 0.028, 0.02, 20), E.black, 0.1, 0.975, 1.56);
  tube(cover, [[-0.1, 0.96, 1.0], [-0.06, 1.0, 0.94], [0.1, 0.98, 0.92], [0.22, 0.95, 0.96]], 0.01, E.hose);

  const spark = epart("Ignition", "A plug in each cylinder, fed by the coil through the distributor, which sends each its spark in turn.", [0, 1.45, 0.2]);
  for (let i = 0; i < 6; i++) {
    add(spark, new THREE.CylinderGeometry(0.008, 0.008, 0.05, 12), E.ceramic, 0, 0.965, CY(i));
    add(spark, new THREE.CylinderGeometry(0.011, 0.011, 0.012, 6), E.bright, 0, 0.94, CY(i));
    add(spark, new THREE.CylinderGeometry(0.013, 0.011, 0.035, 12), E.plastic, 0, 1.0, CY(i));
    tube(spark, [[0, 1.016, CY(i)], [0.02, 1.05, CY(i)], [0.08, 1.05, (CY(i) + 1.7) / 2], [0.12, 1.0, 1.7]], 0.005, E.plastic);
  }
  add(spark, new THREE.CylinderGeometry(0.03, 0.036, 0.08, 20), E.black, 0.12, 0.92, 1.7);
  add(spark, new THREE.CylinderGeometry(0.042, 0.04, 0.03, 20), E.plastic, 0.12, 0.975, 1.7);
  for (let k = 0; k < 7; k++) { const a = (k / 6) * Math.PI * 2; add(spark, new THREE.CylinderGeometry(0.006, 0.006, 0.02, 8), E.plastic, 0.12 + (k < 6 ? Math.cos(a) * 0.026 : 0), 0.995, 1.7 + (k < 6 ? Math.sin(a) * 0.026 : 0)); }
  add(spark, new THREE.CylinderGeometry(0.026, 0.026, 0.1, 20), E.black, 0.24, 0.7, 1.62);
  tube(spark, [[0.24, 0.75, 1.62], [0.22, 0.95, 1.7], [0.12, 1.0, 1.7]], 0.005, E.plastic);

  const intake = epart("Intake and fuel", "Air comes through the filter, the flow meter and the throttle into a plenum, and six runners carry it to the head. A rail feeds an injector at each port.", [0.8, 0.45, 0]);
  for (let i = 0; i < 6; i++) {
    add(intake, rbox(0.016, 0.06, 0.07, 0.006), E.alu, 0.18, 0.79, CY(i));
    tube(intake, [[0.18, 0.79, CY(i)], [0.24, 0.83, CY(i)], [0.29, 0.9, CY(i) * 0.92 + 0.1], [0.32, 0.96, 1.3 + (CY(i) - 1.3) * 0.6]], 0.022, E.alu);
    add(intake, new THREE.CylinderGeometry(0.008, 0.008, 0.05, 10), E.black, 0.215, 0.83, CY(i)).rotation.z = 0.7;
    add(intake, rbox(0.016, 0.012, 0.02, 0.004), E.brass, 0.235, 0.855, CY(i));
  }
  beam(intake, [0.235, 0.865, 0.98], [0.235, 0.865, 1.62], 0.011, E.steel);
  add(intake, rbox(0.12, 0.13, 0.66, 0.045), E.alu, 0.33, 0.97, 1.3);
  for (let i = 0; i < 5; i++) add(intake, rbox(0.125, 0.006, 0.015, 0.002), E.alu, 0.33, 1.035, 1.05 + i * 0.12);
  along(add(intake, new THREE.CylinderGeometry(0.045, 0.045, 0.07, 24), E.alu, 0.33, 0.97, 1.66));
  along(add(intake, new THREE.CylinderGeometry(0.03, 0.03, 0.01, 20), E.black, 0.33, 0.97, 1.7));
  across(add(intake, new THREE.CylinderGeometry(0.02, 0.02, 0.008, 16), E.steel, 0.38, 0.97, 1.66));
  {
    // A ribbed rubber boot from the throttle to the flow meter.
    const curve = new THREE.CatmullRomCurve3([[0.33, 0.97, 1.7], [0.38, 0.95, 1.8], [0.5, 0.9, 1.78], [0.54, 0.87, 1.66]].map((q) => new THREE.Vector3(...q)));
    add(intake, new THREE.TubeGeometry(curve, 40, 0.04, 16), E.hose);
    for (let k = 1; k < 12; k++) {
      const t = k / 12, pnt = curve.getPoint(t), tan = curve.getTangent(t);
      const ring = add(intake, new THREE.TorusGeometry(0.041, 0.005, 6, 20), E.hose, pnt.x, pnt.y, pnt.z);
      ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tan);
    }
  }
  add(intake, rbox(0.12, 0.1, 0.16, 0.02), E.black, 0.54, 0.87, 1.58);
  add(intake, rbox(0.22, 0.14, 0.32, 0.03), E.black, 0.54, 0.86, 1.35);
  for (let i = 0; i < 4; i++) add(intake, rbox(0.225, 0.006, 0.3, 0.002), E.plastic, 0.54, 0.82 + i * 0.022, 1.35);

  const manifold = epart("Exhaust manifold", "Cast iron. Six ports leave the head, pair into two, then join into one down pipe.", [-0.8, 0.3, 0]);
  add(manifold, rbox(0.016, 0.07, 0.72, 0.006), E.hot, -0.182, 0.79, 1.3);
  for (let i = 0; i < 6; i++) {
    const tgt = i < 3 ? 1.12 : 1.44;
    tube(manifold, [[-0.185, 0.79, CY(i)], [-0.24, 0.76, CY(i)], [-0.27, 0.68, (CY(i) + tgt) / 2], [-0.27, 0.58, tgt]], 0.024, E.hot);
  }
  tube(manifold, [[-0.27, 0.58, 1.12], [-0.27, 0.48, 1.2], [-0.26, 0.4, 1.12], [-0.24, 0.32, 0.92]], 0.032, E.hot);
  tube(manifold, [[-0.27, 0.58, 1.44], [-0.28, 0.48, 1.3], [-0.26, 0.4, 1.12]], 0.032, E.hot);
  add(manifold, rbox(0.01, 0.16, 0.62, 0.004), E.steel, -0.31, 0.72, 1.3);

  // ---- the front
  const timing = epart("Timing belt", "A toothed belt that keeps the camshaft in step with the crank, behind a ribbed cover.", [0, 0.15, 0.6]);
  {
    const cs = new THREE.Group(); cs.position.set(0, C, 1.72); timing.group.add(cs);
    into(cs, along(add(timing, new THREE.CylinderGeometry(0.05, 0.05, 0.03, 28), E.steel)));
    const ms = new THREE.Group(); ms.position.set(0, 0.92, 1.72); timing.group.add(ms);
    into(ms, along(add(timing, new THREE.CylinderGeometry(0.1, 0.1, 0.03, 40), E.steel)));
    for (let k = 0; k < 5; k++) { const h = add(timing, new THREE.CylinderGeometry(0.014, 0.014, 0.032, 12), E.black, Math.cos(k * 1.256) * 0.055, Math.sin(k * 1.256) * 0.055, 0); along(h); into(ms, h); }
    spinners.push({ obj: cs, axis: "z", ratio: 1 }, { obj: ms, axis: "z", ratio: 0.5 });
    const pts = [];
    for (let i = 0; i < 64; i++) { const a = (i / 64) * Math.PI * 2, up = Math.sin(a) > 0, r = up ? 0.105 : 0.055; pts.push(new THREE.Vector3(Math.cos(a) * r, (up ? 0.92 : C) + Math.sin(a) * r, 1.72)); }
    add(timing, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 128, 0.01, 4, true), E.belt);
    add(timing, rbox(0.25, 0.66, 0.035, 0.03), E.black, 0, 0.66, 1.765);
    for (let i = 0; i < 6; i++) add(timing, rbox(0.2, 0.008, 0.008, 0.003), E.plastic, 0, 0.45 + i * 0.08, 1.786);
  }

  const alt = epart("Alternator, pump and fan", "The front belt from the crank drives the water pump with its fan, and the alternator that charges the battery.", [-0.6, 0.15, 0.6]);
  {
    const crankP = new THREE.Group(); crankP.position.set(0, C, 1.81); alt.group.add(crankP);
    into(crankP, along(add(alt, new THREE.CylinderGeometry(0.085, 0.085, 0.03, 36), E.iron)));
    for (const dz of [-0.006, 0.006]) into(crankP, along(add(alt, new THREE.TorusGeometry(0.085, 0.004, 6, 36), E.black, 0, 0, dz))).rotation.x = 0;
    into(crankP, along(add(alt, new THREE.CylinderGeometry(0.02, 0.02, 0.04, 6), E.bright, 0, 0, 0.02)));
    const pump = new THREE.Group(); pump.position.set(0, 0.64, 1.83); alt.group.add(pump);
    into(pump, along(add(alt, new THREE.CylinderGeometry(0.06, 0.06, 0.025, 28), E.iron)));
    into(pump, along(add(alt, new THREE.CylinderGeometry(0.035, 0.035, 0.05, 20), E.alu, 0, 0, 0.035)));
    for (let k = 0; k < 7; k++) {
      const blade = add(alt, rbox(0.06, 0.2, 0.006, 0.01), E.black, 0, 0, 0.065);
      blade.geometry.translate(0, 0.12, 0);
      blade.rotation.set(0, 0.35, (k / 7) * Math.PI * 2);
      into(pump, blade);
    }
    along(add(alt, new THREE.CylinderGeometry(0.05, 0.05, 0.08, 24), E.alu, 0, 0.64, 1.77));
    const altBody = add(alt, new THREE.CylinderGeometry(0.068, 0.068, 0.13, 28), E.alu, -0.24, 0.6, 1.68);
    along(altBody);
    for (let k = 0; k < 3; k++) along(add(alt, new THREE.TorusGeometry(0.068, 0.004, 6, 28), E.black, -0.24, 0.6, 1.64 + k * 0.04)).rotation.x = 0;
    const altP = new THREE.Group(); altP.position.set(-0.24, 0.6, 1.79); alt.group.add(altP);
    into(altP, along(add(alt, new THREE.CylinderGeometry(0.035, 0.035, 0.022, 20), E.iron)));
    for (let k = 0; k < 6; k++) { const f = add(alt, rbox(0.004, 0.05, 0.01, 0.002), E.iron, 0, 0, -0.02); f.geometry.translate(0, 0.03, 0); f.rotation.z = (k / 6) * Math.PI * 2; into(altP, f); }
    spinners.push({ obj: crankP, axis: "z", ratio: 1 }, { obj: pump, axis: "z", ratio: 1.3 }, { obj: altP, axis: "z", ratio: 2.4 });
    tube(alt, [[0.0, 0.725, 1.81], [-0.24, 0.64, 1.81], [-0.27, 0.6, 1.81], [-0.2, 0.55, 1.81], [-0.06, 0.36, 1.81], [0.06, 0.37, 1.81], [0.085, 0.44, 1.81], [0.06, 0.62, 1.81], [0.0, 0.725, 1.81]], 0.008, E.belt);
    // The power steering pump on the other side, and the radiator hoses.
    along(add(alt, new THREE.CylinderGeometry(0.05, 0.05, 0.1, 24), E.iron, 0.24, 0.5, 1.7));
    tube(alt, [[0.06, 0.88, 1.64], [0.08, 0.92, 1.8], [0.1, 0.86, 1.92], [0.14, 0.78, 1.98]], 0.022, E.hose);
    add(alt, rbox(0.07, 0.05, 0.06, 0.01), E.alu, 0.06, 0.87, 1.62);
    tube(alt, [[-0.1, 0.5, 1.76], [-0.16, 0.45, 1.86], [-0.2, 0.46, 1.96]], 0.02, E.hose);
  }

  const fly = epart("Flywheel", "A heavy wheel on the back of the crank, with a toothed ring for the starter. It smooths the pulses and carries the clutch.", [0, 0, -0.5]);
  {
    const fw = new THREE.Group(); fw.position.set(0, C, 0.9); fly.group.add(fw);
    into(fw, along(add(fly, new THREE.CylinderGeometry(0.155, 0.155, 0.028, 48), E.steel)));
    into(fw, along(add(fly, new THREE.CylinderGeometry(0.11, 0.11, 0.03, 40), E.bright)));
    for (let k = 0; k < 60; k++) { const a = (k / 60) * Math.PI * 2; const t = add(fly, rbox(0.012, 0.014, 0.022, 0.002), E.steel, Math.cos(a) * 0.162, Math.sin(a) * 0.162, 0); t.rotation.z = a; into(fw, t); }
    spinners.push({ obj: fw, axis: "z", ratio: 1 });
  }
  const starter = epart("Starter motor", "Its small gear meets the flywheel ring and turns the engine over until it fires.", [-0.5, -0.2, -0.3]);
  along(add(starter, new THREE.CylinderGeometry(0.045, 0.045, 0.2, 24), E.black, -0.21, 0.42, 1.0));
  along(add(starter, new THREE.CylinderGeometry(0.025, 0.025, 0.12, 16), E.alu, -0.25, 0.48, 1.0));
  along(add(starter, new THREE.CylinderGeometry(0.02, 0.02, 0.04, 12), E.bright, -0.21, 0.42, 0.88));
  for (const p of eparts) p.base.copy(p.group.position);

  const radiator = part("Radiator", "Cools the water that runs through the engine.", [0, 0.8, 2.4]);
  add(radiator, rbox(0.66, 0.42, 0.05, 0.01), mat.dark, 0, 0.6, 1.98);
  for (let i = 0; i < 14; i++) add(radiator, rbox(0.62, 0.004, 0.055, 0.001), mat.metal, 0, 0.42 + i * 0.026, 1.98);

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
    const tyre = [[RR - 0.004, -TW], [RR + 0.04, -TW - 0.004], [WR - 0.014, -TW + 0.005], [WR, -TW + 0.035], [WR, TW - 0.035], [WR - 0.014, TW - 0.005], [RR + 0.04, TW + 0.004], [RR - 0.004, TW]].map(([r, y]) => new THREE.Vector2(r, y));
    put(new THREE.LatheGeometry(tyre, 48), mat.rubber);
    // White rally rims: a flat face with a ring of round holes, and a lip.
    const lip = put(new THREE.TorusGeometry(RR - 0.004, 0.011, 8, 56), mat.rim, s * (TW - 0.004));
    lip.rotation.set(0, Math.PI / 2, 0);
    put(new THREE.CylinderGeometry(RR, RR, TW * 2 + 0.005, 40, 1, true), mat.dark);
    put(new THREE.CylinderGeometry(RR - 0.006, RR - 0.006, 0.03, 48, 1, true), mat.rim, s * (TW - 0.02));
    put(new THREE.CylinderGeometry(RR - 0.008, RR - 0.008, 0.016, 48), mat.rim, s * (TW - 0.03));
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 2;
      const hole = put(new THREE.CylinderGeometry(0.028, 0.028, 0.018, 20), mat.dark, s * (TW - 0.028));
      hole.position.y = Math.cos(a) * 0.168; hole.position.z = Math.sin(a) * 0.168;
    }
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      const nut = put(new THREE.CylinderGeometry(0.01, 0.01, 0.02, 6), mat.chrome, s * (TW - 0.016));
      nut.position.y = Math.cos(a) * 0.05; nut.position.z = Math.sin(a) * 0.05;
    }
    put(new THREE.CylinderGeometry(0.045, 0.045, 0.23, 16), mat.chrome);
    const disc = add(p, new THREE.CylinderGeometry(0.19, 0.19, 0.022, 40), mat.metal, -s * 0.06);
    // A bigger rim leaves room for a bigger brake, with its caliper.
    const cal = add(p, rbox(0.05, 0.12, 0.07, 0.015), mat.strap, -s * 0.04, 0.14, front ? -0.06 : 0.06);
    cal.rotation.x = front ? 0.5 : -0.5;
    disc.rotation.z = Math.PI / 2;
    wheels.push({ p, spin, front, s, z, x: s * TRACK });
  }

  for (const p of parts) p.base = p.group.position.clone();

  car.traverse((o) => { if (o.isMesh) o.castShadow = true; });

  // ------------------------------------------------------------ the garage

  // A workshop floor: polished concrete with saw-cut joints, a painted bay
  // and a drain, fading out at its edge. Around it, the things a garage has.
  const garage = new THREE.Group();
  scene.add(garage);
  const tex2 = (w, h, paint) => { const cv = document.createElement("canvas"); cv.width = w; cv.height = h; paint(cv.getContext("2d"), w, h); const t = new THREE.CanvasTexture(cv); t.anisotropy = renderer.capabilities.getMaxAnisotropy(); return t; };
  {
    const N = 1024, M = 22 / N; // the texture covers 22 m
    const map = tex2(N, N, (x) => {
      x.fillStyle = "#8f8f8b"; x.fillRect(0, 0, N, N);
      for (let i = 0; i < 26000; i++) { const v = 120 + Math.random() * 40; x.fillStyle = `rgba(${v},${v},${v - 4},0.35)`; x.fillRect(Math.random() * N, Math.random() * N, 2, 2); }
      for (let i = 0; i < 24; i++) { const cx = Math.random() * N, cy = Math.random() * N, r = 20 + Math.random() * 70; const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, "rgba(40,38,34,0.22)"); g.addColorStop(1, "rgba(40,38,34,0)"); x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2); }
      x.strokeStyle = "rgba(50,50,48,0.55)"; x.lineWidth = 2;
      for (let k = -3; k <= 3; k++) { const p = N / 2 + (k * 3.4) / M; x.beginPath(); x.moveTo(p, 0); x.lineTo(p, N); x.stroke(); x.beginPath(); x.moveTo(0, p); x.lineTo(N, p); x.stroke(); }
      // The bay: a yellow line round the car, with hatched corners.
      x.strokeStyle = "#d9a520"; x.lineWidth = 0.09 / M;
      const bw = 2.9 / M, bl = 5.4 / M;
      x.strokeRect(N / 2 - bw / 2, N / 2 - bl / 2, bw, bl);
      x.fillStyle = "#1d1e1f";
      x.fillRect(N / 2 - 0.5 / M, N / 2 - (bl / 2 + 0.9 / M), 1.0 / M, 0.22 / M);
      x.fillStyle = "#3d3e3f";
      for (let k = 0; k < 14; k++) x.fillRect(N / 2 - 0.47 / M + k * (0.068 / M), N / 2 - (bl / 2 + 0.88 / M), 0.03 / M, 0.18 / M);
    });
    map.colorSpace = THREE.SRGBColorSpace;
    const fade = tex2(256, 256, (x) => { const g = x.createRadialGradient(128, 128, 60, 128, 128, 128); g.addColorStop(0, "#fff"); g.addColorStop(1, "#000"); x.fillStyle = g; x.fillRect(0, 0, 256, 256); });
    const floor = new THREE.Mesh(new THREE.CircleGeometry(11, 96), new THREE.MeshStandardMaterial({ map, alphaMap: fade, transparent: true, roughness: 0.38, metalness: 0.05, envMapIntensity: 0.8 }));
    floor.rotation.x = -Math.PI / 2;
    floor.rotation.z = Math.PI;
    floor.receiveShadow = true;
    garage.add(floor);
  }
  const G = (geo, m, x, y, z, parent = garage) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
  {
    // A tool chest on casters.
    const chest = new THREE.Group(); chest.position.set(-3.4, 0, -1.6); chest.rotation.y = 0.5; garage.add(chest);
    const red = new THREE.MeshPhysicalMaterial({ color: "#b3262b", roughness: 0.35, clearcoat: 0.6 });
    G(rbox(1.1, 0.9, 0.5, 0.03), red, 0, 0.58, 0, chest);
    G(rbox(1.14, 0.04, 0.54, 0.01), mat.trim, 0, 1.05, 0, chest);
    for (let i = 0; i < 6; i++) { G(rbox(1.04, 0.012, 0.01, 0.004), mat.trim, 0, 0.26 + i * 0.14, 0.252, chest); G(rbox(0.5, 0.02, 0.03, 0.008), mat.chrome, 0, 0.33 + i * 0.14, 0.27, chest); }
    for (const [cx, cz] of [[-0.48, -0.2], [0.48, -0.2], [-0.48, 0.2], [0.48, 0.2]]) G(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 16), mat.rubber, cx, 0.06, cz, chest).rotation.z = Math.PI / 2;
    // A stack of tyres.
    const tg = new THREE.TorusGeometry(0.25, 0.1, 14, 32);
    for (let i = 0; i < 4; i++) { const t = G(tg, mat.rubber, 3.2 + (i % 2) * 0.03, 0.1 + i * 0.2, -2.3); t.rotation.x = Math.PI / 2; }
    // A trolley jack.
    const jack = new THREE.Group(); jack.position.set(2.3, 0, 2.7); jack.rotation.y = -0.6; garage.add(jack);
    G(rbox(0.3, 0.12, 0.7, 0.03), red, 0, 0.1, 0, jack);
    G(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 16), mat.dark, 0, 0.17, 0.3, jack);
    beam({ group: jack, meshes: [] }, [0, 0.15, -0.3], [0, 0.85, -0.85], 0.015, mat.chrome);
    // An oil drum.
    G(new THREE.CylinderGeometry(0.29, 0.29, 0.88, 32), std("#2f5d9b", 0.45, 0.4), -3.3, 0.44, 1.9);
    for (const y of [0.3, 0.6]) G(new THREE.TorusGeometry(0.292, 0.012, 6, 32), std("#2f5d9b", 0.45, 0.4), -3.3, y, 1.9).rotation.x = Math.PI / 2;
  }
  // An engine crane that rolls in when the engine comes out, with a chain
  // from the end of its boom down to the engine.
  const crane = new THREE.Group();
  crane.visible = false;
  garage.add(crane);
  {
    const red = new THREE.MeshPhysicalMaterial({ color: "#c2402a", roughness: 0.4, clearcoat: 0.4 });
    const cg = { group: crane, meshes: [] };
    for (const sx of [1, -1]) { beam(cg, [sx * 0.5, 0.06, 2.7], [sx * 0.42, 0.06, 5.2], 0.04, red); G(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 14), mat.rubber, sx * 0.5, 0.045, 2.75, crane).rotation.z = Math.PI / 2; }
    beam(cg, [-0.45, 0.06, 5.2], [0.45, 0.06, 5.2], 0.045, red);
    beam(cg, [0, 0.06, 5.2], [0, 2.3, 5.05], 0.055, red);
    beam(cg, [0, 2.22, 5.12], [0, 2.85, 3.6], 0.045, red);
    beam(cg, [0, 1.0, 5.12], [0, 2.4, 4.55], 0.03, mat.chrome);
    for (let i = 0; i < 9; i++) { const l = G(new THREE.TorusGeometry(0.018, 0.005, 6, 12), mat.metal, 0, 2.8 - i * 0.032, 3.6, crane); l.rotation.y = i % 2 ? Math.PI / 2 : 0; }
    G(new THREE.TorusGeometry(0.03, 0.008, 6, 14), mat.metal, 0, 2.5, 3.6, crane);
  }

  // ------------------------------------------------------------ the lot

  const lot = new THREE.Group();
  lot.visible = false;
  scene.add(lot);
  const WALL = 34;
  {
    const map = tex2(256, 256, (x) => {
      x.fillStyle = "#3b3d40"; x.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 2600; i++) { const v = 50 + Math.random() * 30; x.fillStyle = `rgb(${v},${v},${v + 3})`; x.fillRect(Math.random() * 256, Math.random() * 256, 1.5, 1.5); }
    });
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(60, 60);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), new THREE.MeshStandardMaterial({ map, roughness: 0.95 }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    lot.add(ground);
    const paintMat = new THREE.MeshBasicMaterial({ color: "#d8d4c8", transparent: true, opacity: 0.55 });
    const ring = (r, wdt, m) => { const o = new THREE.Mesh(new THREE.RingGeometry(r - wdt, r + wdt, 160), m); o.rotation.x = -Math.PI / 2; o.position.y = 0.005; lot.add(o); };
    ring(9, 0.08, paintMat); ring(22, 0.08, paintMat); ring(WALL - 2.2, 0.12, paintMat);
    // A start box, and two clipping zones painted red and white.
    const box = new THREE.Mesh(new THREE.PlaneGeometry(3, 6), new THREE.MeshBasicMaterial({ color: "#d8d4c8", transparent: true, opacity: 0.12 }));
    box.rotation.x = -Math.PI / 2; box.position.set(0, 0.004, 0); lot.add(box);
    for (const a of [0.6, 3.6]) for (let k = 0; k < 10; k++) {
      const seg = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.5), new THREE.MeshBasicMaterial({ color: k % 2 ? "#e8e6df" : "#c2302a", transparent: true, opacity: 0.8 }));
      const b = a + k * 0.05;
      seg.rotation.set(-Math.PI / 2, 0, -b);
      seg.position.set(Math.cos(b) * 9, 0.006, Math.sin(b) * 9);
      lot.add(seg);
    }
    // The wall: tyres stacked three high round the edge, every fourth stack painted.
    const ty = new THREE.TorusGeometry(0.3, 0.12, 10, 24).rotateX(Math.PI / 2);
    const stacks = Math.floor((Math.PI * 2 * WALL) / 0.8);
    const tyres = new THREE.InstancedMesh(ty, new THREE.MeshStandardMaterial({ roughness: 0.9 }), stacks * 3);
    const m4 = new THREE.Matrix4(), c = new THREE.Color();
    for (let i = 0; i < stacks; i++) for (let h = 0; h < 3; h++) {
      const a = (i / stacks) * Math.PI * 2;
      m4.makeTranslation(Math.cos(a) * WALL, 0.12 + h * 0.24, Math.sin(a) * WALL);
      tyres.setMatrixAt(i * 3 + h, m4);
      tyres.setColorAt(i * 3 + h, c.set(i % 4 === 0 ? "#e9e7e0" : "#161616"));
    }
    tyres.castShadow = tyres.receiveShadow = true;
    lot.add(tyres);
    // Light poles outside the wall.
    const poleM = std("#5d6166", 0.5, 0.7), lampM = new THREE.MeshStandardMaterial({ color: "#fff7e0", emissive: "#fff2cc", emissiveIntensity: 1.2 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2, px = Math.cos(a) * (WALL + 3), pz = Math.sin(a) * (WALL + 3);
      G(new THREE.CylinderGeometry(0.12, 0.16, 9, 12), poleM, px, 4.5, pz, lot);
      const head = G(rbox(1.2, 0.18, 0.5, 0.05), poleM, px * 0.97, 9, pz * 0.97, lot);
      head.rotation.y = -a;
      const lamp = G(rbox(1.0, 0.04, 0.4, 0.02), lampM, px * 0.97, 8.9, pz * 0.97, lot);
      lamp.rotation.y = -a;
    }
  }
  // Cones round the inner circle. The car can knock them flying.
  const cones = [];
  {
    const coneG = new THREE.ConeGeometry(0.17, 0.5, 20), coneM = std("#e8682a", 0.5), bandM = std("#f2f2f2", 0.5);
    const place = (x, z) => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(coneG, coneM); body.castShadow = true; g.add(body);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.125, 0.07, 20), bandM); band.position.y = 0.05; g.add(band);
      const foot = new THREE.Mesh(rbox(0.36, 0.03, 0.36, 0.01), coneM); foot.position.y = -0.235; g.add(foot);
      lot.add(g);
      cones.push({ g, home: new THREE.Vector3(x, 0.25, z), v: new THREE.Vector3(), spin: new THREE.Vector3(), hit: false });
    };
    for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; place(Math.cos(a) * 15.5, Math.sin(a) * 15.5); }
    for (let i = 0; i < 6; i++) place(-1.6 + (i % 2) * 3.2, 8 + Math.floor(i / 2) * 3);
  }
  const standingCones = () => cones.filter((q) => !q.hit).map((q) => [q.g.position.x, q.g.position.z]);
  function resetCones() { for (const q of cones) { q.g.position.copy(q.home); q.g.rotation.set(0, 0, 0); q.v.set(0, 0, 0); q.hit = false; } }
  resetCones();
  const local = new THREE.Vector3(), carInv = new THREE.Matrix4();
  function knockCones(dt) {
    carInv.copy(car.matrixWorld).invert();
    for (const q of cones) {
      if (!q.hit) {
        local.copy(q.g.position).applyMatrix4(carInv);
        if (Math.abs(local.x) < 1.0 && Math.abs(local.z) < 2.35) {
          q.hit = true;
          q.v.set(S.vx * 1.15 + (Math.random() - 0.5) * 2, 2 + Math.hypot(S.vx, S.vz) * 0.12, S.vz * 1.15 + (Math.random() - 0.5) * 2);
          q.spin.set((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 14);
        }
        continue;
      }
      if (q.v.lengthSq() < 0.0004 && q.g.position.y <= 0.18) continue;
      q.v.y -= 9.8 * dt;
      q.g.position.addScaledVector(q.v, dt);
      q.g.rotation.x += q.spin.x * dt; q.g.rotation.y += q.spin.y * dt; q.g.rotation.z += q.spin.z * dt;
      if (q.g.position.y < 0.17) {
        // On the ground it lies on its side and slides to a stop.
        q.g.position.y = 0.17;
        q.v.y = Math.abs(q.v.y) > 1 ? -q.v.y * 0.3 : 0;
        q.v.x *= 0.9; q.v.z *= 0.9; q.spin.multiplyScalar(0.85);
        if (q.v.y === 0) { q.g.rotation.x += (Math.PI / 2 - (q.g.rotation.x % Math.PI)) * 0.2; q.g.rotation.z *= 0.8; }
      }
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

  // Until someone touches it, the car takes itself apart and puts itself back
  // together every few seconds, to show that it can. Any touch ends this.
  let demo = !reduce, demoT = 0;
  const endDemo = () => { if (!demo) return; demo = false; explode = 0; engineOut = 0; onDemo?.(0, 0); };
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
  canvas.addEventListener("pointerdown", (e) => { down = [e.clientX, e.clientY]; endDemo(); });
  canvas.addEventListener("wheel", endDemo, { passive: true });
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

  // What a driver can know, in metres and degrees: for the model that drives.
  // Left is the way the car turns on the left key, which raises the heading.
  const CLIPS = [0.6, 3.6];
  function sense() {
    const speed = Math.hypot(S.vx, S.vz);
    const fx = Math.sin(S.h), fz = Math.cos(S.h);
    const vLong = S.vx * fx + S.vz * fz, vLat = S.vx * Math.cos(S.h) - S.vz * Math.sin(S.h);
    const R = WALL - 2.6;
    // How far the car can go in a direction before it reaches the tyre wall.
    const toWall = (a) => {
      const dx = Math.sin(a), dz = Math.cos(a), pd = S.x * dx + S.z * dz;
      return -pd + Math.sqrt(Math.max(0, pd * pd - (S.x * S.x + S.z * S.z) + R * R));
    };
    // Cones still standing within 15 m, less than 35 degrees off the nose.
    let conesAhead = 0, nearestCone = Infinity;
    for (const q of cones) {
      if (q.hit) continue;
      const dx = q.g.position.x - S.x, dz = q.g.position.z - S.z, d = Math.hypot(dx, dz);
      if (d > 15 || d < 0.1) continue;
      const off = Math.abs(Math.atan2(dx * fz - dz * fx, dx * fx + dz * fz));
      if (off < 0.61) { conesAhead++; nearestCone = Math.min(nearestCone, d); }
    }
    const r = Math.hypot(S.x, S.z);
    const ang = (Math.atan2(S.z, S.x) + Math.PI * 2) % (Math.PI * 2);
    const onClip = Math.abs(r - 9) < 1.3 && CLIPS.some((c) => ang > c - 0.05 && ang < c + 0.55);
    return {
      x: S.x, z: S.z, heading: S.h, radius: R,
      cones: cones.filter((q) => !q.hit).map((q) => [q.g.position.x, q.g.position.z]),
      clips: CLIPS,
      kmh: Math.round(speed * 3.6),
      sliding: speed > 3.5 && Math.abs(Math.atan2(vLat, Math.max(Math.abs(vLong), 2))) > 0.14,
      slideDeg: speed > 2 ? Math.round(Math.abs(Math.atan2(vLat, Math.abs(vLong))) * 57.3) : 0,
      wallAhead: Math.round(toWall(S.h)),
      wallLeft: Math.round(toWall(S.h + 0.8)),
      wallRight: Math.round(toWall(S.h - 0.8)),
      fromCentre: Math.round(r),
      edge: Math.round(R - r),
      conesAhead,
      nearestCone: Number.isFinite(nearestCone) ? Math.round(nearestCone) : null,
      onClip,
    };
  }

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
    const lim = WALL - 2.6;
    if (d > lim) {
      // The tyre wall: the car is pushed back and loses most of its speed.
      const nx = S.x / d, nz = S.z / d, vn = S.vx * nx + S.vz * nz;
      S.x = nx * lim; S.z = nz * lim;
      if (vn > 0) { S.vx -= nx * vn * 1.35; S.vz -= nz * vn * 1.35; S.vx *= 0.7; S.vz *= 0.7; S.w *= 0.5; crashed = true; }
    }
    S.spin += (vLong / WR) * dt;
    S.roll += (THREE.MathUtils.clamp(-lat / K.m * 0.012, -0.07, 0.07) - S.roll) * Math.min(1, dt * 6);
    S.pitch += (THREE.MathUtils.clamp(long / K.m * 0.008, -0.05, 0.05) - S.pitch) * Math.min(1, dt * 6);
    return { slide: Math.abs(ar) > 0.14 && speed > 3.5, speed, angle: speed > 2 ? Math.atan2(vLat, Math.abs(vLong)) : 0 };
  }

  const tmp = new THREE.Vector3(), vel = new THREE.Vector3(), camGoal = new THREE.Vector3(), lookGoal = new THREE.Vector3();
  const look = new THREE.Vector3();
  let last = performance.now(), tele = 0, run = 0, runTime = 0, best = 0, quiet = 0, crashed = false;
  try { best = +localStorage.getItem("coupe-best") || 0; } catch {}
  let wide = 0, wK = 0, autopilot = null;
  const WIDE = 0.13;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    // The wide body: the kit slides out and the wheels move out with it.
    if (Math.abs(wide - wK) > 0.001) {
      wK += (wide - wK) * Math.min(1, dt * 4);
      if (Math.abs(wide - wK) < 0.002) wK = wide;
      wideKit.visible = wK > 0.01;
      wideKit.scale.x = 0.86 + 0.14 * wK;
      for (const w of wheels) {
        w.x = w.s * (TRACK + WIDE * wK);
        w.p.base.x = w.x;
        if (mode !== "apart") w.p.group.position.x = w.x;
      }
    }
    if (mode === "apart" && demo) {
      // A cycle of twenty-eight seconds: rest, lift the engine out and put it back,
      // then take the car apart and put it back together.
      demoT = (demoT + dt) % 28;
      const t = demoT, sm = (v) => v * v * (3 - 2 * v);
      engineOut = t > 2 && t < 11 ? 1 : 0;
      explode = 0.7 * (t < 18 ? 0 : t < 20 ? sm((t - 18) / 2) : t < 22.5 ? 1 : t < 24.5 ? 1 - sm((t - 22.5) / 2) : 0);
      onDemo?.(explode, engineOut);
    }
    if (mode === "apart") {
      for (const p of parts) {
        const e = THREE.MathUtils.clamp(explode * 1.35 - (p.order / parts.length) * 0.35, 0, 1);
        p.e += (e - p.e) * Math.min(1, dt * 5);
        const k = p.e * p.e * (3 - 2 * p.e);
        p.group.position.copy(p.base).addScaledVector(p.dir, k);
      }
      // Lifting the engine out: the hood opens, the engine rises clear of
      // the bay and moves forward, then its own parts spread apart.
      eK += (engineOut - eK) * Math.min(1, dt * 0.9);
      const sm = (v) => { v = THREE.MathUtils.clamp(v, 0, 1); return v * v * (3 - 2 * v); };
      const k0 = sm(eK * 3), k1 = sm(eK * 2 - 0.15), k2 = sm(eK * 2 - 1);
      hood.pivot.rotation.x = -1.2 * k0;
      crane.visible = eK > 0.01;
      crane.position.z = (1 - k1) * 3;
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
      // A driver that decides on every frame, like the learned one, sets
      // the keys here, just before the physics runs.
      if (autopilot) autopilot(S, input, standingCones());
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
        tmp.set(w.x, 0.02, w.z).applyMatrix4(car.matrixWorld);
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
      knockCones(dt);
      // A drift scores for its angle and its speed while it lasts. It ends
      // after a short pause out of the slide, and a hit on the wall loses it.
      if (crashed) { run = 0; runTime = 0; crashed = false; }
      if (run > 0) runTime += dt;
      if (r.slide) { run += Math.abs(r.angle) * 57.3 * r.speed * dt * 0.12; quiet = 0; }
      else if (run > 0 && (quiet += dt) > 0.9) {
        if (run > best) { best = run; try { localStorage.setItem("coupe-best", String(Math.round(best))); } catch {} }
        onRun?.({ score: Math.round(run), seconds: runTime });
        run = 0;
        runTime = 0;
      }
      if ((tele += dt) > 0.1 && onTelemetry) { tele = 0; onTelemetry({ kmh: Math.round(r.speed * 3.6), angle: Math.round(Math.abs(r.angle) * 180 / Math.PI), slide: r.slide, run: Math.round(run), best: Math.round(Math.max(best, run)) }); }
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
    if (m !== "apart") endDemo();
    mode = m;
    pick(null);
    const drive = m === "drift";
    lot.visible = drive;
    garage.visible = !drive;
    resetCones();
    run = 0;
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
    setExplode: (v) => { endDemo(); explode = v; },
    setEngineOut: (v) => { endDemo(); engineOut = v; },
    setWide: (v) => { endDemo(); wide = v ? 1 : 0; },
    press: (k, v) => { input[k] = v ? 1 : 0; },
    setAutopilot: (fn) => { autopilot = fn; if (!fn) for (const k in input) input[k] = 0; },
    sense,
  };
}
