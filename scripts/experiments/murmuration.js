// Murmuration: a quarter of a million particles simulated on the GPU.
//
// Source for public/js/experiments/murmuration.js. Build with
//   npm run experiments
// which bundles three.js in and minifies. The built file is committed, so the
// site build does not need this step.
//
// Two float textures hold every particle's position and velocity. Each frame
// two fragment shaders update them: the velocity shader adds curl noise, a
// pull toward the current shape and a swirl around the pointer, and the
// position shader moves each particle by its velocity. A points material then
// reads the position texture to draw.

import * as THREE from "three";
import { GPUComputationRenderer } from "three/examples/jsm/misc/GPUComputationRenderer.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

// 3D simplex noise by Ian McEwan and Stefan Gustavson (MIT licence),
// from https://github.com/stegu/webgl-noise.
const NOISE = /* glsl */ `
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+10.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0);const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy));vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz);vec3 l=1.0-g;vec3 i1=min(g.xyz,l.zxy);vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx;vec3 x2=x0-i2+C.yyy;vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857;vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z);vec4 x_=floor(j*ns.z);vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy;vec4 y=y_*ns.x+ns.yyyy;vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy);vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0;vec4 s1=floor(b1)*2.0+1.0;vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x);vec3 p1=vec3(a0.zw,h.y);vec3 p2=vec3(a1.xy,h.z);vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
  vec4 m=max(0.5-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0);m=m*m;
  return 105.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}
// Curl of a vector potential made of three noise fields: divergence free, so
// the flow swirls without bunching up or draining away.
vec3 potential(vec3 p){return vec3(snoise(p),snoise(p+vec3(31.4,-17.2,5.9)),snoise(p+vec3(-9.1,23.7,41.3)));}
vec3 curl(vec3 p){
  const float e=0.08;
  vec3 dx=vec3(e,0,0),dy=vec3(0,e,0),dz=vec3(0,0,e);
  vec3 px0=potential(p-dx),px1=potential(p+dx);
  vec3 py0=potential(p-dy),py1=potential(p+dy);
  vec3 pz0=potential(p-dz),pz1=potential(p+dz);
  return vec3((py1.z-py0.z)-(pz1.y-pz0.y),(pz1.x-pz0.x)-(px1.z-px0.z),(px1.y-px0.y)-(py1.x-py0.x))/(2.0*e);
}`;

// Where a particle sits in each shape, from its place (uv) in the texture.
const SHAPES = /* glsl */ `
#define TAU 6.28318530718
vec3 shapePos(float s, vec2 uv){
  if (s < 0.5) {                       // sphere
    float th = uv.x * TAU, ph = acos(2.0 * uv.y - 1.0);
    return 1.7 * vec3(sin(ph) * cos(th), cos(ph), sin(ph) * sin(th));
  } else if (s < 1.5) {                // torus knot, p = 2, q = 3
    float t = uv.x * TAU, a = uv.y * TAU;
    vec3 c = vec3((2.0 + cos(3.0 * t)) * cos(2.0 * t), (2.0 + cos(3.0 * t)) * sin(2.0 * t), sin(3.0 * t)) * 0.62;
    float t2 = t + 0.01;
    vec3 c2 = vec3((2.0 + cos(3.0 * t2)) * cos(2.0 * t2), (2.0 + cos(3.0 * t2)) * sin(2.0 * t2), sin(3.0 * t2)) * 0.62;
    vec3 T = normalize(c2 - c), N = normalize(cross(T, vec3(0.0, 0.0, 1.0))), B = cross(T, N);
    return c + (N * cos(a) + B * sin(a)) * 0.22;
  } else if (s < 2.5) {                // spiral galaxy, four arms
    float arm = floor(uv.y * 4.0), r = pow(uv.x, 0.55) * 2.8;
    float ang = r * 2.1 + arm * TAU / 4.0 + (fract(uv.y * 4.0) - 0.5) * 0.9 / (r + 0.4);
    float h = (fract(uv.y * 97.0) - 0.5) * 0.18 * exp(-r);
    vec3 g = vec3(cos(ang) * r, h, sin(ang) * r);
    float k = -0.95;                   // tilted toward the camera, to show the arms
    return vec3(g.x, g.y * cos(k) - g.z * sin(k), g.y * sin(k) + g.z * cos(k));
  }
  return vec3(0.0);                    // free flight: no shape
}`;

