'use strict';
// One worker per reconstruction. Keep position, conservative size and depth
// bins here, transferring each decoded color/covariance buffer to WebGL once.
const histogram=new Uint32Array(65536);
let count,centers,visible,bins,size=0;
async function decode({buffer,n,capacity}){
  if(!centers){
    count=capacity;
    centers=new Float32Array(count*4);
    visible=new Uint32Array(count);
    bins=new Uint16Array(count);
  }
  const bytes=new Uint8Array(await new Response(
    new Blob([buffer]).stream().pipeThrough(new DecompressionStream('deflate'))
  ).arrayBuffer());
  if(bytes.length!==n*52 || size+n>count)throw Error('Incomplete layer');
  const packed=new Float32Array(n*13),out=new Uint8Array(packed.buffer);
  for(let field=0;field<52;field++){
    for(let i=0,k=field*n;i<n;i++)out[i*52+field]=bytes[k++];
  }
  for(let i=0;i<n;i++){
    const k=i*13,j=(size+i)*4;
    centers[j]=packed[k];centers[j+1]=packed[k+1];centers[j+2]=packed[k+2];
    centers[j+3]=3.4*Math.sqrt(Math.max(0,packed[k+7]+packed[k+10]+packed[k+12]));
  }
  size+=n;
  postMessage({packed,n},[packed.buffer]);
}
function order({frame,buffer}){
  const {f,r,u,center,clip,ceiling,near,perspective,halfX,halfY,step,total,span}=frame;
  const indices=new Uint32Array(buffer||new ArrayBuffer(count*4));
  const a=centers;
  const [x,y,z]=center,[fx,fy,fz]=f,[rx,ry,rz]=r,[ux,uy,uz]=u,[cx,cy,cz]=ceiling;
  const gain=26000/span,origin=perspective?65535:32768,margin=span*.001;
  histogram.fill(0);
  let used=0;
  for(let i=0;i<total;i+=step){
    const j=i*4;
    if(clip!==null && a[j]*cx+a[j+1]*cy+a[j+2]*cz>clip)continue;
    const dx=a[j]-x,dy=a[j+1]-y,dz=a[j+2]-z;
    const d=dx*fx+dy*fy+dz*fz;
    if(perspective && d<near)continue;
    const extra=a[j+3]+margin,extent=perspective?d+extra:1;
    if(Math.abs(rx*dx+ry*dy+rz*dz)>halfX*extent+extra ||
       Math.abs(ux*dx+uy*dy+uz*dz)>halfY*extent+extra)continue;
    const b=Math.min(65535,Math.max(0,origin-Math.floor(d*gain)));
    visible[used]=i;bins[used++]=b;histogram[b]++;
  }
  let at=0;
  for(let k=0;k<65536;k++){const n=histogram[k];histogram[k]=at;at+=n}
  for(let i=0;i<used;i++)indices[histogram[bins[i]]++]=visible[i];
  postMessage({indices,used},[indices.buffer]);
}
onmessage=({data})=>{
  if(data.frame)order(data);
  else decode(data).catch(e=>postMessage({error:e.message}));
};
