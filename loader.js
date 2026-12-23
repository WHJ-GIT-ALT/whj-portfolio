window.whjStart = function(){
  'use strict';
  const siteLoader=document.getElementById('siteLoader');
  if(!siteLoader)return;
  siteLoader.innerHTML=`
<svg id="whj-load-logo" viewBox="0 0 119 34" aria-label="WHJ.">
  <path fill="#f1f0f5" d="M0 1H9L14 23L20 1H28L34 23L39 1H48L39 33H30L24 13L18 33H9ZM51 1H60V13H73V1H82V33H73V20H60V33H51ZM100 1H109V21C109 30 104 34 96 34S84 30 84 21H92Q92 27 96 27T100 21Z"/>
  <circle fill="#d4fa68" cx="115.2" cy="29.1" r="3.7"/>
</svg>
<svg id="whj-load-stage" xmlns="http://www.w3.org/2000/svg" viewBox="-400 -228 800 456" role="group" aria-label="调色板、键盘、胶片、三角尺与 AI 连续变形的作品集加载动画">
  <defs></defs>
  <g id="whj-load-morph"></g>
  <g id="whj-load-meta" role="progressbar" aria-label="加载进度" aria-valuemin="0" aria-valuemax="100">
    <rect x="-158" y="116" width="316" height="2" fill="#35353e"/>
    <rect id="whj-load-progress" x="-158" y="116" width="0" height="2" fill="#d4fa68"/>
  </g>
</svg>

    <div class="loader-turn" aria-hidden="true"><div class="loader-turn-pattern"></div><div class="loader-turn-sheet"></div></div>
  `;
  // Warm only the intended route on hover, focus or touch. Keep native navigation.
  const warmed=new Set();
  const localLink=e=>{
    const a=e.target.closest?.('a[href]');
    if(!a||a.hasAttribute('download')||a.target||a.origin!==location.origin||!a.pathname.endsWith('.html'))return;
    if(a.pathname===location.pathname&&a.search===location.search)return;
    return a
  };
  function warm(e){
    const a=localLink(e);
    if(a)prefetch(a.href);
  }
  function prefetch(href){
    if(navigator.connection?.saveData||/2g/.test(navigator.connection?.effectiveType||''))return;
    const url=new URL(href);url.hash='';
    const files=[url.href];
    if(url.pathname.endsWith('/cinema.html'))files.push(matchMedia('(pointer:coarse)').matches?'assets/cinema-mobile.webp':'assets/cinema-center-seat-v2.png','cinema.css?v=hd-1','cinema.js?v=instant-1','web-stream.js?v=hd-1');
    for(const file of files){
      if(warmed.has(file))continue;
      warmed.add(file);
      const link=document.createElement('link');
      link.rel='prefetch';link.href=file;link.fetchPriority='low';document.head.append(link)
    }
  }
  for(const type of ['pointerover','focusin','pointerdown'])document.addEventListener(type,warm,{passive:true});
  // Reuse the actual, already drawn first frame. No fetch or animation runs at rest.
  const transitKey='whj-navigation';
  const routeKey=url=>url.pathname.replace(/(?:index)?\.html$/,'')+url.search;
  const transitTime=start=>Math.max(0,(Date.now()-start)/1000);
  const transitProgress=t=>.025+.57*(1-Math.exp(-t/2));
  let resume=0, lastFrame=0, pending=null;
  try {
    const prev=JSON.parse(sessionStorage.getItem(transitKey));
    sessionStorage.removeItem(transitKey);
    if(prev?.route===routeKey(location) && transitTime(prev.start)<120 &&
       performance.getEntriesByType('navigation')[0]?.type==='navigate'){
      resume=prev.start;
      lastFrame=prev.elapsed??transitTime(resume);
    }
  } catch {}

  function standby(){
    siteLoader.remove();
    siteLoader.classList.remove('is-turning','is-revealing');
    siteLoader.dataset.flow='route';
    siteLoader.dataset.mode='standby';
    layout();
    render(0,transitProgress(0));
  }
  function clearDeparture(){
    if(!pending)return;
    pending.cover?.remove();
    cancelAnimationFrame(pending.paint);
    cancelAnimationFrame(pending.frame);
    clearTimeout(pending.fallback);
    clearTimeout(pending.watchdog);
    removeEventListener('resize',layout);
    pending=null;
    standby();
  }
  function cancelDeparture(){
    if(!pending)return;
    clearDeparture();
    try{sessionStorage.removeItem(transitKey)}catch{}
    dispatchEvent(new Event('whj:cancel'));
  }
  async function navigate(href,replace=false){
    if(pending)return;
    const url=new URL(href,location.href);
    const move=()=>replace?location.replace(url.href):location.assign(url.href);
    if(document.hidden || siteLoader.dataset.mode!=='standby'){move();return}

    const job=pending={route:routeKey(url),elapsed:0};
    const host=document.querySelector('dialog[open]')||document.body;
    const intoWork=/\/(?:images|cinema|logos)(?:\.html)?\/?$/.test(url.pathname);
    function showLoader(){
      if(job!==pending||job.start)return;
      job.start=Date.now();
      layout();
      siteLoader.dataset.mode='departing';
      // Insert below the opaque sheet. Its reveal uncovers the moving icon.
      host.insertBefore(siteLoader,job.cover||null);
      addEventListener('resize',layout);
      if(!motionOff)job.frame=requestAnimationFrame(tick);
    }
    function tick(){
      if(job!==pending)return;
      if(mobile&&transitTime(job.start)-job.elapsed<.032){job.frame=requestAnimationFrame(tick);return}
      job.elapsed=transitTime(job.start);
      render(job.elapsed,transitProgress(job.elapsed));
      job.frame=requestAnimationFrame(tick);
    }
    function leave(){
      if(job!==pending||job.sent)return;
      job.sent=true;
      try{sessionStorage.setItem(transitKey,JSON.stringify({route:job.route,start:job.start}))}catch{}
      try{move()}catch(error){cancelDeparture();throw error}
    }

    if(intoWork&&!motionOff){
      // Fetch in parallel, but don't let a fast document interrupt the first fold.
      prefetch(url.href);
      job.cover=entryFold.cloneNode(true);
      host.append(job.cover);
      try{
        await playTurn(job.cover,showLoader);
      }finally{
        job.cover.remove();
      }
      if(job!==pending)return;
      leave();
    }else{
      showLoader();
      job.paint=requestAnimationFrame(()=>setTimeout(leave,0));
      job.fallback=setTimeout(leave,100);
    }
    job.watchdog=setTimeout(cancelDeparture,60000);
  }
  window.whjNavigate=navigate;
  // Carry the last drawn pose, excluding time the browser spends swapping documents.
  addEventListener('pagehide',()=>{
    if(!pending?.sent)return;
    const {route,start,elapsed}=pending;
    try{sessionStorage.setItem(transitKey,JSON.stringify({route,start,elapsed}))}catch{}
  });
  window.navigation?.addEventListener('navigateerror',cancelDeparture);
  addEventListener('keydown',e=>{
    if(!pending)return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if(e.key==='Escape'){if(pending.sent)window.stop();cancelDeparture()}
  },true);
  document.addEventListener('click',e=>{
    if(e.defaultPrevented||e.button||e.metaKey||e.altKey||e.shiftKey||e.ctrlKey)return;
    const a=localLink(e);
    if(!a||a.classList.contains('image-atlas-link'))return;
    e.preventDefault();
    navigate(a.href);
  });
  const mobile=matchMedia('(hover:none) and (pointer:coarse)').matches;
  const motionOff = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve));
  const isAtlas = document.body.classList.contains('atlas-page');
  const isCinema = document.body.classList.contains('cinema-page');
  const openingKey = 'whj-opening-seen-vector1';
  const entry = new URLSearchParams(location.search).get('entry');
  if (entry && ['atlas','cinema','logos'].includes(entry)) history.scrollRestoration='manual';
  const isLogos = document.body.classList.contains('identity-page');
  const isReturn = entry === 'atlas' || entry === 'cinema' || entry === 'logos' || isLogos;
  let openingSeen = false;
  try { openingSeen = !!sessionStorage.getItem(openingKey); } catch {}
  const isOpening = !resume && document.body.classList.contains("overview-page") && !isAtlas && !isCinema && !isReturn && !openingSeen;
  siteLoader.dataset.flow = isOpening ? 'opening' : 'route';
  const blockedContent=[];
  document.addEventListener('DOMContentLoaded',()=>{
    for(const el of document.querySelectorAll('body > :is(main,header,footer,a,button):not([inert])')){
      blockedContent.push(el);
      el.inert=true;
    }
  },{once:true});
  let loadedWeight = 0;

  let resourcesReady=false;
  function track(promise,weight) {
    return Promise.resolve(promise).catch(() => {}).then(() => {
      loadedWeight += weight;
    });
  }

  function trackImages(images) {
    const unique = [...new Map(images.map(image => [image.src,image])).values()];
    if(!unique.length)return track(undefined,72);
    // Do not let the last off-centre thumbnail block access to a ready page.
    let ready=0;
    const threshold=isOpening?unique.length:Math.min(unique.length,4);
    return new Promise(resolve=>{
      for(const image of unique)track(waitForImage(image),72/unique.length).then(()=>{if(++ready===threshold)resolve()});
      if(!isOpening)setTimeout(resolve,850)
    });
  }

  function waitForImage(image) {
    image.loading = 'eager';
    return image.decode();
  }

  function waitForAtlas() {
    const script = document.querySelector('[data-atlas-script]');
    return new Promise(resolve => {
      addEventListener('atlas:mounted',event => resolve(event.detail),{once:true});
      script.addEventListener('error',() => resolve([]),{once:true});
      // A runtime failure in the module must not leave the cover in place.
      document.addEventListener('DOMContentLoaded',() => resolve([]),{once:true});
    }).then(trackImages);
  }

  async function waitForHome() {
    await new Promise(resolve => document.addEventListener('DOMContentLoaded',resolve,{once:true}));
    // A #videos fragment would scroll to the first row again after DOMContentLoaded.
    const section = document.getElementById(location.hash.slice(1) || (entry === 'cinema' ? 'videos' : ''));
    if (section) section.scrollIntoView({behavior:'instant'});
    if (isLogos) {
      await trackImages([...document.querySelectorAll('.manual img')].slice(0,2));
      return;
    }
    if (section?.id === 'seabed') {
      await track(window.seabedReady,72);
      section.scrollIntoView({behavior:'instant'});
      return;
    }
    if (isCinema) {
      await trackImages([...document.querySelectorAll('.auditorium-photo')]);
      return;
    }
    if (section?.id === 'videos' && (entry === 'cinema' || history.state?.cinemaPreview)) {
      document.getElementById('videos')?.dispatchEvent(new Event('cinema:restore'));
      await nextFrame();
      await nextFrame();
    }
    if (section?.id === 'images' || section?.id === 'videos') {
      if (section.id === 'images') section.dispatchEvent(new Event('gallery:prepare'));
      await nextFrame();
      const visible = [...section.querySelectorAll('img[src]')].filter(image => {
        const rect = image.getBoundingClientRect();
        return rect.right > 0 && rect.left < innerWidth && rect.bottom > 0 && rect.top < innerHeight;
      });
      await trackImages(visible);
    } else {
      await trackImages([...document.querySelectorAll('[data-egg-cursor] img[src]')]);
    }
  }

  const pattern = new Image();
  pattern.src = 'assets/whj-transition-tile.svg';
  const allReady = Promise.all([
    isAtlas ? waitForAtlas() : waitForHome(),
    track(isOpening?document.fonts?.ready:undefined,8),
    track(isOpening?waitForImage(pattern):Promise.race([waitForImage(pattern),new Promise(r=>setTimeout(r,420))]),15),
  ]).then(() => { resourcesReady = true; });

