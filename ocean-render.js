// Every coordinate for the medusae is measured relative to the bell radius.
export const {sin,cos,PI,pow,abs,min,max,sqrt,exp} = Math;
export const tau = PI*2;
export const sat = x=>max(0,min(1,x));
export const smooth = (a,b,x)=>{const t=sat((x-a)/(b-a));return t*t*(3-2*t)};
export function random(seed) {
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}
export function sheet(w,h) {
  const canvas = typeof document==='undefined' ? new OffscreenCanvas(1,1) : document.createElement('canvas');
  canvas.width = Math.ceil(w); canvas.height = Math.ceil(h);
  return canvas.getContext('2d');
}
const tint=(rgb,a)=>'rgba('+rgb+','+sat(a)+')';
export function pool(c,x,y,w,h,rgb,strength) {
  c.save();
  c.translate(x,y);c.scale(w,h);
  const glow=c.createRadialGradient(0,0,0,0,0,1);
  glow.addColorStop(0,tint(rgb,strength));
  glow.addColorStop(.38,tint(rgb,strength*.49));
  glow.addColorStop(1,tint(rgb,0));
  c.fillStyle=glow;c.fillRect(-1,-1,2,2);
  c.restore();
}

const palettes=[
  ['50,163,236','176,239,255','35,86,164'],
  ['116,141,240','208,219,255','74,68,163'],
  ['40,189,194','175,250,241','16,99,160'],
  ['160,125,211','233,210,255','78,66,147']
];

// A track spans the entire water column. Its ends are hidden in the
// deep haze and above the surface, independent of the camera position.
export function jellyPose(j,w,h,time,column){
  const r=j.size*min(w*.94,h*1.05,960);
  const t=time*(.94+.09*sin(j.phase));
  const beat=2.03*t+j.phase;
  const age=j.y+time*j.speed;
  const p=age-Math.floor(age);
  const distance=(column+5*r)*p*(.34+.66*p);
  const altitude=distance+.035*r*sin(beat);
  const visibility=smooth(.018*h+1.7*r,.16*h+2.7*r,altitude);
  const sway=.75*sin(.325*t+j.phase)+.25*sin(.63*t+j.phase);
  const x=w*(.055+.89*j.x)+sway*min(w*.028,2.6*r);
  return {r,x,altitude,t,visibility,heading:j.lean*.48+.17*cos(.325*t+j.phase)};
}

export function jelly(c,j,t,r,heading) {
  const [ink,pearl,indigo]=palettes[j.tone];
  const beat=2.03*t+j.phase;
  const pulse=sin(beat-.36*cos(beat));
  const detail=r>(j.mobile?19:10);
  c.scale(r,r);
  c.rotate(heading);
  c.lineCap='round';
  pool(c,0,-.2,2.22,2.06,ink,.105);
  pool(c,0,.06,1.32,1.37,indigo,.11);
  const radius=.925-.12*pulse;
  const rise=.85+.09*pulse+.09*sin(j.phase);
  // Fine marginal tentacles trail the contraction with a travelling bend.
  const threads=j.mobile?(detail?11:6):(detail?19:9);
  const wash=c.createLinearGradient(0,0,0,3.6);
  wash.addColorStop(0,tint(pearl,.55));
  wash.addColorStop(.36,tint(ink,.46));
  wash.addColorStop(1,tint(ink,0));
  c.strokeStyle=wash;
  for(let k=0;k<threads;k++){
    const u=sin(PI*(k/(threads-1)-.5));
    const a=beat*.68+1.67*k;
    const len=(1.95+.77*sin(k*4.1+j.phase)+.78*(1-abs(u)))*(1-.05*sin(beat-.8));
    c.beginPath();
    const samples=j.mobile?8:14;
    for(let n=0;n<=samples;n++){
      const v=n/samples,y=v*len;
      const x=u*(radius*(1-v)+.58*v)+v*(.16*sin(a-3.9*y)+.35*sin(beat*.54-1.65*y+j.phase));
      if(n)c.lineTo(x,y);else c.moveTo(x,y);
    }
    c.lineWidth=(.28+.26*cos(k*1.8)**2)/r+.004;c.stroke();
  }
  // Four folded oral arms, thin translucent tissue with ruffled edges.
  for(let k=0;k<4;k++){
    const phase=k*1.9+j.phase;
    const len=1.57+.46*sin(phase)+.15*sin(beat-.6);
    c.beginPath();
    for(const side of [-1,1]){
      const steps=j.mobile?(detail?19:10):(detail?35:16);
      for(let n=0;n<=steps;n++){
        const u=side<0?n/steps:1-n/steps,y=len*u;
        const center=(k-1.5)*(.18+.07*u)+.14*u*sin(beat-4*y+phase)+.08*sin(beat*.6-3*y);
        const fold=.105*(1-u**3)*(.94+.45*sin(phase+22*y-beat)+.22*cos(37*y+side));
        c.lineTo(center+side*fold,y-.12);
      }
    }
    c.closePath();c.fillStyle=tint(ink,.13);c.fill();
    c.lineWidth=.012+.27/r;c.strokeStyle=tint(pearl,.35);c.stroke();
  }

  c.scale(radius,rise);
  // A transparent bell with a visible rear lip and radiating canals.
  c.beginPath();c.ellipse(0,0,1,.185,0,0,tau);
  c.fillStyle=tint(ink,.14);c.fill();c.lineWidth=.015+.3/r;
  c.strokeStyle=tint(pearl,.48);c.stroke();
  const bell=c.createRadialGradient(0,.02,.16,0,.02,1.08);
  bell.addColorStop(0,tint(indigo,.23));
  bell.addColorStop(.6,tint(ink,.24));
  bell.addColorStop(.88,tint(ink,.49));
  bell.addColorStop(.967,tint(pearl,.62));
  bell.addColorStop(1,tint(ink,.39));
  c.beginPath();c.moveTo(-1,0);
  c.bezierCurveTo(-1,-.65,-.6,-1,0,-1);
  c.bezierCurveTo(.6,-1,1,-.65,1,0);
  for(let i=1;i<=48;i++){
    const a=i*PI/48;
    c.lineTo(cos(a),.18*sin(a)+.024*sin(a*32));
  }
  c.closePath();c.fillStyle=bell;c.fill();
  c.lineWidth=.017+.35/r;c.strokeStyle=tint(pearl,.78);c.stroke();
  for(let k=-6;k<=6;k++){
    const u=sin(k*.233);
    c.beginPath();c.moveTo(.15*u,-.94);
    c.bezierCurveTo(u*.65,-.82,u*.98,-.42,u,.16*sqrt(1-u*u));
    c.lineWidth=.008+.24/r;c.strokeStyle=tint(pearl,.32);c.stroke();
  }
  for(let k=0;k<4;k++){
    const a=k*PI/2+j.phase+t*.065;
    c.beginPath();c.ellipse(.36*cos(a),-.39+.15*sin(a),.156,.112,.33*cos(a),.24,5.46);
    c.strokeStyle=tint(pearl,.44);c.lineWidth=.04;c.stroke();
  }
  if(detail){
    c.fillStyle=tint(pearl,.67);
    for(let k=0;k<52;k++){
      const a=PI*k/51;
      c.beginPath();c.arc(.99*cos(a),.163*sin(a)+.019*sin(32*a),.009+.01*sin(2.4*k)**2,0,tau);c.fill();
    }
  }
}

