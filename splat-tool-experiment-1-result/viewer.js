'use strict';
const $=id=>document.getElementById(id);
const canvas=$('world'), presets=[...document.querySelectorAll('[data-view]')];
const layers=[[286414, 12542876, "5f8ec5ef8aa2804ba3f114295fe8df6914f9b9969737a0b0400aa0dda0c754eb"], [286413, 12544369, "42c4b5e756eb429875c8e19200f34487407ae46501d9d2f24288f3c25656b951"], [286413, 12543411, "4324c2bd60b8a29bde3f8c24b80525e1196c7bfa2086c18ad486841f1c41dc8e"], [286413, 12543920, "92cdab01f2de9bff987d41d294c5b9aa1db984d40362465c1dc8c79239429c01"], [286413, 12542942, "c8beba9cc5da8e480ce3c696e46d974c9083ca45691e16e226b206b19ca5e1fc"]];
const full=1432066, rad=Math.PI/180;
let gl,program,worker,total=0,loaded=0,busy=false,pending=false,reuse=null;
let camera,selected='room',reference=false,playing=false,previous=0,cut=true,broken=false;
let lastMotion=-500,defer,serial=0,fastStep=1,previousGPU=0;
const pointer=new Map(),pressed=(el,value)=>el.setAttribute('aria-pressed',String(value));
function basis(){
 const {yaw:y,tilt:t}=camera;
 const s=Math.sin(y),c=Math.cos(y),h=Math.cos(t),v=Math.sin(t);
 return {r:[c,-s,0],u:[s*v,c*v,h],f:[s*h,c*h,-v]};
}
function framing(){
 const w=innerWidth,h=innerHeight,small=h<=510;
 const maxW=w-(w>700?146:16),maxH=h-(small?95:w>700?188:195);

 let scale= Math.min(Math.max(100,maxH)/2/camera.span, maxW/2/camera.halfWidth);
 scale*=camera.zoom;
 const offset=(small?0: w>700?-8:2)/scale;
 const {r,u,f}=basis();
 return {f,r,u,cut,eye:camera.eye,halfX:w/2/scale,halfY:h/2/scale,scale,
    center:camera.at.map((v,j)=>v-u[j]*offset),total};
}
function choose(name){
 stop(); selected=name;
 const portrait=innerWidth<innerHeight;
 const room=name==='room',top=name==='ceiling';
 if(room||top){
  camera={scene:true,yaw:(top?0:portrait?9:76)*rad,tilt:(top?88:61)*rad,
    span:top?7.85:portrait?8:6.35,halfWidth:top?5.8875:portrait?5.25:8.25,
    at:top?[0,0,-.5]:[-.21,-.62,-.68],eye:20,zoom:1};
 }else{
  camera={scene:false,yaw:({minus:135,front:90,plus:45})[name]*rad,tilt:0,span:2.23,halfWidth:1.6725,
    at:[2.76,-1.095,-1.01],eye:1.5773195265667925-.045,zoom:1};
 }
 cut=room||top;
 updateUI(); requestDraw();
}
function updateUI(){
 pressed($('model'),!reference);pressed($('image'),reference);
 $('tools').hidden=$('play').hidden=$('cut').hidden=reference;
 $('still').hidden=!reference;canvas.hidden=reference;
 $('notice').hidden=reference || (total>0&&!broken);
 pressed($('cut'),cut);pressed($('play'),playing);
 $('play').setAttribute('aria-label',playing?'Pause orbit':'Start orbit');
 const names={room:'Full',ceiling:'Cutaway',minus:'−45°',front:'Front',plus:'+45°'};
 const cameraName={room:'Full overhead',ceiling:'Overhead cutaway',minus:'Rack C at −45°',front:'Rack C head on',plus:'Rack C at +45°'};
 for(const button of presets){
  const key=button.dataset.view;
  pressed(button,key===selected);
  button.textContent=reference?names[key]:({room:'Room',ceiling:'Top'}[key]||names[key]);
 }
 if(reference){
  $('plate').src=(selected==='room'?'full':selected)+'.webp';
  $('original').href=$('plate').src;
  $('plate').alt=cameraName[selected]+' graded render';
  $('count').textContent='Audit renders';
  $('hint').textContent=cameraName[selected]+'  ·  1086 × 1448';
 }else{
  $('count').textContent=total===full?'1,432,066 splats':(loaded?'Loading 3D · '+Math.round(loaded/62717518*100)+'%':'Opening model…');
  $('hint').textContent=matchMedia('(pointer:coarse)').matches||innerWidth<701?'Drag to orbit · Pinch to zoom · Two fingers to pan':'Drag to orbit · Scroll to zoom · Shift + drag to pan';
 }
}
function stop(){
 playing=false;previous=0;
}
function play(){
 if(reference||!total)return;
 playing=!playing;previous=0;previousGPU=0;requestDraw();
 if(playing)selected=''
 updateUI();
}
function mode(show){
 if(!show&&broken){location.reload();return}
 if(reference===show)return;
 stop(); reference=show;
 if(show){
  if(camera.scene)selected=cut?'ceiling':'room';
  if(!selected)selected='front';
  updateUI();
 }else if(selected==='room'){
  choose('ceiling');cut=false;updateUI();
 }else choose(selected);
}
function requestDraw(){
 if(!total||reference||broken)return;
 if(busy){pending=true;return}
 busy=true;pending=false;
 requestAnimationFrame(()=>{
  if(reference||broken){busy=false;return}
  const time=performance.now();
  if(playing){
   camera.yaw+=Math.min(130,previous?time-previous:0)*.00023;
   previous=time;
  }
  const moving=playing||time-lastMotion<140;
  if(time-lastMotion<140 && time-previousGPU>80 && previousGPU>lastMotion-200)fastStep=3;
  const frame=framing();
  frame.step=moving?fastStep:1;
  frame.serial=++serial;
  frame.ratio=Math.min(devicePixelRatio,Math.sqrt((moving?1100000:3800000)/(innerWidth*innerHeight)));
  frame.w=Math.round(innerWidth*frame.ratio);frame.h=Math.round(innerHeight*frame.ratio);
  worker.postMessage({frame,buffer:reuse},reuse?[reuse]:[]);reuse=null;
 });
}
function moved(){
 stop();selected='';lastMotion=performance.now();clearTimeout(defer);
 defer=setTimeout(requestDraw,160);
 updateUI();requestDraw();
}
function zoom(k){
 camera.zoom=Math.max(.23,Math.min(22,camera.zoom*k));
 moved();
}
function drag(dx,dy,pan){
 if(pan){
  const {r,u,scale}=framing();
  camera.at=camera.at.map((a,i)=>a+(u[i]*dy-r[i]*dx)/scale);
 }else{
  camera.yaw+=dx*.0055;
  camera.tilt=Math.max(-1.56,Math.min(1.569,camera.tilt+dy*.0055));
 }
 moved();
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
canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(-Math.sign(e.deltaY)*Math.min(.32,Math.abs(e.deltaY)*.0016)))},{passive:false});
addEventListener('keydown',e=>{
 if(reference||e.altKey||e.ctrlKey||e.metaKey||e.target.tagName==='BUTTON'&&e.key===' ')return;
 const fn={ArrowUp:()=>drag(0,-14,e.shiftKey),ArrowDown:()=>drag(0,14,e.shiftKey),ArrowLeft:()=>drag(-14,0,e.shiftKey),
  ArrowRight:()=>drag(14,0,e.shiftKey),'+':()=>zoom(1.2),'=':()=>zoom(1.2),'-':()=>zoom(1/1.2),h:()=>choose('room'),' ':play}[e.key];
 if(fn){e.preventDefault();fn()}
});
$('play').onclick=play;$('home').onclick=()=>choose('room');
$('image').onclick=()=>mode(true);$('model').onclick=()=>mode(false);
$('cut').onclick=()=>{cut=!cut;updateUI();requestDraw()};
$('zoomIn').onclick=()=>zoom(1.26);$('zoomOut').onclick=()=>zoom(1/1.26);
$('retry').onclick=()=>location.reload();
$('expand').hidden=!document.fullscreenEnabled;
$('expand').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{}};
for(const b of presets)b.onclick=()=>choose(b.dataset.view);
addEventListener('resize',()=>{if(selected==='room'&&!reference)choose('room');else requestDraw()});
document.addEventListener('visibilitychange',()=>{if(document.hidden){stop();updateUI()}});
function fail(message){
 if(broken)return;
 broken=true;worker?.terminate();stop();updateUI();
 $('progress').hidden=true;$('retry').hidden=false;
 $('message').textContent=message+' Try Renders for the five audit views.';
}
canvas.addEventListener('webglcontextlost',()=>fail('The 3D graphics context closed.'));
function setup(){
 gl=canvas.getContext('webgl2',{depth:false,antialias:false,alpha:true,premultipliedAlpha:true});
 if(!gl)throw Error('WebGL 2 unavailable');
 program=gl.createProgram();
 for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
  const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);
  if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
  gl.attachShader(program,shader);
 }
 gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 gl.useProgram(program);
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
 gl.bufferData(gl.ARRAY_BUFFER,full*52,gl.STATIC_DRAW);
 for(const [i,n,offset] of [[0,3,0],[1,4,12],[2,3,28],[3,3,40]]){
  gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,52,offset);
 }
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
 gl.uniform1f(gl.getUniformLocation(program,'pointLimit'),Math.min(512,gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE)[1]));
 gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
}
function render({frame:p,indices,used}){
 const start=performance.now();
 if(canvas.width!==p.w||canvas.height!==p.h){canvas.width=p.w;canvas.height=p.h}
 gl.viewport(0,0,p.w,p.h);gl.clear(gl.COLOR_BUFFER_BIT);
 const uniform=n=>gl.getUniformLocation(program,n);
 gl.uniform3fv(uniform('right'),p.r);gl.uniform3fv(uniform('up'),p.u);
 gl.uniform3fv(uniform('at'),p.center);gl.uniform2f(uniform('size'),p.w,p.h);
 gl.uniform1f(uniform('scale'),p.scale*p.ratio);
 gl.uniform1f(uniform('sampleStep'),p.step);
 gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices.subarray(0,used),gl.STREAM_DRAW);
 gl.drawElements(gl.POINTS,used,gl.UNSIGNED_INT,0);
 const err=gl.getError();if(err!==gl.NO_ERROR)throw Error('WebGL '+err);
 if(previousGPU&&playing)fastStep=start-previousGPU>75?3:fastStep;
 previousGPU=start;
 canvas.dataset.frame=p.serial;canvas.dataset.loaded=p.total;canvas.dataset.drawn=used;canvas.dataset.step=p.step;
}
async function load(){
 if(!window.DecompressionStream)throw Error('Modern browser required');
 setup();
 worker=new Worker('depth.js');
 let finish;
 worker.onerror=()=>fail('The model worker stopped.');
 worker.onmessage=({data})=>{
  if(data.error){fail('Model data could not be decoded.');return}
  if(data.packed){
   gl.bufferSubData(gl.ARRAY_BUFFER,total*52,data.packed);
   total+=data.n;finish();requestDraw();return;
  }
  if(!reference&&!broken){
    try{render(data);if($('notice').hidden===false||$('count').textContent.startsWith('Loading'))updateUI()}catch(e){fail('Could not draw this model.');return}
  }
  reuse=data.indices.buffer;busy=false;if(playing||pending)requestDraw();
 };
 async function fetchOne(i){
  const resp=await fetch('g'+i+'.bin');
  if(!resp.ok)throw Error('Layer download');
  const view=new Uint8Array(layers[i][1]), reader=resp.body.getReader();
  let offset=0;
  for(;;){
   const {done,value}=await reader.read();if(done)break;
   view.set(value,offset);offset+=value.length;
   const pct=Math.round((loaded+offset)/62717518*100);
   if(!reference)$('count').textContent='Loading 3D · '+Math.min(99,pct)+'%';
   $('progress').firstElementChild.style.width=Math.max(4,pct)+'%';
  }
  if(offset!==view.length)throw Error('Incomplete layer');
  const body=view.buffer;
  const sum=new Uint8Array(await crypto.subtle.digest('SHA-256',body));
  if(layers[i][1]!==body.byteLength||Array.from(sum,b=>b.toString(16).padStart(2,'0')).join('')!==layers[i][2])throw Error('Layer integrity');
  return body;
 }
 let next=fetchOne(0);
 for(let i=0;i<layers.length;i++){
  const buffer=await next;
  if(broken)return;
  if(i+1<layers.length){next=fetchOne(i+1);next.catch(()=>{});}
  loaded+=buffer.byteLength;

  await new Promise(resolve=>{
   finish=resolve;
   worker.postMessage({buffer,n:layers[i][0],layer:i},[buffer]);
  });
 }
}

