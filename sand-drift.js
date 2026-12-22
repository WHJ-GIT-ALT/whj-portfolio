import {sin,cos,exp,min,max,abs,sat,smooth,random,sheet,pool} from './ocean-render.js?v=pelagic-1';

const pocket=u=>exp(-u*u);
const salts=['#accbd4','#b8cdc9','#718fa4','#d6d8bf','#53728f','#96b9cd','#d2eff7'];
// This curve is in seabed coordinates, independent of the hovering mark.
function crest(i,u) {
  const x=u+(i===2?.2:i===0?.12:0);
  return .041-.092*pocket((x+.13)*4.9)-.051*pocket((x-.28)*6.3)
    +.027*sin(8*x+i*1.7)+.011*sin(23*x+i)+.005*sin(54*x)+.003*sin(178*x+1.5);
}
const extent=1.92,top=-.2,span=.74;

// Sample the same seabed texture under each foot. Compress its ripples over the
// raised bank and shade a crest, a lee slope and a soft contact shadow.
export function makeDrift(m,bed,width,bedHeight,scale) {
  const seed=random(573+m.i),s=m.size;
  const p=max(180,Math.ceil(s*min(scale,2)*extent));
  const q=Math.ceil(p*span/extent);
  const sample=sheet(p,q);
  sample.drawImage(bed,-(m.x/s-extent/2)*p/extent,-(m.level*bedHeight/s+top)*q/span,
    width/s*p/extent,bedHeight/s*q/span);
  const original=sample.getImageData(0,0,p,q).data;
  const surf=sample.createImageData(p,q),d=surf.data;
  for(let a=0;a<p;a++){
    const u=extent*(a/p-.5),rim=crest(m.i,u),base=smooth(.9,.5,abs(u));
    const slope=(crest(m.i,u+.019)-crest(m.i,u-.019))/.038;
    const strength=base*(.72+.28*cos(8*u+m.i));
    for(let b=0;b<q;b++){
      const v=top+span*b/q,t=v-rim;
      const grain=seed()+seed()-1;
      const fill=sat(.7+(t+grain*.014)*s);
      if(fill<=0)continue;
      const compression=Math.round(q*(t+.035)*exp(-max(0,t)*13)*strength);
      const source=(a+p*min(q-1,max(0,b+compression)))*4;
      const ix=(a+p*b)*4;
      const edge=exp(-max(0,t)*40);
      const foam=strength*(.48+.5*seed())*(.54+.6*max(0,1-slope))*
          (edge*.61+.46*pocket((t-.019)*19));
      const shade=strength*(.42*pocket((t-.123)*12)+.16*pocket((t-.045)*25));
      const dust=grain*strength*exp(-max(0,t)*11)*86;
      d[ix]=original[source]*(1-shade)+foam*91+dust;
      d[ix+1]=original[source+1]*(1-shade)+foam*103+dust;
      d[ix+2]=original[source+2]*(1-shade)+foam*99+dust;
      d[ix+3]=255*fill*base*smooth(.50,.32,v);
    }
  }
  sample.putImageData(surf,0,0);
  for(let i=0;i<500;i++){
    const u=(seed()-.5)*1.21;
    const y=crest(m.i,u)+seed()**2*.11-.015;
    sample.fillStyle=salts[i%salts.length];
    sample.globalAlpha=.15+.63*seed();
    sample.fillRect((u/extent+.5)*p,(y-top)/span*q,seed()*2+.4,seed()*1.6+.4);
  }
  return sample.canvas;
}

