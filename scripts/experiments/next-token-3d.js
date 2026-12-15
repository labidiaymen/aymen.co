// The 3D view of the next-token experiment: one column of bars per step,
// one bar per choice, height by probability. Steps run left to right like
// the sentence, the top choice in front and the others behind it. The word
// the model wrote is the coloured bar and carries a label, and the camera
// follows the newest step.
//
// Loaded only when the visitor opens the 3D view.

import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

const GAP_X = 1.6, GAP_Z = 1.15, H = 4, W = 0.8;

export function field(host, { k = 6, onPick } = {}) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canvas = document.createElement("canvas");
  canvas.className = "nx-3d-canvas";
  const labels = document.createElement("div");
  labels.className = "nx-3d-labels";
  host.append(canvas, labels);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 400);
  camera.position.set(7, 7, 9);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.maxPolarAngle = Math.PI * 0.47;
  controls.minDistance = 4;
  controls.maxDistance = 60;

  scene.add(new THREE.HemisphereLight(0xffffff, 0x666666, 2.2));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(5, 12, 6);
  scene.add(sun);

  // Bars are one instanced mesh, scaled per instance, with the box's base
  // moved to y = 0 so a scale grows it upward from the floor.
  const geo = new THREE.BoxGeometry(W, 1, W);
  geo.translate(0, 0.5, 0);
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.05 });
  const MAX = 160 * (k + 1);
  const bars = new THREE.InstancedMesh(geo, mat, MAX);
  bars.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  bars.count = 0;
  scene.add(bars);

  const floorMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.5 });
  const floorGeo = new THREE.PlaneGeometry(1, 1);
  floorGeo.rotateX(-Math.PI / 2);
  const floor = new THREE.Mesh(floorGeo, floorMat);
  scene.add(floor);

  const colors = {};
  function readTheme() {
    const cs = getComputedStyle(document.documentElement);
    const c = (v, f) => new THREE.Color((cs.getPropertyValue(v) || f).trim());
    colors.accent = c("--accent", "#0d7377");
    colors.top = c("--text-muted", "#888");
    colors.floor = c("--bg-elevated", "#fff");
    colors.other = colors.top.clone().lerp(colors.floor, 0.45);
    floorMat.color.copy(c("--hairline", "#ccc"));
    paint();
  }

  let steps = [], slots = [], selected = -1, born = [], followZ = 0, userAt = 0;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s3 = new THREE.Vector3();

  // Every bar of a step: its choices, plus the written word when it was not
  // in the top k.
  function rowBars(st) {
    const out = st.top.map((c, r) => ({ c, r, chosen: c.id === st.id }));
    if (st.rank === -1) out.push({ c: { id: st.id, p: st.p ?? 0, text: st.text, end: st.end }, r: st.top.length, chosen: true });
    return out;
  }
  function rebuild() {
    slots = [];
    steps.forEach((st, i) => rowBars(st).forEach((b) => slots.push({ i, ...b })));
    bars.count = Math.min(slots.length, MAX);
    paint();
    layout(performance.now());
    labelsFor();
    const rows = Math.max(1, steps.length);
    floor.scale.set(rows * GAP_X + 1, 1, (k + 1) * GAP_Z + 1);
    floor.position.set(((rows - 1) * GAP_X) / 2, -0.01, -(k * GAP_Z) / 2);
  }
  function paint() {
    if (!colors.accent) return;
    const col = new THREE.Color();
    for (let n = 0; n < bars.count; n++) {
      const b = slots[n];
      if (b.chosen) col.copy(colors.accent);
      else if (b.r === 0) col.copy(colors.top);
      else col.copy(colors.other);
      if (selected >= 0 && b.i !== selected) col.lerp(colors.floor, 0.55);
      bars.setColorAt(n, col);
    }
    if (bars.instanceColor) bars.instanceColor.needsUpdate = true;
  }
  function layout(now) {
    let moving = false;
    for (let n = 0; n < bars.count; n++) {
      const b = slots[n];
      const t0 = born[b.i];
      const grow = reduce || t0 == null ? 1 : Math.min(1, (now - t0) / 450);
      if (grow < 1) moving = true;
      const e = 1 - Math.pow(1 - grow, 3);
      const h = Math.max(0.04, (b.c.p ?? 0) * H) * e;
      v.set(b.i * GAP_X, 0, -b.r * GAP_Z);
      s3.set(1, h, 1);
      m4.compose(v, q, s3);
      bars.setMatrixAt(n, m4);
    }
    bars.instanceMatrix.needsUpdate = true;
    bars.computeBoundingSphere();
    return moving;
  }

  // Labels: the written word over its bar, as HTML so it stays sharp.
  let tags = [];
  function labelsFor() {
    labels.textContent = "";
    tags = steps.map((st, i) => {
      const el = document.createElement("span");
      el.className = "nx-3d-tag" + (st.rank !== 0 ? " off" : "") + (st.branch ? " br" : "");
      el.textContent = st.end ? "end" : st.text.trim() === "" ? (st.text.includes("\n") ? "↵" : "·") : st.text.trim();
      labels.appendChild(el);
      const r = st.rank === -1 ? st.top.length : st.rank;
      return { el, x: i * GAP_X, y: Math.max(0.04, (st.p ?? 0) * H), z: -r * GAP_Z };
    });
  }
  const pv = new THREE.Vector3();
  function placeLabels() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    for (let i = 0; i < tags.length; i++) {
      const t = tags[i];
      const d = camera.position.distanceTo(pv.set(t.x, t.y, t.z));
      pv.set(t.x, t.y + 0.25, t.z).project(camera);
      if (pv.z > 1 || d > (w < 520 ? 26 : 34) || pv.x < -1.1 || pv.x > 1.1 || pv.y < -1.1 || pv.y > 1.1) { t.el.style.opacity = 0; continue; }
      const o = i === selected ? 1 : selected >= 0 ? 0.35 : Math.max(0.25, Math.min(1, 1.6 - d / 20));
      t.el.style.opacity = o;
      t.el.style.transform = `translate(${((pv.x + 1) / 2) * w}px, ${((1 - pv.y) / 2) * h}px) translate(-50%, -100%)`;
      t.el.classList.toggle("sel", i === selected);
    }
  }

  // Taps: a short press without a drag picks the bar under the finger.
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let down = null;
  canvas.addEventListener("pointerdown", (e) => { down = [e.clientX, e.clientY]; userAt = performance.now(); });
  canvas.addEventListener("pointerup", (e) => {
    if (!down) return;
    const moved = Math.hypot(e.clientX - down[0], e.clientY - down[1]);
    down = null;
    if (moved > 6) return;
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObject(bars)[0];
    if (hit && slots[hit.instanceId]) onPick && onPick(slots[hit.instanceId].i);
  });
  controls.addEventListener("start", () => { userAt = performance.now(); });

  const target = new THREE.Vector3();
  function follow(dt) {
    // The camera drifts to the newest row, unless the visitor moved it in
    // the last few seconds.
    if (performance.now() - userAt < 4000) return;
    const x = (selected >= 0 ? selected : Math.max(0, steps.length - 1)) * GAP_X;
    followZ += (x - followZ) * Math.min(1, dt * (reduce ? 20 : 2.5));
    target.set(followZ - (selected >= 0 ? 0 : narrow() ? 1.5 : 4), 0.4, -(k * GAP_Z) / 2);
    const delta = target.clone().sub(controls.target);
    controls.target.add(delta);
    camera.position.add(delta);
  }

  const narrow = () => host.clientWidth < 520;
  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w < 520 ? 55 : 42;
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  const mo = new MutationObserver(readTheme);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

  let last = performance.now(), raf = 0, alive = true;
  function frame(now) {
    if (!alive) return;
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    layout(now);
    follow(dt);
    controls.update();
    renderer.render(scene, camera);
    placeLabels();
    raf = requestAnimationFrame(frame);
  }
  resize();
  readTheme();
  controls.target.set(0, 0.4, -(k * GAP_Z) / 2);
  if (narrow()) camera.position.set(controls.target.x - 1.5, 13, controls.target.z + 11);
  else camera.position.set(controls.target.x - 4, 9.5, controls.target.z + 17);
  raf = requestAnimationFrame(frame);

  return {
    set(all) { steps = all.slice(); born = []; selected = -1; rebuild(); },
    push(st) { steps.push(st); born[steps.length - 1] = performance.now(); rebuild(); },
    select(i) { selected = i; if (i >= 0) userAt = 0; paint(); },
    pause(p) { if (p) { alive = false; cancelAnimationFrame(raf); } else if (!alive) { alive = true; last = performance.now(); raf = requestAnimationFrame(frame); } },
  };
}
