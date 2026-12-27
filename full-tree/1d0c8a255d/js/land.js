/* The country round the strips: what the camera sees past the fences when it looks up after a win.
   Everything lies where it lies in reality (landmap.js, made from public USGS maps by tools/land/make.mjs): hills, woods, fields, ponds, roads, buildings.
     L = FT.land(R, id, t)     t = the strip (for its colours and its sun)        L.ready()  builds it, once, behind the curtain
     L.draw(o)                 o as T.sky makes it: { vp, eye, c, time, wind, wet, kind, light, flash }. Ground, woods, buildings, traffic, in bad light also the lamps. The caller has set the far view and the haze
     L.glow(...)               at night, after everything else that is far away: windows, headlights, lamps, added on top
     L.rings, L.hd             the far hills and the compass direction, for the sky (sky.js)      L.high(x, z) = height of the ground      L.info = what it costs      L.free()
     FT.landMap(D)             the numbers of landmap.js unpacked, without drawing anything (for tests too)
   Three small shader programs of its own: GROUND looks up what grows at a place (kind map) and picks one of six tones of it, so edges stay sharp from close by; far away it uses a picture of the whole map that it has painted itself once.
   The same program draws a second time, lifted to the height of the trees, as a roof of leaves over the inside of the woods. CARD draws everything that is a flat picture and always turns to the camera: trees, animals, poles, shadows, wires. SPARK draws lamps. */
(function (g) {
  const FT = g.FT = g.FT || {}, { Art, tone, blend, hash, field } = FT.ART || {}, Build = FT.Build, TAU = Math.PI * 2;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, k) => a + (b - a) * k, smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };

  /* ---- the map ---- */
  const bytes = s => { const b = g.atob(s), o = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) o[i] = b.charCodeAt(i); return o; };
  const unpack = (s, n) => { const q = bytes(s), o = new Uint8Array(n); let k = 0; for (let i = 0; i < q.length;) { const v = q[i++]; if (v < 128) for (let c = v + 1; c > 0; c--) o[k++] = q[i++]; else { o.fill(q[i++], k, k + v - 126); k += v - 126; } } return o; };
  const inside = (x, z, p) => { let c = false; for (let i = 1, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1] > z !== p[j + 1] > z && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; };      // p[0] = the kind
  const box4 = p => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 1; i < p.length; i += 2) { a = Math.min(a, p[i]); c = Math.max(c, p[i]); b = Math.min(b, p[i + 1]); d = Math.max(d, p[i + 1]); } return [a, b, c, d]; };
  FT.landMap = D => {
    const N = D.nx * D.nz, K = {}, W = (D.hx - 1) * D.hs, H = (D.hz - 1) * D.hs, B = D.box; [...D.kinds].forEach((k, i) => K[k] = i); const wood = K.w;                                     // from this kind on it is woods
    const raw = new Uint8Array(N); { const q = bytes(D.c); let n = 0; for (const v of q) { raw.fill(v >> 4, n, n + (v & 15) + 1); n += (v & 15) + 1; } }
    // traced areas lie on top, the first one of the list wins
    const C = raw.slice(); for (let f = D.fix.length - 1; f >= 0; f--) { const p = D.fix[f], b = box4(p), v = K[p[0]]; for (let j = Math.max(0, Math.floor((b[1] - D.z0) / D.cell)); j < D.nz && D.z0 + j * D.cell < b[3]; j++) for (let i = Math.max(0, Math.floor((b[0] - D.x0) / D.cell)); i < D.nx && D.x0 + i * D.cell < b[2]; i++) if (inside(D.x0 + (i + .5) * D.cell, D.z0 + (j + .5) * D.cell, p)) C[j * D.nx + i] = v; }
    let woods = 0; for (let i = 0; i < N; i++) if (C[i] >= wood) woods++; const bits = unpack(D.see, woods + 7 >> 3), see = new Uint8Array(N); for (let i = 0, n = 0; i < N; i++) if (C[i] >= wood) { see[i] = bits[n >> 3] >> (n & 7) & 1; n++; }
    const steps = unpack(D.h, D.hx * D.hz), h = new Float32Array(D.hx * D.hz); for (let i = 0; i < h.length; i++) h[i] = (i % D.hx ? h[i - 1] : i ? h[i - D.hx] : 0) + (steps[i] - 128) / 2;                 // the first of a row counts from the first of the row before
    /* the lines of the ground mesh: every 100 m, and along the edges of the strip's own scenery, which leaves a hole of just that size and is flat (0) at its edge. high() follows its triangles exactly, so nothing floats and roads don't drown */
    const lines = (a, n, x) => { const o = []; for (let i = 0; i < n; i++) o.push(a + i * D.hs); for (const v of x) if (!o.includes(v)) o.push(v); return o.sort((p, q) => p - q); }, gx = lines(D.x0, D.hx, [B[0], B[2]]), gz = lines(D.z0, D.hz, [B[1], B[3]]), find = (l, len) => { const o = new Uint8Array(len / 2 + 1); for (let i = 0, k = 0; i < o.length; i++) { while (k < l.length - 2 && l[k + 1] <= l[0] + i * 2) k++; o[i] = k; } return o; }, fx = find(gx, W), fz = find(gz, H);
    const nx = gx.length, V = new Float32Array(nx * gz.length); gz.forEach((z, j) => gx.forEach((x, i) => { if (x >= B[0] && x <= B[2] && z >= B[1] && z <= B[3]) return; const u = clamp((x - D.x0) / D.hs, 0, D.hx - 1.001), v = clamp((z - D.z0) / D.hs, 0, D.hz - 1.001), a = u | 0, b = v | 0, o = b * D.hx + a; V[j * nx + i] = lerp(lerp(h[o], h[o + 1], u - a), lerp(h[o + D.hx], h[o + D.hx + 1], u - a), v - b); }));
    const high = (x, z) => { x = clamp(x, D.x0, D.x0 + W - .01); z = clamp(z, D.z0, D.z0 + H - .01); const i = fx[(x - D.x0) / 2 | 0], j = fz[(z - D.z0) / 2 | 0], u = (x - gx[i]) / (gx[i + 1] - gx[i]), v = (z - gz[j]) / (gz[j + 1] - gz[j]), o = j * nx + i, a = V[o], b = V[o + 1], c = V[o + nx], d = V[o + nx + 1]; return u >= v ? a + (b - a) * u + (d - b) * v : a + (d - c) * u + (c - a) * v; };
    const cell = (x, z) => { const i = Math.floor((x - D.x0) / D.cell), j = Math.floor((z - D.z0) / D.cell); return i < 0 || j < 0 || i >= D.nx || j >= D.nz ? -1 : j * D.nx + i; };
    return { D, K, W, H, N, wood, raw, C, see, h, gx, gz, V, high, cell, kind: (x, z) => { const n = cell(x, z); return n < 0 ? K.g : C[n]; }, inBox: (x, z, m) => x > B[0] - m && x < B[2] + m && z > B[1] - m && z < B[3] + m };
  };

  /* ---- colours: each place at the time of year of its strip, dark to light. woods: [shape, tones, how often]. The letters are the kinds of ground, see make.mjs ---- */
  const LOOK = {
    keystone: { g: ['#4f7428', '#6b9234', '#8aad45', '#a9c25a'], s: ['#a08038', '#c0a04c', '#dabd66', '#eed68c'], c: ['#3f7a2c', '#579638', '#76b04a', '#93c45c'], b: ['#5a3d2a', '#745036', '#8c6545', '#a47c58'], m: ['#6a7434', '#8a8c42', '#a8a455', '#c2ba6a'], r: ['#6e7034', '#8c8844', '#aca258', '#c8bc78'], t: ['#7a8038', '#98984a', '#b2ac5c', '#c8c074'], d: ['#8a7c64', '#a59779', '#beb092', '#d6caae'], road: '#77777a', a: ['#2c5c86', '#3f78a4', '#62a0c4', '#9cc8dc'],
      woods: [['leaf', ['#4a1a12', '#8a2c16', '#c04a1c', '#e87c2c', '#ffb552'], 3], ['leaf', ['#5e340e', '#9c5c18', '#d49028', '#f3bf45', '#ffe88a'], 3], ['leaf', ['#22381a', '#3f6426', '#648a32', '#90b046', '#c4d468'], 3], ['leaf', ['#43200f', '#74381a', '#a85a28', '#d0843e', '#eeb06c'], 2], ['fir', ['#122a1e', '#1f4630', '#2f6240', '#4a8250', '#7cac6c'], 1]] },
    quaker: { g: ['#26462a', '#345c34', '#447340', '#5a8a4e'], s: ['#6d6440', '#847a4c', '#9a8f5c', '#aca06c'], c: ['#22502c', '#306838', '#428046', '#589656'], b: ['#3c3034', '#4c3e40', '#5e4d4c', '#6e5c5a'], m: ['#38503c', '#486448', '#5a7856', '#6c8a64'], r: ['#40543a', '#526848', '#667c56', '#788e64'], t: ['#4a5c3c', '#60704a', '#788658', '#8e9a68'], d: ['#5a5450', '#6e6660', '#827a70', '#968c80'], road: '#54545e', a: ['#10203c', '#182e54', '#24426e', '#4c6c98'], p: ['#5c5c66', '#6a6a74', '#787882', '#868690'],
      woods: [['leaf', ['#0c1d18', '#142e22', '#1e442e', '#2e5e3a', '#4c8450'], 5], ['leaf', ['#0e2018', '#183422', '#264c2c', '#386638', '#5a8c4a'], 4], ['leaf', ['#101c1c', '#1a3028', '#264636', '#365e44', '#548460'], 2], ['fir', ['#0a1818', '#122824', '#1c3c32', '#2a5442', '#447856'], 1]] },
    moroso: { g: ['#3a8a34', '#56a63e', '#76be4c', '#98d262'], s: ['#b8a45a', '#d0bc6e', '#e2d088', '#f0e2a4'], c: ['#2f8a3a', '#42a044', '#5ab650', '#76c862'], b: ['#8a7a5a', '#a4926e', '#bca984', '#d2c09c'], m: ['#5e6e2e', '#7c8436', '#a09e46', '#c8bc5c'], r: ['#7a8a3c', '#949e4a', '#aeb25c', '#c4c672'], t: ['#7c8436', '#9a9c42', '#b8b254', '#d2c86c'], d: ['#b0a27c', '#c8ba92', '#dccfa8', '#eee4c4'], road: '#8e8e8c', a: ['#1a4a5c', '#256478', '#3f8c9c', '#8cc8d0'],
      woods: [['pine', ['#12301f', '#255634', '#387442', '#549254', '#8ac07c'], 5], ['bald', ['#2c4a38', '#426650', '#5e846a', '#84a888', '#b2ccaa'], 3], ['pine', ['#18382a', '#2c603c', '#427e4a', '#609c5c', '#94c87e'], 3], ['palm', ['#1a441f', '#2c6a2c', '#468a38', '#6cac48', '#a4d468'], 2], ['oak', ['#16351e', '#26562c', '#3a7638', '#58964a', '#86b864'], 2]] }
  };
  for (const n in LOOK) { const L = LOOK[n]; L.p = L.p || ['#9a968c', '#aeaaa0', '#c0bcb0', '#d2cec2']; }
  // how a kind looks: [patches, grain, rows, mean tone] [other kind in the bands of a slope, standing water, is water, terraces] [puddles in the rain, how much darker when wet, how much it shines when wet]
  const WAYS = { g: [[.8, .55, .1, .5], [0, 0, 0, 0], [.05, .14, .25]], s: [[.35, .4, .55, .56], [0, 0, 0, 0], [.12, .28, .3]], c: [[.35, .35, .45, .5], [0, 0, 0, 0], [.08, .18, .3]], b: [[.45, .4, .6, .5], [0, 0, 0, 0], [.2, .34, .45]], a: [[.4, .3, 0, .35], [0, 0, 1, 0], [0, 0, 0]], m: [[1, .6, .1, .52], [0, .12, 0, 0], [.3, .18, .4]], p: [[.3, .5, 0, .55], [0, 0, 0, 0], [.22, .34, .7]],
    h: [[.7, .55, 0, .55], [0, 0, 0, 0], [.06, .16, .3]], r: [[1.1, .8, 0, .5], [0, 0, 0, 0], [.08, .18, .25]], t: [[.5, .35, .08, .55], [0, 0, 0, .34], [.04, .16, .25]], d: [[.6, .55, 0, .55], [0, 0, 0, 0], [.26, .3, .5]], x: [[.7, .55, 0, .52], [0, 0, 0, 0], [.05, .14, .25]] };

  /* ---- shaders ---- */
  const HEAD = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