// All coordinates are in the same 240 × 240 design grid.
// Morphing silhouettes share ten landmarks and the same clockwise winding.
const {min,max,cos,sin,PI,round,floor,hypot}=Math;
const bg='#101013',dark='#32313e',violet='#ac9bff',acid='#d4fa68',chalk='#f1f0f5';
const by=id=>siteLoader.querySelector('#whj-load-'+id),svg='http://www.w3.org/2000/svg';
const sat=x=>max(0,min(x,1)),mix=(a,b,t)=>a+(b-a)*t;
const smooth=x=>(x=sat(x),x*x*(3-2*x));
function ease(x,a=0,b=1){const t=sat((x-a)/(b-a));return t*t*t*(10+t*(6*t-15))}
function tween(t,...v){
  for(let i=2;i<v.length;i+=2)if(t<v[i])return mix(v[i-1],v[i+1],smooth((t-v[i-2])/(v[i]-v[i-2])));
  return v[v.length-1]
}
const hex={};
function tint(a,b,t){
  if(t<=0||a===b)return a;if(t>=1)return b;
  const rgb=s=>hex[s]??(hex[s]=[1,3,5].map(i=>parseInt(s.slice(i,i+2),16)));
  const x=rgb(a),y=rgb(b);
  return 'rgb('+round(mix(x[0],y[0],t))+','+round(mix(x[1],y[1],t))+','+round(mix(x[2],y[2],t))+')';
}
const fix=n=>round(n*100)/100;
function update(node,key,value){
  if(node.__cache===undefined)node.__cache=Object.create(null);
  if(node.__cache[key]!==value){node.setAttribute(key,value);node.__cache[key]=value}
}
function el(tag,root,attr={}){
  const e=document.createElementNS(svg,tag);root.append(e);
  for(const [k,v] of Object.entries(attr))update(e,k,v);
  return e
}
function plane(parent){return {root:el('g',parent),layers:[],n:0}}
const container=by('morph'),main=plane(container),cast=Array.from({length:5},()=>plane(container));
let ctx;
function start(scene,x,y,k=1,r=0){
  ctx=scene;ctx.n=0;
  update(scene.root,'display',k>0?'inline':'none');
  update(scene.root,'transform','translate('+fix(x)+' '+fix(y)+') scale('+k.toFixed(5)+') rotate('+fix(r)+') translate(-120 -120)')
}
function end(){
  const l=ctx.layers;
  for(let j=ctx.n;j<l.length;j++)update(l[j],'d','')
}
function path(d,color,transform=''){
  const i=ctx.n++;let p=ctx.layers[i];
  if(!p)p=ctx.layers[i]=el('path',ctx.root,{'fill-rule':'evenodd'});
  update(p,'d',d);update(p,'fill',color);update(p,'transform',transform)
}
const poly=pts=>'M'+pts.map(fix).join(' ')+'Z';
function local(x,y,a){return 'translate('+fix(x)+' '+fix(y)+')'+(a?' rotate('+fix(a)+')':'')}
function rect(x,y,w,h,r,color,angle=0){
  if(w<.03||h<.03)return;
  const u=fix(w/2),v=fix(h/2),s=fix(max(0,min(r,u,v)));
  if(s<.05){path(poly([-u,-v,u,-v,u,v,-u,v]),color,local(x,y,angle));return}
  const a=fix(u-s),b=fix(v-s),arc='A'+s+' '+s+' 0 0 1 ';
  path('M'+(-a)+' '+(-v)+'H'+a+arc+u+' '+(-b)+'V'+b+arc+a+' '+v+'H'+(-a)+arc+(-u)+' '+b+'V'+(-b)+arc+(-a)+' '+(-v)+'Z',color,local(x,y,angle))
}
function dot(x,y,r,color){rect(x,y,2*r,2*r,r,color)}
function segment(x,y,X,Y,w,color,rad=0){
  rect((x+X)/2,(y+Y)/2,hypot(X-x,Y-y)+rad*2,w,rad,color,Math.atan2(Y-y,X-x)*180/PI)
}
const interp=(a,b,t)=>a.map((n,i)=>mix(n,b[i],t));
// A 2-value edge is a straight cubic. A 6-value edge supplies the two control handles.
function contour(start,segments){
  let [x,y]=start;const a=[x,y];
  for(const seg of segments){
    if(seg.length===2){
      const [X,Y]=seg;a.push(mix(x,X,1/3),mix(y,Y,1/3),mix(x,X,2/3),mix(y,Y,2/3),X,Y)
    }else a.push(...seg);
    x=a[a.length-2];y=a[a.length-1]
  }
  return a
}
const paletteShape=contour([111,31],[
 [139,31,161,38,179,51],[202,67,216,89,216,113],
 [216,142,191,157,162,154],[147,152,139,148,132,155],
 [122,166,144,185,129,198],[122,205,112,208,98,208],
 [85,208,70,204,58,197],[35,184,18,155,18,121],
 [18,95,27,72,45,55],[62,39,86,31,111,31]
]);
function slab(x,y,w,h,r){
  const X=x+w,Y=y+h,v=r*.448;
  return contour([120,y],[[X-r,y],[X-v,y,X,y+v,X,y+r],[X,Y-r],[X,Y-v,X-v,Y,X-r,Y],
    [120,Y],[x+r,Y],[x+v,Y,x,Y-v,x,Y-r],[x,y+r],[x,y+v,x+v,y,x+r,y],[120,y]])
}
const boardShape=slab(15,47,210,146,13);
const aShape=contour([88,48],[[108,48],[119,84],[152,192],[117,192],[88,192],[58,192],[23,192],[53.25,93],[67,48],[88,48]]);
function shell(a,b,t){
  const p=t===0?a:t===1?b:interp(a,b,t);
  path('M'+fix(p[0])+' '+fix(p[1])+'C'+p.slice(2).map(fix).join(' ')+'Z',violet)
}
// Brush axis points from its ferrule towards the long handle.
const daubs=[[61,97,chalk],[95,65,acid],[141,68,dark],[172,101,chalk]];
const tip='M-25 -10C-41 -11 -46 -2 -59 -11C-54 4 -34 14 -25 10Z';
function brush(a,x,y){
  const r=a*PI/180,ux=cos(r),uy=sin(r);
  rect(x+ux*72,y+uy*72,151,18,9,chalk,a);
  rect(x-ux*12,y-uy*12,25,20,0,dark,a);
  path(tip,acid,local(x,y,a))
}
function palette(t){
  shell(paletteShape,paletteShape,0);
  for(const [x,y,col] of daubs)dot(x,y,12.7,col);
  dot(87,174,13,bg);
  const p=tween(t,0,0,.13,1,.28,-.45,.46,1,.60,-.45,.78,0);
  brush(-56+10*p,109+11*p,149+6*p)
}
const keyLoc=[];
for(let r=0;r<3;r++)for(let j=0;j<7;j++)keyLoc.push([44+25.3*j,76+29*r,19,19,r===0&&j===0?acid:chalk]);
keyLoc.push([44,163,19,19,violet],[69.3,163,19,19,chalk],[132.5,163,95,19,acid],[195.8,163,19,19,violet]);
function key(p,press=0){
  const [x,y,w,h,col]=p;
  rect(x,y+press*2,w*(1-.12*press),h*(1-.31*press),2.25,tint(col,col===acid?chalk:acid,press))
}
function board(t){
  shell(boardShape,boardShape,0);rect(120,120,193,129,6,dark);
  for(let i=0;i<25;i++){
    const tap=[2,10,12,23].indexOf(i);
    key(keyLoc[i],tap<0?0:tween(t-tap*.16,0,0,.065,1,.12,.9,.21,0))
  }
}
function paletteBoard(t){
  const p=ease(t,.04,.93),g=ease(t,.37,.91);
  shell(paletteShape,boardShape,p);
  // The thumb hole opens into the keyboard bed.
  rect(mix(87,120,g),mix(174,120,g),mix(26,193,g),mix(26,129,g),mix(13,6,g),tint(bg,dark,p));
  const mapped=[7,0,4,13];
  for(let j=0;j<21;j++){
    if(mapped.includes(j))continue;
    const [x,y,w,h,col]=keyLoc[j],k=ease(t,.44+.018*(j%7)+floor(j/7)*.024,.92+.008*(j%7));
    rect(x,mix(134,y,k),w*k,h*k,2,col)
  }
  for(let n=0;n<4;n++){
    const [x,y,col]=daubs[n],[X,Y,w,h,C]=keyLoc[mapped[n]];
    rect(mix(x,X,p),mix(y,Y,p),mix(25.4,w,p),mix(25.4,h,p),mix(12.7,2.25,p),tint(col,C,g))
  }
  const u=ease(t,0,.83),v=ease(t,.47,.96),bend=sin(u*PI),ang=-56*(1-u);
  const x=mix(109,85,u)+6*bend,y=mix(149,163,u)-22*bend;
  const dx=cos(ang*PI/180),dy=sin(ang*PI/180);
  const len=mix(151,95,u),mid=mix(72,47.5,u);
  rect(x+mid*dx,y+mid*dy,len,mix(18,19,u),mix(9,2.25,u),tint(chalk,acid,v),ang);
  rect(x-12*dx-3.7*u,y-12*dy,25-6*u,20-u,2.25*u,tint(dark,chalk,v),ang);
  const nib=interp([-25,-10,-41,-11,-46,-2,-59,-11,-56.5,-3.5,-50.25,2.75,-43.375,6.625,-36.5,10.5,-29,12,-25,10],[-31.5,-9.5,-38,-9.5,-44,-9.5,-50.5,-9.5,-50.5,-3,-50.5,3,-50.5,9.5,-44,9.5,-38,9.5,-31.5,9.5],u);
  if(u<1)path('M'+nib.slice(0,2).map(fix).join(' ')+'C'+nib.slice(2).map(fix).join(' ')+'Z',tint(acid,violet,g),local(x,y,ang));
  else rect(44,163,19,19,2.25,violet);
  rect(195.8,163,19*v,19*v,2.25,violet)
}

