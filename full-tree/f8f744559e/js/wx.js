/* The weather you can see: what falls, blows, flashes, and lies on the road. One for each renderer. A clear day draws nothing and costs nothing.

   const W = FT.wx(R);   W.on = (type, d) => {};                  // 'thunder' { near 0..1, delay in seconds, pan -1..1 } after a flash, 'strike' { pan }
   W.set(kind, day, T, { calm });                                 // once a race. kind = FT.weather.of(day). calm: the player wants less movement, so flashes are a quarter as strong
   W.update(dt, { cams, cars, phase, win, duo });                 // once a frame
   W.far(o);   W.road(z0, z1, blur);   W.draw(vp, eye, c, env);   // once a picture: far away over the country (from T.sky), on the road (from T.draw), and all the rest, last
   W.strike(x, y, z);                                             // a bolt out of the sky hits this place now
   W.wind [x, z] in metres a second with gusts,  W.flash 0..1,  W.level { rain, wind, snow, storm } 0..1 for the sound
   Wind and lightning come from day.seed and the clock of the race alone: the same day is the same on every phone. */
(function (g) {
  const FT = g.FT = g.FT || {};
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, k) => a + (b - a) * k, smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  /* Light that jumps can hurt people. A flash needs RISE seconds to come up, there is one of them and a weak glow after it, and the next one starts GAP seconds later at the earliest: never more than two in one second */
  const RISE = .075, GAP = .75, CALM = .25;
  const pulse = a => a <= 0 ? 0 : Math.max(a < RISE ? smooth(0, RISE, a) : a < .12 ? 1 : Math.exp((.12 - a) / .11), .26 * smooth(.18, .30, a) * Math.exp(-Math.max(0, a - .34) / .26));

  /* ---- shaders. All meshes here have the layout of gl.js: aP place, aN and aU and aC whatever the part needs ---- */
  const VERT = 'precision highp float;attribute vec3 aP,aN;attribute vec2 aU;attribute vec4 aC;uniform mat4 uVP;\n', FRAG = '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n';
  const BAY = 'float bay(vec2 p){vec2 q=mod(floor(p),4.);float a=mod(q.x+q.y*2.,4.);float b=mod(q.x*3.+q.y,4.);return (a*4.+b)/16.;}\n';
  /* Rain and snow. Every drop has its place in a box that repeats in all directions; uLow is the corner of the piece in front of the lens, uTrav how far everything has fallen. A streak is q whole pixels wide and
     points where the drop flies as seen from the moving camera (uVel). uK = size of the box, seconds of flight in one streak, widest streak in pixels, swirl in metres */
  const DROP_V = VERT + `uniform vec3 uTrav,uLow,uVel,uNear,uFar,uLC;uniform vec4 uK,uL[6];uniform vec2 uPx,uA;uniform float uNow,uCap;varying vec4 vC;varying float vA;
void main(){vec3 p=uLow+mod(aP*uK.x+uTrav-uLow,uK.x);p+=uK.w*vec3(sin(uNow*1.7+aU.x*6.28),.4*sin(uNow*2.3+aU.y*6.28),cos(uNow*1.3+aU.y*5.+aU.x*3.));
vec4 a=uVP*vec4(p,1.),b=uVP*vec4(p-uVel*uK.y*(.7+.6*aN.z),1.);float w=min(a.w,b.w);
if(w<3.5||p.y<.05){gl_Position=vec4(3.,3.,3.,1.);return;}
vec2 s=(a.xy/a.w-b.xy/b.w)/uPx,d;float l=length(s);d=l>.01?s/l:vec2(0.,-1.);float q=floor(clamp(uK.z*(uK.w>0.?17.:10.)/w,1.,uK.z)+.5);
vec4 o=mix(b,a,aN.x);o.xy+=(vec2(-d.y,d.x)*aN.y+d*(aN.x*2.-1.)*uCap)*q*.5*uPx*o.w;
float k=clamp((w-7.)/24.,0.,1.),m=0.;for(int i=0;i<6;i++){vec3 e=p-uL[i].xyz;float z=max(0.,1.-dot(e,e)*uL[i].w);m+=z*z;}
vC=vec4(mix(uNear,uFar,k)+uLC*min(m,1.),mix(uA.x,uA.y,k));vA=aN.x;gl_Position=o;}`;
  const DROP_F = FRAG + 'varying vec4 vC;varying float vA;uniform float uTail;void main(){gl_FragColor=vec4(vC.rgb,vC.a*(vA<.5?uTail:1.));}';
  /* Drops that hit the road: flat rings and little crowns, four pictures each. Where the next one falls comes from a number for each quad and each round, so nothing is written from outside. uK = seconds of a round, length of road that repeats, how many of them, size */
  const RING_V = VERT + `uniform vec3 uR,uU,uTint;uniform vec4 uK;uniform float uNow,uZ,uAl;varying vec2 vU;varying vec4 vC;
void main(){float q=uNow/uK.x+aP.z,n=floor(q),f=(q-n)/.6;vec2 h=fract(sin(vec2(n*12.9898+aP.x*78.233,n*39.425+aP.y*51.135))*43758.5453);
if(f>1.||aN.z>uK.z){gl_Position=vec4(3.,3.,3.,1.);return;}
vec3 p=vec3(mix(-6.85,6.85,h.x),.04,uZ+mod(h.y*uK.y-uZ,uK.y));float s=uK.w*(.75+.5*aN.z/uK.z);p+=aC.x<.5?vec3(aN.x*s,0.,aN.y*s):(uR*aN.x+uU*(aN.y+.85))*s;
vU=vec2((aU.x+floor(f*4.)+aC.x*4.)*16./256.,aU.y*16./128.);vC=vec4(uTint,uAl);gl_Position=uVP*vec4(p,1.);}`;
  const PIC_F = FRAG + 'varying vec2 vU;varying vec4 vC;uniform sampler2D uT0;void main(){vec4 t=texture2D(uT0,vU);if(t.a<.3)discard;gl_FragColor=vec4(t.rgb*vC.rgb,t.a*vC.a);}';
  /* The wet road, laid over the dry one. Everything is worked out for the road's own pixels (8 a metre), so it belongs to the painted surface. rgb = what is added, a = how much of the road is left out.
     WETMAP says for one pixel: g its place, e and v the way to the eye, pud 1 = standing water, jit = ripples. uB = blur of the road at speed, uS = how hard water is driven over it (only in a storm: ROAD_F with SHEETS) */
  const ROAD_V = VERT + 'uniform vec2 uZ;varying vec2 vP;void main(){vP=vec2(aP.x,mix(uZ.x,uZ.y,aP.z));gl_Position=uVP*vec4(vP.x,.0165,vP.y,1.);}';
  const WETMAP = `vec2 g=(floor(vP*8.)+.5)/8.;vec3 e=uEye-vec3(g.x,0.,g.y);float d=length(e),x=abs(g.x);vec3 v=e/d;
vec4 a=texture2D(uT0,vP/vec2(16.,32.)),b=texture2D(uT0,vP.yx/vec2(61.,23.)+vec2(.31,.17));float jit=(a.b-.5)*clamp(46./d,0.,1.);
float lane=smoothstep(1.3,.5,abs(x-2.9)),h=mix(a.r,a.a,uB)*.68+mix(b.r,b.a,uB)*.32+.07*smoothstep(4.6,6.6,x)-.035*lane-.10*smoothstep(16.,9.,abs(g.y-4.));
float th=mix(.86,.47,uWet),pud=clamp((h-th)/(.008+.0009*d)+.5,0.,1.),f=clamp((d-uFog.x)/(uFog.y-uFog.x),0.,1.);f=1.-f*f;`;
  const ROAD_F = `varying vec2 vP;uniform sampler2D uT0;uniform vec3 uEye,uHaze,uTop,uDark,uDrift;uniform vec2 uFog;uniform float uWet,uB,uS;
void main(){${WETMAP}
float rim=clamp((h-th+.022)/(.008+.0009*d)+.5,0.,1.)-pud,c=1.-v.y,c3=c*c*c,F=clamp(mix((.035+.62*c3*c)*(.8+.4*a.b),.20+.80*c3,pud)*min(1.,uWet*1.5),0.,.92);
vec2 r=v.xz/(v.y+.22);float cl=texture2D(uT0,r*.11+uDrift.xy+jit*.02).g,dk=uWet*(.38+.16*pud+.16*rim);vec3 sky=mix(uTop,uHaze,c*c)*(.74+.34*step(.50,cl)+.20*step(.60,cl));
vec3 o=uDark*dk*(1.-F)+sky*F;float k=(1.-dk)*(1.-F);
#ifdef SHEETS
float sheet=uS*smoothstep(.54,.60,texture2D(uT0,vP/vec2(26.,9.)+uDrift.xz*vec2(1.,.2)).r*.5+texture2D(uT0,vP.yx/vec2(17.,41.)-uDrift.zx*vec2(.3,.8)).g*.5);o+=uHaze*sheet;k*=1.-sheet;
#endif
gl_FragColor=vec4(o,1.-k)*f;}`;
  /* One lamp on the wet road: it shines back where the road is a mirror between it and the eye, drawn out toward the eye. A piece of road for each lamp, only where it can be seen, because this is the dearest part of the picture.
     aP = place on the road, aN = the lamp, aC = colour and 1 / reach^2 */
  const LAMP_V = VERT + 'varying vec2 vP;varying vec3 vL;varying vec4 vC;void main(){vP=aP.xz;vL=aN;vC=aC;gl_Position=uVP*vec4(aP.x,.0165,aP.z,1.);}';
  const LAMP_F = FRAG + BAY + `varying vec2 vP;varying vec3 vL;varying vec4 vC;uniform sampler2D uT0;uniform vec3 uEye;uniform vec2 uFog;uniform float uWet,uB;
void main(){if(abs(vP.x)>7.1)discard;${WETMAP}
vec3 l=vL-vec3(g.x,0.,g.y);float q=dot(l,l),w=1.-q*vC.a;if(w<=0.)discard;vec2 u=normalize(e.xz+vec2(.0001));vec3 k=l*inversesqrt(q)+v;vec2 s=k.xz/k.y;float m=dot(s,u)+jit*.22,n=dot(s,vec2(-u.y,u.x))+jit*mix(.10,.05,pud);
vec3 L=vC.rgb*w*(exp(-m*m*mix(16.,40.,pud)-n*n*mix(230.,520.,pud))+.20*exp(-m*m*7.-n*n*60.));float lum=max(L.r,max(L.g,L.b)),st=floor(min(lum,1.2)*6.+bay(gl_FragCoord.xy)*.8)/6.;if(st<=0.)discard;
gl_FragColor=vec4(L*(st/lum*(.62+.38*pud)*uWet*f),0.);}`;
  /* Leaves. aP.x = place across (metres for the ones that lie in drifts, 0..1 for the others), aP.y = place along 0..1, aP.z = half a size; aN = corner x, y and kind: 0 lies in a drift, 1 rolls over the ground, 2 is in the air; aC = colour and own number.
     uPc = nearest z, width and length of the piece that repeats, clock; uGo = how far the wind has blown x, z, gust 0..1, light; uCar = x, z, speed of two cars: what lies beside or behind them is thrown up */
  const LEAF_V = VERT + `uniform vec4 uPc,uGo,uCar[2];uniform float uSide;varying vec2 vU;varying vec3 vC;
void main(){float k=aN.z,s=aC.a,t=uPc.w,e=k<.5?0.:k<1.5?.35+.5*s:.75+.5*s,f=fract(s*13.7),g=fract(s*41.3);vec3 p;
p.x=k<.5?aP.x*uSide:mod(aP.x*uPc.y+uGo.x*e,uPc.y)-uPc.y*.5;p.z=uPc.x+mod(aP.y*uPc.z+uGo.y*e-uPc.x,uPc.z);
p.y=k<.5?.05:k<1.5?.07+abs(sin(t*(2.+3.*f)+s*40.))*(.06+.6*uGo.z*g):.8+9.*f+.8*sin(t*1.3+s*20.);
float up=0.;for(int i=0;i<2;i++){vec4 c=uCar[i];float b=c.y-p.z+2.,l=8.+c.z*.55;if(c.z>4.&&b>0.&&b<l&&k<1.5){float a=max(0.,1.-abs(p.x-c.x)/6.6)*min(c.z,80.)*.055*sin(3.14159*b/l)*(.35+g);p+=vec3(sign(p.x-c.x)*a*.55,a,a*.9);up+=a;}}
float th=s*6.283+(k<.5?up*1.7:t*(1.2+2.*g)*(f<.5?-1.:1.)),ph=k<.5?min(up,1.)*(t*7.+s*9.):t*(3.5+5.*f)+up*3.,ct=cos(th),st=sin(th),cp=cos(ph);
p+=(vec3(ct,0.,st)*aN.x+vec3(-st*cp,sin(ph),ct*cp)*aN.y)*aP.z;vU=aU;vC=aC.rgb*uGo.w*(.72+.28*abs(cp));gl_Position=uVP*vec4(p,1.);}`;
  const LEAF_F = FRAG + 'varying vec2 vU;varying vec3 vC;uniform sampler2D uT0;void main(){vec4 a=texture2D(uT0,vU);if(a.a<.5)discard;gl_FragColor=vec4(a.rgb*vC,1.);}';
  // a bank of mist: a flat sheet just above the road, hard dots, thickest where two slow clouds meet
  const MIST_V = VERT + 'uniform vec4 uAt;varying vec2 vP;void main(){vec3 p=vec3(aP.x*uAt.w,uAt.z,mix(uAt.x,uAt.y,aP.z));vP=p.xz;gl_Position=uVP*vec4(p,1.);}';
  const MIST_F = FRAG + BAY + `varying vec2 vP;uniform sampler2D uT0;uniform vec4 uGo;uniform vec3 uC;uniform float uAl;
void main(){float n=texture2D(uT0,vP*uGo.zw+uGo.xy).g,d=floor(smoothstep(.38,.74,n)*4.+bay(gl_FragCoord.xy)*.95)/4.*uAl;if(d<.02)discard;gl_FragColor=vec4(uC,d);}`;

  /* A tornado: a tube that turns, bends and wanders. aP.x = once around, aP.y = from the foot to the clouds. uDim = height, radius at the foot, radius on top, how late it opens. uBend = lean x, lean z, sway, its own number.
     uTurn = clock, turns a second, how much of the outside is torn away, 1 for a flat ring on the ground. The dust at the foot is the same tube, short and wide */
  const TUBE_V = VERT + `uniform vec3 uFoot,uEye;uniform vec4 uDim,uBend,uTurn;uniform vec2 uSide;uniform vec3 uTile;uniform float uLin;varying vec4 vN;varying vec2 vQ;
void main(){float h=aP.y,a=aP.x*6.28318,s=uTurn.x,r=mix(uDim.y,uDim.z,pow(h,uDim.w));
r*=1.+.10*sin(h*17.-s*2.6+uBend.w)+.07*sin(a*2.+h*9.-s*4.)+.05*sin(a*3.-h*21.+s*6.);
vec2 c=uBend.xy*h*mix(h,1.,uLin)*uDim.x+uBend.z*uDim.x*h*(1.25-h)*vec2(sin(h*4.6-s*.55+uBend.w),cos(h*3.9-s*.43+uBend.w*1.7));
vec2 n=vec2(cos(a),sin(a));vec3 p=uFoot+vec3(c.x+n.x*r,h*uDim.x,c.y+n.y*r);vec2 v=normalize(uEye.xz-p.xz);
vN=vec4(mix(dot(n,v),1.,uTurn.w),dot(n,uSide),h,distance(uEye,p));vQ=vec2(aP.x*uTile.x+s*uTurn.y+h*uTile.z,h*uDim.x/(uDim.z+uDim.y)*uTile.y);gl_Position=uVP*vec4(p,1.);}`;
  const TUBE_F = FRAG + BAY + `varying vec4 vN;varying vec2 vQ;uniform sampler2D uT0;uniform vec3 uC0,uC1,uC2,uFogC;uniform vec4 uTear;uniform vec2 uFog;uniform float uFade,uTop,uFlash,uDust;
void main(){if(vN.x<0.)discard;float n=texture2D(uT0,vQ-vec2(0.,uTear.x*.16)).r,m=texture2D(uT0,vQ*vec2(.5,.31)+vec2(.37+uTear.x*.03,.2)).g,b=bay(gl_FragCoord.xy),h=vN.z;
float rim=vN.x-uTear.z*(.10+.62*n),top=(uTop-h)*3.4+(m-.5)*1.4;if(min(rim*4.,top)+(b-.5)*.8<.06||uFade<b+.02)discard;
float q=.40+(n-.5)*.62+(m-.5)*.44+vN.y*.20-(1.-vN.x)*.10;vec3 c=mix(uC0,uC1,floor(clamp(q+(b-.5)*.18,0.,.99)*5.)/4.);
c=mix(c,uC2*(.62+.2*floor(clamp(n*1.1+vN.y*.2+(b-.5)*.3,0.,.99)*4.)),max(uDust,clamp(1.-h*8.+(m-.5)*.9,0.,1.)*.8));c+=uFlash*vec3(.30,.34,.44)*(.35+.65*q);
float f=clamp((vN.w-uFog.x)/(uFog.y-uFog.x),0.,1.);gl_FragColor=vec4(mix(c,uFogC,min(f*.5,.34)),1.);}`;
  // what it carries around: hard dots on their way up. aP = angle, how far out, how high; aN = speed, size, own number
  const GRIT_V = VERT + `uniform vec3 uFoot;uniform vec4 uDim,uBend,uTurn;uniform float uPt;varying float vK;
void main(){float s=uTurn.x,h=fract(aP.z+s*.11*aN.x),a=aP.x*6.28318+s*(3.+2.4*aN.x)*(1.3-h),r=uDim.y*(.5+aP.y*(1.1-.5*h));vec2 c=uBend.xy*h*h*uDim.x*.1;
vec3 p=uFoot+vec3(cos(a)*r+c.x,h*uDim.x*(.4+.6*aN.y)+.2,sin(a)*r+c.y);vK=aN.z;gl_Position=uVP*vec4(p,1.);gl_PointSize=floor(1.+uPt*(.6+aN.y));}`;
  const GRIT_F = FRAG + 'varying float vK;uniform vec3 uC0,uC2;uniform float uFade;void main(){if(vK>uFade)discard;gl_FragColor=vec4(mix(uC0,uC2,step(.55,fract(vK*7.))),1.);}';

  FT.wx = function (R) {
    const NONE = { name: '', wind: 0, gust: 0, rain: 0, snow: 0, leaves: 0, wet: 0, bolts: 0, fog: null, storm: false };
    let K = NONE, T = null, t = 0, calm = false, side = 1, turn = 0, rs = null, cams = [], win = 0, seed = 1; const ph = new Float32Array(8);
    const W = { get cross() { return dash && { x: cross.x, z: cross.z, t: dash.t, i: dash.i, fade: cross.fade }; }, on: null, flash: 0, wind: [0, 0], level: { rain: 0, wind: 0, snow: 0, storm: 0 }, gust: 0, kind: NONE };

    /* ---- wind: 0..1, how much of the gust is blowing now ---- */
    const gustAt = s => { const a = Math.sin(s * .53 + ph[0]) + .6 * Math.sin(s * 1.21 + ph[1]) + .45 * Math.sin(s * .19 + ph[2]) + .22 * Math.sin(s * 2.9 + ph[3]); return smooth(0, 1, .5 + a * .3); };
    function blow() {
      const k = W.gust = gustAt(t), s = K.wind + K.gust * k, a = turn + .16 * Math.sin(t * .31 + ph[4]) + .07 * Math.sin(t * .83 + ph[5]); W.wind[0] = side * Math.cos(a) * s; W.wind[1] = Math.sin(a) * s;
      const l = W.level; l.rain = K.rain * (.84 + .16 * k); l.wind = clamp((s - 3) / 40, 0, 1); l.snow = K.snow * (.8 + .2 * k); l.storm = K.storm ? .8 + .2 * k : K.bolts ? .25 : 0;
    }

    /* ---- lightning: what comes next is known in advance. Every flash takes the same amount of dice, so the seed decides the whole evening ---- */
    const next = { t: 1e9, main: true, near: false, d: 0, u: 0, v: 0, w: 0, seed: 0 }, now = [0, 1, 2].map(() => ({ at: -9, top: 0, from: 0 })); let nowAt = 0, lastAt = -9, upA = -9, upB = -9, soon = false;
    function plan(first) {
      const u = rs(), a = rs(), b = rs(), far = rs(); next.u = rs(); next.v = rs(); next.w = rs(); next.seed = rs() * 1e9 | 0;
      const e = -Math.log(1 - u * .97), hot = K.storm; next.main = !hot || a < .5;                                                      // in a hurricane every second one is only a glow far away
      const wait = hot ? GAP + e * (60 / K.bolts / 2 - GAP) : Math.max(1.5, 1.8 + e * (60 / K.bolts - 1.8)); next.t = first ? t + .9 + u * 2.4 : Math.max(lastAt + GAP, t + Math.min(wait, 60 / K.bolts * 2.6));
      next.near = next.main && b < (hot ? .36 : .42); next.d = next.near ? 40 + far * 260 : 900 + far * far * 5200;
    }
    // light on everything, from now on: from what there is up to top, never quicker than RISE. Not more than two rises in any one second, whoever asks for them: a third one keeps its bolt and gets no light of its own
    function light(top) { if (calm) top *= CALM; if (top < W.flash + .05 || t - upB < 1.04) return; upB = upA; upA = lastAt = t; const q = now[nowAt = (nowAt + 1) % 3]; q.at = t; q.top = top; q.from = W.flash; }
    // which side of the picture a place is on, for the ears: -1 left, 1 right
    const pan = (x, z) => { const c = cams[0]; if (!c || !c.eye) return 0; const dx = x - c.eye[0], dz = z - c.eye[2], l = Math.hypot(dx, dz) || 1, Y = c.Y || 0; return clamp((-Math.cos(Y) * dx - Math.sin(Y) * dz) / l, -1, 1); };
    const say = (type, d) => { if (W.on) W.on(type, d); };
    function lightning() {
      if (t < next.t || soon && t - upA < 1.06) return; const n = next, s = n.u < .5 ? -1 : 1, near = n.near ? 1 - n.d / 1200 : Math.max(.08, .5 - n.d / 14000);
      light(n.near ? .46 + .16 * n.v : n.main ? .26 + .16 * n.v : .10 + .08 * n.v); if (gl) n.near ? beside(n, s) : beyond(n, s);
      if (n.main || n.w < .4) say('thunder', { near, delay: n.near ? .12 + n.d / 700 : .5 + n.d / 1250, pan: s * (.35 + .5 * n.v) });       // sound takes three seconds a kilometre; the game does not wait that long
      plan(false);
    }
    W.strike = (x, y, z) => { light(.8); next.t = Math.max(next.t, t + 1.05); if (gl) hit(x, y || 0, z); say('strike', { pan: pan(x, z) * .8 }); };

    W.set = (kind, day, track, o) => {
      K = W.kind = kind || NONE; T = track || null; t = 0; win = 0; calm = !!(o && o.calm); seed = day && day.seed || 1; cams = []; rs = FT.rng((seed ^ 0x5bd1e995) >>> 0); for (let i = 0; i < 8; i++) ph[i] = rs() * 6.2832; side = rs() < .5 ? -1 : 1; turn = (rs() - .5) * .7;      // mostly across the strip
      W.flash = 0; lastAt = upA = upB = -9; soon = false; dash = null; been = [false, false]; cross.fade = 0; cross.z = 1e9; for (const q of now) { q.at = -9; q.top = q.from = 0; } if (K.bolts > 0) plan(true); else next.t = 1e9; blow(); for (const b of bolts) b.t0 = -9; for (const q of burns) q.t0 = -99; if (small()) breed(); junkNext = 1.2; gone.fill(0); rush.fill(0); js = FT.rng((seed ^ 0x1c80317) >>> 0); for (const q of junk) q.t0 = -9; for (const E of eyes) { E.on = false; E.v.fill(0); E.rel.fill(0); } R.wet = K.wet;
    };
    W.update = (dt, o) => {
      if (!(dt > 0)) return; t += dt; if (o) { cams = o.cams || cams; win = o.win || 0; if (K.storm && !soon) { const C = o.cars; soon = win > 0; if (C) for (const q of C) if (q.L && q.L.s && (q.L.s.x > 250 || q.L.slack < .5)) soon = true; } }      // soon: somebody is about to be struck, so the other flashes leave room for that one
      blow(); if (K.rain > 0 || K.snow > 0) look(dt); if (small()) { drift(dt); zip(dt, o && o.cars); } if (K.leaves > 0) { gone[0] += W.wind[0] * dt * .55; gone[1] += W.wind[1] * dt * .55; const C = o && o.cars; for (let i = 0; i < 2; i++) { const q = C && C[i], s = q && q.L && q.L.s; rush[i * 4] = q ? q.x || 0 : 0; rush[i * 4 + 1] = q ? q.z || 0 : -1e4; rush[i * 4 + 2] = s ? s.v || 0 : 0; } } if (K.wind > 10 && K.rain > 0) litter(); if (K.bolts > 0) lightning();
      let f = 0; for (const q of now) if (q.top > 0) { const a = t - q.at; f = Math.max(f, a < RISE && q.from > 0 ? mix(q.from, q.top, smooth(0, RISE, a)) : q.top * pulse(a)); } W.flash = f < .004 ? 0 : f;
    };

    /* ---- the pieces, made when a day needs them (the curtain is still down then) ---- */
    const gl = R.gl, made = {}, need = (n, f) => made[n] || (made[n] = f()), prog = (n, v, f) => need(n, () => { const p = R.program(v, f); if (p.U.uT0) gl.uniform1i(p.U.uT0, 0); return p; });
    const bind = m => { gl.bindBuffer(gl.ARRAY_BUFFER, m.buf); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 48, 0); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 48, 12); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 48, 24); gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 48, 32); };
    const tex = x => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, x); }, back = () => { gl.useProgram(R.prog); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); };
    const CORNER = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]], mesh = (n, put) => { const d = new Float32Array(n * 72); let o = 0; for (let i = 0; i < n; i++) { const a = put(i); for (const [u, v] of CORNER) { d.set(a(u, v), o); o += 12; } } return R.mesh({ d }); };
    const hash = (x, y, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
    // noise that repeats after p, q cells
    const noise = (x, y, p, q, s) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), w = b * b * (3 - 2 * b), i0 = (i % p + p) % p, i1 = (i0 + 1) % p, j0 = (j % q + q) % q, j1 = (j0 + 1) % q; return mix(mix(hash(i0, j0, s), hash(i1, j0, s), u), mix(hash(i0, j1, s), hash(i1, j1, s), u), w); };

    /* water on the road, 16 x 32 m: r = where it stands, a = the same drawn out by speed, g = clouds, b = ripples and grain */
    const water = () => need('water', () => {
      const w = 128, h = 256, im = new ImageData(w, h), H = new Float32Array(w * h); let lo = 9, hi = -9;
      for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { const v = noise(x / 16, y / 32, 8, 8, 3) * .55 + noise(x / 8, y / 12.8, 16, 20, 4) * .3 + noise(x / 4, y / 5.12, 32, 50, 5) * .15; H[i] = v; lo = Math.min(lo, v); hi = Math.max(hi, v); }
      for (let i = 0; i < w * h; i++) H[i] = (H[i] - lo) / (hi - lo);
      for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { let s = 0; for (let k = -24; k <= 24; k += 4) s += H[((y + k + h) % h) * w + x]; const c = noise(x / 32, y / 64, 4, 4, 9) * .5 + noise(x / 12.8, y / 25.6, 10, 10, 8) * .32 + noise(x / 5.12, y / 10.24, 25, 25, 7) * .18, r = noise(x / 8, y, 16, 256, 6) * .6 + hash(x, y, 2) * .4; im.data.set([H[i] * 255, c * 255, r * 255, s / 13 * 255], i * 4); }
      return R.tex(im, { repeat: 1 });
    });
    /* what a hurricane carries through the picture, and the leaves of the autumn. One letter = one dot of that colour */
    const INK = { w: '#ecebe2', W: '#b9bdc0', r: '#d2342a', R: '#8c1d1c', o: '#f27b22', O: '#b4500f', y: '#f2ca34', Y: '#a88018', g: '#3f8f36', G: '#1f5a26', l: '#7fc244', b: '#3a7ac8', k: '#17191d', p: '#f27cac', P: '#b84a7a', t: '#a97a4a', T: '#6e482c', s: '#98a0a4', S: '#5a6266', '#': '#ffffff', '+': '#c4c4c4' };
    const ART = {
      cup: [0, 48, 'WwwwwwwW wwwwwwww .wrrrrw. .wrrrrw. .wwwwww. .wwwwww. ..wwww.. ..WwwW..'], cone: [10, 48, '......o...... .....ooO..... .....ooO..... ....wwwW..... ....wwwWW.... ...ooooOO.... ...oooooO.... ..wwwwwwWW... ..oooooooO... .ooooooooOO.. OoooooooooooO OOOOOOOOOOOOO'],
      plank: [26, 48, 'ttttttttttttttttttttttttt. tTtttttttttTTtttttttttSttt ttttttTTTttttttttttttttttt tSttttttttttttttTTTttttTt. TTTTTTTTTTTTTTTTTTTTTTTT..'], paper: [54, 48, '.wwwwwwwwwwwww.. wwSSSSSSSwwwwww. wwwwwwwwwwwwwww. wSSSwSSSSwSSSww. wwwwwwwwwwwwwww. wSSwwkkkwSSSSwww .wwwwkkkwwwwwww. .wSSwkkkwSSSwWW. ..wwwwwwwwwWWW..'],
      flamingo: [100, 16, '...pppp......... ..pppppp........ ..pkppPp........ .wkp..pp........ .k....pp........ .....pp......... ....pp.......... ...pp........... ...pp..pppp..... ...pppppppppp... ...ppppppppPPpp. ....ppppppPPPp.. .....ppppPPPp... ......ppPPP..... ........s.s..... ........s.s..... ........s.s..... ........s.s.....'],
      chair: [118, 16, '..sssssssssss....... ..sgwgwgwgwgs....... ..swgwgwgwgws....... ..sgwgwgwgwgs....... ..swgwgwgwgws....... ..sgwgwgwgwgs....... ..swgwgwgwgws....... ..sssssssssssssss... ..s.gwgwgwgwgwgwgs.. ..s..wgwgwgwgwgwgws. ..s...ssssssssssssss ..s...s.....s......S .ss...s....ss.....SS .s...ss....s......S. .s...s.....s......S.'],
      maple: [0, 64, '....#.... ..#.#.#.. ..##+##.. #.##+##.# ####+#### .+##+##+. ..##+##.. ....+.... ....+....'], birch: [10, 64, '....#.... ...###... ..##+##.. ..##+###. .###+###. .###+###. ..##+##.. ...#+#... ....+....'], oak: [20, 64, '....##... ..####... ...##+##. .####+##. ..###+##. .####+#.. ..##+###. ...#+##.. ....+....'], curl: [30, 64, '......... ......... .##...... ####+.... .++###+.. ....++### ......++. ......... .........']
    };
    function things(c) {
      const put = (x, y, k) => { c.fillStyle = INK[k]; c.fillRect(x, y, 1, 1); }, line = (x0, y0, x1, y1, k) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) | 0; for (let i = 0; i <= n; i++) put(Math.round(mix(x0, x1, n ? i / n : 0)), Math.round(mix(y0, y1, n ? i / n : 0)), k); };
      for (const n in ART) { const [x, y, m] = ART[n]; m.split(' ').forEach((r, j) => [...r].forEach((k, i) => { if (k !== '.') put(x + i, y + j, k); })); }
      for (let i = 0; i < 21; i++) { const u = i / 20, x = 3 + i * 2, y = 26 - Math.sin(u * 2.4) * 5, l = 8.5 * Math.sin(Math.min(1, .25 + u * 1.1) * 2.7) + 1.5; line(x, y, Math.min(47, x + l * .75), Math.max(16, y - l), i & 1 ? 'g' : 'G'); line(x, y, Math.min(47, x + l * .75), Math.min(35, y + l), i & 1 ? 'l' : 'g'); put(x, Math.round(y), 't'); put(x + 1, Math.round(y), 'l'); }      // palm frond
      for (let j = 0; j < 13; j++) for (let i = 0; i < 26; i++) { const x = i - 12.5, y = 12.5 - j, d = Math.hypot(x, y * .98); if (d < 12.8 && !(j === 12 && i % 5 < 2)) put(52 + i, 16 + j, d > 11.9 ? 'R' : (Math.floor((Math.atan2(y, x) + .02) / .63) & 1) ? 'r' : 'w'); } for (let j = 13; j < 26; j++) { put(64, 16 + j, 'W'); put(65, 16 + j, 'S'); }      // beach umbrella
      for (let j = 0; j < 17; j++) for (let i = 0; i < 17; i++) { const d = Math.abs(i - 8) + Math.abs(j - 8); if (d < 9) put(80 + i, 16 + j, d > 6 && d < 8 ? 'k' : i > 6 && i < 10 && (j > 4 && j < 10 || j > 10 && j < 13) ? 'k' : 'y'); } for (let j = 17; j < 29; j++) { put(88, 16 + j, 's'); put(89, 16 + j, 'S'); }      // road sign
      for (let j = 0; j < 13; j++) for (let i = 0; i < 26; i++) if (!(j < 2 && i > 20) && !(j > 10 && i < 4)) put(72 + i, 48 + j, hash(i >> 1, j >> 1, 5) > .86 ? 'T' : 'sWsS'[i & 3]);      // sheet of a tin roof
    }
    /* the small picture sheet, 256 x 128: rings, crowns, a dot, a halo, a scorched spot, and the things */
    const sheet = () => need('sheet', () => {
      const p = new FT.Px(256, 128), im = p.c.createImageData(256, 128), D = im.data, dot = (x, y, a) => { D.set([255, 255, 255, a * 255], (y * 256 + x) * 4); };
      for (let f = 0; f < 4; f++) for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) { const d = Math.hypot(i - 7.5, j - 7.5), r = [1.3, 3.4, 5.4, 7.3][f]; if (Math.abs(d - r) < (f ? .62 : 1.4) && (f < 3 || (i * 3 + j * 5) % 4)) dot(f * 16 + i, j, [1, .9, .62, .4][f]); }
      const crown = [['.......##.......', '.......##.......'], ['..#..........#..', '....#..##..#....', '.....#.##.#.....', '......####......'], ['.#............#.', '................', '...#........#...', '................', '.....#....#.....', '......####......'], ['#..............#', '................', '................', '..#..........#..']];
      crown.forEach((m, f) => m.forEach((r, j) => [...r].forEach((c, i) => { if (c === '#') dot(64 + f * 16 + i, 15 - m.length + 1 + j, f < 2 ? 1 : .8); }))); for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) dot(244 + i, 4 + j, 1); const bay = (i, j) => [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5][(j & 3) * 4 + (i & 3)] / 16 + .03;
      for (let j = 0; j < 32; j++) for (let i = 0; i < 32; i++) { const d = Math.hypot(i - 15.5, j - 15.5) / 16, k = Math.floor(Math.max(0, 1 - d) * 4 + bay(i, j)) / 4; if (k > 0) dot(192 + i, j, k); const a = Math.atan2(j - 15.5, i - 15.5), e = .42 + .22 * noise(a * 2.6 + 9, 1, 99, 9, 12) + .42 * Math.pow(noise(a * 4.4 + 20, 3, 99, 9, 13), 3); if (d < e && (d < e * .72 || bay(i, j) < (e - d) / (e * .28))) dot(224 + i, 32 + j, d < e * .5 ? 1 : .8); }
      p.c.putImageData(im, 0, 0); things(p.c); const x = R.tex(p.cv, { flat: 1 }); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); return x;
    });
    const DROPS = 3400, SPLASH = 420, BOX = 34;
    const drops = () => need('drops', () => { const r = FT.rng(77); return mesh(DROPS, () => { const a = [r(), r(), r()], k = r(), m = r(), n = r(); return (u, v) => [a[0], a[1], a[2], v, u * 2 - 1, k, m, n, 0, 0, 0, 0]; }); });
    const rings = () => need('rings', () => { const r = FT.rng(78); return mesh(SPLASH, i => { const a = [r(), r(), r()]; return (u, v) => [a[0], a[1], a[2], u * 2 - 1, v * 2 - 1, i / SPLASH, u, 1 - v, i & 1, 0, 0, 0]; }); });
    const floor = () => need('floor', () => mesh(16, i => (u, v) => [u * 14.2 - 7.1, 0, (i + v) / 16, 0, 1, 0, 0, 0, 0, 0, 0, 0]));

    /* ---- one eye for each picture: how fast it moves, and how far the rain has fallen for it. The camera follows a car at 90 m/s; only the first LAG of that is felt by the drops, or they would jump 60 pixels a picture and turn into dots ---- */
    const LAG = 26, eyes = [0, 1].map(() => ({ x: 0, y: 0, z: 0, on: false, v: new Float32Array(3), trav: new Float32Array(3), rel: new Float32Array(3) }));
    function look(dt) {
      for (let i = 0; i < 2; i++) {
        const E = eyes[i], c = cams[i]; if (!c || !c.eye) continue; const e = c.eye, k = 1 - Math.exp(-dt * 10); let dx = (e[0] - E.x) / dt, dy = (e[1] - E.y) / dt, dz = (e[2] - E.z) / dt; if (!E.on || Math.hypot(dx, dy, dz) > 400) dx = dy = dz = 0; E.on = true; E.x = e[0]; E.y = e[1]; E.z = e[2];
        E.v[0] += (dx - E.v[0]) * k; E.v[1] += (dy - E.v[1]) * k; E.v[2] += (dz - E.v[2]) * k; const s = Math.hypot(E.v[0], E.v[1], E.v[2]), f = s > LAG ? LAG / s : 1, snow = K.snow > 0, fall = snow ? 1.7 : 6 + 5 * K.rain, w = snow ? .8 : .95, r = [W.wind[0] * w, -fall, W.wind[1] * w];
        for (let a = 0; a < 3; a++) { E.rel[a] = r[a] - E.v[a] * f; E.trav[a] = (E.trav[a] + (r[a] + E.v[a] * (1 - f)) * dt) % BOX; }
      }
    }
    const eyeOf = c => eyes[Math.max(0, cams.indexOf(c))], lum = (E, k) => (E.sky[0] + E.sky[1] + E.sky[2]) / 3 + (E.sunC[0] + E.sunC[1] + E.sunC[2]) / 3 * k, V3 = new Float32Array(3), lampA = new Float32Array(24), low = new Float32Array(3); let right = new Float32Array(3), up = new Float32Array(3), fwd = new Float32Array(3), pxX = .01, pxY = .01;
    // the axes of this picture straight out of its matrix, and the size of a pixel
    function axes(vp) {
      const l = Math.hypot(vp[3], vp[7], vp[11]) || 1; for (let i = 0; i < 3; i++) fwd[i] = vp[i * 4 + 3] / l; let q = vp[0] * fwd[0] + vp[4] * fwd[1] + vp[8] * fwd[2]; for (let i = 0; i < 3; i++) right[i] = vp[i * 4] - fwd[i] * q; q = Math.hypot(right[0], right[1], right[2]) || 1; for (let i = 0; i < 3; i++) right[i] /= q;
      up[0] = right[1] * fwd[2] - right[2] * fwd[1]; up[1] = right[2] * fwd[0] - right[0] * fwd[2]; up[2] = right[0] * fwd[1] - right[1] * fwd[0]; const v = R.view; pxX = 2 / v[2]; pxY = 2 / v[3];
    }
    // the six nearest lamps of a night strip light the drops
    function lamps(z) { lampA.fill(0); let n = 0; const L = T && T.t && T.t.night && T.lamps; if (!L) return; for (const l of L) { const a = Array.isArray(l), x = a ? l[0] : l.x, y = a ? l[1] : l.y, q = a ? l[2] : l.z; if (Math.abs(q - z) > 26 || Math.abs(x) > 16 || y < 2.5 || n > 5) continue; const r = Math.min(15, (a ? 14 : l.range || 14) * .8); lampA[n * 4] = x; lampA[n * 4 + 1] = y; lampA[n * 4 + 2] = q; lampA[n++ * 4 + 3] = 1 / (r * r); } }
    const level = () => R.fx ? R.fx.level || 1 : 1;

    function fall(vp, eye, c, env) {
      const snow = K.snow > 0, P = prog('drop', DROP_V, DROP_F), U = P.U, E = eyeOf(c), rel = E.rel, sp = Math.hypot(rel[0], rel[1], rel[2]) || 1, sun = K.rain > 0 && K.sun > .5, amt = snow ? .35 + .5 * K.snow : K.storm ? K.twist ? .6 : 1 : .16 + .56 * K.rain + (sun ? .14 : 0), n = Math.round(DROPS * amt * level()), night = !!(T && T.t && T.t.night), len = snow ? clamp(sp * .009, 0, .3) : clamp(sp * .023, .26, .95) * (.6 + .4 * K.rain);
      const b = (night ? .68 : clamp(lum(env, .5) * 1.25, .5, 1)) + W.flash * .4; for (let i = 0; i < 3; i++) low[i] = eye[i] + fwd[i] * BOX * .48 - BOX / 2; lamps(eye[2] + fwd[2] * 30);
      gl.useProgram(P.pr); bind(drops()); gl.uniformMatrix4fv(U.uVP, false, vp); gl.uniform3fv(U.uTrav, E.trav); gl.uniform3fv(U.uLow, low); gl.uniform3fv(U.uVel, rel); gl.uniform4f(U.uK, BOX, len / sp, snow || sun || K.storm ? 3 : 2, snow ? .7 : 0); gl.uniform2f(U.uPx, pxX, pxY); gl.uniform1f(U.uNow, t); gl.uniform1f(U.uCap, snow ? 1 : .5); gl.uniform1f(U.uTail, snow ? 1 : .5);
      if (snow) { gl.uniform3f(U.uNear, b, b, b * 1.02); gl.uniform3f(U.uFar, b * .92, b * .95, b); gl.uniform2f(U.uA, 1, .85); } else if (sun) { gl.uniform3f(U.uNear, 1, .985, .9); gl.uniform3f(U.uFar, .98, .95, .82); gl.uniform2f(U.uA, 1, .7); } else { gl.uniform3f(U.uNear, .84 * b, .90 * b, .98 * b); gl.uniform3f(U.uFar, .66 * b, .73 * b, .83 * b); K.twist ? gl.uniform2f(U.uA, .62, .30) : gl.uniform2f(U.uA, .78, .40); }
      gl.uniform4fv(U['uL[0]'], lampA); gl.uniform3f(U.uLC, .5, .42, .26); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.drawArrays(gl.TRIANGLES, 0, n * 6); R.draws++;
    }
    function hits(vp, eye, c, env) {
      const P = prog('ring', RING_V, PIC_F), U = P.U, night = !!(T && T.t && T.t.night), b = (night ? .5 : clamp(lum(env, .5) * 1.2, .5, 1)) + W.flash * .4, z = eye[2] + fwd[2] * (c.Q || 40) - 24;
      gl.useProgram(P.pr); tex(sheet()); bind(rings()); gl.uniformMatrix4fv(U.uVP, false, vp); gl.uniform3fv(U.uR, right); gl.uniform3fv(U.uU, up); gl.uniform1f(U.uNow, t % 600); gl.uniform1f(U.uZ, z); gl.uniform4f(U.uK, .42, 52, clamp(K.rain * 1.1, .2, 1) * level(), .25); gl.uniform3f(U.uTint, .88 * b, .94 * b, b); gl.uniform1f(U.uAl, .8);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.drawArrays(gl.TRIANGLES, 0, SPLASH * 6); R.draws++;
    }

    /* ---- the wet road, called by T.draw between the road and what lies on it ---- */
    const SH = R.shine = { n: 0, P: new Float32Array(56), C: new Float32Array(42) };              // lamps that shine back: fx.js writes them, place and 1 / reach^2, colour
    W.road = (z0, z1, blur) => {
      const wet = K.wet; if (!(wet > 0) || !R.vp) return; const wild = K.bolts > 0, P = prog(wild ? 'roadS' : 'road', ROAD_V, FRAG + (wild ? '#define SHEETS\n' : '') + ROAD_F), U = P.U, env = R.env, eye = R.eye, f = env.fogC, s = env.sky, night = !!(T && T.t && T.t.night), fl = W.flash; z0 = Math.max(z0, -88); z1 = Math.min(z1, 770); if (z1 <= z0) return;
      const same = U => { gl.uniformMatrix4fv(U.uVP, false, R.vp); gl.uniform3fv(U.uEye, eye); gl.uniform2fv(U.uFog, env.fog); gl.uniform1f(U.uWet, wet); gl.uniform1f(U.uB, blur || 0); };
      gl.useProgram(P.pr); tex(water()); bind(floor()); same(U); gl.uniform2f(U.uZ, z0, z1); if (U.uS) gl.uniform1f(U.uS, K.storm ? .10 + .10 * W.gust : .06 * W.gust);
      const q = night ? .5 : 1; gl.uniform3f(U.uHaze, f[0] * 1.02 + .02, f[1] * 1.02 + .02, f[2] * 1.02 + .03); gl.uniform3f(U.uTop, (f[0] * .5 + s[0] * .35) * q, (f[1] * .5 + s[1] * .37) * q, (f[2] * .52 + s[2] * .42) * q); gl.uniform3f(U.uDark, .045 + fl * .08, .055 + fl * .09, .075 + fl * .12); gl.uniform3f(U.uDrift, t * .006 % 1, t * .004 % 1, 0);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -2); gl.drawArrays(gl.TRIANGLES, 0, 96); R.draws++;
      const n = wet > .3 ? mirrors(eye) : 0, L = prog('lamp', LAMP_V, LAMP_F); if (n) { const m = need('lampStream', () => [0, 1, 2, 3].map(() => R.stream(48)))[lampAt = (lampAt + 1) % 4]; R.fill(m, GA); gl.useProgram(L.pr); bind(m); same(L.U); gl.drawArrays(gl.TRIANGLES, 0, n * 6); R.draws++; } gl.disable(gl.POLYGON_OFFSET_FILL); back();
    };
    /* where on the road a lamp can be seen: a wedge from its foot toward the eye. A low lamp fades after a few of its own heights; if the eye is low too the light comes all the way */
    const GA = new Float32Array(8 * 72); let lampAt = 0;
    function mirrors(eye) {
      let n = 0, tall = 0; const v = R.vp; for (let i = 0; i < SH.n && n < 8; i++) {
        const x = SH.P[i * 4], H = Math.max(.3, SH.P[i * 4 + 1]), z = SH.P[i * 4 + 2], w = SH.P[i * 4 + 3], r = SH.C[i * 3], g2 = SH.C[i * 3 + 1], b = SH.C[i * 3 + 2]; if (r + g2 + b < .05) continue; let ux = eye[0] - x, uz = eye[2] - z;
        if (H > 5) { const k = H / (H + eye[1]), mx = x + ux * k, mz = z + uz * k, q = v[3] * mx + v[11] * mz + v[15]; if (tall > 1 || q < 1 || Math.abs(mx) > 11 || Math.abs(v[0] * mx + v[8] * mz + v[12]) > q * 1.1 || Math.abs(v[1] * mx + v[9] * mz + v[13]) > q * 1.2) continue; tall++; }      // floodlights: the two whose mirror place is in the picture
        const D = Math.hypot(ux, uz) || 1, l = Math.hypot(D, eye[1]), vy = eye[1] / l, reach = .86 / Math.sqrt(w); ux /= D; uz /= D;
        const ra = -.3 * H - .2, rb = Math.min(D, reach, (1 - D / l) / vy < .42 ? 1e9 : 8 * H + 1); if (rb <= ra) continue; const ya = .2 * (vy * Math.hypot(ra, H) + H) + .15, yb = .2 * (vy * Math.hypot(rb, H) + H) + .15, X = [ra, ra, rb, rb], Y = [-ya, ya, yb, -yb]; let o = n++ * 72;
        for (const k of WEDGE) { GA[o] = x + ux * X[k] - uz * Y[k]; GA[o + 1] = 0; GA[o + 2] = z + uz * X[k] + ux * Y[k]; GA[o + 3] = x; GA[o + 4] = H; GA[o + 5] = z; GA[o + 8] = r; GA[o + 9] = g2; GA[o + 10] = b; GA[o + 11] = w; o += 12; }
      } return n;
    }
    const WEDGE = [0, 1, 2, 0, 2, 3];

    /* ---- lightning you can see. A bolt is a crooked line from the sky to the ground with side arms that end in the air. Three can be alive at once; each is a list of pieces: from, to, how thick ---- */
    const PIECES = 96, bolts = [0, 1, 2].map(() => ({ t0: -9, life: .3, thick: 1, far: false, n: 0, x: 0, y: 0, z: 0, v: 0, pool: 0, P: new Float32Array(PIECES * 7) })), burns = [0, 1].map(() => ({ t0: -99, x: 0, z: 0 })); let boltAt = 0, burnAt = 0;
    function grow(ax, ay, az, bx, by, bz, o) {
      const b = bolts[boltAt = (boltAt + 1) % 3], r = FT.rng(o.seed || 1), L = Math.hypot(bx - ax, by - ay, bz - az); b.t0 = t; b.life = o.life; b.thick = o.thick; b.far = !!o.far; b.pool = o.pool || 0; b.v = o.v || 0; b.x = bx; b.y = by; b.z = bz; b.n = 0;
      const arm = (x0, y0, z0, x1, y1, z1, n, rough, w, depth) => {
        let px = x0, py = y0, pz = z0, ox = 0, oy = 0, oz = 0; const l = Math.hypot(x1 - x0, y1 - y0, z1 - z0) * rough;
        for (let i = 1; i <= n && b.n < PIECES; i++) {
          const u = i / n, e = o.fine ? 1 - Math.pow(1 - u, 2.6) : u, k = depth ? 1 : Math.min(1, (1 - u) * 4); ox = ox * .62 + (r() - .5) * l; oy = oy * .62 + (r() - .5) * l * .4; oz = oz * .62 + (r() - .5) * l; const f = o.fine ? k * Math.pow(1 - u, 1.2) + .02 * k : k, x = mix(x0, x1, e) + ox * f, y = mix(y0, y1, e) + oy * f, z = mix(z0, z1, e) + oz * f, q = b.n++ * 7;
          b.P[q] = px; b.P[q + 1] = py; b.P[q + 2] = pz; b.P[q + 3] = x; b.P[q + 4] = y; b.P[q + 5] = z; b.P[q + 6] = w * (depth ? 1 - u * .6 : 1);
          if (depth < 2 && i > 1 && i < n - 1 && r() < (depth ? .16 : .34)) { const m = (depth ? .16 : .22) + r() * .26, s = r() < .5 ? -1 : 1, dx = (x1 - x0) * m, dy = (y1 - y0) * m, dz = (z1 - z0) * m, a = L * (depth ? .06 : .14) * (.5 + r()) * s; arm(x, y, z, x + dx + a, y + dy, z + dz + a * (r() - .3), 3 + (r() * 4 | 0), rough * 1.5, w * .55, depth + 1); }
          px = x; py = y; pz = z;
        }
      };
      arm(ax, ay, az, bx, by, bz, o.n || 15, o.rough || .11, 1, 0); return b;
    }
    // a place in the picture (-1..1) d metres in front of the lens, or on the ground
    const spotOf = (c, X, Y, d, out) => { const m = FT.M.inv(c.vp), p = FT.M.pt(m, [X, Y, 0]), e = c.eye, dx = p[0] - e[0], dy = p[1] - e[1], dz = p[2] - e[2], l = Math.hypot(dx, dy, dz), k = d ? d / l : dy < -.01 ? -e[1] / dy : 60 / l; out[0] = e[0] + dx * k; out[1] = e[1] + dy * k; out[2] = e[2] + dz * k; return out; };
    const p0 = [0, 0, 0], p1 = [0, 0, 0];
    /* a near one: the foot is just outside the wall, in the upper half of the picture, and it comes in over the edge. Something upright leans outward in this picture, so the bolt has to be drawn leaning inward or nobody would see it */
    function beside(n, s) {
      const c = cams[0]; if (!c || !c.vp || win > .3) return beyond(n, s); let X = .80 + .16 * n.v; const Y = -.05 + .62 * n.w; for (let i = 0; i < 6; i++) { spotOf(c, s * X, Y, 0, p1); if (Math.abs(p1[0]) > 8.7) break; X += .05; } if (Math.abs(p1[0]) < 8.7) p1[0] = 8.7 * (p1[0] < 0 ? -1 : 1);
      p1[2] += Math.max(0, eyes[0].v[2]) * .10; spotOf(c, s * (.08 + .42 * n.u), 1.15, (c.Q || 40) * .56, p0); p0[2] += Math.max(0, eyes[0].v[2]) * .10; grow(p0[0], p0[1], p0[2], p1[0], 0, p1[2], { seed: n.seed, life: .34, thick: 3, rough: .13, n: 13, pool: 4.4, v: Math.max(0, eyes[0].v[2]) * .8 });      // it goes along with the camera, or it would slide over the road while it burns
    }
    // far away over the country, only seen when the horizon is: somewhere in the picture, wherever the player looks. In the tornado race the near ones come down beside it, not behind it
    function beyond(n, s) {
      const c = cams[0]; if (!c || !c.eye || !(win > .2 || c.P < .42)) return; const k = K.twist && n.near, a = k ? s * (.20 + .11 * n.v) : (n.u - .5) * .62 + (n.w - .5) * .1, Y = c.Y || 0, d = K.twist ? Math.max(k ? 480 : 1000, n.d) : Math.max(1300, n.d), dx = -Math.sin(Y + a), dz = Math.cos(Y + a), x = c.eye[0] + dx * d, z = c.eye[2] + dz * d, h = Math.max(420, d * (.17 + .09 * n.v)), y = T && T.land && T.land.high ? T.land.high(x, z) || 0 : 0;
      grow(x + (n.v - .5) * d * .16, h, z, x, y, z, { seed: n.seed, life: n.main ? .36 : .26, thick: k ? 3 : n.main ? 2 : 1, rough: .10, n: n.main ? 14 : 9, far: true });
    }
    // the one that hits a car: from high up, thick, fine near the ground because that is the part a camera sees
    function hit(x, y, z) { const c = cams[0], Y = c && c.Y || 0, a = 26, sx = -Math.cos(Y) * a; grow(x + sx, 190, z - Math.sin(Y) * a, x, y, z, { seed: (x * 97 + z * 31 | 0) + seed, life: .62, thick: 5, rough: .10, n: 24, fine: 1, pool: 8 }); const q = burns[burnAt = 1 - burnAt]; q.t0 = t; q.x = x; q.z = z; if (R.fx && R.fx.zap) R.fx.zap(x, y, z); }

    /* ---- one stream for all the small loose pieces of a picture ---- */
    const QUADS = 420, VA = new Float32Array(QUADS * 72), parts = []; let vo = 0, ring = 0, slide = 0, ex = 0, ey = 0, ez = 0, hpx = .001; for (let i = 0; i < QUADS * 6; i++) VA[i * 12 + 4] = 1;
    const stream = () => need('stream', () => { for (let i = 0; i <= QUADS / 20; i++) parts.push(VA.subarray(0, i * 20 * 72)); return [0, 1, 2, 3, 4, 5, 6, 7].map(() => R.stream(QUADS * 6)); });
    const cell = new Float32Array(4), CELL = { dot: [244, 4, 8, 8], halo: [192, 0, 32, 32], burn: [224, 32, 32, 32], maple: [0, 64, 9, 9], birch: [10, 64, 9, 9], oak: [20, 64, 9, 9], curl: [30, 64, 9, 9], cup: [0, 48, 8, 8], cone: [10, 48, 13, 12], plank: [26, 48, 26, 5], paper: [54, 48, 16, 9], roof: [72, 48, 26, 13], frond: [0, 16, 48, 20], shade: [52, 16, 26, 26], sign: [80, 16, 17, 29], flamingo: [100, 16, 16, 18], chair: [118, 16, 20, 15] }, pick = n => { const q = CELL[n]; cell[0] = (q[0] + .02) / 256; cell[1] = (q[1] + .02) / 128; cell[2] = (q[0] + q[2] - .02) / 256; cell[3] = (q[1] + q[3] - .02) / 128; };
    const vert = (x, y, z, u, v, r, g2, b, a) => { VA[vo] = x; VA[vo + 1] = y; VA[vo + 2] = z; VA[vo + 6] = u; VA[vo + 7] = v; VA[vo + 8] = r; VA[vo + 9] = g2; VA[vo + 10] = b; VA[vo + 11] = a; vo += 12; };
    const four = (ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, r, g2, b, a) => { if (vo > (QUADS - 1) * 72) return; const u0 = cell[0], v0 = cell[1], u1 = cell[2], v1 = cell[3]; vert(ax, ay, az, u0, v1, r, g2, b, a); vert(bx, by, bz, u1, v1, r, g2, b, a); vert(cx, cy, cz, u1, v0, r, g2, b, a); vert(ax, ay, az, u0, v1, r, g2, b, a); vert(cx, cy, cz, u1, v0, r, g2, b, a); vert(dx, dy, dz, u0, v0, r, g2, b, a); };
    // a line some pixels thick, whatever its distance
    function line(P, q, px, r, g2, b, a) {
      const ax = P[q], ay = P[q + 1], az = P[q + 2] + slide, bx = P[q + 3], by = P[q + 4], bz = P[q + 5] + slide, da = (ax - ex) * fwd[0] + (ay - ey) * fwd[1] + (az - ez) * fwd[2], db = (bx - ex) * fwd[0] + (by - ey) * fwd[1] + (bz - ez) * fwd[2]; if (da < 2 || db < 2) return;
      const ux = bx - ax, uy = by - ay, uz = bz - az; let hx = uy * fwd[2] - uz * fwd[1], hy = uz * fwd[0] - ux * fwd[2], hz = ux * fwd[1] - uy * fwd[0]; const l = Math.sqrt(hx * hx + hy * hy + hz * hz) || 1, i = px * hpx * da / l, j = px * hpx * db / l; four(ax - hx * i, ay - hy * i, az - hz * i, ax + hx * i, ay + hy * i, az + hz * i, bx + hx * j, by + hy * j, bz + hz * j, bx - hx * j, by - hy * j, bz - hz * j, r, g2, b, a);
    }
    const flush = o => { if (!vo) return; const m = stream()[ring = (ring + 1) % 8], n = vo / 72; R.fill(m, parts[Math.ceil(n / 20)]); m.n = n * 6; vo = 0; R.draw(m, sheet(), o); }, oBolt = { blend: 'add', unlit: 1 }, oBurn = { blend: 'mix', unlit: 1, bias: 3, cut: .1 }, oThing = { unlit: 1, cut: .5 };
    // bright at once, a short dip, once more and out: the line itself is thin, the light on everything is W.flash
    const alive = b => { const a = (t - b.t0) / b.life; return a < 0 || a >= 1 ? 0 : a < .34 ? 1 : a < .48 ? .5 : a < .72 ? .85 : .4 * (1 - a) / .28 + .1; };
    function threads(far) {
      let any = false; pick('dot'); for (const b of bolts) { const k = b.far === far ? alive(b) * (calm ? .6 : 1) : 0; if (!k) continue; any = true; const w = b.thick, a = t - b.t0, n = b.n; slide = b.v * a;
        for (let i = 0; i < n; i++) { const s = b.P[i * 7 + 6]; line(b.P, i * 7, (w * s + 1) * 1.5 + 1, .20 * k, .27 * k, .62 * k, 1); } for (let i = 0; i < n; i++) { const s = b.P[i * 7 + 6]; if (s < .3 && a > b.life * .4) continue; line(b.P, i * 7, Math.max(.5, w * s * .5), .86 * k, .92 * k, k, 1); } }
      if (!any) return; flush(oBolt); pick('halo'); for (const b of bolts) { if (!b.pool || b.far !== far) continue; const a = (t - b.t0) / b.life, k = a < 0 || a >= 1 ? 0 : (1 - a) * (1 - a) * .8 * (calm ? .4 : 1), q = b.pool, z = b.z + b.v * (t - b.t0); if (k > .02) { four(b.x - q, .05, z - q, b.x + q, .05, z - q, b.x + q, .05, z + q, b.x - q, .05, z + q, .55 * k, .68 * k, k, 1); } } flush(oBolt);
    }
    // what is left on the road: glowing for a second, then black
    function scorched() { let any = false; for (const q of burns) { const a = t - q.t0; if (a > 60 || a < 0) continue; any = true; pick('burn'); const s = 2.5, h = Math.max(0, 1 - a / 1.3); four(q.x - s, .034, q.z - s, q.x + s, .034, q.z - s, q.x + s, .034, q.z + s, q.x - s, .034, q.z + s, .06 + h * .9, .06 + h * .42, .07 + h * .16, .92); } if (any) flush(oBurn); }
    const begin = (vp, eye) => { axes(vp); ex = eye[0]; ey = eye[1]; ez = eye[2]; hpx = .5 * pxY / Math.hypot(vp[1], vp[5], vp[9]); };

    /* ---- autumn ---- */
    const LEAVES = 440, PX = 30, PZ = 56, gone = new Float32Array(2), rush = new Float32Array(8);
    const leaves = () => need('leaves', () => {
      const r = FT.rng(80), A = ['maple', 'maple', 'birch', 'oak', 'curl'], C = [[.80, .17, .07], [.62, .10, .07], [.93, .45, .08], [.96, .72, .15], [.52, .30, .13], [.90, .30, .07]];
      return mesh(LEAVES, i => { const q = i % 10, k = q < 7 ? 0 : q < 9 ? 1 : 2, c = C[r() * 6 | 0], l = .85 + r() * .3, s = r(), w = r(), S = r() < .68 ? 1 : -1; let x = r(), z = r(); if (!k) { for (let n = 0; n < 6 && noise(z * 9, 3, 9, 9, 31 + S) < .48; n++) z = r(); x = S * (w < .42 ? 6.86 - r() * r() * .9 : w < .9 ? 7.3 + r() * r() * 1.4 : 4.9 + r() * 1.7); } pick(A[r() * 5 | 0]); const [a, b, d, e] = cell, h = .15 + r() * .06; return (u, v) => [x, z, h, u * 2 - 1, v * 2 - 1, k, mix(a, d, u), mix(b, e, v), c[0] * l, c[1] * l, c[2] * l, s]; });
    });
    function autumn(vp, eye, c, env) {
      const P = prog('leaf', LEAF_V, LEAF_F), U = P.U, z = eye[2] + fwd[2] * (c.Q || 40); gl.useProgram(P.pr); tex(sheet()); bind(leaves()); gl.uniformMatrix4fv(U.uVP, false, vp); gl.uniform4f(U.uPc, fwd[2] < 0 ? eye[2] - PZ + 2 : z - PZ * .42, PX, PZ, t % 600); gl.uniform4f(U.uGo, gone[0], gone[1], clamp(W.gust, 0, 1), clamp(lum(env, .5) * 1.25, .3, 1.05)); gl.uniform4fv(U['uCar[0]'], rush); gl.uniform1f(U.uSide, side);
      gl.disable(gl.BLEND); gl.depthMask(true); gl.drawArrays(gl.TRIANGLES, 0, Math.round(LEAVES * Math.min(1, K.leaves) * (.4 + .6 * level())) * 6); R.draws++;
    }
    /* ---- mist: two sheets, one at the height of the bumpers, one over the hoods, thin enough to see every car ---- */
    function banks(vp, eye, c, env) {
      const P = prog('mist', MIST_V, MIST_F), U = P.U, z = eye[2] + fwd[2] * (c.Q || 40), far = fwd[1] > -.5, f = env.fogC, k = 1.1 + W.flash * .5; gl.useProgram(P.pr); tex(water()); bind(floor()); gl.uniformMatrix4fv(U.uVP, false, vp); gl.uniform3f(U.uC, Math.min(1, f[0] * k), Math.min(1, f[1] * k), Math.min(1, f[2] * k)); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      for (let i = level() < .6 ? 1 : 0; i < 2; i++) { far ? gl.uniform4f(U.uAt, eye[2], eye[2] + (fwd[2] < 0 ? -125 : 125), i ? .55 : 1.7, 4.2) : gl.uniform4f(U.uAt, z - 24, z + 34, i ? .55 : 1.7, 4.2); i ? gl.uniform4f(U.uGo, t * .009 % 1, .37, .025, .0167) : gl.uniform4f(U.uGo, -t * .012 % 1, t * .004 % 1, .036, .019); gl.uniform1f(U.uAl, i ? .42 : .26); gl.drawArrays(gl.TRIANGLES, 0, 96); R.draws++; }
    }

    /* ---- things that fly through the picture. They live in the space of the lens, 15 to 30 m in front of it, and cross with the wind, above or below the place where the player's car is ---- */
    const JUNK = [['frond', 2.9], ['frond', 2.5], ['cup', .42], ['paper', .75], ['cone', .85], ['plank', 1.9], ['chair', 1.15], ['sign', 1.05], ['flamingo', 1], ['shade', 2.1], ['roof', 2.2], ['cup', .42]], junk = [0, 1, 2, 3].map(() => ({ t0: -9, life: 0, k: 0, y0: 0, y1: 0, d: 20, a: 0, w: 0, f: 0, dir: 1 })); let junkAt = 0, junkNext = 1, js = Math.random;
    const INLAND = [2, 3, 3, 4, 5, 5, 6, 7, 8, 10, 10, 11];      // Ohio and Pennsylvania have no palms and no beach
    function litter() {
      if (t < junkNext) return; const wild = K.storm ? 1 : 0, q = junk[junkAt = (junkAt + 1) % 4], end = win > .4, c = cams[0], sx = c ? -Math.cos(c.Y || 0) * W.wind[0] - Math.sin(c.Y || 0) * W.wind[1] : 1; junkNext = t + (wild ? .7 + js() * 1.9 : 4 + js() * 6) * (calm ? 2.5 : 1); if (t - q.t0 < q.life) return;
      q.t0 = t; q.k = K.twist ? INLAND[js() * INLAND.length | 0] : wild ? js() * JUNK.length | 0 : [2, 3, 11][js() * 3 | 0]; q.d = 17 + js() * 12; q.life = (wild ? .55 : 1.1) + js() * .4; q.dir = Math.abs(sx) < 3 ? (js() < .5 ? -1 : 1) : sx < 0 ? -1 : 1; const low = !end && js() < .22; q.y0 = low ? -.72 - js() * .3 : end ? .02 + js() * .7 : .32 + js() * .6; q.y1 = q.y0 + (js() - .5) * .35; q.a = js() * 6.28; q.w = (3 + js() * 7) * (js() < .5 ? -1 : 1); q.f = 2 + js() * 6;
    }
    function flying(vp, env, c) {
      let any = false; const tx = 1 / Math.hypot(vp[0], vp[4], vp[8]), ty = 1 / Math.hypot(vp[1], vp[5], vp[9]), b = clamp(lum(env, .5) * 1.2, .42, 1) + W.flash * .3, two = cams.indexOf(c) === 1 ? -1 : 1;
      for (const q of junk) {
        const u = (t - q.t0) / q.life; if (u < 0 || u >= 1) continue; any = true; const J = JUNK[q.k], C = CELL[J[0]], m = Math.max(C[2], C[3]), w = J[1] * .5 * C[2] / m, h = J[1] * .5 * C[3] / m, d = q.d, X = (u * 2 - 1) * (1 + (J[1] + .3) / (d * tx)) * q.dir * two * d * tx, Y = (mix(q.y0, q.y1, u) + .10 * Math.sin(u * 5 + q.a)) * d * ty, a = q.a + q.w * u * q.life, s = Math.cos(q.f * u * q.life + q.a) * .8, k = s < 0 ? s - .2 : s + .2, ca = Math.cos(a), sa = Math.sin(a);
        const px = ex + fwd[0] * d + right[0] * X + up[0] * Y, py = ey + fwd[1] * d + right[1] * X + up[1] * Y, pz = ez + fwd[2] * d + right[2] * X + up[2] * Y, ax = (right[0] * ca + up[0] * sa) * w * k, ay = (right[1] * ca + up[1] * sa) * w * k, az = (right[2] * ca + up[2] * sa) * w * k, bx = (up[0] * ca - right[0] * sa) * h, by = (up[1] * ca - right[1] * sa) * h, bz = (up[2] * ca - right[2] * sa) * h;
        pick(J[0]); four(px - ax - bx, py - ay - by, pz - az - bz, px + ax - bx, py + ay - by, pz + az - bz, px + ax + bx, py + ay + by, pz + az + bz, px - ax + bx, py - ay + by, pz - az + bz, b, b, b * 1.02, 1);
      }
      if (any) flush(oThing);
    }

    /* ---- tornadoes: the small ones of the hurricane. In a tornado race there is only one, and it is not from here (twister.js) ---- */
    const small = () => K.storm && !K.twist;
    const dust = () => need('dust', () => { const w = 64, h = 64, im = new ImageData(w, h); for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { const s = noise((x + y * .5) / 8, y / 3.2, 8, 20, 21) * .55 + noise((x + y) / 4, y / 1.6, 16, 40, 22) * .45, m = noise(x / 10.667, y / 10.667, 6, 6, 23) * .65 + noise(x / 4, y / 4, 16, 16, 24) * .35; im.data.set([clamp((s - .5) * 1.5 + .5, 0, 1) * 255, clamp((m - .5) * 1.5 + .5, 0, 1) * 255, 0, 255], i * 4); } const x = R.tex(im, { repeat: 1, crisp: 1 }); return x; });
    const tube = (n, m) => need('tube' + n, () => mesh(n * m, i => { const a = i % n, b = i / n | 0; return (u, v) => [(a + u) / n, (b + v) / m, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0]; }));      // n pieces around, m up
    const GRIT = 90, grit = () => need('gritMesh', () => { const r = FT.rng(79), d = new Float32Array(GRIT * 12); for (let i = 0; i < GRIT; i++) d.set([r(), r(), r(), .6 + r() * .8, r(), r()], i * 12); return R.mesh({ d }); });
    const tone = [[.09, .10, .11], [.40, .41, .41], [.44, .40, .32]], flat3 = (u, c, k) => gl.uniform3f(u, c[0] * k, c[1] * k, c[2] * k);
    /* f = one funnel: foot x, y, z, height h, radii r0 r1, how late it opens w, lean lx lz, sway s, own number n, skirt (radius of the dust), fade */
    const now3 = { vp: null, eye: null, fog: null, fogC: null, k: 1, flash: 0 };
    function sky3(vp, eye, E, flash) { now3.vp = vp; now3.eye = eye; now3.fog = E.fog; now3.fogC = E.fogC; now3.k = clamp(lum(E, .5) * 1.5, .45, 1); now3.flash = flash; }
    function open(P, big) { const U = P.U, q = now3; gl.useProgram(P.pr); gl.uniformMatrix4fv(U.uVP, false, q.vp); if (U.uEye) { gl.uniform3fv(U.uEye, q.eye); gl.uniform2fv(U.uFog, q.fog); gl.uniform3fv(U.uFogC, q.fogC); gl.uniform1f(U.uFlash, q.flash); flat3(U.uC1, tone[1], q.k * (big ? 1 : .74)); const S = R.env ? R.env.sun : [0, 1, 0], l = Math.hypot(S[0], S[2]) || 1; gl.uniform2f(U.uSide, S[0] / l, S[2] / l); } flat3(U.uC0, tone[0], q.k * (big ? 1 : .7)); flat3(U.uC2, tone[2], q.k); }
    function funnel(f, big) {
      const P = prog('tube', TUBE_V, TUBE_F), U = P.U, M = big ? tube(18, 16) : tube(12, 13), shell = (h, a, b, w, s, turn, torn, flat, top, tall, dusty) => { gl.uniform1f(U.uDust, dusty); gl.uniform4f(U.uDim, h, a, b, w); gl.uniform4f(U.uBend, tall ? f.lx : 0, tall ? f.lz : 0, tall ? f.s : 0, f.n); gl.uniform4f(U.uTurn, t % 900, turn, torn, flat); gl.uniform4f(U.uTear, t % 900, turn, torn, flat); gl.uniform1f(U.uTop, top); gl.drawArrays(gl.TRIANGLES, 0, big ? 1728 : 936); R.draws++; };
      open(P, big); tex(dust()); bind(M); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.uniform1f(U.uFade, f.fade); gl.uniform3f(U.uFoot, f.x, f.y, f.z); gl.uniform1f(U.uLin, big ? 1 : 0); big ? gl.uniform3f(U.uTile, 1, 1.5, 7) : gl.uniform3f(U.uTile, 2, .85, 2.4);
      shell(f.h, f.r0, f.r1, f.w, f.s, f.turn, .34, 0, 1.02, 1, 0);
      shell(f.skirt * 1.25, f.skirt * .5, f.skirt * 1.1, .6, 0, f.turn * .7, .9, 0, .80, 0, .85); shell(f.skirt * .6, f.skirt * 1.1, f.skirt * .75, .8, 0, f.turn * .55, 1, 0, .8, 0, 1);
      const Q = prog('grit', GRIT_V, GRIT_F), V = Q.U; open(Q); bind(grit()); gl.uniform1f(V.uFade, f.fade); gl.uniform3f(V.uFoot, f.x, f.y, f.z); gl.uniform4f(V.uDim, f.skirt * (big ? 3.4 : 2.1), f.skirt * (big ? .68 : 1), 0, 0); gl.uniform4f(V.uBend, f.lx, f.lz, 0, 0); gl.uniform4f(V.uTurn, t % 900, 0, 0, 0); gl.uniform1f(V.uPt, big ? 2.2 : .9); gl.drawArrays(gl.POINTS, 0, GRIT); R.draws++;
    }
    /* over the country: seven of them, ten degrees apart around the way the finish shot looks (back up the strip), so at least three stand in that picture whichever lane won */
    const away = [0, 1, 2, 3, 4, 5, 6].map(() => ({ x: 0, y: 0, z: 0, h: 450, r0: 9, r1: 70, w: 1.6, lx: 0, lz: 0, s: .05, n: 0, turn: 1, skirt: 40, fade: 1, a: 0, d: 1500 }));
    function breed() {
      const r = FT.rng((seed ^ 0x2f6e2b1) >>> 0), D = [1050, 2100, 760, 2700, 1350, 1750, 900]; away.forEach((f, i) => { f.a = Math.PI + (i - 3) * .19 + (r() - .5) * .07; f.d = D[i] * (.88 + r() * .24); const k = r(); f.h = Math.max(400 + r() * 90, f.d * .34); f.r0 = [7, 16, 5, 24][k * 4 | 0] * (.8 + r() * .5); f.r1 = (f.r0 * 1.6 + 34 + r() * 46) * f.h / 440; f.w = 1.3 + r() * 1.5; f.n = r() * 6.28; f.s = .03 + r() * .055; f.lx = (r() - .5) * .3; f.lz = (r() - .5) * .3; f.turn = .5 + r() * .5; f.skirt = 36 + f.r0 * 1.2 + r() * 20; });
      close.forEach((f, i) => { f.side = (i & 1 ? -1 : 1) * (r() < .5 ? -1 : 1); f.z = 1e9; f.n = r() * 6.28; f.late = (i & 1) * 9; });
    }
    /* beside the strip while a race runs: two for each picture, one on the left, one on the right, behind the fence at the edge of the picture. They run a little slower than the camera, so they come in at the top and leave at the bottom. Never nearer to the middle than the wall.
       Anything upright leans out of this picture at once, so they lean in, towards the lens: in the picture that is a column that climbs into the upper corner */
    const close = [0, 1, 2, 3].map(() => ({ x: 0, y: 0, z: 1e9, h: 55, r0: .6, r1: 7, w: 1.12, lx: 0, lz: 0, s: .05, n: 0, turn: 1.5, skirt: 1.5, fade: 0, side: 1, late: 0 }));
    // where the edge of the picture (s = -1 left, 1 right) crosses the ground at z, and which z the lower or the upper edge is
    const edgeX = (v, s, z) => (s * (v[11] * z + v[15]) - v[8] * z - v[12]) / (v[0] - s * v[3]), edgeZ = (v, s) => (s * v[15] - v[13]) / (v[9] - s * v[11]);
    function drift(dt) {
      for (let i = 0; i < 4; i++) {
        const f = close[i], c = cams[i >> 1], v = c && c.vp; if (!v) { f.fade = 0; continue; } const go = win > .02 || Math.abs(c.Y || 0) > .3 ? 0 : 1; f.fade += clamp(go - f.fade, -dt * 3, dt * 1.5); if (!go && f.fade <= 0) { f.z = 1e9; continue; }
        const lo = edgeZ(v, -1), hi = edgeZ(v, 1), sp = Math.max(0, eyes[i >> 1].v[2]); if (!(hi > lo)) continue; f.late -= dt;
        if (f.z > 1e8 || f.z < lo - f.skirt - 3 || f.z > hi + 60) { if (f.late > 0) { f.z = 1e9; f.fade = 0; continue; } f.z = hi + f.skirt + 2; f.late = 5 + 3 * Math.abs(Math.sin(f.n * 7 + t)); f.n += 1.7; f.x = 0; }
        f.z += (sp - 4 - sp * .06) * dt; const e = Math.abs(edgeX(v, -f.side, f.z)), k = clamp(e / 10.5, .9, 2.4), fat = 1 + .35 * Math.sin(f.n * 5), x = clamp(e - 1.7 * k + .5 * Math.sin(t * .8 + f.n), 7.35 + f.skirt, 46);
        f.skirt = 1.45 * k * fat; f.r0 = .55 * k * fat; f.r1 = 6.5 * k * fat; f.x = f.x ? f.x + (f.side * x - f.x) * Math.min(1, dt * 3) : f.side * x; f.lx = f.side * .20 - (f.x - c.eye[0]) / Math.max(12, c.eye[1]);
      }
    }
    /* The one that runs across the strip, right in front of a driver who has just passed the 1/8 mark: in at one edge of his picture, over the road and out on the other side. It never touches a car. With two players everybody gets his own, unless the other one's is still there */
    const cross = { x: 0, y: 0, z: 1e9, h: 62, r0: 1.5, r1: 12, w: 1.1, lx: 0, lz: 0, s: .05, n: 2.3, turn: 2.4, skirt: 3.8, fade: 0 }, EIGHTH = 201.168, DASH = 1.9; let dash = null, been = [false, false];
    function zip(dt, C) {
      for (let i = 0; i < 2; i++) { const L = C && C[i] && C[i].L; if (been[i] || !L || !L.human || L.caught || !L.s || L.s.x < EIGHTH) continue; been[i] = true; if (!dash && !(win > .02)) dash = { t: 0, i, side: seed + i & 1 ? 1 : -1, off: null, shook: false }; }
      if (!dash) return; const c = cams.length > 1 && cams[dash.i] && cams[dash.i].vp ? cams[dash.i] : cams[0], v = c && c.vp, q = C && C[dash.i], u = dash.t / DASH; if (!v || !q || u >= 1) { dash = null; cross.fade = 0; cross.z = 1e9; return; }
      const hi = edgeZ(v, 1), ahead = hi > q.z + 14 ? Math.min(hi - q.z, 60) : 34, way = w => ahead * mix(.60, .22, w), e = w => { const h = Math.abs(edgeX(v, dash.side, q.z + way(w))); return (h > 7 && h < 40 ? h : 15) + 3.5; };
      if (dash.off === null) {      // the other car may be just there, up ahead: then a little farther on, or a little nearer
        dash.off = 0; const o = C[1 - dash.i]; if (o && o.L) { const w = clamp((1 - o.x / (dash.side * e(.5))) / 2, 0, 1), gap = way(w) - (o.z - q.z); if (Math.abs(gap) < 9) dash.off = gap < 0 && way(w) - gap - 9 > 11 ? -gap - 9 : 9 - gap; }
      }
      cross.z = q.z + way(u) + dash.off; cross.x = dash.side * e(u) * (1 - 2 * u); cross.fade = Math.min(1, u * 9, (1 - u) * 9); cross.lx = dash.side * .20 - .8 * (cross.x - c.eye[0]) / Math.max(12, c.eye[1]);
      if (!dash.t) { const p = pan(cross.x, cross.z); say('pass', { pan: clamp(p, -.8, .8), to: clamp(-p, -.8, .8) }); } dash.t += dt; if (!dash.shook && u > .36) { dash.shook = true; say('sway', { k: .3 }); }
    }
    // they keep out of the eye of the hurricane (sky.js): who comes in front of it is pushed to its edge
    function roam(o) { const E = T && T.heaven && T.heaven.eye; for (const f of away) { let a = f.a + .035 * Math.sin(t * .11 + f.n) + .012 * Math.sin(t * .37 + f.n * 2); if (E) { const q = Math.atan2(Math.sin(a - E.a), Math.cos(a - E.a)); if (Math.abs(q) < E.w) a = E.a + (q < 0 ? -1 : 1) * (E.w * .82 + Math.abs(q) * .35); } const d = f.d * (1 + .06 * Math.sin(t * .09 + f.n * 3)); f.x = Math.sin(a) * d; f.z = 420 + Math.cos(a) * d; f.y = T && T.land && T.land.high ? T.land.high(f.x, f.z) || 0 : 0; } }

    W.far = o => {
      if (!K.bolts) return; begin(o.vp, o.eye);
      if (small()) { sky3(o.vp, o.eye, o.light || R.env, o.flash || 0); roam(); const wide = 1 / Math.hypot(o.vp[0], o.vp[4], o.vp[8]); for (const f of away) { const dx = f.x - ex, dz = f.z - ez, d = dx * fwd[0] + dz * fwd[2]; if (d > 0 && Math.abs(dx * right[0] + dz * right[2]) < d * wide * 1.05 + f.r1 + Math.abs(f.lx * f.h)) funnel(f, false); } back(); }
      threads(true);
    };
    W.draw = (vp, eye, c, env) => {
      if (!K.rain && !K.snow && !K.leaves && !K.fog && !K.bolts) return; begin(vp, eye); if (K.fog) banks(vp, eye, c, env); if (K.leaves > 0) autumn(vp, eye, c, env); if (K.fog || K.leaves) back(); if (K.bolts) scorched();
      if (small()) { const i = Math.max(0, cams.indexOf(c)) * 2; if (close[i].fade > .02 || close[i + 1].fade > .02 || cross.fade > .02) { sky3(vp, eye, env, W.flash); for (let k = i; k < i + 2; k++) if (close[k].fade > .02 && close[k].z < 1e8) funnel(close[k], true); if (cross.fade > .02) funnel(cross, true); back(); } }
      if (K.wind > 10 && K.rain > 0) flying(vp, env, c); if (K.rain > 0) hits(vp, eye, c, env); if (K.rain > 0 || K.snow > 0) fall(vp, eye, c, env); back(); if (K.bolts) threads(false);
    };
    W.parts = made;      // for the tests: what has been made so far
    // a phone that cannot make one of these pictures gets a dry race instead of none
    for (const n of ['road', 'draw', 'far']) { const f = W[n]; W[n] = (a, b, c, d) => { if (W.dead) return; try { f(a, b, c, d); } catch (e) { W.dead = true; R.wet = 0; console.error('weather: ' + (e && e.message || e)); back(); } }; }
    return W;
  };
})(typeof window !== 'undefined' ? window : globalThis);
