/* Birds with a body: round from every side, with wings that beat. One shader moves them all, one drawing for each flock.

   FT.birds(R, list)          a list of birds becomes one mesh, sorted down the strip. One bird = { kind, x, y, z, size, yaw, shift }
                              kind   goose, pelican, gull, flamingo (they fly)    pel, gullst, flam, turkey (they stand)
                              size   half the span of the wings in metres. yaw 0 looks down the strip, y = its middle in the air, its feet on the ground
     .draw(o, first, count)  o = { move: [x, y, z], fall: [x, z] (a shadow on the ground along the light), alpha, time }
     .span(z0, z1)           [first, count] of those that stand between two places on the strip
     .free()
   FT.birds.sky(R, stand, flocks, sun)   what one strip has in the air and on the ground, drawn by lot for every race where it is Florida: see the end of the file

   A bird is made in its own measure: half the span = 1, x to the side, y up, z where it looks. The shader bends the wings at the shoulder and at the elbow, the outer part a little later than the inner one, and turns them against the air,
   so from the front one sees their upper and their lower side in turn. A standing bird keeps its wings inside its body, stretches and beats them now and then, looks round and picks something up from the ground. */
(function (g) {
  const FT = g.FT = g.FT || {}, TAU = Math.PI * 2, clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  // aP: place in the bird's own measure, and its way (whole number) + its place in time (fraction). aN: normal, and which way it looks. aU: where it is, how big. aC: colour, and the part: 0 body, 1 wing, 2 neck and head, 3 legs and tail
  const VS = `attribute vec4 aP,aN,aU,aC;uniform mat4 uVP;uniform vec3 uEye,uSun,uSunC,uSky,uGnd,uMove;uniform vec4 uFall;uniform vec2 uFog;uniform float uTime,uLive,uNear;varying vec3 vC;varying float vF;
void main(){vec3 p=aP.xyz,n=aN.xyz;float K=floor(aP.w),f=fract(aP.w)*1.0101,q=floor(aC.a*255.+.5),s=p.x<0.?-1.:1.,T=uTime*uLive,flies=1.-step(4.5,K);
float t=T*(K<.5?17.6:K<1.5?9.6:K<2.5?14.2:K<3.5?13.4:21.)+f*43.,b=K<.5||K>2.5&&K<3.5?.9+.1*sin(T*.7+f*31.):K<1.5?mix(.07,1.,smoothstep(-.45,.1,sin(T*.8+f*1.1))):K<2.5?mix(.1,1.,smoothstep(-.35,.25,sin(T*.62+f*29.))):1.;
if(q>.5&&q<1.5){float u=max(abs(p.x)-.08,0.),i=min(u,.37),o=max(u-.37,0.),a=mix(.24,.17+.66*sin(t),b),e=a+mix(-.38,-.16+.62*sin(t-1.25),b),c=mix(a,e,smoothstep(.22,.55,u)),w=b*cos(t)*u;
p=vec3(s*(.08+cos(a)*i+cos(e)*o),p.y+sin(a)*i+sin(e)*o+p.z*(w*.75+.2*smoothstep(0.,.3,u)),p.z-w*.12);n=normalize(vec3(-s*n.y*sin(c),n.y*cos(c),-n.y*(w*.75+.2)));
if(flies<.5){float k=smoothstep(.90,.95,sin(T*.33+f*71.));p=vec3(s*.05,.06,0.)+(p-vec3(s*.05,.06,0.))*k;p.y+=k*.1*abs(p.x);}}
if(flies<.5&&q>1.5&&q<2.5){float h=smoothstep(.70,.86,sin(T*.52+f*57.))*(1.95+.16*sin(T*8.+f*9.)),l=.55*sin(T*.43+f*37.)*(1.-smoothstep(0.,.6,h));vec2 d=p.yz-vec2(.10,.16);float m=h*mix(.45,1.,smoothstep(0.,.45,length(d))),c=cos(m),v=sin(m);
p.yz=vec2(.10,.16)+vec2(d.x*c-d.y*v,d.x*v+d.y*c);n.yz=vec2(n.y*c-n.z*v,n.y*v+n.z*c);m=l*smoothstep(.15,.5,d.x);c=cos(m);v=sin(m);d=vec2(p.x,p.z-.2);p.xz=vec2(d.x*c+d.y*v,.2-d.x*v+d.y*c);n.xz=vec2(n.x*c+n.z*v,n.z*c-n.x*v);}
p.y-=flies*b*.07*sin(t-.35);float a=aN.w*3.14159265,c=cos(a),v=sin(a);vec3 O=aU.xyz+uMove+flies*aU.w*vec3(.32*sin(T*.61+f*23.),.24*sin(T*.83+f*41.),.36*sin(T*.47+f*13.)),w=O+aU.w*vec3(p.x*c+p.z*v,p.y,p.z*c-p.x*v);n=normalize(vec3(n.x*c+n.z*v,n.y,n.z*c-n.x*v));
if(uFall.z>0.)w=vec3(w.x+uFall.x*(w.y-.032),.032,w.z+uFall.y*(w.y-.032));
vC=aC.rgb*(mix(uGnd,uSky,n.y*.5+.5)+uSunC*max(dot(n,uSun),0.));vF=clamp((distance(uEye,w)-uFog.x)/(uFog.y-uFog.x),0.,1.);gl_Position=distance(uEye,O)<uNear?vec4(2.,2.,2.,1.):uVP*vec4(w,1.);}`;
  const FS = `precision mediump float;varying vec3 vC;varying float vF;uniform vec3 uFogC;uniform float uDither,uAlpha;
float bay(vec2 p){vec2 q=mod(floor(p),4.);float a=mod(q.x+q.y*2.,4.);float b=mod(q.x*3.+q.y,4.);return (a*4.+b)/16.;}
void main(){vec3 c=mix(vC,uFogC,vF*vF);if(uAlpha<1.)c=vec3(0.);else c=floor(c*uDither+bay(gl_FragCoord.xy)*.9)/uDither;gl_FragColor=vec4(c,uAlpha);}`;
  const program = R => R.birdP || (R.birdP = R.program(VS, FS));

  /* ---- how they are built ---- */
  // how each one moves in the shader, and how far below its middle the feet of one that stands are
  const WAY = { goose: 0, pelican: 1, gull: 2, flamingo: 3, pel: 5, gullst: 5, flam: 5, turkey: 5 }, FOOT = { pel: .275, gullst: .345, turkey: .445, flam: .70 }, SHAPE = {};
  function shape(kind) {
    if (SHAPE[kind]) return SHAPE[kind];
    const V = [], rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
    const tri = (a, b, c, part) => { const u = [0, 1, 2].map(i => b.p[i] - a.p[i]), v = [0, 1, 2].map(i => c.p[i] - a.p[i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; if (Math.hypot(...n) < 1e-7) return; if (n[0] * (a.n[0] + b.n[0] + c.n[0]) + n[1] * (a.n[1] + b.n[1] + c.n[1]) + n[2] * (a.n[2] + b.n[2] + c.n[2]) < 0) { const k = b; b = c; c = k; } for (const q of [a, b, c]) V.push([...q.p, ...q.n, ...rgb(q.c), part]); };
    const quad = (a, b, c, d, part) => { tri(a, b, c, part); tri(a, c, d, part); };
    // a tube of rings along a way in the middle of the bird: [z, y, half its width, half its height, colour above, colour below]. For what stands upright, above is the back of it
    const tube = (part, rings, o) => {
      o = o || {}; const m = o.sides || 6, x0 = o.x || 0, P = rings.map((r, i) => { const a = rings[Math.max(0, i - 1)], b = rings[Math.min(rings.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, dz = (b[0] - a[0]) / l, dy = (b[1] - a[1]) / l; return Array.from({ length: m }, (_, k) => { const q = (k + .5) / m * TAU, s = Math.sin(q), c = Math.cos(q); return { p: [x0 + s * r[2], r[1] + c * r[3] * dz, r[0] - c * r[3] * dy], n: [s, c * dz, -c * dy], c: c > -.05 ? r[4] : r[5] || r[4] }; }); });
      for (let i = 0; i + 1 < P.length; i++) for (let k = 0; k < m; k++) quad(P[i][k], P[i][(k + 1) % m], P[i + 1][(k + 1) % m], P[i + 1][k], part);
      for (const [R, z] of [[P[0], -1], [P[P.length - 1], 1]]) for (let k = 1; k + 1 < m; k++) { const n = [0, 0, z], q = i => ({ p: R[i].p, n, c: R[i].c }); tri(q(0), q(k), q(k + 1), part); }
    };
    // a thin sheet with two sides: corners [x, y, z], colours of the upper and of the lower side
    const sheet = (part, a, b, c, d, up, low, nx) => { for (const [k, col] of [[1, up], [-1, low]]) { const n = nx ? nx.map(v => v * k) : [0, k, 0], q = (p, j) => ({ p, n, c: Array.isArray(col) ? col[j] : col }); quad(q(a, 0), q(b, 0), q(c, 1), q(d, 1), part); } };
    // both wings: places along the span [u, front edge, back edge], the height of the shoulder, colours above and below: [small feathers, long feathers, tip]
    const wings = (st, y, up, low) => { for (const s of [1, -1]) for (let i = 0; i + 1 < st.length; i++) { const [u, a, b] = st[i], [v, c, d] = st[i + 1], e = a + (b - a) * .46, f = c + (d - c) * .46, far = i + 2 === st.length; sheet(1, [s * u, y, a], [s * v, y, c], [s * v, y, f], [s * u, y, e], far ? up[1] : up[0], far ? low[1] : low[0]); sheet(1, [s * u, y, e], [s * v, y, f], [s * v, y, d], [s * u, y, b], far ? up[2] : up[1], far ? low[2] : low[1]); } };
    const legs = (x, y0, y1, w, c, foot) => { for (const s of [1, -1]) { tube(3, [[0, y0, w * 1.2, w * 1.2, c], [.01, (y0 + y1) / 2, w, w, c], [0, y1, w, w, c]], { sides: 4, x: s * x }); if (foot) tube(3, [[-.03, y1 + .015, foot * .5, .014, c], [foot * 2.2, y1 + .012, foot, .012, c]], { sides: 4, x: s * x }); } };
    const W = '#ffffff', S = '#d3dee6', D = '#aebecb';
    if (kind === 'goose') {
      tube(0, [[-.44, .035, .03, .02, '#f4efe6'], [-.32, .02, .085, .07, '#f4efe6', '#ffffff'], [-.24, .012, .11, .095, '#7d6a55', '#f0e7d8'], [-.04, 0, .145, .125, '#927c63', '#dccbb0'], [.14, 0, .13, .12, '#9c866c', '#e6d8be'], [.27, .02, .08, .08, '#a58f74', '#efe3cc']]);
      tube(2, [[.25, .025, .062, .062, '#17171b'], [.42, .05, .042, .042, '#17171b'], [.60, .08, .04, .04, '#17171b'], [.66, .09, .054, .054, '#1d1d22', '#f6f2ea'], [.73, .09, .048, .046, '#1d1d22', '#f6f2ea'], [.78, .08, .032, .03, '#17171b'], [.90, .065, .016, .012, '#0f0f12']]);
      sheet(3, [.05, .04, -.38], [-.05, .04, -.38], [-.13, .04, -.60], [.13, .04, -.60], ['#26221f', '#17171b'], ['#26221f', '#17171b']); wings([[.06, .17, -.17], [.45, .22, -.15], [.76, .10, -.20], [1, -.12, -.22]], .05, ['#a58e72', '#75634f', '#3a322b'], ['#d9c8ac', '#ab9880', '#706253']);
    } else if (kind === 'pelican') {
      tube(0, [[-.48, .03, .04, .02, '#4a3f36'], [-.32, .02, .095, .07, '#6f6152', '#4f463d'], [-.05, .005, .145, .125, '#94836f', '#5a5047'], [.16, .02, .13, .12, '#9c8b76', '#5f554b'], [.30, .06, .075, .08, '#a08f7a', '#6b6055']]);
      tube(2, [[.26, .07, .075, .075, '#c8a878', '#8a6a4a'], [.35, .13, .058, .058, '#f3e6c2', '#c8a878'], [.44, .15, .062, .06, '#fff4d2', '#f3e6c2'], [.53, .135, .05, .048, '#fff4d2', '#f3e6c2'], [.58, .12, .034, .028, '#e8a24a', '#d0843a'], [.80, .065, .032, .022, '#f0b45a', '#d0843a'], [1.02, .01, .014, .012, '#c8663a']]); tube(2, [[.56, .09, .026, .028, '#a8663a'], [.72, .045, .032, .045, '#b87444', '#8f5832'], [.92, .015, .012, .014, '#a8663a']], { sides: 5 });
      wings([[.06, .16, -.16], [.45, .21, -.11], [.78, .08, -.17], [1, -.12, -.21]], .06, ['#a4937d', '#6a5c4d', '#2b2521'], ['#8d7e6c', '#5a4f44', '#332d28']);
    } else if (kind === 'gull') {
      tube(0, [[-.44, .03, .03, .02, W], [-.28, .015, .085, .07, W, S], [-.02, 0, .125, .11, '#b4bfca', W], [.16, .01, .11, .105, '#c6d0d9', W], [.28, .03, .075, .075, W, S]]); tube(2, [[.25, .035, .07, .07, W, S], [.36, .06, .075, .07, W, S], [.44, .055, .052, .05, W, S], [.47, .045, .032, .027, '#ffc02e'], [.61, .025, .013, .014, '#e89a1e']]);
      sheet(3, [.05, .035, -.36], [-.05, .035, -.36], [-.13, .035, -.56], [.13, .035, -.56], [W, W], [S, S]); wings([[.06, .15, -.14], [.45, .25, -.06], [.78, .11, -.11], [1, -.12, -.15]], .05, ['#a9b5c1', '#bcc7d1', '#16181d'], [W, '#e6edf2', '#2a2e36']);
    } else if (kind === 'gullst') {
      tube(0, [[-.58, -.03, .02, .014, '#16181d'], [-.44, 0, .06, .045, '#22262e', '#eef3f6'], [-.28, .025, .115, .095, '#97a4b1', W], [-.04, .045, .16, .145, '#a9b5c1', W], [.12, .085, .145, .14, '#c6d0d9', W], [.22, .135, .095, .095, W, S]]); tube(2, [[.15, .125, .085, .085, W, S], [.22, .25, .068, .068, W, S], [.25, .34, .078, .075, W, S], [.33, .365, .062, .058, W, S], [.375, .355, .034, .03, '#ffc02e'], [.47, .325, .024, .026, '#ffb01e', '#e0452e'], [.51, .295, .01, .01, '#e89a1e']]);
      legs(.05, -.07, -.34, .022, '#f0b52a', .05); wings([[.06, .15, -.14], [.45, .25, -.08], [.78, .11, -.13], [1, -.10, -.16]], .1, ['#a9b5c1', '#bcc7d1', '#16181d'], [W, '#e6edf2', '#2a2e36']);
    } else if (kind === 'flamingo') {
      tube(0, [[-.36, .02, .03, .025, '#ff9cc0'], [-.22, .01, .095, .08, '#ff86b0', '#f06a9a'], [0, 0, .13, .115, '#ff8fb6', '#f4709e'], [.15, .005, .09, .09, '#ff9cc0', '#ff7aa6']]); tube(2, [[.12, .005, .06, .06, '#ff8fb6', '#f4709e'], [.36, -.015, .042, .042, '#ff8fb6', '#f4709e'], [.62, -.03, .038, .038, '#ff8fb6', '#f4709e'], [.73, -.02, .055, .05, '#ff9cc0', '#ff7aa6'], [.80, -.03, .042, .04, '#ff9cc0'], [.84, -.055, .032, .032, '#ffe9d8'], [.89, -.115, .024, .024, '#23262e'], [.88, -.165, .010, .010, '#23262e']]);
      for (const s of [1, -1]) tube(3, [[-.24, -.01, .02, .02, '#ff7aa6'], [-.66, -.015, .017, .017, '#f06a9a'], [-1.0, -.02, .017, .015, '#f06a9a'], [-1.10, -.02, .034, .013, '#e0558a']], { sides: 4, x: s * .035 }); wings([[.06, .15, -.17], [.45, .20, -.15], [.78, .08, -.20], [1, -.08, -.20]], .04, ['#ff6a94', '#ff9cc0', '#17181d'], ['#ff4f7e', '#23242b', '#17181d']);
    } else if (kind === 'pel') {
      tube(0, [[-.54, -.03, .04, .025, '#4a3f36'], [-.38, .01, .11, .09, '#6f6152', '#4f463d'], [-.10, .06, .205, .19, '#94836f', '#5a5047'], [.12, .12, .19, .185, '#a08f7a', '#6b6055'], [.24, .21, .10, .11, '#b8a68c', '#8a6a4a']]);
      tube(2, [[.15, .19, .095, .095, '#8a6a4a', '#d8c49a'], [.27, .36, .068, .068, '#6b4a30', '#f3e6c2'], [.22, .54, .058, .058, '#6b4a30', '#fff4d2'], [.23, .68, .064, .064, '#e8d8b0', '#fff4d2'], [.31, .77, .082, .074, '#fff4d2', '#f3e6c2'], [.41, .75, .058, .054, '#fff4d2', '#f3e6c2'], [.45, .725, .046, .03, '#f0b45a', '#d0843a'], [.64, .56, .042, .026, '#f0b45a', '#d0843a'], [.82, .37, .016, .014, '#c8663a']]); tube(2, [[.43, .69, .036, .045, '#b87444', '#a8663a'], [.57, .52, .044, .075, '#b87444', '#8f5832'], [.77, .36, .012, .014, '#a8663a']], { sides: 5 });
      legs(.08, -.08, -.27, .032, '#5a5047', .07); wings([[.06, .16, -.18], [.45, .21, -.13], [.78, .08, -.19], [1, -.12, -.21]], .12, ['#a4937d', '#6a5c4d', '#2b2521'], ['#8d7e6c', '#5a4f44', '#332d28']);
    } else if (kind === 'turkey') {
      tube(0, [[-.34, .07, .10, .09, '#4a3426'], [-.14, .06, .235, .215, '#6e5240', '#3f2c20'], [.08, .06, .25, .235, '#7a5c46', '#46321f'], [.25, .12, .15, .16, '#5e4636', '#2a1c18']]); tube(2, [[.20, .16, .09, .09, '#4a3426'], [.31, .31, .05, .05, '#8fb7d8', '#e0433f'], [.32, .43, .045, .045, '#8fb7d8', '#e0433f'], [.37, .50, .06, .055, '#8fb7d8', '#c8dcec'], [.44, .49, .034, .03, '#e8c070'], [.52, .465, .012, .012, '#d8a850']]); tube(2, [[.36, .45, .026, .02, '#e0433f'], [.38, .33, .022, .02, '#c8302c']], { sides: 4 });
      // the fan: nine feathers, dark at the root, a pale band at the edge
      for (let i = 0; i < 9; i++) { const a = (i - 4) * .33, b = .155, P = (q, r) => [Math.sin(a + q) * r, .10 + Math.cos(a + q) * r * .96, -.26 - Math.cos(a + q) * r * .24 - (i & 1) * .012], n = [0, .24, .97]; for (const [r0, r1, c, d] of [[.08, .34, '#5e4636', '#7a5c46'], [.34, .47, '#3a281e', '#2a1c18'], [.47, .56, '#d8b888', '#e8d0a8']]) sheet(3, P(-b * .9, r0), P(b * .9, r0), P(b, r1), P(-b, r1), [c, d], ['#4a3830', '#3a2a22'], n); }
      legs(.09, -.12, -.44, .026, '#c98a4a', .06); wings([[.06, .16, -.16], [.45, .18, -.16], [.72, .08, -.18], [.86, -.04, -.16]], .1, ['#7a5c46', '#5e4636', '#c8b090'], ['#5e4636', '#4a3830', '#a89070']);
    } else {
      const P = '#ff8fb6', Q = '#ec5f92'; tube(0, [[-.42, .06, .03, .03, P], [-.26, .035, .11, .095, '#ff9cc0', Q], [0, .03, .165, .15, '#ff9cc0', Q], [.16, .07, .11, .11, P, Q]], { sides: 7 }); tube(2, [[.11, .09, .064, .064, P, Q], [.27, .20, .048, .048, P, Q], [.32, .36, .042, .042, P, Q], [.25, .51, .042, .042, P, Q], [.21, .63, .044, .044, P, Q], [.27, .73, .058, .054, '#ff9cc0', P], [.35, .715, .044, .042, P], [.40, .66, .032, .032, '#ffe9d8'], [.44, .57, .026, .026, '#23262e'], [.43, .50, .010, .010, '#23262e']]);
      legs(.05, -.07, -.69, .018, '#f0709c', .045); for (const s of [1, -1]) sheet(0, [s * .163, .11, .10], [s * .180, .02, .06], [s * .115, .02, -.32], [s * .095, .09, -.30], ['#ff6a94', '#e2417f'], ['#ff6a94', '#e2417f'], [s * .97, .24, 0]); wings([[.06, .16, -.18], [.45, .20, -.16], [.78, .08, -.20], [1, -.08, -.20]], .1, ['#ff6a94', '#ff9cc0', '#17181d'], ['#ff4f7e', '#23242b', '#17181d']);
    }
    return SHAPE[kind] = V;
  }

  FT.birds = function (R, list) {
    const gl = R.gl, P = program(R), L = list.slice().sort((a, b) => a.z - b.z), n = L.reduce((q, b) => q + shape(b.kind).length, 0), buf = new ArrayBuffer(n * 40), F = new Float32Array(buf), I = new Int8Array(buf), B = new Uint8Array(buf), at = []; let o = 0;
    L.forEach((b, i) => { const V = shape(b.kind), way = WAY[b.kind] + clamp(b.shift === undefined ? i * .381966 % 1 : b.shift, 0, .99), yaw = Math.round(((((b.yaw || 0) / Math.PI + 1) % 2 + 2) % 2 - 1) * 127); at.push([b.z, o]); for (const v of V) { const k = o * 10; F[k] = v[0]; F[k + 1] = v[1]; F[k + 2] = v[2]; F[k + 3] = way; for (let j = 0; j < 3; j++) I[k * 4 + 16 + j] = Math.round(clamp(v[3 + j], -1, 1) * 127); I[k * 4 + 19] = yaw; F[k + 5] = b.x; F[k + 6] = (b.y || 0) + (FOOT[b.kind] || 0) * b.size; F[k + 7] = b.z; F[k + 8] = b.size; for (let j = 0; j < 3; j++) B[k * 4 + 36 + j] = v[6 + j]; B[k * 4 + 39] = v[9]; o++; } });
    const v = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, v); gl.bufferData(gl.ARRAY_BUFFER, buf, gl.STATIC_DRAW); at.push([1e9, n]); const span = [0, 0];
    return {
      n, count: L.length, P,
      span(z0, z1) { let a = 0, b; while (at[a][0] < z0) a++; b = a; while (at[b][0] <= z1) b++; b = Math.min(b, at.length - 1); span[0] = at[a][1]; span[1] = Math.max(0, at[b][1] - at[a][1]); return span; },
      // the program must be on and its light set: use(R, light) below, or whoever has a light of his own
      draw(o, first, count) {
        const U = P.U, m = o.move, f = o.fall; if (count === 0) return; gl.bindBuffer(gl.ARRAY_BUFFER, v); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 40, 0); gl.vertexAttribPointer(1, 4, gl.BYTE, true, 40, 16); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 40, 20); gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, 40, 36);
        gl.uniform3f(U.uMove, m ? m[0] : 0, m ? m[1] : 0, m ? m[2] : 0); gl.uniform4f(U.uFall, f ? f[0] : 0, f ? f[1] : 0, f ? 1 : 0, 0); gl.uniform1f(U.uAlpha, f ? o.alpha : 1); gl.uniform1f(U.uTime, o.time || 0); gl.uniform1f(U.uLive, still ? .4 : 1); gl.uniform1f(U.uNear, f ? 0 : o.near || 0);
        if (f) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2, -4); } else { gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.CULL_FACE); }
        gl.drawArrays(gl.TRIANGLES, first || 0, count === undefined ? n : count); R.draws++; if (f) gl.disable(gl.POLYGON_OFFSET_FILL); else gl.disable(gl.CULL_FACE);
      },
      free() { gl.deleteBuffer(v); }
    };
  };
  // who asked for less motion sees slower birds
  const still = !!(g.matchMedia && g.matchMedia('(prefers-reduced-motion: reduce)').matches);
  // the light of the strip for the picture that is being painted, as gl.js has it
  const use = FT.birds.use = R => { const gl = R.gl, U = program(R).U, E = R.env, s = E.sun, l = Math.hypot(s[0], s[1], s[2]) || 1; gl.useProgram(R.birdP.pr); gl.uniformMatrix4fv(U.uVP, false, R.vp); gl.uniform3fv(U.uEye, R.eye); gl.uniform3f(U.uSun, s[0] / l, s[1] / l, s[2] / l); gl.uniform3fv(U.uSunC, E.sunC); gl.uniform3fv(U.uSky, E.sky); gl.uniform3fv(U.uGnd, E.gnd); gl.uniform2fv(U.uFog, E.fog); gl.uniform3fv(U.uFogC, E.fogC); gl.uniform1f(U.uDither, R.dither); };
  /* A wedge: the first one in front in the middle, the others behind it to both sides in turn. size = half the span, seed = its small irregularities, yaw = where they fly to. Gulls keep no order */
  const BIG = { goose: .98, pelican: 1.25, gull: .8, flamingo: .95, pel: 1.02, gullst: .82, flam: .92 }, STANDS = { pelican: 'pel', gull: 'gullst', flamingo: 'flam' };
  FT.birds.wedge = (kind, n, seed, more, yaw) => { const r = FT.rng(seed || 5), a = yaw || 0, c = Math.cos(a), v = Math.sin(a), size = BIG[kind] * (more || 1), gap = size * 1.78, back = size * (kind === 'pelican' ? 1.5 : 1.85), loose = kind === 'gull' ? 1.7 : .3; return Array.from({ length: n }, (_, i) => { const s = i & 1 ? 1 : -1, q = i + 1 >> 1, x = s * q * gap + (r() - .5) * gap * loose, z = -q * back + (r() - .5) * back * loose * 1.3; return { kind, x: x * c + z * v, y: (r() - .5) * size * (kind === 'gull' ? 3 : .5), z: z * c - x * v, size: size * (.94 + r() * .12), yaw: a }; }); };
  // the birds of Florida in the race with this seed, all of them the same kind: one race in ten flamingos, or else gulls or pelicans
  const lot = FT.birds.lot = seed => { const r = FT.rng((seed ^ 0x2b17d) >>> 0); r(); return r() < .1 ? 'flamingo' : r() < .5 ? 'gull' : 'pelican'; };

  /* ---- the birds of one strip ----
     stand: everybody on the ground, as FT.birds wants them. The kind 'any' is drawn by lot for every race, once for all of them: see lot().
     flocks: [{ kind, n, seed, x, y, v, sway, lap, from }] kind 'any': the same lot. v = metres a second down the strip, lap = how many metres until it comes round again, from = where it is at second 0.
     The first flock also greets whoever has finished: it flies behind the car, toward the camera that looks back */
  FT.birds.sky = function (R, stand, flocks, sun) {
    const fall = [-sun[0] / sun[1], -sun[2] / sun[1]], o = { move: [0, 0, 0], time: 0, fall: null, alpha: 1, near: 0 }, some = stand.some(b => b.kind === 'any') || (flocks || []).some(f => f.kind === 'any'); program(R); let A = null, G = [], was, now = '', met = -1;
    const air = (f, kind) => { const birds = FT.birds.wedge(kind, f.n, f.seed); return Object.assign({}, f, { now: kind, m: FT.birds(R, birds), len: Math.max(...birds.map(b => Math.abs(b.z))) + 3 }); }, free = () => { if (A) A.free(); G.forEach(f => f.m.free()); A = null; G = []; };
    function cast(seed) {
      if (was !== undefined && (!some || was === seed)) return; was = seed; const k = some ? lot(seed) : ''; if (some && k === now) return; now = k; free();
      const list = stand.map(b => b.kind === 'any' ? Object.assign({}, b, { kind: STANDS[k], size: BIG[STANDS[k]] * b.size }) : b); A = list.length ? FT.birds(R, list) : null; G = (flocks || []).map(f => air(f, f.kind === 'any' ? k : f.kind));
    }
    cast(1);
    const smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
    /* paints what stands between z0 and z1 and what flies there. calm: no storm of a challenge match (then all of them have left). k: the weather, nobody flies in rain, fog or a strong wind. win: above 0 while the camera looks back after the finish. low: their shadows */
    function all(z0, z1, t, calm, k, win, low, alpha) {
      if (!calm || !A && !G.length) return; const fair = !(k && ((k.wind || 0) >= 8 || (k.rain || 0) >= .5 || k.fog)); o.time = t; o.fall = low ? fall : null; o.alpha = alpha; o.near = 0; let on = 0; const go = () => { if (!on) { use(R); on = 1; } };
      o.move[0] = o.move[1] = o.move[2] = 0; if (A) { const s = A.span(z0 - 2, z1 + 2); if (s[1]) { go(); A.draw(o, s[0], s[1]); } } if (win > 0) { if (met < 0) met = t; } else met = -1;
      if (fair) for (let i = 0; i < G.length; i++) {
        const f = G[i]; let z = ((t * f.v + f.from) % f.lap + f.lap) % f.lap - 170, x = f.x + Math.sin(z / 47) * (f.sway || 1.6), y = f.y + Math.sin(z / 31) * .5;
        if (win > 0 && !i) { const s = t - met, e = R.eye, D = 24 + 17 * smooth(0, 3, s) - 8.5 * Math.max(0, s - 6.5); if (D < -40) continue; z = e[2] - D; x = e[0] - Math.sign(e[0] || 1) * D * .2; y = e[1] + 1.2 + D * .042 + Math.sin(s * .7) * .4; }
        if (z < z0 - f.len || z > z1 + f.len) continue; go(); o.near = 4; o.move[0] = x; o.move[1] = y; o.move[2] = z; f.m.draw(o);
      }
      if (on) R.gl.useProgram(R.prog);
    }
    return { all, cast, free, get kind() { return now; }, get flocks() { return G; }, get stand() { return A; } };
  };
})(typeof window !== 'undefined' ? window : globalThis);