const VELOCITY = /* glsl */ `
uniform float uTime, uDelta, uShape, uPrev, uMorph, uTurb, uPointerOn;
uniform vec3 uPointer;
${NOISE}
${SHAPES}
void main(){
  vec2 uv = gl_FragCoord.xy / resolution.xy;
  vec3 p = texture2D(texturePosition, uv).xyz;
  vec3 v = texture2D(textureVelocity, uv).xyz;
  float pullNow = uShape > 2.5 ? 0.0 : 1.0, pullPrev = uPrev > 2.5 ? 0.0 : 1.0;
  float pull = mix(pullPrev, pullNow, uMorph);
  vec3 target = mix(uPrev > 2.5 ? p : shapePos(uPrev, uv), uShape > 2.5 ? p : shapePos(uShape, uv), uMorph);
  // In a shape the noise only ruffles the surface. In free flight it steers,
  // and a soft wall past radius 3 keeps the flock in view.
  vec3 c = curl(p * 0.6 + vec3(0.0, uTime * 0.04, 0.0));
  v += c * uTurb * uDelta * mix(0.6, 0.16, pull);
  v += (target - p) * pull * uDelta * 3.2;
  float r = length(p);
  v += -p / max(r, 1e-3) * (1.0 - pull) * uDelta * (0.25 + 2.5 * max(0.0, r - 3.0));
  vec3 d = p - uPointer;
  float infl = uPointerOn * exp(-dot(d, d) * 1.6);
  v += normalize(d + 1e-4) * infl * uDelta * 7.0 + cross(vec3(0.0, 1.0, 0.0), d) * infl * uDelta * 9.0;
  v *= pow(0.18, uDelta);
  gl_FragColor = vec4(v, 1.0);
}`;

const POSITION = /* glsl */ `
uniform float uDelta;
void main(){
  vec2 uv = gl_FragCoord.xy / resolution.xy;
  vec3 p = texture2D(texturePosition, uv).xyz;
  vec3 v = texture2D(textureVelocity, uv).xyz;
  gl_FragColor = vec4(p + v * uDelta, 1.0);
}`;

const POINTS_VERT = /* glsl */ `
attribute vec2 ref;
uniform sampler2D tPos, tVel;
uniform float uSize, uRatio;
varying float vSpeed, vFade;
void main(){
  vec3 p = texture2D(tPos, ref).xyz;
  vSpeed = length(texture2D(tVel, ref).xyz);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = uSize * uRatio / -mv.z;
  vFade = clamp(1.6 - (-mv.z - 3.0) * 0.18, 0.25, 1.0);
}`;

const POINTS_FRAG = /* glsl */ `
uniform vec3 uCool, uWarm, uHot;
varying float vSpeed, vFade;
void main(){
  vec2 c = gl_PointCoord - 0.5;
  float d = dot(c, c);
  if (d > 0.25) discard;
  float s = smoothstep(0.0, 2.4, vSpeed);
  vec3 col = mix(uCool, uWarm, smoothstep(0.0, 0.6, s));
  col = mix(col, uHot, smoothstep(0.6, 1.0, s));
  gl_FragColor = vec4(col, (1.0 - d * 4.0) * 0.5 * vFade);
}`;

