// Warehouse
// =========
//
// An arm sorts boxes into bins by colour. Its only sense is a camera over
// the table, read by a vision-language model, Florence-2. Each time the arm
// is clear of the table, the model gets one picture and one question: where
// are a red box, a blue box, a green box and a yellow box. The arm takes the
// first box it names to the bin of the colour it said.
//
// Everything else is plain code. The arm is moved by geometry (inverse
// kinematics), and the point on the table comes from the camera's own
// projection. The tool feels the box when it touches it, and that is the
// only check: a box the model named in the wrong colour goes to the wrong bin.
//
// The page starts on a replay: the model's answers, recorded with it on, are
// played back in order. The world does not move while the model reads, so
// the answers and how long each took are all that is stored.

import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import recorded from "./warehouse-replay.json";

export const COLORS = { red: 0xd0352b, blue: 0x2f62c4, green: 0x3c9a46, yellow: 0xe3c12a };
const NAMES = Object.keys(COLORS);
export const PHRASES = NAMES.map((n) => `a ${n} box`).join(". ") + ".";
const CAM_W = 768, CAM_H = 512;
const TABLE = { w: 2.4, d: 1.6 };
const BOXES = 6;
const SHOULDER = new THREE.Vector3(0, 0.35, 1.2);
const L1 = 1.1, L2 = 1.1, TOOL = 0.22;
const HZ = 60;
const BINS = { red: [-1.3, 1.3], blue: [-0.7, 1.3], green: [0.7, 1.3], yellow: [1.3, 1.3] };
const BIN = 0.46;

function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 48271) % 2147483647) / 2147483647);
}

