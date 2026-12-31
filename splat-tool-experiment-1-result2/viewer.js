'use strict';
const $=id=>document.getElementById(id),canvas=$('world');
const rad=Math.PI/180;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u];
const norm=v=>{const d=Math.hypot(...v)||1;return v.map(n=>n/d)};
const move=(a,b,s)=>a.map((v,i)=>v+s*b[i]);
const mix=(a,b,theta)=>a.map((v,i)=>v*Math.cos(theta)+b[i]*Math.sin(theta));
const pressed=(el,state)=>el.setAttribute('aria-pressed',String(state));
const clock=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
const buttons=[...document.querySelectorAll('[data-model]')];
const presets=[...document.querySelectorAll('[data-view]')];
const names={g:'Trained',l:'Live scan'};
const params=new URLSearchParams(location.search);
const pointer=new Map();
let models={},meta,gl,program,uniforms,broken=false;
let mode='g',view='room',cut=true,layout,playing=false,time=0,speed=1,lastTick=0;
let busy=false,waiting=false,epoch=0,serial=0,queued=false,lastMotion=-500,settle;
const neutral=()=>({yaw:0,tilt:0,zoom:1,x:0,y:0});
let orbit=neutral(),lens=neutral();
const active=()=>mode==='both'?[models.g,models.l]:[models[mode]];
const ready=()=>meta&&!broken&&active().every(m=>m?.total>0);
const handheld=()=>matchMedia('(pointer:coarse)').matches||innerWidth<701;