`, BAY = 'float bay(vec2 p){vec2 q=mod(floor(p),4.);float a=mod(q.x+q.y*2.,4.),b=mod(q.x*3.+q.y,4.);return(a*4.+b)/16.;}', CLOUD = 'float cloud(vec2 p){return 1.-uPuffs*smoothstep(.02,.5,sin(p.x*.0041+p.y*.0012+uTime*.045)*sin(p.y*.0034-p.x*.0015+uTime*.031+1.7)+.35*sin(p.x*.011-p.y*.009+uTime*.07));}';
  const GV = `attribute vec3 aP,aN;uniform mat4 uVP;uniform vec3 uSun;uniform float uLift,uTime,uPuffs;varying vec3 vP,vN;varying float vD;${CLOUD}
void main(){vP=aP+vec3(0.,uLift,0.);vN=aN;vD=max(dot(aN,uSun),0.)*cloud(aP.xz);gl_Position=uVP*vec4(vP,1.);}`;
  const GF = HEAD + `varying vec3 vP,vN;varying float vD;uniform sampler2D uN,uK,uC,uB;uniform vec4 uMap,uBox;uniform vec3 uEye,uFogC,uShine,uDim,uSun,uSunC,uSky,uGnd;uniform vec2 uFog,uShade;uniform float uTime,uWet,uSnow,uDot,uPass,uDither,uBand,uSpill,uFir;${BAY}
vec4 C(float i,float r){return texture2D(uC,vec2((i+.5)/16.,(r+.5)/64.));}
void main(){vec2 p=vP.xz;float dist=length(uEye-vP);vec4 a=texture2D(uN,p/512.),b=texture2D(uN,p/90.);
vec2 q=(p+(a.rg-.5)*9.+(b.rg-.5)*6.-uMap.xy)*uMap.zw;vec4 k=texture2D(uK,q);float n=floor(k.r*255.+.5),w=floor(k.a*255.+.5),deep=step(64.,w);w-=64.*deep;
if(uPass>.5&&uPass<1.5&&deep<.5)discard;
bool wood=n>11.5;vec4 o=C(9.,n);vec2 g=floor(vec2(p.x/190.+p.y/900.,p.y/230.-p.x/800.));float h=fract(sin(dot(g,vec2(12.9898,78.233)))*43758.5453),t=h*3.1416;
if(o.x>0.&&fract((vP.y+(a.g-.5)*9.)/uBand)>.5){n=floor(o.x*255.+.5);o=C(9.,n);}
vec4 m=C(8.,n),x=C(10.,n);vec2 e=vec2(cos(t),sin(t));float wt=o.y+uWet*x.r,pool=o.z>.5?1.:wt>.001?step(a.b*.7+b.r*.3,.16+.64*wt):0.;
vec4 r=texture2D(uN,wood?p/58.:pool>.5?p/64.+uTime*vec2(.004,.007):vec2(dot(p,e)/900.,dot(p,vec2(-e.y,e.x))/58.));
float s=wood?r.a*.9+(a.r-.5)*.45+(b.b-.5)*.2:m.a+(a.r+a.g-1.)*m.r+(b.b-.5)*m.g+(b.r-.5)*m.r*.7+(r.g-.5)*m.b*1.6;
if(o.w>0.){float y=fract(vP.y/3.6+(b.r-.5)*.1);s+=o.w*(step(.70,y)*step(y,.84)-step(.84,y));}
if(wood){if(uPass<.5)s*=.42;if(w<20.5&&w+uFir<20.5&&b.r>.56)w=16.+mod(w-15.+step(.5,a.g),4.);}if(pool>.5){s=.3+(r.r-.5)*.7+(b.g-.5)*.5;n=4.;}
vec3 c=C(clamp(floor(s*6.),0.,5.),wood?w:n).rgb;float sh=!wood&&uPass!=1.&&texture2D(uK,q+uShade*uMap.zw).r*255.>11.5?1.:0.;
if(uPass>1.5){gl_FragColor=vec4(c*(1.-sh*.3),pool);return;}
vec3 V=(uEye-vP)/max(dist,1.);float f=smoothstep(3.,12.,dist*uDot/max(dot(V,vN),.01));vec4 M=texture2D(uB,(p-uMap.xy)*uMap.zw);c=mix(c,M.rgb,f);pool=mix(pool,M.a,f);sh*=1.-f;
float fr=1.-clamp(V.y,0.,1.);fr*=fr*fr;c*=1.-uWet*x.g*(1.-pool);c=mix(c,vec3(.93,.95,1.),step(1.01-uSnow*.29,b.b)*(1.-pool)*(1.-f*.5));
vec3 l=(mix(uGnd,uSky,vN.y*.5+.5)+uSunC*vD*(1.-sh*.75))*mix(uDim,vec3(.58),uSpill*(1.-smoothstep(0.,130.,length(max(max(uBox.xy-p,p-uBox.zw),0.)))));c*=l;
float d=pow(max(dot(vec3(-V.x,V.y,-V.z),uSun),0.),7.);c=mix(c,uShine,max(pool*.72,uWet*x.b*.8)*fr)+uSunC*pool*d*step(.93-.42*d,r.b*.5+b.b*.5)*(1.-f);
f=clamp((dist-uFog.x)/(uFog.y-uFog.x),0.,1.);c=mix(c,uFogC,f*f);gl_FragColor=vec4(floor(c*uDither+bay(gl_FragCoord.xy)*.9)/uDither,1.);}`;
  /* a card: aP = where it stands, aN = this corner in centimetres, aC = palette row, light, chance, what it is: 0 a plant that bends in the wind, 1 stands still, 2 thin, never less than a dot wide, 3 lies on the ground, 4 a wire */
  const CV = `attribute vec3 aP;attribute vec2 aN,aU;attribute vec4 aC;uniform mat4 uVP;uniform vec3 uEye,uSun,uSunC,uSky,uGnd,uDim,uMove;uniform vec2 uFog,uWind,uStep;uniform float uTime,uPuffs;varying vec2 vU;varying vec3 vL;varying vec4 vS;varying float vF;${CLOUD}
void main(){float f=floor(aC.w*255.+.5);vec3 p=aP+uMove;vec2 o=aN*.01,d=uEye.xz-p.xz;float l=max(length(d),1.);d/=l;
if(f>3.5)p.y+=sign(o.y)*max(.04,l*.0009);else if(f>2.5)p.xz+=o;else{if(f>1.5)o=sign(o)*max(abs(o),vec2(l*.00085));float e=f>1.5?0.:clamp((uEye.y-p.y)/l,0.,1.2)*.7;
if(f<.5){float k=max(o.y,0.);p.xz+=(uWind*(.62+.38*sin(uTime*(1.3+length(uWind)*.09)+aC.z*6.3+aP.x*.03))+.8*vec2(sin(uTime*1.1+aC.z*6.3),0.))*k*k*.0004;}
p+=vec3(d.y,0.,-d.x)*o.x+normalize(vec3(-d.x*e,1.,-d.y*e))*o.y;}
vec2 s=normalize(uSun.xz+1e-4);vL=(mix(uGnd,uSky,.95)+uSunC*uSun.y*cloud(aP.xz))*uDim*aC.y*1.6;vS=vec4(floor(aC.x*255.+.5),dot(s,vec2(d.y,-d.x)),dot(s,d),f);vU=aU+uStep;vF=clamp((distance(uEye,p)-uFog.x)/(uFog.y-uFog.x),0.,1.);gl_Position=uVP*vec4(p,1.);}`;
  const CF = HEAD + `varying vec2 vU;varying vec3 vL;varying vec4 vS;varying float vF;uniform sampler2D uT,uC;uniform vec3 uFogC;uniform float uDither,uSide,uSnow;${BAY}