export function start(stage, ui) {
  const fail = (msg) => { stage.classList.add("is-failed"); ui.status(msg); };
  const probe = document.createElement("canvas").getContext("webgl2");
  if (!probe) return fail("This needs WebGL 2, and this browser does not offer it.");

  const small = Math.min(window.innerWidth, window.innerHeight) < 700 || (navigator.hardwareConcurrency || 8) <= 4;
  const SIDE = small ? 256 : 512;
  const COUNT = SIDE * SIDE;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.setClearColor(0x06080a, 1);
  stage.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
  camera.position.set(0, 1.6, 6.4);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.enablePan = false;
  controls.minDistance = 2.5;
  controls.maxDistance = 14;
  controls.autoRotate = !still;
  controls.autoRotateSpeed = 0.5;

  const gpu = new GPUComputationRenderer(SIDE, SIDE, renderer);
  if (renderer.capabilities.isWebGL2 === false) return fail("This needs WebGL 2.");
  const pos0 = gpu.createTexture(), vel0 = gpu.createTexture();
  const pa = pos0.image.data;
  for (let i = 0; i < COUNT; i++) {
    const u = Math.random(), v = Math.random(), r = Math.cbrt(Math.random()) * 3;
    const th = u * Math.PI * 2, ph = Math.acos(2 * v - 1);
    pa[i * 4] = r * Math.sin(ph) * Math.cos(th);
    pa[i * 4 + 1] = r * Math.cos(ph);
    pa[i * 4 + 2] = r * Math.sin(ph) * Math.sin(th);
    pa[i * 4 + 3] = 1;
  }
  const velVar = gpu.addVariable("textureVelocity", VELOCITY, vel0);
  const posVar = gpu.addVariable("texturePosition", POSITION, pos0);
  gpu.setVariableDependencies(velVar, [posVar, velVar]);
  gpu.setVariableDependencies(posVar, [posVar, velVar]);
  const vu = velVar.material.uniforms;
  Object.assign(vu, {
    uTime: { value: 0 }, uDelta: { value: 0 }, uShape: { value: 0 }, uPrev: { value: 3 },
    uMorph: { value: 0 }, uTurb: { value: 1 }, uPointerOn: { value: 0 }, uPointer: { value: new THREE.Vector3() },
  });
  posVar.material.uniforms.uDelta = { value: 0 };
  const err = gpu.init();
  if (err) return fail("The GPU simulation could not start: " + err);

  const geo = new THREE.BufferGeometry();
  const ref = new Float32Array(COUNT * 2);
  for (let i = 0; i < COUNT; i++) { ref[i * 2] = ((i % SIDE) + 0.5) / SIDE; ref[i * 2 + 1] = (Math.floor(i / SIDE) + 0.5) / SIDE; }
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(COUNT * 3), 3));
  geo.setAttribute("ref", new THREE.BufferAttribute(ref, 2));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 50);
  const mat = new THREE.ShaderMaterial({
    vertexShader: POINTS_VERT, fragmentShader: POINTS_FRAG,
    uniforms: {
      tPos: { value: null }, tVel: { value: null }, uSize: { value: small ? 9 : 6.5 }, uRatio: { value: renderer.getPixelRatio() },
      uCool: { value: new THREE.Color(0x1f8a8f) }, uWarm: { value: new THREE.Color(0x7ce3d9) }, uHot: { value: new THREE.Color(0xffc38a) },
    },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  scene.add(new THREE.Points(geo, mat));

  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  resize();
  new ResizeObserver(resize).observe(stage);

  // The pointer is projected onto the plane through the centre that faces the camera.
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(), hit = new THREE.Vector3();
  let pointerOn = 0, pointerWant = 0;
  renderer.domElement.addEventListener("pointermove", (e) => {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    pointerWant = 1;
  });
  renderer.domElement.addEventListener("pointerleave", () => { pointerWant = 0; });

  // Shapes cycle by themselves until the visitor picks one.
  let shape = 0, auto = true, morph = 1, since = 0;
  function setShape(s, byHand) {
    if (byHand) auto = false;
    if (s === shape) return;
    vu.uPrev.value = shape; shape = s; vu.uShape.value = s; morph = 0; since = 0;
    ui.shape(s);
  }
  ui.onShape((s) => setShape(s, true));
  ui.onTurb((t) => { vu.uTurb.value = t; });
  ui.onAuto(() => { auto = true; since = 99; });
  ui.shape(0);

  let visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(stage);
  // ?debug exposes a readback of the position texture, for tuning.
  if (location.search.includes("debug")) {
    window.__mm = () => {
      const rt = gpu.getCurrentRenderTarget(posVar), buf = new Float32Array(SIDE * SIDE * 4);
      renderer.readRenderTargetPixels(rt, 0, 0, SIDE, SIDE, buf);
      const r = [];
      for (let i = 0; i < SIDE * SIDE; i += 97) r.push(Math.hypot(buf[i * 4], buf[i * 4 + 1], buf[i * 4 + 2]));
      r.sort((a, b) => a - b);
      return { p10: r[Math.floor(r.length * .1)], p50: r[Math.floor(r.length * .5)], p90: r[Math.floor(r.length * .9)], max: r[r.length - 1] };
    };
  }
  let last = performance.now(), elapsed = 0;
  let frames = 0, fpsT = 0;
  renderer.setAnimationLoop(() => {
    const now = performance.now(), dt = Math.min((now - last) / 1000, 1 / 30);
    last = now;
    if (!visible || document.hidden) return;
    elapsed += dt;
    const t = elapsed;
    since += dt;
    if (auto && since > 11) setShape((shape + 1) % 4, false);
    morph = Math.min(1, morph + dt * 0.35);
    pointerOn += (pointerWant - pointerOn) * Math.min(1, dt * 6);
    if (pointerWant) {
      ray.setFromCamera(ndc, camera);
      plane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(hit).clone(), new THREE.Vector3());
      if (ray.ray.intersectPlane(plane, hit)) vu.uPointer.value.copy(hit);
    }
    const k = still ? 0.35 : 1;
    vu.uTime.value = t; vu.uDelta.value = dt * k; posVar.material.uniforms.uDelta.value = dt * k;
    vu.uMorph.value = morph * morph * (3 - 2 * morph);
    vu.uPointerOn.value = pointerOn;
    gpu.compute();
    mat.uniforms.tPos.value = gpu.getCurrentRenderTarget(posVar).texture;
    mat.uniforms.tVel.value = gpu.getCurrentRenderTarget(velVar).texture;
    controls.update();
    renderer.render(scene, camera);
    frames++; fpsT += dt;
    if (fpsT > 1) { ui.fps(Math.round(frames / fpsT), COUNT); frames = 0; fpsT = 0; }
  });
}