function axes(forward,up,yaw,tilt){
  const right=norm(cross(forward,up)), horizontal=mix(forward,right,yaw);
  return {r:mix(right,forward,-yaw),u:mix(up,horizontal,tilt),f:mix(horizontal,up,-tilt)};
}
// Poses are camera-to-world, row-major. Extract columns, interpolate at the
// shared time and orthonormalize. Display up is the negative camera Y axis.
function poseAt(m,t){
  const poses=m.poses;
  let lo=0,hi=poses.length-1;
  while(lo<hi){const mid=(lo+hi+1)>>1;if(poses[mid][0]<=t)lo=mid;else hi=mid-1}
  const a=poses[lo],b=poses[Math.min(lo+1,poses.length-1)],dt=b[0]-a[0];
  const q=dt>0?clamp((t-a[0])/dt,0,1):0,v=i=>a[i]+q*(b[i]-a[i]);
  const f=norm([v(6),v(9),v(12)]),r=norm(cross([v(5),v(8),v(11)],f));
  return {center:[v(1),v(2),v(3)],...axes(f,cross(r,f),lens.yaw,lens.tilt)};
}
function fitHome(m,rect){
  const key=[mode==='both',rect.w,rect.h,view,cut].join('/');
  if(m.home?.key===key)return m.home;
  const top=view==='top',tilt=(top?90:(m.tilt??57))*rad;
  const portrait=rect.w<rect.h;
  const yaw=((top?0:(m.yaw??-12))+(portrait?-67:0))*rad;
  const margin=mode==='both'?20:rect.w>730?85:16;
  const w=Math.max(60,rect.w-margin),h=Math.max(60,rect.h-6);
  // Keep a stable center while orbiting. Project a representative sample
  // from the first layer to fit portrait and landscape independently.
  function fit(angle){
    const {r,u}=axes(m.forward,m.up,angle,tilt);
    let width,height,at=m.center;
    const sample=cut&&m.lower.length>40?m.lower:m.sample;
    if(m.fit&&m.fit.length===2&&!top){
      [width,height]=portrait?[m.fit[1],m.fit[0]]:m.fit;
    }else{
      function extent(axis){
        const a=sample.map(p=>dot(p,axis)).sort((x,y)=>x-y);
        const i=Math.floor(.004*a.length);
        return [a[i],a[a.length-1-i]];
      }
      const [x0,x1]=extent(r),[y0,y1]=extent(u);
      width=Math.max(m.span*.01,x1-x0);height=Math.max(m.span*.01,y1-y0);
      at=move(move(m.center,r,(x1+x0)/2),u,(y1+y0)/2);
    }
    return {at,yaw:angle,tilt,key,scale:(m.key==='l'?.754:mode==='both'?.83:rect.w<=410&&portrait?.855:.90)*Math.min(w/width,h/height)};
  }
  let home=fit(yaw);
  // Use the trained room's orientation in both panes, even when the
  // live scan's extent is more irregular than the corrected room.
  if(mode==='both'&&m.key==='l'&&models.g.home?.key===key){
    if(models.g.home.turned)home=fit(yaw+Math.PI/2);
  }else if(!m.fit){
    const other=fit(yaw+Math.PI/2);
    if(other.scale>home.scale*1.12){home=other;home.turned=true}
  }
  return m.home=home;
}
function frameFor(m,rect,t,moving){
  if(flight)return flightPose(m,rect,t,moving);
  const perspective=view==='follow';
  let camera,scale,clip=null;
  if(perspective){
    camera=poseAt(m,t);
    // Widen naturally on wide displays without unbounded peripheral stretch.
    const imageWidth=Math.min(rect.w,rect.h*.87);
    scale=imageWidth*.5/Math.tan(m.fov*rad/2)*lens.zoom;
  }else{
    const home=fitHome(m,rect);
    const tilt=clamp(home.tilt+orbit.tilt,-1.56,Math.PI/2);
    camera=axes(m.forward,m.up,home.yaw+orbit.yaw,tilt);
    scale=home.scale*orbit.zoom;
    camera.center=move(move(home.at,camera.r,orbit.x*m.span),camera.u,orbit.y*m.span);
    if(cut)clip=m.clip;
    if(mode!=='both'){
      // Fit to the space between controls, but draw full-bleed on orbit
      // so outliers and user zooms never meet an artificial crop line.
      const shift=rect.y+rect.h/2-layout.h/2;
      camera.center=move(camera.center,camera.u,shift/scale);
      rect={x:0,y:0,w:layout.w,h:layout.h};
    }
  }
  const step=m.key==='g'&&moving&&m.total>520000?m.fastStep:1;
  return {...camera,t,rect,scale,span:m.span,perspective,near:m.span*.0025,clip,ceiling:m.up,
    halfX:rect.w/(2*scale),halfY:rect.h/(2*scale),step,total:m.total};
}
function measure(){
  const w=canvas.clientWidth,h=canvas.clientHeight;
  const head=document.querySelector('header').getBoundingClientRect();
  const base=document.querySelector('footer').getBoundingClientRect();
  const cap=$('caption').getBoundingClientRect();
  const y=Math.ceil(head.bottom+5),bottom=Math.floor((cap.height?cap.top:base.top)-5);
  const avail=Math.max(32,bottom-y);
  const stacked=mode==='both'&&view!=='follow'&&w<avail*1.1;
  const split=$('split');
  document.body.classList.remove('horizontal-tools');
  split.classList.toggle('stacked',stacked);
  Object.assign(split.style,{left:'0px',right:'0px',top:y+'px',height:avail+'px'});
  const rects=active().map((_,i)=>{
    const dual=mode==='both',label=dual?(h<=510?27:35):0;
    const dw=dual&&!stacked?w/2:w,dh=stacked?avail/2:avail;
    let width=dw-(dual?4:0),height=dh-label-(dual?4:0);
    const regionH=height;
    if(view==='follow'){
      width=Math.min(width,height*1.36);
      height=Math.min(height,width*16/9);
    }
    let offset=(regionH-height)/2;
    if(dual&&view==='follow'&&offset>=48){
      // On tall phones keep both portrait views unobstructed. Use the
      // spare letterbox space for the labels and horizontal zoom rail.
      offset-=24;
      split.style.top=(y+offset)+'px';
      split.style.height=(height+label+4)+'px';
      document.body.classList.add('horizontal-tools');
      $('tools').style.setProperty('--tools-top',(y+offset+height+label+15)+'px');
    }
    return {x:(stacked?0:i*dw)+(dw-width)/2,y:y+(stacked?i*dh:0)+label+(dual?2:0)+offset,
      w:Math.max(10,width),h:Math.max(10,height)};
  });
  layout={w,h,rects};
}
// Keep a shareable, paused comparison in the address bar. Debounce scrubbing
// and preserve browser history. Orbit offsets are local to this viewport.
let linkDelay;
function updateLink(){
  clearTimeout(linkDelay);
  if(!meta||playing||broken)return;
  linkDelay=setTimeout(()=>{
    if(playing||broken)return;
    const link=new URL(location.href);
    const opt=link.searchParams;
    const set=(key,val)=>val===null?opt.delete(key):opt.set(key,val);
    set('build',mode==='g'||autoBuild?null:build?'1':'0');
    set('path',pathOn||mode==='g'?null:'0');
    set('model',mode==='g'?null:mode);
    set('t',view==='follow'||time>0?String(+time.toFixed(2)):null);
    set('view',view==='follow'||view==='room'&&!time?null:view);
    set('cut',cut||view==='follow'?null:'0');
    if(link.href!==location.href){
      try{history.replaceState(null,'',link.href)}catch{/* Playback works inside restricted embeds. */}
    }
  },160);
}
function showTime(){
  if(!playing)updateLink();
  $('clock').textContent=clock(time);
  $('time').value=String(time);
  $('time').style.setProperty('--progress',100*time/meta.duration+'%');
  $('time').setAttribute('aria-valuetext',clock(time)+' of '+clock(meta.duration));
}
function updateLoad(){
  if(!meta||broken)return;
  const chosen=active(),sum=k=>chosen.reduce((n,m)=>n+m[k],0);
  const pct=Math.min(99,Math.floor(100*sum('received')/sum('bytes')));
  const complete=chosen.every(m=>m.total===m.capacity);
  $('count').textContent=complete?
    (mode==='both'?'Same scan · Two models':sum('total').toLocaleString('en-US')+' splats'):
    'Loading '+pct+'%';
  if(mode!=='g'&&complete&&canvas.dataset.revealed)$('count').textContent=Number(canvas.dataset.revealed).toLocaleString('en-US')+(mode==='both'?' replay':' points');
  $('progress').firstElementChild.style.width=Math.max(4,pct)+'%';
  $('notice').hidden=!!canvas.dataset.frame;
  $('message').textContent='Opening '+({g:'trained model',l:'live scan',both:'both models'}[mode])+'…';
  $('play').disabled=$('time').disabled=!ready();
}
function syncUI(){
  if(!meta||broken)return;
  for(const button of buttons)pressed(button,button.dataset.model===mode);
  for(const b of presets)pressed(b,b.dataset.view===view);
  pressed($('cut'),cut);pressed($('play'),playing);
  $('play').setAttribute('aria-label',playing?'Pause camera path':'Play camera path');
  $('play').title=(playing?'Pause':'Play')+' camera path (Space)';
  $('split').hidden=mode!=='both';
  document.body.classList.toggle('comparing',mode==='both');
  $('cut').hidden=view==='follow'||!active().some(m=>m.clip!==null);
  document.body.classList.toggle('follow',view==='follow');
  $('hint').textContent=view==='follow'?
    (({g:'Corrected camera',l:'Original camera',both:'Same time · Separate camera paths'}[mode])+' · Drag to look around'):
    handheld()?'Drag to orbit · Pinch to zoom · Scrub to follow':'Drag to orbit · Shift + drag to pan · Scroll to zoom · Scrub to follow';
  $('speed').textContent=speed+'×';
  $('speed').setAttribute('aria-label','Playback speed, '+speed+' times');
  replayControls();flightHints();showTime();updateLoad();measure();
}
function pause(){
  playing=false;lastTick=0;
}
function changeModel(next){
  exitFlight();
  if(!meta||broken)return;
  pause();epoch++;
  if(next!==mode){
    mode=next;
    delete canvas.dataset.frame;
    delete canvas.dataset.loaded;
  }
  for(const m of active())if(!m.started)loadModel(m).catch(e=>fail(e.message));
  syncUI();redraw();
}
function choose(next){
  exitFlight();
  if(!meta||broken)return;
  pause();epoch++;view=next;
  if(view==='follow')lens=neutral();
  else {orbit=neutral();cut=true}
  syncUI();redraw();
}
function seek(t){
  exitFlight();
  if(!ready())return;
  beginReplay();
  const sync=playing||mode==='g'&&view!=='follow';
  pause();epoch++;
  if(mode==='g'&&view!=='follow'){view='follow';lens=neutral()}
  time=clamp(t,0,meta.duration);
  if(sync)syncUI();else showTime();
  moving();
}
function play(){
  exitFlight();
  if(!ready())return;
  if(playing)pause();
  else{
    if(mode==='g'&&view!=='follow'){view='follow';lens=neutral()}
    if(time>=meta.duration-.005)time=0;
    beginReplay();playing=true;lastTick=0;
  }
  epoch++;syncUI();redraw();
}

