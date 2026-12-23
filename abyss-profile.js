import {makeIris,makeSkin} from './gaze-textures.js';
import {random,pool,smooth,tau} from './ocean-render.js?v=pelagic-1';

const section=document.querySelector('#profile');
const scene=section.querySelector('.gaze-scene');
const canvas=scene.querySelector('canvas');
const pen=canvas.getContext('2d');
const touch=matchMedia('(hover:none) and (pointer:coarse)').matches;
const reduce=matchMedia('(prefers-reduced-motion:reduce)');
const rng=random(87334);
const {min,max,sin,cos,exp}=Math;
const dots=Array.from({length:176},()=>[rng(),rng(),rng(),rng()*tau]);
let width,height,ratio,iris,skin,visible=false,dirty=true,frame=0,last=0,clock=0;
let x=0,y=0,lookX=0,lookY=0,pointer,opening=0,blinkAt=5.2;
let emergence=0,radius=0;
const trigger=section.querySelector('.eye-trigger');
const taps=[];
let reaction=null,closure=0,ascent=0;
function react(){
  if(ascent||reaction?.startled)return;
  const now=performance.now();
  if(now-taps.at(-1)>650)taps.length=0;
  while(taps.length&&now-taps[0]>1200)taps.shift();
  taps.push(now);
  reaction={start:now,startled:taps.length===3,from:closure};
  blinkAt=clock+5.2;
  schedule();
}
function resetGesture(){
  reaction=null;closure=0;taps.length=0;
}
function arrive(){
  const url=new URL(location.href);
  url.searchParams.delete('entry');
  url.hash='top';
  history.replaceState(history.state,'',url);
  if(document.activeElement===trigger)document.querySelector('.brand')?.focus({preventScroll:true});
  window.dispatchEvent(new Event('shark:surfaced'));
}
function surface(){
  resetGesture();
  const from=window.scrollY;
  if(reduce.matches||from<=1){
    window.scrollTo({top:0,behavior:'instant'});
    arrive();
    return;
  }
  // Keep scrolling even after the eye has left the viewport.
  const duration=min(1120,max(850,690+34*from/max(1,innerHeight)));
  const start=performance.now();
  const controller=new AbortController();
  function stop(){
    controller.abort();
    cancelAnimationFrame(ascent);
    ascent=0;
    refresh();
  }
  function pull(now){
    const t=min(1,max(0,(now-start)/duration));
    // Peak speed at one third of the trip, then settle onto the hero.
    const remaining=(1-t)**3*(1+3*t);
    window.scrollTo({top:from*remaining,behavior:'instant'});
    if(t<1)ascent=requestAnimationFrame(pull);
    else {stop();arrive()}
  }
  for(const type of ['wheel','pointerdown','keydown','pagehide']){
    window.addEventListener(type,stop,{passive:true,signal:controller.signal});
  }
  ascent=requestAnimationFrame(pull);
}
trigger.addEventListener('click',react);
section.addEventListener('pointerdown',event=>{
  if(event.target!==trigger)resetGesture();
},{passive:true});
const rgb=(r,g,b,a)=>'rgba('+r+','+g+','+b+','+a+')';
function disk(c,x,y,r,color){
  c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=color;c.fill();
}
// Prepare the static, detailed layers ahead of the live pupil and eyelids.
let preparing=false;
const dock=document.querySelector('#quickDock');
function prepareEye(){
  if(preparing||iris)return;
  preparing=true;
  let worker,timer,done=false;
  const finish=textures=>{
    if(done)return;
    done=true;
    clearTimeout(timer);
    worker?.terminate();
    iris=textures?.iris||makeIris();
    skin=textures?.skin||makeSkin();
    refresh();
  };
  try{
    if(typeof OffscreenCanvas==='undefined')return finish();
    worker=new Worker(new URL('./gaze-textures.js',import.meta.url),{type:'module'});
    worker.onmessage=event=>finish(event.data);
    worker.onerror=()=>finish();
    timer=setTimeout(()=>finish(),4000);
    worker.postMessage('prepare');
  }catch{finish()}
}
const warmEye=new IntersectionObserver(([entry])=>{
  if(!entry.isIntersecting)return;
  warmEye.disconnect();
  prepareEye();
},{rootMargin:'1800px 0px'});
warmEye.observe(section);
new MutationObserver(refresh).observe(dock,{attributes:true,attributeFilter:['open']});
function eye(c,r,open,wide,tight){
  c.save();c.translate(width*.5,height*.5);
  c.scale(r,r);c.rotate(-.085);
  const dx=(.275*x-.025*y)*(1-.85*wide),dy=(.19*y+.022*x)*(1-.85*wide);
  const stretch=1+.29*wide;
  c.drawImage(skin,-2,-1.0667*stretch,4,2.1334*stretch);
  c.beginPath();c.moveTo(-.805,.035);
  c.bezierCurveTo(-.46-.16*wide,.03-.67*open,.42+.17*wide,-.04-.73*open,.82,-.04);
  c.bezierCurveTo(.43+.16*wide,-.04+.72*open,-.46-.15*wide,.03+.67*open,-.805,.035);
  c.closePath();c.clip();
  const globe=c.createRadialGradient(dx,dy,0,dx,dy,.93);
  globe.addColorStop(0,'#190b08');globe.addColorStop(.54,'#050509');
  globe.addColorStop(.75,'#1b2d37');globe.addColorStop(1,'#01030b');
  c.fillStyle=globe;c.fillRect(-1,-1,2,2);
  const rad=.512+.005*sin(clock*1.14)+.053*wide;
  c.drawImage(iris,dx-rad,dy-rad,2*rad,2*rad);
  const pr=rad*(.55-.43*tight);
  const pupil=c.createRadialGradient(dx,dy,0,dx,dy,pr*1.035);
  pupil.addColorStop(0,'#000207');pupil.addColorStop(.81,'#010612');
  pupil.addColorStop(.92,'#061322');pupil.addColorStop(.975,'#240a02');pupil.addColorStop(1,'#32090000');
  disk(c,dx,dy,pr*1.035,pupil);
  const shadow=c.createLinearGradient(0,-.52*open,0,.515*open+.01);
  shadow.addColorStop(0,'#00040aff');shadow.addColorStop(.14,'#000818b0');
  shadow.addColorStop(.44,'#03152910');shadow.addColorStop(.77,'#00102400');shadow.addColorStop(1,'#070511a0');
  c.fillStyle=shadow;c.fillRect(-1,-1,2,2);
  pool(c,dx,dy+.375,.4,.115,'255,144,13',.32);
  c.translate(dx*.65,dy*.65);
  pool(c,-.17,-.18,.31,.18,'65,135,195',.27);
  c.beginPath();c.ellipse(-.157,-.144,.079,.027,-.49,0,tau);
  c.fillStyle='#ffefdeda';c.fill();
  disk(c,-.26,-.068,.013,'#ffc993d0');
  disk(c,.20,.16,.009,'#9bd7f3ae');
  c.restore();
}

