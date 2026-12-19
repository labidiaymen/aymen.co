// City
// ====
//
// A car drives through a small city. Three models share the work, each on
// the part it fits:
//
// - A small neural network drives, 30 times a second: it reads the lidar,
//   the speed and the lane ahead, and answers with steering and speed.
// - A vision model reads the windshield camera and says when a person is in
//   view. The network was trained to slow down when it does.
// - At each crossing, something picks the way: the shortest route, a coin,
//   or a language model that reads where the goal is.
//
// The simulation is in city-core.js, shared with the training. The language
// model and the vision model are in city-models.js, loaded only when asked.
//
// The page starts on a replay: a drive recorded with the vision model on,
// so its boxes show without the download. The simulation is the same code
// and the same random numbers, so only what the vision model found, and when,
// is stored. "record" below makes the recording.

import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import * as C from "./city-core.js";
import trained from "./city-trained.json";
import { makePerson } from "./city-person.js";
import { makeCarMesh, PAINTS } from "./city-car.js";
import { makeNetView } from "./net-view.js";
import recorded from "./city-replay.json";

const WALKERS = 26;
const CAM_W = 480, CAM_H = 270;     // the windshield camera, in pixels
const CAM_FOV = 45;                 // vertical, so about 72 degrees across
const SEEN_HEIGHT = 0.12;           // a person box this tall in the picture, about 16 m away, is near enough to slow for
const CAR_HEIGHT = 0.055;           // a car box this tall, about 30 m away, is a car ahead
const CAR_SIDE = 0.75;              // and its middle this near the centre: within about 29 degrees, as in training
const ASK_AT = 45;                  // metres before the crossing, when the way is asked for
const HOLD_AT = 12;                 // metres before it, the car waits if there is still no answer
const MAX_MOVES = 30;               // a trip longer than this is given up

export const NET = { INPUTS: C.INPUTS, HIDDEN: C.HIDDEN, OUTPUTS: C.OUTPUTS, IN_LABELS: C.IN_LABELS, OUT_LABELS: C.OUT_LABELS, verb: "drives" };