export async function start(host, { cam, onStat, onTally, onAnswer, replay = recorded } = {}) {
  if (!replay?.answers?.length) replay = null;

  // ------------------------------------------------------------ renderer
  const canvas = document.createElement("canvas");
  host.appendChild(canvas);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xd9d6cf);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
  camera.position.set(2.6, 2.9, 3.5);
  const controls = new OrbitControls(camera, canvas);
  controls.target.set(0, 0.1, 0.45);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.minDistance = 2.5;
  controls.maxDistance = 12;
  controls.maxPolarAngle = Math.PI * 0.48;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8478, 1.5));
  const sun = new THREE.DirectionalLight(0xfff4e6, 1.8);
  sun.position.set(3, 8, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0005;
  Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 });
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xdfe8ff, 0.5);
  fill.position.set(-4, 3, -2);
  scene.add(fill);

  const std = (color, roughness = 0.8, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  // Things only the visitor sees, never the camera over the table: on layer 1.
  const onlyView = (o) => { o.traverse((m) => m.layers.set(1)); return o; };
  camera.layers.enable(1);

  // The work cell: a concrete floor and a taped line around it.
  const FLOOR = -0.8;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), std(0xbdb8ae, 1));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = FLOOR;
  floor.receiveShadow = true;
  scene.add(floor);
  {
    const yellow = std(0xe3b51e, 0.7), black = std(0x1d1f22, 0.7), stripe = 0.12;
    const edge = (x0, z0, x1, z1) => {
      const len = Math.hypot(x1 - x0, z1 - z0), n = Math.round(len / stripe);
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n, m = new THREE.Mesh(new THREE.BoxGeometry(len / n, 0.004, 0.08), i % 2 ? black : yellow);
        m.position.set(x0 + (x1 - x0) * t, FLOOR + 0.002, z0 + (z1 - z0) * t);
        m.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
        m.receiveShadow = true;
        scene.add(onlyView(m));
      }
    };
    const X = 2.3, Z0 = -1.4, Z1 = 2.6;
    edge(-X, Z0, X, Z0); edge(X, Z0, X, Z1); edge(X, Z1, -X, Z1); edge(-X, Z1, -X, Z0);
  }

  // A steel table: a grey top on a dark frame.
  const steel = std(0x50555c, 0.5, 0.5), top = std(0x8a8f95, 0.85, 0.1);
  const table = new THREE.Mesh(new THREE.BoxGeometry(TABLE.w, 0.06, TABLE.d), top);
  table.position.y = -0.03;
  table.receiveShadow = true;
  scene.add(table);
  const apron = new THREE.Mesh(new THREE.BoxGeometry(TABLE.w - 0.1, 0.1, TABLE.d - 0.1), steel);
  apron.position.y = -0.11;
  scene.add(apron);
  for (const [x, z] of [[-1.12, -0.72], [1.12, -0.72], [-1.12, 0.72], [1.12, 0.72]]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, -FLOOR - 0.06, 0.07), steel);
    leg.position.set(x, (FLOOR - 0.06) / 2, z);
    leg.castShadow = true;
    scene.add(leg);
  }
  // A low bench beside the table holds the crates and the arm, out of the camera's view.
  const bench = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.06, 0.8), std(0x6f747a, 0.85, 0.2));
  bench.position.set(0, -0.03, 1.3);
  bench.receiveShadow = true;
  scene.add(bench);
  const benchBody = new THREE.Mesh(new THREE.BoxGeometry(3.3, -FLOOR - 0.06, 0.7), std(0x3b3f45, 0.8));
  benchBody.position.set(0, (FLOOR - 0.06) / 2, 1.3);
  benchBody.castShadow = benchBody.receiveShadow = true;
  scene.add(benchBody);

  // Crates in the colour they take, dark inside.
  for (const n of NAMES) {
    const [x, z] = BINS[n], g = new THREE.Group(), body = std(COLORS[n], 0.55), inner = std(0x26292d, 0.9);
    const floorIn = new THREE.Mesh(new THREE.BoxGeometry(BIN - 0.04, 0.02, BIN - 0.04), inner);
    floorIn.position.y = 0.01;
    floorIn.receiveShadow = true;
    g.add(floorIn);
    for (const [w, d, dx, dz] of [[BIN, 0.03, 0, -BIN / 2], [BIN, 0.03, 0, BIN / 2], [0.03, BIN, -BIN / 2, 0], [0.03, BIN, BIN / 2, 0]]) {
      const m = new THREE.Mesh(new RoundedBoxGeometry(w, 0.24, d, 2, 0.012), body);
      m.position.set(dx, 0.12, dz);
      m.castShadow = m.receiveShadow = true;
      g.add(m);
    }
    // A handle cut on the front, drawn as a dark slot.
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.035, 0.034), inner);
    slot.position.set(0, 0.18, BIN / 2);
    g.add(slot);
    g.position.set(x, 0, z);
    scene.add(g);
  }

  // ------------------------------------------------------------ the arm
  // An original industrial arm: a pedestal, a turret that turns, two links
  // with round joint housings, a wrist, and a suction cup on bellows.
  const white = std(0xeeede8, 0.38, 0.05), dark = std(0x2a2e33, 0.45, 0.35), accent = std(0xff5a1f, 0.4, 0.05), rubber = std(0x141618, 0.85);
  const arm = new THREE.Group();
  scene.add(arm);
  const add = (m, parent = arm) => { m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };
  const pedestal = add(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.08, 40), dark));
  pedestal.position.set(SHOULDER.x, 0.04, SHOULDER.z);
  const turret = new THREE.Group();
  turret.position.set(SHOULDER.x, 0, SHOULDER.z);
  arm.add(turret);
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, SHOULDER.y - 0.08, 40), white), turret).position.y = 0.08 + (SHOULDER.y - 0.08) / 2 - 0.04;
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.185, 0.03, 40), accent), turret).position.y = 0.1;
  // Joint housings: cylinders across the arm, with a coloured cap on each side.
  function housing(r, w) {
    const g = new THREE.Group();
    add(new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 36), dark), g);
    for (const s of [-1, 1]) add(new THREE.Mesh(new THREE.CylinderGeometry(r * 0.72, r * 0.72, 0.012, 36), accent), g).position.y = s * (w / 2 + 0.006);
    arm.add(g);
    return g;
  }
  const shoulderJ = housing(0.12, 0.26), elbowJ = housing(0.095, 0.21), wristJ = housing(0.07, 0.15);
  // Links: rounded beams, wide at the joint they hang from.
  function beam(len, w0, w1, d) {
    const shape = new THREE.Shape();
    shape.moveTo(-w0 / 2, 0); shape.lineTo(w0 / 2, 0); shape.lineTo(w1 / 2, len); shape.lineTo(-w1 / 2, len); shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 3 });
    g.translate(0, 0, -d / 2);
    return g;
  }
  const link1 = add(new THREE.Mesh(beam(L1, 0.17, 0.13, 0.12), white));
  const link2 = add(new THREE.Mesh(beam(L2, 0.12, 0.09, 0.1), white));
  const tool = new THREE.Group();
  arm.add(tool);
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, TOOL - 0.06, 20), dark), tool).position.y = -(TOOL - 0.06) / 2;
  for (let i = 0; i < 3; i++) add(new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.012, 8, 24), rubber), tool).position.set(0, -(TOOL - 0.06) - 0.012 - i * 0.016, 0), tool.children.at(-1).rotation.x = Math.PI / 2;
  const cup = add(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.045, 0.03, 28), rubber), tool);
  cup.position.y = -TOOL + 0.015;
  const ring = add(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.012, 28), accent), tool);
  ring.position.y = -TOOL + 0.05;
  const UP = new THREE.Vector3(0, 1, 0);
  // A link from a to b, its width across the arm along "across".
  function placeLink(m, a, b, across) {
    const y = b.clone().sub(a).normalize(), x = across.clone(), z = new THREE.Vector3().crossVectors(x, y);
    m.position.copy(a);
    m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(z, y, x.negate()));
  }
  function placeHousing(g, at, across) {
    g.position.copy(at);
    g.quaternion.setFromUnitVectors(UP, across);
  }

  // A pose is the yaw of the base, the angle of the upper arm and the angle
  // of the forearm, both from the horizontal.
  function solve(tip) {
    const w = tip.clone().add(new THREE.Vector3(0, TOOL, 0));
    const dx = w.x - SHOULDER.x, dz = w.z - SHOULDER.z, r = Math.hypot(dx, dz), h = w.y - SHOULDER.y;
    const D = Math.min(Math.hypot(r, h), L1 + L2 - 1e-3);
    const a = Math.atan2(h, r) + Math.acos((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D));
    const er = L1 * Math.cos(a), eh = L1 * Math.sin(a);
    return { yaw: Math.atan2(dz, dx), a, b: Math.atan2(h - eh, r - er) };
  }
  function points(p) {
    const d = new THREE.Vector3(Math.cos(p.yaw), 0, Math.sin(p.yaw));
    const e = SHOULDER.clone().addScaledVector(d, L1 * Math.cos(p.a)).add(new THREE.Vector3(0, L1 * Math.sin(p.a), 0));
    const w = e.clone().addScaledVector(d, L2 * Math.cos(p.b)).add(new THREE.Vector3(0, L2 * Math.sin(p.b), 0));
    return { e, w, tip: w.clone().add(new THREE.Vector3(0, -TOOL, 0)) };
  }
  // Rest parked beside the red bin, tool down, where the camera cannot see any of the arm.
  const HOME = solve(new THREE.Vector3(-1.5, 0.7, 1.5));
  let pose = { ...HOME };
  function drawArm() {
    const { e, w, tip } = points(pose);
    const across = new THREE.Vector3(-Math.sin(pose.yaw), 0, Math.cos(pose.yaw));
    turret.rotation.y = -pose.yaw;
    placeHousing(shoulderJ, SHOULDER, across);
    placeHousing(elbowJ, e, across);
    placeHousing(wristJ, w, across);
    placeLink(link1, SHOULDER, e, across);
    placeLink(link2, e, w, across);
    tool.position.copy(w);
    tool.rotation.set(0, -pose.yaw, 0);
    if (held) held.mesh.position.set(tip.x, tip.y - held.h / 2, tip.z);
  }

  // ------------------------------------------------------------ boxes
  let rand = seeded(1);
  // Only for the eye: a box falls into place. Where it ends is set before it
  // falls, so the camera, which looks after it lands, sees the same either way.
  const falling = [];
  function drop(m, y, from) { m.position.y = y + from; falling.push({ m, y, v: 0 }); }
  const boxes = [], binned = [];
  function addBoxes() {
    while (boxes.length < BOXES) {
      const name = NAMES[Math.floor(rand() * NAMES.length)], s = 0.14 + rand() * 0.12;
      let x, z, tries = 0;
      do { x = -0.96 + rand() * 1.92; z = -0.6 + rand() * 1.2; tries++; } while (tries < 50 && boxes.some((b) => Math.hypot(b.x - x, b.z - z) < 0.36));
      const m = new THREE.Mesh(new THREE.BoxGeometry(s, s * 0.8, s), std(COLORS[name], 0.6));
      m.position.set(x, s * 0.4, z);
      m.rotation.y = rand() * Math.PI;
      drop(m, s * 0.4, 0.5 + Math.random() * 0.3);
      m.castShadow = m.receiveShadow = true;
      scene.add(m);
      boxes.push({ name, x, z, s, h: s * 0.8, mesh: m });
    }
  }

  // ------------------------------------------------------------ the camera over the table
  const eye = new THREE.PerspectiveCamera(45, CAM_W / CAM_H, 0.1, 20);
  eye.position.set(0, 2.08, 1.28);
  eye.lookAt(0, 0, 0);
  eye.updateMatrixWorld();
  // The camera, on a post behind it: a body and a lens, pointed at the table.
  const rig = new THREE.Group();
  // It hangs from the ceiling on a rod, so nothing stands between the visitor and the table.
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 4, 12), steel);
  rod.position.set(eye.position.x, eye.position.y + 2, eye.position.z);
  const body = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.11, 0.2, 2, 0.02), dark);
  body.position.copy(eye.position);
  body.quaternion.copy(eye.quaternion);
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.06, 24), rubber);
  lens.position.copy(eye.position).add(new THREE.Vector3(0, 0, -0.12).applyQuaternion(eye.quaternion));
  lens.quaternion.copy(eye.quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2));
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.012, 12, 8), new THREE.MeshBasicMaterial({ color: 0x3a3f44 }));
  led.position.copy(eye.position).add(new THREE.Vector3(0.055, 0.03, -0.1).applyQuaternion(eye.quaternion));
  for (const m of [rod, body, lens]) rig.add(m);
  rig.add(led);
  scene.add(onlyView(rig));
  // What the camera sees, drawn as faint lines while it takes a picture.
  const corners = [[0, 0], [CAM_W, 0], [CAM_W, CAM_H], [0, CAM_H]];
  const fovGeo = new THREE.BufferGeometry();
  const fov = onlyView(new THREE.LineSegments(fovGeo, new THREE.LineBasicMaterial({ color: 0xff5a1f, transparent: true, opacity: 0 })));
  scene.add(fov);
  // Where the model pointed: a ring on the table.
  const mark = onlyView(new THREE.Mesh(new THREE.RingGeometry(0.11, 0.14, 40), new THREE.MeshBasicMaterial({ color: 0xff5a1f, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false })));
  mark.rotation.x = -Math.PI / 2;
  mark.visible = false;
  scene.add(mark);
  // What the model said, drawn in the scene too: a frame around each box it
  // named, with the colour it said. Orange is the one the arm takes.
  const said = onlyView(new THREE.Group());
  scene.add(said);
  const labels = {};
  function label(text, color) {
    const key = text + color;
    if (!labels[key]) {
      const c = document.createElement("canvas");
      c.width = 256; c.height = 96;
      const g = c.getContext("2d");
      g.font = "600 52px ui-monospace, monospace";
      const w = g.measureText(text).width + 36;
      g.fillStyle = color;
      g.beginPath(); g.roundRect((256 - w) / 2, 14, w, 68, 34); g.fill();
      g.fillStyle = color === "#ff5a1f" ? "#fff" : "#1d1d1b";
      g.textAlign = "center"; g.textBaseline = "middle";
      g.fillText(text, 128, 50);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      labels[key] = new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true });
    }
    const sp = new THREE.Sprite(labels[key]);
    sp.scale.set(0.32, 0.12, 1);
    sp.renderOrder = 3;
    return sp;
  }
  function clearSaid() {
    for (const o of [...said.children]) {
      said.remove(o);
      o.traverse((m) => { if (m.isSprite) return; m.geometry?.dispose(); m.material?.dispose(); });
    }
  }
  function showSaid(found) {
    clearSaid();
    found.forEach((f, i) => {
      const color = i === 0 ? "#ff5a1f" : "#f4efe6";
      const [, x0, y0, x1, y1] = f.box;
      const c = tableAt((x0 + x1) / 2, (y0 + y1) / 2);
      const b = boxes.find((q) => Math.hypot(q.x - c.x, q.z - c.z) < q.s * 0.6);
      const mat = new THREE.LineBasicMaterial({ color, depthTest: false, transparent: true });
      let o, top;
      if (b) {
        // A box is there: frame it.
        const pad = 0.035, geo = new THREE.BoxGeometry(b.s + pad, b.h + pad, b.s + pad);
        o = new THREE.LineSegments(new THREE.EdgesGeometry(geo), mat);
        o.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: i === 0 ? 0.22 : 0.12, depthWrite: false })));
        o.position.set(b.x, b.h / 2, b.z);
        o.rotation.y = b.mesh.rotation.y;
        top = new THREE.Vector3(b.x, b.h + 0.13, b.z);
      } else {
        // Nothing there: the box it drew, laid on the table.
        const pts = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => { const p = tableAt(x, y); p.y = 0.006; return p; });
        o = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), mat);
        top = new THREE.Vector3(c.x, 0.12, c.z);
      }
      o.renderOrder = 2;
      said.add(o);
      const sp = label(f.name, color);
      sp.position.copy(top);
      said.add(sp);
      if (i === 0) S.pickFrame = [o, sp];
    });
    said.traverse((m) => m.layers.set(1));
  }
  let flash = 0;
  const target = new THREE.WebGLRenderTarget(CAM_W, CAM_H, { colorSpace: THREE.SRGBColorSpace });
  const pixels = new Uint8Array(CAM_W * CAM_H * 4);
  const shot = document.createElement("canvas");
  shot.width = CAM_W; shot.height = CAM_H;
  const shotCtx = shot.getContext("2d", { willReadFrequently: true });
  const shotData = shotCtx.createImageData(CAM_W, CAM_H);
  const camCtx = cam?.getContext("2d");
  if (cam) { cam.width = CAM_W; cam.height = CAM_H; }
  function takePicture() {
    renderer.setRenderTarget(target);
    renderer.render(scene, eye);
    renderer.setRenderTarget(null);
    flash = 1;
    renderer.readRenderTargetPixels(target, 0, 0, CAM_W, CAM_H, pixels);
    const row = CAM_W * 4;
    for (let y = 0; y < CAM_H; y++) shotData.data.set(pixels.subarray((CAM_H - 1 - y) * row, (CAM_H - y) * row), y * row);
    shotCtx.putImageData(shotData, 0, 0);
    camCtx?.drawImage(shot, 0, 0);
  }
  // The point on the table under a pixel, from the camera's own projection.
  const ray = new THREE.Raycaster(), plane = new THREE.Plane(UP, -0.1);
  function tableAt(px, py) {
    ray.setFromCamera(new THREE.Vector2(px / CAM_W * 2 - 1, 1 - py / CAM_H * 2), eye);
    return ray.ray.intersectPlane(plane, new THREE.Vector3());
  }
  function drawAnswer(found, pick) {
    if (!camCtx) return;
    camCtx.drawImage(shot, 0, 0);
    camCtx.lineWidth = 3;
    camCtx.font = "600 15px ui-monospace, monospace";
    found.forEach((f, i) => {
      const [, x0, y0, x1, y1] = f.box;
      camCtx.strokeStyle = i === pick ? "#ff5a1f" : "#f4efe6";
      camCtx.strokeRect(x0, y0, x1 - x0, y1 - y0);
      camCtx.fillStyle = camCtx.strokeStyle;
      camCtx.fillText(f.name, x0 + 2, Math.max(14, y0 - 5));
    });
  }

  // ------------------------------------------------------------ state
  const S = {
    model: null, replay: null, ri: 0,
    phase: "look", wait: 0, moves: [], held: null, said: null, asking: false,
    message: "", tally: null, answers: [], lastMs: 0,
  };
  let held = null;
  function reset(seed) {
    rand = seeded(seed);
    for (const b of [...boxes, ...binned]) scene.remove(b.mesh);
    boxes.length = binned.length = 0;
    held = null;
    pose = { ...HOME };
    clearSaid();
    addBoxes();
    S.tally = { pictures: 0, answered: 0, picks: 0, right: 0, wrong: 0, empty: 0, none: 0, ms: 0 };
    Object.assign(S, { phase: "look", wait: 0, moves: [], said: null, asking: false, ri: 0 });
    onTally?.(S.tally);
  }
  function play() { S.replay = replay; reset(replay.seed); }
  if (replay) play(); else reset(Math.floor(Math.random() * 1e9));

  // Moves in joint space: the longest joint turn sets the time.
  function moveTo(tip, after) {
    const to = solve(tip);
    S.moves.push({ to, after });
  }
  function stepMoves(dt) {
    const m = S.moves[0];
    if (!m) return false;
    if (!m.from) {
      m.from = { ...pose };
      const turn = Math.max(Math.abs(angle(m.to.yaw - m.from.yaw)), Math.abs(m.to.a - m.from.a), Math.abs(m.to.b - m.from.b));
      m.time = Math.max(0.35, turn / 1.6);
      m.t = 0;
    }
    m.t = Math.min(m.time, m.t + dt);
    const k = m.t / m.time, e = k * k * (3 - 2 * k);
    pose = { yaw: m.from.yaw + angle(m.to.yaw - m.from.yaw) * e, a: m.from.a + (m.to.a - m.from.a) * e, b: m.from.b + (m.to.b - m.from.b) * e };
    if (m.t >= m.time) { S.moves.shift(); m.after?.(); }
    return true;
  }
  const angle = (x) => Math.atan2(Math.sin(x), Math.cos(x));

  // What the model said, made into boxes with a colour each. A box wider or
  // taller than a third of the picture is the table, which it often names as
  // a box when it cannot find that colour.
  function readAnswer(list) {
    return list.map((box) => ({ box, name: NAMES.find((n) => box[0].includes(n)) }))
      .filter((f) => f.name && f.box[3] - f.box[1] < CAM_W / 3 && f.box[4] - f.box[2] < CAM_H / 3);
  }

  function look() {
    clearSaid();
    takePicture();
    S.asking = true;
    S.tally.pictures++;
    if (S.replay) {
      const a = S.replay.answers[S.ri++];
      S.wait = a.ms / 1000;
      S.pendingAnswer = a;
      return;
    }
    const t0 = performance.now();
    S.model.ask(shot, PHRASES).then((list) => {
      const a = { ms: Math.round(performance.now() - t0), list };
      S.answers.push(a);
      S.wait = 0;
      S.pendingAnswer = a;
    }, (e) => { console.error(e); S.message = "The model failed in this browser."; });
    S.wait = Infinity;
  }

  function act(a) {
    S.asking = false;
    S.lastMs = a.ms;
    S.tally.ms += a.ms;
    S.tally.answered++;
    const found = readAnswer(a.list);
    onAnswer?.({ ms: a.ms, found: found.map((f) => ({ name: f.name, x: Math.round((f.box[1] + f.box[3]) / 2), y: Math.round((f.box[2] + f.box[4]) / 2) })), replay: !!S.replay });
    drawAnswer(found, 0);
    showSaid(found);
    if (!found.length) {
      // Nothing it can name: more boxes arrive, so the next picture differs.
      S.tally.none++;
      S.message = "It found no box. A new batch arrives.";
      // The table may already be full: swap the batch, so the next picture differs.
      for (const b of boxes.splice(0)) { scene.remove(b.mesh); b.mesh.geometry.dispose(); }
      addBoxes();
      S.phase = "look";
      S.wait = 1.2;
      onTally?.(S.tally);
      return;
    }
    const f = found[0], c = tableAt((f.box[1] + f.box[3]) / 2, (f.box[2] + f.box[4]) / 2);
    S.said = f.name;
    mark.position.set(c.x, 0.004, c.z);
    mark.visible = true;
    S.message = `It sees ${f.name}. Picking it up.`;
    // Down until the cup touches something: a box under it, or the table.
    const under = boxes.find((b) => Math.hypot(b.x - c.x, b.z - c.z) < b.s * 0.6);
    const top = under ? under.h : 0;
    moveTo(new THREE.Vector3(c.x, 0.45, c.z));
    moveTo(new THREE.Vector3(c.x, top + 0.005, c.z), () => {
      if (!under) { S.tally.empty++; S.message = "Nothing there. It looks again."; mark.visible = false; return; }
      held = under;
      boxes.splice(boxes.indexOf(under), 1);
      for (const o of S.pickFrame || []) said.remove(o);
    });
    moveTo(new THREE.Vector3(c.x, 0.5, c.z), () => {
      if (!held) { goHome(); return; }
      const [bx, bz] = BINS[S.said];
      moveTo(new THREE.Vector3(bx, 0.55, bz));
      moveTo(new THREE.Vector3(bx, 0.32, bz), () => {
        // Into the bin it was told. The box's own colour decides if that was right.
        S.tally.picks++;
        const ok = held.name === S.said;
        if (ok) S.tally.right++; else S.tally.wrong++;
        S.message = ok ? `Into the ${S.said} bin.` : `Into the ${S.said} bin, but the box is ${held.name}.`;
        const n = binned.filter((b) => b.bin === S.said).length;
        const y = held.h / 2 + 0.02 + Math.floor(n / 4) * 0.05, fromY = held.mesh.position.y;
        held.mesh.position.set(bx + ((n % 2) - 0.5) * 0.18, y, bz + ((Math.floor(n / 2) % 2) - 0.5) * 0.18);
        drop(held.mesh, y, fromY - y);
        mark.visible = false;
        held.bin = S.said;
        binned.push(held);
        // A full bin is emptied.
        if (n >= 7) for (const b of binned.filter((x) => x.bin === S.said)) { scene.remove(b.mesh); binned.splice(binned.indexOf(b), 1); }
        held = null;
        onTally?.(S.tally);
        goHome();
      });
    });
  }
  function goHome() {
    S.moves.push({ to: { ...HOME }, after: () => { S.phase = "look"; S.wait = 0.3; if (!boxes.length) { addBoxes(); S.message = "New boxes arrive."; S.wait = 1.2; } } });
    S.phase = "move";
  }

  function step(dt) {
    if (S.phase === "move") { stepMoves(dt); return; }
    if (S.asking) {
      S.wait -= dt;
      if (S.wait <= 0 && S.pendingAnswer) { const a = S.pendingAnswer; S.pendingAnswer = null; S.phase = "move"; act(a); }
      return;
    }
    S.wait -= dt;
    if (S.wait > 0) return;
    if (S.replay && S.ri >= S.replay.answers.length) { reset(S.replay.seed); return; }
    if (!S.replay && !S.model) return;
    // The camera looks only once every box has landed.
    if (falling.length) return;
    look();
  }

  // ------------------------------------------------------------ loop
  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // On a narrow screen keep the width of the cell in view, not its height.
    const keep = 1.5, half = Math.tan(THREE.MathUtils.degToRad(20));
    camera.fov = camera.aspect >= keep ? 40
      : Math.min(75, THREE.MathUtils.radToDeg(2 * Math.atan(half * keep / camera.aspect)));
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(host);
  resize();
  let last = performance.now(), acc = 0, speed = 1;
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.1, (now - last) / 1000);
    acc += dt * speed;
    last = now;
    let n = 0;
    while (acc >= 1 / HZ && n++ < 40) { step(1 / HZ); acc -= 1 / HZ; }
    drawArm();
    for (let i = falling.length - 1; i >= 0; i--) {
      const f = falling[i];
      f.v += 9.8 * dt;
      f.m.position.y -= f.v * dt;
      if (f.m.position.y <= f.y) { f.m.position.y = f.y; falling.splice(i, 1); }
    }
    if (!fovGeo.attributes.position) {
      const pts = [];
      for (const [x, y] of corners) { const p = tableAt(x, y); pts.push(...eye.position.toArray(), p.x, 0.002, p.z); }
      const q = corners.map(([x, y]) => tableAt(x, y));
      for (let k = 0; k < 4; k++) pts.push(q[k].x, 0.002, q[k].z, q[(k + 1) % 4].x, 0.002, q[(k + 1) % 4].z);
      fovGeo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    }
    flash = Math.max(0, flash - dt * 1.2);
    fov.material.opacity = 0.9 * flash;
    fov.visible = flash > 0;
    led.material.color.setHex(S.asking ? 0xff5a1f : 0x3a3f44);
    mark.material.opacity = 0.55 + 0.35 * Math.sin(now / 160);
    controls.update();
    // Seen from above, the rod would cut across the whole view.
    rod.visible = controls.getPolarAngle() > 0.75;
    renderer.render(scene, camera);
    onStat?.(status());
  }
  requestAnimationFrame(loop);

  function status() {
    const parts = [];
    if (S.replay) parts.push("Replay");
    if (S.asking) parts.push(S.replay ? `the model is reading the picture (it took ${(S.pendingAnswer.ms / 1000).toFixed(1)} s)` : "the model is reading the picture");
    else if (S.message) parts.push(S.message);
    else if (!S.replay && !S.model) parts.push("waiting for the model");
    return parts.join(" · ");
  }

  return {
    get tally() { return S.tally; },
    setSpeed(k) { speed = k; },
    get replaying() { return !!S.replay; },
    // Leave the replay: the live model takes over from a fresh table.
    live(model) {
      S.replay = null;
      S.model = model;
      S.answers = [];
      reset(Math.floor(Math.random() * 1e9));
    },
    // For the recording: runs live from a given table and returns the answers.
    async record(model, seed, pictures) {
      S.replay = null;
      S.model = model;
      S.answers = [];
      reset(seed);
      while (S.answers.length < pictures) await new Promise((r) => setTimeout(r, 200));
      // The last answer is kept only once it has been acted on.
      await new Promise((r) => setTimeout(r, 200));
      return { seed, answers: S.answers.slice(0, pictures), tally: { ...S.tally } };
    },
  };
}