function moving(){
  lastMotion=performance.now();clearTimeout(settle);settle=setTimeout(redraw,180);
  redraw();
}
function zoom(k){
  if(flight)return flyWheel(k);
  if(!ready())return;
  const camera=view==='follow'?lens:orbit;
  camera.zoom=clamp(camera.zoom*k,view==='follow' ? .75 : .2,view==='follow'?5:24);
  moving();
}
function drag(dx,dy,pan){
  if(flight)return steerFlight(dx,dy,pan);
  if(!ready())return;
  if(view==='follow'){
    lens.yaw-=dx*.0045/lens.zoom;
    lens.tilt=clamp(lens.tilt-dy*.0045/lens.zoom,-1.54,1.54);
  }else if(pan){
    const m=active()[0];
    const unit=fitHome(m,layout.rects[0]).scale*orbit.zoom*m.span;
    orbit.x-=dx/unit;orbit.y+=dy/unit;
  }else{
    orbit.yaw+=dx*.006;
    const base=fitHome(active()[0],layout.rects[0]).tilt;
    orbit.tilt=clamp(base+orbit.tilt+dy*.006,-1.56,Math.PI/2)-base;
  }
  moving();
}
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('pointerdown',e=>{
  canvas.setPointerCapture(e.pointerId);pointer.set(e.pointerId,e);
});
canvas.addEventListener('pointermove',e=>{
  const a=pointer.get(e.pointerId);if(!a)return;
  pointer.set(e.pointerId,e);
  const dx=e.clientX-a.clientX,dy=e.clientY-a.clientY;
  if(pointer.size===2){
    const b=[...pointer.values()].find(p=>p!==e);
    const distance=v=>Math.max(10,Math.hypot(v.clientX-b.clientX,v.clientY-b.clientY));
    zoom(distance(e)/distance(a));drag(dx/2,dy/2,true);
  }else drag(dx,dy,e.shiftKey||e.buttons!==1);
});
for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>pointer.delete(e.pointerId));
canvas.addEventListener('wheel',e=>{
  e.preventDefault();zoom(Math.exp(-Math.sign(e.deltaY)*Math.min(.32,Math.abs(e.deltaY)*.0016)));
},{passive:false});
addEventListener('keydown',e=>{
  if(flightKey(e))return;
  if(!ready()||e.altKey||e.ctrlKey||e.metaKey||e.target.tagName==='INPUT'&&e.key!==' '||
     e.target.tagName==='BUTTON'&&e.key===' ')return;
  const action={ArrowUp:()=>drag(0,-14,e.shiftKey),ArrowDown:()=>drag(0,14,e.shiftKey),
    ArrowLeft:()=>drag(-14,0,e.shiftKey),ArrowRight:()=>drag(14,0,e.shiftKey),
    '+':()=>zoom(1.2),'=':()=>zoom(1.2),'-':()=>zoom(1/1.2),h:()=>choose('room'),' ':play,
    '[':()=>seek(time-1),']':()=>seek(time+1)}[e.key];
  if(action){e.preventDefault();action()}
});
for(const b of buttons)b.onclick=()=>changeModel(b.dataset.model);
for(const b of presets)b.onclick=()=>choose(b.dataset.view);
$('play').onclick=play;
$('time').oninput=e=>seek(Number(e.target.value));
$('time').onpointerdown=()=>{if(playing){pause();epoch++;syncUI();redraw()}};
$('home').onclick=()=>choose('room');
$('speed').onclick=()=>{
  const rates=[1,2,4,8,.5];speed=rates[(rates.indexOf(speed)+1)%rates.length];syncUI();
};
$('cut').onclick=()=>{if(!ready())return;cut=!cut;epoch++;syncUI();redraw()};
$('zoomIn').onclick=()=>zoom(1.26);
$('zoomOut').onclick=()=>zoom(1/1.26);
$('retry').onclick=()=>location.reload();
$('expand').hidden=!document.fullscreenEnabled;
$('expand').onclick=async()=>{
  try{
    if(document.fullscreenElement)await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  }catch{$('expand').hidden=true}
};
addEventListener('resize',()=>{if(meta&&!broken){epoch++;syncUI();redraw()}});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){pause();epoch++;syncUI()}else redraw();
});
function fail(message){
  if(broken)return;
  broken=true;pause();
  for(const m of Object.values(models))m.worker?.terminate();
  $('notice').hidden=false;
  $('progress').hidden=true;$('retry').hidden=false;
  $('count').textContent='Unavailable';
  $('message').textContent=message||'The model could not be opened.';
}
canvas.addEventListener('webglcontextlost',()=>fail('The 3D graphics connection closed.'));
function setup(){
  gl=canvas.getContext('webgl2',{depth:false,antialias:false,alpha:true,premultipliedAlpha:true});
  if(!gl)throw Error('This viewer needs WebGL 2 and hardware acceleration.');
  program=gl.createProgram();
  for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error('The 3D shaders could not start.');
    gl.attachShader(program,shader);gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('The renderer could not start.');
  gl.useProgram(program);
  uniforms=Object.fromEntries(['pointLimit','right','up','forward','at','size','scale','sampleStep','perspective']
    .map(name=>[name,gl.getUniformLocation(program,name)]));
  gl.uniform1f(uniforms.pointLimit,Math.min(512,gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE)[1]));
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
}
function allocate(m){
  m.vao=gl.createVertexArray();gl.bindVertexArray(m.vao);
  m.gpu=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,m.gpu);
  gl.bufferData(gl.ARRAY_BUFFER,m.capacity*52,gl.STATIC_DRAW);
  for(const [i,n,offset] of [[0,3,0],[1,4,12],[2,3,28],[3,3,40]]){
    gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,52,offset);
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
  if(gl.getError()!==gl.NO_ERROR)throw Error('There is not enough graphics memory for this model.');
}
function render(m,p,{indices,used},ratio){
  const {x,y,w,h}=p.rect,width=Math.round(w*ratio),height=Math.round(h*ratio);
  const x0=Math.round(x*ratio),y0=canvas.height-Math.round(y*ratio)-height;
  gl.viewport(x0,y0,width,height);gl.scissor(x0,y0,width,height);
  gl.bindVertexArray(m.vao);
  if(m.key==='l')return replayDraw(m,p,indices,ratio,width,height);
  gl.useProgram(program);
  const u=uniforms;
  gl.uniform3fv(u.right,p.r);gl.uniform3fv(u.up,p.u);gl.uniform3fv(u.forward,p.f);
  gl.uniform3fv(u.at,p.center);gl.uniform2f(u.size,width,height);
  gl.uniform1f(u.scale,p.scale*ratio);gl.uniform1i(u.perspective,+p.perspective);
  gl.uniform1f(u.sampleStep,p.step);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices.subarray(0,used),gl.STREAM_DRAW);
  gl.drawElements(gl.POINTS,used,gl.UNSIGNED_INT,0);
  if(gl.getError()!==gl.NO_ERROR)throw Error('Could not draw this model.');
}
function sort(m,frame){
  if(m.key==='l')return replaySort(m,frame);
  return new Promise(resolve=>{
    m.resolve=resolve;
    m.worker.postMessage({frame,buffer:m.reuse},m.reuse?[m.reuse]:[]);
    m.reuse=null;
  });
}
function redraw(){
  if(!ready()||document.hidden)return;
  if(busy){waiting=true;return}
  if(!queued){queued=true;requestAnimationFrame(draw)}
}
// One frame in flight, however many pointer updates have arrived. Compare
// waits for both depth orders and draws both to the same WebGL surface.
async function draw(now){
  queued=false;
  if(!ready()||document.hidden)return;
  busy=true;waiting=false;
  try{
    const start=epoch,chosen=active(),{w,h,rects}=layout;
    const t=playing&&lastTick?Math.min(meta.duration,time+speed*Math.min(.35,(now-lastTick)/1000)):time;
    const moving=playing||now-lastMotion<155;
    const frames=chosen.map((m,i)=>frameFor(m,rects[i],t,moving));
    const batches=await Promise.all(chosen.map((m,i)=>sort(m,frames[i])));
    chosen.forEach((m,i)=>{m.reuse=batches[i].indices.buffer});
    if(broken||epoch!==start)return;
    const ratio=Math.min(devicePixelRatio||1,Math.sqrt((moving?1150000:3800000)/(w*h)));
    if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
      canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
    }
    if(trail.width!==canvas.width||trail.height!==canvas.height){trail.width=canvas.width;trail.height=canvas.height}
    pen.setTransform(ratio,0,0,ratio,0,0);pen.clearRect(0,0,w+1,h+1);
    gl.disable(gl.SCISSOR_TEST);gl.clear(gl.COLOR_BUFFER_BIT);gl.enable(gl.SCISSOR_TEST);
    chosen.forEach((m,i)=>render(m,frames[i],batches[i],ratio));
    const first=!canvas.dataset.frame;
    canvas.dataset.fly=flight?'yes':'no';
    Object.assign(canvas.dataset,{frame:++serial,loaded:frames.reduce((v,p)=>v+p.total,0),
      drawn:batches.reduce((v,b)=>v+b.used,0),step:Math.max(...frames.map(p=>p.step)),time:t.toFixed(3),model:mode,view});
    if(first)updateLoad();
    if(playing){
      lastTick=now;time=t;showTime();
      if(t>=meta.duration){pause();syncUI();waiting=true}
    }else if(moving&&performance.now()-now>74)chosen.forEach(m=>m.fastStep=2);
  }catch(e){fail(e.message)}
  finally{busy=false;if(playing||waiting)redraw()}
}

