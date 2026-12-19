// A person for the city, built from simple shapes with human proportions,
// so a vision model trained on photos can still tell it is a person.
// Legs and arms hang from joints, so the person can walk.
//
// Each still part is merged into one mesh, coloured per vertex: the body,
// and each moving limb with what it carries. Nine meshes a person, so a
// crowd stays cheap to draw.

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const SKINS = [0xe0b48f, 0xc68f63, 0x8d5a3b, 0xf0c9a5, 0x6b4230];
const HAIR = [0x1c1712, 0x3b2a1e, 0x6a4a2c, 0xb08850, 0x2a2a2a];
const TOPS = [0x2f6fde, 0xc0392b, 0x27ae60, 0xe2e0da, 0x8e44ad, 0xd98b2b, 0x30343c, 0x7fa7c9];
const LEGS = [0x2b2f3a, 0x3c5a85, 0x4a4036, 0x1d1d1f, 0x7b7466];
const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });

// A shape, placed and painted one colour, ready to merge.
function part(geo, color, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, rz)), new THREE.Vector3(sx, sy, sz)));
  const c = new THREE.Color(color), n = g.attributes.position.count, col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  for (const k of Object.keys(g.attributes)) if (!["position", "normal", "color"].includes(k)) g.deleteAttribute(k);
  return g;
}
const mesh = (parts) => new THREE.Mesh(mergeGeometries(parts), material);

const capsule = (r, len) => new THREE.CapsuleGeometry(r, len, 4, 10);

/**
 * Makes a person. rand: a function giving numbers in [0, 1). tops: the
 * colours a shirt can take. Returns a group with walk(phase).
 */
export function makePerson(rand = Math.random, { tops = TOPS } = {}) {
  const pick = (a) => a[Math.floor(rand() * a.length)];
  const skin = pick(SKINS), hair = pick(HAIR), top = pick(tops), legs = pick(LEGS);
  const root = new THREE.Group();
  const body = new THREE.Group();
  body.scale.setScalar(0.92 + rand() * 0.16);
  root.add(body);
  // Hips, chest, shoulders, neck, head and hair: one mesh.
  const hairGeo = new THREE.SphereGeometry(0.106, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.55);
  body.add(mesh([
    part(new THREE.BoxGeometry(0.32, 0.16, 0.2), legs, 0, 0.94, 0),
    part(new THREE.CylinderGeometry(0.2, 0.16, 0.52, 14), top, 0, 1.2, 0, 1, 1, 0.62),
    part(capsule(0.075, 0.3), top, 0, 1.43, 0, 1, 1, 0.9, 0, Math.PI / 2),
    part(new THREE.CylinderGeometry(0.045, 0.05, 0.1, 10), skin, 0, 1.52, 0),
    part(new THREE.SphereGeometry(0.1, 18, 14), skin, 0, 1.64, 0.005, 0.95, 1.18, 1.05),
    part(hairGeo, hair, 0, 1.655, -0.012, 0.98, 1.2, 1.08, -0.35),
  ]));
  // A joint with a limb hanging from it, and what the limb carries at its end.
  const joint = (parent, y, x, r, len, color, extra) => {
    const j = new THREE.Group();
    j.position.set(x, y, 0);
    const ps = [part(capsule(r, len), color, 0, -len / 2 - r * 0.3, 0)];
    if (extra) ps.push(extra);
    j.add(mesh(ps));
    parent.add(j);
    return j;
  };
  const parts = [];
  const sleeve = rand() < 0.5 ? skin : top;
  for (const side of [-1, 1]) {
    const hip = joint(body, 0.9, side * 0.09, 0.075, 0.34, legs);
    const knee = joint(hip, -0.44, 0, 0.062, 0.34, legs, part(new THREE.BoxGeometry(0.1, 0.07, 0.25), 0x1b1b1b, 0, -0.44, 0.05));
    const sh = joint(body, 1.42, side * 0.23, 0.052, 0.24, top);
    const el = joint(sh, -0.32, 0, 0.045, 0.22, sleeve, part(new THREE.SphereGeometry(0.048, 10, 8), skin, 0, -0.31, 0));
    sh.rotation.z = side * 0.06;
    parts.push({ side, hip, knee, sh, el });
  }
  root.userData.walk = (phase, amount = 1) => {
    for (const p of parts) {
      const t = phase + (p.side > 0 ? Math.PI : 0);
      p.hip.rotation.x = Math.sin(t) * 0.45 * amount;
      p.knee.rotation.x = Math.max(0, -Math.cos(t)) * 0.7 * amount;
      p.sh.rotation.x = -Math.sin(t) * 0.38 * amount;
      p.el.rotation.x = -(0.15 + Math.max(0, Math.sin(t)) * 0.3) * amount;
    }
    body.position.y = Math.abs(Math.cos(phase)) * 0.025 * amount;
  };
  root.userData.walk(0, 0);
  return root;
}
