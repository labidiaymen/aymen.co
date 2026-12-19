// A car for the city: an original shape, no make and no badge. A body,
// a glass cabin, wheels and lights, merged into one mesh coloured per vertex,
// so many cars stay cheap to draw. The front is +x.

import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export const PAINTS = [0xc9ccd1, 0x23262b, 0xf2f1ec, 0x8b1e1e, 0x2c4f7c, 0x5d6b5a, 0x9a8f80, 0x3c3f44];
const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.15 });

function part(geo, color, x, y, z, rx = 0) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, 0)), new THREE.Vector3(1, 1, 1)));
  const c = new THREE.Color(color), n = g.attributes.position.count, col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  for (const k of Object.keys(g.attributes)) if (!["position", "normal", "color"].includes(k)) g.deleteAttribute(k);
  return g;
}

// The side outline of the body and of the glass, in metres, front at +x.
const BODY = [[-2.2, 0.32], [2.2, 0.32], [2.22, 0.72], [2.05, 0.86], [1.0, 0.98], [-1.75, 1.0], [-2.15, 0.92], [-2.24, 0.62]];
const GLASS = [[0.95, 0.98], [-1.7, 1.0], [-1.25, 1.42], [0.25, 1.44]];
function profile(points, width, bevel) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: width - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 4 });
  g.translate(0, 0, -(width - 2 * bevel) / 2);
  return g;
}

/** A car mesh, 4.4 m long and 1.85 m wide, standing on y = 0. */
export function makeCarMesh(paint) {
  const glass = 0x2b3a48, dark = 0x141618, rim = 0xa9aeb3;
  const parts = [
    part(profile(BODY, 1.8, 0.08), paint, 0, 0, 0),
    part(profile(GLASS, 1.56, 0.06), glass, 0, 0, 0),
    part(new THREE.BoxGeometry(0.08, 0.16, 1.76), dark, 2.22, 0.4, 0),
    part(new THREE.BoxGeometry(0.08, 0.16, 1.76), dark, -2.24, 0.4, 0),
  ];
  for (const z of [0.6, -0.6]) {
    parts.push(part(new THREE.BoxGeometry(0.06, 0.11, 0.36), 0xf4f1e6, 2.2, 0.74, z));
    parts.push(part(new THREE.BoxGeometry(0.06, 0.13, 0.36), 0xb3261e, -2.25, 0.8, z));
  }
  // Wheels stand a little out from the body, so they show from the side.
  for (const [x, z] of [[1.38, 0.86], [1.38, -0.86], [-1.38, 0.86], [-1.38, -0.86]]) {
    parts.push(part(new THREE.CylinderGeometry(0.34, 0.34, 0.26, 22), dark, x, 0.34, z, Math.PI / 2));
    parts.push(part(new THREE.CylinderGeometry(0.21, 0.21, 0.27, 14), rim, x, 0.34, z, Math.PI / 2));
  }
  const m = new THREE.Mesh(mergeGeometries(parts), material);
  m.castShadow = true;
  return m;
}
