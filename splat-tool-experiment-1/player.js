"use strict";

// Back-to-front depth order depends on the view direction alone. Reuse the
// transferred index buffer and avoid per-frame work while the view is fixed.
if (typeof document === 'undefined') {
  let xyz, bins, order, n;
  const histogram = new Uint32Array(4096);
  self.onmessage = ({data:{points,axis,indices}}) => {
    if (points) {
      const src = new Float32Array(points);
      n = src.length/5;
      xyz = new Float32Array(n*3);
      bins = new Uint16Array(n);
      order = new Uint32Array(n);
      for (let i=0,j=0; i<src.length; i+=5) {
        xyz[j++]=src[i]; xyz[j++]=src[i+1]; xyz[j++]=src[i+2];
      }
    } else order = new Uint32Array(indices);
    histogram.fill(0);
    const [x,y,z]=axis;
    let lo=Infinity,hi=-Infinity;
    for (let i=0;i<xyz.length;i+=3) {
      const d=xyz[i]*x+xyz[i+1]*y+xyz[i+2]*z;
      if (d<lo) lo=d;
      if (d>hi) hi=d;
    }
    const f=4095/Math.max(1e-9,hi-lo);
    for (let i=0,j=0;i<n;i++,j+=3) {
      const b=(f*(hi-(xyz[j]*x+xyz[j+1]*y+xyz[j+2]*z)))|0;
      bins[i]=b; histogram[b]++;
    }
    for (let i=0,total=0;i<histogram.length;i++) {
      const count=histogram[i]; histogram[i]=total; total+=count;
    }
    for (let i=0;i<n;i++) order[histogram[bins[i]]++]=i;
    self.postMessage(order.buffer,[order.buffer]);
  };
} else {
  const $=id=>document.getElementById(id);
  const scene=$('scene'), overlay=$('path'), pen=overlay.getContext('2d');
  const route=$('route'), trailPen=route.getContext('2d');
  const controls=document.querySelector('.tools'), bar=document.querySelector('.bottom');
  let failed=false;
  function error(text) {
    failed=true;
    $('status').hidden=false; $('status').classList.add('error');
    $('message').textContent=text; $('spinner').hidden=true; $('retry').hidden=false;
    $('count').textContent='Replay unavailable';
    controls.hidden=bar.hidden=$('home').hidden=$('legend').hidden=true;
  }
  $('retry').onclick=()=>location.reload();
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u];
  const move=(a,b,f)=>[a[0]+b[0]*f,a[1]+b[1]*f,a[2]+b[2]*f];
  const unit=a=>{const l=Math.hypot(...a)||1;return a.map(x=>x/l)};
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const time=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
  const pressed=(id,b)=>$(id).setAttribute('aria-pressed',String(b));
  const down=[0,1,0];
  function basis(yaw,tilt) {
    const c=Math.cos(tilt), z=[c*Math.sin(yaw),Math.sin(tilt),c*Math.cos(yaw)];
    const x=unit(cross(down,z));
    return [x,cross(z,x),z];
  }
  async function get(file,kind) {
    const response=await fetch(file);
    if (!response.ok) throw new Error(file);
    return response[kind]();
  }
  function program(gl) {
    const p=gl.createProgram();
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
  async function open() {
    // WebKit can omit the transparent WebGL layer under the path overlay.
    // Copy only on actual cloud changes, never on path-only playback frames.
    const useCopy=navigator.vendor==='Apple Computer, Inc.';
    const surface=useCopy?document.createElement('canvas'):scene;
    const copy=useCopy?scene.getContext('2d'):null;
    surface.addEventListener('webglcontextlost',()=>error('The graphics connection was lost. Reload the scan to continue.'));
    const gl=surface.getContext('webgl2',{antialias:false,depth:false,alpha:true,premultipliedAlpha:true});
    if(!gl) return error('3D replay needs WebGL 2. Try a browser with hardware acceleration enabled.');
    const u=program(gl);
    const [meta,buffer]=await Promise.all([get('path.json','json'),get('cloud.bin','arrayBuffer')]);
    const {poses,duration,fov}=meta, n=buffer.byteLength/20;
    if (!Number.isInteger(n)||!n||!Array.isArray(poses)||!poses.length||!(duration>0)||!(fov>0&&fov<170)||
        poses.some((p,i)=>p.length<13||!p.slice(0,13).every(Number.isFinite)||(i&&p[0]<poses[i-1][0]))) throw new Error('Scan data');
    const tang=Math.tan(fov*Math.PI/360);
    const b=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,b); gl.bufferData(gl.ARRAY_BUFFER,buffer,gl.STATIC_DRAW);
    gl.vertexAttribPointer(0,4,gl.FLOAT,false,20,0); gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(1,4,gl.UNSIGNED_BYTE,true,20,16); gl.enableVertexAttribArray(1);
    const element=gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,element);
    let births, buildFailed=false, sightFailed=false;
    const [reveals,directions]=await Promise.all([
      meta.build?get('birth.bin','arrayBuffer').catch(()=>null):null,
      meta.sight?get('sight.bin','arrayBuffer').catch(()=>null):null
    ]);
    if(meta.sight){
      if(directions?.byteLength===3*n){
        gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER,new Int8Array(directions),gl.STATIC_DRAW);
        gl.vertexAttribPointer(3,3,gl.BYTE,true,3,0);gl.enableVertexAttribArray(3);
      }else sightFailed=true;
    }
    if (meta.build) {
      try {
        births=new Uint16Array(reveals);
        if (births.length!==n) throw new Error('Births');
        gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER,births,gl.STATIC_DRAW);
        gl.vertexAttribPointer(2,1,gl.UNSIGNED_SHORT,false,2,0); gl.enableVertexAttribArray(2);
        births.sort();
        $('build').hidden=false;
      } catch { births=null; buildFailed=true; }
    }
    const points=new Float32Array(buffer),sample=[];
    for (let i=0;i<n;i+=Math.ceil(n/7500)) sample.push([points[i*5],points[i*5+1],points[i*5+2]]);
    const quant=(values,p)=>values[Math.floor((values.length-1)*p)];
    const sorted=a=>a.sort((m,n)=>m-n);
    const ranges=[0,1,2].map(i=>sorted(sample.map(a=>a[i])));
    const middle=ranges.map(a=>(quant(a,.02)+quant(a,.98))/2);
    const span=Math.max(.001,...ranges.map(a=>quant(a,.98)-quant(a,.02)));
    let xx=0,xz=0,zz=0;
    for(const p of sample){
      const x=p[0]-middle[0],z=p[2]-middle[2];
      xx+=x*x;zz+=z*z;xz+=x*z;
    }
    const major=.5*Math.atan2(2*xz,zz-xx);
    let yaw,tilt,target,dist,homeDist,cam,w,h,dpr;
    let atHome=true,follow=false,trail=true,build=false,playing=false,t=0,speed=1;
    let frame=0,last=0,dirty=true,sortBusy=false,sortedAxis,indices,ready=false,drawnBirth=-1;
    let trailView='',trailIndex=-1;
    const worker=new Worker(new URL('player.js',document.baseURI));
    const tracking=poses.some(p=>Number.isFinite(p[13]));
    const tones=Array.from({length:21},(_,i)=>{
      const a=[255,134,152],b=[255,202,132],c=[113,239,191];
      const start=i<10?a:b,end=i<10?b:c;
      return 'rgb('+start.map((x,j)=>Math.round(x+(end[j]-x)*(i<10?i:i-10)/10)).join(',')+')';
    });
    if(tracking){
      $('trail').title='Local tracking · rough to clean';
      $('trail').setAttribute('aria-describedby','legend');
    }
    worker.onerror=()=>error('The 3D renderer could not start. Try reloading this page.');
    worker.onmessage=({data})=>{
      indices=data; sortBusy=false;
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(data),gl.DYNAMIC_DRAW);
      if(!ready){
        ready=true; $('status').hidden=true; controls.hidden=bar.hidden=$('home').hidden=false;
        size(); hint();
      }
      redraw();
    };
    function requestOrder(axis){
      if(sortBusy||sortedAxis&&dot(axis,sortedAxis)>.99994) return;
      sortBusy=true; sortedAxis=axis;
      if (!ready) worker.postMessage({points:buffer,axis},[buffer]);
      else worker.postMessage({indices,axis},[indices]);
    }
    function home(){
      atHome=true; follow=false;
      yaw=major+(w/h>1.06?4.35:.05);
      tilt=w/h>1.06?.64:.95;
      const [x,y,z]=basis(yaw,tilt);
      const framing=sample.concat(poses.filter((_,i)=>i%Math.ceil(poses.length/650)===0).map(p=>p.slice(1,4)));
      const projected=[x,y,z].map(axis=>sorted(framing.map(p=>dot(move(p,middle,-1),axis))));
      const offset=projected.map(a=>(quant(a,.01)+quant(a,.99))*.5);
      target=move(move(middle,x,offset[0]),y,offset[1]);
      const px=externalFocal();
      const usableH=Math.max(h*.48,h-(h<461?115:215));
      // Center the robust perspective footprint, so a near wall does not
      // push the room under the transport on narrow displays.
      for(let pass=0;pass<3;pass++){
        const coords=framing.map(p=>{
          const rel=move(p,target,-1);
          return [dot(rel,x),dot(rel,y),dot(rel,z)];
        });
        const req=coords.map(([a,b,c])=>Math.max(Math.abs(a)*px/(w*.45),Math.abs(b)*px/(usableH*.49))-c);
        dist=homeDist=Math.max(.2*span,1.14*quant(sorted(req),.994));
        if(pass<2){
          for (const [i,axis] of [x,y].entries()){
            const a=sorted(coords.map(q=>q[i]*dist/Math.max(q[2]+dist,.001*span)));
            target=move(target,axis,.33*(quant(a,.006)+quant(a,.994)));
          }
        }
      }
      if(h>530)target=move(target,y,(w/h>1.06?.032:-.01)*h*dist/px);
      if(ready)hint();
      redraw();
    }
    function size(){
      w=scene.clientWidth;h=scene.clientHeight;
      dpr=Math.min(window.devicePixelRatio||1,2,Math.sqrt((useCopy?1800000:2900000)/(w*h)));
      for(const c of [scene,overlay,route]){
        c.width=Math.round(w*dpr); c.height=Math.round(h*dpr);
      }
      if(useCopy){surface.width=scene.width;surface.height=scene.height}
      trailView='';trailPen.setTransform(dpr,0,0,dpr,0,0);
      pen.setTransform(dpr,0,0,dpr,0,0);
      gl.viewport(0,0,scene.width,scene.height);
      if(atHome)home();
      else redraw();
    }
    const externalFocal=()=>h*1.13;
    function current(){
      let lo=0,hi=poses.length-1;
      while(lo<hi){const j=(lo+hi+1)>>1;if(poses[j][0]<=t)lo=j;else hi=j-1}
      const a=poses[lo],b=poses[Math.min(lo+1,poses.length-1)],dt=b[0]-a[0];
      const f=dt>0&&dt<.85?clamp((t-a[0])/dt,0,1):0;
      const v=i=>a[i]+(b[i]-a[i])*f;
      // Camera-to-world matrix is stored by row. Interpolate its axes and
      // re-orthogonalize to preserve the viewing cone between samples.
      const z=unit([v(6),v(9),v(12)]),x=unit(cross([v(5),v(8),v(11)],z));
      return {pos:[v(1),v(2),v(3)],axes:[x,cross(z,x),z],idx:lo};
    }
    function drawCloud(eye,axes,px){
      requestOrder(axes[2]);
      if (!ready) return;
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform3fv(u.eye,eye); gl.uniformMatrix3fv(u.pose,false,axes.flat());
      gl.uniform2f(u.scale,2*px/w,-2*px/h); gl.uniform1f(u.px,px*dpr);
      drawnBirth=build?Math.floor(t*10):65536;
      if(build&&t===duration)drawnBirth=65536;
      gl.uniform1f(u.shown,drawnBirth);
      gl.uniform1f(u.followTime,follow&&births?t:-1);
      gl.uniform1f(u.nearClip,span*.003);
      gl.uniform1f(u.minPx,1.45*dpr); gl.uniform1f(u.maxPx,(follow?43:52)*dpr);
      gl.drawElements(gl.POINTS,n,gl.UNSIGNED_INT,0);
      if(copy){copy.globalCompositeOperation='copy';copy.drawImage(surface,0,0)}
    }
    function drawPath(eye,axes,px){
      pen.clearRect(0,0,w,h);
      if(follow) return;
      function project(x,y,z){
        const delta=[x-eye[0],y-eye[1],z-eye[2]];
        const d=dot(delta,axes[2]); if(d<span*.006)return null;
        return [w*.5+dot(delta,axes[0])*px/d,h*.5+dot(delta,axes[1])*px/d];
      }
      const center=project(...cam.pos);
      pen.lineJoin='round';pen.lineCap='round';
      if(trail){
        // The route has thousands of samples. Update its own layer only when
        // the camera view changes or the playhead reaches another sample.
        const view=[...eye,...axes[2],px].join(',');
        if(view!==trailView||cam.idx!==trailIndex){
          paintTrail(view===trailView&&cam.idx>trailIndex&&cam.idx-trailIndex<32);
          trailView=view;trailIndex=cam.idx;
        }
      }
      function paintTrail(advance){
        const pen=trailPen;
        pen.lineJoin='round';pen.lineCap='round';
        if(!advance)pen.clearRect(0,0,w,h);
        const outline=new Path2D(),groups=[new Map(),new Map()];
        let prior=null;
        function segment(a,b,bucket,done){
          let path=groups[done].get(bucket);
          if(!path)groups[done].set(bucket,path=new Path2D());
          path.moveTo(...a); path.lineTo(...b);
        }
        for(let i=advance?trailIndex:0;i<(advance?cam.idx+1:poses.length);i++){
          const p=poses[i],xy=project(p[1],p[2],p[3]);
          if(prior&&xy&&p[0]-poses[i-1][0]<.85){
            outline.moveTo(...prior);outline.lineTo(...xy);
            const score=.5*(p[13]+poses[i-1][13]);
            const bucket=Number.isFinite(score)?Math.round(clamp(score,0,1)*20):-1;
            segment(prior,xy,bucket,Number(i<=cam.idx));
          }
          prior=xy;
        }
        if(!advance){pen.strokeStyle='#130a286d';pen.lineWidth=3.5;pen.stroke(outline)}
        for(const [done,paths] of groups.entries()){
          pen.globalAlpha=advance?.39:done?.77:.56;pen.lineWidth=done?2.05:1.6;
          for(const [bucket,path] of paths){
            pen.strokeStyle=tones[bucket]||'#d3b6ff';pen.stroke(path);
          }
        }
        pen.globalAlpha=1;
      }
      if(!center)return;
      const [x,y,z]=cam.axes;
      const reach=span*.045;
      const end=move(cam.pos,z,reach);
      const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>project(...move(move(end,x,a*reach*tang),y,b*reach*tang*16/9)));
      if(corners.every(Boolean)){
        pen.beginPath(); corners.forEach(q=>pen.lineTo(...q));pen.closePath();
        pen.fillStyle='#bea4ff26';pen.fill();
        for(const c of corners){pen.moveTo(...center);pen.lineTo(...c)}
        pen.strokeStyle='#3c226bca';pen.lineWidth=2.6;pen.stroke();
        pen.strokeStyle='#e7dcff';pen.lineWidth=1.15;pen.stroke();
      }
      const g=pen.createRadialGradient(...center,1,...center,22);
      g.addColorStop(0,'#ffffff');g.addColorStop(.24,'#d6adff');g.addColorStop(.46,'#ad78ff7e');g.addColorStop(1,'#9e5cf800');
      pen.fillStyle=g;pen.fillRect(center[0]-22,center[1]-22,44,44);
      pen.beginPath();pen.arc(...center,4.5,0,2*Math.PI);pen.fillStyle='#fff';pen.fill();
    }
    function hint(){
      pressed('build',build); pressed('trail',trail); pressed('follow',follow);
      $('trail').disabled=follow;
      route.hidden=!trail||follow;
      $('legend').hidden=!tracking||!trail||follow;
      $('guide').textContent=buildFailed?'Build timing unavailable · Full scan shown':
        sightFailed?'Viewing directions unavailable · All sides shown':
        follow?'Camera view · Drag to return to orbit':
        build?'Building the scan · Drag the timeline to explore':
        matchMedia('(pointer: coarse)').matches?'Drag to orbit · Pinch to zoom · Two fingers to pan':
        'Drag to orbit · Scroll to zoom · Right-drag to pan';
      $('guide').style.opacity='1';
    }
    function seek(t0){t=clamp(t0,0,duration);redraw(build||follow)}
    function play(active){
      if(active&&t>=duration)t=0;
      playing=active;last=performance.now();
      const verb=playing?'Pause':'Play';
      $('play').classList.toggle('playing',playing);
      $('play').title=verb+' (Space)';$('play').setAttribute('aria-label',verb);
      redraw(build||follow);
    }
    function draw(now){
      frame=0;
      if(failed)return;
      if(playing&&ready){
        t=Math.min(duration,t+Math.max(0,now-last)*.001*speed);last=now;
        if(t>=duration)play(false);
      }
      cam=current();
      const axes=follow?cam.axes:basis(yaw,tilt);
      const eye=follow?cam.pos:move(target,axes[2],-dist);
      const px=follow?w/(2*tang):externalFocal();
      if(dirty||follow||(build&&drawnBirth!==(t===duration?65536:Math.floor(t*10)))){
        drawCloud(eye,axes,px);dirty=false;
      }
      if(!ready)return;
      drawPath(eye,axes,px);
      $('clock').textContent=time(t);
      $('time').value=t;
      $('time').setAttribute('aria-valuetext',time(t)+' of '+time(duration));
      $('time').parentElement.style.setProperty('--filled',100*t/duration+'%');
      let visible=n;
      if(build){
        let a=0,b=n;
        while(a<b){const m=(a+b)>>1;if(births[m]<=drawnBirth)a=m+1;else b=m}
        visible=a;
      }
      const count=visible.toLocaleString('en-US')+' points';
      if($('count').textContent!==count)$('count').textContent=count;
      if(playing)redraw(false);
    }
    function redraw(reset=true){if(reset)dirty=true;if(!frame)frame=requestAnimationFrame(draw)}
    $('duration').textContent=time(duration); $('time').max=duration;
    $('time').oninput=()=>{
      const desired=Number($('time').value);
      seek(desired>=duration-.01?duration:desired);
    };
    let resume=false;
    $('time').onpointerdown=()=>{resume=playing;if(resume)play(false)};
    function finishScrub(){if(resume){resume=false;if(t<duration)play(true)}}
    window.addEventListener('pointerup',finishScrub);
    window.addEventListener('pointercancel',finishScrub);
    $('play').onclick=()=>play(!playing);
    $('speed').onclick=()=>{
      const steps=[.5,1,2,4];speed=steps[(steps.indexOf(speed)+1)%steps.length];
      $('speed').textContent=speed+'×';$('speed').setAttribute('aria-label','Playback speed, '+speed+' times');
    };
    $('trail').onclick=()=>{trail=!trail;hint();redraw(false)};
    $('build').onclick=()=>{build=!build;hint();if(build&&(t===0||t>=duration))play(true);redraw()};
    $('follow').onclick=()=>{follow=!follow;atHome=false;hint();redraw()};
    $('home').onclick=home;
    function free(){
      if(follow){follow=false;hint()}
      atHome=false;$('guide').style.opacity='0';
    }
    function pan(dx,dy){
      const [x,y]=basis(yaw,tilt), k=dist/externalFocal();
      target=move(move(target,x,-dx*k),y,-dy*k);
    }
    function rotate(dx,dy){yaw+=dx*.006;tilt=clamp(tilt+dy*.006,-1.54,1.54)}
    function zoom(factor){dist=clamp(dist*factor,span*.018,homeDist*7)}
    const contacts=new Map();
    function pair(){
      const [a,b]=contacts.values();
      return [(a.x+b.x)*.5,(a.y+b.y)*.5,Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))];
    }
    scene.oncontextmenu=e=>e.preventDefault();
    scene.onpointerdown=e=>{
      if(!ready||contacts.size>=2)return;
      scene.setPointerCapture(e.pointerId);
      contacts.set(e.pointerId,{x:e.clientX,y:e.clientY,pan:e.button!==0||e.shiftKey});
    };
    scene.onpointermove=e=>{
      const p=contacts.get(e.pointerId);if(!p)return;
      const old=contacts.size===2?pair():null,dx=e.clientX-p.x,dy=e.clientY-p.y;
      p.x=e.clientX;p.y=e.clientY;
      if(!dx&&!dy)return;
      free();
      if(old){const curr=pair();zoom(old[2]/curr[2]);pan(curr[0]-old[0],curr[1]-old[1])}
      else if(p.pan||e.shiftKey)pan(dx,dy);
      else rotate(dx,dy);
      redraw();
    };
    scene.onlostpointercapture=scene.onpointerup=scene.onpointercancel=e=>contacts.delete(e.pointerId);
    scene.addEventListener('wheel',e=>{
      if(!ready)return;
      e.preventDefault();free();zoom(Math.exp(clamp(e.deltaY*(e.deltaMode?18:1)*.0012,-.5,.5)));redraw();
    },{passive:false});
    window.addEventListener('keydown',e=>{
      if(!ready||e.metaKey||e.altKey||e.ctrlKey)return;
      if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();play(!playing);return}
      if(e.key==='h'||e.key==='H'||e.key==='Escape'){home();return}
      if(e.target===$('time'))return;
      if(e.key==='+'||e.key==='='||e.key==='-'){free();zoom(e.key==='-'?1.15:1/1.15);redraw();return}
      const key={ArrowLeft:[-25,0],ArrowRight:[25,0],ArrowUp:[0,-25],ArrowDown:[0,25]}[e.key];
      if(key){e.preventDefault();free();if(e.shiftKey)pan(...key);else rotate(...key);redraw()}
    });
    document.addEventListener('visibilitychange',()=>{if(document.hidden){resume=false;if(playing)play(false)}});
    window.addEventListener('resize',size);
    size();
  }
  open().catch(()=>error('The scan could not load. Check your connection and try again.'));
}
