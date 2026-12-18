// Warehouse
// =========
//
// A robot on two legs sorts boxes by colour. Boxes come on one belt. A
// camera over that belt is the only thing that sees them, read by a
// vision-language model, Florence-2: where are a red box, a blue box, a green
// box and a yellow box. The robot takes the box it names in both hands,
// walks it to the second belt and puts it down. Gates on that belt push it
// into the crate of the colour the model said.
//
// Two small neural networks move the robot. One moves the legs: it walks to
// a point and stops there. One moves the arms: it turns the joints until the
// hand is where it should be. Both were trained in Node, by evolution, and
// are shipped as numbers (robot-core.js). Plain code decides the rest: where
// the hands go, when to walk, the turn at each belt, the belts and the gates.
// Nothing checks the colour: a box the model names wrong goes to the wrong crate.
//
// The page starts on a replay: the model's answers, recorded with it on, are
// played back in order. The camera sees only the first belt, and boxes come
// in the same order every time, so the answers and how long each took are
// all that is stored.

import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import RAPIER from "@dimforge/rapier3d-compat";
import * as C from "./robot-core.js";
import recorded from "./robot-replay.json";
import walkTrained from "./robot-walk.json";
import reachTrained from "./robot-reach.json";

export const COLORS = { red: 0xd0352b, blue: 0x2f62c4, green: 0x3c9a46, yellow: 0xe3c12a };
const NAMES = Object.keys(COLORS);
export const PHRASES = NAMES.map((n) => `a ${n} box`).join(". ") + ".";
const CAM_W = 768, CAM_H = 512;
const HZ = C.HZ;
const BELT_Y = 1.0;            // the top of both belts
const BELT_W = 0.52;
const REPLAY_WAIT = 3;            // seconds the replay waits for each answer
const XA = 0.42;               // where the robot stands at the first belt
const XB = 2.32;               // and at the second
const XBL = XB + 0.42;         // the line on the second belt where it puts a box down
const GATES = { red: 0.75, blue: 1.3, green: 1.85, yellow: 2.4 };
const CRATE = 0.44;
const A_END = 0.95, REJECT_Z = 1.38;
const GRIP_OK = 0.03;          // a hand this close to the side of the box holds it

function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 48271) % 2147483647) / 2147483647);
}

