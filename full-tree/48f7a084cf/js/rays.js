/* Light that falls through a hole in the clouds: the beams under the eye of the hurricane. sky.js owns it and tells it where the sun stands.
     L = FT.rays(R)      L.ready()   programs and shapes, behind the curtain
     L.draw(o, M)        o = what view.js gives to H.beams, M = where the eye stands (sky.js, steer)        L.free()        L.n = how many beams the last picture had, L.feet = where they land, for the tests
   A beam is a wide band that starts on the ground, where it leaves a pool of light, and runs up along the light. It always turns its flat side to the camera and stands at the front of the shaft it means, so whatever is inside gets brighter with it.
   Two sets. While the race runs: a small group about every 40 m, on the road or beside it, and the light comes from ahead on the right, or seen from above nothing would slant. In the last shot: real beams from the sun in the eye down to the country and the strip.
   They run toward the sun, so in the picture they fan out from it. All of it is laid over the picture as light (what is bright already hardly changes), in few steps, mixed in dots of the size the sky has. Beams wander a few metres and breathe slowly, nothing here can flicker */
(function (g) {
  const FT = g.FT = g.FT || {}, N = 16, STEP = 40, clamp = (v, a, b) => v < a ? a : v > b ? b : v, smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const RACE = [-.50, .795, .345], hash = (a, b) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  // uF: one line for each beam: x, z, half its width, how strong. uL: how far it goes under the ground (widths) and up (metres)
  const HEAD = `attribute vec3 aP;uniform mat4 uVP;uniform vec3 uEye,uSun;uniform vec4 uF[${N}];`, FRAG = '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\nuniform float uDot;float bay(vec2 p){vec2 q=mod(floor(p/uDot),4.);float a=mod(q.x+q.y*2.,4.);float b=mod(q.x*3.+q.y,4.);return (a*4.+b)/16.;}\n';
  const BEAM_V = HEAD + `uniform vec2 uL;varying vec3 vP;varying vec4 vC;void main(){vec4 f=uF[int(aP.z)];vec3 F=vec3(f.x,0.,f.y),s=normalize(cross(uSun,uEye-F)),p=F+uSun*mix(-uL.x*f.z,uL.y,aP.y)+(s*aP.x+cross(s,uSun)*.8)*f.z;
vP=p-uEye;vC=vec4(aP.x,p.y,f.w,aP.z);vec4 q=uVP*vec4(p,1.);q.z=min(q.z,q.w*.9999);gl_Position=q;}`;
  // uK: where the light begins and is at its best, seen from the sun (radians), how fast it gets weaker from there, how near to the camera it must be gone. uNow: clock
  const BEAM_F = FRAG + `varying vec3 vP;varying vec4 vC;uniform vec3 uSun,uC;uniform vec4 uK;uniform float uNow,uFoot;void main(){if(vC.y<.03)discard;float l=length(vP),b=length(vP/l-uSun),u=vC.x,k=1.-abs(u);
k=min(k*2.8,1.)*(.76+.24*sin(u*4.6+vC.w*2.4+uNow))*vC.z*smoothstep(0.,uFoot,vC.y)*smoothstep(uK.x,uK.y,b)*exp(-max(0.,b-uK.y)*uK.z)*smoothstep(uK.w*.35,uK.w,l);k=floor(k*7.+bay(gl_FragCoord.xy)*.96)/7.;if(k<=0.)discard;gl_FragColor=vec4(uC*k,1.);}`;
  const POOL_V = HEAD + `uniform vec2 uL;varying vec2 vU;varying vec2 vC;void main(){vec4 f=uF[int(aP.z)];vec2 h=normalize(uSun.xz),y=vec2(aP.x,aP.y*2.-1.)*1.15,p=f.xy+(vec2(h.y,-h.x)*y.x+h*y.y*uL.y)*f.z;vU=y;vC=vec2(f.w,aP.z);vec4 q=uVP*vec4(p.x,.05,p.y,1.);q.z=min(q.z,q.w*.9999);gl_Position=q;}`;
  const POOL_F = FRAG + `varying vec2 vU;varying vec2 vC;uniform vec3 uC;uniform float uNow;void main(){float r=length(vU),a=atan(vU.y,vU.x);r+=.07*sin(a*3.+vC.y*1.7+uNow)+.05*sin(a*7.-vC.y-uNow);float k=clamp((1.-r)*2.6,0.,1.)*(.78+.22*step(r,.55))*vC.x;k=floor(k*7.+bay(gl_FragCoord.xy)*.96)/7.;if(k<=0.)discard;gl_FragColor=vec4(uC*k,1.);}`;

  FT.rays = function (R) {
    const gl = R.gl, F = new Float32Array(N * 4), far = []; let beam = null, pool = null, mesh = null, dead = false, was = 0, n = 0;
    const L = {
      n: 0, feet: F,
      ready() {
        if (beam || dead) return; try { beam = R.program(BEAM_V, BEAM_F); pool = R.program(POOL_V, POOL_F); } catch (e) { dead = true; beam = null; if (g.console) console.warn('rays: ' + (e && e.message || e)); gl.useProgram(R.prog); return; }
        const d = new Float32Array(N * 72); for (let i = 0; i < N; i++) [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]].forEach((p, k) => d.set([p[0], p[1], i, 0, 1, 0], (i * 6 + k) * 12)); mesh = R.mesh({ d }); if (R.prog) gl.useProgram(R.prog);
      },
      draw(o, M) {
        if (!beam) return; const E = o.c && o.c.end || 0, run = 1 - smooth(.04, .34, E), end = smooth(.55, .95, E), t = o.time || 0; L.n = 0; if (end <= 0) was = 0;
        if (run > 0) { race(o, t, run); show(o, RACE, t, [.0, .001, 0, 24], [1, 62], 1.3, [.38, .33, .22], 3); }
        if (end > 0) { shot(o, M, t, end); show(o, M.sun, t, [.030, .085, 1.7, 14], [1, 3200], 2.6, [.62, .53, .35], .4); }
        gl.useProgram(R.prog); gl.disable(gl.BLEND); gl.disable(gl.POLYGON_OFFSET_FILL); gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
      },
      free() { if (mesh) R.free(mesh); if (beam) { gl.deleteProgram(beam.pr); gl.deleteProgram(pool.pr); } beam = pool = mesh = null; }
    };
    const put = (x, z, w, k) => { if (n >= N || k < .02) return; F[n * 4] = x; F[n * 4 + 1] = z; F[n * 4 + 2] = w; F[n * 4 + 3] = k; n++; };
    // the group that belongs to this piece of the strip, a wide one and a narrow one beside it: where they land now, how wide, how strong. Some pieces have none. On the road, on the grass, never where the tree stands
    function spot(j, t, k) {
      const a = hash(j, 283), b = hash(j, 284), c = hash(j, 285); if (a < .18) return; const x = (b * 2 - 1) * (b > .8 || b < .2 ? 13 : 7.5) + 1.5 * Math.sin(t * .23 + a * 6), z = (j + .2 + c * .6) * STEP + 2.5 * Math.sin(t * .17 + c * 6), q = k * (.74 + .26 * a) * (.86 + .14 * Math.sin(t * .31 + b * 6)), w = 1.7 + c * 1.1; if (Math.abs(z - 8) < 13) return;
      put(x, z, w, q); if (a > .36) { const s = a > .7 ? 1 : -1; put(x + s * (w * 1.7 + .8) + .6 * Math.sin(t * .29 + c * 9), z + (c - .5) * 5, .7 + b * .6, q * .8); }
    }
    function race(o, t, k) { n = 0; const c = o.c, a = Math.floor(((c.z0 === undefined ? o.eye[2] - 40 : c.z0) - 34) / STEP), b = Math.floor(((c.z1 === undefined ? o.eye[2] + 90 : c.z1) + 10) / STEP); for (let j = a; j <= b && n < 9; j++) spot(j, t, k); }
    /* the last shot. Far ones, laid out around the sun as the camera sees it when it has come to rest, so either lane gets the same picture: [side in radians, metres away, half width in metres, strength]. Near ones land on the strip and beside it, and stay behind as the car rolls on */
    const FAR = [[.235, 330, 17, .72], [.115, 900, 34, .85], [.0, 560, 19, .8], [-.125, 260, 12, .9], [-.215, 720, 40, .62], [-.34, 300, 17, .8], [-.50, 420, 26, .6]];
    function shot(o, M, t, k) {
      n = 0; const e = o.eye; if (!was || M.swing) { was = 1; const a = Math.atan2(M.sun[0], M.sun[2]); FAR.forEach((f, i) => { const q = far[i] = far[i] || [0, 0, f[2], f[3]]; q[0] = e[0] + Math.sin(a + f[0]) * f[1]; q[1] = e[2] + Math.cos(a + f[0]) * f[1]; }); }
      far.forEach((f, i) => put(f[0] + f[2] * .35 * Math.sin(t * .21 + i * 1.9), f[1], f[2], f[3] * k * (.84 + .16 * Math.sin(t * .37 + i * 2.3))));
      for (let j = Math.floor((e[2] - 250) / 44); n < N; j++) { const z = (j + .5) * 44, d = e[2] - z, a = hash(j, 7); if (d < 26) break; put((j & 1 ? 1 : -1) * (1 + a * 6) + 1.2 * Math.sin(t * .2 + a * 6), z, 1.9 + a * 2.1, k * (.75 + .25 * a) * smooth(26, 64, d) * smooth(250, 190, d)); }
    }
    function show(o, sun, t, K, len, slant, col, foot) {
      if (!n) return; L.n += n; const size = R.heaven && R.heaven.size || Math.max(1, Math.round(gl.canvas.width / 195)); gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buf); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 48, 0); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 48, 12); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 48, 24); gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 48, 32);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE_MINUS_DST_COLOR, gl.ONE); gl.enable(gl.DEPTH_TEST); gl.depthMask(false);
      for (const [P, l, m] of [[pool, slant, .9], [beam, 0, 1]]) { const U = P.U; gl.useProgram(P.pr); gl.uniformMatrix4fv(U.uVP, false, o.vp); if (U.uEye) gl.uniform3fv(U.uEye, o.eye); gl.uniform3fv(U.uSun, sun); gl.uniform4fv(U['uF[0]'], F); gl.uniform2f(U.uL, len[0], l || len[1]); gl.uniform3f(U.uC, col[0] * m, col[1] * m, col[2] * m); gl.uniform1f(U.uNow, t * .22 % 6.2831853); gl.uniform1f(U.uDot, size); if (U.uK) { gl.uniform4f(U.uK, K[0], K[1], K[2], K[3]); gl.uniform1f(U.uFoot, foot); }
        if (l) { gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-3, -6); } else gl.disable(gl.POLYGON_OFFSET_FILL); gl.drawArrays(gl.TRIANGLES, 0, n * 6); R.draws++; }
    }
    return L;
  };
})(typeof window !== 'undefined' ? window : globalThis);
