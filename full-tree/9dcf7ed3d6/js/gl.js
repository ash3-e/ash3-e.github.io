/* A small WebGL renderer in the spirit of late-90s consoles: textured, vertex-lit, low resolution, dithered colour. */
(function (g) {
  const FT = g.FT = g.FT || {};

  /* ---- matrices (column major) ---- */
  const M = FT.M = {
    id: () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
    mul(a, b) { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; },
    chain(...m) { return m.reduce(M.mul); },
    move: (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1],
    scale: (x, y, z) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1],
    rx(a) { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; },
    ry(a) { const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; },
    rz(a) { const c = Math.cos(a), s = Math.sin(a); return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; },
    persp(fov, asp, n, f) { const t = 1 / Math.tan(fov / 2); return [t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]; },
    look(e, c, up) {
      const z = norm(sub(e, c)), x = norm(cross(up, z)), y = cross(z, x);
      return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1];
    },
    inv(m) {
      const a = m, o = new Array(16), b = [];
      const s0 = a[0] * a[5] - a[1] * a[4], s1 = a[0] * a[6] - a[2] * a[4], s2 = a[0] * a[7] - a[3] * a[4], s3 = a[1] * a[6] - a[2] * a[5], s4 = a[1] * a[7] - a[3] * a[5], s5 = a[2] * a[7] - a[3] * a[6];
      const c5 = a[10] * a[15] - a[11] * a[14], c4 = a[9] * a[15] - a[11] * a[13], c3 = a[9] * a[14] - a[10] * a[13], c2 = a[8] * a[15] - a[11] * a[12], c1 = a[8] * a[14] - a[10] * a[12], c0 = a[8] * a[13] - a[9] * a[12];
      const d = 1 / (s0 * c5 - s1 * c4 + s2 * c3 + s3 * c2 - s4 * c1 + s5 * c0);
      o[0] = (a[5] * c5 - a[6] * c4 + a[7] * c3) * d; o[1] = (-a[1] * c5 + a[2] * c4 - a[3] * c3) * d; o[2] = (a[13] * s5 - a[14] * s4 + a[15] * s3) * d; o[3] = (-a[9] * s5 + a[10] * s4 - a[11] * s3) * d;
      o[4] = (-a[4] * c5 + a[6] * c2 - a[7] * c1) * d; o[5] = (a[0] * c5 - a[2] * c2 + a[3] * c1) * d; o[6] = (-a[12] * s5 + a[14] * s2 - a[15] * s1) * d; o[7] = (a[8] * s5 - a[10] * s2 + a[11] * s1) * d;
      o[8] = (a[4] * c4 - a[5] * c2 + a[7] * c0) * d; o[9] = (-a[0] * c4 + a[1] * c2 - a[3] * c0) * d; o[10] = (a[12] * s4 - a[13] * s2 + a[15] * s0) * d; o[11] = (-a[8] * s4 + a[9] * s2 - a[11] * s0) * d;
      o[12] = (-a[4] * c3 + a[5] * c1 - a[6] * c0) * d; o[13] = (a[0] * c3 - a[1] * c1 + a[2] * c0) * d; o[14] = (-a[12] * s3 + a[13] * s1 - a[14] * s0) * d; o[15] = (a[8] * s3 - a[9] * s1 + a[10] * s0) * d;
      return o;
    },
    pt(m, p) { const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; return [(m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w, (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w, (m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]) / w, w]; }
  };
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  FT.V = { sub, dot, cross, norm };

  /* ---- mesh builder: 12 floats a vertex (position, normal, uv, colour) ---- */
  const hexes = {};
  const hex = FT.hex = h => hexes[h] || (hexes[h] = [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255]);
  class Build {
    constructor() { this.d = []; this.col = [1, 1, 1, 1]; this.m = null; this.uv = [0, 0, 1, 1]; }
    color(h, a) { const c = typeof h === 'string' ? hex(h) : h; this.col = [c[0], c[1], c[2], a === undefined ? 1 : a]; return this; }
    at(m) { this.m = m; return this; }
    rect(r) { this.uv = r; return this; }                 // the part of the texture that 0..1 maps onto
    _v(p, n, u, c) { const r = this.uv; this.d.push(p[0], p[1], p[2], n[0], n[1], n[2], r[0] + u[0] * (r[2] - r[0]), r[1] + u[1] * (r[3] - r[1]), c[0], c[1], c[2], c[3]); }
    tri(a, b, c, ua, ub, uc, o) {
      if (this.m) { a = M.pt(this.m, a); b = M.pt(this.m, b); c = M.pt(this.m, c); }
      let n = norm(cross(sub(b, a), sub(c, a)));
      if (o) { const q = this.m && !o.w ? M.pt(this.m, o) : o; if (dot(n, sub(a, q)) < 0) n = [-n[0], -n[1], -n[2]]; }
      if (this.up) n = [0, 1, 0];
      const k = this.cols || [this.col, this.col, this.col];
      this._v(a, n, ua, k[0]); this._v(b, n, ub, k[1]); this._v(c, n, uc, k[2]);
    }
    // corners in order around the quad; o = a point behind the face, so the light falls on the right side
    quad(a, b, c, d, u, o) {
      u = u || [[0, 1], [1, 1], [1, 0], [0, 0]];
      this.tri(a, b, c, u[0], u[1], u[2], o); this.tri(a, c, d, u[0], u[2], u[3], o);
    }
    // flat on the ground
    flat(x0, z0, x1, z1, y, u) { this.up = true; this.quad([x1, y, z0], [x0, y, z0], [x0, y, z1], [x1, y, z1], u); this.up = false; }
    box(x0, y0, z0, x1, y1, z1, o) {
      o = o || {}; const c = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], full = this.uv, F = f => { if (o[f]) this.rect(o[f]); else if (o.all) this.rect(o.all); };
      const sk = o.skip || '';
      if (!sk.includes('f')) { F('f'); this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], null, c); }
      if (!sk.includes('b')) { F('b'); this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], null, c); }
      if (!sk.includes('l')) { F('l'); this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], null, c); }
      if (!sk.includes('r')) { F('r'); this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], null, c); }
      if (!sk.includes('t')) { F('t'); this.quad([x1, y1, z0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1], null, c); }
      if (sk.indexOf('u') < 0 && o.u) { F('u'); this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], null, c); }
      this.uv = full;
    }
    // upright cylinder or cone
    post(x, z, y0, y1, r0, r1, n, cap) {
      n = n || 6; const c = [x, (y0 + y1) / 2, z];
      for (let i = 0; i < n; i++) {
        const a = i / n * 6.28318, b = (i + 1) / n * 6.28318, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
        this.quad([x + ca * r0, y0, z + sa * r0], [x + cb * r0, y0, z + sb * r0], [x + cb * r1, y1, z + sb * r1], [x + ca * r1, y1, z + sa * r1], [[i / n, 1], [(i + 1) / n, 1], [(i + 1) / n, 0], [i / n, 0]], c);
        if (cap) this.tri([x, y1, z], [x + ca * r1, y1, z + sa * r1], [x + cb * r1, y1, z + sb * r1], [.5, .5], [.5 + ca / 2, .5 + sa / 2], [.5 + cb / 2, .5 + sb / 2], c);
      }
    }
    get count() { return this.d.length / 12; }
  }
  FT.Build = Build;

  /* ---- loose things in the wind ----
     A corner that can move says so with its alpha: 1 + kind + looseness (0 to .98). What stands still has 1 or less and costs nothing. Who writes them: K.loose, K.hang and K.frond in trackkit.js.
       kind 0 wood: leans with the wind and sways      1 leaves of a tree: the same, and they tremble      2 grass, corn: gives way much sooner      3 cloth that is tied, an edge of it: flaps
            4 cloth on a pole or a string: its normal is the way from there to this corner, so it hangs in still air and streams out in a storm
            5, 6 palm leaves, the part that rises and the part that falls: the normal's length holds the way from the middle of the crown and to the side, so that a leaf can turn round the crown
     looseness: 1 = moves 6 m in a wind that takes everything. A thing h metres high needs about .09 h at its top (wood), .14 h (grass), and less further down, growing with the height: then nothing comes apart.
     Beside the strip things lean over the wall only a little, or they would hide the cars.
     uBlow = where the wind goes (x, z), its force ((metres a second / 8) squared), how lively (0: nothing here is loose). uBeat = four clocks: gusts, swaying, cloth, leaves. uFall = these are shadows: laid on the ground along the sunlight */
  const WIND = `uniform vec4 uBlow,uBeat;uniform vec3 uFall;
void blow(inout vec3 p,inout vec3 n,float q){
vec2 d=uBlow.xy,c=vec2(-d.y,d.x),r=d;float s=uBlow.z,f=uBlow.w*min(1.,s*20.),k=floor(q),w=q-k,l=0.,m=0.;vec3 h=p,D=vec3(d.x,0.,d.y),C=vec3(c.x,0.,c.y);
if(k>4.5){l=length(n);float i=floor(l);m=(l-i-.5)*4.;l=i*.005-2.05;r=normalize(n.xz)*(k>5.5?1.:-1.);h.xz-=r*l+vec2(-r.y,r.x)*m;}
else if(k>3.5)h-=n;
bool y=k>1.5&&k<4.5;float a=h.x*.11*sign(d.x)+h.z*.035-uBeat.x,g=sin(a)*.65+sin(a*2.+h.z*.06)*.35,b=uBeat.y+h.x*.33+h.z*.27,z=uBeat.z+h.x*1.7+h.z*1.1+h.y*.8,A=f*.28*s/(s+.6);
float e=(y?.8*s/(s+2.6):s/(s+14.))*(1.+.25*f*g),j=(y?.2:.14)*f*s/(s+1.7),L=max(abs(h.x)-8.,.1)*.55;
vec2 o=(d*(e+j*(sin(b)*.7+sin(b*2.+h.x)*.3))+c*j*.5*sin(b+h.z*.4+1.))*w*6.*mix(1.,L/(L+e*3.),max(0.,-d.x*sign(h.x)));
if(k>4.5){float u=s/(s+9.),t=uBeat.w+h.x*1.3+h.z*.9+r.x*4.+r.y*3.,B=f*(.025+.13*s/(s+5.));vec3 v=normalize(vec3(r.x,0.,r.y)*(1.-u)+D*u*1.4+vec3(0.,u*(1.-dot(r,d))*.35,0.));
v.xz+=vec2(-v.z,v.x)*B*sin(t-l*.9);v.y+=B*.8*sin(t+1.9-l*1.4);v=normalize(v);vec2 x=normalize(v.xz+c*1e-4);p=vec3(h.x,p.y,h.z)+v*l;p.xz+=vec2(-x.y,x.x)*m*(1.-.3*u);}
else if(k>3.5){l=length(n);if(l>.01){A/=1.+s*.06;vec3 v=normalize(n/l+D*s*(1.+.35*f*g));z-=l*3.4;v+=C*A*sin(z)+D*A*.3*sin(z+2.1);v.y+=A*.5*sin(z+1.7);p=h+normalize(v)*l;}n=vec3(0.,1.,0.);}
else if(k>2.5)p+=(D*.6+vec3(0.,.8,0.))*A*w*6.*sin(z);
else if(k>.5)p+=f*(.02+.13*s/(s+2.))*min(w*3.,1.)*vec3(sin(uBeat.w+p.x*3.1+p.y*2.3),.6*sin(uBeat.w+p.z*2.9+p.x*1.7),sin(uBeat.w+p.z*3.7-p.y*1.9+2.));
p.xz+=o;p.y-=2.5*e*e*w;}
`;
  /* ---- shaders ---- */
  const VS = `attribute vec3 aP,aN;attribute vec2 aU;attribute vec4 aC;
uniform mat4 uVP,uM;uniform vec3 uSun,uSunC,uSky,uGnd,uEye;uniform vec2 uFog,uOff;uniform float uGloss,uLit;
varying vec2 vU;varying vec4 vC;varying float vF;varying vec3 vS;
${WIND}void main(){vec3 p=aP,q=aN;float al=aC.a;if(uBlow.w>0.){if(al>1.0005)blow(p,q,al-1.);al=min(al,1.);if(uFall.z>0.)p=vec3(p.x+uFall.x*(p.y-.026),.026,p.z+uFall.y*(p.y-.026));}
vec4 w=uM*vec4(p,1.);vec3 n=normalize(mat3(uM[0].xyz,uM[1].xyz,uM[2].xyz)*q);
vec3 l=mix(uGnd,uSky,n.y*.5+.5)+uSunC*max(dot(n,uSun),0.);
vC=vec4(aC.rgb*mix(vec3(1.),l,uLit),al);
vec3 v=normalize(uEye-w.xyz);vS=uSunC*pow(max(dot(reflect(-uSun,n),v),0.),18.)*uGloss+uSky*pow(1.-max(dot(n,v),0.),3.)*uGloss*.5;
vU=aU+uOff;vF=clamp((distance(uEye,w.xyz)-uFog.x)/(uFog.y-uFog.x),0.,1.);gl_Position=uVP*w;}`;
  const FS = `precision mediump float;varying vec2 vU;varying vec4 vC;varying float vF;varying vec3 vS;
uniform sampler2D uT,uT2;uniform vec3 uFogC;uniform float uAlpha,uCut,uBlur,uDither,uFlat;
float bay(vec2 p){vec2 q=mod(floor(p),4.);float a=mod(q.x+q.y*2.,4.);float b=mod(q.x*3.+q.y,4.);return (a*4.+b)/16.;}
void main(){vec4 t=texture2D(uT,vU);if(uBlur>0.)t=mix(t,texture2D(uT2,vU),uBlur);
if(uCut>0.&&t.a*vC.a<uCut)discard;
vec3 c=mix(t.rgb*vC.rgb+vS,vC.rgb,uFlat);c=mix(c,uFogC,vF*vF);
if(uDither>0.)c=floor(c*uDither+bay(gl_FragCoord.xy)*.9)/uDither;
gl_FragColor=vec4(c,mix(t.a*vC.a,vC.a,uFlat)*uAlpha);}`;
  /* The same with holes: things that stand between the camera and a car (uSee, from about a metre up) go away around it, with a dithered rim. uH = middle in pixels, 1 / radius, 1 / distance of the car (a hole nobody needs: 100).
     uSee = R.near: whatever is closer than that many metres to the camera goes away as well, so no tree top ever fills the picture in the last move.
     A program of its own, so the normal race picture pays nothing for it. */
  const VX = VS.replace('varying float vF;', 'varying float vF;varying float vY;').replace('gl_Position=', 'vY=w.y;gl_Position='), FX = FS.replace('uniform sampler2D', 'varying float vY;uniform vec4 uH[2];uniform float uSee;uniform sampler2D').replace('void main(){', `void main(){if(uSee>0.&&vY>1.1){vec2 p=gl_FragCoord.xy,d=(p-uH[0].xy)*uH[0].z,e=(p-uH[1].xy)*uH[1].z;float a=gl_FragCoord.w>uH[0].w?1.-dot(d,d):0.,b=gl_FragCoord.w>uH[1].w?1.-dot(e,e):0.;if(max(max(a,b)*2.4*min(vY-1.1,1.),gl_FragCoord.w*uSee*2.-2.)>bay(p)+.04)discard;}
`);

  FT.makeRenderer = function (canvas) {
    const opt = { alpha: false, antialias: false, stencil: true, depth: true, powerPreference: 'high-performance', preserveDrawingBuffer: false };
    const gl = canvas.getContext('webgl', opt) || canvas.getContext('experimental-webgl', opt);
    if (!gl) return null;
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const make = (v, f) => {
      const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, v)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, f));
      ['aP', 'aN', 'aU', 'aC'].forEach((n, i) => gl.bindAttribLocation(pr, i, n));
      gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
      gl.useProgram(pr); const U = {}; for (let i = 0, n = gl.getProgramParameter(pr, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(pr, i).name; U[a] = gl.getUniformLocation(pr, a); }
      gl.uniform1i(U.uT, 0); gl.uniform1i(U.uT2, 1); return { pr, U };
    };
    const plain = make(VS, FS); let open = null, U = plain.U, see = false;                       // open: the program with the holes, made when the menus are up (R.ready) or when it is first needed
    for (let i = 0; i < 4; i++) gl.enableVertexAttribArray(i);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    const R = { gl, U, dither: 40, draws: 0, xray: null, near: 0, ready() { if (!open) try { open = make(VX, FX); } catch (_) { open = plain; } } };

    // a shader program for somebody else: { pr, U }. The four attributes are always aP 0, aN 1, aU 2, aC 3. It leaves its own program on, so put R.prog back afterwards
    R.program = make;
    R.mesh = function (b) {
      const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(b.d), gl.STATIC_DRAW);
      return { buf, n: b.d.length / 12 };
    };
    R.stream = function (max) { const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, max * 48, gl.DYNAMIC_DRAW); return { buf, n: 0, live: true }; };
    R.fill = function (m, arr) { gl.bindBuffer(gl.ARRAY_BUFFER, m.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, arr instanceof Float32Array ? arr : new Float32Array(arr)); m.n = arr.length / 12; };
    R.free = m => gl.deleteBuffer(m.buf);
    // chunky up close, smooth in the distance
    R.tex = function (cv, o) {
      o = o || {}; const t = o.into || gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
      const w = o.repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, o.soft ? gl.LINEAR : gl.NEAREST);
      if (o.flat) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      else { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, o.crisp ? gl.NEAREST_MIPMAP_LINEAR : gl.LINEAR_MIPMAP_LINEAR); }   // crisp: hard pixels even when shrunk
      // anisotropic filtering would smooth the pixels on some graphics drivers, so only for soft pictures
      const an = o.soft && o.aniso && gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4);
      return t;
    };
    R.size = function (w, h) { if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } };
    R.begin = function (vp, eye, env, view) {
      R.draws = 0; const v = view || [0, 0, canvas.width, canvas.height]; R.vp = vp; R.eye = eye; R.env = env; R.view = v;            // for parts that draw with shaders of their own
      gl.viewport(v[0], v[1], v[2], v[3]); gl.enable(gl.SCISSOR_TEST); gl.scissor(v[0], v[1], v[2], v[3]);
      const f = env.fogC; gl.clearColor(f[0], f[1], f[2], 1); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
      const x = R.xray; if (x) R.ready(); const q = x ? open : plain; see = !!x && open !== plain; U = R.U = q.U; R.prog = q.pr;            // R.prog: who uses a shader of his own puts this one back. R.xray = 8 numbers: the holes for this picture, see above
      gl.useProgram(q.pr); if (see) { gl.uniform4fv(U['uH[0]'], x); gl.uniform1f(U.uSee, 0); } gl.uniformMatrix4fv(U.uVP, false, vp); gl.uniform3fv(U.uEye, eye);
      gl.uniform3fv(U.uSun, norm(env.sun)); gl.uniform3fv(U.uSunC, env.sunC); gl.uniform3fv(U.uSky, env.sky); gl.uniform3fv(U.uGnd, env.gnd);
      gl.uniform2fv(U.uFog, env.fog); gl.uniform3fv(U.uFogC, env.fogC); gl.uniform1f(U.uDither, R.dither);
      gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
    };
    /* The wind for everything that is drawn with wind: 1 from now on. w = [x, z] in metres a second, gusts included, t = seconds. The clocks run faster in a stronger wind and never jump. Who asked for less motion sees things lean, but hardly flutter */
    const air = new Float32Array(8), still = !!(g.matchMedia && g.matchMedia('(prefers-reduced-motion: reduce)').matches); let airAt = 0; air[0] = 1; air[3] = still ? .2 : 1;
    R.blow = function (w, t) {
      const x = w ? w[0] : 0, z = w ? w[1] : 0, v = Math.hypot(x, z), dt = Math.max(0, Math.min(.1, t - airAt)); airAt = t; if (v > .01) { air[0] = x / v; air[1] = z / v; } air[2] = v * v / 64;
      for (let i = 0; i < 4; i++) air[4 + i] = (air[4 + i] + dt * (i ? i > 1 ? i > 2 ? 7 + v * .5 : 5 + v * .75 : 2.1 + v * .03 : .35 + v * .075)) % 6.283185307;
    };
    const ID = M.id();
    /* o: m matrix, gloss, unlit, cut (alpha test), alpha, blend ('mix' | 'add'), tex2 + blur, off (uv scroll), bias, flat, see (may get a hole when it hides a car), wind (1: has loose things, [x, z]: their shadows, how far they fall for a metre of height) */
    R.draw = function (mesh, tex, o) {
      if (!mesh || !mesh.n) return; o = o || {};
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buf);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 48, 0); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 48, 12); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 48, 24); gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 48, 32);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
      if (o.tex2) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, o.tex2); gl.activeTexture(gl.TEXTURE0); }
      gl.uniformMatrix4fv(U.uM, false, o.m || ID); gl.uniform1f(U.uGloss, o.gloss || 0); gl.uniform1f(U.uLit, o.unlit ? 0 : 1);
      gl.uniform1f(U.uCut, o.cut || 0); gl.uniform1f(U.uAlpha, o.alpha === undefined ? 1 : o.alpha); gl.uniform1f(U.uBlur, o.tex2 ? o.blur || 0 : 0);
      if (see) gl.uniform1f(U.uSee, o.see ? Math.max(1, R.near) : 0); gl.uniform1f(U.uFlat, o.flat ? 1 : 0); gl.uniform2f(U.uOff, o.off ? o.off[0] : 0, o.off ? o.off[1] : 0);
      if (o.blend) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, o.blend === 'add' ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); } else { gl.disable(gl.BLEND); gl.depthMask(true); }
      if (o.bias) { gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-o.bias, -o.bias * 2); }
      /* R.marking = true while the racing cars are drawn: their pixels are remembered. Things drawn with clear: 1 (smoke, fireballs) stay off those pixels, so nothing makes a car flicker or vanish */
      const mark = R.marking && !o.blend; if (mark || o.clear) { gl.enable(gl.STENCIL_TEST); gl.stencilFunc(mark ? gl.ALWAYS : gl.NOTEQUAL, 128, mark ? 255 : 128); gl.stencilOp(gl.KEEP, gl.KEEP, mark ? gl.REPLACE : gl.KEEP); }
      const q = o.wind; if (q) { gl.uniform4f(U.uBlow, air[0], air[1], air[2], air[3]); gl.uniform4f(U.uBeat, air[4], air[5], air[6], air[7]); gl.uniform3f(U.uFall, q[0] || 0, q[1] || 0, q.length ? 1 : 0); }
      gl.drawArrays(gl.TRIANGLES, o.first || 0, o.count || mesh.n); R.draws++; if (q) gl.uniform4f(U.uBlow, 0, 0, 0, 0);
      if (mark || o.clear) gl.disable(gl.STENCIL_TEST);
      if (o.bias) gl.disable(gl.POLYGON_OFFSET_FILL);
    };
    /* A mesh squashed onto the ground along the light: one even dark shape, however many faces overlap. */
    R.shadow = function (mesh, tex, m, sun, alpha) {
      const s = norm(sun), y = 0.03, P = [1, 0, 0, 0, -s[0] / s[1], 0, -s[2] / s[1], 0, 0, 0, 1, 0, s[0] / s[1] * y, y, s[2] / s[1] * y, 1];
      gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.EQUAL, 0, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR);
      R.shade = R.shade || (() => { const c = document.createElement('canvas'); c.width = c.height = 1; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 1, 1); return R.tex(c, { flat: true }); })();
      R.draw(mesh, R.shade, { m: M.mul(P, m), blend: 'mix', alpha: alpha, unlit: true, bias: 2 });
      gl.disable(gl.STENCIL_TEST);
    };
    return R;
  };
})(typeof window !== 'undefined' ? window : globalThis);
