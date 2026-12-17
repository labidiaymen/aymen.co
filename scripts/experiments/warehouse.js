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
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xd9d6cf);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
  camera.position.set(2.9, 2.6, 3.6);
  const controls = new OrbitControls(camera, canvas);
  controls.target.set(0, 0.2, 0.35);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.minDistance = 2.5;
  controls.maxDistance = 12;
  controls.maxPolarAngle = Math.PI * 0.48;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x777777, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(3, 8, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 });
  scene.add(sun);

  const std = (color, roughness = 0.8, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), std(0xc9c5bc, 1));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.8;
  floor.receiveShadow = true;
  scene.add(floor);
  const table = new THREE.Mesh(new THREE.BoxGeometry(TABLE.w, 0.06, TABLE.d), std(0x8a8f95, 0.9));
  table.position.y = -0.03;
  table.receiveShadow = true;
  scene.add(table);
  for (const [x, z] of [[-1.1, -0.7], [1.1, -0.7], [-1.1, 0.7], [1.1, 0.7]]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.77, 0.06), std(0x5b6067));
    leg.position.set(x, -0.43, z);
    scene.add(leg);
  }
  // A low shelf beside the table holds the bins and the arm, out of the camera's view.
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.06, 0.8), std(0x6f747a, 0.9));
  shelf.position.set(0, -0.03, 1.3);
  shelf.receiveShadow = true;
  scene.add(shelf);

  // Bins: four walls, and a stripe of their colour on the front.
  for (const n of NAMES) {
    const [x, z] = BINS[n], g = new THREE.Group();
    const wall = std(0x3d4248, 0.7);
    for (const [w, d, dx, dz] of [[BIN, 0.03, 0, -BIN / 2], [BIN, 0.03, 0, BIN / 2], [0.03, BIN, -BIN / 2, 0], [0.03, BIN, BIN / 2, 0]]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.24, d), wall);
      m.position.set(dx, 0.12, dz);
      m.castShadow = true;
      g.add(m);
    }
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(BIN + 0.01, 0.06, 0.035), std(COLORS[n], 0.6));
    stripe.position.set(0, 0.17, BIN / 2);
    g.add(stripe);
    g.position.set(x, 0, z);
    scene.add(g);
  }

  // ------------------------------------------------------------ the arm
  // An original shape: a round base, two links, a wrist and a suction cup.
  const armMat = std(0xf2f1ec, 0.45, 0.1), jointMat = std(0x2a2e33, 0.5, 0.2), accent = std(0xff5a1f, 0.4);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, SHOULDER.y, 32), jointMat);
  base.position.set(SHOULDER.x, SHOULDER.y / 2, SHOULDER.z);
  const link1 = new THREE.Mesh(new RoundedBoxGeometry(0.13, L1, 0.13, 3, 0.05), armMat);
  const link2 = new THREE.Mesh(new RoundedBoxGeometry(0.11, L2, 0.11, 3, 0.045), armMat);
  const tool = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, TOOL, 16), jointMat);
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.05, 0.04, 20), accent);
  const joints = [0.11, 0.09, 0.07].map((r) => new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), jointMat));
  for (const m of [base, link1, link2, tool, cup, ...joints]) { m.castShadow = true; scene.add(m); }
  const UP = new THREE.Vector3(0, 1, 0);
  function placeLink(m, a, b) {
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(UP, b.clone().sub(a).normalize());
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
  // Rest low behind the shelf, where the camera cannot see any of the arm.
  const HOME = solve(new THREE.Vector3(0, 0.3, 2.1));
  let pose = { ...HOME };
  function drawArm() {
    const { e, w, tip } = points(pose);
    placeLink(link1, SHOULDER, e);
    placeLink(link2, e, w);
    placeLink(tool, w, tip);
    cup.position.copy(tip).add(new THREE.Vector3(0, 0.02, 0));
    joints[0].position.copy(SHOULDER);
    joints[1].position.copy(e);
    joints[2].position.copy(w);
    if (held) held.mesh.position.set(tip.x, tip.y - held.h / 2, tip.z);
  }

  // ------------------------------------------------------------ boxes
  let rand = seeded(1);
  const boxes = [], binned = [];
  function addBoxes() {
    while (boxes.length < BOXES) {
      const name = NAMES[Math.floor(rand() * NAMES.length)], s = 0.14 + rand() * 0.12;
      let x, z, tries = 0;
      do { x = -0.96 + rand() * 1.92; z = -0.6 + rand() * 1.2; tries++; } while (tries < 50 && boxes.some((b) => Math.hypot(b.x - x, b.z - z) < 0.36));
      const m = new THREE.Mesh(new THREE.BoxGeometry(s, s * 0.8, s), std(COLORS[name], 0.6));
      m.position.set(x, s * 0.4, z);
      m.rotation.y = rand() * Math.PI;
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
  const pole = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.16), jointMat);
  pole.position.copy(eye.position);
  scene.add(pole);
  const target = new THREE.WebGLRenderTarget(CAM_W, CAM_H, { colorSpace: THREE.SRGBColorSpace });
  const pixels = new Uint8Array(CAM_W * CAM_H * 4);
  const shot = document.createElement("canvas");
  shot.width = CAM_W; shot.height = CAM_H;
  const shotCtx = shot.getContext("2d", { willReadFrequently: true });
  const shotData = shotCtx.createImageData(CAM_W, CAM_H);
  const camCtx = cam?.getContext("2d");
  if (cam) { cam.width = CAM_W; cam.height = CAM_H; }
  function takePicture() {
    pole.visible = false;
    renderer.setRenderTarget(target);
    renderer.render(scene, eye);
    renderer.setRenderTarget(null);
    pole.visible = true;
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
    if (!found.length) {
      // Nothing it can name: more boxes arrive, so the next picture differs.
      S.tally.none++;
      S.message = "It found no box. More boxes arrive.";
      addBoxes();
      S.phase = "look";
      S.wait = 0.8;
      onTally?.(S.tally);
      return;
    }
    const f = found[0], c = tableAt((f.box[1] + f.box[3]) / 2, (f.box[2] + f.box[4]) / 2);
    S.said = f.name;
    S.message = `It sees ${f.name}. Picking it up.`;
    // Down until the cup touches something: a box under it, or the table.
    const under = boxes.find((b) => Math.hypot(b.x - c.x, b.z - c.z) < b.s * 0.6);
    const top = under ? under.h : 0;
    moveTo(new THREE.Vector3(c.x, 0.45, c.z));
    moveTo(new THREE.Vector3(c.x, top + 0.005, c.z), () => {
      if (!under) { S.tally.empty++; S.message = "Nothing there. It looks again."; return; }
      held = under;
      boxes.splice(boxes.indexOf(under), 1);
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
        held.mesh.position.set(bx + ((n % 2) - 0.5) * 0.18, held.h / 2 + 0.01 + Math.floor(n / 4) * 0.05, bz + ((Math.floor(n / 2) % 2) - 0.5) * 0.18);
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
    S.moves.push({ to: { ...HOME }, after: () => { if (!boxes.length) addBoxes(); S.phase = "look"; S.wait = 0.3; } });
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
    look();
  }

  // ------------------------------------------------------------ loop
  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(host);
  resize();
  let last = performance.now(), acc = 0;
  function loop(now) {
    requestAnimationFrame(loop);
    acc += Math.min(0.1, (now - last) / 1000);
    last = now;
    while (acc >= 1 / HZ) { step(1 / HZ); acc -= 1 / HZ; }
    drawArm();
    controls.update();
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
