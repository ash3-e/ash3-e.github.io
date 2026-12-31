"use strict";
// Lossless planar bytes → the audit's xyz, DC color, opacity and symmetric covariance.
// Transfer complete records. Keep only xyz and bounds on the sorting thread.
const count = 1432066, buckets=65536;
const centers=new Float32Array(count*4), visible=new Uint32Array(count), bins=new Uint16Array(count);
const histogram=new Uint32Array(buckets);
let size=0;
async function decode({buffer,n,layer}){
  const bytes=new Uint8Array(await new Response(
    new Blob([buffer]).stream().pipeThrough(new DecompressionStream('deflate'))
  ).arrayBuffer());
  if(bytes.length!==n*52)throw Error('Incomplete model');
  const packed=new Float32Array(n*13);
  const out=new Uint8Array(packed.buffer);
  for(let field=0;field<52;field++){
    for(let i=0,k=field*n;i<n;i++)out[i*52+field]=bytes[k++];
  }
  if(size+n>count)throw Error('Model overflow');
  for(let i=0;i<n;i++){
    const k=i*13,j=(size+i)*4;
    centers[j]=packed[k];centers[j+1]=packed[k+1];centers[j+2]=packed[k+2];
    centers[j+3]=3.4*Math.sqrt(packed[k+7]+packed[k+10]+packed[k+12]);
  }
  size+=n;
  postMessage({packed,n,layer},[packed.buffer]);
}
function order({frame,buffer}){
  const {f,r,u,center,cut,eye,halfX,halfY,step,total}=frame;
  const indices=new Uint32Array(buffer||new ArrayBuffer(count*4));
  const a=centers;
  const [x,y,z]=center,[fx,fy,fz]=f,[rx,ry]=r,[ux,uy,uz]=u;
  histogram.fill(0);
  let used=0;
  for(let i=0;i<total;i+=step){
    const j=i*4;
    if(cut && a[j+2]>1.8)continue;
    const dx=a[j]-x,dy=a[j+1]-y,dz=a[j+2]-z;
    const d=dx*fx+dy*fy+dz*fz;
    if(d<=-eye)continue;
    const extra=a[j+3]+.06;
    if(Math.abs(rx*dx+ry*dy)>halfX+extra || Math.abs(ux*dx+uy*dy+uz*dz)>halfY+extra)continue;
    const b=Math.min(65535,Math.max(0,32768-Math.floor(d*2000)));
    visible[used]=i;bins[used++]=b;histogram[b]++;
  }
  let at=0;
  for(let k=0;k<buckets;k++){const n=histogram[k];histogram[k]=at;at+=n}
  for(let i=0;i<used;i++){
    indices[histogram[bins[i]]++]=visible[i];
  }
  postMessage({indices,used,frame},[indices.buffer]);
}
onmessage=({data})=>{
  if(data.frame) order(data);
  else decode(data).catch(e=>postMessage({error:e.message}));
};

