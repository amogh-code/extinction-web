// The cyanotype. Paper is painted once; prints and threads are drawn every frame in WebGL.
const NOISE = `
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+17.;a*=.5;}return s;}`;
const V_FULL = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;
const F_PAPER = `#version 300 es
precision highp float;uniform vec2 size;uniform float dpr;uniform vec4 box;out vec4 o;${NOISE}
void main(){
  vec2 p=vec2(gl_FragCoord.x,size.y*dpr-gl_FragCoord.y)/dpr;
  // the coat was brushed on by hand: bristle marks run past the edge
  float across=fbm(vec2(p.y*.09,p.x*.004))*22.+n(vec2(p.y*.7,p.x*.01))*7.;
  float down=fbm(vec2(p.x*.09+40.,p.y*.004))*16.+n(vec2(p.x*.7,p.y*.01))*5.;
  float dx=min(p.x-box.x,box.z-p.x)+across-15.,dy=min(p.y-box.y,box.w-p.y)+down-11.;
  float d=min(dx,dy);
  float coat=smoothstep(-1.5,2.5,d);
  float pool=smoothstep(26.,0.,d)*.5;
  float wash=fbm(p*.0042)*.55+fbm(vec2(p.x*.0016,p.y*.02))*.45;
  float grain=h(floor(p*dpr))*.5+n(p*1.3)*.5;
  vec3 deep=vec3(.035,.150,.305),mid=vec3(.075,.262,.455);
  vec3 blue=mix(deep,mid,smoothstep(.25,.75,wash));
  blue=mix(blue,deep*.8,pool);blue+=(grain-.5)*.035;
  vec3 paper=vec3(.957,.965,.957)+(n(p*.8)-.5)*.018+(grain-.5)*.018;
  o=vec4(mix(paper,blue,coat*(.965+.035*n(p*.25))),1);
}`;
const F_COPY = `#version 300 es
precision highp float;uniform sampler2D t;uniform vec2 res;out vec4 o;void main(){o=vec4(texture(t,gl_FragCoord.xy/res).rgb,1);}`;
const V_LINK = `#version 300 es
precision highp float;layout(location=0)in vec4 ab;layout(location=1)in vec4 look;uniform vec2 size;uniform float time;out float k;out float al;out float side;out float hot;out float ph;
void main(){
  float u=float(gl_VertexID/2)/16.;float s=float(gl_VertexID&1)*2.-1.;
  vec2 a=ab.xy,b=ab.zw;float dy=(b.y-a.y);float reach=max(abs(dy)*.5,34.);
  vec2 c=a+vec2(0,-reach),d=b+vec2(0,reach);
  vec2 p=mix(mix(mix(a,c,u),mix(c,d,u),u),mix(mix(c,d,u),mix(d,b,u),u),u);
  vec2 g=3.*mix(mix(c-a,d-c,u),mix(d-c,b-d,u),u);vec2 q=normalize(vec2(-g.y,g.x)+1e-5);
  float w=look.y*.5+.7;p+=q*s*w;
  k=u;side=s*w;al=look.x;hot=look.z;ph=look.w;
  gl_Position=vec4(p/size*vec2(2,-2)+vec2(-1,1),0,1);
}`;
const F_LINK = `#version 300 es
precision highp float;in float k;in float al;in float side;in float hot;in float ph;uniform float time;out vec4 o;
void main(){
  float run=fract(k*1.6-time*.22-ph);float pulse=smoothstep(.86,1.,run)*smoothstep(0.,.1,k)*smoothstep(1.,.9,k);
  float a=al*(.62+pulse*2.2);
  o=vec4(mix(vec3(.78,.88,.94),vec3(1.),pulse+hot),min(1.,a)*smoothstep(1.,.35,abs(side)/(abs(side)+.7)));
}`;
const V_PRINT = `#version 300 es
precision highp float;layout(location=0)in vec4 pos;layout(location=1)in vec4 uv;layout(location=2)in vec4 st;uniform vec2 size;out vec2 t;out vec2 l;out vec4 s;
void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1);l=c;s=st;t=mix(uv.xy,uv.zw,c);
  vec2 q=(c-.5)*pos.zw;float r=st.w;q=mat2(cos(r),sin(r),-sin(r),cos(r))*q;
  gl_Position=vec4((pos.xy+q)/size*vec2(2,-2)+vec2(-1,1),0,1);}`;