function model(key,data){
  const {poses,layers,span,center}=data;
  if(!Array.isArray(poses)||!poses.length||poses.some((p,i)=>p.length<13||!p.slice(0,13).every(Number.isFinite)||
      (i&&p[0]<poses[i-1][0]))||!layers?.length||!(span>0)||center?.length!==3)
    throw Error('The camera or model data is incomplete.');
  const up=norm(data.up),forward=norm(cross(up,cross(data.forward,up)));
  if(Math.hypot(...forward)<.99)throw Error('Invalid scene orientation.');
  const capacity=layers.reduce((s,l)=>s+l[0],0),bytes=layers.reduce((s,l)=>s+l[1],0);
  if(!Number.isInteger(capacity)||!(capacity>0)||!(bytes>0))throw Error('Missing model layers.');
  return {...data,forward,up,key,fov:data.fov??meta.fov??59.72,
    clip:Number.isFinite(data.cut)?dot(up,center)+data.cut:null,
    capacity,bytes,received:0,total:0,sample:[],lower:[],fastStep:1,started:false};
}
async function fetchLayer(m,i){
  const [,length,hash]=m.layers[i];
  const response=await fetch(m.parts?m.parts[i]:m.key+i+'.bin');
  if(!response.ok)throw Error('Could not load '+names[m.key]+'.');
  const bytes=new Uint8Array(length),reader=response.body.getReader();
  let offset=0;
  for(;;){
    const {done,value}=await reader.read();if(done)break;
    if(offset+value.length>length)throw Error('Unexpected model file. Please reload.');
    bytes.set(value,offset);offset+=value.length;m.received+=value.length;
    if(active().includes(m))updateLoad();
  }
  if(offset!==length)throw Error('Incomplete model download.');
  if(hash){
    if(!crypto.subtle)throw Error('Open this viewer over HTTPS to verify the model files.');
    const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
    if(Array.from(digest,b=>b.toString(16).padStart(2,'0')).join('')!==hash.toLowerCase())
      throw Error('The model check failed. Please reload.');
  }
  return bytes.buffer;
}
async function loadModel(m){
  m.started=true;
  if(m.key==='l')return loadReplay(m);
  allocate(m);
  const worker=m.worker=new Worker('depth.js');
  let decoded;
  worker.onerror=()=>fail('The model worker stopped.');
  worker.onmessage=({data})=>{
    if(broken)return;
    if(data.error){fail('A model layer could not be decoded.');return}
    if(!data.packed){m.resolve(data);return}
    const {packed,n}=data;
    gl.bindBuffer(gl.ARRAY_BUFFER,m.gpu);
    gl.bufferSubData(gl.ARRAY_BUFFER,m.total*52,packed);
    if(gl.getError()!==gl.NO_ERROR){fail('Not enough memory to display this model.');return}
    if(!m.total){
      for(let i=0;i<n;i+=Math.ceil(n/6500)){
        const j=i*13,p=[packed[j],packed[j+1],packed[j+2]],rel=move(p,m.center,-1);
        m.sample.push(rel);
        if(m.clip===null||dot(p,m.up)<=m.clip)m.lower.push(rel);
      }
    }
    m.total+=n;decoded();
    if(active().includes(m)){updateLoad();redraw()}
  };
  // Overlap the next two requests. Decode in the fixed interleaved order.
  const jobs=[];
  function start(i){if(i<m.layers.length){jobs[i]=fetchLayer(m,i);jobs[i].catch(()=>{})}}
  start(0);start(1);start(2);
  for(let i=0;i<m.layers.length;i++){
    const buffer=await jobs[i];jobs[i]=null;
    if(broken)return;
    start(i+3);
    await new Promise(resolve=>{
      decoded=resolve;
      worker.postMessage({buffer,n:m.layers[i][0],capacity:m.capacity},[buffer]);
    });
  }
}
async function openViewer(){
  if(!window.DecompressionStream)throw Error('A browser with compressed stream support is required.');
  setup();
  const response=await fetch('web.json?v=replay');
  if(!response.ok)throw Error('The workshop data is unavailable.');
  meta=await response.json();
  if(!(meta.duration>0))throw Error('The camera timeline is missing.');
  models.g=model('g',meta.g);models.l=model('l',meta.l);
  if(meta.replay){
    const link=new URL(meta.replay,location.href);
    if(link.protocol==='https:'&&link.hostname==='ash3-e.github.io')$('replay').href=link.href;
  }
  $('duration').textContent=clock(meta.duration);
  $('time').max=String(meta.duration);
  time=clamp(Number(params.get('t'))||0,0,meta.duration);
  view=['room','top','follow'].includes(params.get('view'))?params.get('view'):params.has('t')?'follow':'room';
  cut=params.get('cut')!=='0';
  const choice=params.get('model');
  changeModel(['g','l','both'].includes(choice)?choice:'g');
}

