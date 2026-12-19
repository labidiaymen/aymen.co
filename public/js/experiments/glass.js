var fe=`#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`,se=`#version 300 es
precision highp float;
out vec4 outColor;
uniform vec2 uRes;
uniform float uTime;
uniform float uScale;
uniform int uScene;
uniform vec4 uBox[8];     // centre x, y, half width, half height (pixels)
uniform float uRound[8];  // corner radius
uniform float uMelt;                 // how far the shapes reach to merge
uniform float uBend;                 // how hard the edge bends the light
uniform float uFrost;                // how milky the top is
uniform float uRainbow;              // how far the colours split on the rim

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
  for (int i = 0; i < 8; i++) {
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
    vec2 bend = -grad * edge * 38.0 * uScale * uBend;
    vec3 seen;
    seen.r = scene(p + bend * 1.00).r;
    seen.g = scene(p + bend * (1.0 + 0.06 * uRainbow)).g;
    seen.b = scene(p + bend * (1.0 + 0.12 * uRainbow)).b;
    // A light frost on top.
    float fr = (1.0 + 7.0 * uFrost) * uScale;
    vec3 frost = (scene(p + vec2(fr, fr * 0.3)) + scene(p - vec2(fr, fr * 0.3)) + scene(p + vec2(-fr * 0.3, fr)) + scene(p - vec2(-fr * 0.3, fr))) * 0.25;
    seen = mix(seen, frost, min(1.0, 0.7 * uFrost) * depth);
    seen += 0.06 * uFrost * depth;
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
}`;function ue(R,{onScene:Z}={}){let T=matchMedia("(prefers-reduced-motion: reduce)").matches,f=document.createElement("canvas");f.className="gs-canvas",R.appendChild(f);let n=f.getContext("webgl2",{antialias:!1,preserveDrawingBuffer:location.search.includes("debug")});if(!n)throw new Error("WebGL2 is not available");let D=(e,t)=>{let o=n.createShader(e);if(n.shaderSource(o,t),n.compileShader(o),!n.getShaderParameter(o,n.COMPILE_STATUS))throw new Error(n.getShaderInfoLog(o));return o},M=n.createProgram();if(n.attachShader(M,D(n.VERTEX_SHADER,fe)),n.attachShader(M,D(n.FRAGMENT_SHADER,se)),n.linkProgram(M),!n.getProgramParameter(M,n.LINK_STATUS))throw new Error(n.getProgramInfoLog(M));n.useProgram(M);let ee=n.createBuffer();n.bindBuffer(n.ARRAY_BUFFER,ee),n.bufferData(n.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),n.STATIC_DRAW);let O=n.getAttribLocation(M,"aPos");n.enableVertexAttribArray(O),n.vertexAttribPointer(O,2,n.FLOAT,!1,0,0);let x=e=>n.getUniformLocation(M,e),p={res:x("uRes"),time:x("uTime"),scale:x("uScale"),scene:x("uScene"),box:x("uBox"),round:x("uRound"),melt:x("uMelt"),bend:x("uBend"),frost:x("uFrost"),rainbow:x("uRainbow")},S={bend:1,frost:.5,melt:1,rainbow:1},k=(e,t,o,a,i,r)=>({kind:e,fx:t,fy:o,w:a,h:i,r,x:0,y:0,vx:0,vy:0,sx:1,sy:1,grow:1,alive:!0}),c=[k("pill",.42,.5,190,74,74),k("circle",.72,.42,78,78,78),k("square",.2,.76,64,64,26)],y=k("drop",.5,.5,24,24,24);y.grow=0,y.alive=!1;let te=4,u=1,d=1,s=1,g=1;function oe(){for(let e of c)e.x=e.fx*u,e.y=e.fy*d}function Y(e,t,o){let a=Math.abs(t-e.x)-e.w*s*e.sx+e.r*s,i=Math.abs(o-e.y)-e.h*s*e.sy+e.r*s;return Math.hypot(Math.max(a,0),Math.max(i,0))+Math.min(Math.max(a,i),0)-e.r*s<0}let h=null,z=0,N=0,U=0,ne=4500,P=-1/0,B=!T,X=0,q=0,H=!1,re=matchMedia("(hover: hover) and (pointer: fine)").matches,A={x:0,y:0,t:0},F=0,L=0,V=e=>{let t=f.getBoundingClientRect();return[e.clientX-t.left,e.clientY-t.top]};f.addEventListener("pointerdown",e=>{let[t,o]=V(e);P=performance.now();for(let l=c.length-1;l>=0;l--)if(c[l].alive&&Y(c[l],t,o)){h=c[l],z=t-h.x,N=o-h.y,F=L=0,A={x:t,y:o,t:performance.now()},f.setPointerCapture(e.pointerId);return}let a=c.filter(l=>l.kind==="bubble");a.length>=te&&c.splice(c.indexOf(a[0]),1);let i=44+Math.random()*26,r=k("bubble",0,0,i,i,i);r.x=t,r.y=o,r.grow=0,c.push(r)}),f.addEventListener("pointermove",e=>{let[t,o]=V(e);if(X=t,q=o,H=e.pointerType==="mouse",f.style.cursor=h?"grabbing":c.some(r=>Y(r,t,o))?"grab":"default",!h)return;P=performance.now();let a=performance.now(),i=Math.max(1,a-A.t)/1e3;F=j(F,(t-A.x)/i,.5),L=j(L,(o-A.y)/i,.5),A={x:t,y:o,t:a}}),f.addEventListener("pointerleave",()=>{H=!1});let W=()=>{h&&performance.now()-A.t<80&&(h.vx=Math.max(-2600,Math.min(2600,F)),h.vy=Math.max(-2600,Math.min(2600,L))),h=null};f.addEventListener("pointerup",W),f.addEventListener("pointercancel",W);for(let e of["selectstart","dblclick","contextmenu"])R.addEventListener(e,t=>t.preventDefault());function j(e,t,o){return e+(t-e)*o}function G(e){let[t,o,a]=c,i=.5-.5*Math.cos(e*.55);t.tx=t.fx*u,t.ty=t.fy*d;let r=o.fx*u,l=o.fy*d,v=r-t.tx,m=l-t.ty,b=Math.hypot(v,m)||1,w=(Math.abs(v/b)*t.w+Math.abs(m/b)*t.h+o.w*.82)*s,_=t.tx+v/b*w,E=t.ty+m/b*w;o.tx=r+(_-r)*i,o.ty=l+(E-l)*i,a.tx=a.fx*u+Math.sin(e*.4)*24*s,a.ty=a.fy*d+Math.cos(e*.33)*14*s}function ae(e,t,o){if(e===h){let E=X-z,le=q-N;e.vx=(E-e.x)*22,e.vy=(le-e.y)*22}else{let E=Math.pow(.18,t);e.vx*=E,e.vy*=E,e.kind==="bubble"&&(e.vy-=30*t),e.vx+=Math.sin(o*.5+e.w)*4*t,e.vy+=Math.cos(o*.43+e.h)*4*t,B&&e.tx!==void 0&&(e.vx+=((e.tx-e.x)*10-e.vx*3)*t,e.vy+=((e.ty-e.y)*10-e.vy*3)*t)}e.x+=e.vx*t,e.y+=e.vy*t;let a=e.w*s*e.sx,i=e.h*s*e.sy;e.x<a&&(e.x=a,e.vx<0&&(e.vx*=-.62,e.sx=.82,e.sy=1.12)),e.x>u-a&&(e.x=u-a,e.vx>0&&(e.vx*=-.62,e.sx=.82,e.sy=1.12)),e.y<i&&(e.y=i,e.vy<0&&(e.vy*=-.62,e.sy=.82,e.sx=1.12)),e.y>d-i&&(e.y=d-i,e.vy>0&&(e.vy*=-.62,e.sy=.82,e.sx=1.12));let r=Math.hypot(e.vx,e.vy),l=Math.min(.28,r/4e3),v=r?Math.abs(e.vx)/r:0,m=r?Math.abs(e.vy)/r:0,b=1+l*v-l*.55*m,w=1+l*m-l*.55*v,_=1-Math.pow(.002,t);e.sx+=(b-e.sx)*_,e.sy+=(w-e.sy)*_,e.grow+=(1-e.grow)*(1-Math.pow(.001,t))}function ie(e){let t=c.filter(o=>o.kind!=="drop");for(let o=0;o<t.length;o++)for(let a=o+1;a<t.length;a++){let i=t[o],r=t[a],l=r.x-i.x,v=r.y-i.y,m=Math.hypot(l,v)||1,b=(Math.min(i.w,i.h)+Math.min(r.w,r.h))*s*1.25;if(m>b)continue;let w=(1-m/b)*60*e;i!==h&&(i.vx+=l/m*w,i.vy+=v/m*w),r!==h&&(r.vx-=l/m*w,r.vy-=v/m*w)}}let C=new Float32Array(32),I=new Float32Array(8),$=performance.now(),K=$;function J(){let e=performance.now(),t=(e-$)/1e3,o=Math.min(.033,(e-K)/1e3);K=e,B=!T&&!h&&e-P>ne,G(t);for(let r of c)ae(r,o,t);B||ie(o);let a=re&&H&&!h&&!T;y.x+=(X-y.x)*(1-Math.pow(5e-4,o)),y.y+=(q-y.y)*(1-Math.pow(5e-4,o)),y.grow+=((a?1:0)-y.grow)*(1-Math.pow(.002,o)),C.fill(0),I.fill(0),[...c,y].forEach((r,l)=>{if(l>=8||r.grow<.02)return;let v=r.grow;C.set([r.x*g,r.y*g,r.w*s*r.sx*v*g,r.h*s*r.sy*v*g],l*4),I[l]=r.r*s*Math.min(r.sx,r.sy)*v*g}),n.uniform2f(p.res,f.width,f.height),n.uniform1f(p.time,T?0:t),n.uniform1f(p.scale,s*g),n.uniform1i(p.scene,U),n.uniform4fv(p.box,C),n.uniform1fv(p.round,I),n.uniform1f(p.melt,Math.max(1,70*S.melt)*s*g),n.uniform1f(p.bend,S.bend),n.uniform1f(p.frost,S.frost),n.uniform1f(p.rainbow,S.rainbow),n.drawArrays(n.TRIANGLES,0,3),requestAnimationFrame(J)}function Q(){let e=u===1,t=u,o=d;if(u=R.clientWidth,d=R.clientHeight,!(!u||!d))if(g=Math.min(devicePixelRatio,2),f.width=Math.round(u*g),f.height=Math.round(d*g),f.style.width=u+"px",f.style.height=d+"px",n.viewport(0,0,f.width,f.height),s=Math.min(u/1e3,d/620,1),u<600&&(Object.assign(c[0],{fx:.5,fy:.36}),Object.assign(c[1],{fx:.3,fy:.66}),Object.assign(c[2],{fx:.74,fy:.84}),s=Math.min(u/460,1)),e){oe(),G(0);for(let a of c)a.tx!==void 0&&(a.x=a.tx,a.y=a.ty)}else for(let a of c)a.x*=u/t,a.y*=d/o}new ResizeObserver(Q).observe(R),Q(),requestAnimationFrame(J);let ce=["grid","sunset","bloom"];return{setScene(e){let t=ce.indexOf(e);t<0||(U=t,Z?.(e))},set(e,t){e in S&&(S[e]=t)},reset(){for(let e=c.length-1;e>=0;e--)c[e].kind==="bubble"&&c.splice(e,1);P=-1/0},fling(e,t,o){P=performance.now(),c[e].vx=t,c[e].vy=o}}}export{ue as start};
