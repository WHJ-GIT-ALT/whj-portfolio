import {cos,sin,PI,abs,max,min,exp,tau,sat,smooth,random,pool,jelly,jellyPose,makeBed,sheet} from './ocean-render.js?v=mobile-10';
import {brandMark} from './identity-marks.js?v=mobile-10';
import {makeDrift,markShape,shadeFoot,foreground,beginSlide,slide,settle} from './sand-drift.js?v=4';
import {inspirationGarden} from './inspiration-garden.js?v=2';

const stage=document.querySelector('#deep');
const films=document.querySelector('#videos');
const camera=stage.querySelector('.dive-camera');
const canvas=stage.querySelector('.ocean');
const c=canvas.getContext('2d',{alpha:false});
const touch=matchMedia('(hover:none) and (pointer:coarse)').matches;
const reduce=matchMedia('(prefers-reduced-motion:reduce)');
const rng=random(514);
const clamp=(v,a,b)=>max(a,min(b,v));
const mod=(x,n)=>((x%n)+n)%n;
const falling=[];
const garden=inspirationGarden();
const marks=Array.from(stage.querySelectorAll('.relic'),(control,i)=>({
  control,i,home:[.19,.49,.8][i],level:[.49,.63,.44][i],tilt:[-.22,.11,.21][i],
  dx:0,up:0,angle:0,vx:0,vy:0,glow:0
}));
let w=0,h=0,scale=1,bed,bedH,bedY,depth=0,amount=0,cameraTop=0,active=false;
let preparing,bedSize='',column=0;
let time=0,frame=0,last=0,visible=false,dirty=true,suspended=false;
let selected,pointer,lockUntil=0,leaving=false,immersed=false,grains=[];
let press=null,keyboardLift=false,pickupY=0;
const dragThreshold=12;
function place(m){
  m.x=w*m.home;
  m.line=bedY+bedH*m.level;
  m.y=m.line-m.size*(m.i===1?.246:.224);
  m.control.style.transform='translate3d('+(m.x-m.size*.55)+'px,'+(m.y-m.size*.55)+'px,0)';
}
// Reserve enough sand for the other two marks, including their hit areas.
function landing(m,wanted,level){
  const edge=.59*m.size;
  const neighbours=marks.filter(other=>other!==m&&
    abs(level-other.level)*bedH < (m.size+other.size)*.57).sort((a,b)=>a.x-b.x);
  const candidates=[];
  let left=edge;
  for(const other of neighbours){
    const clearance=(m.size+other.size)*.57;
    const right=other.x-clearance;
    if(left<=right)candidates.push(clamp(wanted,left,right));
    left=max(left,other.x+clearance);
  }
  if(left<=w-edge)candidates.push(clamp(wanted,left,w-edge));
  return candidates.reduce((best,x)=>abs(x-wanted)<abs(best-wanted)?x:best,m.x);
}
// Place swimmers throughout the world at startup. Neither scrolling nor
// resizing creates new animals or resets an individual swimming phase.
const groupSize=touch?42:64;
const floating=Array.from({length:groupSize},(_,id)=>({
  mobile:touch,x:mod(id*.61803+.27,1),y:(id*19%groupSize+.15+rng()*.7)/groupSize,phase:rng()*tau,
  speed:.0054+.0019*rng(),size:id%4===0?.033+.014*rng():.008+.017*rng(),
  tone:[0,1,2,0,1,3,2][id%7],lean:(rng()-.5)*.72
}));
const motes=Array.from({length:3600},()=>({
  x:rng(),y:rng(),d:rng(),a:rng()*tau,f:rng()+.5,col:Math.floor(rng()*6)
}));
const sparks=['92,193,245','77,247,233','108,154,255','157,221,255','88,198,255','209,168,255'].map(rgb=>{
  const s=sheet(44,44);
  pool(s,22,22,22,22,rgb,.29);
  pool(s,22,22,7,7,rgb,1);
  s.fillStyle='#edffff';s.beginPath();s.arc(22,22,2,0,tau);s.fill();
  return s.canvas;
});
const reduced=()=>reduce.matches;
let texture;
function resize(){
  const oldWidth=w,oldHeight=h;
  w=camera.clientWidth;h=camera.clientHeight;
  if(!w||!h)return;
  scale=min(devicePixelRatio||1,touch?1.15:1.65,Math.sqrt(3100000/(w*h)));
  canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
  c.setTransform(scale,0,0,scale,0,0);
  bedH=h*.55;
  if(!texture){
    const s=sheet(192,192),pixels=s.createImageData(192,192);
    for(let i=0;i<pixels.data.length;i+=4){
      const g=rng()*255;
      pixels.data.set([g,g,g,6],i);
    }
    s.putImageData(pixels,0,0);texture=c.createPattern(s.canvas,'repeat');
  }
  for(const m of marks){
    m.size=min(w*.23,h*.198,226)*(m.i===1?1.1:1);
    if(oldWidth&&oldHeight){
      m.dx*=w/oldWidth;m.up*=h/oldHeight;
      m.vx*=w/oldWidth;m.vy*=h/oldHeight;
    }
    m.control.style.width=m.control.style.height=(m.size*1.1)+'px';
  }
  for(const m of marks)m.x=w*m.home;
  // Only reflow if the new aspect ratio pushes marks together or off-screen.
  const fits=marks.every(m=>m.x>=.57*m.size&&m.x<=w-.57*m.size&&marks.every(other=>
    m===other||max(abs(m.x-other.x),abs(m.level-other.level)*bedH)>=(m.size+other.size)*.565));
  if(fits)return;
  const row=[...marks].sort((a,b)=>a.home-b.home);
  let edge=0;
  for(const m of row){
    m.x=max(edge+.59*m.size,w*m.home);
    edge=m.x+.59*m.size;
  }
  edge=w;
  for(const m of row.reverse()){
    m.x=min(edge-.59*m.size,m.x);
    m.home=m.x/w;
    edge=m.x-.59*m.size;
  }
}
// Build the sand before it enters the field of view, outside the animation loop.
function prepareBed(){
  const size=w+'x'+h;
  if(size===bedSize)return preparing;
  bedSize=size;
  const width=w,height=bedH;
  preparing=new Promise(resolve=>{
    let worker,timeout,finished=false;
    const anchors=marks.map(({i,x,level,size})=>({i,x,level,size}));
    const accept=(image,drifts)=>{
      if(finished)return;
      finished=true;
      clearTimeout(timeout);
      worker?.terminate();
      if(bedSize===size){
        bed?.close?.();
        bed=image||makeBed(min(width,940),min(height,450));
        marks.forEach((m,i)=>{
          m.drift?.close?.();
          const anchor=anchors[i];
          if(drifts&&anchor.x===m.x&&anchor.level===m.level&&anchor.size===m.size){
            m.drift=drifts[i];
          }else{
            drifts?.[i].close();
            m.drift=makeDrift(m,bed,width,height,scale);
          }
        });
        schedule();
      }else{
        image?.close?.();
        drifts?.forEach(bitmap=>bitmap.close());
      }
      resolve();
    };
    try{
      worker=new Worker(new URL('./sand-worker.js?v=flow-5',import.meta.url),{type:'module'});
      worker.onmessage=e=>accept(e.data?.bed,e.data?.drifts);
      worker.onerror=()=>accept();
      timeout=setTimeout(()=>accept(),3500);
      worker.postMessage([width,height,scale,anchors]);
    }catch{ accept(); }
  });
  return preparing;
}
function updateCamera(){
  const bounds=stage.getBoundingClientRect();
  if(!w||w!==camera.clientWidth||h!==camera.clientHeight) resize();
  const filmEdge=films.getBoundingClientRect().bottom;
  const shared=filmEdge-bounds.top;
  // One world-to-screen translation, including the last pixel of the dive.
  const runway=max(1,bounds.height-h);
  cameraTop=camera.getBoundingClientRect().top;
  const travel=clamp(cameraTop-bounds.top,0,runway);
  column=runway+.505*h;
  bedY=column-travel;
  depth=travel/runway;
  amount=smooth(1.33,.79,bedY/h);
  camera.style.setProperty('--sand-shadow',String(amount));
  active=bedY<h && bounds.bottom>0;
  // Let the fade finish even if the wheel stops. A small margin prevents flicker on reversals.
  const dark=filmEdge<h*(immersed ? .53 : .45);
  if(immersed!==dark){
    immersed=dark;
    document.body.classList.toggle('in-trench',dark);
  }
  const under=sat(-filmEdge/(runway-shared));
  if(!touch)document.documentElement.style.setProperty('--sea-light',smooth(0,.71,under).toFixed(3));
  if(visible||amount>0||bounds.top<h*2)prepareBed();
  for(const m of marks) {
    place(m);
    m.control.style.visibility=active?'visible':'hidden';
  }
  if(!active&&selected) release();
  dirty=false;
}