const frameX=[49,120,191],edgeColors=[chalk,acid,chalk];
function aperture(j,x,y,w,h,k){
  if(k<=0)return;
  rect(x,y,w,h,0,edgeColors[j]);
  const side=j<2?1:-1;
  rect(x+side*2.5*k,y+side*2.5*k,w-5*k,h-5*k,0,bg)
}
function boardFilm(t){
  const a=ease(t,0,.95),b=ease(t,.16,.94);
  rect(120,120,210+10*a,146-2*a,13-11*a,violet);
  // Unthread the top row and split its caps to make the perforations.
  if(b<1)rect(120,120,193*(1-b),129*(1-b),6*(1-b),dark);
  for(let j=0;j<13;j++){
    const x=24+16*j,top=keyLoc[floor(j/2)],index=j<2?21:j<4?22:j<11?23:24;
    const [bx,by,bw,bh,col]=keyLoc[index];
    const k=ease(t,(j%2)*.08+.008*j,.84+.01*j);
    rect(mix(top[0],x,k),mix(top[1],61,k),mix(top[2],9.3,k),mix(top[3],9,k),mix(2.25,1,k),tint(top[4],bg,k));
    const q=ease(t,.008*(12-j),.83+.008*(12-j));
    const dx=index===23?(j-7)*12.56:0;
    rect(mix(bx+dx,x,q),mix(by,179,q),mix(index===23?19.6:bw,9.3,q),mix(bh,9,q),mix(2.25,1,q),tint(col,bg,q))
  }
  for(let j=0;j<3;j++){
    const k=ease(t,.02+j*.065,.78+j*.08);
    const border=ease(t,.32+j*.08,.89+j*.045);
    // Let the caps become the dark film windows before they expand.
    const keyFill=tint(chalk,bg,ease(k,.015,.69));
    const cols=j===0?[0,1]:j===1?[2,3,4]:[5,6];
    if(k<1){
      for(const m of cols)for(let row=1;row<=2;row++){
        const [x,y]=keyLoc[7*row+m];
        const X=frameX[j],Y=120;
        rect(mix(x,X,k),mix(y,Y,k),mix(19,63,k),mix(19,94,k),2.25*(1-k),keyFill)
      }
    }
    aperture(j,frameX[j],120,63*min(1,border*2),94*min(1,border*2),border)
  }
}
function strip(){
  rect(120,120,220,144,2,violet);
  for(let j=0;j<13;j++)for(const y of [61,179])rect(24+16*j,y,9.3,9,1,bg);
  for(let j=0;j<3;j++)aperture(j,frameX[j],120,63,94,1)
}
const upper=plane(container),lower=plane(container),blade=plane(container);
for(const [panel,id,d] of [[upper,'whj-load-high','M10 48H230V192Z'],[lower,'whj-load-low','M10 48V192H230Z']]){
  const clip=el('clipPath',siteLoader.querySelector('defs'),{id});
  el('path',clip,{d});
  update(panel.root,'clip-path','url(#'+id+')')
}
const cutX=5.14,cutY=7.85;
const holeX=(j,top,k=1)=>24+16*j+((top?12:0)-j)*1.66*k;
function cutPanel(side,inset,seal){
  rect(120,120,220,144,2*(1-inset),violet);
  if(seal<1){
    for(let j=0;j<3;j++)aperture(j,frameX[j],120,63,94,1);
    // The solid margin grows from the same diagonal as the blade.
    if(seal>0){
      const x=220*seal,y=144*seal;
      path(poly([10,48,10+x,48,230,192-y,230,192,230-x,192,10,48+y]),violet)
    }
  }
  for(const top of [true,false]){
    if(side && side!==(top?1:-1))continue;
    for(let j=0;j<13;j++)rect(holeX(j,top,inset),top?61:179,9.3,9,1,bg)
  }
}
function cutFilm(t,Y){
  const stroke=ease(t,.065,.435),tail=ease(t,.24,.516);
  const inset=ease(t,0,.30),seal=ease(t,.42,.95);
  const split=tween(t,.407,0,.70,1.12,.92,1);
  const parent=ctx;
  if(!split)cutPanel(0,inset,seal);
  else for(const [panel,sign] of [[upper,1],[lower,-1]]){
    start(panel,sign*cutX*split,Y-sign*cutY*split);
    cutPanel(sign,inset,seal);
    end()
  }
  if(stroke-tail>.003){
    start(blade,0,Y);
    const at=s=>mix(-.045,1.045,s),a=at(tail),b=at(stroke);
    segment(10+220*a,48+144*a,10+220*b,48+144*b,(3.4+2*sin(PI*stroke))*(1-ease(t,.39,.516)),acid);
    end()
  }
  // single() must end the parent too, even after a frame drawn on the blade layer.
  ctx=parent
}
const tickLengths=[15,8,15,8,15,8,15];
const slot=[75,111,75,171,135,171],eye=[88,86,73,136,103,136];
function ruleMarks(q){
  for(let j=0;j<7;j++){
    const len=tickLengths[j];
    rect(36+len*q/2,60+20*j,len*q,3.4,0,dark);
    rect(75+20*j,208-len*q/2,3.4,len*q,0,dark)
  }
}
function filmRule(t){
  const slide=ease(t,0,.91),fold=ease(t,.015,.62);
  const x=mix(10-cutX,31,slide),y=mix(48+cutY,20,slide);
  const right=mix(230-cutX,223,slide),base=mix(192+cutY,212,slide);
  // Draw one silhouette with a narrowing cut. Two touching, antialiased
  // triangles would otherwise leave a hairline seam as the fold closes.
  if(fold<1){
    const gap=1-ease(t,.015,.43);
    const ax=x+2*gap*cutX,ay=y-2*gap*cutY;
    const cx=right+2*gap*cutX,cy=base-2*gap*cutY;
    const bx=mix(230+cutX,mix(ax,cx,.63),fold),by=mix(48-cutY,mix(ay,cy,.63),fold);
    path(poly([x,y,ax,ay,bx,by,cx,cy,right,base,x,base]),violet);
    if(gap>.025){
      const u=(right-x)*.025,v=(base-y)*.025;
      path(poly([ax-u,ay-v,cx+u,cy+v,right+u,base+v,x-u,y-v]),tint(violet,bg,ease(gap,.025,.15)))
    }
    const k=1-ease(t,0,.36);
    if(k>0){
      const angle=Math.atan2(by-ay,bx-ax),length=hypot(bx-ax,by-ay);
      for(let j=0;j<13;j++){
        const u=(holeX(j,true)-10)/220;
        rect(mix(ax,bx,u)-13*k*sin(angle),mix(ay,by,u)+13*k*cos(angle),
          9.3*length/220,9*k,k,bg,angle*180/PI)
      }
    }
  }else path(poly([x,y,x,base,right,base]),violet);
  // The lower perforations stay on the edge. Every second one retracts.
  const p=ease(t,.08,.83),keep=1-ease(t,.03,.43);
  for(let j=0;j<13;j++){
    const even=j%2===0,k=even?1:keep;
    const len=mix(9,even?tickLengths[j/2]:9,p)*k;
    const cx=mix(holeX(j,false)-cutX,75+10*j,p);
    rect(cx,base-mix(8.5,4,p)-len/2,mix(9.3,3.4,p)*k,len,(1-p)*k,tint(bg,dark,p))
  }
  const f=ease(t,.22,.93);
  path(poly(interp([93,151,93,151,93,151],slot,f)),bg);
  for(let j=0;j<7;j++){
    const len=tickLengths[j]*ease(t,.26+.04*(6-j),.64+.04*(6-j));
    rect(x+5+len/2,mix(y,base,(40+20*j)/192),len,3.4,0,dark)
  }
  rect(x,base-(base-y)*f/2,9*f,(base-y)*f,0,chalk);
  rect(x+(right-x)*f/2,base,(right-x)*f+9*f,9*f,0,chalk);
  dot(x+22,y+27,5.6*ease(t,.55,.94),acid)
}
function rule(t){
  const r=tween(t,0,0,.125,-11,.27,8,.44,-7,.60,4,.79,0);
  update(ctx.root,'transform',ctx.root.__cache.transform+' rotate('+fix(r)+' 111 147)');
  path('M31 20V212H223Z',violet);
  path(poly(slot),bg);ruleMarks(1);
  rect(31,116,9,192,0,chalk);rect(127,212,201,9,0,chalk);dot(53,47,5.6,acid)
}
function ruleAI(t){
  // Tilt the upright edge into the A. Its two white measuring edges become the I and crossbar.
  const p=ease(t,.03,.92),f=ease(t,.29,.94),z=ease(t,0,.8);
  const top=mix(20,48,p),bottom=mix(212,192,p),left=mix(31,23,p),right=mix(223,152,p);
  path(poly([mix(31,67,p),top,mix(31,108,p),top,right,bottom,left,bottom]),violet);
  path(poly(interp(slot,eye,p)),bg);
  path(poly([58,192,58+9*f,192-28*f,108+1*f,192-28*f,117,192]),bg);
  if(z<1){
    for(let j=0;j<7;j++){
      const len=tickLengths[j],m=1-z;
      rect(mix(36+len/2,194,z),mix(60+20*j,54+j*19,z),len*m,3.4*m,0,dark);
      rect(mix(75+20*j,194,z),mix(208-len/2,178-j*19,z),3.4*m,len*m,0,dark)
    }
  }
  const a=ease(t,.03,.8);
  rect(mix(31,88,a),mix(116,156,a),mix(192,46,a),mix(9,16,a),0,tint(chalk,acid,a),90*(1-a));
  const v=ease(t,.06,.98);
  const angle=-90*v,len=mix(201,144,v);
  rect(mix(127,192,v)+sin(PI*v)*12,mix(212,120,v),len,mix(9,36,v),0,chalk,angle);
  const q=ease(t,.025,.94);
  rect(mix(53,192,q),mix(47,63,q)-sin(PI*q)*24,mix(11.2,36,q),mix(11.2,30,q),5.6*(1-q),acid)
}
function ai(t){
  const flash=tween(t,0,0,.19,0,.36,1,.43,.93,.68,0);
  path('M23 192L67 48H108L152 192H117L109 164H67L58 192Z',tint(violet,chalk,flash));
  path(poly(eye),bg);
  rect(88,156,46+flash*9,16,0,acid);
  rect(192,120,36,144,0,tint(chalk,acid,flash));
  rect(192,63-flash*6,36,30,0,tint(acid,chalk,flash))
}
function aiPalette(t){
  const p=ease(t,.13,.96),k=ease(t,0,.86);
  shell(aShape,paletteShape,p);
  const top=mix(164,192,ease(t,0,.29));
  if(top<192)path(poly([58,192,67,top,109,top,117,192]),bg);
  // The counter of the A rounds out into the thumb hole.
  const h=ease(t,.06,.91);
  const tri=contour([88,86],[[80.5,111],[73,136],[88,136],[103,136],[95.5,111],[88,86]]);
  const circ=contour([87,161],[[82.4,161,78,163.5,75.74,167.5],[73.42,171.5,73.42,176.5,75.74,180.5],[78,184.5,82.4,187,87,187],[91.6,187,96,184.5,98.26,180.5],[100.58,176.5,100.58,171.5,98.26,167.5],[96,163.5,91.6,161,87,161]]);
  const v=interp(tri,circ,h);path('M'+v.slice(0,2).map(fix).join(' ')+'C'+v.slice(2).map(fix).join(' ')+'Z',bg);
  for(let j=0;j<4;j++){
    const [x,y,col]=daubs[j],d=ease(t,.15+.048*j,.73+.063*j);
    if(j===1)rect(mix(88,x,d),mix(156,y,d),mix(46,25.4,d),mix(16,25.4,d),12.7*d,acid);
    else dot(mix(88,x,d),mix(156,y,d),12.7*d,col)
  }
  const a=-90+34*k,ux=cos(a*PI/180),uy=sin(a*PI/180),bx=mix(192,109,k),by=mix(192,149,k);
  rect(bx+ux*72,by+uy*72,mix(144,151,k),mix(36,18,k),9*k,chalk,a);
  const slide=ease(t,0,.73);
  const d=mix(129,-38,slide);
  const ferrule=ease(t,.42,.94);
  rect(bx-ux*12,by-uy*12,25*ferrule,20*ferrule,0,dark,a);
  const cap=[d+15,-18,d+5,-18,d-5,-18,d-15,-18,d-15,-6,d-15,6,d-15,18,d-5,18,d+5,18,d+15,18];
  const nib=interp(cap,[-25,-10,-41,-11,-46,-2,-59,-11,-56.5,-3.5,-50.25,2.75,-43.375,6.625,-36.5,10.5,-29,12,-25,10],ease(t,.46,.98));
  path('M'+nib.slice(0,2).map(fix).join(' ')+'C'+nib.slice(2).map(fix).join(' ')+'Z',acid,local(bx,by,a))
}

