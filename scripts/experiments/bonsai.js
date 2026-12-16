// Bonsai: a small tree that grows from a fixed set of rules and a seed.
// Every tap draws a new seed, so the same rules grow a different tree.
// The randomness setting scales every random choice in the rules: at zero
// the seed stops mattering and every tree comes out the same.
//
// The whole tree is two draw calls. The wood is one mesh: every branch is a
// tapered tube, and each vertex knows the moment the growing tip reaches it.
// The leaves are one instanced mesh, and each leaf knows when it opens.
// The shaders read the clock, so growing costs nothing on the CPU.

import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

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
  summer: { leaves: ["#355f24", "#4f8530", "#72a53f"], key: "#fff0d8", rim: "#a9c8ff", sky: ["#2b3134", "#0c0e0f"], fall: null },
  autumn: { leaves: ["#9a3118", "#cc6420", "#e39f34"], key: "#ffd2a0", rim: "#ff9b5e", sky: ["#33251c", "#0f0b08"], fall: ["#c4562a", "#e09a3a", "#9a3118"] },
  blossom: { leaves: ["#f1b2c3", "#e483a1", "#fbe0e8"], key: "#fff1f4", rim: "#ffc2d4", sky: ["#32282d", "#0f0c0e"], fall: ["#f4c2cf", "#fbe3e9", "#e68aa5"] },
  winter: { leaves: ["#e8eef3", "#ffffff", "#c9d5de"], key: "#dde8ff", rim: "#8db3ff", sky: ["#222b33", "#090c0f"], fall: ["#ffffff"] },
};

// How fast the tips grow. At this speed a tree takes about three seconds.
const GROW_SPEED = 2.1;
const SOIL_Y = 0.47;
const TABLE_Y = 0.12;
const ROOT = new THREE.Vector3(-0.16, SOIL_Y - 0.02, 0);

// Shared by the wood, the leaves and their shadows, so all of them sway together.
const WIND_GLSL = /* glsl */ `
uniform float uGrow;
uniform float uWind;
vec3 windAt(vec3 p) {
  float h = max(p.y - 0.55, 0.0);
  float k = h * h * 0.02;
  return vec3(sin(uWind * 1.1 + p.y * 1.7 + p.x * 0.8), 0.0, cos(uWind * 0.8 + p.y * 1.3 + p.z * 0.9)) * k;
}`;
const PROJECT_WITH_WIND = /* glsl */ `
vec4 mvPosition = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition.xyz += windAt(mvPosition.xyz);
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`;

// A ring opens when the tip reaches it, then the branch keeps thickening.
const WOOD_GROWTH = /* glsl */ `
float age = uGrow - aArrival;
float open = clamp(age / 0.25, 0.0, 1.0);
float thick = mix(0.45, 1.0, clamp(age / 1.6, 0.0, 1.0));
vec3 transformed = aCenter + (position - aCenter) * open * thick;`;

// A leaf pops open with a small overshoot.
const LEAF_GROWTH = /* glsl */ `
float s = clamp((uGrow - aArrival) / 0.3, 0.0, 1.0);
float x = s - 1.0;
float pop = 1.0 + 2.70158 * x * x * x + 1.70158 * x * x;
vec3 transformed = position * pop;`;

// Light a leaf as part of its clump, not as a flat card.
const LEAF_NORMAL = /* glsl */ `
vec3 transformedNormal = normalMatrix * normalize(aOutward + vec3(0.0, 0.5, 0.0));`;

function patch(material, uniforms, header, chunks) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = header + WIND_GLSL + "\n" + shader.vertexShader;
    for (const [include, code] of Object.entries(chunks)) shader.vertexShader = shader.vertexShader.replace(include, code);
  };
  return material;
}