function night(){
  const shallow=1-smooth(.08,.76,depth);
  const surface=bedY-column;
  const g=c.createLinearGradient(0,surface,0,bedY);
  g.addColorStop(0,'#0b1c35');
  g.addColorStop(.2,'#012544');
  g.addColorStop(.62,'#020b19');
  g.addColorStop(1,'#01040b');
  c.fillStyle=g;c.fillRect(0,0,w,h);
  c.save();
  c.globalCompositeOperation='lighter';
  pool(c,w*.4,surface+column*.25,w*.86,column*.41,'3,68,117',.51);
  pool(c,w*.8,bedY-h*.12,w*.44,h*.48,'7,58,124',.09+.08*sin(time*.31));
  if(shallow>.015){
    const light=c.createLinearGradient(0,surface,0,surface+column*.59);
    light.addColorStop(0,'#80edff00');light.addColorStop(.27,'#57dfff11');light.addColorStop(1,'#0d9eff00');
    c.fillStyle=light;
    for(let i=0;i<(touch?8:16);i++){
      const x=(.21+.59*mod(i*.618,1)+.01*sin(time*.25+i))*w;
      const skew=w*(.47-x/w)*-.7-w*.17;
      const b=(.005+.05*pow2(sin(i*67)))*w;
      c.globalAlpha=shallow*(.09+.22*pow2(cos(i*78)));
      c.beginPath();c.moveTo(x,surface);c.lineTo(x+b,surface);
      c.lineTo(x+b*2+skew,surface+column*.59);c.lineTo(x+skew,surface+column*.59);c.fill();
    }
  }
  c.restore();
  c.fillStyle=texture;c.fillRect(0,0,w,h);
}
function pow2(x){return x*x;}
function fauna(){
  const count=(min(1,w*h/1400000)*.62+.38)*(touch ? .65 : 1);
  c.save();c.globalCompositeOperation='lighter';
  for(let i=0;i<motes.length*count;i++){
    const p=motes[i];
    const altitude=mod(p.y*column+time*h*.008*(.3+p.d),column);
    const y=bedY-altitude;
    if(y< -22||y>h+22)continue;
    const alpha=smooth(i/(motes.length*count)*.83-.12,i/(motes.length*count)*.83+.21,1-altitude/column+.08);
    if(alpha<=0)continue;
    const x=p.x*w+sin(time*.33+p.a-altitude*.012)*8;
    const brightness=.5+.5*sin(p.a+time*p.f*1.25);
    c.globalAlpha=alpha*(.18+.81*brightness)*(.36+.6*p.d)*smooth(0,h*.12,altitude);
    const size=2+pow2(p.d)*(7+8*brightness)*(i%19?1:2.35);
    c.drawImage(sparks[p.col],x-size/2,y-size/2,size,size);
  }
  for(const j of floating){
    const {x,altitude,r,t,heading,visibility}=jellyPose(j,w,h,time,column);
    const y=bedY-altitude;
    if(!visibility||y < -4*r || y > h+3*r)continue;
    c.save();
    c.globalAlpha=visibility*(.26+.66*smooth(.008,.042,j.size));
    c.translate(x,y);jelly(c,j,t,r,heading);c.restore();
  }
  c.restore();
}

