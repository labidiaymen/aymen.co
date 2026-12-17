// A person for the city, built from simple shapes with human proportions,
// so a vision model trained on photos can still tell it is a person.
// Legs and arms hang from joints, so the person can walk.

import * as THREE from "three";

const geo = {};
const G = (key, make) => (geo[key] ??= make());
const mats = new Map();
const mat = (c) => { if (!mats.has(c)) mats.set(c, new THREE.MeshStandardMaterial({ color: c, roughness: 0.75 })); return mats.get(c); };

const SKINS = [0xe0b48f, 0xc68f63, 0x8d5a3b, 0xf0c9a5, 0x6b4230];
const HAIR = [0x1c1712, 0x3b2a1e, 0x6a4a2c, 0xb08850, 0x2a2a2a];
const TOPS = [0x2f6fde, 0xc0392b, 0x27ae60, 0xe2e0da, 0x8e44ad, 0xd98b2b, 0x30343c, 0x7fa7c9];
const LEGS = [0x2b2f3a, 0x3c5a85, 0x4a4036, 0x1d1d1f, 0x7b7466];

// A limb part: a capsule that hangs down from its joint.
function limb(parent, r, len, color, y) {
  const joint = new THREE.Group();
  joint.position.y = y;
  const m = new THREE.Mesh(G(`c${r}${len}`, () => new THREE.CapsuleGeometry(r, len, 4, 10)), mat(color));
  m.position.y = -len / 2 - r * 0.3;
  m.castShadow = true;
  joint.add(m);
  parent.add(joint);
  return joint;
}

/** Makes a person. rand: a function giving numbers in [0, 1). Returns a group with walk(phase). */
export function makePerson(rand = Math.random) {
  const pick = (a) => a[Math.floor(rand() * a.length)];
  const skin = pick(SKINS), hair = pick(HAIR), top = pick(TOPS), legs = pick(LEGS);
  const s = 0.92 + rand() * 0.16;
  const root = new THREE.Group();
  const body = new THREE.Group();
  body.scale.setScalar(s);
  root.add(body);
  const add = (g, c, x, y, z, sx = 1, sy = 1, sz = 1) => {
    const m = new THREE.Mesh(g, mat(c));
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    m.castShadow = true;
    body.add(m);
    return m;
  };
  // Hips, chest and shoulders: a flat, tapered body.
  add(G("hip", () => new THREE.BoxGeometry(0.32, 0.16, 0.2)), legs, 0, 0.94, 0);
  add(G("chest", () => new THREE.CylinderGeometry(0.2, 0.16, 0.52, 14)), top, 0, 1.2, 0, 1, 1, 0.62);
  add(G("shoulder", () => new THREE.CapsuleGeometry(0.075, 0.3, 4, 10)), top, 0, 1.43, 0, 1, 1, 0.9).rotation.z = Math.PI / 2;
  add(G("neck", () => new THREE.CylinderGeometry(0.045, 0.05, 0.1, 10)), skin, 0, 1.52, 0);
  add(G("head", () => new THREE.SphereGeometry(0.1, 18, 14)), skin, 0, 1.64, 0.005, 0.95, 1.18, 1.05);
  // Hair covers the top and the back of the head.
  const h = add(G("hair", () => new THREE.SphereGeometry(0.106, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.55)), hair, 0, 1.655, -0.012, 0.98, 1.2, 1.08);
  h.rotation.x = -0.35;
  // Legs: thigh, shin, shoe. Arms: upper arm, forearm, hand.
  const parts = [];
  for (const side of [-1, 1]) {
    const hip = limb(body, 0.075, 0.34, legs, 0.9); hip.position.x = side * 0.09;
    const knee = limb(hip, 0.062, 0.34, legs, -0.44);
    const shoe = new THREE.Mesh(G("shoe", () => new THREE.BoxGeometry(0.1, 0.07, 0.25)), mat(0x1b1b1b));
    shoe.position.set(0, -0.44, 0.05); shoe.castShadow = true; knee.add(shoe);
    const sh = limb(body, 0.052, 0.24, top, 1.42); sh.position.x = side * 0.23;
    const el = limb(sh, 0.045, 0.22, rand() < 0.5 ? skin : top, -0.32);
    const hand = new THREE.Mesh(G("hand", () => new THREE.SphereGeometry(0.048, 10, 8)), mat(skin));
    hand.position.y = -0.31; hand.castShadow = true; el.add(hand);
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