// No cross-fades between tools. Each change runs from the resting geometry of
// tool N to that of N+1. A complete loop includes the join from AI to palette.
const CY=-24,beat=1.10,cycle=beat*5,finale=1.15;
const rests=[palette,board,strip,rule,ai],bridges=[paletteBoard,boardFilm,filmRule,ruleAI,aiPalette];
function meter(p,opacity){
  update(by('meta'),'aria-valuenow',round(100*sat(p)));
  update(by('meta'),'opacity',opacity.toFixed(3));
  update(by('progress'),'width',fix(316*sat(p)))
}
function hideCut(){for(const a of [upper,lower,blade])update(a.root,'display','none')}
function single(t,val){
  const frame=t/beat,i=floor(frame)%5,q=frame-floor(frame);
  const active=i===2?.52:.51;
  const action=min(1,q/active),swap=sat((q-active)/(1-active));
  const bounce=sin(PI*swap);
  start(main,0,CY,1-(i===2?0:.022)*bounce);
  if(q<active){
    if(i===2)cutFilm(action,CY);
    else rests[i](action)
  }else bridges[i](swap);
  end();meter(val,1)
}
let anchor=0;
function row(e){
  const gap=min(113,(innerWidth/unit-36)/5);
  const spread=ease(e,0,.75);
  const finalSize=gap*.37/113,k=mix(1,finalSize,spread);
  const center=CY*(1-spread);
  // The last tool in a slow connection stays in view as the remaining tools unfold.
  update(main.root,'display','none');
  for(let j=0;j<5;j++){
    const a=spread*ease(e,.02+.025*j,.34+.032*j);
    const size=j!==anchor?finalSize*a:k;
    const h=j!==anchor?-sin(PI*a)*(4+j*2):0;
    const x=gap*(j-2)*spread+Math.sign(j-anchor)*(1-spread)*108;
    start(cast[j],x,center+h,size);
    if(size>0)rests[j](0);
    end()
  }
  meter(1,1-ease(e,0,.31))
}
let unit;
function layout(){
  unit=min(innerHeight/635,innerWidth/405,1.32);
  const stage=by('stage');
  stage.style.width=800*unit+'px';stage.style.height=456*unit+'px'
}
function render(t,value,exit=false){
  hideCut();
  if(exit){row(t);return}
  for(const obj of cast)update(obj.root,'display','none');
  single(t%cycle,value)
}

  function finish() {
    removeEventListener('resize',layout);
    standby();
    blockedContent.forEach(element => { element.inert = false; });
    document.body.classList.remove('is-loading');
    document.body.setAttribute('aria-busy', 'false');
    dispatchEvent(new Event('site:ready'));
  }


  // The fold is independent of resource loading. Move the camera only while
  // the opaque WHJ pattern covers both screens.
  async function playTurn(layer,change){
    const panels=[...layer.querySelectorAll('.loader-turn-pattern,.loader-turn-sheet')];
    const settle=()=>Promise.allSettled(panels.flatMap(p=>p.getAnimations().map(a=>a.finished)));
    layer.dataset.mode='transition';
    layer.getBoundingClientRect();
    layer.classList.add('is-turning');
    await settle();
    if(change){
      change();
      await nextFrame();
    }
    layer.classList.add('is-revealing');
    await settle();
  }

  const fold=document.createElement('div');
  fold.className='site-loader screen-fold';
  fold.dataset.flow='route';
  fold.setAttribute('aria-hidden','true');
  fold.append(siteLoader.querySelector('.loader-turn').cloneNode(true));
  const entryFold=fold.cloneNode(true);
  entryFold.classList.add('entry-fold');
  let nextScreen=null;
  async function turnScreen(change){
    if(pending)return;
    if(motionOff||document.hidden){change();return}
    nextScreen=change;
    if(fold.isConnected)return;
    (document.querySelector('dialog[open]')||document.body).append(fold);
    try{
      await playTurn(fold,()=>{
        const commit=nextScreen;
        nextScreen=null;
        commit();
      });
    }finally{
      fold.remove();
      fold.classList.remove('is-turning','is-revealing');
      if(nextScreen)turnScreen(nextScreen);
    }
  }
  function showSection(target){
    if(target.id==='images')target.dispatchEvent(new Event('gallery:prepare'));
    turnScreen(()=>target.scrollIntoView({behavior:'instant',block:'start'}));
  }
  document.addEventListener('click',event=>{
    if(event.defaultPrevented||event.button||event.metaKey||event.ctrlKey||event.altKey||event.shiftKey)return;
    const a=event.target.closest('.topbar a[href^="#"],.space-next,.portfolio-page a[href^="#"]:not(.skip-link)');
    if(!a||!a.hash||a.target||a.hasAttribute('download'))return;
    const target=document.getElementById(a.hash.slice(1));
    if(!target)return;
    event.preventDefault();
    if(location.hash!==a.hash)history.pushState({...history.state,whjSection:a.hash},'',a.hash);
    showSection(target);
  });
  addEventListener('popstate',()=>{
    if(siteLoader.dataset.mode!=='standby'||pending)return;
    const section=document.getElementById(location.hash.slice(1)||'top');
    if(section)showSection(section);
  });
  addEventListener('pageshow',event=>{
    if(!event.persisted)return;
    clearDeparture();
    if(siteLoader.dataset.mode==='standby')turnScreen(()=>{});
  });
  async function runLoader(){
    siteLoader.dataset.mode='loading';
    layout();
    addEventListener('resize',layout);
    let elapsed=lastFrame,progress=resume?transitProgress(elapsed):0;
    render(elapsed,progress);
    if(motionOff){await allReady;finish();return}

    // Only the first home visit has a minimum running time. The resource
    // counter never resets between loops and only reaches 100% when ready.
    let last=await nextFrame(),stopAt=null;
    while(true){
      const now=await nextFrame();
      if(mobile&&(!resourcesReady||isOpening)&&now-last<32)continue;
      const dt=min(.08,max(0,(now-last)/1000));
      last=now;
      if(resourcesReady && stopAt===null){
        stopAt=isOpening?max(cycle,Math.ceil(elapsed/beat)*beat):elapsed;
      }
      elapsed=stopAt===null?elapsed+dt:min(stopAt,elapsed+dt);
      const ready=resourcesReady?1:min(.96,.035+loadedWeight/100);
      const limit=isOpening?sat(elapsed/(cycle-.12)):1;
      progress=max(progress,min(ready,limit,progress+dt*(isOpening?1.6:6)));
      const ended=stopAt!==null && elapsed>=stopAt;
      const roundNumber=String(max(1,Math.ceil(elapsed/cycle)));
      if(siteLoader.dataset.cycle!==roundNumber)siteLoader.dataset.cycle=roundNumber;
      render(elapsed,ended?1:progress);
      if(ended)break;
    }
    siteLoader.dataset.mode='entering';
    if(isOpening){
      anchor=round(elapsed/beat)%5;
      let e=0;
      while(e<finale){
        const now=await nextFrame();
        if(mobile&&now-last<32)continue;
        e+=min(.08,max(0,(now-last)/1000));
        last=now;
        render(e,1,true)
      }
      try{sessionStorage.setItem(openingKey,'1')}catch{}
    }
    await playTurn(siteLoader);
    finish();
  }


  runLoader().catch(error => {
    console.error('Loading sequence failed:', error);
    finish();
  });
};
