var W=`#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`,Y=`#version 300 es
precision highp float;
out vec4 outColor;
uniform vec2 uRes;
uniform float uTime;
uniform float uScale;
uniform int uScene;
uniform vec4 uBox[4];     // centre x, y, half width, half height (pixels)
uniform float uRound[4];  // corner radius
uniform float uMelt;                 // how far the shapes reach to merge

// ---------------------------------------------------------------- backgrounds

float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }

vec3 gridScene(vec2 p) {
  vec2 uv = p / uRes;
  vec3 c = mix(vec3(0.93, 0.93, 0.95), vec3(0.36, 0.38, 0.43), smoothstep(0.1, 1.25, uv.x * 0.55 + uv.y * 0.75));
  float cell = 190.0 * uScale;
  vec2 g = abs(fract(p / cell + 0.5) - 0.5) * cell;
  float line = 1.0 - smoothstep(0.0, 1.2, min(g.x, g.y));
  return mix(c, vec3(0.12, 0.13, 0.16), line * 0.55);
}

vec3 sunsetScene(vec2 p) {
  vec2 uv = p / uRes;
  float t = uv.x * 0.62 - uv.y * 0.55 + 0.45 + 0.04 * sin(uTime * 0.3 + uv.y * 3.0);
  vec3 a = vec3(0.98, 0.36, 0.12), b = vec3(0.99, 0.80, 0.35), c = vec3(0.30, 0.82, 0.92), d = vec3(0.10, 0.55, 0.95);
  vec3 col = t < 0.35 ? mix(a, b, t / 0.35) : t < 0.6 ? mix(b, c, (t - 0.35) / 0.25) : mix(c, d, clamp((t - 0.6) / 0.4, 0.0, 1.0));
  return col + (hash(p) - 0.5) * 0.015;
}

// Soft warm petals turning slowly on a blue field.
vec3 bloomScene(vec2 p) {
  vec2 uv = (p - uRes * 0.5) / (uRes.y * 0.5);
  vec3 col = mix(vec3(0.42, 0.60, 0.78), vec3(0.16, 0.27, 0.42), clamp(length(uv - vec2(0.6, -0.6)) * 0.6, 0.0, 1.0));
  float a = atan(uv.y, uv.x) + uTime * 0.08;
  float r = length(uv);
  for (int i = 0; i < 6; i++) {
    float k = float(i);
    float ang = k * 1.0472 + 0.2 * sin(uTime * 0.25 + k);
    vec2 dir = vec2(cos(ang + uTime * 0.08), sin(ang + uTime * 0.08));
    vec2 q = uv - dir * 0.42;
    float along = dot(q, dir), across = dot(q, vec2(-dir.y, dir.x));
    float petal = smoothstep(0.25, 0.7, exp(-(along * along) / 0.05 - (across * across) / 0.012));
    vec3 warm = mix(vec3(1.0, 0.42, 0.18), vec3(1.0, 0.72, 0.45), 0.5 + 0.5 * sin(k * 1.7));
    col = mix(col, warm * (0.8 + 0.35 * petal), petal);
  }
  float core = exp(-r * r / 0.02);
  col = mix(col, vec3(1.0, 0.85, 0.55), core * 0.8);
  // The stem.
  float stem = exp(-pow((uv.x + 0.04 * uv.y) / 0.012, 2.0)) * step(0.12, uv.y);
  col = mix(col, vec3(0.85, 0.45, 0.2), stem * 0.9);
  return col;
}

vec3 scene(vec2 p) {
  if (uScene == 0) return gridScene(p);
  if (uScene == 1) return sunsetScene(p);
  return bloomScene(p);
}

// ---------------------------------------------------------------- shapes

float roundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

float smin(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - h * h * k * 0.25;
}

float field(vec2 p) {
  float d = 1e5;
  for (int i = 0; i < 4; i++) {
    vec4 b = uBox[i];
    if (b.z <= 0.0) continue;
    d = smin(d, roundBox(p - b.xy, b.zw, uRound[i]), uMelt);
  }
  return d;
}

// ---------------------------------------------------------------- glass

void main() {
  vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  float d = field(p);
  vec3 back = scene(p);

  // A soft shadow under the glass.
  float shadow = exp(-max(field(p - vec2(0.0, 14.0) * uScale), 0.0) / (28.0 * uScale)) * 0.16;
  vec3 col = back * (1.0 - shadow * step(0.0, d));

  if (d < 1.5) {
    float e = 1.0;
    vec2 grad = normalize(vec2(field(p + vec2(e, 0.0)) - field(p - vec2(e, 0.0)), field(p + vec2(0.0, e)) - field(p - vec2(0.0, e))) + 1e-6);
    float bevel = 46.0 * uScale;
    float depth = clamp(-d / bevel, 0.0, 1.0);     // 0 at the edge, 1 on the flat top
    float edge = pow(1.0 - depth, 2.2);

    // The edge pulls the background inward, like a thick lens. Each colour bends
    // a little differently, which leaves a thin rainbow on the rim.
    vec2 bend = -grad * edge * 38.0 * uScale;
    vec3 seen;
    seen.r = scene(p + bend * 1.00).r;
    seen.g = scene(p + bend * 1.06).g;
    seen.b = scene(p + bend * 1.12).b;
    // A light frost on top.
    vec3 frost = (scene(p + vec2(3.0, 1.0)) + scene(p - vec2(3.0, 1.0)) + scene(p + vec2(-1.0, 3.0)) + scene(p - vec2(-1.0, 3.0))) * 0.25;
    seen = mix(seen, frost, 0.35 * depth);
    seen = seen * 1.04 + 0.035;

    // Light from the top left catches the upper edge; the lower edge darkens.
    vec2 light = normalize(vec2(-0.6, -0.8));
    float facing = dot(-grad, light);
    seen += vec3(1.0) * pow(edge, 3.0) * max(facing, 0.0) * 0.45;
    seen -= vec3(0.12) * pow(edge, 2.0) * max(-facing, 0.0);
    // A thin bright line right on the rim.
    float rim = 1.0 - smoothstep(0.0, 2.2, abs(d + 1.0));
    seen = mix(seen, vec3(1.0), rim * 0.55);

    float inside = 1.0 - smoothstep(-0.75, 0.75, d);
    col = mix(col, seen, inside);
  }
  outColor = vec4(col, 1.0);
}`;function j(v,{onScene:X}={}){let A=matchMedia("(prefers-reduced-motion: reduce)").matches,r=document.createElement("canvas");r.className="gs-canvas",v.appendChild(r);let t=r.getContext("webgl2",{antialias:!1,preserveDrawingBuffer:location.search.includes("debug")});if(!t)throw new Error("WebGL2 is not available");let M=(e,o)=>{let n=t.createShader(e);if(t.shaderSource(n,o),t.compileShader(n),!t.getShaderParameter(n,t.COMPILE_STATUS))throw new Error(t.getShaderInfoLog(n));return n},d=t.createProgram();if(t.attachShader(d,M(t.VERTEX_SHADER,W)),t.attachShader(d,M(t.FRAGMENT_SHADER,Y)),t.linkProgram(d),!t.getProgramParameter(d,t.LINK_STATUS))throw new Error(t.getProgramInfoLog(d));t.useProgram(d);let I=t.createBuffer();t.bindBuffer(t.ARRAY_BUFFER,I),t.bufferData(t.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),t.STATIC_DRAW);let E=t.getAttribLocation(d,"aPos");t.enableVertexAttribArray(E),t.vertexAttribPointer(E,2,t.FLOAT,!1,0,0);let h=e=>t.getUniformLocation(d,e),m={res:h("uRes"),time:h("uTime"),scale:h("uScale"),scene:h("uScene"),box:h("uBox"),round:h("uRound"),melt:h("uMelt")},s=[{name:"pill",fx:.42,fy:.5,w:190,h:74,r:74},{name:"circle",fx:.72,fy:.42,w:78,h:78,r:78},{name:"square",fx:.2,fy:.76,w:64,h:64,r:26}],i=1,l=1,a=1,f=1;for(let e of s)e.x=0,e.y=0,e.placed=!1;function O(){for(let e of s)(!e.placed||e.userMoved!==!0)&&(e.x=e.fx*i,e.y=e.fy*l,e.placed=!0),e.x=Math.min(i-e.w*a,Math.max(e.w*a,e.x)),e.y=Math.min(l-e.h*a,Math.max(e.h*a,e.y))}function R(e,o,n){let c=Math.abs(o-e.x)-e.w*a+e.r*a,p=Math.abs(n-e.y)-e.h*a+e.r*a;return Math.hypot(Math.max(c,0),Math.max(p,0))+Math.min(Math.max(c,p),0)-e.r*a<0}let u=null,P=0,T=0,k=!A,_=0,L=e=>{let o=r.getBoundingClientRect();return[e.clientX-o.left,e.clientY-o.top]};r.addEventListener("pointerdown",e=>{let[o,n]=L(e);for(let c=s.length-1;c>=0;c--)if(R(s[c],o,n)){k=!1,u=s[c],P=o-u.x,T=n-u.y,r.setPointerCapture(e.pointerId);return}}),r.addEventListener("pointermove",e=>{let[o,n]=L(e);r.style.cursor=u?"grabbing":s.some(c=>R(c,o,n))?"grab":"default",u&&(u.x=o-P,u.y=n-T,u.userMoved=!0)});let F=()=>{u=null};r.addEventListener("pointerup",F),r.addEventListener("pointercancel",F);for(let e of["selectstart","dblclick","contextmenu"])v.addEventListener(e,o=>o.preventDefault());function z(e){let[o,n,c]=s,p=.5-.5*Math.cos(e*.55);o.x=o.fx*i,o.y=o.fy*l;let b=n.fx*i,y=n.fy*l,w=b-o.x,S=y-o.y,g=Math.hypot(w,S)||1,H=(Math.abs(w/g)*o.w+Math.abs(S/g)*o.h+n.w*.82)*a,U=o.x+w/g*H,G=o.y+S/g*H;n.x=b+(U-b)*p,n.y=y+(G-y)*p,c.x=c.fx*i+Math.sin(e*.4)*24*a,c.y=c.fy*l+Math.cos(e*.33)*14*a}let x=new Float32Array(16),q=new Float32Array(4),D=performance.now();function B(){let e=(performance.now()-D)/1e3;k&&z(e),x.fill(0),s.forEach((o,n)=>{x.set([o.x*f,o.y*f,o.w*a*f,o.h*a*f],n*4),q[n]=o.r*a*f}),t.uniform2f(m.res,r.width,r.height),t.uniform1f(m.time,A?0:e),t.uniform1f(m.scale,a*f),t.uniform1i(m.scene,_),t.uniform4fv(m.box,x),t.uniform1fv(m.round,q),t.uniform1f(m.melt,70*a*f),t.drawArrays(t.TRIANGLES,0,3),requestAnimationFrame(B)}function C(){i=v.clientWidth,l=v.clientHeight,!(!i||!l)&&(f=Math.min(devicePixelRatio,2),r.width=Math.round(i*f),r.height=Math.round(l*f),r.style.width=i+"px",r.style.height=l+"px",t.viewport(0,0,r.width,r.height),a=Math.min(i/1e3,l/620,1),i<600&&(Object.assign(s[0],{fx:.5,fy:.36}),Object.assign(s[1],{fx:.3,fy:.66}),Object.assign(s[2],{fx:.74,fy:.84}),a=Math.min(i/460,1)),O())}new ResizeObserver(C).observe(v),C(),requestAnimationFrame(B);let N=["grid","sunset","bloom"];return{setScene(e){let o=N.indexOf(e);o<0||(_=o,X?.(e))}}}export{j as start};
