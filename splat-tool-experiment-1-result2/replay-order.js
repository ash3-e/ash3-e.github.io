'use strict';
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