const F_PRINT = `#version 300 es
precision highp float;in vec2 t;in vec2 l;in vec4 s;uniform sampler2D prints;uniform vec2 px;out vec4 o;${NOISE}
void main(){
  float d=texture(prints,t).r;
  // life: 1 = white print, 0 = sunlight has reached the paper and turned it blue
  float life=s.x,want=s.y,lit=s.z;
  float g=fbm(t*vec2(60.,70.))*.72+fbm(t*vec2(260.,300.))*.28;
  float keep=smoothstep(g-.12,g+.10,life*1.16-.08);
  float rim=max(0.,d-texture(prints,t+px*2.2).r)+max(0.,d-texture(prints,t-px*2.2).r);
  float ghost=(rim*.22+d*.05)*(1.-keep);
  vec3 white=mix(vec3(.925,.962,.965),vec3(.925,.85,.55),want);
  float a=d*keep*mix(.94,1.,lit)+ghost;
  o=vec4(white,clamp(a,0.,1.));
}`;

export class Plate {
  constructor(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('no webgl2');
    this.c = canvas; this.gl = gl;
    this.paper = prog(gl, V_FULL, F_PAPER); this.copy = prog(gl, V_FULL, F_COPY);
    this.link = prog(gl, V_LINK, F_LINK); this.print = prog(gl, V_PRINT, F_PRINT);
    this.empty = gl.createVertexArray();
    this.lv = gl.createVertexArray(); this.lb = inst(gl, this.lv, [4, 4]);
    this.pv = gl.createVertexArray(); this.pb = inst(gl, this.pv, [4, 4, 4]);
    this.fb = gl.createFramebuffer(); this.ft = gl.createTexture();
  }
  sheet(img) {
    const gl = this.gl, t = (this.prints = gl.createTexture());
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, img);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    this.sw = img.width; this.sh = img.height;
  }
  resize(w, h, box) {
    const gl = this.gl, dpr = Math.min(devicePixelRatio || 1, 2);
    Object.assign(this, { w, h, dpr, box }); this.c.width = Math.round(w * dpr); this.c.height = Math.round(h * dpr);
    gl.bindTexture(gl.TEXTURE_2D, this.ft);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, this.c.width, this.c.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.ft, 0);
    gl.viewport(0, 0, this.c.width, this.c.height); gl.disable(gl.BLEND);
    gl.useProgram(this.paper); gl.uniform2f(u(gl, this.paper, 'size'), w, h); gl.uniform1f(u(gl, this.paper, 'dpr'), dpr); gl.uniform4f(u(gl, this.paper, 'box'), ...box);
    gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  draw(time, links, nl, prints, np) {
    const gl = this.gl;
    gl.viewport(0, 0, this.c.width, this.c.height); gl.disable(gl.BLEND); gl.activeTexture(gl.TEXTURE0);
    gl.useProgram(this.copy); gl.bindTexture(gl.TEXTURE_2D, this.ft); gl.uniform2f(u(gl, this.copy, 'res'), this.c.width, this.c.height);
    gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    if (nl) {
      gl.useProgram(this.link); gl.uniform2f(u(gl, this.link, 'size'), this.w, this.h); gl.uniform1f(u(gl, this.link, 'time'), time);
      gl.bindVertexArray(this.lv); gl.bindBuffer(gl.ARRAY_BUFFER, this.lb); gl.bufferData(gl.ARRAY_BUFFER, links.subarray(0, nl * 8), gl.DYNAMIC_DRAW);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 34, nl);
    }
    if (np) {
      gl.useProgram(this.print); gl.bindTexture(gl.TEXTURE_2D, this.prints); gl.uniform2f(u(gl, this.print, 'size'), this.w, this.h); gl.uniform2f(u(gl, this.print, 'px'), 1 / this.sw, 1 / this.sh);
      gl.bindVertexArray(this.pv); gl.bindBuffer(gl.ARRAY_BUFFER, this.pb); gl.bufferData(gl.ARRAY_BUFFER, prints.subarray(0, np * 12), gl.DYNAMIC_DRAW);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, np);
    }
  }
}
function prog(gl, v, f) {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
    const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o);
    if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(o));
    gl.attachShader(p, o);
  }
  gl.linkProgram(p); p.u = {}; return p;
}
const u = (gl, p, k) => (k in p.u ? p.u[k] : (p.u[k] = gl.getUniformLocation(p, k)));
function inst(gl, vao, parts) {
  const b = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b);
  const stride = parts.reduce((a, x) => a + x, 0) * 4; let o = 0;
  parts.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride, o); gl.vertexAttribDivisor(i, 1); o += n * 4; });
  return b;
}

