/* The tornado of the tornado race: one huge body, seven smaller vortices that circle it, dust at its foot, and what it carries around. chase.js decides where it stands and how much of it has come down.

   const W = FT.twister(R);
   W.set({ seed, night, calm, env, kind });   before a race. env = the light on the strip in this weather (T.env), night = the strip has floodlights, calm = the player wants less movement
   W.ready();                                 builds everything behind the curtain
   W.move(dt, { x, z, grow, rage, flash, wind });   once a frame: x, z = where its foot stands (metres), grow 0..1 = how much of it has come down out of the cloud, rage 0..1 = how hard it goes at it, flash 0..1 = lightning
   W.draw(vp, eye, c, env);                   once a picture, after the strip and before the cars and what flies in front of it. c.Q = metres to the cars: the road up to there stays in sight
   W.at(h, out) -> [x, y, z]                  the middle of the main column h metres above the ground, right now
   W.wide(h)                                  its radius there (without the skirt of dust on the ground)
   W.speed(h, r)                              radians a second something turns around it at that height, r metres out (60 m/s, 75 in a rage). Always positive: seen from above it turns against the clock, that is from +z to +x
   W.top                                      metres: where the column goes into the cloud
   W.free();

   How it is painted: a picture of half the size, dot by dot, like the clouds. Every dot looks through a shell of turning, rising noise around a dark core (12 steps at most), then finds out which of the seven
   vortices is nearest, then the sheets of dust. That picture is enlarged with hard dots and stands in the world like a screen at the near side of the tornado, so walls, stands and lamps in front of it cover it.
   Rags on the ground and the things that fly around are ordinary pieces with a place of their own. docs/swarm-twister.md tells how to change it */