// Cached sand with perspective-compressed ridges, fine grain, and three pools of light.
export function makeBed(width,height) {
  const w=min(2200,Math.ceil(width*1.35)),h=min(960,Math.ceil(height*1.25));
  const c=sheet(w,h),data=c.createImageData(w,h),p=data.data,rng=random(739);
  const horizon=x=>.138+.041*sin(8*x+.1)+.033*sin(17*x-1)+.006*sin(49*x);
  const dunes=new Float32Array(w);
  for(let i=0;i<w;i++)dunes[i]=horizon(i/w);
  for(let j=0;j<h;j++){
    const y=j/h,dist=1/(.52+y),layer=smooth(.12,.51,y)*smooth(1,.56,y);
    for(let i=0;i<w;i++) {
      const x=i/w,edge=y-dunes[i],ix=4*(i+j*w);
      if(edge<-.085)continue;
      const swell=sin(13*x+y*5)+.43*sin(24*x-13*y+.3)+.16*sin(50*x+16*y);
      const angle=dist*65+1.55*swell+.46*sin(52*x-8*y)+.16*cos(94*x+14*y);
      const ripples=sin(angle)+.32*sin(angle*2)+.09*sin(angle*3+1);
      const sand=(rng()+rng()-1);
      const ridge=(.84+.235*ripples+.12*swell+.31*sand)*smooth(-.065,.045,edge);
      const beam=.48+.28*cos(17.8*x-2.6+y*1.8)+.15*cos(29*x+y*4);
      const bright=layer*max(0,ridge)*(.46+beam);
      const haze=exp(-abs(edge)*7)*smooth(1,.68,y);
      p[ix]=2+bright*73+haze*4;
      p[ix+1]=6+bright*105+haze*22;
      p[ix+2]=11+bright*123+haze*36;
      p[ix+3]=255*smooth(-.085,.023,edge);
    }
  }
  c.putImageData(data,0,0);
  for(let i=0;i<w*1.3;i++){
    const x=rng()*w,y=rng(),size=(.0002+.0017*pow(rng(),6))*w*y;
    if(y<.26||y>.91)continue;
    c.fillStyle=tint(i%4?'1,8,21':'161,214,220',.5*smooth(.91,.55,y));
    c.beginPath();c.ellipse(x,y*h,size,size*.47,0,0,tau);c.fill();
  }
  return c.canvas;
}

// Sample the original mark in its brand manual, excluding annotations and page guides.
export async function relief([name,sx,sy,w,h,colour,side]) {
  const img=new Image();
  img.src='assets/identity/'+name+'.jpg';
  await img.decode();
  const face=sheet(w,h);
  face.drawImage(img,sx,sy,w,h,0,0,w,h);
  const rgba=face.getImageData(0,0,w,h);
  for(let i=0;i<rgba.data.length;i+=4) {
    const red=rgba.data[i], green=rgba.data[i+1];
    // The bull's construction circle is neutral grey. Keep only its red inks.
    rgba.data[i+3]=255*(name==='beer-02'?sat((red-green-29)/53):sat((169-green)/60));
  }
  face.putImageData(rgba,0,0);
  face.globalCompositeOperation='source-in';
  const cast=sheet(w+40,h+40);
  const light=face.createLinearGradient(0,0,w*.24,h);
  light.addColorStop(0,'#efffff');
  light.addColorStop(.105,colour);
  light.addColorStop(.58,colour);
  light.addColorStop(1,side);
  for(const [tone,from,to] of [[side,15,2],['#caffff',1,1],[light,0,0]]){
    face.fillStyle=tone;face.fillRect(0,0,w,h);
    for(let z=from;z>=to;z--)cast.drawImage(face.canvas,16-z*.7,16+z);
  }
  return cast.canvas;
}