export async function start(host, { onStat, onTally, onTurn, onVision, onLanguageError, onReplay, net, cam, replay = recorded } = {}) {
  const genome = Float32Array.from(trained.genome);
  if (!replay?.events?.length) replay = null;
  // One sequence of random numbers builds the city and dresses the people.
  // The drive has its own, so a replay can start it again from the top.
  const citySeed = replay ? replay.city : (Date.now() % 100000) + 7;
  let rand = C.seededRandom(citySeed);
  const looks = C.seededRandom(citySeed + 1);

  // ------------------------------------------------------------ renderer
  const canvas = document.createElement("canvas");
  host.appendChild(canvas);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const SKY = 0xc4d6e4;
  scene.background = new THREE.Color(SKY);
  scene.fog = new THREE.Fog(SKY, 90, 260);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.5, 600);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.minDistance = 8;
  controls.maxDistance = 180;
  controls.maxPolarAngle = Math.PI * 0.47;

  scene.add(new THREE.HemisphereLight(0xf2f5ff, 0x5a554c, 1.25));
  const sun = new THREE.DirectionalLight(0xfff0da, 2.3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -55, right: 55, top: 55, bottom: -55, near: 10, far: 260 });
  sun.shadow.bias = -0.0004;
  scene.add(sun, sun.target);

  // ------------------------------------------------------------ the city
  const std = (color, roughness = 0.85) => new THREE.MeshStandardMaterial({ color, roughness });
  const SIZE = C.N * C.L;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(SIZE + 400, SIZE + 400), std(0x8d8a7f, 1));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(SIZE / 2, -0.02, SIZE / 2);
  ground.receiveShadow = true;
  scene.add(ground);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(SIZE + 2 * C.RW, SIZE + 2 * C.RW), std(0x3b3e43, 0.95));
  road.rotation.x = -Math.PI / 2;
  road.position.set(SIZE / 2, 0, SIZE / 2);
  road.receiveShadow = true;
  scene.add(road);

  // Thin flat boxes, many at once: lane lines, stop lines, crossings.
  function marks(list, color) {
    const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.02, 1), new THREE.MeshStandardMaterial({ color, roughness: 0.7 }), list.length);
    const o = new THREE.Object3D();
    list.forEach(([x, z, w, d], i) => { o.position.set(x, 0.012, z); o.scale.set(w, 1, d); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
    m.receiveShadow = true;
    scene.add(m);
  }
  const dashes = [], stops = [], zebra = [];
  for (let a = 0; a <= C.N; a++) for (let b = 0; b < C.N; b++) {
    const s0 = b * C.L + C.RW + 9, s1 = (b + 1) * C.L - C.RW - 9;
    for (let s = s0; s < s1; s += 5) { dashes.push([a * C.L, s + 1.25, 0.15, 2.5]); dashes.push([s + 1.25, a * C.L, 2.5, 0.15]); }
  }
  for (let i = 0; i <= C.N; i++) for (let j = 0; j <= C.N; j++) {
    const x = i * C.L, z = j * C.L;
    for (const [dx, dz] of C.DIRS) {
      if (i + dx < 0 || i + dx > C.N || j + dz < 0 || j + dz > C.N) continue;
      // Stripes across the road where people cross, just outside the crossing.
      for (let k = -4; k <= 4; k++) {
        const off = C.RW + 1.6;
        if (dx) zebra.push([x + dx * off, z + k * 1.1, 2.4, 0.55]);
        else zebra.push([x + k * 1.1, z + dz * off, 0.55, 2.4]);
      }
      // The stop line, on the side cars arrive from.
      const off = C.RW + 3.3;
      if (dx) stops.push([x + dx * off, z - dx * C.RW / 2, 0.35, C.RW]);
      else stops.push([x + dz * C.RW / 2, z + dz * off, C.RW, 0.35]);
    }
  }
  marks(dashes, 0xe9e5da);
  marks(stops, 0xe9e5da);
  marks(zebra, 0xdedad0);

  // Blocks: a raised sidewalk, then buildings.
  const walkM = std(0xa7a39a, 0.9), grassM = std(0x6f8a58, 1);
  const towers = [0xb9a68e, 0x8f99a3, 0xcbc3b5, 0x7f8b7c, 0xa58f7a, 0x9ea6ad, 0xd6cfc2];
  const towerMats = towers.map((c) => windowMaterial(c));
  for (const b of C.BLOCKS) {
    const w = b.x1 - b.x0, d = b.y1 - b.y0;
    const slab = new THREE.Mesh(new THREE.BoxGeometry(w, 0.16, d), walkM);
    slab.position.set((b.x0 + b.x1) / 2, 0.08, (b.y0 + b.y1) / 2);
    slab.receiveShadow = true;
    scene.add(slab);
    const inner = C.WALK + 0.6, iw = w - 2 * inner, id = d - 2 * inner;
    if (rand() < 0.15) {
      const park = new THREE.Mesh(new THREE.BoxGeometry(iw, 0.2, id), grassM);
      park.position.set(slab.position.x, 0.1, slab.position.z);
      park.receiveShadow = true;
      scene.add(park);
      continue;
    }
    // Two by two lots, each its own height.
    for (let u = 0; u < 2; u++) for (let v = 0; v < 2; v++) {
      const h = 7 + rand() * 17, bw = iw / 2 - 1, bd = id / 2 - 1;
      const t = new THREE.Mesh(towerGeometry(bw, h, bd), towerMats[Math.floor(rand() * towerMats.length)]);
      t.position.set(b.x0 + inner + (u + 0.5) * iw / 2, h / 2, b.y0 + inner + (v + 0.5) * id / 2);
      t.castShadow = t.receiveShadow = true;
      scene.add(t);
    }
  }

  // A box whose walls repeat the window tile once every 4 by 3.5 metres. The
  // roof samples a corner of the tile, which is plain wall colour.
  function towerGeometry(w, h, d) {
    const g = new THREE.BoxGeometry(w, h, d);
    const uv = g.attributes.uv;
    const spans = [[d, h], [d, h], null, null, [w, h], [w, h]];
    for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) {
      const i = f * 4 + v, s = spans[f];
      if (s) uv.setXY(i, uv.getX(i) * Math.max(1, Math.round(s[0] / 4)), uv.getY(i) * Math.max(1, Math.round(s[1] / 3.5)));
      else uv.setXY(i, 0.02, 0.02);
    }
    return g;
  }

  // Windows, drawn once on a canvas and repeated up the walls.
  function windowMaterial(color) {
    const c = document.createElement("canvas");
    c.width = 64; c.height = 64;
    const g = c.getContext("2d");
    g.fillStyle = "#" + color.toString(16).padStart(6, "0");
    g.fillRect(0, 0, 64, 64);
    g.fillStyle = "rgba(40, 52, 64, 0.55)";
    g.fillRect(12, 14, 40, 30);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 });
  }

  // ------------------------------------------------------------ the car
  // An original shape: a low body, a glass cabin, a sensor on the roof.
  const car3 = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color: 0xff5a1f, roughness: 0.35, metalness: 0.2 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x1b2229, roughness: 0.15, metalness: 0.4 });
  const tyre = std(0x16181a, 0.9);
  const body = new THREE.Mesh(new RoundedBoxGeometry(C.CAR.len, 0.7, C.CAR.wid, 3, 0.22), paint);
  body.position.y = 0.62;
  const cabin = new THREE.Mesh(new RoundedBoxGeometry(2.3, 0.62, 1.66, 3, 0.2), glass);
  cabin.position.set(-0.25, 1.18, 0);
  const lidarPod = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.22, 20), std(0x22262a, 0.4));
  lidarPod.position.set(0.1, 1.6, 0);
  for (const m of [body, cabin, lidarPod]) { m.castShadow = true; car3.add(m); }
  for (const [x, z] of [[1.35, 0.86], [1.35, -0.86], [-1.35, 0.86], [-1.35, -0.86]]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.26, 20), tyre);
    w.rotation.x = Math.PI / 2;
    w.position.set(x, 0.36, z);
    w.castShadow = true;
    car3.add(w);
  }
  scene.add(car3);

  // The lidar rays, from the front of the car.
  const rayGeo = new THREE.BufferGeometry();
  const rayPos = new Float32Array(C.SCAN.length * 6), rayCol = new Float32Array(C.SCAN.length * 6);
  rayGeo.setAttribute("position", new THREE.BufferAttribute(rayPos, 3));
  rayGeo.setAttribute("color", new THREE.BufferAttribute(rayCol, 3));
  const rays3 = new THREE.LineSegments(rayGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9 }));
  rays3.frustumCulled = false;
  scene.add(rays3);

  // The goal: a column of light over a crossing.
  const goal3 = new THREE.Group();
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 60, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xff5a1f, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide }));
  beam.position.y = 30;
  const ring = new THREE.Mesh(new THREE.RingGeometry(3, 3.6, 40), new THREE.MeshBasicMaterial({ color: 0xff5a1f, transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  goal3.add(beam, ring);
  scene.add(goal3);

  // ------------------------------------------------------------ people
  const people = [];
  function addPerson(p) {
    p.mesh = makePerson(looks);
    // Too small to see their shadows from above, and each one is a draw call.
    p.mesh.traverse((o) => { o.castShadow = false; });
    scene.add(p.mesh);
    people.push(p);
    return p;
  }
  // Other cars: stopped in the lane, or coming the other way.
  function addCar(o) {
    o.mesh = makeCarMesh(PAINTS[painted++ % PAINTS.length]);
    o.mesh.castShadow = true;
    scene.add(o.mesh);
  }

  // ------------------------------------------------------------ the windshield camera
  const eye = new THREE.PerspectiveCamera(CAM_FOV, CAM_W / CAM_H, 0.3, 300);
  // The car and its rays are on layer 1, which only the main view draws, so
  // the windshield camera sees the street and not its own bonnet.
  car3.traverse((o) => o.layers.set(1));
  rays3.layers.set(1);
  camera.layers.enable(1);
  sun.shadow.camera.layers.enable(1);
  const target = new THREE.WebGLRenderTarget(CAM_W, CAM_H, { colorSpace: THREE.SRGBColorSpace });
  const pixels = new Uint8Array(CAM_W * CAM_H * 4);
  const shot = document.createElement("canvas");
  shot.width = CAM_W; shot.height = CAM_H;
  const shotCtx = shot.getContext("2d", { willReadFrequently: true });
  const shotData = shotCtx.createImageData(CAM_W, CAM_H);
  const camCtx = cam?.getContext("2d");
  const reading = document.createElement("canvas"), read = document.createElement("canvas");
  reading.width = read.width = CAM_W; reading.height = read.height = CAM_H;
  if (cam) { cam.width = CAM_W; cam.height = CAM_H; }

  function grabCamera() {
    renderer.setRenderTarget(target);
    renderer.render(scene, eye);
    renderer.setRenderTarget(null);
    renderer.readRenderTargetPixels(target, 0, 0, CAM_W, CAM_H, pixels);
    // The pixels come bottom row first.
    const row = CAM_W * 4;
    for (let y = 0; y < CAM_H; y++) shotData.data.set(pixels.subarray((CAM_H - 1 - y) * row, (CAM_H - y) * row), y * row);
    shotCtx.putImageData(shotData, 0, 0);
  }

  // ------------------------------------------------------------ state
  const S = {
    decider: "shortest",
    fast: false,
    vision: null,       // { detect(canvas) -> boxes }, once loaded
    language: null,     // { choose(prompt, options) -> { pick, chances } }, once loaded
    boxes: [], boxesAt: 0, seen: { person: false, car: false }, detecting: false, lastDetectMs: 0,
    pending: null, waiting: false,
    crashes: 0, message: "", messageUntil: 0,
    tally: null,
    step: 0,            // steps since the drive started
    replay: null,       // { events, checks, steps, i }, while a recording plays
    manual: false,      // true while recording: the steps are taken by record(), not by the frames
  };
  function tallyRow() { return { trips: 0, moves: 0, best: 0, turns: 0, closer: 0, chance: 0, gaveUp: 0 }; }

  let route, car, goal, shownGoal, trip, traffic;
  const cars = [];
  let painted = 0;
  const input = new Float32Array(C.INPUTS), out = new Float32Array(C.OUTPUTS), rays = new Float32Array(C.SCAN.length);
  const probe = { input, hidden: new Float32Array(C.HIDDEN), out };

  function randomNode() { return [Math.floor(rand() * (C.N + 1)), Math.floor(rand() * (C.N + 1))]; }
  function newGoal(from) {
    let g;
    do g = randomNode(); while (Math.abs(g[0] - from[0]) + Math.abs(g[1] - from[1]) < 3);
    return g;
  }
  function startTrip() {
    const { node, d } = C.pendingCrossing(route);
    trip = { from: node, d, decider: S.decider, moves: 0, best: C.shortestLength(node, d, goal), crashed: false };
  }
  function place() {
    const node = randomNode();
    let d = Math.floor(rand() * 4);
    for (let k = 0; k < 4; k++) {
      const [dx, dy] = C.DIRS[d];
      if (node[0] + dx >= 0 && node[0] + dx <= C.N && node[1] + dy >= 0 && node[1] + dy <= C.N) break;
      d = (d + 1) % 4;
    }
    route = C.makeRoute(node, d);
    car = C.makeCar(route);
    car.v = 4;
    S.pending = null;
    S.waiting = false;
    for (const o of cars) scene.remove(o.mesh);
    cars.length = 0;
    traffic = C.makeTraffic(rand);
    traffic.t0 = S.step / C.HZ;
  }
  // A new drive from the top, with its own random numbers.
  function reset(seed) {
    rand = C.seededRandom(seed);
    for (const p of people) scene.remove(p.mesh);
    people.length = 0;
    for (let k = 0; k < WALKERS; k++) addPerson(C.makeWalker(rand));
    place();
    goal = newGoal(route.node);
    shownGoal = goal;
    S.tally = { shortest: tallyRow(), coin: tallyRow(), model: tallyRow() };
    startTrip();
    Object.assign(S, { step: 0, crashes: 0, boxes: [], boxesAt: 0, seen: { person: false, car: false } });
    traffic.t0 = 0;
    onTally?.(S.tally);
  }
  function play() {
    S.replay = { ...replay, i: 0 };
    S.decider = "shortest";
    reset(replay.seed);
  }
  if (replay) play();
  else reset(Math.floor(rand() * 1e9));
  camera.position.set(car.x - 28, 80, car.y + 38);
  controls.target.set(car.x, 0, car.y);

  // ------------------------------------------------------------ deciding a way
  // The pick, or for the language model a promise of it.
  function decide() {
    const { node, d } = C.pendingCrossing(route);
    // Arrived: the crossing ahead is the goal. Close the trip and set a new one from here.
    if (node[0] === goal[0] && node[1] === goal[1]) {
      finishTrip(false);
      goal = newGoal(node);
      startTrip();
    } else if (trip.moves >= MAX_MOVES) {
      finishTrip(true);
      goal = newGoal(node);
      startTrip();
    } else if (trip.decider !== S.decider) startTrip(); // a new decider starts a new trip, from here, to the same goal
    const opts = C.options(node, d);
    const rel = C.relative(node, d, goal);
    const who = trip.decider;
    if (who === "model" && S.language) {
      const prompt = C.describeTurn(rel, opts);
      return S.language.choose(prompt, opts).then(({ pick, chances }) => {
        onTurn?.({ prompt, opts, chances, pick, closer: C.closer(rel, pick) });
        return count(who, rel, opts, pick);
      }, (e) => {
        // The model failed: the shortest route takes over, and this trip is not counted.
        console.error(e);
        S.language = null;
        S.decider = "shortest";
        trip.crashed = true;
        onLanguageError?.(e);
        return C.shortestTurn(node, d, goal);
      });
    }
    const pick = who === "shortest" ? C.shortestTurn(node, d, goal) : opts[Math.floor(rand() * opts.length)];
    return count(who, rel, opts, pick);
  }
  function count(who, rel, opts, pick) {
    const row = S.tally[who];
    row.turns++;
    if (C.closer(rel, pick)) row.closer++;
    row.chance += opts.filter((o) => C.closer(rel, o)).length / opts.length;
    trip.moves++;
    onTally?.(S.tally);
    return pick;
  }
  function finishTrip(gaveUp) {
    const row = S.tally[trip.decider];
    if (gaveUp) row.gaveUp++;
    else if (!trip.crashed && trip.best > 0) { row.trips++; row.moves += trip.moves; row.best += trip.best; }
    onTally?.(S.tally);
  }

  // ------------------------------------------------------------ one step of the world
  function step(dt) {
    if (S.replay) playback();
    const left = route.s[route.s.length - 1] - route.s[car.idx];
    if (!S.pending && left < ASK_AT) {
      const r = route, p = decide();
      // A crash can replace the route while the model thinks: the answer is then dropped.
      if (p instanceof Promise) S.pending = p
        .catch((e) => { console.error(e); const o = C.options(route.node, route.d); return o[Math.floor(rand() * o.length)]; })
        .then((pick) => { if (r !== route) return; C.addTurn(route, pick); S.pending = null; S.waiting = false; });
      else C.addTurn(route, p);
    }
    S.waiting = !!S.pending && left < HOLD_AT;

    // Now and then someone steps into the road ahead, without looking, a car
    // stops in the lane, or one comes the other way. Same timing as in training.
    const nPeople = people.length, nCars = cars.length;
    C.spawnTraffic(traffic, S.step / C.HZ - traffic.t0, route, car, people, cars, rand);
    if (people.length > nPeople) addPerson(people.pop());
    for (let n = nCars; n < cars.length; n++) addCar(cars[n]);

    C.sense(car, route, people, S.seen, input, rays, cars);
    C.think(genome, input, out, probe.hidden);
    if (S.waiting) out[1] = -1;
    C.drive(car, out, dt);
    for (const p of people) if (p.mode === "cross" && p.left - p.speed * dt <= 0) scene.remove(p.mesh);
    C.movePeople(people, dt, rand, car);
    const was = cars.slice();
    C.moveCars(cars, dt, car);
    for (const o of was) if (!cars.includes(o)) scene.remove(o.mesh);

    // Lost means far from both lanes: passing puts it in the other one.
    const k = car.idx, own = C.lanePointAt(route, k, 0, 0), other = C.lanePointAt(route, k, 0, 2 * C.LANE);
    const off = Math.min(Math.hypot(own[0] - car.x, own[1] - car.y), Math.hypot(other[0] - car.x, other[1] - car.y));
    const crash = C.hit(car, people, cars) || (off > C.LOST ? "lost" : null);
    if (crash) {
      S.crashes++;
      trip.crashed = true;
      say(({ person: "It hit a person.", car: "It hit a car.", curb: "It hit the curb." }[crash] ?? "It left its lane.") + " Starting again.");
      for (let n = people.length - 1; n >= 0; n--) if (people[n].mode === "cross") { scene.remove(people[n].mesh); people.splice(n, 1); }
      const keepGoal = goal;
      place();
      goal = keepGoal;
      if (route.node[0] === goal[0] && route.node[1] === goal[1]) goal = newGoal(route.node);
      startTrip();
    }
    // The column moves once the car is at the old goal.
    if (shownGoal !== goal) {
      const [gx, gy] = C.nodePos(shownGoal);
      if (Math.hypot(gx - car.x, gy - car.y) < 9 || !routeHas(shownGoal)) shownGoal = goal;
    }
    S.step++;
  }
  const routeHas = (n) => route.nodes.some((m) => m[0] === n[0] && m[1] === n[1]);
  function say(t) { S.message = t; S.messageUntil = performance.now() + 2500; }

  // ------------------------------------------------------------ the replay
  // At the start of each step: what the vision model answered by then, and
  // when it took the next picture. Once a second the car is put back where
  // it was, in case this browser rounds a number differently and the drive
  // drifts from the recording.
  function playback() {
    const R = S.replay;
    if (S.step >= R.steps) { reset(R.seed); R.i = 0; onReplay?.(); }
    const c = R.checks[S.step / 30];
    if (c && S.step % 30 === 0) {
      const [, x, y, h, v] = c;
      if (Math.abs(car.x - x) + Math.abs(car.y - y) + Math.abs(car.h - h) + Math.abs(car.v - v) > 1e-3) { Object.assign(car, { x, y, h, v }); R.snaps = (R.snaps || 0) + 1; }
    }
    let e = R.events[R.i];
    while (e && e.s === S.step) {
      read.getContext("2d").drawImage(reading, 0, 0);
      seeBoxes(unpack(e.b), e.ms);
      e = R.events[++R.i];
    }
    if (e && e.g === S.step) shoot();
  }

  const unpack = (list) => list.map(([label, score, xmin, ymin, xmax, ymax]) => ({ label, score, box: { xmin, ymin, xmax, ymax } }));

  // ------------------------------------------------------------ vision
  function shoot() {
    sync();
    grabCamera();
    // Keep the picture being read, so its boxes are drawn on it and not on a later one.
    reading.getContext("2d").drawImage(shot, 0, 0);
  }
  function seeBoxes(boxes, ms) {
    S.boxes = boxes;
    S.boxesAt = performance.now();
    S.seen = { person: boxes.some(nearPerson), car: boxes.some(carAhead) };
    S.lastDetectMs = ms;
    drawCamera();
    onVision?.({ ms, people: boxes.filter((b) => b.label === "person").length, cars: boxes.filter(isCar).length, seen: S.seen, replay: !!S.replay });
  }

  async function detectLoop() {
    if (!S.vision || S.detecting || S.replay || S.manual) return;
    S.detecting = true;
    const t0 = performance.now();
    // The windshield is drawn only when the model is free to read it.
    shoot();
    let boxes = S.boxes;
    try { boxes = await S.vision.detect(reading); } catch (e) { console.error(e); }
    S.detecting = false;
    // Switched back to the replay while it read: the answer is dropped.
    if (S.replay) return;
    read.getContext("2d").drawImage(reading, 0, 0);
    seeBoxes(boxes, performance.now() - t0);
  }

  const isCar = (b) => b.label === "car" || b.label === "truck" || b.label === "bus";
  const nearPerson = (b) => b.label === "person" && (b.box.ymax - b.box.ymin) / CAM_H >= SEEN_HEIGHT;
  const carAhead = (b) => isCar(b) && (b.box.ymax - b.box.ymin) / CAM_H >= CAR_HEIGHT && Math.abs((b.box.xmin + b.box.xmax) / CAM_W - 1) <= CAR_SIDE;

  function drawCamera() {
    if (!camCtx) return;
    // The last picture the vision model read, with what it found.
    if (!S.boxesAt) return;
    camCtx.drawImage(read, 0, 0);
    camCtx.lineWidth = 2;
    camCtx.font = "600 12px ui-monospace, monospace";
    for (const b of S.boxes) {
      const person = b.label === "person";
      if (!person && !isCar(b)) continue;
      const { xmin, ymin, xmax, ymax } = b.box;
      const near = person ? nearPerson(b) : carAhead(b);
      camCtx.strokeStyle = near ? (person ? "#ff5a1f" : "#5ab4ff") : "#f4efe6";
      camCtx.strokeRect(xmin, ymin, xmax - xmin, ymax - ymin);
      // Far boxes are small and close together: only the near ones get a label.
      if (!near) continue;
      camCtx.fillStyle = camCtx.strokeStyle;
      camCtx.fillText(`${person ? "person" : "car"} ${Math.round(b.score * 100)}%`, xmin + 2, Math.max(12, ymin - 4));
    }
  }

  // ------------------------------------------------------------ drawing
  const netView = net ? makeNetView(net, NET) : null;

  function sync() {
    car3.position.set(car.x, 0, car.y);
    car3.rotation.y = -car.h;
    const fx = car.x + Math.cos(car.h) * C.CAR.len / 2, fy = car.y + Math.sin(car.h) * C.CAR.len / 2;
    C.SCAN.forEach((a, k) => {
      const t = rays[k], dx = Math.cos(car.h + a), dy = Math.sin(car.h + a), i = k * 6;
      rayPos.set([fx, 0.9, fy, fx + dx * t, 0.9, fy + dy * t], i);
      // Near is orange, far is pale.
      const n = 1 - t / C.RANGE;
      const col = [0.75 + 0.25 * n, 0.75 - 0.4 * n, 0.72 - 0.6 * n];
      rayCol.set([...col, ...col], i);
    });
    rayGeo.attributes.position.needsUpdate = true;
    rayGeo.attributes.color.needsUpdate = true;
    for (const p of people) {
      // People far from the car are hidden: the view never reaches them.
      p.mesh.visible = Math.abs(p.x - car.x) < 90 && Math.abs(p.y - car.y) < 90;
      if (!p.mesh.visible) continue;
      p.mesh.position.set(p.x, p.mode === "walk" ? 0.16 : 0, p.y);
      p.mesh.rotation.y = Math.PI / 2 - p.h;
      p.mesh.userData.walk(p.phase, 1);
    }
    for (const o of cars) { o.mesh.position.set(o.x, 0, o.y); o.mesh.rotation.y = -o.h; }
    const [gx, gy] = C.nodePos(shownGoal);
    goal3.position.set(gx, 0, gy);
    // The windshield camera rides behind the glass.
    eye.position.set(car.x + Math.cos(car.h) * 0.4, 1.35, car.y + Math.sin(car.h) * 0.4);
    eye.lookAt(car.x + Math.cos(car.h) * 20, 1.1, car.y + Math.sin(car.h) * 20);
  }

  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(host);
  resize();

  let last = performance.now(), acc = 0, frame = 0;
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += dt * (S.fast ? 4 : 1);
    const before = [car.x, car.y];
    let n = 0;
    if (S.manual) acc = 0;
    while (acc >= 1 / C.HZ && n < 16) { step(1 / C.HZ); acc -= 1 / C.HZ; n++; }
    sync();
    // The view follows the car, and keeps the angle the visitor chose.
    const k = Math.min(1, dt * 2.5);
    const sx = (car.x - controls.target.x) * k, sz = (car.y - controls.target.z) * k;
    if (Math.hypot(car.x - before[0], car.y - before[1]) > 20) { controls.target.set(car.x, 0, car.y); }
    controls.target.x += sx; controls.target.z += sz;
    camera.position.x += sx; camera.position.z += sz;
    controls.update();
    sun.position.set(controls.target.x + 60, 110, controls.target.z + 40);
    sun.target.position.copy(controls.target);
    renderer.render(scene, camera);
    // The camera view, about ten times a second, and the model whenever it is free.
    detectLoop();
    if (netView && frame++ % 3 === 0) netView.draw(genome, probe);
    onStat?.(status());
  }
  requestAnimationFrame(loop);

  function status() {
    if (performance.now() < S.messageUntil) return S.message;
    const kmh = Math.round(car.v * 3.6);
    const parts = [`${kmh} km/h`];
    if (S.replay) parts.unshift("Replay");
    if (S.waiting) parts.push("waiting for the language model");
    else if (S.vision || S.replay) parts.push(S.seen.person ? "person in view: slowing" : S.seen.car ? "car ahead" : "road clear");
    else parts.push("camera off");
    if (car.shift) parts.push("passing");
    parts.push(`${S.crashes} ${S.crashes === 1 ? "crash" : "crashes"}`);
    return parts.join(" · ");
  }

  // Leave the replay and drive on from here, live.
  function live() {
    if (!S.replay) return;
    S.replay = null;
    Object.assign(S, { boxes: [], boxesAt: 0, seen: { person: false, car: false } });
    camCtx?.clearRect(0, 0, CAM_W, CAM_H);
  }

  return {
    live,
    replay() { if (replay) { play(); onVision?.(null); } },
    get replaying() { return !!S.replay; },
    get state() { return { step: S.step, x: car.x, y: car.y, h: car.h, v: car.v, crashes: S.crashes, seen: S.seen, snaps: S.replay?.snaps || 0, pictures: S.replay?.i }; },
    // Drives for this many seconds with the vision model on and returns what
    // it found, and when, in steps of the simulation. The drive pauses while
    // the model reads, and its answer lands as many steps later as the
    // reading took, so the recording keeps the real delay of this processor.
    async record(seconds, seed) {
      S.replay = null;
      S.manual = true;
      S.decider = "shortest";
      reset(seed);
      const events = [], checks = [], total = Math.round(seconds * C.HZ);
      const r4 = (x) => Math.round(x * 1e4) / 1e4;
      let job = null;
      while (S.step < total) {
        if (S.step % 30 === 0) checks.push([S.step, car.x, car.y, car.h, car.v].map(r4));
        if (job && S.step >= job.s) {
          // Rounded as stored, so the replay sees exactly the same boxes.
          const e = { g: job.g, s: job.s, ms: Math.round(job.ms), b: job.boxes.map((b) => [b.label, Math.round(b.score * 100) / 100, ...["xmin", "ymin", "xmax", "ymax"].map((k) => Math.round(b.box[k]))]) };
          events.push(e);
          read.getContext("2d").drawImage(reading, 0, 0);
          seeBoxes(unpack(e.b), e.ms);
          job = null;
        }
        if (!job) {
          shoot();
          const t0 = performance.now();
          const boxes = (await S.vision.detect(reading)).filter((b) => ["person", "car", "truck", "bus"].includes(b.label));
          const ms = performance.now() - t0;
          job = { g: S.step, s: S.step + Math.max(1, Math.round(ms / 1000 * C.HZ)), ms, boxes };
        }
        step(1 / C.HZ);
      }
      S.manual = false;
      return { city: citySeed, seed, steps: total, crashes: S.crashes, events, checks };
    },
    setDecider(name) { live(); S.decider = name; },
    setFast(on) { S.fast = on; },
    setVision(v) { S.vision = v; S.boxes = []; S.boxesAt = 0; S.seen = { person: false, car: false }; },
    setLanguage(l) { S.language = l; },
    get tally() { return S.tally; },
    get detectMs() { return S.lastDetectMs; },
  };
}