(function (g) {
  const FT = g.FT = g.FT || {}; if (!FT.M || !g.document) return;
  const { sin, cos, sqrt, exp, hypot, atan2, PI } = Math, TAU = PI * 2, TOP = 170, N = 7, TILE = 48, NOISE = 256, R0 = 15.5, R1 = 62, WAVE = .045;      // R0, R1: radius at the foot and what comes to it up to the cloud. WAVE: how it bends
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, k) => a + (b - a) * k, smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

  const BAY = 'float bay(vec2 p){vec2 q=mod(floor(p),4.);float a=mod(q.x+q.y*2.,4.),b=mod(q.x*3.+q.y,4.);return (a*4.+b)/16.;}\n';
  /* The big picture. vD = the way of the dot's ray: to the right, up, away. All places are metres from the foot: X to the right, y up, Z toward the lens.
     uE = height of the lens, metres to the foot, 1 / size of the noise, warm light from below.   uLn, uPh = lean x, lean z, sway, waves; their clocks (world).   uS = the right of the picture in the world.   uR = R0, R1, clocks of the bulges
     uG = how far it has opened, height of its tip, how far the foot is pulled up, dust of the touchdown.   uW = where the wall cloud begins, how wide it is, the skirt of dust, steps.   uTi = clocks of the noise: along the bands and up, coarse and fine
     uM = height of the dust, its clocks, how far the ring of the touchdown has run.   uK = shade: least, sun, relief, depth.   uGl = lightning inside: place, strength.   uPw = light of a torn power line: place, strength, how far in front
     uTa = angle, metres from the middle, height where it goes into the body (150: it goes up to the cloud), how it winds.   uTb = radius at the foot and on top, life 0..1, clock of its spin.   uTc = snaking, its clock, height of its tip, its own number */
  const SCREEN = `attribute vec3 aP;uniform vec4 uQ;uniform vec3 uF,uX,uY;varying vec3 vD;void main(){vec2 n=mix(uQ.xy,uQ.zw,aP.xy);vD=uF+uX*n.x+uY*n.y;gl_Position=vec4(aP.xy*2.-1.,0.,1.);}`;
  const STORM = `varying vec3 vD;uniform sampler2D uA,uL;uniform vec4 uE,uLn,uR,uG,uW,uTi,uM,uK,uPw,uTa[${N}],uTb[${N}],uTc[${N}];uniform vec3 uSun,uGl;uniform vec2 uPh,uS;
${BAY}vec2 axis(float y){vec2 o=y*(uLn.xy+uLn.z*sin(uLn.w*y+uPh));return vec2(dot(o,uS),dot(o,vec2(uS.y,-uS.x)));}
float bare(float y){float k=max(y,0.)/${TOP}.;return uR.x+uR.y*k*(.35+.65*sqrt(k));}
float wide(float y){float r=bare(y)*(1.+.05*sin(y*.10-uR.z)+.03*sin(y*.23-uR.w))*(1.-uG.z*smoothstep(40.,3.,y));
return mix(1.7+34.*smoothstep(20.,105.,y),r,uG.x)*sqrt(clamp((y-uG.y)/(8.+uG.y*.6),0.,1.))+uW.z*exp(-max(y,0.)*.24)+uW.y*smoothstep(uW.x,uW.x+60.,y);}
void main(){float B=bay(gl_FragCoord.xy),C=bay(gl_FragCoord.yx+vec2(2.,1.)),a=vD.x/vD.z,b=vD.y/vD.z,d=uE.y,E=uE.x,v=0.,row=0.,on=0.,lit=0.;
/* the body: from the front through a torn shell, .80 to 1.18 of its radius. What is inside of it is solid and dark */
float y=E+b*d;vec2 A=axis(y);y=E+b*(d+A.y);A=axis(y);float R=wide(y),e=a*(d+A.y)-A.x,best=-999.,al=0.,va=0.,nn=0.;
vec2 D=(axis(y+3.)-A)/3.*b;float dR=(wide(y+3.)-R)/3.*b,Ro=R*1.20,Ri=R*.78,ed=abs(e)/R;
if(abs(e)<Ro&&R>.05&&y>-1.5){float h=sqrt(Ro*Ro-e*e),l=abs(e)<Ri?h-sqrt(Ri*Ri-e*e):2.*h,st=l/uW.w,s=max(-h,2.-d)+st*C;
for(int i=0;i<12;i++){if(float(i)>=uW.w)break;float x=e+(a-D.x)*s,z=s*(1.-D.y),r=sqrt(x*x+z*z),k=r/(R+dR*s),f=atan(x,-z)*.3183099,w=y+b*s;
vec2 u=vec2(f+w*.3*uE.z-uTi.x,w*uE.z-f-uTi.y);vec4 c=texture2D(uA,u),t=texture2D(uA,u*2.+uTi.zw);
float n=c.r*.62+t.r*.38,m=clamp((n-(k-.80)/.38)*9.,0.,1.)*min(1.,st*.6);
if(m>0.){float sn=x/r,cs=-z/r,q=uK.x+uK.y*max(0.,uSun.x*sn+uSun.z*cs)+uK.z*(c.g*.6+t.g*.4-.5)+uK.w*(n-.5)+.10*smoothstep(.55,1.05,ed)+uE.w*cs*smoothstep(26.,0.,w);
va+=(1.-al)*m*q;nn+=(1.-al)*m*n;al+=(1.-al)*m;if(al>.5&&best<-998.)best=-z;if(al>.95)break;}
s+=st;}
if(abs(e)<Ri&&R>1.){va+=(1.-al)*(uK.x*.45);al=1.;if(best<-998.)best=sqrt(Ri*Ri-e*e);}
if(al>B*.92+.05){v=va/al;on=1.;row=smoothstep(24.,2.,y)*1.1+(nn/al-.5)*.7>.62+(C-.5)*.3?1.:0.;
vec2 q=vec2(a*(d+A.y),y)-uGl.xy;lit=(.10+.42*smoothstep(.45,1.05,ed)+.75*(1.-nn/al))*(.30+1.05*exp(-dot(q,q)*.0011));v+=lit*uGl.z*.25;}else best=-999.;}
/* the seven: a tilted, twisted rope each, and what it throws up where it touches the ground */
for(int i=0;i<${N};i++){vec4 p=uTa[i],q=uTb[i],w=uTc[i];if(q.z<.01)continue;
float yy=E+b*(d-p.y*cos(p.x)),X=0.,Z=0.,k=0.;
for(int j=0;j<2;j++){k=clamp(yy/p.z,0.,1.);float th=p.x+p.w*k,ro=p.y+(bare(yy)-uR.x)*(p.z>99.?.55:1.)-13.*smoothstep(.55,1.05,k),g=min(1.,max(yy,0.)*.12);vec2 ax=axis(yy);
X=ax.x+ro*sin(th)+w.x*sin(yy*.21-w.y)*g;Z=ro*cos(th)-ax.y+w.x*cos(yy*.17-w.y*1.3)*g;yy=E+b*(d-Z);if(j==0&&abs(a*(d-Z)-X)>8.+q.y*1.6)break;}
float rr=mix(q.x,q.y,k*sqrt(k))*q.z*sqrt(clamp((yy-w.z)/5.,0.,1.)),dx=a*(d-Z)-X,g=dx/max(rr,.01),ag=abs(g);
if(yy>-1.&&yy<p.z*1.15&&rr>.05){if(Z>best&&on>.5&&ag<2.6)v*=1.-.5*smoothstep(2.6,1.,ag)*smoothstep(1.1,.6,k);
if(ag<1.25){float f=asin(clamp(g,-1.,1.))*(.10+rr*.022);vec4 t=mix(texture2D(uA,vec2(f+yy*.012-q.w,yy*.040-f*1.6-q.w*.5+w.w*3.7)),texture2D(uA,vec2(f*2.3+yy*.02-q.w*1.6,yy*.105-f*3.-q.w+w.w*7.1)),mix(.42,.10,smoothstep(2.5,9.,rr)));
float zz=Z+rr*sqrt(max(0.,1.-g*g));if(zz>best&&(1.-ag)*3.+(t.r-.5)*1.5>B*.6&&yy<p.z*(.80+.34*t.b)){best=zz;on=1.;
v=mix(uK.x+.10*w.w+.50*(uSun.x*g+uSun.z*.45*(1.-ag))+.14*ag*ag*ag+mix(.95,.55,smoothstep(2.,8.,rr))*(t.g-.5)+.32*(t.r-.5),uK.x+.04+.7*(t.g-.5),smoothstep(.45,1.05,k))-uGl.z*.22+uE.w*smoothstep(26.,0.,yy)*(1.-ag*.7);lit=.05+.30*ag*ag*ag;
row=smoothstep(20.,1.,yy)*1.15+(t.r-.5)*.8>.6+(C-.5)*.3?3.:2.;}}}
if(yy<9.&&w.z<4.){float s=dx/(4.5+q.x*1.4),h=(3.+q.x*1.7)*q.z*(1.-s*s);if(h>0.&&Z+3.>best){vec4 t=texture2D(uA,vec2(yy*.030-q.w*.8+s*s*.12,s*.30+w.w*5.)),u=texture2D(uA,vec2(s*.20+w.w-q.w*.3,yy*.05-q.w*.4));
if(yy+B*1.4<h*(.10+t.r*.8+u.b*.6)){best=Z+3.;v=.05+.55*(u.a-.5)+.42*t.r+.16*yy/h+uE.w*.5;row=3.;on=1.;lit=.25;}}}
}
/* sheets of dust: behind it, beside it, in front of it. The near ones run to the right, the far ones to the left */
for(int i=0;i<3;i++){float k=float(i),Z=(k-1.)*(R*.2+20.),yy=E+b*(d-Z),X=a*(d-Z),sd=k<.5?1.:-1.;if(yy>20.||(Z<best&&on>.5&&k<1.5))continue;
float H=uM.x*(k<.5?1.:k<1.5?.75:.42)*(.42+.7*exp(-X*X*.0011))*exp(-max(0.,abs(X)-40.)*.04),o=(abs(X)-uM.w)*.111;H+=uG.w*exp(-o*o);
vec4 t=texture2D(uA,vec2(X*.014+sd*uM.y+k*.37,yy*.012-uM.z*.5+k*.21)),n=texture2D(uA,vec2(X*.030+sd*uM.y*2.-yy*.012*sd,yy*.050-uM.z*2.+k*.6));
float h=H*(-.02+.80*t.b+.38*n.b+.22*n.r);if(h-yy>(B+.15)*(.7+h*.22)){v=.03+.50*(t.a-.5)+.42*(n.g-.5)+.22*n.r+.20*yy/max(h,1.)+.05*k+uE.w*.45*smoothstep(12.,0.,yy);row=k<.5?1.:3.;on=1.;lit=.22;best=max(best,Z);}}
/* the palette, then the lights on top, in steps */
vec3 c=texture2D(uL,vec2(floor(clamp(v,0.,.999)*7.+B)+.5,row+.5)/8.).rgb+vec3(.42,.46,.60)*floor(uGl.z*lit*8.+C)/8.;
if(uPw.z>.01){vec2 p=(vec2(a*(d-uPw.w),E+b*(d-uPw.w))-uPw.xy)*vec2(1.,1.25);float g=uPw.z*exp(-dot(p,p)*.0042);if(on>.5)c+=vec3(.13,.50,.46)*floor(g*(.35+v)*6.+C)/6.;else if(g*.75>B+.12){on=1.;c=mix(vec3(.05,.20,.24),vec3(.30,.78,.72),g*g);}}
gl_FragColor=vec4(c,on);}`;
  // that picture, enlarged. uK = how much of it is used, how deep it stands; uO = how far it has moved since it was painted (slow phones), the last dot of it
  const COPY = [`attribute vec3 aP;uniform vec4 uQ;uniform vec3 uK;varying vec2 vU;void main(){vU=aP.xy*uK.xy;gl_Position=vec4(mix(uQ.xy,uQ.zw,aP.xy),uK.z,1.);}`, `precision mediump float;varying vec2 vU;uniform sampler2D uA;uniform vec4 uO;void main(){vec4 c=texture2D(uA,clamp(vU-uO.xy,vec2(.001),uO.zw));if(c.a<.5)discard;gl_FragColor=vec4(c.rgb,1.);}`];

  /* Rags of dust that race over the ground into it, in a spiral: low sheets cut out of the noise. aP = angle, -, place on their way 0..1; aN = corner x, y and own number; aC = half their width, their height. uGo = seconds, where they end, metres gone around, 0 = nothing yet */
  const RAG = [`attribute vec3 aP,aN;attribute vec4 aC;uniform mat4 uVP;uniform vec4 uAt,uGo;uniform vec2 uS;uniform vec3 uRt;varying vec4 vW;
void main(){float s=aN.z,k=fract(aP.z+uGo.x*(.40+.25*fract(s*5.1))),r=mix(uAt.w,uGo.y,k*(.55+.45*k)),a=aP.x+uGo.z*.007+1.6*k*k;vec2 q=vec2(sin(a),cos(a))*r;
vec3 p=vec3(uAt.x+q.x,aC.y*(.5+.8*k)*(aN.y*.5+.5)-.06,uAt.z+q.y)+uRt*(aN.x*aC.x*(.6+.7*k));if(dot(q,vec2(-uS.y,uS.x))<1.)p.y-=60.;vW=vec4(aN.xy,s*7.3,min(1.,k*5.)*min(1.,(1.-k)*7.)*uGo.w);gl_Position=uVP*vec4(p,1.);vW.w*=smoothstep(30.,52.,gl_Position.w);}`,
`varying vec4 vW;uniform sampler2D uA,uL;uniform vec3 uTone;
${BAY}void main(){float B=bay(gl_FragCoord.xy*.5),C=bay(gl_FragCoord.yx*.5+vec2(2.,1.)),x=vW.x,y=vW.y*.5+.5;
vec4 t=texture2D(uA,vec2(x*.11+vW.z-uTone.z,y*.05+vW.z*3.1)),n=texture2D(uA,vec2(x*.24+vW.z*2.3-uTone.z*2.,y*.11+vW.z*5.));
if(((1.-x*x)*(.10+.75*n.b+.65*t.r)-y)*vW.w<.04+B*.34)discard;float v=.16+.42*(t.g-.5)+.40*(n.a-.5)+.22*y+uTone.x;gl_FragColor=vec4(texture2D(uL,vec2(floor(clamp(v,0.,.999)*7.+C)+.5,3.5)/8.).rgb+vec3(.42,.46,.60)*uTone.y*.16,1.);}`];
  /* What it carries. aP = angle at the start, metres from the middle, place in its rise 0..1; aN = corner x, y and own number; aU = picture; aC = half its width, half its height, metres it rises, how fast it tumbles.
     A piece behind the body is not drawn. None is ever bigger than a tenth of the picture, and the closer to the lens the fewer there are: the cars stay readable. uTurn = metres it has gone around at the edge (W.speed), seconds, light, 0 = nothing yet */
  const JUNK = [`attribute vec3 aP,aN;attribute vec2 aU;attribute vec4 aC;uniform mat4 uVP;uniform vec4 uAt,uLn,uTurn,uR;uniform vec2 uPh,uS;uniform vec3 uRt,uUp;varying vec2 vU;varying float vL;
float bare(float h){float k=h/${TOP}.;return uR.y*k*(.35+.65*sqrt(k));}
void main(){float s=aN.z,t=uTurn.y,k=fract(aP.z+t*(.035+.05*fract(s*7.3))),h=1.2+aC.z*k*k,r=aP.y+bare(h)+2.*sin(t*.9+s*30.),a=aP.x+uTurn.x/max(12.,r)*(.86+.28*fract(s*3.7));vec2 q=vec2(sin(a),cos(a))*r;
vec3 p=vec3(uAt.x+h*(uLn.x+uLn.z*sin(uLn.w*h+uPh.x))+q.x,h+1.5*sin(t*1.7+s*50.)*min(1.,h*.2),uAt.z+h*(uLn.y+uLn.z*sin(uLn.w*h+uPh.y))+q.y);
float o=t*aC.w+s*40.,w=t*aC.w*.73+s*70.,co=cos(o),si=sin(o),f=cos(w);f=f<0.?f-.25:f+.25;vec2 e=vec2(aN.x*aC.x*f,aN.y*aC.y);e=vec2(e.x*co-e.y*si,e.x*si+e.y*co)*uTurn.w*min(1.,(1.-k)*8.)*min(1.,k*12.);
vec4 g=uVP*vec4(p,1.);e*=min(1.,.032*g.w/max(aC.x,aC.y))*step(fract(s*11.3),smoothstep(18.,74.,g.w));
if(dot(q,vec2(-uS.y,uS.x))<0.&&abs(dot(q,uS))<(uR.x+bare(h))*1.02)e*=0.;vU=aU;vL=uTurn.z*(.72+.28*f*f);gl_Position=uVP*vec4(p+uRt*e.x+uUp*e.y,1.);}`,
`precision mediump float;varying vec2 vU;varying float vL;uniform sampler2D uA;void main(){vec4 c=texture2D(uA,vU);if(c.a<.5)discard;gl_FragColor=vec4(c.rgb*vL,1.);}`];
  // one letter = one dot. g, G, l are leaves: green at the night strip in July, red and yellow in October
  const TINT = { t: '#a97a4a', T: '#6e482c', d: '#4a3222', s: '#8b949a', S: '#5a6268', k: '#17191d', w: '#bfc0b6', W: '#868a87', b: '#3f7fc4', B: '#28548a', c: '#a8d4ee', y: '#f0c832', Y: '#a88018', g: ['#4a8f3a', '#d06a1e'], G: ['#27602c', '#8c3414'], l: ['#6cae48', '#e8b030'], o: '#d8641e', O: '#9c3c14', r: '#c83028', R: '#861c1a' };
  // name: letters, width of the piece in metres, how many of them. leaf: only where leaves fall
  const LOAD = {
    plank: ['tttttttttttttttttttttt.. tTtttttTTttttttttttttttt ttttTTTtttttttTTTtttttt. .TTTTTTTTTTTTTTTTTTTTTTT', 3.0, 12], stick: ['..tttttt..... ttTTttttttt.. ....TTTTttttt', 1.8, 9],
    roof: ['sWsSsWsSsWsSsWsSsWsS sWsSsWsSsWsSsWsSsWsS sWsSsWTSsWsSsWsSsWsS sWsSsTTSsWsSsWsSsWs. .WsSsWsSsWsSsWsSsWs. .WsSsWsSsWsTsWsSsWsS .WsSsWsSsWTTsWsSsWsS .WsSsWsSsWsSsWsSsWsS ..sSsWsSsWsSsWsSsWs.', 3.6, 6],
    tree: ['......ggl....... ....ggGggggl..... ...gGggggGgggl... ..ggggGggglgGgg.. .gGgggggGgggglgg. .ggggGgggggGgGgg. ..gGggggtgggggg.. ....ggGgtTgGg.... .......ttT....... ........tT....... ........tT....... ........tT....... .......ttTd...... ......t.tTdT..... .....t..T..d.....', 6.2, 4],
    branch: ['.....gl....ggg.... ..gggGgl.ggGggg... .gGg.ggtggl..gGg.. ..ttttttttttt..... .gll..tTT..tttttTT ..gGgg..gg........ ....gg.gGgl....... ........gg........', 3.4, 6],
    cabin: ['.cccccc. bbbbbbbb bBBBBBBb bBwwwwBb bBwkkwBb bBwwwwBb bBBBBBBb bBBBBsBb bBBBBsBb bBBBBBBb bBBBBBBb bBBBBBBb bBBBBBBb BBBBBBBB', 1.5, 2], tyre: ['..kkkk.. .kkSSkk. kkS..Skk kS....Sk kS....Sk kkS..Skk .kkSSkk. ..kkkk..', .9, 5], drum: ['.oooo. oOOOOo oooooO wwwwwW oooooO oooooO wwwwwW oooooO .OOOO.', .9, 4],
    sign: ['.....k..... ....kyk.... ...kyyyk... ..kyykyyk.. .kyyykyyyk. kyyyykyyyyk .kyyyyyyyk. ..kyykyyk.. ...kyyyk... ....kyk.... .....k..... .....s..... .....s..... .....s.....', 1.4, 3], chair: ['ss......... gwgw....... wgwg....... gwgw....... wgwg....... gwgwgwgwg.. sssssssssss .s......s.. .s......s..', 1.1, 3],
    fence: ['w.w.w.w.w.w.w. w.w.w.w.w.w.w. wwwwwwwwwwwwww w.W.w.W.w.W.w. w.W.w.W.w.W.w. WWWWWWWWWWWWWW w.W.w.W.w.W... w.W.w.W.......', 2.6, 3], leaf: ['.g. ggG .G.', .62, 80], leaf2: ['r.. rrR .R.', .55, 60], leaf3: ['ll. .lG', .6, 60]
  };
  // the colours, dark to light: the body, dust in the shade, the small vortices, dust in the light
  const INK = {
    day: [['#141a19', '#1f2725', '#2c3633', '#3b4742', '#4e5a53', '#667068', '#838a7e', '#a6a996'], ['#181714', '#24221d', '#333028', '#444035', '#575244', '#6c6655', '#837b68', '#9a917c'], ['#262f2c', '#364039', '#49544c', '#5e6a60', '#768175', '#90988a', '#adb2a1', '#cccdb9'], ['#1d1a16', '#2c2720', '#3d362c', '#51483a', '#675b49', '#7e705a', '#96866c', '#ae9d81']],
    night: [['#05060e', '#0a0c18', '#111425', '#191e34', '#242b46', '#333c5b', '#475273', '#626f90'], ['#08070d', '#110d17', '#1f1822', '#32252c', '#4a3535', '#664a3f', '#85634d', '#a6805f'], ['#101424', '#1a2036', '#272f4b', '#374163', '#4b577c', '#647196', '#828fb1', '#a5b1cd'], ['#0b090f', '#19131b', '#2c2027', '#45302f', '#634538', '#866046', '#ab8057', '#d0a672']]
  };

  /* Noise that repeats, NOISE x NOISE: r = torn streaks that lie along x, g = the light on them (from above and the left), b = billows, a = the light on those */
  function noise() {
    const n = NOISE, M = n - 1, rnd = FT.rng(4711), F = () => new Float32Array(n * n);
    const add = (o, cu, cv, k, ridge) => { const L = new Float32Array(cu * cv); for (let i = 0; i < L.length; i++) L[i] = rnd(); for (let y = 0, i = 0; y < n; y++) { const v = y / n * cv, j = v | 0, f = v - j, w = f * f * (3 - 2 * f), p = j * cu, q = (j + 1) % cv * cu; for (let x = 0; x < n; x++, i++) { const u = x / n * cu, a = u | 0, b = (a + 1) % cu, h = u - a, m = h * h * (3 - 2 * h), s = L[p + a] + (L[p + b] - L[p + a]) * m, t = L[q + a] + (L[q + b] - L[q + a]) * m, z = s + (t - s) * w; o[i] += k * (ridge ? 1 - Math.abs(z * 2 - 1) * 1.6 : z); } } };
    // every value as often as every other one, so a threshold cuts away just that share
    const even = o => { const H = new Uint32Array(2048), Q = new Float32Array(2048); let lo = 1e9, hi = -1e9, s = 0; for (let i = 0; i < o.length; i++) { if (o[i] < lo) lo = o[i]; if (o[i] > hi) hi = o[i]; } const k = 2047 / (hi - lo); for (let i = 0; i < o.length; i++) H[(o[i] - lo) * k | 0]++; for (let i = 0; i < 2048; i++) { Q[i] = (s + H[i] / 2) / o.length; s += H[i]; } for (let i = 0; i < o.length; i++) o[i] = Q[(o[i] - lo) * k | 0]; return o; };
    const warp = (o, a, b, k) => { const r = F(); for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) { const u = x + (a[i] - .5) * k, v = y + (b[i] - .5) * k, xi = Math.floor(u), yi = Math.floor(v), fx = u - xi, fy = v - yi, p = (yi & M) * n, q = (yi + 1 & M) * n, l = xi & M, m = xi + 1 & M; r[i] = lerp(lerp(o[p + l], o[p + m], fx), lerp(o[q + l], o[q + m], fx), fy); } return r; };
    const w1 = F(), w2 = F(); add(w1, 4, 5, .7); add(w1, 9, 11, .3); add(w2, 5, 4, .7); add(w2, 11, 9, .3); let s = F(), c = F(); add(s, 2, 5, .8); add(s, 3, 11, .6); add(s, 6, 24, .42); add(s, 13, 46, .22); s = even(warp(s, w1, w2, 26)); add(c, 4, 4, .7, 1); add(c, 9, 9, .5, 1); add(c, 20, 20, .3, 1); c = even(warp(c, w2, w1, 14));
    const o = new Uint8Array(n * n * 4), light = (q, i, x, y, dx, dy, k) => clamp(.5 + (q[i] - q[(y + dy & M) * n + (x + dx & M)]) * k, 0, 1) * 255; for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) { o[i * 4] = s[i] * 255; o[i * 4 + 1] = light(s, i, x, y, -3, 4, 2.2); o[i * 4 + 2] = c[i] * 255; o[i * 4 + 3] = light(c, i, x, y, -4, 5, 1.7); } return o;
  }

  const RAGS = 40, CORNER = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]; let pace = 0, settled = false;                // 0 = everything, 1 = a new picture only every second time, 2 = that, and fewer steps. Stays for the next race
  FT.twister = function (R) {
    const gl = R.gl, W = { top: TOP, info: {} }, o = { x: 0, z: -80, grow: 0, rage: 0, flash: 0 }; let K = null, night = false, calm = false, rnd = Math.random, t = 0;
    const T = Array.from({ length: N }, (_, i) => ({ i, a: 0, w: 1, rho: 24, H: 50, tw: .6, r0: 1.6, r1: 4, age: 0, dur: 9, s: 0, sp: 1, wg: 1, wp: 0, ph: 0, drop: 0, tone: 0, X: 0, Z: 0, r: 24, spin: 0, leg: 0, up: 0, fat: 0, grown: 1 })), Ta = new Float32Array(N * 4), Tb = new Float32Array(N * 4), Tc = new Float32Array(N * 4);

    /* ---- where it is. The same sums are done in the shader ---- */
    let lx = 0, lz = 0, p1 = 0, p2 = 0, b1 = 0, b2 = 0, widen = 0, tip = 84, turned = 0, SP = 60; const SWAY = .05, bare = h => { const k = Math.max(0, h) / TOP; return R0 + R1 * k * (.35 + .65 * sqrt(k)); };
    W.at = (h, out) => { out = out || [0, 0, 0]; out[0] = o.x + h * (lx + SWAY * sin(WAVE * h + p1)); out[1] = h; out[2] = o.z + h * (lz + SWAY * sin(WAVE * h + p2)); return out; };
    W.wide = h => lerp(1.7 + 34 * smooth(20, 105, h), bare(h) * (1 + .05 * sin(h * .10 - b1) + .03 * sin(h * .23 - b2)), widen) * sqrt(clamp((h - tip) / (8 + tip * .6), 0, 1));
    W.speed = (h, r) => SP / Math.max(12, r);

    /* ---- how it moves ---- */
    let cu = 0, cv = 0, du = 0, dv = 0, dustH = 0, dustX = 0, dustY = 0, ragU = 0, lift = 0, burst = 0, ringR = 0, hitAt = -9, skirt = 0, low = 0, tx = 0, tz = 1, walk = -1, next = 6, boltX = 0, boltY = 30, wasLit = false, powAt = -9, powGap = 2, powX = 0, powZ = 0, pow = 0;
    // a new vortex: four in ten stand free, from the cloud to the ground, the others climb along the body and go into it higher up
    function born(q, first) {
      const free = rnd() < .4, big = rnd(); q.a = first ? q.i / N * TAU + rnd() * .6 : rnd() * TAU; q.w = .9 + rnd() * .75; q.rho = free ? 24 + rnd() * 6 : 16.5 + rnd() * 5; q.H = free ? 150 : 40 + rnd() * 40; q.tw = free ? .5 + rnd() * 1.2 : .15 + rnd() * .75; q.r0 = .9 + big * 1.5; q.r1 = free ? 9 + big * 7 : 2.6 + big * 3.2; q.r = q.rho; q.grown = 1; q.fat = 0; q.leg = 0;
      q.age = first ? 1 + rnd() * 5 : 0; q.dur = q.age + 4.5 + rnd() * 6; q.sp = 1.1 + rnd() * .8; q.wg = .5 + rnd() * 1.6; q.wp = rnd() * TAU; q.ph = rnd() * TAU; q.tone = rnd(); q.spin = rnd() * 10;
    }
    // how far a vortex stands in front of the middle and to the right of it in the picture. (tx, tz) = the way from the foot to the lens
    const front = k => k.X * tx + k.Z * tz, side = k => k.X * tz - k.Z * tx;
    W.set = q => {
      q = q || {}; night = !!q.night; calm = !!q.calm; rnd = FT.rng(((q.seed || 1) ^ 0x7a11) >>> 0); t = 0; p1 = rnd() * TAU; p2 = rnd() * TAU; b1 = b2 = cu = cv = du = dv = dustX = dustY = ragU = turned = 0; widen = lift = burst = skirt = dustH = low = pow = 0; tip = 84; hitAt = powAt = -9; powGap = 2; walk = -1; next = 5 + rnd() * 3; o.grow = o.rage = o.flash = 0; wasLit = false; beat.at = beat.n = beat.sum = beat.was = 0; for (const k of T) born(k, true);
    };
    W.move = (dt, q) => {
      if (q) { o.x = q.x; o.z = q.z; o.grow = clamp(q.grow, 0, 1); o.rage = clamp(q.rage || 0, 0, 1); o.flash = q.flash || 0; } t += dt; const G = o.grow, rage = o.rage, sp = (1 + .7 * rage) * (calm ? .7 : 1), run = (v, k, m) => (v + dt * k * sp) % m;
      // the clocks. Each starts again where the noise repeats (what is multiplied with it in the shaders has to come out even there), so nothing ever jumps
      p1 = (p1 + dt * .37) % TAU; p2 = (p2 + dt * .29) % TAU; b1 = run(b1, 1.5, TAU); b2 = run(b2, 2.6, TAU); cu = run(cu, .62, 1); cv = run(cv, .16, 1); du = run(du, -.55, 1); dv = run(dv, -.12, 1); dustX = run(dustX, .30, 1); dustY = run(dustY, .16, 2); ragU = run(ragU, .9, 1); SP = 60 * (1 + .25 * rage); turned += SP * dt;
      lx = .05 * sin(t * .21) + .02; lz = .10 + .04 * sin(t * .17 + 1);
      // it comes down: a wall cloud lowers, out of it drops a thin funnel, it hits the ground, then it opens
      const was = tip; tip = 84 * (1 - smooth(.04, .40, G)); widen = smooth(.40, 1, G); low = smooth(0, .12, G) * (1 - smooth(.45, 1, G)); if (tip < 1 && was >= 1) hitAt = t; const since = t - hitAt; burst = hitAt < 0 ? 0 : 15 * smooth(0, .14, since) * exp(-Math.max(0, since - .14) * 2.2); ringR = 26 * (1 - exp(-Math.max(0, since) * 2.4)); dustH = 13 * smooth(.38, .75, G) * (1 + .4 * rage); skirt = 13 * smooth(.42, .8, G);
      /* the dead man walks: three of them come to the front and stand side by side like legs, one takes a step while the others stand, and the body above them is pulled up */
      if (G < 1) next = Math.max(next, t + 2.2); if (walk < 0 && t > next && rage < .6) { walk = 0; T.filter(k => k.dur - k.age > .5).sort((p, q) => front(q) - front(p)).slice(0, 3).sort((p, q) => side(p) - side(q)).forEach((k, i) => { k.leg = i + 1; k.dur = Math.max(k.dur, k.age + 5.5); }); }
      if (walk >= 0) { walk += dt; if (walk > 4.4) { walk = -1; next = t + 6 + rnd() * 5; for (const k of T) k.leg = 0; } } const pose = walk < 0 ? 0 : smooth(0, .8, walk) * smooth(4.4, 3.6, walk), show = smooth(.62, 1, G); lift = pose * .92;
      for (const k of T) {
        k.age += dt; const left = k.dur - k.age; if (left < 1 && left + dt >= 1 && T.reduce((n, q) => n + (q !== k && q.s > .9 * show ? 1 : 0), 0) < 5) k.dur += dt; /* one may leave only while five others stay */ if (k.age > k.dur) born(k, false); k.wp = run(k.wp, k.sp * 3, TAU * 10); k.spin = run(k.spin, k.sp, 10); k.s = smooth(0, .8, k.age) * smooth(0, 1, k.dur - k.age) * show; k.drop = Math.min(80, k.H) * .8 * (1 - smooth(0, .7, k.age));
        if (k.leg) { const j = k.leg - 2, x = j * 11 + 4 * sin(walk * 1.6 + j * 2.1), z = 9 + 6 * cos(walk * 3.2 + j * 2.1), q = 1 - exp(-dt * 4.5); k.X += (x * tz + z * tx - k.X) * q; k.Z += (z * tz - x * tx - k.Z) * q; k.a = atan2(k.X, k.Z); k.r = hypot(k.X, k.Z); k.up = Math.max(0, sin(walk * 3.2 + j * 2.1)) * 3.4 * pose; k.fat = pose; }
        else { k.a += dt * k.w * sp * (1 + .25 * sin(k.ph + k.a * 2)); k.r += (k.rho + 2.5 * sin(k.a * 1.7 + k.ph) - k.r) * Math.min(1, dt * 2.2); k.X = k.r * sin(k.a); k.Z = k.r * cos(k.a); k.up = 0; k.fat = Math.max(0, k.fat - dt * 1.5); }
      }
      // two that meet become one: the older one takes the other in and grows
      for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) { const p = T[i], q = T[j]; if (p.leg || q.leg || p.s < .8 || q.s < .8 || hypot(p.X - q.X, p.Z - q.Z) > 4.5) continue; const big = p.age > q.age ? p : q, sm = big === p ? q : p; if (sm.dur - sm.age > .7) sm.dur = sm.age + .7; sm.w += (big.w - sm.w) * .2; big.grown = Math.min(1.5, big.grown + dt * .5); }
      // where in the body a flash is, and the power lines it tears down at night: a soft green light at its foot, at most one in 1.5 seconds
      if (o.flash > .03 && !wasLit) { boltX = (rnd() - .5) * 38; boltY = 14 + rnd() * 34; } wasLit = o.flash > .03; if (night && G >= 1 && t > powAt + powGap) { powAt = t; powGap = 1.7 + rnd() * 4.5; powX = (rnd() - .5) * 52; powZ = rnd() * 16 - 4; } const pa = t - powAt; pow = pa < 0 || pa > 1.2 ? 0 : smooth(0, .11, pa) * exp(-Math.max(0, pa - .16) * 4.2) * (calm ? .25 : 1); W.info.light = pow;
    };

    /* ---- the graphics chip. Programs and noise belong to the renderer and stay for the next race ---- */
    const pic = (w, h, d, f, r, old) => { const x = old || gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, x); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, r); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, f); return x; };
    function build() {
      const hp = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT), pre = `precision ${hp && hp.precision >= 23 ? 'highp' : 'mediump'} float;\n`, prog = (v, f) => { const p = R.program(v, f); if (p.U.uA) gl.uniform1i(p.U.uA, 0); if (p.U.uL) gl.uniform1i(p.U.uL, 1); return p; };
      const k = { storm: prog(SCREEN, pre + STORM), copy: prog(COPY[0], COPY[1]), rag: prog(RAG[0], pre + RAG[1]), junk: prog(JUNK[0], JUNK[1]), night: -1, w: 0, h: 0, n: 0, tex: null, lut: null, sheet: null, fb: gl.createFramebuffer(), air: pic(NOISE, NOISE, noise(), gl.LINEAR, gl.REPEAT) };
      const d = new Float32Array(72); CORNER.forEach((p, i) => { d[i * 12] = p[0]; d[i * 12 + 1] = p[1]; }); k.buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, k.buf); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); k.load = gl.createBuffer();
      const r = FT.rng(31), v = new Float32Array(RAGS * 72); let o = 0; for (let n = 0; n < RAGS; n++) { const a = r() * TAU, z = r(), q = r(), w = 4 + r() * 6, h = 1.1 + r() * 1.7; for (const [i, j] of CORNER) { v.set([a, 0, z, i * 2 - 1, j * 2 - 1, q, 0, 0, w, h, 0, 0], o); o += 12; } } k.rags = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, k.rags); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW); return k;
    }
    // what belongs to one strip: the palettes, and the pictures of what flies around with one square for each piece. The leaves come last
    function paint() {
      const d = new Uint8Array(256), dot = (o, i, h) => { const c = FT.hex(h); for (let k = 0; k < 3; k++) o[i + k] = c[k] * 255 + .5; o[i + 3] = 255; }; (night ? INK.night : INK.day).forEach((r, j) => r.forEach((h, i) => dot(d, (j * 8 + i) * 4, h))); K.lut = pic(8, 8, d, gl.NEAREST, gl.CLAMP_TO_EDGE, K.lut);
      const w = 128, h = 64, s = new Uint8Array(w * h * 4), Q = [], L = [], r = FT.rng(977); let x = 1, y = 1, high = 0; for (const n in LOAD) { const [m, size, many] = LOAD[n], P = m.split(' '), wide = Math.max(...P.map(l => l.length)), leaf = n.startsWith('leaf'); if (leaf && night) continue; if (x + wide + 1 > w) { x = 1; y += high + 1; high = 0; } P.forEach((l, j) => [...l].forEach((k, i) => { const c = TINT[k]; if (c) dot(s, ((y + j) * w + x + i) * 4, Array.isArray(c) ? c[night ? 0 : 1] : c); })); for (let i = 0; i < many; i++) (leaf ? L : Q).push({ x, y, w: wide, h: P.length, m: size * (.65 + r() * .5), o: r(), leaf }); x += wide + 1; high = Math.max(high, P.length); }
      Q.sort((a, b) => a.o - b.o); L.sort((a, b) => a.o - b.o); K.sheet = pic(w, h, s, gl.NEAREST, gl.CLAMP_TO_EDGE, K.sheet); const all = Q.concat(L), v = new Float32Array(all.length * 72); let o = 0; K.loads = all.length;
      for (const k of all) { const a = r() * TAU, m = R0 + (k.leaf ? 1 + r() * 26 : 1.5 + r() * r() * 24), z = r(), q = r(), rise = 22 + r() * 60, turn = (1.4 + r() * 4) * (r() < .5 ? -1 : 1) / sqrt(k.m); for (const [i, j] of CORNER) { v.set([a, m, z, i * 2 - 1, j * 2 - 1, q, (k.x + i * k.w + (i ? -.02 : .02)) / w, (k.y + (1 - j) * k.h + (j ? .02 : -.02)) / h, k.m / 2, k.m / 2 * k.h / k.w, rise, turn], o); o += 12; } }
      gl.bindBuffer(gl.ARRAY_BUFFER, K.load); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW); K.night = night ? 1 : 0;
    }
    W.ready = () => {
      if (W.dead) return; try { K = R.whirl = R.whirl || build(); if (K.night !== (night ? 1 : 0)) paint(); warm(); } catch (e) { W.dead = true; if (g.console) console.warn('tornado: ' + (e && e.message || e)); } if (R.prog) gl.useProgram(R.prog);
    };
    // many phones finish a program only when it draws for the first time: that happens here, two dots wide, behind the curtain
    function warm() { const c = gl.canvas, v = R.view, d = R.draws, k = [o.grow, o.x, o.z, pace], e = [0, 3, 20], vp = FT.M.mul(FT.M.persp(.8, 1, 1, 700), FT.M.look(e, [0, 6, 0], [0, 1, 0])); R.view = [0, 0, Math.min(c.width, 4), Math.min(c.height, 4)]; o.grow = 1; o.x = 0; o.z = -80; W.draw(vp, e, null, null); [o.grow, o.x, o.z, pace] = k; R.view = v; R.draws = d; K.n = 0; K.cols = 0; }
    const pose = buf => { gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 48, 0); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 48, 12); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 48, 24); gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 48, 32); }, two = (a, b) => { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, b); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, a); };
    /* A phone that cannot keep up: first a new picture only every second time, then fewer steps as well. If a step brings nothing, something else holds the pictures back (an iPhone that saves its battery shows 30 a second,
       whatever it has to paint): then one step back, and that is that */
    const beat = { at: 0, n: 0, sum: 0, was: 0 }; function pulse() { const now = performance.now(), d = now - beat.at; beat.at = now; if (settled || d < 4 || d > 120) return; beat.n++; beat.sum += d; if (beat.n < 50) return; const a = beat.sum / beat.n; beat.n = beat.sum = 0; if (beat.was && a > beat.was * .93) { pace--; settled = true; } else if (a > 21) { if (pace < 2) { beat.was = a; pace++; } else settled = true; } else beat.was = 0; }

    const F = new Float32Array(3), X = new Float32Array(3), Y = new Float32Array(3), RT = new Float32Array(3), UP = new Float32Array(3);
    W.draw = (vp, eye, c, env) => {
      if (!K || W.dead || o.grow <= .004) return; const v = R.view, dx = o.x - eye[0], dz = o.z - eye[2], dist = hypot(dx, dz) || 1, wx = dx / dist, wz = dz / dist, sx = -wz, sz = wx; if (vp[3] * dx + vp[11] * dz < 1) return; pulse(); tx = -wx; tz = -wz;
      // the way of a ray through the picture, straight out of the matrix: the middle, to the right edge, to the upper one. To the right, up and away as seen on the ground
      const q0 = vp[0] * vp[0] + vp[4] * vp[4] + vp[8] * vp[8], q1 = vp[1] * vp[1] + vp[5] * vp[5] + vp[9] * vp[9], ray = (V, i, k) => { V[0] = (vp[i] * sx + vp[i + 8] * sz) * k; V[1] = vp[i + 4] * k; V[2] = (vp[i] * wx + vp[i + 8] * wz) * k; }; ray(F, 3, 1); ray(X, 0, 1 / q0); ray(Y, 1, 1 / q1); for (let i = 0; i < 3; i++) { RT[i] = vp[i * 4] / sqrt(q0); UP[i] = vp[i * 4 + 1] / sqrt(q1); }
      const size = Math.max(1, Math.round(gl.canvas.width / 195)), cols = Math.ceil(v[2] / size), all = Math.ceil(v[3] / size), near = Math.max((c && c.Q || 19) + 3, dist - 25), foot = -eye[1] / near, y0 = clamp(Math.floor(((foot * F[2] - F[1]) / (Y[1] - Y[2] * foot) + 1) / 2 * all) - 1, 0, all - 1), rows = all - y0;
      gl.disable(gl.BLEND); rags(vp, sx, sz);
      // slow phones: the last picture again, moved to where the foot is now
      const fw = vp[3] * o.x + vp[7] * 8 + vp[11] * o.z + vp[15], px = (vp[0] * o.x + vp[4] * 8 + vp[8] * o.z + vp[12]) / fw, py = (vp[1] * o.x + vp[5] * 8 + vp[9] * o.z + vp[13]) / fw, old = pace > 0 && K.n++ & 1 && K.cols === cols && K.rows === rows && K.y0 === y0;
      if (!old) { if (!K.tex || K.w < cols || K.h < all) { K.w = Math.max(K.w, cols); K.h = Math.max(K.h, all); K.tex = pic(K.w, K.h, null, gl.NEAREST, gl.CLAMP_TO_EDGE, K.tex); gl.bindFramebuffer(gl.FRAMEBUFFER, K.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, K.tex, 0); } else gl.bindFramebuffer(gl.FRAMEBUFFER, K.fb); K.cols = cols; K.rows = rows; K.y0 = y0; K.px = px; K.py = py; storm(eye, dist, atan2(-wx, -wz), sx, sz, v, size); }
      const U = K.copy.U, y1 = y0 * size / v[3] * 2 - 1; gl.viewport(v[0], v[1], v[2], v[3]); gl.depthMask(false); gl.useProgram(K.copy.pr); pose(K.buf); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, K.tex); gl.uniform4f(U.uQ, -1, y1, cols * size / v[2] * 2 - 1, y1 + rows * size / v[3] * 2); gl.uniform4f(U.uO, Math.round((px - K.px) * .5 * cols) / K.w, Math.round((py - K.py) * .5 * all) / K.h, (cols - .5) / K.w, (rows - .5) / K.h);
      gl.uniform3f(U.uK, cols / K.w, rows / K.h, ((vp[2] * wx + vp[10] * wz) * near + vp[2] * eye[0] + vp[6] * eye[1] + vp[10] * eye[2] + vp[14]) / ((vp[3] * wx + vp[11] * wz) * near)); gl.drawArrays(gl.TRIANGLES, 0, 6); gl.depthMask(true); junk(vp, sx, sz); gl.useProgram(R.prog); R.draws += 4; W.info.dots = cols * rows; W.info.pace = pace;
    };
    function storm(eye, dist, turn, sx, sz, v, size) {
      const P = K.storm, U = P.U, y1 = K.y0 * size / v[3] * 2 - 1; gl.disable(gl.SCISSOR_TEST); gl.disable(gl.DEPTH_TEST); gl.viewport(0, 0, K.cols, K.rows); gl.useProgram(P.pr); pose(K.buf); two(K.air, K.lut);
      gl.uniform4f(U.uQ, -1, y1, K.cols * size / v[2] * 2 - 1, y1 + K.rows * size / v[3] * 2); gl.uniform3fv(U.uF, F); gl.uniform3fv(U.uX, X); gl.uniform3fv(U.uY, Y); gl.uniform4f(U.uE, eye[1], dist, 1 / TILE, night ? .26 : .04); gl.uniform4f(U.uLn, lx, lz, SWAY, WAVE); gl.uniform2f(U.uPh, p1, p2); gl.uniform2f(U.uS, sx, sz); gl.uniform4f(U.uR, R0, R1, b1, b2);
      gl.uniform4f(U.uG, widen, tip, lift, burst); gl.uniform4f(U.uW, 112 - 66 * low, 90, skirt, pace > 1 ? 7 : 12); gl.uniform4f(U.uTi, cu, cv, du, dv); gl.uniform4f(U.uM, dustH, dustX, dustY, ringR); night ? gl.uniform4f(U.uK, .14, .46, .95, .30) : gl.uniform4f(U.uK, .15, .50, .95, .30); gl.uniform3f(U.uSun, -.78, .5, .42); gl.uniform3f(U.uGl, boltX, boltY, o.flash); gl.uniform4f(U.uPw, powX, 2.5, pow, powZ);
      for (let i = 0; i < N; i++) { const k = T[i], n = i * 4, u = k.fat; Ta[n] = (k.a - turn) % TAU; Ta[n + 1] = k.r; Ta[n + 2] = lerp(k.H, 58, u); Ta[n + 3] = k.tw * (1 - u * .8); Tb[n] = lerp(k.r0 * k.grown, 2.5, u); Tb[n + 1] = lerp(k.r1 * k.grown, 13, u); Tb[n + 2] = k.s; Tb[n + 3] = k.spin; Tc[n] = k.wg; Tc[n + 1] = k.wp; Tc[n + 2] = k.drop + k.up; Tc[n + 3] = k.tone; }
      gl.uniform4fv(U['uTa[0]'], Ta); gl.uniform4fv(U['uTb[0]'], Tb); gl.uniform4fv(U['uTc[0]'], Tc); gl.drawArrays(gl.TRIANGLES, 0, 6); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.enable(gl.SCISSOR_TEST); gl.enable(gl.DEPTH_TEST);
    }
    function rags(vp, sx, sz) {
      const s = smooth(.40, .7, o.grow); if (s <= 0) return; const P = K.rag, U = P.U; gl.useProgram(P.pr); pose(K.rags); two(K.air, K.lut); gl.uniformMatrix4fv(U.uVP, false, vp); gl.uniform4f(U.uAt, o.x, 0, o.z, 66); gl.uniform4f(U.uGo, t, R0 + 2, turned, s); gl.uniform2f(U.uS, sx, sz); gl.uniform3fv(U.uRt, RT); gl.uniform3f(U.uTone, night ? .10 : .14, o.flash, ragU); gl.drawArrays(gl.TRIANGLES, 0, RAGS * 6);
    }
    function junk(vp, sx, sz) {
      const s = smooth(.45, .9, o.grow); if (s <= 0) return; const P = K.junk, U = P.U;
      gl.useProgram(P.pr); pose(K.load); gl.bindTexture(gl.TEXTURE_2D, K.sheet); gl.uniformMatrix4fv(U.uVP, false, vp); gl.uniform4f(U.uAt, o.x, 0, o.z, 0); gl.uniform4f(U.uLn, lx, lz, SWAY, WAVE); gl.uniform2f(U.uPh, p1, p2); gl.uniform2f(U.uS, sx, sz); gl.uniform4f(U.uR, R0, R1, 0, 0); gl.uniform4f(U.uTurn, turned, t, (night ? .46 : .70) + o.flash * .45, s); gl.uniform3fv(U.uRt, RT); gl.uniform3fv(U.uUp, UP); gl.drawArrays(gl.TRIANGLES, 0, K.loads * 6);
    }
    W.pace = k => k === undefined ? pace : (settled = true, pace = k); W.seven = T;      // for the tests. seven: the small vortices, X and Z from the foot, s = how much of it is there, leg = it walks
    W.free = () => { if (K && K.tex) { gl.deleteTexture(K.tex); K.tex = null; K.w = K.h = K.cols = 0; } K = null; };
    return W;
  };
})(typeof window !== 'undefined' ? window : globalThis);