const vertex=`#version 300 es
precision highp float;
precision highp int;
layout(location=0) in vec3 xyz;
layout(location=1) in vec4 tint;
layout(location=2) in vec3 a;
layout(location=3) in vec3 b;
uniform float pointLimit;
uniform vec3 at,right,up;
uniform vec2 size;
uniform float scale,sampleStep;
flat out vec4 rgba;
flat out vec3 conic;
void main(){
 vec3 delta=xyz-at;
 vec2 pixel=scale*vec2(dot(right,delta),dot(up,delta));
 mat3 cov=mat3(a.x,a.y,a.z,a.y,b.x,b.y,a.z,b.y,b.z);
 vec3 cr=cov*right, cu=cov*up;
 float ss=scale*scale;
 float xx=ss*dot(right,cr)+0.3,yy=ss*dot(up,cu)+0.3,xy=ss*dot(up,cr);
 float alpha=tint.a;
 if(sampleStep>1.){
   alpha=1.-pow(1.-alpha,1.+.55*(sampleStep-1.));
   float k=1.+.28*(sampleStep-1.);
   xx*=k;yy*=k;xy*=k;
 }
 float edge=sqrt(clamp(2.*log(255.*alpha),.01,11.1));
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
choose('room');
load().catch(e=>{console.warn(String(e));fail('Could not load interactive 3D.')});
