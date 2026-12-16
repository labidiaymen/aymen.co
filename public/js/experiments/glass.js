var le=`#version 300 es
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
}`;function fe(E,{onScene:Q}={}){let P=matchMedia("(prefers-reduced-motion: reduce)").matches,s=document.createElement("canvas");s.className="gs-canvas",E.appendChild(s);let a=s.getContext("webgl2",{antialias:!1,preserveDrawingBuffer:location.search.includes("debug")});if(!a)throw new Error("WebGL2 is not available");let I=(e,t)=>{let o=a.createShader(e);if(a.shaderSource(o,t),a.compileShader(o),!a.getShaderParameter(o,a.COMPILE_STATUS))throw new Error(a.getShaderInfoLog(o));return o},b=a.createProgram();if(a.attachShader(b,I(a.VERTEX_SHADER,le)),a.attachShader(b,I(a.FRAGMENT_SHADER,se)),a.linkProgram(b),!a.getProgramParameter(b,a.LINK_STATUS))throw new Error(a.getProgramInfoLog(b));a.useProgram(b);let Z=a.createBuffer();a.bindBuffer(a.ARRAY_BUFFER,Z),a.bufferData(a.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),a.STATIC_DRAW);let D=a.getAttribLocation(b,"aPos");a.enableVertexAttribArray(D),a.vertexAttribPointer(D,2,a.FLOAT,!1,0,0);let w=e=>a.getUniformLocation(b,e),M={res:w("uRes"),time:w("uTime"),scale:w("uScale"),scene:w("uScene"),box:w("uBox"),round:w("uRound"),melt:w("uMelt")},R=(e,t,o,r,c,n)=>({kind:e,fx:t,fy:o,w:r,h:c,r:n,x:0,y:0,vx:0,vy:0,sx:1,sy:1,grow:1,alive:!0}),l=[R("pill",.42,.5,190,74,74),R("circle",.72,.42,78,78,78),R("square",.2,.76,64,64,26)],p=R("drop",.5,.5,24,24,24);p.grow=0,p.alive=!1;let ee=4,u=1,d=1,f=1,m=1;function te(){for(let e of l)e.x=e.fx*u,e.y=e.fy*d}function O(e,t,o){let r=Math.abs(t-e.x)-e.w*f*e.sx+e.r*f,c=Math.abs(o-e.y)-e.h*f*e.sy+e.r*f;return Math.hypot(Math.max(r,0),Math.max(c,0))+Math.min(Math.max(r,c),0)-e.r*f<0}let h=null,Y=0,z=0,N=0,oe=4500,T=-1/0,B=!P,F=0,X=0,q=!1,ne=matchMedia("(hover: hover) and (pointer: fine)").matches,S={x:0,y:0,t:0},k=0,L=0,U=e=>{let t=s.getBoundingClientRect();return[e.clientX-t.left,e.clientY-t.top]};s.addEventListener("pointerdown",e=>{let[t,o]=U(e);T=performance.now();for(let i=l.length-1;i>=0;i--)if(l[i].alive&&O(l[i],t,o)){h=l[i],Y=t-h.x,z=o-h.y,k=L=0,S={x:t,y:o,t:performance.now()},s.setPointerCapture(e.pointerId);return}let r=l.filter(i=>i.kind==="bubble");r.length>=ee&&l.splice(l.indexOf(r[0]),1);let c=44+Math.random()*26,n=R("bubble",0,0,c,c,c);n.x=t,n.y=o,n.grow=0,l.push(n)}),s.addEventListener("pointermove",e=>{let[t,o]=U(e);if(F=t,X=o,q=e.pointerType==="mouse",s.style.cursor=h?"grabbing":l.some(n=>O(n,t,o))?"grab":"default",!h)return;T=performance.now();let r=performance.now(),c=Math.max(1,r-S.t)/1e3;k=W(k,(t-S.x)/c,.5),L=W(L,(o-S.y)/c,.5),S={x:t,y:o,t:r}}),s.addEventListener("pointerleave",()=>{q=!1});let V=()=>{h&&performance.now()-S.t<80&&(h.vx=Math.max(-2600,Math.min(2600,k)),h.vy=Math.max(-2600,Math.min(2600,L))),h=null};s.addEventListener("pointerup",V),s.addEventListener("pointercancel",V);for(let e of["selectstart","dblclick","contextmenu"])E.addEventListener(e,t=>t.preventDefault());function W(e,t,o){return e+(t-e)*o}function j(e){let[t,o,r]=l,c=.5-.5*Math.cos(e*.55);t.tx=t.fx*u,t.ty=t.fy*d;let n=o.fx*u,i=o.fy*d,v=n-t.tx,x=i-t.ty,g=Math.hypot(v,x)||1,y=(Math.abs(v/g)*t.w+Math.abs(x/g)*t.h+o.w*.82)*f,_=t.tx+v/g*y,A=t.ty+x/g*y;o.tx=n+(_-n)*c,o.ty=i+(A-i)*c,r.tx=r.fx*u+Math.sin(e*.4)*24*f,r.ty=r.fy*d+Math.cos(e*.33)*14*f}function ae(e,t,o){if(e===h){let A=F-Y,ie=X-z;e.vx=(A-e.x)*22,e.vy=(ie-e.y)*22}else{let A=Math.pow(.18,t);e.vx*=A,e.vy*=A,e.kind==="bubble"&&(e.vy-=30*t),e.vx+=Math.sin(o*.5+e.w)*4*t,e.vy+=Math.cos(o*.43+e.h)*4*t,B&&e.tx!==void 0&&(e.vx+=((e.tx-e.x)*10-e.vx*3)*t,e.vy+=((e.ty-e.y)*10-e.vy*3)*t)}e.x+=e.vx*t,e.y+=e.vy*t;let r=e.w*f*e.sx,c=e.h*f*e.sy;e.x<r&&(e.x=r,e.vx<0&&(e.vx*=-.62,e.sx=.82,e.sy=1.12)),e.x>u-r&&(e.x=u-r,e.vx>0&&(e.vx*=-.62,e.sx=.82,e.sy=1.12)),e.y<c&&(e.y=c,e.vy<0&&(e.vy*=-.62,e.sy=.82,e.sx=1.12)),e.y>d-c&&(e.y=d-c,e.vy>0&&(e.vy*=-.62,e.sy=.82,e.sx=1.12));let n=Math.hypot(e.vx,e.vy),i=Math.min(.28,n/4e3),v=n?Math.abs(e.vx)/n:0,x=n?Math.abs(e.vy)/n:0,g=1+i*v-i*.55*x,y=1+i*x-i*.55*v,_=1-Math.pow(.002,t);e.sx+=(g-e.sx)*_,e.sy+=(y-e.sy)*_,e.grow+=(1-e.grow)*(1-Math.pow(.001,t))}function re(e){let t=l.filter(o=>o.kind!=="drop");for(let o=0;o<t.length;o++)for(let r=o+1;r<t.length;r++){let c=t[o],n=t[r],i=n.x-c.x,v=n.y-c.y,x=Math.hypot(i,v)||1,g=(Math.min(c.w,c.h)+Math.min(n.w,n.h))*f*1.25;if(x>g)continue;let y=(1-x/g)*60*e;c!==h&&(c.vx+=i/x*y,c.vy+=v/x*y),n!==h&&(n.vx-=i/x*y,n.vy-=v/x*y)}}let H=new Float32Array(32),C=new Float32Array(8),G=performance.now(),$=G;function K(){let e=performance.now(),t=(e-G)/1e3,o=Math.min(.033,(e-$)/1e3);$=e,B=!P&&!h&&e-T>oe,j(t);for(let n of l)ae(n,o,t);B||re(o);let r=ne&&q&&!h&&!P;p.x+=(F-p.x)*(1-Math.pow(5e-4,o)),p.y+=(X-p.y)*(1-Math.pow(5e-4,o)),p.grow+=((r?1:0)-p.grow)*(1-Math.pow(.002,o)),H.fill(0),C.fill(0),[...l,p].forEach((n,i)=>{if(i>=8||n.grow<.02)return;let v=n.grow;H.set([n.x*m,n.y*m,n.w*f*n.sx*v*m,n.h*f*n.sy*v*m],i*4),C[i]=n.r*f*Math.min(n.sx,n.sy)*v*m}),a.uniform2f(M.res,s.width,s.height),a.uniform1f(M.time,P?0:t),a.uniform1f(M.scale,f*m),a.uniform1i(M.scene,N),a.uniform4fv(M.box,H),a.uniform1fv(M.round,C),a.uniform1f(M.melt,70*f*m),a.drawArrays(a.TRIANGLES,0,3),requestAnimationFrame(K)}function J(){let e=u===1,t=u,o=d;if(u=E.clientWidth,d=E.clientHeight,!(!u||!d))if(m=Math.min(devicePixelRatio,2),s.width=Math.round(u*m),s.height=Math.round(d*m),s.style.width=u+"px",s.style.height=d+"px",a.viewport(0,0,s.width,s.height),f=Math.min(u/1e3,d/620,1),u<600&&(Object.assign(l[0],{fx:.5,fy:.36}),Object.assign(l[1],{fx:.3,fy:.66}),Object.assign(l[2],{fx:.74,fy:.84}),f=Math.min(u/460,1)),e){te(),j(0);for(let r of l)r.tx!==void 0&&(r.x=r.tx,r.y=r.ty)}else for(let r of l)r.x*=u/t,r.y*=d/o}new ResizeObserver(J).observe(E),J(),requestAnimationFrame(K);let ce=["grid","sunset","bloom"];return{setScene(e){let t=ce.indexOf(e);t<0||(N=t,Q?.(e))},fling(e,t,o){T=performance.now(),l[e].vx=t,l[e].vy=o}}}export{fe as start};