function layout(){
  const rect=scene.getBoundingClientRect();
  if(width!==rect.width||height!==rect.height||ratio!==min(devicePixelRatio,touch?1.35:2)){
    width=rect.width;height=rect.height;ratio=min(devicePixelRatio,touch?1.35:2);
    canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);
    pen.setTransform(ratio,0,0,ratio,0,0);
    radius=min(width*.476,height*.34,456);
    section.style.setProperty('--eye-unit',radius+'px');
  }
  // A single continuous scroll reveals the eye as the camera clears the sand.
  emergence=smooth(.18,.73,(innerHeight-rect.top)/max(1,height));
  opening=reduce.matches?1:emergence;
  lookX=rect.left+width/2;lookY=rect.top+.5*height;
  dirty=false;
}
function render(now){
  frame=0;
  if(!visible||document.hidden||ascent||dock.open)return;
  if(touch&&!reaction&&!reduce.matches&&now-last<32){schedule();return}
  if(dirty)layout();
  if(!width||!height)return;
  if(!iris){prepareEye();return}
  if(touch&&emergence===0&&!reaction){pen.clearRect(0,0,width,height);return}
  const dt=min(.05,(now-last)/1000);last=now;
  if(!reduce.matches)clock+=dt;
  const tx=pointer?(pointer.x-lookX)/(width*.32):0;
  const ty=pointer?(pointer.y-lookY)/(height*.4):0;
  const length=Math.sqrt(1+tx*tx+ty*ty);
  const follow=reduce.matches?1:1-exp(-dt*12.5);
  x+=(tx/length-x)*follow;y+=(ty/length-y)*follow;
  const age=clock-blinkAt;
  const blink=age<0?0:smooth(0,.103,age)*(1-smooth(.115,.32,age));
  if(age>.36)blinkAt=clock+4.8+rng()*4.4;
  pen.clearRect(0,0,width,height);
  pen.globalAlpha=emergence;
  for(const [u,v,d,a] of dots){
    const px=width*u+3*sin(a+clock*.42),py=v*height+5*cos(a+clock*.32);
    const opacity=(.25+.15*sin(clock*.75+a))*smooth(0,.28,v)*smooth(1,.82,v);
    if(d>.86)pool(pen,px,py,10*d,10*d,'40,198,254',opacity*.5);
    disk(pen,px,py,.33+1.04*d**3,rgb(108,226,250,opacity));
  }
  let wide=0,tight=0;
  closure=blink;
  if(reaction){
    const t=max(0,now-reaction.start);
    if(reaction.startled){
      // Hold the startled expression as the ascent begins.
      const rise=smooth(34,193,t);
      closure=reaction.from*(1-rise);
      wide=rise*(1+.08*sin(Math.PI*smooth(125,268,t)));
      tight=smooth(105,220,t);
    }else{
      closure=(reaction.from+(1-reaction.from)*smooth(0,84,t))*(1-smooth(111,287,t));
      if(t>=287)reaction=null;
    }
  }
  const open=max(.001,opening*(1-closure)*(1+.31*wide));
  eye(pen,radius,open,wide,tight);
  if(reaction?.startled&&now-reaction.start>=(reduce.matches?300:490)){
    surface();
    return;
  }
  if(!reduce.matches||reaction)schedule();
}
function schedule(){
  if(!frame&&visible&&!document.hidden&&!ascent&&!dock.open)frame=requestAnimationFrame(render);
}
function refresh(){dirty=true;schedule()}
new IntersectionObserver(([entry])=>{
  visible=entry.isIntersecting;
  if(visible){last=performance.now();refresh()}
  else resetGesture();
}).observe(scene);
new ResizeObserver(refresh).observe(scene);
window.addEventListener('scroll',refresh,{passive:true});
window.addEventListener('resize',refresh);
window.addEventListener('site:ready',refresh);
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)resetGesture();
  refresh();
});
reduce.addEventListener('change',refresh);
function track(event){
  pointer={x:event.clientX,y:event.clientY};schedule();
}
function rest(){pointer=null;schedule()}
document.addEventListener('pointermove',track,{passive:true});
document.addEventListener('pointerdown',track,{passive:true});
document.addEventListener('pointerout',e=>{if(!e.relatedTarget)rest()});
window.addEventListener('blur',rest);

const wechat=section.querySelector('.profile-wechat');
const message=section.querySelector('output');
let timer;
wechat.addEventListener('click',async()=>{
  const id=wechat.querySelector('strong');
  clearTimeout(timer);
  try{
    await navigator.clipboard.writeText(id.textContent);
    message.textContent='微信号已复制';
  }catch{
    wechat.classList.add('manual-copy');
    const range=document.createRange();range.selectNodeContents(id);
    const selection=getSelection();selection.removeAllRanges();selection.addRange(range);
    message.textContent='请复制选中的微信号';
  }
  timer=setTimeout(()=>message.textContent='',2600);
});