export function markShape(image,i) {
  const h=154,w=Math.round(h*image.width/image.height);
  const mask=sheet(w,h);
  mask.drawImage(image,0,0,w,h);
  const pixels=mask.getImageData(0,0,w,h).data;
  const solid=(x,y)=>pixels[4*(y*w+x)+3]>180;
  const grains=[],seed=random(985+i);
  // Group deposits on the actual lower strokes and ledges, preserving the cutouts.
  for(let j=0;j<1200 && grains.length<168;j++){
    const x=2+Math.floor(seed()*(w-4)), y=Math.floor(h*(.56+.38*seed()));
    if(!solid(x,y))continue;
    const lip=!solid(x,y+2)||!solid(x-2,y)||!solid(x+2,y);
    if(!lip && seed()>.21)continue;
    for(let k=0;k<5;k++){
      const xx=x+Math.round((seed()-.5)*7), yy=y+Math.round((seed()-.5)*6);
      if(xx<0||xx>=w||!solid(xx,yy))continue;
      grains.push({x:(xx-w/2)/h,y:yy/h-.5,delay:seed()*.47+.045,
        radius:.45+seed()*1.04,drift:(seed()-.5)*.38,colour:salts[Math.floor(seed()*salts.length)]});
    }
  }
  mask.globalCompositeOperation='source-in';
  mask.fillStyle='#010712';mask.fillRect(0,0,w,h);
  const blur=sheet(w+36,h+36);
  blur.filter='blur(6px)';blur.drawImage(mask.canvas,18,18);
  return {grains,shadow:blur.canvas};
}

export function shadeFoot(c,m,x,y,s,progress) {
  const root=m.x-(m.i===2?.23:m.i===0?.12:0)*s;
  pool(c,root,m.line-s*.01,s*.62,s*.105,'1,6,16',.72);
  c.save();
  c.translate(x+s*.13,m.line+.062*s);
  c.transform(1,.02,-.76,-.245,0,0);
  c.rotate(m.angle);
  c.globalAlpha*=.54*(1-progress);
  const shadow=m.shape.shadow;
  c.drawImage(shadow,-s*shadow.width/308,-s*shadow.height/308,s*shadow.width/154,s*shadow.height/154);
  c.restore();
}

export function foreground(c,m) {
  c.drawImage(m.drift,m.x-m.size*extent/2,m.line+top*m.size,m.size*extent,span*m.size);
}

// Grains ride up on the face, slide down its tilted surface, then separate.
// World positions are stored relative to the original contact line.
export function beginSlide(m) {
  m.shedTime=0;
  m.shedding=true;
}
export function slide(c,m,x,y,dt,cloud,reduced) {
  const s=m.size;
  if(m.shedding)m.shedTime+=dt;
  if(m.shedTime>.83)m.shedding=false;
  const resting=m.up<s*.08&&!m.shedding;
  if(!m.shedding&&!resting)return;
  const cosA=cos(m.angle),sinA=sin(m.angle);
  const opacity=resting?smooth(.08,0,m.up/s):1;
  c.save();
  for(const g of m.shape.grains){
    const age=resting||reduced ? 0 : max(0,m.shedTime-g.delay);
    const slip=age*age*(3.5+g.radius);
    const u=g.x+sinA*slip;
    const v=g.y+cosA*slip;
    const px=x+s*(cosA*u-sinA*v),py=y+s*(sinA*u+cosA*v);
    const edge=m.line+s*crest(m.i,(px-m.x)/s);
    if(!resting && age>.115) {
      if(!reduced&&age-dt<=.115&&py<edge&&cloud.length<490){
        cloud.push({origin:m.x,level:m.level,size:s,i:m.i,x:(px-m.x)/s,y:(py-m.line)/s,
          vx:g.drift+m.vx*.00036,vy:.24+g.radius*.23,
          radius:g.radius,colour:g.colour,life:1.1});
      }
      continue;
    }
    if(py>edge+.004*s)continue;
    c.globalAlpha=(age>0?.96:.72)*opacity;
    c.fillStyle=g.colour;
    c.fillRect(px,py,g.radius,g.radius*1.18);
  }
  c.restore();
}

export function settle(c,cloud,dt,time,bedY,bedH){
  c.save();
  for(let n=cloud.length-1;n>=0;n--){
    const g=cloud[n];
    g.life-=dt;
    g.vy=min(1.38,g.vy+dt*1.72);
    g.vx*=exp(-dt*1.8);
    g.x+=dt*(g.vx+.063*sin(time*3.7+g.radius*7));
    g.y+=dt*g.vy;
    const gap=crest(g.i,g.x)-g.y;
    if(gap<=0||g.life<=0){cloud.splice(n,1);continue}
    c.globalAlpha=.94*sat(g.life*4)*sat(gap*55);
    c.fillStyle=g.colour;
    c.fillRect(g.origin+g.size*g.x,bedY+bedH*g.level+g.size*g.y,g.radius,g.radius*(1+.61*g.vy));
  }
  c.restore();
}