const vertex=`#version 300 es
precision highp float;
precision highp int;
layout(location=0) in vec3 xyz;
layout(location=1) in vec4 tint;
layout(location=2) in vec3 a;
layout(location=3) in vec3 b;
uniform float pointLimit;
uniform vec3 at,right,up,forward;
uniform bool perspective;
uniform vec2 size;
uniform float scale,sampleStep;
flat out vec4 rgba;
flat out vec3 conic;
void main(){
 vec3 delta=xyz-at;
 float z=perspective?max(.000001,dot(forward,delta)):1.;
 vec2 plane=vec2(dot(right,delta),dot(up,delta))/z;
 vec2 pixel=scale*plane;
 // Rows of the image-space projection Jacobian, before focal scale.
 vec3 jx=perspective?(right-plane.x*forward)/z:right;
 vec3 jy=perspective?(up-plane.y*forward)/z:up;
 mat3 cov=mat3(a.x,a.y,a.z,a.y,b.x,b.y,a.z,b.y,b.z);
 vec3 cr=cov*jx, cu=cov*jy;
 float ss=scale*scale;
 float xx=ss*dot(jx,cr)+0.3,yy=ss*dot(jy,cu)+0.3,xy=ss*dot(jy,cr);
 float alpha=clamp(tint.a,0.,1.);
 if(sampleStep>1.){
   alpha=1.-pow(1.-alpha,1.+.55*(sampleStep-1.));
   float k=1.+.28*(sampleStep-1.);
   xx*=k;yy*=k;xy*=k;
 }
 float edge=sqrt(clamp(2.*log(max(255.*alpha,.001)),.01,11.1));
 float diameter=clamp(ceil(2.*edge*sqrt(max(xx,yy))),1.,pointLimit);
 gl_Position=vec4(pixel*2./size,0.,1.);
 gl_PointSize=diameter;
 conic=vec3(yy,2.*xy,xx)*(.5*diameter*diameter/max(.001,xx*yy-xy*xy));
 rgba=vec4(tint.rgb,alpha);
}`;
const fragment=`#version 300 es
precision highp float;
flat in vec4 rgba;
flat in vec3 conic;
out vec4 color;
void main(){
 vec2 d=gl_PointCoord-.5;
 float a=min(.995,rgba.a*exp(-dot(conic,vec3(d.x*d.x,d.x*d.y,d.y*d.y))));
 if(a<.003921569)discard;
 color=vec4(clamp(rgba.rgb,0.,1.)*a,a);
}`;

  function replayProgram(gl) {
    const p=sourceProgram=gl.createProgram();
    for (const [type,src] of [[gl.VERTEX_SHADER,`#version 300 es
      layout(location=0) in vec4 point;
      layout(location=1) in vec4 color;
      layout(location=2) in float birth;
      layout(location=3) in vec3 sight;
      uniform float shown, px, nearClip, maxPx, minPx, followTime;
      uniform vec3 eye;
      uniform mat3 pose;
      uniform vec2 scale;
      out vec4 tint;
      void main(){
        vec3 pos=(point.xyz-eye)*pose;
        tint=color;
        if (birth > shown || pos.z < nearClip) {
          gl_Position=vec4(2.,2.,0.,1.); gl_PointSize=1.; return;
        }
        gl_Position=vec4(scale*pos.xy,0.,pos.z);
        float diameter=2.25*px*point.w/pos.z;
        float alignment=dot(sight,sight)>.25?dot(normalize(point.xyz-eye),sight):1.;
        tint.a*=mix(.032,1.,smoothstep(-.20,0.,alignment));
        if(followTime>=0.){
          float gap=abs(birth*.1-followTime);
          float remote=smoothstep(1.,20.,gap);
          float angle=1.-(.15+.39*remote)*smoothstep(.007,.24,1.-alignment);
          float temporal=1.-.28*smoothstep(1.,6.,gap)-.38*smoothstep(6.,20.,gap);
          tint.a=min(.99,tint.a*temporal*angle*1.29);
          diameter*=1.40+.62*(1.-smoothstep(.75,5.,gap));
        }
        gl_PointSize=clamp(diameter,minPx,maxPx);
        tint.a*=smoothstep(nearClip,3.*nearClip,pos.z);
      }`],[gl.FRAGMENT_SHADER,`#version 300 es
      precision mediump float;
      in vec4 tint;
      out vec4 frag;
      void main(){
        vec2 p=2.*gl_PointCoord-1.;
        float r=dot(p,p);
        if (r>1.) discard;
        float a=tint.a*(1.-smoothstep(.025,1.,r));
        frag=vec4(tint.rgb*a,a);
      }`]]) {
      const shader=gl.createShader(type);
      gl.shaderSource(shader,src); gl.compileShader(shader);
      if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
      gl.attachShader(p,shader); gl.deleteShader(shader);
    }
    gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    gl.useProgram(p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    return Object.fromEntries(['shown','px','nearClip','minPx','maxPx','followTime','eye','pose','scale'].map(k=>[k,gl.getUniformLocation(p,k)]));
  }

// Reuse the source replay's GLSL, 4096-bin ordering and exact timing and sight buffers.
let sourceProgram,sourceUniforms;
const trail=$('route'),pen=trail.getContext('2d');
let build=params.get('build')==='1'||params.has('t')&&params.get('build')!=='0';
let autoBuild=!params.has('build')&&!params.has('t'),pathOn=params.get('path')!=='0';
function replayControls(){
  const isReplay=mode!=='g';
  $('replay').hidden=isReplay;
  $('build').hidden=!isReplay;
  $('trail').hidden=!isReplay||view==='follow';
  pressed($('build'),build);pressed($('trail'),pathOn);
  if(isReplay)$('hint').textContent=view==='follow'?
    (build?'Replay by source time · Drag to look around':'Full replay · Drag to look around'):
    build?(pathOn?'Replay · Red to green shows tracking quality':'Building by time · Drag to orbit'):
    (autoBuild?'Full replay · Play to build by time':'Full replay · Use Build to reveal points by time');
}
function beginReplay(){
  if(mode!=='g'&&autoBuild){build=true;autoBuild=false;replayControls();}
}
$('build').onclick=()=>{
  build=!build;autoBuild=false;
  if(build&&time>=meta.duration){time=0;lastTick=0}
  epoch++;syncUI();redraw();
};
$('trail').onclick=()=>{pathOn=!pathOn;epoch++;syncUI();redraw()};
async function loadReplay(m){
  const [points,births,sight]=await Promise.all(m.parts.map((_,i)=>fetchLayer(m,i)));
  if(births.byteLength!==2*m.capacity||sight.byteLength!==3*m.capacity||points.byteLength!==20*m.capacity)
    throw Error('Replay buffers do not agree.');
  sourceUniforms=replayProgram(gl);
  m.vao=gl.createVertexArray();gl.bindVertexArray(m.vao);
  function buffer(bytes){
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,bytes,gl.STATIC_DRAW);
  }
  buffer(points);
  gl.vertexAttribPointer(0,4,gl.FLOAT,false,20,0);
  gl.vertexAttribPointer(1,4,gl.UNSIGNED_BYTE,true,20,16);
  buffer(births);gl.vertexAttribPointer(2,1,gl.UNSIGNED_SHORT,false,2,0);
  buffer(sight);gl.vertexAttribPointer(3,3,gl.BYTE,true,3,0);
  for(let i=0;i<4;i++)gl.enableVertexAttribArray(i);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
  if(gl.getError()!==gl.NO_ERROR)throw Error('Not enough graphics memory for the live replay.');
  m.births=new Uint16Array(births).sort();
  const p=new Float32Array(points);
  for(let i=0;i<m.capacity;i+=Math.ceil(m.capacity/7500)){
    m.sample.push([0,1,2].map(k=>p[5*i+k]-m.center[k]));
  }
  m.points=points;
  m.worker=new Worker('replay-order.js');
  m.worker.onmessage=({data})=>m.resolve({indices:new Uint32Array(data),used:m.capacity});
  m.worker.onerror=()=>fail('Replay sorting stopped.');
  m.total=m.capacity;
  if(active().includes(m)){updateLoad();redraw()}
}
function replaySort(m,p){
  if(m.axis&&dot(m.axis,p.f)>.99994)return Promise.resolve({indices:m.lastOrder,used:m.total});
  return new Promise(resolve=>{
    m.resolve=result=>{m.axis=p.f;m.lastOrder=result.indices;resolve(result)};
    const transfer=m.points?{points:m.points}:{indices:m.lastOrder.buffer};
    m.points=null;
    m.worker.postMessage({axis:p.f,...transfer},Object.values(transfer));
  });
}
function replayDraw(m,p,indices,ratio,w,h){
  const u=sourceUniforms,follow=p.perspective;
  gl.useProgram(sourceProgram);
  const px=follow?p.scale:1.35*Math.max(p.rect.h,p.rect.w);
  const eye=follow?p.center:move(p.center,p.f,-px/p.scale);
  const shown=build&&p.t<meta.duration?Math.floor(p.t*10+.00001):65536;
  gl.uniform3fv(u.eye,eye);
  gl.uniformMatrix3fv(u.pose,false,[...p.r,...p.u.map(v=>-v),...p.f]);
  gl.uniform2f(u.scale,2*px*ratio/w,-2*px*ratio/h);
  gl.uniform1f(u.px,px*ratio);
  gl.uniform1f(u.shown,shown);gl.uniform1f(u.followTime,follow&&view==='follow'?p.t:-1);
  gl.uniform1f(u.nearClip,m.span*.003);
  gl.uniform1f(u.minPx,1.45*ratio);gl.uniform1f(u.maxPx,(follow?43:52)*ratio);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STREAM_DRAW);
  gl.drawElements(gl.POINTS,m.total,gl.UNSIGNED_INT,0);
  if(gl.getError()!==gl.NO_ERROR)throw Error('Replay draw failed.');
  let a=0,b=m.total;
  while(a<b){let mid=(a+b)>>1;if(m.births[mid]<=shown)a=mid+1;else b=mid}
  canvas.dataset.revealed=a;
  if(active().every(model=>model.total===model.capacity))$('count').textContent=a.toLocaleString('en-US')+(mode==='both'?' replay':' points');
  if(pathOn&&!follow)drawRoute(m,p,eye,px);
}
function drawRoute(m,p,eye,px){
  const {x,y,w,h}=p.rect;
  const route=m.poses,cam=poseAt(m,p.t);
  const project=pos=>{
    const d=move(pos,eye,-1),z=dot(d,p.f);
    return z>m.span*.006?[x+w*.5+dot(d,p.r)*px/z,y+h*.5-dot(d,p.u)*px/z]:null;
  };
  pen.save();pen.beginPath();pen.rect(x,y,w,h);pen.clip();
  pen.lineJoin='round';pen.lineCap='round';
  let prev=null;
  const outline=new Path2D(),groups=new Map();
  for(let i=0;i<route.length;i++){
    const pt=route[i];if(build&&pt[0]>p.t)break;
    const q=project(pt.slice(1,4));
    if(prev&&q){
      const bucket=Math.round(20*clamp((route[i-1][13]+pt[13])*.5,0,1));
      if(!groups.has(bucket))groups.set(bucket,new Path2D());
      for(const path of [outline,groups.get(bucket)]){path.moveTo(...prev);path.lineTo(...q)}
    }
    prev=q;
  }
  pen.strokeStyle='#130a2885';pen.lineWidth=3.4;pen.stroke(outline);
  pen.globalAlpha=.77;pen.lineWidth=1.9;
  for(const [bucket,path] of groups){
    const warm=[255,202,132],a=bucket<10?[255,134,152]:warm,b=bucket<10?warm:[113,239,191];
    const f=bucket<10?bucket/10:(bucket-10)/10;
    pen.strokeStyle='rgb('+a.map((v,i)=>Math.round(v+(b[i]-v)*f)).join(',')+')';
    pen.stroke(path);
  }
  pen.globalAlpha=1;
  const at=project(cam.center);
  if(at){
    const reach=m.span*.045,end=move(cam.center,cam.f,reach),dx=reach*Math.tan(m.fov*rad/2);
    const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>project(move(move(end,cam.r,a*dx),cam.u,b*dx*16/9)));
    if(corners.every(Boolean)){
      pen.beginPath();corners.forEach(q=>pen.lineTo(...q));pen.closePath();
      pen.fillStyle='#bea4ff38';pen.fill();
      for(const c of corners){pen.moveTo(...at);pen.lineTo(...c)}
      pen.strokeStyle='#3c226bca';pen.lineWidth=2.6;pen.stroke();
      pen.strokeStyle='#e7dcff';pen.lineWidth=1.15;pen.stroke();
    }
    const g=pen.createRadialGradient(...at,1,...at,21);
    g.addColorStop(0,'#ffffff');g.addColorStop(.24,'#d6adff');g.addColorStop(.46,'#ad78ff7e');g.addColorStop(1,'#9e5cf800');
    pen.fillStyle=g;pen.fillRect(at[0]-21,at[1]-21,42,42);
    pen.beginPath();pen.arc(...at,4.5,0,2*Math.PI);pen.fillStyle='#fff';pen.fill();
  }
  pen.restore();
}