export function start(host, { onTree, onSeason } = {}) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const debug = location.search.includes("debug");
  const canvas = document.createElement("canvas");
  canvas.className = "bz-canvas";
  host.appendChild(canvas);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: debug });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.22;

  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.minDistance = 2;
  controls.maxDistance = 9;
  controls.maxPolarAngle = Math.PI * 0.53;
  controls.autoRotateSpeed = 0.5;
  const viewFar = { position: new THREE.Vector3(3.7, 1.95, 4.3), target: new THREE.Vector3(0, 1.02, 0) };
  const viewNear = { position: new THREE.Vector3(1.5, 0.85, 2.0), target: new THREE.Vector3(-0.1, 0.72, 0) };
  camera.position.copy(viewFar.position);
  controls.target.copy(viewFar.target);

  // A dark room: one warm spotlight, a cool rim light behind, a little fill.
  const fill = new THREE.HemisphereLight(0xdfe6ff, 0x2a2420, 0.35);
  scene.add(fill);
  const key = new THREE.SpotLight(0xfff0d8, 150, 0, 0.42, 0.75, 2);
  key.position.set(2.4, 6.2, 3.0);
  key.target.position.set(0, 0.8, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.near = 3;
  key.shadow.camera.far = 14;
  key.shadow.bias = -0.0003;
  key.shadow.normalBias = 0.02;
  scene.add(key, key.target);
  const rim = new THREE.DirectionalLight(0xa9c8ff, 1.8);
  rim.position.set(-3, 3.2, -4.5);
  scene.add(rim);

  const uniforms = { uGrow: { value: 0 }, uWind: { value: 0 } };
  const standard = (color, roughness = 0.7, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });

  // ------------------------------------------------------------ the set

  // The floor fades out at the edges, into the page's own background.
  const fade = document.createElement("canvas");
  fade.width = fade.height = 256;
  const fctx = fade.getContext("2d");
  const fgrad = fctx.createRadialGradient(128, 128, 10, 128, 128, 128);
  fgrad.addColorStop(0, "#fff");
  fgrad.addColorStop(0.55, "#888");
  fgrad.addColorStop(1, "#000");
  fctx.fillStyle = fgrad;
  fctx.fillRect(0, 0, 256, 256);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 14),
    new THREE.MeshStandardMaterial({ color: "#3b3936", roughness: 0.95, alphaMap: new THREE.CanvasTexture(fade), transparent: true, depthWrite: false }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const slab = new THREE.Mesh(new RoundedBoxGeometry(2.4, TABLE_Y, 1.45, 3, 0.03), standard("#3a2a20", 0.85));
  slab.position.y = TABLE_Y / 2;
  slab.castShadow = slab.receiveShadow = true;
  scene.add(slab);

  const glaze = new THREE.MeshPhysicalMaterial({ color: "#3a4c5f", roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.18 });
  const pot = new THREE.Mesh(new RoundedBoxGeometry(1.58, 0.3, 1.04, 4, 0.06), glaze);
  pot.position.y = TABLE_Y + 0.04 + 0.15;
  pot.castShadow = pot.receiveShadow = true;
  scene.add(pot);
  for (const [x, z] of [[-0.6, -0.37], [0.6, -0.37], [-0.6, 0.37], [0.6, 0.37]]) {
    const foot = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.06, 0.12, 2, 0.02), glaze);
    foot.position.set(x, TABLE_Y + 0.03, z);
    scene.add(foot);
  }
  const soil = new THREE.Mesh(new THREE.PlaneGeometry(1.46, 0.92), standard("#2e241c", 1));
  soil.rotation.x = -Math.PI / 2;
  soil.position.y = SOIL_Y;
  soil.receiveShadow = true;
  scene.add(soil);

  // Moss and a stone never change, so they use a fixed seed.
  const setRandom = seededRandom(7);
  const mossMaterial = standard("#4a6a2b", 1);
  const mossGeometry = new THREE.IcosahedronGeometry(1, 1);
  const moss = new THREE.InstancedMesh(mossGeometry, mossMaterial, 70);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < 70; i++) {
    const r = 0.025 + setRandom() * 0.04;
    m4.compose(
      new THREE.Vector3(-0.68 + setRandom() * 1.36, SOIL_Y, -0.41 + setRandom() * 0.82),
      new THREE.Quaternion(),
      new THREE.Vector3(r, r * 0.55, r),
    );
    moss.setMatrixAt(i, m4);
    moss.setColorAt(i, new THREE.Color("#4a6a2b").multiplyScalar(0.75 + setRandom() * 0.5));
  }
  moss.receiveShadow = true;
  scene.add(moss);
  const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.13, 0), new THREE.MeshStandardMaterial({ color: "#7d7a73", roughness: 0.9, flatShading: true }));
  stone.position.set(0.47, SOIL_Y + 0.04, 0.2);
  stone.scale.set(1.3, 0.75, 1);
  stone.rotation.set(0.3, 0.8, 0.1);
  stone.castShadow = stone.receiveShadow = true;
  scene.add(stone);

  // ------------------------------------------------------------ materials for the tree

  const woodMaterial = patch(
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }),
    uniforms,
    "attribute vec3 aCenter;\nattribute float aArrival;\n",
    { "#include <begin_vertex>": WOOD_GROWTH, "#include <project_vertex>": PROJECT_WITH_WIND },
  );
  const woodDepth = patch(
    new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }),
    uniforms,
    "attribute vec3 aCenter;\nattribute float aArrival;\n",
    { "#include <begin_vertex>": WOOD_GROWTH, "#include <project_vertex>": PROJECT_WITH_WIND },
  );
  const leafMaterial = patch(
    new THREE.MeshStandardMaterial({ roughness: 0.72 }),
    uniforms,
    "attribute float aArrival;\nattribute vec3 aOutward;\n",
    { "#include <begin_vertex>": LEAF_GROWTH, "#include <project_vertex>": PROJECT_WITH_WIND, "#include <defaultnormal_vertex>": LEAF_NORMAL },
  );
  const leafDepth = patch(
    new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }),
    uniforms,
    "attribute float aArrival;\nattribute vec3 aOutward;\n",
    { "#include <begin_vertex>": LEAF_GROWTH, "#include <project_vertex>": PROJECT_WITH_WIND },
  );

  // One small leaf, with a face on each side so both sides light the same.
  const leafGeometry = (() => {
    const p = [0, 0, 0, 0.016, 0.016, 0.004, 0, 0.042, 0, -0.016, 0.016, -0.004];
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    g.setIndex([0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2]);
    g.computeVertexNormals();
    return g;
  })();

  // ------------------------------------------------------------ the rules

  let season = "summer";
  let seed = 1 + Math.floor(Math.random() * 9999);
  let randomness = 0.5;
  let wood = null;
  let leaves = null;
  let pads = [];
  let leafTone = null;
  let leafShade = null;
  let growEnd = 0;

  function buildTree() {
    const random = seededRandom(seed);
    const jitter = (amount) => (random() * 2 - 1) * randomness * amount;
    const chance = (p) => random() < p * randomness;
    const tubes = [];
    pads = [];

    const tube = (points, r0, r1, start, speed, options = {}) => {
      const curve = new THREE.CatmullRomCurve3(points, false, "centripetal");
      const length = curve.getLength();
      const t = { curve, length, r0, r1, start, duration: length / (speed * GROW_SPEED), ...options };
      tubes.push(t);
      return t;
    };
    const at = (t, u) => t.start + t.duration * u;
    const radiusAt = (t, u) => THREE.MathUtils.lerp(t.r0, t.r1, u);

    // Roots spread over the soil before anything else.
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 + 0.4 + jitter(0.4);
      const d = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
      tube([
        ROOT.clone().add(new THREE.Vector3(0, 0.08, 0)),
        ROOT.clone().addScaledVector(d, 0.16).add(new THREE.Vector3(0, 0.02, 0)),
        ROOT.clone().addScaledVector(d, 0.34 + jitter(0.08)).add(new THREE.Vector3(0, -0.04, 0)),
      ], 0.075, 0.012, 0, 0.55);
    }

    // The trunk climbs in an S, the classic informal upright shape.
    const height = 1.3 + jitter(0.25);
    const phase = jitter(Math.PI);
    const sway = 0.2 + jitter(0.08);
    const trunkPoints = [];
    for (let k = 0; k <= 6; k++) {
      const f = k / 6;
      trunkPoints.push(new THREE.Vector3(
        ROOT.x + Math.sin(f * 4.2 + phase) * sway * (1 - f * 0.35),
        ROOT.y + height * f,
        ROOT.z + Math.sin(f * 3.1 + phase * 0.7) * 0.12,
      ));
    }
    const trunk = tube(trunkPoints, 0.2, 0.05, 0.25, 0.42, { trunk: true });

    // Branches leave the trunk on alternating sides, turning by the golden angle.
    const count = 5 + (chance(0.6) ? 1 : 0) + (chance(0.3) ? 1 : 0);
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < count; i++) {
      const u = 0.3 + (0.58 * i) / (count - 1) + jitter(0.03);
      const base = trunk.curve.getPointAt(u);
      const a = i * 2.4 + jitter(0.7);
      const out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
      const side = new THREE.Vector3().crossVectors(out, up);
      const L = (0.95 - (0.5 * i) / (count - 1)) * (1 + jitter(0.25));
      const wiggle = jitter(0.1);
      const branch = tube([
        base,
        base.clone().addScaledVector(out, L * 0.3).addScaledVector(side, wiggle).add(new THREE.Vector3(0, -0.03, 0)),
        base.clone().addScaledVector(out, L * 0.68).addScaledVector(side, -wiggle).add(new THREE.Vector3(0, -0.02 + jitter(0.06), 0)),
        base.clone().addScaledVector(out, L).add(new THREE.Vector3(0, 0.07, 0)),
      ], radiusAt(trunk, u) * 0.62, 0.02, at(trunk, u), 0.5);
      addPad(branch.curve.getPointAt(1), 0.25 + jitter(0.05), at(branch, 1));

      // Twigs off the branch, each ending in a clump of leaves.
      const twigs = 2 + (chance(0.6) ? 1 : 0);
      for (let k = 0; k < twigs; k++) {
        const f = 0.42 + (0.4 * k) / Math.max(1, twigs - 1) + jitter(0.05);
        const p = branch.curve.getPointAt(f);
        const turn = (k % 2 ? 1 : -1) * (0.75 + jitter(0.3));
        const dir = out.clone().applyAxisAngle(up, turn);
        const len = (0.2 + jitter(0.06)) * (0.7 + L * 0.4);
        const twig = tube([
          p,
          p.clone().addScaledVector(dir, len * 0.55).add(new THREE.Vector3(0, 0.02, 0)),
          p.clone().addScaledVector(dir, len).add(new THREE.Vector3(0, 0.08, 0)),
        ], radiusAt(branch, f) * 0.7, 0.012, at(branch, f), 0.45);
        addPad(twig.curve.getPointAt(1), 0.18 + jitter(0.05), at(twig, 1));
      }
    }
    // The crown at the top.
    const top = trunk.curve.getPointAt(1);
    addPad(top.clone().add(new THREE.Vector3(0, 0.04, 0)), 0.33 + jitter(0.05), at(trunk, 1));
    for (let k = 0; k < 2; k++) {
      const a = k * Math.PI + phase;
      const d = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
      const p = trunk.curve.getPointAt(0.93);
      const t = tube([p, p.clone().addScaledVector(d, 0.14).add(new THREE.Vector3(0, 0.05, 0)), p.clone().addScaledVector(d, 0.26).add(new THREE.Vector3(0, 0.1, 0))], 0.04, 0.012, at(trunk, 0.93), 0.4);
      addPad(t.curve.getPointAt(1), 0.2 + jitter(0.04), at(t, 1));
    }

    replaceWood(tubes);
    replaceLeaves();
    onTree?.({ seed, randomness });
  }

  function addPad(center, radius, start) {
    pads.push({ center: center.clone().add(new THREE.Vector3(0, 0.035, 0)), radius, start });
  }

  // Every branch becomes a tube. Each ring of vertices stores its centre and
  // the time the tip reaches it. The shader keeps a ring folded onto its
  // centre until then, which draws nothing.
  function replaceWood(tubes) {
    const positions = [], centers = [], arrivals = [], normals = [], colors = [], index = [];
    const bark = new THREE.Color("#7d604a");
    const dark = new THREE.Color("#3a2b20");
    const c = new THREE.Color();
    let base = 0;
    for (const t of tubes) {
      const rings = Math.max(6, Math.ceil(t.length * 30));
      const sides = t.trunk ? 16 : t.r0 > 0.06 ? 10 : 6;
      const frames = t.curve.computeFrenetFrames(rings, false);
      for (let i = 0; i <= rings; i++) {
        const u = i / rings;
        const p = t.curve.getPointAt(u);
        let r = THREE.MathUtils.lerp(t.r0, t.r1, Math.pow(u, 0.8));
        if (t.trunk && u < 0.12) r *= 1 + Math.pow(1 - u / 0.12, 2) * 0.7;
        const arrival = t.start + t.duration * u;
        for (let j = 0; j <= sides; j++) {
          const a = (j / sides) * Math.PI * 2;
          const ridge = t.trunk ? Math.sin(a * 6 + u * 9) : Math.sin(a * 3 + u * 14);
          const rr = r * (1 + ridge * (t.trunk ? 0.06 : 0.03));
          const nx = Math.cos(a), ny = Math.sin(a);
          const n = frames.normals[i].clone().multiplyScalar(nx).addScaledVector(frames.binormals[i], ny);
          positions.push(p.x + n.x * rr, p.y + n.y * rr, p.z + n.z * rr);
          centers.push(p.x, p.y, p.z);
          normals.push(n.x, n.y, n.z);
          arrivals.push(arrival);
          c.copy(dark).lerp(bark, 0.55 + 0.45 * (ridge * 0.5 + 0.5));
          colors.push(c.r, c.g, c.b);
        }
      }
      for (let i = 0; i < rings; i++) {
        for (let j = 0; j < sides; j++) {
          const a = base + i * (sides + 1) + j;
          const b = a + sides + 1;
          index.push(a, b, a + 1, b, b + 1, a + 1);
        }
      }
      base += (rings + 1) * (sides + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    g.setAttribute("aCenter", new THREE.Float32BufferAttribute(centers, 3));
    g.setAttribute("aArrival", new THREE.Float32BufferAttribute(arrivals, 1));
    g.setIndex(index);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.2, 0), 2.5);
    if (wood) { scene.remove(wood); wood.geometry.dispose(); }
    wood = new THREE.Mesh(g, woodMaterial);
    wood.customDepthMaterial = woodDepth;
    wood.castShadow = wood.receiveShadow = true;
    wood.frustumCulled = false;
    scene.add(wood);
  }

  // Leaves fill each clump as a flattened dome. They open from the centre out.
  // The scatter uses a fixed seed: it is texture, not shape, so at randomness
  // zero the trees still match leaf for leaf.
  function replaceLeaves() {
    const scatter = seededRandom(99);
    const total = pads.reduce((n, p) => n + Math.round(620 * (p.radius / 0.25) ** 2), 0);
    const arrivals = new Float32Array(total);
    const outward = new Float32Array(total * 3);
    leafTone = new Uint8Array(total);
    leafShade = new Float32Array(total);
    if (leaves) { scene.remove(leaves); leaves.geometry.dispose(); leaves.dispose(); }
    leaves = new THREE.InstancedMesh(leafGeometry, leafMaterial, total);
    const q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3(), d = new THREE.Vector3();
    let n = 0;
    growEnd = 0;
    for (const pad of pads) {
      const count = Math.round(620 * (pad.radius / 0.25) ** 2);
      for (let i = 0; i < count; i++, n++) {
        d.set(scatter() * 2 - 1, scatter() * 2 - 1, scatter() * 2 - 1);
        if (d.lengthSq() < 1e-4) d.set(0, 1, 0);
        d.normalize();
        if (d.y < 0) d.y *= 0.45;
        const depth = 0.55 + 0.45 * Math.sqrt(scatter());
        p.set(d.x * pad.radius * depth, d.y * pad.radius * 0.45 * depth, d.z * pad.radius * depth).add(pad.center);
        e.set(scatter() * Math.PI * 2, scatter() * Math.PI * 2, scatter() * Math.PI * 2);
        s.setScalar(0.75 + scatter() * 0.6);
        m4.compose(p, q.setFromEuler(e), s);
        leaves.setMatrixAt(n, m4);
        arrivals[n] = pad.start + 0.08 + depth * 0.28 + scatter() * 0.18;
        growEnd = Math.max(growEnd, arrivals[n] + 0.3);
        outward[n * 3] = d.x; outward[n * 3 + 1] = d.y * 2.2; outward[n * 3 + 2] = d.z;
        leafTone[n] = Math.floor(scatter() * 3);
        // Leaves inside and underneath the clump sit in shade.
        leafShade[n] = (0.55 + 0.45 * depth) * (0.62 + 0.38 * (d.y * 0.5 + 0.5)) * (0.9 + scatter() * 0.2);
      }
    }
    leaves.geometry = leafGeometry.clone();
    leaves.geometry.setAttribute("aArrival", new THREE.InstancedBufferAttribute(arrivals, 1));
    leaves.geometry.setAttribute("aOutward", new THREE.InstancedBufferAttribute(outward, 3));
    leaves.customDepthMaterial = leafDepth;
    leaves.castShadow = true;
    leaves.receiveShadow = true;
    leaves.frustumCulled = false;
    scene.add(leaves);
    paintLeaves(1);
  }

  // ------------------------------------------------------------ seasons

  let previousSeason = season;
  let seasonBlend = 1;
  const from = new THREE.Color(), to = new THREE.Color();

  function paintLeaves(k) {
    if (!leaves) return;
    const now = SEASONS[season].leaves.map((c) => new THREE.Color(c));
    const before = SEASONS[previousSeason].leaves.map((c) => new THREE.Color(c));
    const e = k * k * (3 - 2 * k);
    for (let i = 0; i < leaves.count; i++) {
      from.copy(before[leafTone[i]]).lerp(to.copy(now[leafTone[i]]), e).multiplyScalar(leafShade[i]);
      leaves.setColorAt(i, from);
    }
    leaves.instanceColor.needsUpdate = true;
    const a = SEASONS[previousSeason], b = SEASONS[season];
    key.color.set(a.key).lerp(to.set(b.key), e);
    rim.color.set(a.rim).lerp(to.set(b.rim), e);
    const top = from.set(a.sky[0]).lerp(to.set(b.sky[0]), e).getStyle();
    const bottom = from.set(a.sky[1]).lerp(to.set(b.sky[1]), e).getStyle();
    host.style.background = `radial-gradient(ellipse 70% 80% at 50% 38%, ${top}, ${bottom})`;
  }

  // Falling leaves, petals or snow.
  const FALLING = 140;
  const fallMaterial = new THREE.MeshStandardMaterial({ roughness: 0.8, side: THREE.DoubleSide });
  const falling = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.04, 0.028), fallMaterial, FALLING);
  falling.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  falling.frustumCulled = false;
  scene.add(falling);
  const fallers = Array.from({ length: FALLING }, () => ({ alive: false, wait: Math.random() * 6, p: new THREE.Vector3(), v: new THREE.Vector3(), spin: new THREE.Euler(), rate: new THREE.Vector3() }));
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  const fq = new THREE.Quaternion(), fs = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < FALLING; i++) falling.setMatrixAt(i, hidden);
  function paintFallers() {
    const palette = SEASONS[season].fall;
    if (!palette) return;
    for (let i = 0; i < FALLING; i++) falling.setColorAt(i, from.set(palette[i % palette.length]));
    falling.instanceColor.needsUpdate = true;
  }

  function stepFallers(dt, time) {
    const snow = season === "winter";
    const active = SEASONS[season].fall && !reduce && pads.length && uniforms.uGrow.value > growEnd;
    for (let i = 0; i < FALLING; i++) {
      const f = fallers[i];
      if (!f.alive) {
        f.wait -= dt;
        if (f.wait > 0 || !active || (!snow && i % 2)) { falling.setMatrixAt(i, hidden); continue; }
        if (snow) {
          f.p.set((Math.random() - 0.5) * 3.2, 2.8 + Math.random() * 0.6, (Math.random() - 0.5) * 2.4);
          f.v.set(0, -0.18 - Math.random() * 0.1, 0);
        } else {
          const pad = pads[Math.floor(Math.random() * pads.length)];
          f.p.copy(pad.center);
          f.p.x += (Math.random() - 0.5) * pad.radius * 1.6;
          f.p.z += (Math.random() - 0.5) * pad.radius * 1.6;
          f.v.set((Math.random() - 0.5) * 0.08, -0.12 - Math.random() * 0.1, (Math.random() - 0.5) * 0.08);
        }
        f.rate.set(Math.random() * 4, Math.random() * 4, Math.random() * 4);
        f.alive = true;
      }
      f.p.addScaledVector(f.v, dt);
      f.p.x += Math.sin(time * 1.3 + i) * 0.12 * dt;
      f.spin.x += f.rate.x * dt; f.spin.y += f.rate.y * dt; f.spin.z += f.rate.z * dt;
      const onSoil = Math.abs(f.p.x) < 0.76 && Math.abs(f.p.z) < 0.48;
      if (f.p.y <= (onSoil ? SOIL_Y + 0.01 : TABLE_Y + 0.01)) { f.alive = false; f.wait = snow ? Math.random() * 2 : 1 + Math.random() * 5; }
      fs.setScalar(snow ? 0.45 : 1);
      m4.compose(f.p, fq.setFromEuler(f.spin), fs);
      falling.setMatrixAt(i, m4);
    }
    falling.instanceMatrix.needsUpdate = true;
  }

  // ------------------------------------------------------------ growth, camera and input

  const clock = new THREE.Clock();
  let growStart = 0;
  let intro = !reduce;
  // Until someone touches it, it runs through the options on its own: a tree
  // grows, turns to the next season, then a new tree grows in that season.
  let demo = !reduce;
  let demoStep = 0;
  let demoAt = 0;
  const DEMO_HOLD = 2.8;
  const ORDER = ["summer", "autumn", "blossom", "winter"];
  function demoTick() {
    const grown = uniforms.uGrow.value > growEnd;
    if (!grown || seasonBlend < 1) { demoAt = clock.elapsedTime; return; }
    if (clock.elapsedTime - demoAt < DEMO_HOLD) return;
    demoAt = clock.elapsedTime;
    if (demoStep++ % 2 === 0) changeSeason(ORDER[(ORDER.indexOf(season) + 1) % ORDER.length]);
    else grow();
  }

  function endDemo() {
    demo = false;
    if (intro) { intro = false; controls.autoRotate = !reduce; }
  }
  function grow(fromScratch = true) {
    seed = 1 + Math.floor(Math.random() * 9999);
    growStart = fromScratch && !reduce ? clock.elapsedTime : -1e3;
    for (const f of fallers) { f.alive = false; f.wait = Math.random() * 3; }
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

  function changeSeason(name) {
    if (!SEASONS[name] || name === season) return;
    previousSeason = season;
    season = name;
    seasonBlend = reduce ? 1 : 0;
    paintLeaves(seasonBlend);
    paintFallers();
    for (const f of fallers) if (!f.alive) f.wait = Math.random() * 2;
    onSeason?.(name);
  }

  const ease = (x) => x * x * (3 - 2 * x);
  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05);
    const time = clock.elapsedTime;
    uniforms.uGrow.value = time - growStart;
    uniforms.uWind.value = reduce ? 0 : time;
    if (demo) demoTick();
    // On first load the camera starts low by the pot and pulls back as the tree grows.
    if (intro) {
      const k = ease(Math.min(1, uniforms.uGrow.value / Math.max(2.5, growEnd)));
      camera.position.lerpVectors(viewNear.position, viewFar.position, k);
      controls.target.lerpVectors(viewNear.target, viewFar.target, k);
      if (k >= 1) { intro = false; controls.autoRotate = true; }
    }
    if (seasonBlend < 1) { seasonBlend = Math.min(1, seasonBlend + dt * 0.9); paintLeaves(seasonBlend); }
    stepFallers(dt, time);
    controls.update();
    renderer.render(scene, camera);
  }

  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w / h < 0.9 ? 47 : 34;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(host);
  resize();

  if (intro) { camera.position.copy(viewNear.position); controls.target.copy(viewNear.target); }
  controls.autoRotate = false;
  growStart = reduce ? -1e3 : 0;
  buildTree();
  paintFallers();
  renderer.setAnimationLoop(frame);

  const api = {
    grow() { endDemo(); grow(); },
    setRandomness(value) {
      endDemo();
      randomness = value;
      growStart = -1e3;
      buildTree();
    },
    setSeason(name) { endDemo(); changeSeason(name); },
  };
  if (debug) window.__bz = { api, camera, renderer, controls, uniforms, step: frame, get pads() { return pads; }, get growEnd() { return growEnd; } };
  return api;
}