export async function start(host, { cam, onStat, onTally, onAnswer, replay = recorded } = {}) {
  if (!replay?.answers?.length) replay = null;
  await RAPIER.init();
  // The body is built the way it was trained.
  Object.assign(C.BODY, walkTrained.body || {});
  const walkG = Float32Array.from(walkTrained.genome), reachG = Float32Array.from(reachTrained.genome);

  // ------------------------------------------------------------ renderer
  const canvas = document.createElement("canvas");
  host.appendChild(canvas);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.9;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9aa0a6);
  scene.fog = new THREE.Fog(0x9aa0a6, 12, 26);
  // Soft reflections from a plain room, so the shell and the steel catch light.
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
  camera.position.set(1.5, 2.5, 4.4);
  const controls = new OrbitControls(camera, canvas);
  controls.target.set(1.35, 0.85, 0.3);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.minDistance = 2.5;
  controls.maxDistance = 14;
  controls.maxPolarAngle = Math.PI * 0.48;
  // The view from the robot's eyes: it moves with the head and looks a little
  // down, at the hands. The wheel or a pinch zooms it.
  const eyesCam = new THREE.PerspectiveCamera(60, 1, 0.05, 100);
  eyesCam.layers.enable(1);
  const view = { mode: "hall", look: new THREE.Vector3(), ready: false };
  canvas.addEventListener("wheel", (e) => {
    if (view.mode !== "eyes") return;
    e.preventDefault();
    eyesCam.fov = THREE.MathUtils.clamp(eyesCam.fov + e.deltaY * 0.04, 20, 90);
    eyesCam.updateProjectionMatrix();
  }, { passive: false });
  const touches = new Map();
  let pinch = 0;
  canvas.addEventListener("pointerdown", (e) => { touches.set(e.pointerId, e); pinch = 0; });
  canvas.addEventListener("pointermove", (e) => {
    if (!touches.has(e.pointerId)) return;
    touches.set(e.pointerId, e);
    if (view.mode !== "eyes" || touches.size !== 2) return;
    const [a, b] = [...touches.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    if (pinch) { eyesCam.fov = THREE.MathUtils.clamp(eyesCam.fov * pinch / d, 20, 90); eyesCam.updateProjectionMatrix(); }
    pinch = d;
  });
  for (const ev of ["pointerup", "pointercancel", "pointerleave"]) canvas.addEventListener(ev, (e) => { touches.delete(e.pointerId); pinch = 0; });
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8478, 1.0));
  // The sun is behind the first belt, so the robot's shadow falls away from it.
  const sun = new THREE.DirectionalLight(0xfff4e6, 1.8);
  sun.position.set(-4, 8, 3);
  sun.target.position.set(1.4, 0, 0.6);
  scene.add(sun.target);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0005;
  sun.shadow.radius = 4;
  Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 });
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xdfe8ff, 0.5);
  fill.position.set(5, 3, 4);
  scene.add(fill);

  const std = (color, roughness = 0.8, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  // The orange of the joints and the lights: it glows a little.
  const accent0 = () => new THREE.MeshStandardMaterial({ color: 0xff5a1f, roughness: 0.35, emissive: 0xff5a1f, emissiveIntensity: 0.35 });
  // Things only the visitor sees, never the camera over the belt: on layer 1.
  const onlyView = (o) => { o.traverse((m) => m.layers.set(1)); return o; };
  camera.layers.enable(1);
  const add = (m, parent = scene) => { m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };
  const UP = new THREE.Vector3(0, 1, 0);

  // ------------------------------------------------------------ the cell
  // A dark grey epoxy floor with saw cuts every two metres, so the white robot stands out on it.
  const floorTex = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d");
    g.fillStyle = "#5b6066"; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1400; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? "255,255,255" : "20,22,25"},0.035)`; g.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 2, 1 + Math.random() * 2); }
    g.fillStyle = "rgba(30,32,35,0.5)"; g.fillRect(0, 0, 256, 2); g.fillRect(0, 0, 2, 256);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(20, 20);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  })();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.55, metalness: 0.05 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  {
    const yellow = std(0xe3b51e, 0.7), black = std(0x1d1f22, 0.7), stripe = 0.12;
    const edge = (x0, z0, x1, z1) => {
      const len = Math.hypot(x1 - x0, z1 - z0), n = Math.round(len / stripe);
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n, m = new THREE.Mesh(new THREE.BoxGeometry(len / n, 0.004, 0.08), i % 2 ? black : yellow);
        m.position.set(x0 + (x1 - x0) * t, 0.002, z0 + (z1 - z0) * t);
        m.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
        m.receiveShadow = true;
        scene.add(onlyView(m));
      }
    };
    const X0 = -0.9, X1 = 4.0, Z0 = -1.5, Z1 = 3.1;
    edge(X0, Z0, X1, Z0); edge(X1, Z0, X1, Z1); edge(X1, Z1, X0, Z1); edge(X0, Z1, X0, Z0);
  }

  const steel = std(0x50555c, 0.45, 0.6), rubberBelt = std(0x2b2e32, 0.9);
  // The hall: a wall behind the cell with a painted band, and pallet racks
  // of stock along it. Only the visitor sees these.
  {
    const hall = new THREE.Group();
    const wall = new THREE.Mesh(new THREE.BoxGeometry(18, 6, 0.2), std(0xb8bcc0, 0.9));
    wall.position.set(1.5, 3, -4.2);
    wall.receiveShadow = true;
    hall.add(wall);
    const band = new THREE.Mesh(new THREE.BoxGeometry(18, 0.5, 0.02), std(0x2f3a45, 0.7));
    band.position.set(1.5, 0.25, -4.09);
    hall.add(band);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(18, 0.06, 0.02), accent0());
    stripe.position.set(1.5, 0.55, -4.09);
    hall.add(stripe);
    for (let x = -7; x <= 10; x += 1.5) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.12, 6, 0.1), std(0xa3a8ad, 0.8));
      rib.position.set(x, 3, -4.06);
      hall.add(rib);
    }
    // Racks: orange beams on blue uprights, cartons on the shelves.
    const upright = std(0x2c4f7a, 0.6, 0.3), beamM = std(0xe0631f, 0.5, 0.2);
    const cartons = [0xb08a5a, 0xa47f50, 0xc29a68, 0x9c7647];
    let r = 7;
    const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);
    for (let bay = 0; bay < 5; bay++) {
      const x0 = -2.4 + bay * 1.9;
      for (const dx of [0, 1.8]) for (const dz of [-3.95, -3.2]) {
        const u = new THREE.Mesh(new THREE.BoxGeometry(0.08, 3.2, 0.08), upright);
        u.position.set(x0 + dx, 1.6, dz);
        u.castShadow = true;
        hall.add(u);
      }
      for (const y of [0.15, 1.2, 2.25]) {
        for (const dz of [-3.95, -3.2]) {
          const b = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.1, 0.06), beamM);
          b.position.set(x0 + 0.9, y, dz);
          hall.add(b);
        }
        for (let k = 0; k < 3; k++) {
          if (rnd() < 0.2) continue;
          const h = 0.35 + rnd() * 0.4, w = 0.45 + rnd() * 0.1;
          const c = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.6), std(cartons[Math.floor(rnd() * 4)], 0.9));
          c.position.set(x0 + 0.3 + k * 0.6, y + 0.05 + h / 2, -3.58);
          c.castShadow = c.receiveShadow = true;
          hall.add(c);
        }
      }
    }
    scene.add(onlyView(hall));
  }
  const white = std(0xeeede8, 0.38, 0.05), dark = std(0x2a2e33, 0.45, 0.35), accent = accent0();

  // A belt along z, its top at BELT_Y, with a moving surface.
  function makeBelt(x, z0, z1) {
    const len = z1 - z0, g = new THREE.Group();
    const c = document.createElement("canvas");
    c.width = 64; c.height = 64;
    const x2 = c.getContext("2d");
    x2.fillStyle = "#2e3135"; x2.fillRect(0, 0, 64, 64);
    x2.fillStyle = "#24272a"; x2.fillRect(0, 0, 64, 10);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, len / 0.16);
    tex.colorSpace = THREE.SRGBColorSpace;
    const surface = new THREE.Mesh(new THREE.BoxGeometry(BELT_W - 0.04, 0.03, len), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }));
    surface.position.set(0, -0.015, 0);
    add(surface, g);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(BELT_W, 0.12, len + 0.06), steel);
    frame.position.y = -0.09;
    add(frame, g);
    for (const s of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.05, len), dark);
      rail.position.set(s * (BELT_W / 2 - 0.01), 0.02, 0);
      add(rail, g);
    }
    for (const z of [-len / 2 + 0.15, len / 2 - 0.15, 0]) {
      for (const s of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, BELT_Y - 0.15, 0.05), steel);
        leg.position.set(s * (BELT_W / 2 - 0.05), -(BELT_Y - 0.15) / 2 - 0.15, z);
        add(leg, g);
      }
    }
    g.position.set(x, BELT_Y, (z0 + z1) / 2);
    scene.add(g);
    return { tex, len };
  }
  const beltA = makeBelt(0, -3.4, A_END);
  // A light tower on the first belt: green while the belt runs, amber while the model reads.
  const tower = new THREE.Group();
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.3, 10), steel), tower).position.y = 0.15;
  const lamps = [0x3ccf5a, 0xffb020, 0xe5372a].map((c, i) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.07, 18), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.1, roughness: 0.3, transparent: true, opacity: 0.9 }));
    m.position.y = 0.34 + (2 - i) * 0.075;
    tower.add(m);
    return m;
  });
  tower.position.set(-BELT_W / 2 - 0.04, BELT_Y, -1.2);
  scene.add(onlyView(tower));
  const beltB = makeBelt(XBL, -0.45, 2.75);

  // A crate on a stand, in the colour it takes, dark inside.
  function makeCrate(x, z, color) {
    const g = new THREE.Group(), body = std(color, 0.55), inner = std(0x26292d, 0.9);
    const floorIn = new THREE.Mesh(new THREE.BoxGeometry(CRATE - 0.04, 0.02, CRATE - 0.04), inner);
    floorIn.position.y = 0.01;
    add(floorIn, g);
    for (const [w, d, dx, dz] of [[CRATE, 0.03, 0, -CRATE / 2], [CRATE, 0.03, 0, CRATE / 2], [0.03, CRATE, -CRATE / 2, 0], [0.03, CRATE, CRATE / 2, 0]]) {
      const m = new THREE.Mesh(new RoundedBoxGeometry(w, 0.24, d, 2, 0.012), body);
      m.position.set(dx, 0.12, dz);
      add(m, g);
    }
    const stand = new THREE.Mesh(new THREE.BoxGeometry(CRATE - 0.06, 0.55, CRATE - 0.06), steel);
    stand.position.y = -0.275;
    add(stand, g);
    g.position.set(x, 0.55, z);
    scene.add(g);
    return g;
  }
  const crates = {};
  for (const n of NAMES) crates[n] = makeCrate(XBL + 0.56, GATES[n], COLORS[n]);
  makeCrate(0, REJECT_Z, 0x8a8f95);

  // The gates: a paddle beside the second belt that pushes a box across it.
  const PUSH_X0 = XBL - BELT_W / 2 - 0.12, PUSH_LEN = BELT_W + 0.12;
  const pushers = {};
  for (const n of NAMES) {
    const g = new THREE.Group();
    add(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.1), dark), g).position.set(-0.08, 0, 0);
    const paddle = add(new THREE.Mesh(new RoundedBoxGeometry(0.03, 0.12, 0.3, 2, 0.01), std(COLORS[n], 0.5)), g);
    const rod = add(new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 10), steel), g);
    rod.rotation.z = Math.PI / 2;
    g.position.set(PUSH_X0, BELT_Y + 0.08, GATES[n]);
    scene.add(g);
    pushers[n] = { g, paddle, rod, out: 0 };
  }

  // ------------------------------------------------------------ the camera over the first belt
  const eye = new THREE.PerspectiveCamera(30, CAM_W / CAM_H, 0.1, 20);
  eye.position.set(0, BELT_Y + 1.3, 0);
  eye.up.set(-1, 0, 0);
  eye.lookAt(0, BELT_Y, 0);
  eye.updateMatrixWorld();
  // It hangs from a gantry over the belt, out of its own view.
  const rig = new THREE.Group();
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.06, BELT_Y + 1.5, 0.06), steel);
    post.position.set(-0.45, (BELT_Y + 1.5) / 2, s * 0.95);
    add(post, rig);
  }
  const beam = add(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 1.96), steel), rig);
  beam.position.set(-0.45, BELT_Y + 1.5, 0);
  const arm1 = add(new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.04, 0.04), steel), rig);
  arm1.position.set(-0.225, BELT_Y + 1.5, 0);
  const body = add(new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.12, 0.12, 3, 0.02), dark), rig);
  body.position.set(0, BELT_Y + 1.4, 0);
  const lens = add(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.04, 20), std(0x111214, 0.3, 0.6)), rig);
  lens.position.set(0, BELT_Y + 1.32, 0);
  const led = add(new THREE.Mesh(new THREE.SphereGeometry(0.014, 12, 8), new THREE.MeshBasicMaterial({ color: 0x3a3f44 })), rig);
  led.position.set(0.085, BELT_Y + 1.42, 0);
  scene.add(onlyView(rig));
  // What the camera sees, drawn on the belt for a moment after each picture.
  const fovGeo = new THREE.BufferGeometry();
  const fov = onlyView(new THREE.LineSegments(fovGeo, new THREE.LineBasicMaterial({ color: 0xff5a1f, transparent: true, opacity: 0 })));
  scene.add(fov);
  const corners = [[0, 0], [CAM_W, 0], [CAM_W, CAM_H], [0, CAM_H]];

  const target = new THREE.WebGLRenderTarget(CAM_W, CAM_H, { colorSpace: THREE.SRGBColorSpace });
  const pixels = new Uint8Array(CAM_W * CAM_H * 4);
  const shot = document.createElement("canvas");
  shot.width = CAM_W; shot.height = CAM_H;
  const shotCtx = shot.getContext("2d", { willReadFrequently: true });
  const shotData = shotCtx.createImageData(CAM_W, CAM_H);
  const camCtx = cam?.getContext("2d");
  if (cam) { cam.width = CAM_W; cam.height = CAM_H; }
  let flash = 0;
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
  // The point under a pixel, from the camera's own projection, at the height of a box's middle.
  const ray = new THREE.Raycaster();
  function beltAt(px, py, y = BELT_Y + 0.1) {
    ray.setFromCamera(new THREE.Vector2(px / CAM_W * 2 - 1, 1 - py / CAM_H * 2), eye);
    return ray.ray.intersectPlane(new THREE.Plane(UP, -y), new THREE.Vector3());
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

  // ------------------------------------------------------------ boxes
  let rand = seeded(1);
  const falling = [];
  // Only for the eye: a box falls into place. Where it ends is set before it falls.
  function drop(m, y) { falling.push({ m, y, v: 0 }); }
  let boxesA = [], boxesB = [], held = null, inCrates = [];
  function newBox(z) {
    const name = NAMES[Math.floor(rand() * NAMES.length)], s = 0.16 + rand() * 0.06;
    const m = new THREE.Mesh(new RoundedBoxGeometry(s, s, s, 2, 0.01), std(COLORS[name], 0.6));
    const b = { name, s, x: (rand() - 0.5) * 0.08, z, rot: (rand() - 0.5) * 0.3, mesh: m, pass: false, seen: false };
    m.position.set(b.x, BELT_Y + s / 2, z);
    m.rotation.y = b.rot;
    add(m);
    return b;
  }
  function fillBeltA() {
    let z = boxesA.length ? Math.min(...boxesA.map((b) => b.z)) : 0.4;
    while (z > -2.2) { z -= 0.75 + rand() * 0.45; boxesA.push(newBox(z)); }
  }
  function removeBox(b) { scene.remove(b.mesh); b.mesh.geometry.dispose(); }

  // What the model said, drawn in the scene too: a frame around each box it
  // named, with the colour it said. Orange is the one the robot takes.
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
  const boxUnder = (c) => boxesA.find((b) => !b.pass && Math.hypot(b.x - c.x, b.z - c.z) < b.s * 0.6);
  function showSaid(found) {
    clearSaid();
    found.forEach((f, i) => {
      const color = i === 0 ? "#ff5a1f" : "#f4efe6";
      const [, x0, y0, x1, y1] = f.box;
      const c = beltAt((x0 + x1) / 2, (y0 + y1) / 2);
      const b = boxUnder(c);
      const mat = new THREE.LineBasicMaterial({ color, depthTest: false, transparent: true });
      let o, top;
      if (b) {
        const pad = 0.035, geo = new THREE.BoxGeometry(b.s + pad, b.s + pad, b.s + pad);
        o = new THREE.LineSegments(new THREE.EdgesGeometry(geo), mat);
        o.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: i === 0 ? 0.22 : 0.12, depthWrite: false })));
        o.position.set(b.x, BELT_Y + b.s / 2, b.z);
        o.rotation.y = b.rot;
        top = new THREE.Vector3(b.x, BELT_Y + b.s + 0.13, b.z);
      } else {
        // Nothing there: the box it drew, laid on the belt.
        const pts = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => { const p = beltAt(x, y, BELT_Y + 0.004); return p; });
        o = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), mat);
        top = new THREE.Vector3(c.x, BELT_Y + 0.12, c.z);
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

  // ------------------------------------------------------------ the robot
  // An original humanoid: a smooth white shell over black joints, a glossy
  // dark visor, a thin orange light across it. The visor is no eye: the
  // camera over the belt is all it sees with. The shapes are drawn around the
  // physics bodies, which stay boxes.
  const root = new THREE.Group();      // the legs' physics frame, placed in the world
  scene.add(root);
  const shellMat = new THREE.MeshPhysicalMaterial({ color: 0xf4f4f1, roughness: 0.22, metalness: 0.0, clearcoat: 1, clearcoatRoughness: 0.12 });
  const jointMat = new THREE.MeshPhysicalMaterial({ color: 0x1c1e22, roughness: 0.42, metalness: 0.55, clearcoat: 0.3 });
  const visorMat = new THREE.MeshPhysicalMaterial({ color: 0x07080a, roughness: 0.06, metalness: 0.8, clearcoat: 1, clearcoatRoughness: 0.03 });
  // A smooth part: a sphere stretched to size.
  const blob = (sx, sy, sz, mat, parent, x = 0, y = 0, z = 0) => {
    const m = add(new THREE.Mesh(new THREE.SphereGeometry(1, 32, 22), mat), parent);
    m.scale.set(sx, sy, sz);
    m.position.set(x, y, z);
    return m;
  };
  // A limb that narrows from top to bottom, along y, of length len, centred.
  const limb = (r0, r1, len, mat, parent) => {
    const m = add(new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, len, 24, 1), mat), parent);
    blob(r0, r0 * 0.9, r0, mat, m, 0, len / 2, 0).scale.multiplyScalar(1 / 1);
    blob(r1, r1 * 0.9, r1, mat, m, 0, -len / 2, 0);
    return m;
  };
  const ring = (r, parent, y) => {
    const m = add(new THREE.Mesh(new THREE.TorusGeometry(r, 0.008, 8, 28), accent), parent);
    m.rotation.x = Math.PI / 2;
    m.position.y = y;
    return m;
  };
  const torsoV = new THREE.Group();
  root.add(torsoV);
  // The head is on layer 2: the view from the robot's eyes leaves it out.
  const head = [];
  {
    // Chest wide over a narrow black waist, then the pelvis.
    blob(0.135, 0.165, 0.225, shellMat, torsoV, 0.005, 0.12, 0);
    const waist = add(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.09, 0.16, 28), jointMat), torsoV);
    waist.scale.z = 1.35;
    waist.position.y = -0.07;
    blob(0.115, 0.085, 0.185, shellMat, torsoV, 0, -0.2, 0);
    // A seam down the chest and a battery on the back.
    const seam = add(new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.2, 0.006), jointMat), torsoV);
    seam.position.set(0.137, 0.12, 0);
    blob(0.05, 0.12, 0.13, jointMat, torsoV, -0.12, 0.1, 0);
    // Neck, helmet, visor.
    const neck = add(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.09, 18), jointMat), torsoV);
    neck.position.y = C.TORSO.y + 0.03;
    head.push(neck, blob(0.1, 0.118, 0.092, shellMat, torsoV, -0.005, C.TORSO.y + 0.14, 0),
      blob(0.082, 0.07, 0.083, visorMat, torsoV, 0.032, C.TORSO.y + 0.135, 0));
  }
  const faceBar = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.006, 0.07), new THREE.MeshBasicMaterial({ color: 0xff5a1f }));
  faceBar.position.set(0.112, C.TORSO.y + 0.14, 0);
  torsoV.add(faceBar);
  head.push(faceBar);
  for (const m of head) m.traverse((o) => o.layers.set(2));
  camera.layers.enable(2);
  const legV = [];
  for (let k = 0; k < 2; k++) {
    const upper = new THREE.Group(), lower = new THREE.Group(), foot = new THREE.Group();
    // Thigh: a hip joint, a tapered shell, a knee.
    blob(0.06, 0.06, 0.06, jointMat, upper, 0, C.UPPER.y, 0);
    limb(0.068, 0.05, C.UPPER.y * 2 - 0.12, shellMat, upper);
    blob(0.05, 0.05, 0.05, jointMat, upper, 0, -C.UPPER.y, 0);
    ring(0.052, upper, -C.UPPER.y + 0.04);
    // Shin: a knee cap, a tapered shell, an ankle.
    blob(0.035, 0.045, 0.04, shellMat, lower, 0.045, C.LOWER.y - 0.01, 0);
    limb(0.055, 0.036, C.LOWER.y * 2 - 0.12, shellMat, lower);
    blob(0.035, 0.035, 0.035, jointMat, lower, 0, -C.LOWER.y, 0);
    // Foot: a slim black sole, flat on the ground like the box under it.
    add(new THREE.Mesh(new RoundedBoxGeometry(C.FOOT.x * 2 - 0.04, 0.05, 0.13, 3, 0.02), jointMat), foot).position.y = -0.005;
    const toe = add(new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.02, 0.1), accent), foot);
    toe.position.set(C.FOOT.x - 0.026, 0.0, 0);
    for (const g of [upper, lower, foot]) root.add(g);
    legV.push({ upper, lower, foot });
  }
  // Arms: in the torso's frame, the right one at +z, the left one mirrored.
  const armV = [1, -1].map((side) => {
    const g = new THREE.Group();
    torsoV.add(g);
    const shoulder = blob(0.07, 0.068, 0.07, shellMat, g);
    const elbow = blob(0.04, 0.04, 0.04, jointMat, g);
    const up = add(new THREE.Mesh(new THREE.CapsuleGeometry(0.042, C.ARM.upper - 0.08, 8, 18), shellMat), g);
    const fore = add(new THREE.Mesh(new THREE.CapsuleGeometry(0.036, C.ARM.fore - 0.07, 8, 18), shellMat), g);
    const hand = add(new THREE.Mesh(new RoundedBoxGeometry(0.06, 0.095, 0.03, 3, 0.012), jointMat), g);
    const cuff = add(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 16), jointMat), g);
    return { side, shoulder, elbow, up, fore, hand, cuff, q: [0, 0.1, 0.15] };
  });
  const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), tmpQ = new THREE.Quaternion();
  function between(m, a, b) {
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(UP, tmpA.copy(b).sub(a).normalize());
  }
  const mirror = (v, side) => [v[0], v[1], v[2] * side];
  function drawArms() {
    for (const a of armV) {
      const { e, h } = C.armPoints(a.q);
      const S0 = new THREE.Vector3(...mirror([C.SHOULDER.x, C.SHOULDER.y, C.SHOULDER.z], a.side));
      const E = new THREE.Vector3(...mirror(e, a.side)), H = new THREE.Vector3(...mirror(h, a.side));
      a.shoulder.position.copy(S0);
      a.elbow.position.copy(E);
      between(a.up, S0, E);
      // The forearm ends at the wrist, short of the hand's centre.
      const W = E.clone().lerp(H, C.ARM.fore / (C.ARM.fore + C.ARM.hand));
      between(a.fore, E, W);
      between(a.cuff, W.clone().lerp(E, 0.06), W);
      between(a.hand, W, H);
      a.hand.rotateY(Math.PI / 2);
    }
  }

  // The physics of the legs. The world stays; only the body is made again
  // after a fall.
  const world = C.makeWorld(RAPIER);
  let legs = null;
  function newLegs(x) {
    legs?.remove();
    legs = C.makeLegs(RAPIER, world, walkG, x);
    for (let s = 0; s < 30; s++) { legs.stand(); world.step(); }
  }
  // The robot's place in the world: root turned by yaw, and placed so that
  // the torso sits at (tx, tz).
  const R = { yaw: Math.PI, tx: XA, carrying: false };
  // Only at the start and while it turns: the torso stays where it is, at tx.
  function placeRoot() {
    const p = legs.parts.torso.translation();
    root.rotation.y = R.yaw;
    const c = Math.cos(R.yaw), s = Math.sin(R.yaw);
    root.position.set(R.tx - c * p.x, 0, s * p.x);
    root.updateMatrixWorld();
  }
  function syncBody() {
    const put = (g, b) => { const t = b.translation(), q = b.rotation(); g.position.set(t.x, t.y, t.z); g.quaternion.set(q.x, q.y, q.z, q.w); };
    put(torsoV, legs.parts.torso);
    legs.parts.legs.forEach((l, k) => { put(legV[k].upper, l.upper); put(legV[k].lower, l.lower); put(legV[k].foot, l.foot); });
    torsoV.updateMatrixWorld();
  }
  // The torso's world x, from the physics.
  function torsoWorldX() {
    const p = legs.parts.torso.translation();
    return root.position.x + Math.cos(R.yaw) * p.x;
  }
  // A world point in the frame of the right arm: torso frame, z as is; the
  // left arm reads it mirrored.
  function toTorso(v) { return torsoV.worldToLocal(v.clone()); }

  // ------------------------------------------------------------ the arms' tasks
  // Each target is a function giving, for each hand, a point in the torso's frame.
  // At rest the arms hang beside the body. Going back to rest is plain code.
  const REST_POSE = [0.0, 0.1, 0.15];
  function handErr(a, t) {
    const { h } = C.armPoints(a.q);
    const tt = mirror(t, a.side);
    return Math.hypot(h[0] - tt[0], h[1] - tt[1], h[2] - tt[2]);
  }

  // ------------------------------------------------------------ state
  const S = {
    model: null, replay: null, ri: 0, tally: null, answers: [], lastMs: 0,
    asking: false, pending: null, message: "", tasks: [], busy: 0,
    looked: null, pickFrame: null,
  };
  let thinkStep = 0;
  const think = { goal: 0, fallen: 0, hold: undefined };
  function reset(seed) {
    rand = seeded(seed);
    for (const b of [...boxesA, ...boxesB, ...inCrates]) removeBox(b);
    if (held) removeBox(held);
    boxesA = []; boxesB = []; inCrates = []; held = null; falling.length = 0;
    fillBeltA();
    newLegs(0);
    Object.assign(R, { yaw: Math.PI, tx: XA, carrying: false });
    for (const a of armV) a.q = REST_POSE.slice();
    think.hold = undefined; think.goal = 0; think.fallen = 0;
    clearSaid();
    S.tally = { pictures: 0, answered: 0, picks: 0, right: 0, wrong: 0, empty: 0, missed: 0, none: 0, falls: 0, ms: 0 };
    Object.assign(S, { ri: 0, asking: false, pending: null, message: "", tasks: [], looked: null, beltRun: true, wait: 0 });
    placeRoot(); syncBody(); drawArms();
    onTally?.(S.tally);
  }
  function play() { S.replay = replay; reset(replay.seed); }

  // The belts.
  const BELT_V = 0.45;
  function stepBelts(dt) {
    // The first belt runs until a box reaches the stop, the point under the camera.
    let move = 0;
    if (S.beltRun) {
      move = BELT_V * dt;
      for (const b of boxesA) {
        if (!b.pass && b.z < 0 && b.z + move >= 0) { move = -b.z; S.beltRun = false; }
      }
      for (const b of boxesA) { b.z += move; b.mesh.position.z = b.z; }
      beltA.tex.offset.y -= move / 0.16;
      // Past the end of the belt: into the grey crate.
      for (const b of [...boxesA]) {
        if (b.z > A_END - b.s / 2) {
          boxesA.splice(boxesA.indexOf(b), 1);
          b.mesh.position.set((Math.random() - 0.5) * 0.15, 0.55 + 0.02 + b.s / 2 + 0.6, REJECT_Z + (Math.random() - 0.5) * 0.15);
          drop(b.mesh, 0.57 + b.s / 2);
          inCrates.push(b);
        }
      }
      fillBeltA();
    }
    // The second belt always runs, and each gate pushes the box it was told to.
    const mv = BELT_V * 0.8 * dt;
    beltB.tex.offset.y -= mv / 0.16;
    for (const b of [...boxesB]) {
      const p = pushers[b.said];
      if (b.pushing === undefined) {
        b.z += mv;
        if (b.z >= GATES[b.said]) { b.z = GATES[b.said]; b.pushing = 0; }
      } else {
        b.pushing = Math.min(1, b.pushing + dt * 1.6);
        p.out = b.pushing;
        b.x = Math.max(XBL, PUSH_X0 + p.out * PUSH_LEN + 0.015 + b.s / 2);
        if (b.pushing >= 1) {
          boxesB.splice(boxesB.indexOf(b), 1);
          const crate = crates[b.said].position, n = inCrates.filter((x) => x.crate === b.said).length;
          b.mesh.position.set(crate.x + ((n % 2) - 0.5) * 0.17, crate.y + 0.6, crate.z + ((Math.floor(n / 2) % 2) - 0.5) * 0.17);
          drop(b.mesh, crate.y + 0.02 + b.s / 2 + Math.floor(n / 4) * 0.05);
          b.crate = b.said;
          inCrates.push(b);
          if (b.name === b.said) S.tally.right++; else S.tally.wrong++;
          onTally?.(S.tally);
          // A full crate is emptied.
          if (n >= 7) for (const x of inCrates.filter((x) => x.crate === b.said)) { removeBox(x); inCrates.splice(inCrates.indexOf(x), 1); }
          p.busy = false;
        }
      }
      b.mesh.position.x = b.x; b.mesh.position.z = b.z;
    }
    for (const n of NAMES) {
      const p = pushers[n];
      if (!boxesB.some((b) => b.said === n && b.pushing !== undefined)) p.out = Math.max(0, p.out - dt * 2);
      const ext = p.out * PUSH_LEN;
      p.paddle.position.x = ext;
      p.rod.scale.y = Math.max(0.01, ext + 0.06);
      p.rod.position.x = ext / 2 - 0.03;
    }
  }

  // The robot's tasks, run one after another.
  function arms(targets, { timeout = 2, done } = {}) { S.tasks.push({ kind: "arms", targets, timeout, done }); }
  function then(fn) { S.tasks.push({ kind: "do", fn }); }
  function turn() { S.tasks.push({ kind: "turn" }); }
  function walk(to) { S.tasks.push({ kind: "walk", to }); }
  // Targets are in the torso's frame: the right hand first, then the left.
  const sideTargets = (center, half, dy = 0) => () => {
    const c = toTorso(center);
    return [[c.x, c.y + dy, c.z + half], [c.x, c.y + dy, c.z - half]];
  };
  const carryTargets = (half) => () => [[0.3, C.SHOULDER.y - 0.4, half], [0.3, C.SHOULDER.y - 0.4, -half]];

  function pick(f) {
    const [, x0, y0, x1, y1] = f.box;
    const c = beltAt((x0 + x1) / 2, (y0 + y1) / 2);
    const b = boxUnder(c);
    S.said = f.name;
    S.message = `It sees ${f.name}. Taking it.`;
    // Hands go to the sides of the box the model pointed at.
    const s = b ? b.s : 0.18;
    const centre = b ? new THREE.Vector3(b.x, BELT_Y + b.s / 2, b.z) : new THREE.Vector3(c.x, BELT_Y + 0.09, c.z);
    const open = s / 2 + 0.08, closed = s / 2 + 0.012;
    arms(sideTargets(centre, open, s / 2 + 0.12));
    arms(sideTargets(centre, open));
    let err = Infinity;
    arms(sideTargets(centre, closed), { done: (e) => { err = e; } });
    then(() => {
      if (!b) { S.tally.empty++; S.message = "Nothing there. The belt moves on."; return giveUp(); }
      if (err > GRIP_OK) { S.tally.missed++; S.message = "Its hands missed the box. The belt moves on."; return giveUp(); }
      // Held: the box goes with the hands from here.
      boxesA.splice(boxesA.indexOf(b), 1);
      held = b;
      held.said = f.name;
      for (const o of S.pickFrame || []) said.remove(o);
      legs.setCarry(true);
      onTally?.(S.tally);
      arms(sideTargets(centre, closed, 0.14));
      arms(carryTargets(closed));
      then(() => { S.message = "Carrying it to the second belt."; });
      turn();
      // Facing away: the next box can come under the camera.
      then(() => { S.beltRun = true; });
      walk(XB);
      then(() => place());
    });
  }
  function giveUp() {
    S.tasks.push({ kind: "rest" });
    then(() => { sendOn(); S.atA = true; });
  }
  // The box under the camera goes on, into the grey crate, and the next one comes.
  function sendOn() {
    for (const b of boxesA) if (b.z >= -0.05) b.pass = true;
    S.beltRun = true;
  }
  function place() {
    const b = held, closed = b.s / 2 + 0.012, open = b.s / 2 + 0.08;
    const centre = new THREE.Vector3(XBL, BELT_Y + b.s / 2 + 0.004, 0);
    S.message = `Putting it down for the ${b.said} gate.`;
    arms(sideTargets(centre, closed, 0.1));
    arms(sideTargets(centre, closed));
    then(() => {
      held = null;
      legs.setCarry(false);
      b.x = XBL; b.z = 0;
      b.mesh.position.set(XBL, BELT_Y + b.s / 2, 0);
      b.mesh.rotation.set(0, 0, 0);
      boxesB.push(b);
      S.tally.picks++;
      onTally?.(S.tally);
    });
    arms(sideTargets(centre, open));
    arms(sideTargets(centre, open, 0.12));
    S.tasks.push({ kind: "rest" });
    then(() => { S.message = "Back to the first belt."; });
    turn();
    walk(XA);
    then(() => { S.message = ""; S.atA = true; });
  }

  // The robot is clear of the first belt's picture: away from it, or standing with its arms down.
  const clearOfCamera = () => torsoWorldX() > 1.1 || (S.atA && !S.tasks.length);

  function readAnswer(list) {
    // A box wider or taller than a third of the picture is the belt, which it
    // often names as a box when it cannot find that colour.
    return list.map((box) => ({ box, name: NAMES.find((n) => box[0].includes(n)) }))
      .filter((f) => f.name && f.box[3] - f.box[1] < CAM_W / 3 && f.box[4] - f.box[2] < CAM_H / 3);
  }
  function look() {
    clearSaid();
    takePicture();
    S.asking = true;
    S.tally.pictures++;
    S.looked = boxesA.find((b) => !b.pass && Math.abs(b.z) < 0.01);
    // The replay waits at most REPLAY_WAIT seconds, not the model's real time.
    if (S.replay) { const a = S.replay.answers[S.ri++]; S.pending = { a, wait: Math.min(a.ms / 1000, REPLAY_WAIT) }; return; }
    const t0 = performance.now();
    const p = { a: null, wait: Infinity };
    S.pending = p;
    S.model.ask(shot, PHRASES).then((list) => {
      p.a = { ms: Math.round(performance.now() - t0), list };
      S.answers.push(p.a);
      p.wait = 0;
    }, (e) => { console.error(e); S.message = "The model failed in this browser."; });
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
    S.atA = false;
    if (!found.length) {
      S.tally.none++;
      S.message = "It found no box. The belt moves on.";
      onTally?.(S.tally);
      then(() => { sendOn(); S.atA = true; });
      return;
    }
    pick(found[0]);
  }

  // ------------------------------------------------------------ one step of the world
  function stepTasks(dt) {
    const t = S.tasks[0];
    if (!t) return;
    if (t.kind === "do") { S.tasks.shift(); t.fn(); return; }
    if (t.kind === "rest") {
      const far = armV.some((a) => a.q.some((v, i) => Math.abs(v - REST_POSE[i]) > 0.02));
      if (!far) S.tasks.shift();
      return;
    }
    if (t.kind === "arms") {
      t.time = (t.time || 0) + dt;
      const tg = t.targets();
      const e = Math.max(handErr(armV[0], tg[0]), handErr(armV[1], tg[1]));
      if (e < 0.012 || t.time > t.timeout) { S.tasks.shift(); t.done?.(e); }
      return;
    }
    if (t.kind === "turn") {
      if (t.from === undefined) { t.from = R.yaw; t.time = 0; R.tx = torsoWorldX(); }
      t.time += dt;
      const k = Math.min(1, t.time / 1.4), e = k * k * (3 - 2 * k);
      R.yaw = t.from + Math.PI * e;
      if (k >= 1) { R.yaw = t.from + Math.PI; S.tasks.shift(); }
      placeRoot();
      return;
    }
    if (t.kind === "walk") {
      // The goal is in the legs' own frame: as far ahead as the world point.
      const dir = Math.cos(R.yaw) > 0 ? 1 : -1;
      if (t.goal === undefined) { t.goal = legs.x + (t.to - torsoWorldX()) * dir; t.time = 0; t.still = 0; }
      think.goal = t.goal;
      // The network walks it there, always forward in its own frame. Within
      // 2 cm, or past the point, plain code makes it stand.
      if (legs.x > t.goal - 0.02) S.tasks.shift();
    }
  }
  function armTargets() {
    const t = S.tasks[0];
    if (t?.kind === "arms") return t.targets();
    if (held) return carryTargets(held.s / 2 + 0.012)();
    return null;
  }

  function step(dt) {
    stepBelts(dt);
    // The legs: a fall is counted, and the body stands up again where it fell.
    if (!legs.alive) {
      think.fallen += dt;
      if (think.fallen === dt) { S.tally.falls++; onTally?.(S.tally); S.fallMsg = S.message; S.message = "It fell. It gets back up."; }
      if (think.fallen > 1.2) {
        // It gets up where it fell, but never inside a belt: between the two
        // places where it stands.
        const c = Math.cos(R.yaw), wx = THREE.MathUtils.clamp(torsoWorldX(), XA, XB);
        newLegs((wx - root.position.x) / c);
        think.fallen = 0;
        legs.setCarry(!!held);
        S.message = S.fallMsg;
      }
    } else {
      stepTasks(dt);
    }
    if (S.tasks[0]?.kind === "walk") legs.think(think.goal); else legs.stand();
    world.step();
    legs.check();
    syncBody();
    // The arms: the network turns the joints toward the hands' targets.
    if (thinkStep++ % 2 === 0) {
      const tg = armTargets();
      if (tg) armV.forEach((a, k) => C.reachStep(reachG, a.q, mirror(tg[k], a.side), 2 * dt));
      else for (const a of armV) a.q = a.q.map((v, i) => v + Math.max(-C.TURN * 2 * dt, Math.min(C.TURN * 2 * dt, REST_POSE[i] - v)));
    }
    if (held) {
      drawArms();
      const r = armV[0], l = armV[1];
      tmpA.copy(r.hand.position); tmpB.copy(l.hand.position);
      const mid = tmpA.add(tmpB).multiplyScalar(0.5);
      held.mesh.position.copy(torsoV.localToWorld(mid));
      torsoV.getWorldQuaternion(tmpQ);
      held.mesh.quaternion.copy(tmpQ);
    }

    // The model.
    if (S.asking) {
      S.pending.wait -= dt;
      if (S.pending.wait <= 0 && S.pending.a && S.atA && !S.tasks.length) { const a = S.pending.a; S.pending = null; act(a); }
      return;
    }
    if (S.replay && S.ri >= S.replay.answers.length) { if (S.atA && !S.tasks.length && !held) reset(S.replay.seed); return; }
    if (!S.replay && !S.model) return;
    // A new picture once a box waits under the camera, the robot is clear,
    // and nothing is still falling.
    const waiting = !S.beltRun && boxesA.some((b) => !b.pass && Math.abs(b.z) < 0.01);
    if (waiting && clearOfCamera() && !falling.length && S.looked !== boxesA.find((b) => !b.pass && Math.abs(b.z) < 0.01)) look();
  }
  S.atA = true;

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
    eyesCam.aspect = w / h;
    eyesCam.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(host);
  resize();
  if (replay) play(); else reset(Math.floor(Math.random() * 1e9));

  let last = performance.now(), acc = 0, speed = 1;
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.1, (now - last) / 1000);
    acc += dt * speed;
    last = now;
    let n = 0;
    while (acc >= 1 / HZ && n++ < 12 * speed) { step(1 / HZ); acc -= 1 / HZ; }
    if (n > 12 * speed) acc = 0;
    drawArms();
    for (let i = falling.length - 1; i >= 0; i--) {
      const f = falling[i];
      f.v += 9.8 * dt;
      f.m.position.y -= f.v * dt;
      if (f.m.position.y <= f.y) { f.m.position.y = f.y; falling.splice(i, 1); }
    }
    if (!fovGeo.attributes.position) {
      const pts = [];
      const q = corners.map(([x, y]) => beltAt(x, y, BELT_Y + 0.002));
      for (const p of q) pts.push(...eye.position.toArray(), p.x, p.y, p.z);
      for (let k = 0; k < 4; k++) pts.push(q[k].x, q[k].y, q[k].z, q[(k + 1) % 4].x, q[(k + 1) % 4].y, q[(k + 1) % 4].z);
      fovGeo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    }
    flash = Math.max(0, flash - dt * 1.2);
    fov.material.opacity = 0.9 * flash;
    fov.visible = flash > 0;
    led.material.color.setHex(S.asking ? 0xff5a1f : 0x3a3f44);
    lamps[0].material.emissiveIntensity = S.beltRun ? 1.6 : 0.08;
    lamps[1].material.emissiveIntensity = S.asking ? 1.2 + Math.sin(now / 180) * 0.6 : 0.08;
    lamps[2].material.emissiveIntensity = legs.alive ? 0.08 : 1.8;
    faceBar.material.color.setHex(S.asking ? (Math.sin(now / 180) > 0 ? 0xff5a1f : 0x6b3a26) : 0xff5a1f);
    if (view.mode === "eyes") {
      // From the visor, in the frame of the body, so the sway of a step is
      // kept but not the tilt of the torso.
      const p = torsoV.position;
      const at = root.localToWorld(new THREE.Vector3(p.x + 0.12, p.y + C.TORSO.y + 0.135, p.z));
      const look = root.localToWorld(new THREE.Vector3(p.x + 0.6, p.y + C.TORSO.y - 0.5, p.z));
      const k = view.ready ? 1 - Math.exp(-dt * 10) : 1;
      eyesCam.position.lerp(at, k);
      view.look.lerp(look, k);
      view.ready = true;
      eyesCam.lookAt(view.look);
      renderer.render(scene, eyesCam);
    } else {
      controls.update();
      renderer.render(scene, camera);
    }
    onStat?.(status());
  }
  requestAnimationFrame(loop);

  function status() {
    const parts = [];
    if (S.replay) parts.push("Replay");
    if (S.message) parts.push(S.message);
    if (S.asking) parts.push(S.replay && S.pending?.a ? `the model is reading the picture (it took ${(S.pending.a.ms / 1000).toFixed(1)} s, the replay waits ${REPLAY_WAIT} s)` : "the model is reading the picture");
    else if (!S.message && !S.replay && !S.model) parts.push("waiting for the model");
    return parts.join(" · ");
  }

  return {
    get tally() { return S.tally; },
    setSpeed(k) { speed = k; },
    // "hall": the visitor's camera, turned with a drag. "eyes": the robot's.
    setView(mode) { view.mode = mode; view.ready = false; controls.enabled = mode === "hall"; },
    get replaying() { return !!S.replay; },
    // For the page's panel: what the legs' network read and answered last.
    get legs() { return legs.probe; },
    // Leave the replay: the live model takes over from a fresh belt.
    live(model) {
      S.replay = null;
      S.model = model;
      S.answers = [];
      reset(Math.floor(Math.random() * 1e9));
    },
    // For the recording: runs live from a given belt and returns the answers.
    async record(model, seed, pictures) {
      S.replay = null;
      S.model = model;
      S.answers = [];
      reset(seed);
      while (S.answers.length < pictures) await new Promise((r) => setTimeout(r, 200));
      await new Promise((r) => setTimeout(r, 200));
      return { seed, answers: S.answers.slice(0, pictures), tally: { ...S.tally } };
    },
  };
}
