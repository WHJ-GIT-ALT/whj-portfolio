import {relief} from './ocean-render.js?v=pelagic-1';

// Both places use the same extracts from the original brand manuals.
const artwork={
  beer:['beer-02',610,202,646,709,'#ff976e','#883a3a'],
  spark:['spark-09',1276,193,392,444,'#ffe7a9','#a67547'],
  future:['future-09',265,299,435,464,'#6de7f7','#145976']
};
const cache=new Map();
async function loadMark(work){
  if(matchMedia('(hover:none) and (pointer:coarse)').matches){
    const image=new Image();
    image.src='assets/identity/mobile/mark-'+work+'.png';
    try{await image.decode();return image}catch{}
  }
  return relief(artwork[work]);
}
export function brandMark(work){
  if(!cache.has(work))cache.set(work,loadMark(work));
  return cache.get(work);
}

// Use the relief's alpha silhouette on an integer grid for the directory.
export async function pixelMark(work){
  const source=await brandMark(work);
  const size=64;
  const icon=document.createElement('canvas');
  icon.width=icon.height=size;
  icon.setAttribute('aria-hidden','true');
  const ctx=icon.getContext('2d');
  const scale=54/Math.max(source.width,source.height);
  const w=source.width*scale,h=source.height*scale;
  ctx.imageSmoothingQuality='high';
  ctx.drawImage(source,(size-w)/2,(size-h)/2,w,h);
  const pixels=ctx.getImageData(0,0,size,size).data;
  ctx.clearRect(0,0,size,size);
  const colors={beer:['#ff935d','#ec6038'],spark:['#ffd061','#ed9a26'],future:['#60d9de','#1eacbf']};
  const [light,shade]=colors[work];
  const points=[];
  for(let i=0;i<size*size;i++){
    if(pixels[i*4+3]>=122)points.push([i%size,Math.floor(i/size)]);
  }
  for(const [x,y] of points){
    ctx.fillStyle='#132e26';
    ctx.fillRect(x-1,y-1,3,5);
  }
  for(const [x,y] of points){
    ctx.fillStyle=y>51-Math.floor(x/3)?shade:light;
    ctx.fillRect(x,y,1,1);
  }
  return icon;
}