void main(){vec4 t=texture2D(uT,vU);if(t.a<.45||vS.w>2.5&&vS.w<3.5&&mod(floor(gl_FragCoord.x)+floor(gl_FragCoord.y),2.)<.5)discard;
float s=t.r+((t.g-.5)*vS.y*.62+vS.z*.07)*uSide,i=t.b>.5?(s>.5?7.:6.):clamp(floor(s*6.),0.,5.);vec3 c=texture2D(uC,vec2((i+.5)/16.,(vS.x+.5)/64.)).rgb;if(vS.w<.5)c=mix(c,vec3(.93,.95,1.),step(1.6-uSnow*1.1,s));
c=mix(c*vL,uFogC,vF*vF);gl_FragColor=vec4(floor(c*uDither+bay(gl_FragCoord.xy)*.9)/uDither,1.);}`;
  // a lamp: aP = where, aN = corner and size, aU = blinks (0 no, else its place in the second) and how much taller than wide
  const SV = 'attribute vec3 aP,aN;attribute vec2 aU;attribute vec4 aC;uniform mat4 uVP;uniform vec3 uEye,uRight,uUp;uniform vec2 uFog;uniform float uTime,uLeast,uPower;varying vec2 vU;varying vec4 vC;void main(){float l=distance(uEye,aP),s=max(aN.z,l*uLeast),f=clamp((l-uFog.x)/(uFog.y-uFog.x),0.,1.),b=aU.x>0.?smoothstep(-.1,.5,sin(uTime*3.4+aU.x*6.28)):1.;vU=aN.xy;vC=vec4(aC.rgb,aC.a*b*(1.-f*f)*uPower);gl_Position=uVP*vec4(aP+(uRight*aN.x+uUp*(aN.y*aU.y-aU.y+1.))*s,1.);}';
  const SF = HEAD + `varying vec2 vU;varying vec4 vC;${BAY}void main(){float k=1.-length(vU);if(k<=0.)discard;gl_FragColor=vec4(vC.rgb,floor(pow(k,1.6)*vC.a*8.+bay(gl_FragCoord.xy)*.9)/8.);}`;
  // made once for a renderer, for all strips. The compiler starts as soon as a strip is loaded and is only asked for the result when the country is built, so nobody waits for it
  const begin = R => { if (R.landP) return R.landP; const gl = R.gl, make = (v, f) => { const p = gl.createProgram(); [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(([k, s]) => { const o = gl.createShader(k); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(p, o); }); ['aP', 'aN', 'aU', 'aC'].forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p); return { p, U: null }; }; return R.landP = { ground: make(GV, GF), card: make(CV, CF), spark: make(SV, SF) }; };
  const finish = (R, q, units) => { if (q.U) return; const gl = R.gl; if (!gl.getProgramParameter(q.p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(q.p) || gl.getAttachedShaders(q.p).map(s => gl.getShaderInfoLog(s)).join(' ')); q.U = {}; gl.useProgram(q.p); for (let i = 0, n = gl.getProgramParameter(q.p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(q.p, i).name; q.U[a] = gl.getUniformLocation(q.p, a); } for (const u in units) if (q.U[u]) gl.uniform1i(q.U[u], units[u]); };

  /* ---- grain for the ground, 256 x 256: patches (red, green), fine grain (blue), tree tops from above lit by this strip's sun (alpha) ---- */
  let GRAIN = null;
  function grain(sun) {
    const S = 256, n = S * S; if (!GRAIN) { GRAIN = new Uint8Array(n * 4); const f = (c, s) => field(S, S, c, c, s), A = f(8, 1), B = f(20, 2), C = f(52, 3), D = f(8, 4), E = f(20, 5), F = f(52, 6), G = f(116, 7), r = FT.rng(8), q = v => clamp((v - .5) * 1.7 + .5, 0, 1) * 255; for (let i = 0; i < n; i++) { GRAIN[i * 4] = q(A[i] * .5 + B[i] * .3 + C[i] * .2); GRAIN[i * 4 + 1] = q(D[i] * .5 + E[i] * .3 + F[i] * .2); GRAIN[i * 4 + 2] = clamp((G[i] * .6 + r() * .4 - .5) * 1.25 + .5, 0, 1) * 255; } }
    const o = new Uint8ClampedArray(GRAIN), top = new Float32Array(n), r = FT.rng(19), k = Math.hypot(...sun) || 1, sx = sun[0] / k, sy = sun[1] / k, sz = sun[2] / k; for (let i = 3; i < o.length; i += 4) o[i] = 14;
    for (let c = 0; c < 105; c++) { const q = 13 + r() * 9, cx = (c % 10 + r()) * 25.6, cy = ((c / 10 | 0) % 10 + r()) * 25.6, l = r() * .16 - .08, m = q * (.8 + r() * .5); for (let y = -Math.ceil(q); y <= q; y++) for (let x = -Math.ceil(q); x <= q; x++) { const u = x / q, v = y / q, d = u * u + v * v; if (d >= 1) continue; const h = Math.sqrt(1 - d), i = (Math.round(cy + y) & 255) << 8 | Math.round(cx + x) & 255; if (m * h + (GRAIN[i * 4 + 2] - 128) * .03 < top[i]) continue; top[i] = m * h; o[i * 4 + 3] = 255 * clamp(.44 + l + .5 * (u * sx + h * sy * .55 + v * sz) + (GRAIN[i * 4 + 2] / 255 - .5) * .34, .03, 1); } }
    return new ImageData(o, S, S);
  }

  /* ---- pictures of trees and animals, 1024 x 128, about 3 dots a metre ----
     Each dot keeps how light it is (red), to which side it faces (green), whether it is bark (blue). The colours come from a palette in the shader, so one picture serves every wood, and the light always comes from the side where the sun is. */
  function pictures(flo) {
    const W = 1024, H = 128, d = new Uint8ClampedArray(W * H * 4), at = {}, r = FT.rng(flo ? 71 : 37), T = new Float32Array(4096); for (let i = 0; i < 4096; i++) T[i] = r(); let ti = 0, X = 0, Y = 0, w = 0, h = 0, sd = 0; const rnd = () => T[ti = ti + 1 & 4095]; for (let i = 0; i < d.length; i += 4) { d[i] = 96; d[i + 1] = 128; }
    const put = (x, y, l, s, b) => { x = Math.floor(x); y = Math.floor(y); if (x < 1 || y < 0 || x > w - 2 || y >= h) return; const o = ((Y + y) * W + X + x) * 4; d[o] = l * 255; d[o + 1] = 128 + s * 120; d[o + 2] = b ? 255 : 0; d[o + 3] = 255; };
    const cell = (name, a, b, scale, fn) => { if (X + a > W) { X = 0; Y += h; } w = a; h = b; sd = at.n = (at.n || 0) + 131; fn(); (at[name] = at[name] || []).push({ uv: [(X + .5) / W, Y / H, (X + a - .5) / W, (Y + b) / H], w: a * scale, h: b * scale }); X += a; };
    const ball = (cx, cy, rx, ry, l, side, rag) => { const q0 = 1 - (rag || .34); for (let y = Math.floor(cy - ry); y <= cy + ry; y++) { const v = (y + .5 - cy) / ry; for (let x = Math.floor(cx - rx); x <= cx + rx; x++) { const u = (x + .5 - cx) / rx, q = u * u + v * v; if (q > q0 + rnd() * (1 - q0)) continue; put(x, y, l - v * .27 - q * .10 + (T[(x >> 1) * 37 + (y >> 1) * 113 + sd & 4095] - .5) * .28 + (T[x * 71 + y * 29 + sd & 4095] - .5) * .12, clamp(u * .7 + side * .5, -1, 1)); } } };
    const trunk = (x, a, b, n) => { for (let y = Math.floor(a); y < b; y++) for (let i = 0; i < n; i++) put(x + i, y, i < n / 2 ? .8 : .2, 0, 1); };
    const leafy = (cx, top, wide, foot, l) => { const q = foot - top, y = k => top + q * k; trunk(cx - 1, y(.5), foot, 3); for (const [n, k, a0, e] of [[4, .54, .95, -.18], [4, .37, .9, -.05], [3, .22, .66, .07], [1, .11, 0, .13]]) for (let i = 0; i < n; i++) { const a = n > 1 ? (i / (n - 1) * 2 - 1) * a0 : 0, j = rnd() - .5; ball(cx + (a + j * .2) * wide * .66, y(k + j * .06 + a * a * .07), wide * (.38 + rnd() * .12), q * (.14 + rnd() * .05), l + e - Math.abs(a) * .05, a); } };
    const fir = (cx, top, wide, foot, l) => { trunk(cx - 1, foot - 7, foot, 2); for (let y = Math.floor(top); y < foot - 3; y++) { const k = (y - top) / (foot - top), tier = 6 + k * 5, f = (y - top) % tier / tier, q = wide * (k * .85 + .05) * (.6 + f * .5); for (let x = -q; x <= q; x++) if (Math.abs(x) < q - 1.5 || rnd() < .5) put(cx + x, y, l + .2 - f * .42 + (rnd() - .5) * .24, clamp(x / (q + 1), -1, 1)); } };
    const pine = (cx, top, wide, foot, l) => { trunk(cx - 1, top + 4, foot, 2); for (let i = 0; i < 10; i++) { const k = i / 9, a = (rnd() * 2 - 1) * (.3 + .7 * Math.sin(k * 2.5 + .3)); ball(cx + a * wide, top + 4 + k * (foot - top) * .44, wide * (.40 + rnd() * .2), 3 + rnd() * 2.2, l + .14 - k * .22, a, .5); } };
    const bald = (cx, top, wide, foot, l) => { trunk(cx - 1, top + 3, foot, 2); trunk(cx - 2, foot - 5, foot, 4); for (let i = 0; i < 9; i++) { const k = i / 8, q = .3 + k * .7, a = (rnd() - .5) * 1.4; ball(cx + a * wide * q * .7, top + 3 + k * (foot - top) * .62, wide * q * .55 + 2, 3 + rnd() * 1.8, l + .12 - k * .16, a, .55); } };
    const palm = (cx, top, foot, l) => { const b = (rnd() - .5) * .12; for (let y = Math.floor(top); y < foot; y++) { const x = cx + (y - foot) * b; put(x, y, .8, 0, 1); put(x + 1, y, y % 3 ? .6 : .2, 0, 1); put(x + 2, y, .2, 0, 1); } const px = cx + (top - foot) * b + 1; for (let i = 0; i < 17; i++) { const a = -3.5 + i / 16 * 3.86, n = 10 + rnd() * 5, u = Math.cos(a), v = Math.sin(a); for (let s = 1; s < n; s += .5) { const x = px + u * s, y = top + v * s * .85 + s * s * .045; put(x, y, l + .16 - v * .1 + (s > n - 4 ? -.14 : .04), u); if (s > 2) put(x, y + 1, l - .14, u); if (s > 4 && s % 2 < 1) put(x, y + 2, l - .24, u); } } };
    const under = (l, a, b, tall) => { for (let x = a; x < b; x += 5 + rnd() * 3) ball(x, h - 2 - rnd() * tall * .5, 5 + rnd() * 4, tall * (.5 + rnd() * .5), l + rnd() * .12, rnd() - .5, .4); for (let x = 0; x < w; x++) for (let y = h - 3; y < h; y++) if (rnd() < (y - h + 4) * .24) { const o = ((Y + y) * W + X + x) * 4; d[o + 3] = 0; } };
    const rows = (n, x0, x1, back, front, fn, l) => { for (const [k, t0] of [[0, back], [1, front]]) { const c = n - k; for (let i = 0; i < c; i++) { const x = lerp(x0, x1, c > 1 ? (i + k * .15 + rnd() * .5) / (c - .4) : .5), e = Math.abs(x / w * 2 - 1); fn(x, t0 + rnd() * 9 + e * e * 15, k ? l : l - .1); } } };
    const map = (name, scale, s) => { const L = s.trim().split(/\s+/); cell(name, L[0].length + 2, L.length, scale, () => L.forEach((q, y) => { for (let x = 0; x < q.length; x++) if (q[x] !== '.') put(x + 1, y, (+q[x] + .5) / 6, 0); })); };
    if (flo) {
      for (let i = 0; i < 3; i++) cell('pine', 128, 80, .3, () => { rows(7, 13, 113, 2, 14, (x, t, l) => pine(x, t, 9 + rnd() * 4, 79, l), .56); under(.32, 7, 122, 13); });
      for (let i = 0; i < 2; i++) cell('bald', 128, 80, .3, () => { rows(8, 12, 114, 3, 17, (x, t, l) => bald(x, t, 9 + rnd() * 4, 79, l), .56); under(.34, 7, 122, 10); });
      cell('oak', 128, 80, .3, () => { rows(4, 24, 102, 12, 28, (x, t, l) => leafy(x, t, 18 + rnd() * 4, 79, l), .54); under(.30, 7, 122, 16); });
      cell('palm', 128, 80, .3, () => { rows(6, 20, 106, 22, 34, (x, t, l) => palm(x, t, 79, l), .56); under(.34, 7, 122, 15); });
      cell('bald', 128, 80, .3, () => { for (let i = 0; i < 15; i++) { const x = 10 + i * 7.6 + rnd() * 4, e = (x - 64) / 56; bald(x, 8 + e * e * 44 + rnd() * 6, 8 + rnd() * 3, 79, .5 + (i & 1) * .08); } under(.36, 7, 122, 9); });
      for (let i = 0; i < 3; i++) cell('tree', 36, 48, .3, () => palm(17, 14 + i * 4, 47, .58)); cell('tree', 34, 48, .3, () => pine(17, 2, 13, 47, .58)); cell('tree', 34, 48, .3, () => bald(17, 3, 13, 47, .56)); cell('tree', 44, 40, .3, () => leafy(22, 3, 19, 39, .55));
      for (let i = 0; i < 2; i++) cell('bush', 30, 16, .3, () => { for (let k = 0; k < 9; k++) { const a = -3 + k * .36; for (let s = 2; s < 13; s++) { put(15 + Math.cos(a) * s, 15 + Math.sin(a) * s * .95 + s * s * .03, .62 - s * .02, Math.cos(a)); put(15 + Math.cos(a) * s, 16 + Math.sin(a) * s * .95 + s * s * .03, .3, 0); } } });
      map('egret', .13, '..55 ..5. .55. .5.. 5555 5555 .554 .1.1 .1.1'); map('fly', .3, '5.....5 .55.55. ...5...'); map('fly', .3, '....... 5555555 ...5...'); map('fly', .3, '...5... .55555. 5.....5');
    } else {
      for (let i = 0; i < 6; i++) cell('leaf', 128, 80, .3, () => { rows(i % 3 ? 4 : 5, 21, 105, 2, 17, (x, t, l) => leafy(x, t, 14 + rnd() * 5, 79, l), .57); under(.28, 7, 122, 17); });
      for (let i = 0; i < 2; i++) cell('fir', 128, 80, .3, () => { rows(7, 14, 113, 2, 18, (x, t, l) => fir(x, t, 11 + rnd() * 3, 79, l), .52); under(.24, 7, 122, 10); });
      for (let i = 0; i < 3; i++) cell('tree', 46, 48, .3, () => leafy(23, 2 + i * 4, 17 + i, 47, .56)); cell('tree', 32, 48, .3, () => fir(16, 1, 13, 47, .52)); cell('tree', 30, 44, .3, () => leafy(15, 1, 10, 43, .56));
      for (let i = 0; i < 2; i++) cell('bush', 38, 20, .3, () => { leafy(12, 4, 9, 19, .48); leafy(25, 1 + i * 3, 10, 19, .54); ball(18, 16, 14, 5, .34, 0); });
      map('fly', .3, '1.....1 .11.11. ...1...'); map('fly', .3, '....... 1111111 ...1...'); map('fly', .3, '...1... .11111. 1.....1');
    }
    map('cow', .22, '..........1.1 .44555533.222 33445554332.2 3.3355444331. ..3.....3.... ..2.....2....'); map('cow', .22, '11........... 222.55444333. 2.33555544433 ..33355544433 ..33......33. ..22......22.'); map('bale', .22, '..4554.. .455544. 45543443 45434343 34543433 .334332. ..2221..'); cell('solid', 8, 8, .3, () => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const o = ((Y + y) * W + X + x) * 4; d[o] = 140; d[o + 3] = 255; } });
    { const q = at.solid[0].uv; at.solid[0].uv = [q[0] + 2.5 / W, q[1] + 3 / H, q[0] + 3.5 / W, q[1] + 4 / H]; } return { image: new ImageData(d, W, H), at };
  }

  /* ---- walls, roofs and signs, 256 x 128, and the road picture, 128 x 32, which repeats along the road ---- */
  const cut = (x, y, w, h) => [x / 256, y / 128, (x + w) / 256, (y + h) / 128], WHITE = [2 / 256, 2 / 128, 6 / 256, 6 / 128], WALL = { house: cut(16, 0, 40, 20), barn: cut(60, 0, 40, 20), hall: cut(104, 0, 80, 20), church: cut(188, 0, 40, 20) }, ROOF = { house: cut(16, 24, 24, 20), barn: cut(44, 24, 24, 20) }, FRAME = cut(72, 24, 24, 32), BOARD = [0, 1, 2, 3].map(i => cut(100 + i * 36, 24, 34, 14)), GREEN = cut(100, 42, 22, 12), REEL = cut(126, 42, 40, 20);
  function sheet() {
    const a = new Art(256, 128), wall = (r, fn) => { const x0 = Math.round(r[0] * 256), y0 = Math.round(r[1] * 128); a.area(x0, y0, Math.round(r[2] * 256) - x0, Math.round(r[3] * 128) - y0, (x, y) => fn(x - x0, y - y0)); }; a.rect(0, 0, 12, 12, '#ffffff');
    wall(WALL.house, (x, y) => { const u = x % 10, v = y % 10; return u > 2 && u < 7 && v > 2 && v < 8 ? (u === 3 || v === 3 ? '#fafafa' : '#46586c') : y % 3 ? '#f4f4f4' : '#dcdcdc'; }); wall(WALL.barn, (x, y) => x > 13 && x < 27 && y > 6 ? (x === 14 || x === 26 || y === 7 || Math.abs(x - 20) * .95 - (y - 7) === 0 ? '#ffffff' : '#c8c8c8') : x % 4 ? '#f4f4f4' : '#d4d4d4');
    wall(WALL.hall, (x, y) => y < 3 ? '#cfd4d8' : x % 16 > 4 && x % 16 < 12 && y > 9 ? (y % 3 ? '#8a949e' : '#727c86') : x % 8 ? '#f6f6f6' : '#dedede'); wall(WALL.church, (x, y) => { const u = x % 10 - 4.5, v = y - 6; return Math.abs(u) < 1.6 && y > 6 && y < 16 || u * u + v * v < 3 ? '#5a6c90' : y % 3 ? '#fafafa' : '#e4e4e4'; });
    wall(ROOF.house, (x, y) => (x + (y >> 1) * 3) % 6 ? (hash(x, y, 3) < .2 ? '#dedede' : '#f6f6f6') : '#cccccc'); wall(ROOF.barn, (x, y) => x % 4 ? '#ffffff' : '#d2d6da'); wall(FRAME, (x, y) => x < 2 || x > 21 || y % 16 < 2 || Math.abs((x - 2) * .75 - y % 16 + 1) < 1.2 || Math.abs(17 - (x - 2) * .75 - y % 16) < 1.2 ? '#f4f4f4' : '#6a727a');
    // boards without a name on them: an orange, a wave with the sun, a tyre, a palm
    BOARD.forEach((r, k) => wall(r, (x, y) => { if (!x || !y || x === 33 || y === 13) return '#e8e8e8'; const u = x - 9, v = y - 7, d = u * u + v * v; if (k === 0) return d < 20 ? (d < 6 && u < 0 ? '#ffd070' : '#ff8a1c') : u > 1 && u < 5 && v < -4 ? '#3f9a3a' : x > 17 && x < 30 && (y === 5 || y === 8) ? '#ffffff' : '#2f6a3a'; if (k === 1) return d < 14 ? '#ffe070' : y > 9 + Math.sin(x * .8) * 1.2 ? '#f4fafc' : y > 7 ? '#1f78b8' : '#7cc4e8'; if (k === 2) return d < 24 ? (d < 5 ? '#d8d8d8' : d < 9 ? '#8a8a8a' : '#1c1c20') : x > 17 && x < 30 && y > 4 && y < 9 ? '#ffffff' : '#c83a28'; return Math.abs(u) < 1 && v > -2 ? '#7a5a34' : v < 0 && v > -5 && Math.abs(Math.abs(u) - (v + 5)) < 1.6 ? '#2f8a3a' : y > 10 ? '#f0dca0' : '#f4b45a'; }));
    wall(GREEN, (x, y) => !x || !y || x === 21 || y === 11 ? '#ffffff' : (y === 3 || y === 4) && x > 3 && x < 17 || (y === 7 || y === 8) && x > 3 && x < 12 ? '#f4f8f4' : '#1f7a46'); wall(REEL, (x, y) => y < 2 || y > 17 ? '#8a8e92' : x % 10 < 1 ? '#c4c8cc' : '#f4f4f4'); return a;
  }
  // [first dot, width] in the road picture. A dot is a metre along, the picture repeats after 32 m
  const LANE = { hwy: [0, 34], road: [36, 14], track: [52, 10], rail: [64, 12], fence: [78, 10], white: [90, 10], wire: [102, 12] };
  function lanes(P) {
    const a = new Art(128, 32), R = P.road, on = (n, fn) => a.area(LANE[n][0], 0, LANE[n][1], 32, (x, y) => fn(x - LANE[n][0], y));
    on('hwy', (x, y) => { const u = x < 17 ? x : 33 - x; return u < 1 ? P.g[2] : u < 3 ? tone(R, .88) : u === 3 ? '#e8e6dc' : u === 13 ? '#dcb84a' : u > 14 ? P.g[1 + (hash(x, y, 4) < .4 ? 1 : 0)] : u === 8 ? (y % 16 < 5 ? '#f0eee6' : R) : hash(x, y >> 2, 5) < .12 ? tone(R, .92) : R; }); on('road', (x, y) => x === 0 || x === 13 ? P.g[2] : x === 1 || x === 12 ? '#d8d4c8' : x === 6 || x === 7 ? '#d8b040' : hash(x, y >> 1, 6) < .14 ? tone(R, .93) : R);
    on('track', (x, y) => x > 3 && x < 6 ? P.g[1 + (hash(x, y, 7) < .5 ? 1 : 0)] : P.d[1 + (hash(x, y, 8) * 3 | 0)]); on('rail', (x, y) => x === 3 || x === 8 ? (hash(x, y, 9) < .2 ? '#a87850' : '#c8ccd0') : x > 1 && x < 10 && y % 2 ? '#5a4638' : ['#8a847c', '#9c968c', '#7a746c'][hash(x, y, 10) * 3 | 0]);
    // standing upright: the bottom is on the left
    on('fence', (x, y) => y % 4 === 0 && x < 9 || x === 3 || x === 7 ? (hash(x, y, 11) < .3 ? '#6e5a46' : '#8c745a') : 0); on('white', (x, y) => y % 4 === 0 && x < 9 || x === 2 || x === 5 || x === 8 ? (hash(x, y, 12) < .2 ? '#d8d8d4' : '#f6f6f2') : 0); on('wire', (x, y) => y % 8 === 0 ? '#8a7a66' : (x + y) % 4 === 0 || (x + 32 - y) % 4 === 0 || x === 10 ? '#a4aab0' : 0); return a;
  }

  FT.land = function (R, id, t) {
    const D = FT.LANDMAP && FT.LANDMAP[id], P = LOOK[id] || LOOK.keystone, night = !!t.night, flo = !!t.florida || id === 'moroso'; if (!D) return null;
    const gl = R.gl, dim = night ? [.40, .44, .62] : [1, 1, 1], PR = begin(R), tex = {}, M = {}, eyeY = 430, sun = FT.V.norm(t.env.sun), sunH = Math.hypot(sun[0], sun[2]) || 1; let map = null, made = false, broken = null, moving = null, sparks = null, rows = null;
    const shade = (c, k) => { const q = typeof c === 'string' ? FT.hex(c) : c; k = k === undefined ? 1 : k; return [q[0] * dim[0] * k, q[1] * dim[1] * k, q[2] * dim[2] * k]; }, away = (x, z) => Math.hypot(x, z - eyeY);

    /* ---- pictures the shaders read numbers from ---- */
    const raw = (unit, f, w, h, data, wrap) => { const q = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, q); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, f, w, h, 0, f, gl.UNSIGNED_BYTE, data); for (const [k, v] of [[gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_MIN_FILTER, gl.NEAREST]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.activeTexture(gl.TEXTURE0); return q; };
    // a row for every kind of ground, wood and animal: six tones, two of bark, and how the ground behaves
    const ROW = { wood: 16, shadow: 32, cow: 33, calf: 34, bale: 35, white: 36, pole: 37, steel: 38, dark: 39, lamp: 40, palmetto: 41 };
    function palette() {
      const d = new Uint8Array(16 * 64 * 4), put = (r, i, c) => { const q = typeof c === 'string' ? FT.rgb(c) : c; for (let k = 0; k < 4; k++) d[(r * 16 + i) * 4 + k] = k < q.length ? q[k] : 255; }, ramp = (r, L) => { for (let i = 0; i < 6; i++) { const v = i / 5 * (L.length - 1), a = Math.min(L.length - 2, v | 0); put(r, i, blend(L[a], L[a + 1], v - a)); } };
      const G = t.ground && t.ground.grass && !t.ground.grass.call ? t.ground.grass[0] : P.g, T = Object.assign({ h: P.g.map(c => tone(c, 1.06)), x: G }, P); for (const k in map.K) { const n = map.K[k]; if (n >= map.wood) continue; ramp(n, T[k]); const w = WAYS[k].map(q => q.slice()); if (id === 'keystone' && 'sc'.includes(k)) w[1][0] = map.K[k === 's' ? 'c' : 's'] / 255; if (id === 'keystone' && k === 'b') w[1][0] = map.K.h / 255; if (flo && k === 'm') w[1][1] = .30; w.forEach((q, i) => put(n, 8 + i, q.map(v => Math.round(v * 200)).concat(0).slice(0, 4))); if (w[1][0]) d[(n * 16 + 9) * 4] = Math.round(w[1][0] * 255); if (w[1][2]) d[(n * 16 + 9) * 4 + 2] = 255; }
      const bark = { leaf: ['#3a2c24', '#6a5442'], fir: ['#2a2420', '#54443a'], pine: ['#5a3a2a', '#9a6a4c'], bald: ['#5e584e', '#a8a294'], palm: ['#5e4e3a', '#a8916c'], oak: ['#3a3028', '#6e5e4c'] }; P.woods.forEach((w, i) => { ramp(ROW.wood + i, w[1]); bark[w[0]].forEach((c, k) => put(ROW.wood + i, 6 + k, night ? tone(c, .7) : c)); });
      ramp(ROW.shadow, night ? ['#0c1410', '#0c1410'] : flo ? ['#1c4a26', '#1c4a26'] : ['#38501e', '#38501e']); ramp(ROW.cow, ['#2a1c16', '#4a2e20', '#6a4028', '#8a5636', '#a87048', '#d8c0a0']); ramp(ROW.calf, ['#18181c', '#26262c', '#38383e', '#d8d4cc', '#f0eee8', '#fffefa']); ramp(ROW.bale, ['#6a4a1e', '#8a6428', '#a8803a', '#c49a4a', '#dcb868', '#f0d488']); ramp(ROW.white, ['#8a8a90', '#d08a3a', '#c8ccd4', '#e8ecf0', '#f8fafc', '#ffffff']); ramp(ROW.pole, ['#4a3c32', '#7a6654']); ramp(ROW.steel, ['#7a848c', '#b0bac2']); ramp(ROW.dark, ['#1c1c22', '#3a3a42']); ramp(ROW.lamp, ['#5a626a', '#9aa4ac']); ramp(ROW.palmetto, ['#2c5a26', '#468a38', '#7ab44c', '#a8d068']);
      return raw(2, gl.RGBA, 16, 64, d, gl.CLAMP_TO_EDGE);
    }
    /* what lies where, 512 x 1024 over the whole map: the 30 m squares of the land cover pushed about so they lose their corners, the traced areas with their real edges on top. Second number: the palette of the woods there, + 64 well inside them */
    function kinds() {
      const { K, C, raw: base, wood, cell } = map, TW = 512, TH = 1024, sx = map.W / TW, sz = map.H / TH, d = new Uint8Array(TW * TH * 2), deep = new Uint8Array(map.N), X = new Float32Array(TW); for (let i = 0; i < TW; i++) X[i] = (i + .5) * sx;
      for (let j = 1; j < D.nz - 1; j++) for (let i = 1; i < D.nx - 1; i++) { const n = j * D.nx + i; if (C[n] >= wood && C[n - 1] >= wood && C[n + 1] >= wood && C[n - D.nx] >= wood && C[n + D.nx] >= wood && !map.inBox(D.x0 + (i + .5) * D.cell, D.z0 + (j + .5) * D.cell, 30)) deep[n] = 64; }
      for (let j = 0, o = 0; j < TH; j++) { const z = (j + .5) * sz; for (let i = 0; i < TW; i++, o += 2) { const q = (z / 2 & 255) << 10 | (X[i] / 2 & 255) << 2, cx = clamp((X[i] + (GRAIN[q] - 128) * .16) / D.cell | 0, 0, D.nx - 1), cz = clamp((z + (GRAIN[q + 1] - 128) * .16) / D.cell | 0, 0, D.nz - 1), n = cz * D.nx + cx; d[o] = base[n]; d[o + 1] = base[n] >= wood ? rows[n] | deep[n] : 0; } }
      const fill = (p, v) => { const b = box4(p); for (let j = Math.max(0, Math.ceil((b[1] - D.z0) / sz - .5)); j < TH; j++) { const z = D.z0 + (j + .5) * sz; if (z > b[3]) break; const q = []; for (let i = 1, k = p.length - 2; i < p.length; k = i, i += 2) if (p[i + 1] > z !== p[k + 1] > z) q.push((p[k] - p[i]) * (z - p[i + 1]) / (p[k + 1] - p[i + 1]) + p[i]); q.sort((a, b) => a - b); for (let k = 0; k + 1 < q.length; k += 2) for (let i = Math.max(0, Math.ceil((q[k] - D.x0) / sx - .5)), e = Math.min(TW - 1, Math.floor((q[k + 1] - D.x0) / sx - .5)); i <= e; i++) { const o = (j * TW + i) * 2, n = cell(D.x0 + X[i], z); d[o] = v; d[o + 1] = v >= wood ? rows[n] | deep[n] : 0; } } };
      for (let f = D.fix.length - 1; f >= 0; f--) fill(D.fix[f], K[D.fix[f][0]]); { const [a, b, c, e] = D.box, m = 9; fill(['x', a - m, b - m, c + m, b - m, c + m, e + m, a - m, e + m], K[D.edge || 'x']); }
      return raw(1, gl.LUMINANCE_ALPHA, TW, TH, d, gl.MIRRORED_REPEAT);
    }

    /* ---- the ground: 100 m squares, a hole where the strip is (filled when the camera stands outside and could look under its edge), and three more rings outside the map, so there is no edge before the haze (the map goes on there as in a mirror) ---- */
    function ground() {
      const { gx, gz, V } = map, nx = gx.length, nz = gz.length; let base = 0; for (let i = 0; i < nx; i++) base += V[i] + V[(nz - 1) * nx + i]; for (let j = 0; j < nz; j++) base += V[j * nx] + V[j * nx + nx - 1]; base = Math.min(-2, base / (2 * (nx + nz)));
      const far = [600, 2400, 9000], ax = [...far.map(v => gx[0] - v).reverse(), ...gx, ...far.map(v => gx[nx - 1] + v)], az = [...far.map(v => gz[0] - v).reverse(), ...gz, ...far.map(v => gz[nz - 1] + v)], w = ax.length, h = az.length, hi = new Float32Array(w * h), v = new Float32Array(w * h * 6), e = [], inner = [];
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const a = clamp(i - 3, 0, nx - 1), b = clamp(j - 3, 0, nz - 1), k = Math.max(3 - i, i - nx - 2, 3 - j, j - nz - 2, 0); hi[j * w + i] = lerp(V[b * nx + a], base, [0, .55, 1, 1][k]); }
      const at = (i, j) => hi[clamp(j, 0, h - 1) * w + clamp(i, 0, w - 1)]; for (let j = 0, o = 0; j < h; j++) for (let i = 0; i < w; i++) { const a = (at(i - 1, j) - at(i + 1, j)) / (ax[Math.min(w - 1, i + 1)] - ax[Math.max(0, i - 1)]) * 1.5, b = (at(i, j - 1) - at(i, j + 1)) / (az[Math.min(h - 1, j + 1)] - az[Math.max(0, j - 1)]) * 1.5, l = Math.hypot(a, 1, b); v[o++] = ax[i]; v[o++] = hi[j * w + i]; v[o++] = az[j]; v[o++] = a / l; v[o++] = 1 / l; v[o++] = b / l; }
      for (let j = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++) { const n = j * w + i; (ax[i] >= D.box[0] && ax[i + 1] <= D.box[2] && az[j] >= D.box[1] && az[j + 1] <= D.box[3] ? inner : e).push(n, n + 1, n + w + 1, n, n + w + 1, n + w); }
      M.ground = pair(v, e.concat(inner)); M.ground.all = M.ground.n; M.ground.n = e.length; L.info.ground = w * h;
    }
    const pair = (v, e) => { const q = { v: gl.createBuffer(), e: gl.createBuffer(), n: e.length }; gl.bindBuffer(gl.ARRAY_BUFFER, q.v); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, q.e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(e), gl.STATIC_DRAW); return q; };

    /* ---- cards ---- */
    let S = null, cards = [], group = 0;                                                               // group: 0 = always there, 1 = cows, not in a hurricane, 2 = egrets, only in calm weather
    // x, y, z = the foot; half = put it on its middle instead
    const card = (x, y, z, w, h, uv, row, light, what, flip, half) => cards.push([away(x, z), x, y, z, w / 2, half ? -h / 2 : 0, half ? h / 2 : h, uv, row, light === undefined ? 1 : light, what || 0, flip ? 1 : 0, group]);
    const any = (L, r) => L[r() * L.length | 0], low = (x, z, m) => Math.min(map.high(x, z), map.high(x - m, z), map.high(x + m, z), map.high(x, z - m), map.high(x, z + m));
    const thin = (x, y, z, w, h, row) => card(x, y, z, w, h, S.at.solid[0].uv, row, 1, 2, 0, 1);
    function woods() {
      const { C, K, wood, see, N } = map, r = FT.rng(3171), scale = D.tall * 1.3 / 24, box = map.inBox;
      for (let n = 0; n < N; n++) { const k = C[n], i = n % D.nx, j = n / D.nx | 0, x = D.x0 + (i + .5) * D.cell, z = D.z0 + (j + .5) * D.cell;
        if (k >= wood) { const edge = i && j && i < D.nx - 1 && j < D.nz - 1 && (C[n - 1] < wood || C[n + 1] < wood || C[n - D.nx] < wood || C[n + D.nx] < wood); if (!see[n] && !(edge && away(x, z) < 1500)) continue; const a = x + (r() - .5) * 15, b = z + (r() - .5) * 15; if (box(a, b, 22)) continue; const w = P.woods[rows[n] - ROW.wood], c = any(S.at[w[0]], r), s = scale * (.84 + r() * .32); card(a, low(a, b, 12) - .7, b, c.w * s, c.h * s, c.uv, rows[n], .84 + r() * .24, 0, r() < .5); }
        // trees standing alone in pastures and gardens, bushes on rough ground, tree islands in the open marsh
        else if (k === K.g || k === K.h || k === K.r || k === K.m) { const q = hash(i, j, 41), d = away(x, z); if (d > 2300 || q > (k === K.h ? .36 : k === K.r ? .42 : k === K.m ? .16 : .10)) continue; const a = x + (r() - .5) * 24, b = z + (r() - .5) * 24; if (box(a, b, 9) || onRoad(a, b, 7)) continue; const bush = r() < (k === K.r ? .6 : k === K.m ? .55 : .2), isle = flo && k === K.m && !bush && r() < .3, c = any(S.at[isle ? 'bald' : bush ? 'bush' : 'tree'], r), s = isle ? .55 + r() * .3 : .72 + r() * .45; alone(a, b, c, s, rowOf(a, b, r), r); } }
    }
    // one tree with its shadow
    const alone = (x, z, c, s, row, r) => { const y = low(x, z, 3) - .2, w = c.w * s, h = c.h * s; card(x, y, z, w, h, c.uv, row, .9 + r() * .2, 0, r() < .5); if (away(x, z) < 900) { const l = h * .62 * sunH / Math.max(.3, sun[1]), a = -sun[0] / sunH, b = -sun[2] / sunH; flat(x + a * l * .55, map.high(x + a * l * .55, z + b * l * .55) + .12, z + b * l * .55, w * .36, l * .5, a, b); } };
    // a dark patch on the ground, long in the direction a, b
    const flat = (x, y, z, w, l, a, b) => cards.push([away(x, z) + 30, x, y, z, w, l, a, S.at.solid[0].uv, ROW.shadow, 1, 3, b, group]);
    const near = (x, z, p) => { let d = 1e9; for (let i = 2; i + 3 < p.length; i += 2) { const ax = p[i], az = p[i + 1], bx = p[i + 2] - ax, bz = p[i + 3] - az, q = clamp(((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz), 0, 1), u = x - ax - bx * q, v = z - az - bz * q; d = Math.min(d, u * u + v * v); } return Math.sqrt(d); }, onRoad = (x, z, m) => D.road.some(e => near(x, z, e) < e[0] / 2 + m);
    const rowOf = (x, z, r) => { const n = map.cell(x, z); return r() < .5 && n >= 0 && rows[n] ? rows[n] : ROW.wood + (r() * (P.woods.length - (flo ? 0 : 1)) | 0); };
    // which palette a wood has: patches of the same colour, a few strangers in between. Evergreens where the map says so
    function mixture() {
      const all = [], fir = P.woods.findIndex(w => w[0] === 'fir'), r = FT.rng(77); P.woods.forEach((w, i) => { if (i !== fir) for (let k = 0; k < w[2]; k++) all.push(ROW.wood + i); }); rows = new Uint8Array(map.N);
      for (let n = 0; n < map.N; n++) { const i = n % D.nx, j = n / D.nx | 0, v = GRAIN[((j * 4 & 255) << 8 | i * 4 & 255) << 2] / 255; rows[n] = fir >= 0 && (map.C[n] === map.K.e || r() < .05) ? ROW.wood + fir : all[clamp((v * 1.3 - .15) * all.length + (r() - .5) * 4 | 0, 0, all.length - 1)]; }
    }

    /* ---- buildings, and all that stands about ---- */
    const lamps = [];                                                                                // x, y, z, size, colour, strength, blinks, how much taller than wide
    const WARM = [1, .74, .38], COLD = [.80, .92, 1], RED = [1, .16, .10], GOLD = [1, .86, .56];
    function houses(B, G) {
      const list = D.house.map(q => q.slice()), r = FT.rng(911);                                     // plus the many small ones along the roads: the map knows where people live, not what their houses look like
      for (let n = 0, c = 0; n < map.N && c < 330; n++) if (map.C[n] === map.K.h && hash(n % D.nx, n / D.nx | 0, 21) < .17) { const x = D.x0 + (n % D.nx + .5) * D.cell, z = D.z0 + ((n / D.nx | 0) + .5) * D.cell; if (map.inBox(x, z, 30) || away(x, z) > 2900 || onRoad(x, z, 9) || list.some(q => Math.abs(q[1] - x) < 40 && Math.abs(q[2] - z) < 40)) continue; c++; const q = r(); list.push(q < .8 ? ['house', x, z, 11 + r() * 6, 9 + r() * 4, flo ? 4.2 : 6 + r() * 2, ['#e8e4d8', '#d8d2c4', '#cfd8dc', '#e2d4b8', '#c8b49a', '#b86a52'][r() * 6 | 0], ['#54585e', '#6a4a40', '#7a7a80', '#4a5058', '#8a4a3a'][r() * 5 | 0]] : q < .88 && !flo ? ['barn', x, z, 20 + r() * 6, 13, 9, ['#a03428', '#e4e0d4', '#8a3a2c'][r() * 3 | 0], '#8f969c'] : ['hall', x, z, 16 + r() * 14, 12 + r() * 10, 5, '#d4d8da', '#b4bcc2']); }
      for (const [what, x, z, w, d, h, wc, rc] of list) {
        const y = low(x, z, Math.min(12, w / 2)) - .3, x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2, c = [x, y + h / 2, z], far = away(x, z) > 1300, post = (r0, r1, a, b, n, col, k) => { B.color(shade(col, k)); B.post(x, z, y + h * a, y + h * b, r0, r1, n); };
        B.rect(WHITE);
        if (what === 'silo') { post(w / 2, w / 2, 0, .84, 7, wc); post(w / 2, .4, .84, 1, 7, rc); continue; }
        if (what === 'tank') { post(w / 2, w / 2, 0, .86, 10, wc); post(w / 2, w * .2, .86, 1, 10, rc); B.quad([x - w * .2, y + h, z - w * .2], [x + w * .2, y + h, z - w * .2], [x + w * .2, y + h, z + w * .2], [x - w * .2, y + h, z + w * .2], null, c); continue; }
        if (what === 'tower') { for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { B.color(shade(rc)); B.post(x + a * w * .42, z + b * w * .42, y, y + h * .7, .5, .5, 4); } post(.9, .9, 0, .7, 5, rc); post(w * .5, w * .95, .62, .72, 9, rc); post(w * .95, w * .95, .72, .88, 9, wc); post(w * .95, w * .2, .88, 1, 9, wc); lamps.push([x, y + h + 1, z, 2.2, RED, .9, .3, 1]); continue; }
        if (what === 'mast') { for (let k = 0; k < 8; k++) thin(x, y + h * (k + .5) / 8, z, 1.4 - k * .1, h / 8, k & 1 ? ROW.white : ROW.wood); for (const k of [.5, 1]) lamps.push([x, y + h * k + 1, z, 2.4, RED, 1, .62, 1]); continue; }
        if (what === 'stand') { // a test stand: an open steel frame with floors, a crane on top
          B.rect(FRAME); for (let k = 0, n = Math.max(2, Math.round(h / 14)); k < n; k++) { const a = y + h * k / n, b = y + h * (k + 1) / n; B.color(shade(wc, 1)); B.quad([x0, a, z1], [x1, a, z1], [x1, b, z1], [x0, b, z1], null, c); B.color(shade(wc, .86)); B.quad([x0, a, z0], [x1, a, z0], [x1, b, z0], [x0, b, z0], null, c); B.color(shade(wc, .78)); B.quad([x0, a, z0], [x0, a, z1], [x0, b, z1], [x0, b, z0], null, c); B.quad([x1, a, z0], [x1, a, z1], [x1, b, z1], [x1, b, z0], null, c); } B.rect(WHITE); B.color(shade(rc)); B.box(x0 - 1, y + h, z0 - 1, x1 + 1, y + h + 1.6, z1 + 1); B.box(x - 1, y + h, z - 1, x + 1, y + h * 1.24, z + 1); B.box(x - w * .7, y + h * 1.2, z - .8, x + w * .5, y + h * 1.24, z + .8); lamps.push([x, y + h * 1.26, z, 2.2, RED, .9, .1, 1], [x0, y + h, z1, 2.4, COLD, .8, 0, 1]); continue; }
        if (what === 'board' || what === 'sign') { // looks at the traffic, which runs along the nearest road
          const q = D.road.reduce((a, b) => near(x, z, b) < near(x, z, a) ? b : a); let dx = 1, dz = 0, m = 1e9; for (let i = 2; i + 3 < q.length; i += 2) { const e = near(x, z, [0, 0, q[i], q[i + 1], q[i + 2], q[i + 3]]); if (e < m) { m = e; const l = Math.hypot(q[i + 2] - q[i], q[i + 3] - q[i + 1]); dx = -(q[i + 3] - q[i + 1]) / l; dz = (q[i + 2] - q[i]) / l; } }
          const b = what === 'board', p = b ? 4.6 : h * .6, top = b ? p + w * .42 : h, a = (s, v, e) => [x + dx * s + dz * e, y + v, z + dz * s - dx * e]; B.color(shade(b ? '#6a6e74' : '#9aa0a6')); for (const s of [-w * .32, w * .32]) B.box(x + dx * s - .25, y, z + dz * s - .25, x + dx * s + .25, y + p + .4, z + dz * s + .25); B.rect(b ? BOARD[Math.abs(x * 7 + z) % 4 | 0] : GREEN); B.color(shade('#ffffff')); B.up = true; for (const e of [-.3, .3]) B.quad(a(-w / 2 * Math.sign(e), p, e), a(w / 2 * Math.sign(e), p, e), a(w / 2 * Math.sign(e), top, e), a(-w / 2 * Math.sign(e), top, e)); B.up = false; continue; }
        const wall = WALL[what] || WALL.house, roof = ROOF[what] || ROOF.house, n = far ? 1 : Math.max(1, Math.round(w / (what === 'hall' ? 24 : 16))), m = far ? 1 : Math.max(1, Math.round(d / (what === 'hall' ? 24 : 16))), side = (ax, az, bx, bz, q, k) => { B.color(shade(wc, k)); B.rect(wall); for (let i = 0; i < q; i++) { const a = i / q, b = (i + 1) / q; B.quad([lerp(ax, bx, a), y, lerp(az, bz, a)], [lerp(ax, bx, b), y, lerp(az, bz, b)], [lerp(ax, bx, b), y + h, lerp(az, bz, b)], [lerp(ax, bx, a), y + h, lerp(az, bz, a)], null, c); } };
        side(x0, z1, x1, z1, n, night ? 1 : 1.4); side(x0, z0, x1, z0, n, .95); side(x0, z0, x0, z1, m, .9); side(x1, z0, x1, z1, m, .9); if (!far && sun[1] > 0) shadow(x0, z0, x1, z1, y, h);
        if (what === 'hall') { B.rect(ROOF.barn); B.color(shade(rc)); B.quad([x1, y + h, z0], [x0, y + h, z0], [x0, y + h, z1], [x1, y + h, z1], null, c); if (w > 50) { B.rect(WHITE); for (let i = 0; i < 7; i++) { const u = lerp(x0 + 6, x1 - 6, hash(i, w | 0, 2)), v = lerp(z0 + 6, z1 - 6, hash(i, d | 0, 3)); B.color(shade('#b8c0c6')); B.box(u - 2, y + h, v - 2, u + 2, y + h + 2, v + 2); } } if (w > 24) for (const [a, b] of [[x0, z1], [x1, z1], [x0, z0]]) lamps.push([a, y + h + .4, b, 2, COLD, .85, 0, 1]); }
        else {
          const p = h * (what === 'barn' ? .62 : what === 'church' ? .8 : .5), e = far ? 0 : .7, along = w >= d, f = (u, v, q) => along ? [lerp(x0 - e, x1 + e, u), y + q, lerp(z0 - e, z1 + e, v)] : [lerp(x0 - e, x1 + e, v), y + q, lerp(z0 - e, z1 + e, u)]; B.rect(roof); B.color(shade(rc)); for (const v of [1, 0]) B.quad(f(0, v, h - .3), f(1, v, h - .3), f(1, .5, h + p), f(0, .5, h + p), null, c);
          B.rect(WHITE); B.color(shade(wc, .88)); for (const u of [0, 1]) { const q = v => along ? [u ? x1 : x0, y + h, lerp(z0, z1, v)] : [lerp(x0, x1, v), y + h, u ? z1 : z0], a = q(.5); a[1] = y + h + p; B.tri(q(0), q(1), a, [0, 1], [1, 1], [.5, 0], c); }
          if (what === 'house' && !far) { B.color(shade('#8a5a4a')); B.box(x + w * .18, y + h, z - 1.1, x + w * .18 + 1, y + h + p + 1.2, z - .1); }
          if (what === 'church') { const s = z1 + 2.4; B.color(shade(wc)); B.box(x - 2.4, y, s - 2.4, x + 2.4, y + h * 1.9, s + 2.4); B.color(shade(rc)); B.post(x, s, y + h * 1.9, y + h * 3.3, 3.2, .1, 4); B.color(shade('#e8d8a0')); B.box(x - .12, y + h * 3.3, s - .12, x + .12, y + h * 3.3 + 2.2, s + .12); B.box(x - .7, y + h * 3.3 + 1.2, s - .12, x + .7, y + h * 3.3 + 1.5, s + .12); lamps.push([x, y + h * 1.6, s + 3.4, 3.4, GOLD, .75, 0, 1.8]); }
          if (what === 'barn' && hash(x | 0, z | 0, 9) < .7) lamps.push([x1 + 1, y + h + 1, z1, 2, COLD, .8, 0, 1]);
        }
        // some windows are lit when it is dark. From far away a whole house is one warm dot
        if (what === 'house' || what === 'church') lamps.push([x + w * .2, y + h * .4, z + (z < eyeY ? d / 2 + .6 : -d / 2 - .6), .7, hash(x | 0, z | 0, 7) < .85 ? WARM : COLD, hash(x | 0, z | 0, 8) < .7 ? .8 : 0, 0, 1]);
        if (!far) for (let i = 0, q = Math.max(2, w / 9 | 0); i < q; i++) if (hash(x | 0, i, 5) < (what === 'hall' ? .8 : .6)) { const u = lerp(x0 + 2, x1 - 2, (i + .5) / q), v = y + (hash(i, z | 0, 6) < .5 || what === 'hall' ? h * .34 : h * .72), s = what === 'hall' ? 1.6 : .8; for (const e of [z1 + .15, z0 - .15]) { G.color(what === 'hall' ? '#dff0ff' : hash(i, x | 0, 7) < .8 ? '#ffcf74' : '#a8d4ff', 1); G.up = true; G.quad([u - s, v - .8, e], [u + s, v - .8, e], [u + s, v + .9, e], [u - s, v + .9, e]); G.up = false; } }
      }
    }
    // the shadow of a box on the ground: its foot, pushed away from the sun
    const shadow = (x0, z0, x1, z1, y, h) => { const k = h / Math.max(.35, sun[1]), a = -sun[0] * k, b = -sun[2] * k, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, l = Math.hypot(a, b) || 1, w = (Math.abs(b) * (x1 - x0) + Math.abs(a) * (z1 - z0)) / l / 2; flat(cx + a * .75, y + .45, cz + b * .75, w, l * .5 + 2, a / l, b / l); };
    function lines(B) {
      const r = FT.rng(501), wires = (a, b, sag, row) => { for (let k = 0; k < 4; k++) { const p = k / 4, q = (k + 1) / 4, f = v => [lerp(a[0], b[0], v), lerp(a[1], b[1], v) - sag * 4 * v * (1 - v), lerp(a[2], b[2], v)], u = f(p), w = f(q); cards.push([Math.min(away(u[0], u[2]), away(w[0], w[2])), u[0], u[1], u[2], w[0], w[1], w[2], S.at.solid[0].uv, row, 1, 4, 0]); } };
      for (const [what, gap, tall, ...p] of D.line) {
        if (what === 'fence' || what === 'white' || what === 'wire') { strip(B, [0, what, ...p], what, tall); continue; }
        let left = 0, was = null; for (let i = 0; i + 3 < p.length; i += 2) { const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], l = Math.hypot(dx, dz), nx = -dz / l, nz = dx / l; for (let k = left; k < l; k += gap) { left = k + gap - l; let x = p[i] + dx * k / l, z = p[i + 1] + dz * k / l; const y = map.high(x, z); if (map.inBox(x, z, 5)) { was = null; continue; }
          if (what === 'hedge') { x += (r() - .5) * 5; z += (r() - .5) * 5; const c = any(S.at[r() < .55 ? 'bush' : 'tree'], r); alone(x, z, c, .7 + r() * .4, rowOf(x, z, r), r); continue; }
          if (what === 'lamp') { thin(x, y + tall / 2, z, .24, tall, ROW.lamp); lamps.push([x + nx * 2, y + tall, z + nz * 2, 2.6, hash(k | 0, i, 4) < .3 ? COLD : GOLD, 1, 0, 1]); continue; }
          if (what === 'pylon') { for (const s of [-1, 1]) thin(x + nx * s * 2.4, y + tall * .4, z + nz * s * 2.4, .7, tall * .8, ROW.steel); thin(x, y + tall * .85, z, .8, tall * .3, ROW.steel); for (const v of [.7, .84, .97]) arm(x, y + tall * v, z, nx, nz, tall * (v > .8 && v < .9 ? .2 : .15), ROW.steel); const now = [x, y + tall * .84, z]; if (was) wires(was, now, 9, ROW.steel); was = now; continue; }
          thin(x, y + tall / 2, z, .34, tall, ROW.pole); arm(x, y + tall - .9, z, nx, nz, 1.3, ROW.pole); const now = [x, y + tall - .8, z]; if (was && away(x, z) < 1300) wires(was, now, 1.3, ROW.pole); was = now; } }
      }
    }
    // a bar across a pole: lies in the world, so it turns with the line
    const arm = (x, y, z, nx, nz, s, row) => cards.push([away(x, z), x - nx * s, y, z - nz * s, x + nx * s, y, z + nz * s, S.at.solid[0].uv, row, 1, 5, 0]);
    function herds() { const r = FT.rng(88); for (const [what, n, x, z, q] of D.herd || []) for (let i = 0; i < n; i++) { const a = r() * TAU, d = Math.sqrt(r()) * q, u = x + Math.cos(a) * d, v = z + Math.sin(a) * d, c = any(S.at[what], r); if (map.inBox(u, v, 3) || onRoad(u, v, 3)) continue; const s = what === 'egret' ? 1.15 : 1.1 + r() * .2, y = map.high(u, v) - .05; group = what === 'cow' ? 1 : what === 'egret' ? 2 : 0; card(u, y, v, c.w * s, c.h * s, c.uv, what === 'cow' ? (r() < (flo ? .8 : .3) ? ROW.cow : ROW.calf) : what === 'bale' ? ROW.bale : ROW.white, 1, 1, r() < .5); if (what !== 'egret') flat(u - sun[0] * 1.2, y + .1, v - sun[2] * 1.2, c.w * .5, 1, 1, 0); } group = 0; }

    /* roads, tracks and fences follow the ground in pieces of at most 25 m. up = height of a fence */
    function strip(B, p, what, up) {
      const [d0, dw] = LANE[what], u0 = (d0 + .5) / 128, u1 = (d0 + dw - .5) / 128, w = p[0] / 2, Q = []; let s = 0;
      for (let i = 2; i + 3 < p.length; i += 2) { const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], l = Math.hypot(dx, dz), n = Math.max(1, Math.ceil(l / 25)); for (let k = i > 2 ? 1 : 0; k <= n; k++) Q.push([p[i] + dx * k / n, p[i + 1] + dz * k / n, (s + l * k / n) / 32]); s += l; }
      let L0 = null; B.uv = [0, 0, 1, 1]; Q.forEach(([x, z, v], i) => { const a = Q[Math.max(0, i - 1)], b = Q[Math.min(Q.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l, y = map.high(x, z), e = up ? [[x, y - .15, z], [x, y + up, z]] : [[x + nx * w, map.high(x + nx * w, z + nz * w) + .12, z + nz * w], [x - nx * w, map.high(x - nx * w, z - nz * w) + .12, z - nz * w]]; if (L0 && !(map.inBox(x, z, -2) && map.inBox(L0.x, L0.z, -2))) { B.up = true; B.color(shade('#ffffff', up ? .95 : 1)); B.quad(L0.e[0], L0.e[1], e[1], e[0], [[u0, L0.v], [u1, L0.v], [u1, v], [u0, v]]); B.up = false; } L0 = { x, z, v, e }; });
    }
    // geese on their way south, egrets coming home: a wedge that crosses the sky, birds twice as big as real or nobody would see them. Its three wing positions are three sets of cards
    function flock() {
      const n = flo ? 9 : 15, r = FT.rng(5), from = cards.length; M.flock = [[], [], []].map((_, k) => { const a = cards.length; for (let i = 0; i < n; i++) { const s = i & 1 ? 1 : -1, q = (i + 1 >> 1) * (flo ? 5 : 6.4); cards.push([1e6 + k, s * q + r() * 1.6, flo ? r() * 5 : -q * .06, -q * 1.3, flo ? 1.7 : 2.3, 0, flo ? 1.5 : 1.9, S.at.fly[k].uv, flo ? ROW.white : ROW.dark, 1, 1, 0]); } return [a, n]; }); return from;
    }
    /* cards -> one buffer of 24 bytes a corner. Near ones first, so what they hide costs nothing. Then the groups that are not always there, then the flock */
    function deal(fixed) {
      const birds = cards.slice(fixed), all = cards.slice(0, fixed), part = n => all.filter(c => (c[12] || 0) === n), rest = part(0).sort((a, b) => a[0] - b[0]), cows = part(1), eg = part(2), list = rest.concat(cows, eg, birds), n = Math.min(16000, list.length), buf = new ArrayBuffer(n * 96), F = new Float32Array(buf), I = new Int16Array(buf), U = new Uint16Array(buf), B = new Uint8Array(buf), e = new Uint16Array(n * 6), r = FT.rng(6);
      for (let k = 0; k < n; k++) { const c = list[k], what = c[10], uv = c[7], q = r() * 255, b = k * 4; for (let i = 0; i < 4; i++) { const o = b + i, right = i === 1 || i === 2, up = i > 1; let x = c[1], y = c[2], z = c[3], ax, ay, w = what;
          if (what === 3) { const s = right ? 1 : -1, v = up ? 1 : -1, a = c[6], d = c[11]; ax = -d * c[4] * s + a * c[5] * v; ay = a * c[4] * s + d * c[5] * v; } else if (what >= 4) { if (right) { x = c[4]; y = c[5]; z = c[6]; } ax = 0; ay = up ? 1 : -1; w = 4; } else { ax = (right ? 1 : -1) * c[4]; ay = up ? c[6] : c[5]; }
          F[o * 6] = x; F[o * 6 + 1] = y; F[o * 6 + 2] = z; I[o * 12 + 6] = Math.round(clamp(ax, -320, 320) * 100); I[o * 12 + 7] = Math.round(clamp(ay, -320, 320) * 100); const f = what < 3 ? c[11] : 0; U[o * 12 + 8] = uv[right !== !!f ? 2 : 0] * 65535; U[o * 12 + 9] = uv[up ? 1 : 3] * 65535; B[o * 24 + 20] = c[8]; B[o * 24 + 21] = clamp(c[9] / 1.6 * 255, 0, 255); B[o * 24 + 22] = q; B[o * 24 + 23] = w === 4 && what === 5 ? 5 : w; }
        e.set([b, b + 1, b + 2, b, b + 2, b + 3], k * 6); }
      M.cards = pair(new Uint8Array(buf), e); M.cards.still = rest.length * 6; M.cards.cows = cows.length * 6; M.cards.egrets = eg.length * 6; L.info.cards = n; L.info.inside = all.reduce((q, c) => q + (c[10] < 3 && map.inBox(c[1], c[3], 0) ? 1 : 0), 0); cards = [];
    }

    /* ---- what moves on the roads ---- */
    // a road or a railway as a path: at(s) = place and direction after s metres
    const path = n => { const q = D.road.find(e => e[1] === n), T = [0]; if (!q) return null; for (let i = 2; i + 3 < q.length; i += 2) T.push(T[T.length - 1] + Math.hypot(q[i + 2] - q[i], q[i + 3] - q[i + 1])); const len = T[T.length - 1]; return { len, w: q[0], at(s, o) { s = (s % len + len) % len; let k = 1; while (k < T.length - 1 && T[k] < s) k++; const i = k * 2, f = (s - T[k - 1]) / (T[k] - T[k - 1]), dx = q[i + 2] - q[i], dz = q[i + 3] - q[i + 1], l = Math.hypot(dx, dz); o.x = q[i] + dx * f; o.z = q[i + 1] + dz * f; o.dx = dx / l; o.dz = dz / l; return o; } }; };
    function traffic() {
      const list = [], r = FT.rng(55), COL = ['#d8dadc', '#2a2c30', '#b8302a', '#2f5a9a', '#8a9098', '#f0f0ec', '#6a7a4a', '#c88a2a']; for (const c of D.cars) { const p = path(c[0]); if (p) for (let i = 0; i < c[1]; i++) { const big = r() < .3, s = r() < .5 ? 1 : -1; list.push({ p, s0: r() * p.len, v: c[2] * (.85 + r() * .3) * s, o: s * p.w * (p.w > 20 ? .16 + r() * .16 : .2), l: big ? 15 : 4.6, w: big ? 2.6 : 1.9, h: big ? 3.9 : 1.45, c: shade(big && r() < .6 ? '#f2f2ee' : COL[r() * 8 | 0]), d: shade(COL[r() * 8 | 0]), y: big ? .5 : .3, big, x: 0, z: 0, dx: 0, dz: 0, off: true }); } }
      if (D.train) { const p = path(D.train), TC = ['#8a4a34', '#6a6e76', '#c8ccd0', '#3a5a7a', '#d8d4c8', '#a8562e', '#2f7a6a', '#d8a028']; if (p) for (let i = 0; i < 58; i++) { const h = hash(i >> 2, 3, 3); list.push({ p, s0: p.len * .62 - i * 17.4, v: 8, o: 0, l: i < 2 ? 18 : 16.4, w: 3, h: i < 2 ? 4.6 : h < .3 ? 2.6 : h < .6 ? 5.6 : 4.3, c: shade(i < 2 ? '#d87a1e' : TC[hash(i, 1, 9) * 8 | 0]), d: shade(i < 2 ? '#2a2c34' : TC[hash(i, 2, 9) * 8 | 0]), y: 1, rail: 1, two: i < 2 || h >= .3 && h < .6, x: 0, z: 0, dx: 0, dz: 0, off: true }); } }
      const n = list.length * 36; moving = { list, m: R.stream(n), a: new Float32Array(n * 12) }; L.info.traffic = list.length;
    }
    const q = { x: 0, z: 0, dx: 0, dz: 0 }, V3 = [0, 0, 0]; let an = 0;                                // an = how far the list of corners is filled. Nothing in here makes new objects, it runs on every picture
    const corner = (x, y, z, nx, ny, nz, c, l) => { const a = moving.a; a[an] = x; a[an + 1] = y; a[an + 2] = z; a[an + 3] = nx; a[an + 4] = ny; a[an + 5] = nz; a[an + 6] = WHITE[0]; a[an + 7] = WHITE[1]; a[an + 8] = c[0] * l; a[an + 9] = c[1] * l; a[an + 10] = c[2] * l; a[an + 11] = 1; an += 12; };
    const face = (x0, z0, x1, z1, y0, y1, nx, nz, c, k) => { corner(x0, y0, z0, nx, 0, nz, c, k); corner(x1, y0, z1, nx, 0, nz, c, k); corner(x1, y1, z1, nx, 0, nz, c, k); corner(x0, y0, z0, nx, 0, nz, c, k); corner(x1, y1, z1, nx, 0, nz, c, k); corner(x0, y1, z0, nx, 0, nz, c, k); };
    // a box s metres ahead of the middle of m, l long, w wide. Only the sides that can be seen: the top, one long side, one end
    function block(E, m, s, l, w, y0, y1, c) {
      const cx = m.x + m.dx * s, cz = m.z + m.dz * s, to = (E[0] - cx) * m.dx + (E[2] - cz) * m.dz > 0 ? 1 : -1, si = (E[0] - cx) * -m.dz + (E[2] - cz) * m.dx > 0 ? 1 : -1, ex = m.dx * l / 2, ez = m.dz * l / 2, sx = -m.dz * w / 2, sz = m.dx * w / 2;
      face(cx - ex + sx * si, cz - ez + sz * si, cx + ex + sx * si, cz + ez + sz * si, y0, y1, -m.dz * si, m.dx * si, c, 1); face(cx + ex * to - sx, cz + ez * to - sz, cx + ex * to + sx, cz + ez * to + sz, y0, y1, m.dx * to, m.dz * to, c, .8);
      corner(cx - ex - sx, y1, cz - ez - sz, 0, 1, 0, c, 1.05); corner(cx + ex - sx, y1, cz + ez - sz, 0, 1, 0, c, 1.05); corner(cx + ex + sx, y1, cz + ez + sz, 0, 1, 0, c, 1.05); corner(cx - ex - sx, y1, cz - ez - sz, 0, 1, 0, c, 1.05); corner(cx + ex + sx, y1, cz + ez + sz, 0, 1, 0, c, 1.05); corner(cx - ex + sx, y1, cz - ez + sz, 0, 1, 0, c, 1.05);
    }
    // calm: 1 = everybody is out, .5 = half of them, 0 = nobody, not even the train
    function drive(o, calm) {
      const E = o.eye, time = (o.time || 0) * (calm < 1 ? .7 : 1), L = moving.list; let k = 0; an = 0;
      for (let i = 0; i < L.length; i++) {
        const m = L[i]; if (!calm || !m.rail && k++ % 4 >= calm * 4) { m.off = true; continue; } m.p.at(m.s0 + m.v * time, q); const s = m.v < 0 ? -1 : 1; m.dx = q.dx * s; m.dz = q.dz * s; m.x = q.x - q.dz * m.o; m.z = q.z + q.dx * m.o;
        m.off = Math.hypot(m.x, m.z - 400) > 3300 || (m.x - E[0]) * o.fx + (m.z - E[2]) * o.fz < 0 || map.inBox(m.x, m.z, 0); if (m.off) continue; const y = m.y = map.high(m.x, m.z) + (m.rail ? 1 : .35);
        if (m.big) { block(E, m, m.l * .42, 2.6, m.w, y, y + 3, m.d); block(E, m, -1.4, m.l * .8, m.w, y + .5, y + m.h, m.c); }
        else if (m.two) { block(E, m, 0, m.l, m.w, y, y + m.h * .5, m.c); block(E, m, 0, m.l, m.w, y + m.h * .5, y + m.h, m.d); }
        else if (m.rail) block(E, m, 0, m.l, m.w, y, y + m.h, m.c);
        else { block(E, m, 0, m.l, m.w, y, y + .85, m.c); block(E, m, -.3, m.l * .5, m.w * .86, y + .85, y + m.h, m.d); }
      }
      R.fill(moving.m, an === moving.a.length ? moving.a : moving.a.subarray(0, an));
    }

    /* ---- lamps ---- */
    const dot = (a, n, x, y, z, s, c, al, blink, tall) => { for (let i = 0; i < 6; i++) { a[n] = x; a[n + 1] = y; a[n + 2] = z; a[n + 3] = i === 1 || i === 2 || i === 4 ? 1 : -1; a[n + 4] = i === 2 || i === 4 || i === 5 ? 1 : -1; a[n + 5] = s; a[n + 6] = blink; a[n + 7] = tall; a[n + 8] = c[0]; a[n + 9] = c[1]; a[n + 10] = c[2]; a[n + 11] = al; n += 12; } return n; };
    function light() { const on = lamps.filter(l => l[5]), b = { d: new Float32Array(on.length * 72) }; on.forEach((l, i) => dot(b.d, i * 72, ...l)); M.lamps = R.mesh(b); const c = moving.list.length * 2; sparks = { m: R.stream(c * 6), a: new Float32Array(c * 72) }; L.info.lamps = on.length; }
    // headlights of those who come, tail lamps of those who go; on a wet road each has a long reflection under it
    function shine(o, power) {
      const a = sparks.a, E = o.eye, wet = o.wet || 0; let n = 0; for (const m of moving.list) { if (m.off || m.rail) continue; const to = (E[0] - m.x) * m.dx + (E[2] - m.z) * m.dz > 0, k = m.l / 2 * (to ? 1 : -1), x = m.x + m.dx * k, z = m.z + m.dz * k; n = dot(a, n, x, m.y + .8, z, to ? 2.6 : 1.7, to ? GOLD : RED, to ? .95 : .8, 0, 1); if (wet > .2) n = dot(a, n, x, m.y + .1, z, to ? 1.7 : 1.2, to ? GOLD : RED, .34 * wet, 0, 4.5); }
      R.fill(sparks.m, a.subarray(0, n)); const u = PR.spark.U, c = o.c, sy = Math.sin(c.Y), cy = Math.cos(c.Y), sp = Math.sin(c.P), cp = Math.cos(c.P), e = o.light || t.env; gl.useProgram(PR.spark.p); gl.uniformMatrix4fv(u.uVP, false, o.vp); gl.uniform3f(u.uEye, E[0], E[1], E[2]); gl.uniform3f(u.uRight, -cy, 0, -sy); gl.uniform3f(u.uUp, -sy * sp, cp, cy * sp); gl.uniform2f(u.uFog, e.fog[0], e.fog[1]); gl.uniform1f(u.uTime, o.time || 0); gl.uniform1f(u.uLeast, .0030); gl.uniform1f(u.uPower, power);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE); gl.depthMask(false); for (const m of [M.lamps, sparks.m]) { if (!m.n) continue; gl.bindBuffer(gl.ARRAY_BUFFER, m.buf); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 48, 0); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 48, 12); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 48, 24); gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 48, 32); gl.drawArrays(gl.TRIANGLES, 0, m.n); R.draws++; } gl.disable(gl.BLEND); gl.depthMask(true); gl.useProgram(R.prog);
    }

    /* ---- build ---- */
    function build() {
      made = true; const t0 = performance.now(), T = L.info.ms = {}, lap = n => { T[n] = Math.round((performance.now() - t0) * 10) / 10; };
      try { finish(R, PR.ground, { uN: 0, uK: 1, uC: 2, uB: 3 }); finish(R, PR.card, { uT: 0, uC: 2 }); finish(R, PR.spark, {}); } catch (e) { broken = e; if (g.console) console.error('land: ' + e.message); gl.useProgram(R.prog); return; } lap('shaders');
      map = L.map; tex.grain = R.tex(grain(sun), { repeat: 1 }); lap('grain'); mixture(); tex.kinds = kinds(); tex.colour = palette(); lap('kinds'); ground(); lap('ground');
      S = pictures(flo); tex.cards = R.tex(S.image, { crisp: 1 }); lap('pictures'); tex.sheet = R.tex(sheet().image(), { crisp: 1 }); tex.road = R.tex(lanes(P).image(), { repeat: 1 }); lap('sheets');
      const B = new Build(), G = new Build(), Q = new Build(); woods(); lap('woods'); houses(B, G); lines(Q); for (const e of D.road) strip(Q, e, e[1]); herds(); lap('houses'); deal(flock()); lap('deal'); M.houses = R.mesh(B); M.windows = R.mesh(G); M.roads = R.mesh(Q); L.info.houses = B.count + G.count; L.info.roads = Q.count; traffic(); light(); picture(); lap('all'); gl.useProgram(R.prog); S = null;
    }
    // the whole map from above, painted by the ground shader itself: what is far away is taken from here, so it doesn't flicker
    function picture() {
      const n = 512, h = 1024, q = tex.far = gl.createTexture(), f = gl.createFramebuffer(), v = gl.getParameter(gl.VIEWPORT), s = gl.getParameter(gl.SCISSOR_BOX), sc = gl.isEnabled(gl.SCISSOR_TEST), was = gl.getParameter(gl.FRAMEBUFFER_BINDING), c = gl.getParameter(gl.COLOR_CLEAR_VALUE); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, q); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, n, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.MIRRORED_REPEAT);
      gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, q, 0); gl.viewport(0, 0, n, h); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); const p = FT.hex(P.g[1]); gl.clearColor(p[0], p[1], p[2], 0); gl.clear(gl.COLOR_BUFFER_BIT);
      const a = 2 / map.W, b = 2 / map.H; bindGround({ vp: [a, 0, 0, 0, 0, 0, 0, 0, 0, b, 0, 0, -1 - D.x0 * a, -1 - D.z0 * b, 0, 1], eye: [0, 500, 400], time: 0, wet: 0, light: t.env }, CALM, 0); gl.uniform1f(PR.ground.U.uPass, 2); gl.uniform1f(PR.ground.U.uLift, 0); gl.drawElements(gl.TRIANGLES, M.ground.n, gl.UNSIGNED_SHORT, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, was); gl.deleteFramebuffer(f); gl.viewport(v[0], v[1], v[2], v[3]); if (sc) gl.enable(gl.SCISSOR_TEST); gl.scissor(s[0], s[1], s[2], s[3]); gl.clearColor(c[0], c[1], c[2], c[3]); gl.enable(gl.DEPTH_TEST);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, q); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    }

    /* ---- drawing ---- */
    const CALM = { cover: .15, dark: 0, sun: 1, wind: 0, rain: 0, snow: 0, wet: 0, storm: false }, A = { sunC: [0, 0, 0], sky: [0, 0, 0], fogC: [0, 0, 0], shine: [0, 0, 0] }, F1 = [.72, .78, .95], F2 = [.26, .28, .34], PLAIN = {}, GLOSS = { gloss: 0 }, LIT = { unlit: 1, flat: 1 }, ROAD = { cut: .4, bias: 1, gloss: 0 };
    const bind = (unit, q) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, q); };
    // the light of this moment, the same for both programs. A flash of lightning brightens it as it does for the strip (view.js)
    function lit(U, o, k, puffs) {
      const E = o.light || t.env, f = o.flash || 0, s = E.sun, l = Math.hypot(s[0], s[1], s[2]) || 1; for (let i = 0; i < 3; i++) { A.sunC[i] = E.sunC[i] + f * .35; A.sky[i] = E.sky[i] + f * F1[i]; A.fogC[i] = Math.min(1, E.fogC[i] + f * F2[i]); A.shine[i] = Math.min(1, A.fogC[i] * .7 + A.sky[i] * (night ? .12 : .34)); }
      gl.uniformMatrix4fv(U.uVP, false, o.vp); gl.uniform3f(U.uEye, o.eye[0], o.eye[1], o.eye[2]); gl.uniform3f(U.uSun, s[0] / l, s[1] / l, s[2] / l); gl.uniform3fv(U.uSunC, A.sunC); gl.uniform3fv(U.uSky, A.sky); gl.uniform3fv(U.uGnd, E.gnd); gl.uniform3fv(U.uFogC, A.fogC); gl.uniform2f(U.uFog, E.fog[0], E.fog[1]); gl.uniform1f(U.uTime, o.time || 0); gl.uniform1f(U.uPuffs, puffs); gl.uniform1f(U.uDither, R.dither); gl.uniform3f(U.uDim, dim[0], dim[1], dim[2]); gl.uniform1f(U.uSnow, k.snow || 0);
    }
    function bindGround(o, k, puffs) {
      const U = PR.ground.U, m = M.ground; gl.useProgram(PR.ground.p); lit(U, o, k, puffs); bind(1, tex.kinds); bind(2, tex.colour); bind(3, tex.far && o.eye[1] !== 500 ? tex.far : null); bind(0, tex.grain); gl.uniform4f(U.uMap, D.x0, D.z0, 1 / map.W, 1 / map.H); gl.uniform4f(U.uBox, D.box[0], D.box[1], D.box[2], D.box[3]); gl.uniform3fv(U.uShine, A.shine); gl.uniform2f(U.uShade, sun[0] / sunH * 15, sun[2] / sunH * 15); gl.uniform1f(U.uWet, o.wet || 0); gl.uniform1f(U.uDot, 2 / (Math.hypot(o.vp[1], o.vp[5], o.vp[9]) || 1) / (R.view ? R.view[3] : 504)); gl.uniform1f(U.uBand, id === 'keystone' ? 15 : 9); gl.uniform1f(U.uSpill, night ? 1 : 0); gl.uniform1f(U.uFir, flo ? 0 : 1);
      gl.bindBuffer(gl.ARRAY_BUFFER, m.v); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.e); for (let i = 0; i < 4; i++) gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i === 1 ? 12 : 0);
    }
    const L = {
      hd: D.hd, rings: D.rings.map(bytes), look: P, info: { ground: 0, cards: 0, inside: 0, houses: 0, roads: 0, traffic: 0, lamps: 0, ms: {} }, box: D.box, ready() { if (!made) build(); }, get made() { return made; }, get map() { return map || (map = FT.landMap(D)); }, high: (x, z) => L.map.high(x, z),
      draw(o) {
        if (!made) build(); if (broken) return; const k = o.kind || CALM, wet = o.wet || 0, bad = night ? 0 : Math.max(smooth(.28, .45, k.dark || 0), k.fog ? .7 : 0), puffs = night ? 0 : clamp((k.sun === undefined ? 1 : k.sun) * smooth(.1, .4, k.cover || 0) * .6, 0, .6), W = o.wind || V3; o.fx = Math.sin(o.c ? -o.c.Y : 0); o.fz = Math.cos(o.c ? o.c.Y : 0);
        gl.disable(gl.BLEND); gl.depthMask(true); { const U = PR.card.U, m = M.cards; gl.useProgram(PR.card.p); lit(U, o, k, puffs); bind(2, tex.colour); bind(0, tex.cards); gl.uniform2f(U.uWind, W[0], W[1]); gl.uniform1f(U.uSide, night ? .35 : clamp(k.sun === undefined ? 1 : k.sun, 0, 1)); gl.uniform3f(U.uMove, 0, 0, 0); gl.uniform2f(U.uStep, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, m.v); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.e); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.vertexAttribPointer(1, 2, gl.SHORT, false, 24, 12); gl.vertexAttribPointer(2, 2, gl.UNSIGNED_SHORT, true, 24, 16); gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, 24, 20);
          const calm = !night && (k.wind || 0) < 8 && (k.rain || 0) < .5 && !k.fog; gl.drawElements(gl.TRIANGLES, m.still + (k.storm ? 0 : m.cows) + (calm ? m.egrets : 0), gl.UNSIGNED_SHORT, 0); R.draws++; if (calm) fly(o, U, m); }
        gl.useProgram(R.prog); drive(o, k.storm ? 0 : k.dark > .5 ? .5 : 1); GLOSS.gloss = .2 * wet; ROAD.gloss = .55 * wet; if (moving.m.n) R.draw(moving.m, tex.sheet, PLAIN); R.draw(M.houses, tex.sheet, GLOSS); if (night || bad > .4) R.draw(M.windows, tex.sheet, LIT); R.draw(M.roads, tex.road, ROAD);
        bindGround(o, k, puffs); { const U = PR.ground.U; gl.uniform1f(U.uPass, 1); gl.uniform1f(U.uLift, D.tall * .74); gl.drawElements(gl.TRIANGLES, M.ground.n, gl.UNSIGNED_SHORT, 0); gl.uniform1f(U.uPass, 0); gl.uniform1f(U.uLift, 0); gl.drawElements(gl.TRIANGLES, map.inBox(o.eye[0], o.eye[2], -8) ? M.ground.n : M.ground.all, gl.UNSIGNED_SHORT, 0); R.draws += 2; } bind(3, null); bind(2, null); bind(1, null); gl.activeTexture(gl.TEXTURE0); gl.useProgram(R.prog); last = o; if (bad > .05 && o.c) shine(o, bad * .8);
      },
      // the caller has drawn what else is far away; the lamps come on top of it
      glow() { if (broken || !made || !last || !last.c) return; shine(last, 1); },
      free() { for (const n in M) { const m = M[n]; if (m.v) { gl.deleteBuffer(m.v); gl.deleteBuffer(m.e); } else if (m.buf) R.free(m); delete M[n]; } for (const n in tex) { gl.deleteTexture(tex[n]); delete tex[n]; } if (moving) R.free(moving.m); if (sparks) R.free(sparks.m); moving = sparks = last = null; made = false; }
    };
    let last = null;
    // the wedge comes from behind the start on the left and leaves over the strip, about once in a minute and a half
    function fly(o, U, m) {
      const T = 95, s = ((o.time || 0) + 34) % T, a = flo ? .9 : .35, x = -520 + s * (flo ? 11 : 8), z = -700 + s * 13, w = s * 5.2 % 4 | 0, f = M.flock[w === 3 ? 1 : w]; if (s > 80) return; const c = Math.cos(a), y = flo ? 34 : 88; gl.uniform3f(U.uMove, x, y + Math.sin(s * .4) * 3 + c * 0, z); gl.drawElements(gl.TRIANGLES, f[1] * 6, gl.UNSIGNED_SHORT, f[0] * 12); R.draws++;
    }
    return L;
  };
})(typeof window !== 'undefined' ? window : globalThis);