function rememberSeabed(){
  window.dispatchEvent(new Event('seabed:open'));
  const positions=marks.map(m=>[m.home,m.level]);
  try {sessionStorage.setItem('whj-seabed',JSON.stringify({time,positions}));} catch {}
}
function dust(m,n){
  if(reduced())return;
  for(let i=0;i<n;i++)grains.push({
    x:m.x+(rng()-.5)*m.size*.71,y:m.line-bedY+1,
    vx:(rng()-.5)*m.size*.85,vy:-(.15+rng()*.84)*m.size,
    life:.38+rng()*.75,r:rng()*1.6+.24
  });
}
function release(){
  if(!selected){press=null;return;}
  const m=selected;
  selected=null;
  const dragged=press?.dragging;
  keyboardLift=false;
  press=null;
  // Keep the actual position at detachment. Only the swimmer's own momentum
  // contributes to drift, never the fast pointer motion that broke contact.
  const x=m.x+m.dx,y=m.y-m.up;
  const drift=clamp(m.vx*.085,-m.size*.23,m.size*.23)*sat(m.up/(m.size*.5));
  const wanted=dragged && pointer ? pointer.x : x+drift;
  const contour=.54+.084*cos((wanted/w-.49)*10.4)+.025*sin(21*wanted/w);
  const high=max(.41,m.level-m.up/bedH);
  let level=clamp(m.level+(contour-m.level)*smooth(0,m.size,abs(wanted-m.x)),high,.65);
  let next=landing(m,wanted,level);
  // On portrait screens a clear patch can also be in front of another mark.
  for(const tier of [high,.65]){
    const trial=landing(m,wanted,tier);
    if(abs(trial-wanted)+m.size*.15<abs(next-wanted)){
      next=trial;level=tier;
    }
  }
  if(Number.isFinite(next)&&abs(next-m.x)>1){
    m.home=next/w;
    m.level=level;
    place(m);
    m.dx=x-m.x;m.up=max(0,m.y-y);
    if(bed){m.drift?.close?.();m.drift=makeDrift(m,bed,w,bedH,scale)}
  }
  m.vx=clamp(m.vx,-m.size*2,m.size*2);
  m.vy=clamp(m.vy,-h*.48,h*.09);
  lockUntil=performance.now()+480;
  schedule();
}
function collect(m,pressed=false){
  // Only a passive hover needs a cooldown after a drop.
  if(!active||leaving||selected||(!pressed&&performance.now()<lockUntil))return;
  selected=m;
  pickupY=pointer.y;
  beginSlide(m);
  schedule();
}
function move(e){
  if(!active||leaving||keyboardLift||suspended||!e.isPrimary)return;
  if(e.pointerType==='touch'&&press?.id!==e.pointerId)return;
  if(press){
    if(press.id!==e.pointerId)return;
    if(!press.dragging&&Math.hypot(e.clientX-press.x,e.clientY-press.y)<=dragThreshold)return;
    press.dragging=true;
    if(!selected){
      pointer={x:press.x,y:press.y-cameraTop,stamp:e.timeStamp};
      collect(press.mark,true);
    }
    pointer={x:e.clientX,y:e.clientY-cameraTop,stamp:e.timeStamp};
    schedule();
    return;
  }
  const before=pointer;
  const elapsed=e.timeStamp-(before?.stamp??0);
  pointer={x:e.clientX,y:e.clientY-cameraTop,stamp:e.timeStamp};
  if(!selected){
    const m=marks.find(m=>m.control===e.target);
    if(m)collect(m);
    return;
  }
  if(!before)return;
  const dx=pointer.x-before.x,dy=pointer.y-before.y;
  const speed=Math.hypot(dx,dy)/max(9,elapsed)*1000;
  const distance=Math.hypot(pointer.x-selected.x-selected.dx,pointer.y-selected.y+selected.up);
  if((speed>max(1170,w*1.27)&&elapsed<100)||distance>max(selected.size*1.72,h*.21,118))release();
  schedule();
}
function physics(m,dt){
  const lift=h*.365;
  const held=m===selected;
  if(held){
    const offset=max(m.size*.7,h*.118);
    const aimX=clamp(pointer.x,.59*m.size,w-.59*m.size)-m.x;
    // Hover only lifts the mark partway. The remaining height must come
    // from actual upward travel, never from a click or a stationary hold.
    const aimY=keyboardLift?lift*1.18:clamp(pickupY-pointer.y+offset,offset*.55,lift*1.18);
    const damp=exp(-17*dt);
    if(press?.dragging){
      // A short, critically damped response keeps fast drags close to the hand.
      const d=m.dx-aimX,k=44,v=m.vx+k*d,decay=exp(-k*dt);
      m.dx=aimX+(d+v*dt)*decay;
      m.vx=(m.vx-k*v*dt)*decay;
    }else m.vx=(m.vx+(aimX-m.dx)*136*dt)*damp;
    m.vy=(m.vy+(aimY-m.up)*136*dt)*damp;
  }else if(m.up>0||m.dx||m.vy){
    // Underwater descent with drag. Lateral drift dies away at the new foot.
    const rate=12,decay=exp(-rate*dt),v=m.vx+rate*m.dx;
    m.dx=(m.dx+v*dt)*decay;
    m.vx=(m.vx-rate*v*dt)*decay;
    m.vy=(m.vy-h*2.45*dt)*exp(-3.55*dt);
  }
  if(held&&!press?.dragging)m.dx+=dt*m.vx;
  m.dx=clamp(m.dx,.57*m.size-m.x,w-.57*m.size-m.x);
  m.up+=dt*m.vy;
  if(m.up<=0&&!held){
    if(m.vy<-58)dust(m,22);
    m.up=0;m.vy=0;
    if(abs(m.dx)<.15){m.dx=0;m.vx=0}
  }
  m.glow+=((held?1:0)-m.glow)*(1-exp(-6*dt));
  m.angle=m.tilt*(1-m.glow)+clamp(m.vx*.00084,-.42,.42)+.054*sin(time*2)*m.glow;
  if(held&&!leaving&&m.up>=lift){
    leaving=true;
    rememberSeabed();
    if(window.whjNavigate)window.whjNavigate(m.control.dataset.manual);
    else location.assign(m.control.dataset.manual);
  }
  return sat(m.up/lift);
}
function floor(dt){
  if(amount<=0||!bed)return;
  for(const m of marks){
    const progress=physics(m,dt),sz=m.size;
    const x=m.x+m.dx,y=m.y-m.up;
    if(active){
      m.control.style.setProperty('--float-x',m.dx+'px');
      m.control.style.setProperty('--float-y',-m.up+'px');
      // Keep the grip between the cursor and the floating mark.
      const reach=m===selected&&pointer?clamp(pointer.y-y,0,max(sz,h*.15)):0;
      m.control.style.setProperty('--reach',reach+'px');
    }
    if(!m.image)continue;
    const ground=smooth(.64,0,Math.hypot(m.dx,m.up)/sz);
    c.save();c.globalAlpha=ground;
    shadeFoot(c,m,x,y,sz,progress);
    c.restore();
    pool(c,x,y,sz*1.22,sz*1.48,['255,88,48','255,185,78','48,208,255'][m.i],.055+.26*m.glow);
    if(m.glow>.03){
      c.save();
      c.translate(x,y);c.globalAlpha=m.glow;
      for(let i=0;i<15;i++){
        const a=i*2.4+time*.25;
        const dist=sz*(.48+.16*sin(i*68+time));
        c.drawImage(sparks[i%6],cos(a)*dist-8,sin(a)*dist-8,16,16);
      }
      c.strokeStyle='rgba(180,249,255,.75)';c.lineWidth=1.5;
      c.beginPath();c.arc(0,0,sz*.66,-PI/2,tau*progress-PI/2);c.stroke();
      c.restore();
    }
    c.save();
    c.translate(x,y);c.rotate(m.angle);
    const width=sz*m.image.width/m.image.height;
    c.drawImage(m.image,-width/2,-sz/2,width,sz);
    c.restore();
    const contact=smooth(.35,0,m.up/sz);
    if(contact)pool(c,x,m.line+.035*sz,sz*.62,sz*.235,'3,16,36',.88*contact);
    slide(c,m,x,y,dt,falling,reduced());
    c.save();c.globalAlpha=ground;
    foreground(c,m);
    c.restore();
  }
  // Paint the garden over the dune texture so a foreground cap never gets cut in half.
  garden.draw(c,w,h,bedY,bedH,marks,time,active?pointer:null,dt,reduced());
  if(falling.length)settle(c,falling,dt,time,bedY,bedH);
  // The same low, moving shafts of light wash over the water, dunes and buried faces.
  c.save();
  c.globalCompositeOperation='lighter';
  for(let i=0;i<3;i++){
    const phase=time*.3+2.2*i;
    const x=w*(.14+.34*i+.056*sin(phase));
    const y=bedY+bedH*(.26+.08*cos(phase));
    c.save();c.translate(x,y);c.rotate(.22*sin(phase*.71));
    pool(c,0,0,min(w*.26,h*.33),bedH*.81,'21,69,96',amount*(.078+.037*cos(phase)));
    c.restore();
  }
  c.restore();
  if(grains.length){
    c.save();c.fillStyle='#c1ecfc';
    grains=grains.filter(g=>{
      g.vy+=dt*124;g.x+=g.vx*dt;g.y+=g.vy*dt;g.life-=dt;
      c.globalAlpha=sat(g.life*.77);
      c.fillRect(g.x,bedY+g.y,g.r,g.r);
      return g.life>0;
    });
    c.restore();
  }
  if(pointer&&active)pool(c,pointer.x,pointer.y,min(w,h)*.14,min(w,h)*.14,'93,217,255',.075);
}
function draw(now){
  frame=0;
  if(!selected && (!dirty||touch) && now-last<1000/(touch?30:60)-.7 && !reduced() && visible && !suspended && !document.hidden){
    schedule();return;
  }
  if(dirty)updateCamera();
  if(!visible||suspended||document.hidden)return;
  const dt=min(touch ? .066 : .041,(now-last)/1000)||.016;
  last=now;
  if(!reduced()&&!leaving)time+=dt;
  night();
  if(amount>0&&bed){
    pool(c,w*.5,bedY+bedH*.25,w*.78,h*.41,'13,92,131',.31*amount);
    c.drawImage(bed,0,bedY,w,bedH);
    pool(c,w*.46,bedY+bedH*.12,w*.85,h*.21,'9,48,71',.36*amount);
  }
  fauna();floor(dt);
  if(touch&&document.body.classList.contains('is-loading'))return;
  if(!reduced()||selected||marks.some(m=>m.up>.3||abs(m.dx)>.3||m.glow>.01))schedule();
}
function schedule(){
  if(!frame)frame=requestAnimationFrame(draw);
}
function layout(){
  dirty=true;schedule();
}
const returning=new URLSearchParams(location.search).get('entry')==='logos';
if(returning) {
  try {
    const saved=JSON.parse(sessionStorage.getItem('whj-seabed'));
    time=Number(saved.time)||0;
    marks.forEach((m,i)=>{
      const p=saved.positions?.[i];
      if(Array.isArray(p)&&p.every(Number.isFinite)&&p.length===2){
        m.home=clamp(p[0],0,1);m.level=clamp(p[1],.41,.65);
      }
    });
  }catch{}
}
const imagesReady=Promise.all(marks.map(async m=>{
  m.control.addEventListener('keydown',e=>{
    if(!['ArrowUp',' ','Enter'].includes(e.key))return;
    e.preventDefault();
    if(e.repeat||!active||leaving||press)return;
    if(selected)release();
    pointer={x:m.x,y:m.y};
    collect(m,true);
    keyboardLift=true;
  });
  m.control.addEventListener('keyup',e=>{
    if(keyboardLift&&selected===m&&['ArrowUp',' ','Enter'].includes(e.key))release();
  });
  m.control.addEventListener('blur',()=>{if(keyboardLift&&selected===m)release()});
  try {
    const work=new URL(m.control.dataset.manual,location.href).searchParams.get('work');
    const image=await brandMark(work);
    m.shape=markShape(image,m.i);
    m.image=image;
  }
  catch {m.control.textContent=m.control.getAttribute('aria-label');}
  schedule();
}));
resize();
window.seabedReady=location.hash==='#seabed' ? Promise.all([imagesReady,prepareBed()]) : imagesReady;
new IntersectionObserver(([entry])=>{
  visible=entry.isIntersecting&&(!touch||entry.intersectionRect.height>0);layout();
},{rootMargin:touch?'0px':'60px 0px',threshold:touch ? .001 : 0}).observe(stage);
new ResizeObserver(layout).observe(camera);
document.addEventListener('pointermove',move,{passive:true});
camera.addEventListener('click',e=>{
  if(e.target!==camera||!active||leaving||selected||!bed)return;
  const rect=canvas.getBoundingClientRect();
  if(garden.plant(e.clientX-rect.left,e.clientY-rect.top,w,h,bedY,bedH,marks)){
    schedule();
    setTimeout(schedule,5660);
  }
});
camera.addEventListener('pointerdown',e=>{
  if(e.button!==0||!e.isPrimary)return;
  if(!active||leaving||e.metaKey||e.altKey||e.ctrlKey||e.shiftKey)return;
  const m=marks.find(mark=>mark.control===e.target);
  if(selected&&(m!==selected||keyboardLift))release();
  if(!m)return;
  // A press alone does nothing. Begin lifting only after a deliberate drag.
  press={id:e.pointerId,mark:m,x:e.clientX,y:e.clientY,dragging:false};
  m.control.setPointerCapture(e.pointerId);
});
document.addEventListener('pointerup',e=>{
  if(press?.id!==e.pointerId)return;
  if(press.dragging)pointer={x:e.clientX,y:e.clientY-cameraTop,stamp:e.timeStamp};
  if(press.dragging||e.pointerType!=='mouse')release();
  else press=null;
});
window.addEventListener('pointercancel',release);
window.addEventListener('blur',release);
window.addEventListener('pointerout',e=>{if(!e.relatedTarget&&!press){pointer=null;release()}});
window.addEventListener('scroll',()=>{
  if(selected||press)release();
  if(visible)layout();
},{passive:true});
window.addEventListener('resize',layout);
films.addEventListener('cinema:restore',()=>requestAnimationFrame(()=>{
  const bounds=stage.getBoundingClientRect();
  visible=bounds.top<innerHeight&&bounds.bottom>0;
  layout();
}));
window.addEventListener('site:ready',layout);
window.addEventListener('whj:cancel',()=>{leaving=false;release()});
window.addEventListener('pageshow',e=>{
  if(e.persisted){
    selected=null;press=null;leaving=false;keyboardLift=false;
    falling.length=grains.length=0;
    marks.forEach(m=>{m.up=m.dx=m.vy=m.vx=m.glow=0;m.shedding=false});
  }
  layout();
});
document.addEventListener('visibilitychange',layout);
const modalObserver=new MutationObserver(()=>{
  suspended=!!document.querySelector('dialog[open]');
  if(suspended)release();
  layout();
});
document.querySelectorAll('dialog').forEach(modal=>modalObserver.observe(modal,{attributes:true,attributeFilter:['open']}));
reduce.addEventListener('change',layout);
layout();