// Flight starts at the current camera. Integrate velocity against time rather
// than draw count so a slow depth sort cannot make a key press move faster.
let flight=null,flightFrame=0,flightTick=0;
const held=new Set(),touchMoves=new Map();
const keys={KeyW:'forward',KeyS:'back',KeyA:'left',KeyD:'right',Space:'up',KeyE:'up',ControlLeft:'down',ControlRight:'down',KeyQ:'down',KeyC:'down',ShiftLeft:'boost',ShiftRight:'boost'};
const flightButtons=Array.from(document.querySelectorAll('[data-move]'));
const movingIn=d=>[...held].some(k=>keys[k]===d)||[...touchMoves.values()].includes(d);
const activeFlight=()=>Object.values(keys).some(d=>d!=='boost'&&movingIn(d));
function flightHints(){
  $('pad').hidden=!flight;pressed($('fly'),!!flight);
  document.body.classList.toggle('flying',!!flight);
  if(!flight)return;
  for(const b of presets)pressed(b,false);
  $('hint').textContent=handheld()?'Hold to move · Drag to look · Tap Fly to exit':'WASD to move · Drag to look · Space / Ctrl to rise or sink · Shift to boost · Esc to exit';
  $('trail').hidden=true;
}
function flightAxes(a){
  const b=axes(a.forward,a.up,a.yaw,a.tilt);
  if(Math.abs(a.roll)>.00001)return {r:mix(b.r,b.u,a.roll),u:mix(b.u,b.r,-a.roll),f:b.f};
  return b;
}
function beginFlight(){
  if(!ready()||flight)return;
  const anchors={};
  for(const [i,m] of active().entries()){
    const p=frameFor(m,layout.rects[i],time,false);
    const up=m.up,proj=move(p.f,up,-dot(up,p.f));
    const forward=Math.hypot(...proj)>.0001?norm(proj):norm(cross(up,p.r));
    const tilt=Math.asin(clamp(-dot(p.f,up),-1,1));
    const flat=axes(forward,up,0,tilt);
    const roll=Math.atan2(dot(p.r,flat.u),dot(p.r,flat.r));
    const focal=p.perspective?p.scale:1.25*Math.max(p.rect.h,p.rect.w);
    const center=p.perspective?[...p.center]:move(p.center,p.f,-focal/p.scale);
    anchors[m.key]={center,forward,up,tilt,roll,yaw:0,wantYaw:0,wantTilt:tilt,
      focal:focal/p.rect.h,velocity:[0,0,0],distance:p.perspective?1:clamp(focal/p.scale/5,1,3.8)};
  }
  flight=anchors;pause();epoch++;syncUI();redraw();
}
function flightPose(m,rect,t,moving){
  const a=flight[m.key],b=flightAxes(a);
  if(mode!=='both'&&view!=='follow')rect={x:0,y:0,w:layout.w,h:layout.h};
  const scale=a.focal*rect.h;
  return {...b,center:[...a.center],rect,t,scale,span:m.span,perspective:true,
    near:m.span*.0025,clip:cut&&view!=='follow'?m.clip:null,ceiling:m.up,
    halfX:rect.w/(2*scale),halfY:rect.h/(2*scale),
    step:m.key==='g'&&moving&&m.total>520000?m.fastStep:1,total:m.total};
}
function clearMovement(){
  held.clear();touchMoves.clear();flightButtons.forEach(b=>b.classList.remove('held'));
  if(flight)for(const a of Object.values(flight)){
    a.velocity=[0,0,0];a.wantTilt=a.tilt;a.wantYaw=a.yaw;
  }
  cancelAnimationFrame(flightFrame);flightFrame=0;flightTick=0;
}
function exitFlight(){
  if(!flight)return;
  clearMovement();flight=null;epoch++;syncUI();redraw();
}
function queueFlight(){
  for(const b of flightButtons)b.classList.toggle('held',movingIn(b.dataset.move));
  if(flight&&!flightFrame){
    flightTick=performance.now();flightFrame=requestAnimationFrame(stepFlight);
  }
}
function stepFlight(now){
  flightFrame=0;
  if(!flight||document.hidden||broken)return;
  const dt=clamp((now-flightTick)/1000,.001,.1);flightTick=now;
  const x=+movingIn('right')-movingIn('left'),z=+movingIn('forward')-movingIn('back'),y=+movingIn('up')-movingIn('down');
  const length=Math.max(1,Math.hypot(x,y,z)),boost=movingIn('boost')?2.6:1;
  const pressing=activeFlight();
  let coast=false;
  for(const a of Object.values(flight)){
    const response=1-Math.exp(-dt/.065);
    a.yaw+=(a.wantYaw-a.yaw)*response;
    a.tilt+=(a.wantTilt-a.tilt)*response;
    a.roll*=Math.exp(-dt/.35);
    const ground=axes(a.forward,a.up,a.yaw,0);
    const speed=1.85*boost*a.distance/length;
    const tau=pressing?.145:.20,decay=Math.exp(-dt/tau);
    for(let i=0;i<3;i++){
      const target=(x*ground.r[i]+z*ground.f[i]+y*a.up[i])*speed;
      const delta=a.velocity[i]-target;
      a.center[i]+=target*dt+delta*tau*(1-decay);
      a.velocity[i]=target+delta*decay;
    }
    if(Math.hypot(...a.velocity)>.008||Math.abs(a.wantYaw-a.yaw)+Math.abs(a.wantTilt-a.tilt)+Math.abs(a.roll)>.0003)coast=true;
  }
  moving();
  if(pressing||coast)flightFrame=requestAnimationFrame(stepFlight);
  else flightTick=0;
}
function steerFlight(dx,dy,pan){
  for(const a of Object.values(flight)){
    if(pan){
      const b=flightAxes(a);
      a.center=move(move(a.center,b.r,-dx*.003*a.distance),b.u,dy*.003*a.distance);
    }else{
      a.wantYaw-=dx*.004;a.wantTilt=clamp(a.wantTilt-dy*.004,-1.556,1.556);
    }
  }
  queueFlight();
}
function flyWheel(k){
  for(const a of Object.values(flight)){
    const forward=flightAxes(a).f;
    a.velocity=move(a.velocity,forward,clamp(Math.log(k)*8,-3,3)*a.distance);
  }
  queueFlight();
}
function flightKey(e){
  if(!ready()||e.altKey||e.metaKey||e.target.isContentEditable||['TEXTAREA','SELECT'].includes(e.target.tagName))return false;
  if(e.code==='KeyF'&&!e.ctrlKey||e.code==='Escape'&&flight){
    e.preventDefault();if(!e.repeat)flight?exitFlight():beginFlight();return true;
  }
  const action=keys[e.code];
  if(!action||!flight&&(!['forward','back','left','right'].includes(action)||e.ctrlKey))return false;
  e.preventDefault();beginFlight();
  if(!held.has(e.code)){held.add(e.code);queueFlight()}
  return true;
}
addEventListener('keyup',e=>{if(held.delete(e.code))queueFlight()});
addEventListener('blur',clearMovement);
document.addEventListener('visibilitychange',()=>{if(document.hidden)clearMovement()});
$('fly').onclick=()=>flight?exitFlight():beginFlight();
for(const b of flightButtons){
  b.oncontextmenu=e=>e.preventDefault();
  b.onpointerdown=e=>{
    e.preventDefault();b.setPointerCapture(e.pointerId);
    touchMoves.set(e.pointerId,b.dataset.move);queueFlight();
  };
  for(const ev of ['pointerup','pointercancel','lostpointercapture']){
    b.addEventListener(ev,e=>{if(touchMoves.delete(e.pointerId))queueFlight()});
  }
  b.onclick=e=>{
    if(e.detail!==0||!flight)return;
    touchMoves.set(b,b.dataset.move);queueFlight();
    setTimeout(()=>{touchMoves.delete(b);queueFlight()},190);
  };
}


openViewer().catch(e=>fail(e.message));
