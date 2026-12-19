// Walker
// ======
//
// A body on two legs learns to walk. The physics is Rapier, a 3D engine.
// A small neural network moves the six joints: hips, knees and ankles.
//
// Two ways to watch it:
// - Trained: the network that came out of training in Node, shipped as
//   numbers. It walks from the first second.
// - Learn: the same training, from a random network, in your browser.
//   Each generation tries the network with small random changes, and moves
//   it toward the changes that walked further. The changes are drawn as
//   faint walkers, the network itself in colour.
//
// Training, the network and the evolution are in walk-core.js, shared with
// the script that trained the shipped walker.

import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import RAPIER from "@dimforge/rapier3d-compat";
import * as W from "./walk-core.js";
import trained from "./walker-trained.json";
import { makeNetView } from "./walker-net.js";

const PAIRS = 12;            // in the browser: 25 walkers a generation
const FAST_STEPS = 8;        // physics steps per frame when fast

export async function start(host, { onStat, net } = {}) {
  await RAPIER.init();
  Object.assign(W.TUNE, trained.tune);

  const canvas = document.createElement("canvas");
  host.appendChild(canvas);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.05, 200);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.minDistance = 1.5;
  controls.maxDistance = 12;
  controls.maxPolarAngle = Math.PI * 0.49;
  camera.position.set(1.2, 1.4, 4.2);
  controls.target.set(0, 0.6, 0);

  scene.add(new THREE.HemisphereLight(0xe8eeff, 0x2a2622, 0.9));
  const sun = new THREE.DirectionalLight(0xfff1dc, 2.4);
  sun.position.set(3, 7, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 20 });
  scene.add(sun, sun.target);

  // The floor, with a line every metre and a number every five, so distance reads.
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 120), new THREE.MeshStandardMaterial({ color: 0x3a3d41, roughness: 0.95 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.x = 150;
  floor.receiveShadow = true;
  scene.add(floor);
  const lineM = new THREE.MeshBasicMaterial({ color: 0x5b6066 }), mainM = new THREE.MeshBasicMaterial({ color: 0x8a9096 });
  for (let m = -5; m <= 200; m++) {
    const l = new THREE.Mesh(new THREE.PlaneGeometry(m % 5 === 0 ? 0.035 : 0.015, 80), m % 5 === 0 ? mainM : lineM);
    l.rotation.x = -Math.PI / 2;
    l.position.set(m, 0.002, 0);
    scene.add(l);
    if (m % 5 === 0 && m >= 0) scene.add(label(m + " m", m));
  }
  function label(text, x) {
    const c = document.createElement("canvas"); c.width = 128; c.height = 48;
    const g = c.getContext("2d"); g.fillStyle = "#9aa0a6"; g.font = "500 28px ui-monospace, monospace"; g.textAlign = "center"; g.fillText(text, 64, 34);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.22), new THREE.MeshBasicMaterial({ map: t, transparent: true }));
    s.rotation.x = -Math.PI / 2; s.position.set(x, 0.003, 1.2);
    return s;
  }

  // One set of boxes for each walker. The network is in colour, the
  // changes it is tried with are faint.
  const { TORSO, UPPER, LOWER, FOOT } = W.SIZES;
  const foot = { x: W.TUNE.footX, y: FOOT.y, z: W.TUNE.footZ };
  const sizes = [TORSO, UPPER, LOWER, foot, UPPER, LOWER, foot];
  const geos = sizes.map((s) => new RoundedBoxGeometry(s.x * 2, s.y * 2, s.z * 2, 2, Math.min(s.x, s.y, s.z) * 0.6));
  const solid = [new THREE.MeshStandardMaterial({ color: 0xff5a1f, roughness: 0.45 }), new THREE.MeshStandardMaterial({ color: 0xe9e4da, roughness: 0.6 })];
  const ghostM = new THREE.MeshStandardMaterial({ color: 0xc9c4ba, roughness: 0.8, transparent: true, opacity: 0.16, depthWrite: false });
  function bodyMeshes(main) {
    return geos.map((g, i) => {
      const m = new THREE.Mesh(g, main ? solid[i === 0 ? 0 : 1] : ghostM);
      m.castShadow = main;
      scene.add(m);
      return m;
    });
  }
  let meshes = [];
  function clearMeshes() { for (const set of meshes) for (const m of set) scene.remove(m); meshes = []; }

  let mode = "trained", fast = false, gen = null, es = null, eps = null, generation = 0, best = 0;
  const rand = W.seededRandom(1 + Math.floor(Math.random() * 1e6));
  const trainedGenome = Float32Array.from(trained.genome);
  const netView = net ? makeNetView(net) : null;
  let netGenome = trainedGenome, frameN = 0;

  function begin() {
    gen?.free();
    clearMeshes();
    let genomes;
    if (mode === "trained") genomes = [trainedGenome];
    else {
      if (!es) { es = W.esStart(rand); generation = 0; best = 0; }
      ({ genomes, eps } = W.esPropose(es, rand, PAIRS));
      generation++;
    }
    // The trained walker gets a minute. Training, and so watching it learn, uses 12 s.
    W.TUNE.seconds = mode === "trained" ? 60 : trained.tune.seconds;
    netGenome = genomes[0];
    gen = W.makeGeneration(RAPIER, genomes);
    camera.position.x -= controls.target.x; camera.position.z -= controls.target.z;
    controls.target.x = 0; controls.target.z = 0;
    meshes = genomes.map((_, i) => bodyMeshes(i === 0));
  }

  function finish() {
    if (mode === "learn") {
      const scores = gen.creatures.map((c) => W.esScore(c, 1));
      best = Math.max(best, gen.creatures[0].x);
      W.esUpdate(es, eps, scores);
    }
    begin();
  }

  function report() {
    const c = gen.creatures[0], t = gen.time.toFixed(1);
    const d = Math.max(0, c.x).toFixed(1) + " m";
    if (mode === "trained") onStat?.(c.alive ? "Trained walker · " + d + " in " + t + " s" : "Trained walker fell at " + d);
    else onStat?.("Generation " + generation + " · " + d + " in " + t + " s · best " + best.toFixed(1) + " m");
  }

  const q = new THREE.Quaternion();
  let last = performance.now(), acc = 0;
  function frame() {
    const now = performance.now();
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (gen) {
      if (fast) { for (let i = 0; i < FAST_STEPS && !gen.done; i++) gen.step(); }
      else { acc += dt; while (acc > 1 / W.HZ && !gen.done) { gen.step(); acc -= 1 / W.HZ; } }
      // A trained walker that falls starts again after a moment.
      const c0 = gen.creatures[0];
      if (gen.done || (mode === "trained" && !c0.alive && (c0.fellAt ??= gen.time) < gen.time - 1.2)) finish();
      gen.creatures.forEach((c, n) => c.parts.forEach((b, i) => {
        const p = b.translation(), r = b.rotation();
        meshes[n][i].position.set(p.x, p.y, p.z);
        meshes[n][i].quaternion.copy(q.set(r.x, r.y, r.z, r.w));
      }));
      const p = gen.creatures[0].torso.translation();
      // The camera follows the walker forward and sideways, as it drifts.
      const k = Math.min(1, dt * 3), sx = (p.x - controls.target.x) * k, sz = (p.z - controls.target.z) * k;
      controls.target.x += sx; camera.position.x += sx;
      controls.target.z += sz; camera.position.z += sz;
      sun.position.set(controls.target.x + 3, 7, controls.target.z + 4); sun.target.position.set(controls.target.x, 0, controls.target.z);
      report();
      if (netView && frameN++ % 2 === 0) netView.draw(netGenome, gen.probe);
    }
    controls.update();
    renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  }

  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(host);
  resize();
  begin();
  let raf = requestAnimationFrame(frame);
  document.addEventListener("visibilitychange", () => { if (document.hidden) cancelAnimationFrame(raf); else { last = performance.now(); raf = requestAnimationFrame(frame); } });

  return {
    setMode(m) { mode = m; if (m === "learn") es = null; acc = 0; begin(); },
    setFast(v) { fast = v; },
    trainedFrom: trained.gen,
  };
}