/** Lays specimens out in rows, eaten below eaters, sized to fill the space. */
export function arrange(web, art, box, gap = 1) {
  const W = box[2] - box[0], H = box[3] - box[1], n = web.n;
  const shape = (i) => { const a = art[web.art[i]], k = 1 / Math.pow(a.w * a.h, 0.42); return [a.w * k, a.h * k]; };
  const sh = Array.from({ length: n }, (_, i) => shape(i));
  const norm = 1 / (Math.pow(150 * 150, 0.5) / Math.pow(150 * 150, 0.42)); sh.forEach((s) => { const f = norm * Math.min(1, 1.02 / (s[1] * norm), 1.75 / (s[0] * norm)); s[0] *= f; s[1] *= f; });
  const rank = (i) => (web.living[i] ? web.trophic[i] : 0.2);
  const order = [...Array(n).keys()].sort((a, b) => rank(a) - rank(b));
  const cell = (i) => Math.max(sh[i][0], 0.62) + 0.22 * gap;
  const total = order.reduce((a, i) => a + cell(i), 0);
  let best = null;
  for (let R = 3; R < 26; R++) { const S = Math.min(H / (R * 1.1), (W * R * 0.95) / (total + R * 0.4)); if (!best || S > best.S) best = { R, S }; }
  const { R, S } = best, rows = []; let k = 0, used = 0;
  for (let r = 0; r < R; r++) { const row = []; const goal = (total * (r + 1)) / R; while (k < n && (used + cell(order[k]) / 2 <= goal || r === R - 1)) { used += cell(order[k]); row.push(order[k++]); } rows.push(row); }
  const x = new Float32Array(n).fill(0.5);
  const place = (row) => { const tw = row.reduce((a, i) => a + cell(i), 0); let c = 0; for (const i of row) { x[i] = (c + cell(i) / 2) / tw; c += cell(i); } };
  rows.forEach(place);
  for (let it = 0; it < 14; it++) for (const row of it % 2 ? [...rows].reverse() : rows) {
    const want = new Map(row.map((i) => { let s = 0, w = 0; for (const d of web.diet[i]) { s += x[d.i] * d.w; w += d.w; } for (const q of web.predators[i]) { s += x[q.j] * q.w * 0.6; w += q.w * 0.6; } return [i, w ? s / w : x[i]]; }));
    row.sort((a, b) => want.get(a) - want.get(b)); place(row);
  }
  const spots = Array.from({ length: n });
  const rowH = H / R;
  rows.forEach((row, r) => {
    const tw = row.reduce((a, i) => a + cell(i), 0) * S, stretch = Math.min(1.5, (W * 0.985) / tw); let c = box[0] + (W - tw * stretch) / 2;
    row.forEach((i, q) => {
      const cw = cell(i) * S * stretch, j = Math.sin(i * 12.9 + r * 4.1);
      spots[i] = { x: c + cw / 2, y: box[3] - rowH * (r + 0.5) + j * rowH * 0.09, w: sh[i][0] * S * 0.92, h: sh[i][1] * S * 0.92, tilt: Math.sin(i * 7.7) * 0.07, cw, rowH };
      c += cw;
    });
  });
  return { spots, S };
}
