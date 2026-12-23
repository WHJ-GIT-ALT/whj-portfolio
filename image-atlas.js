import {createPictureViewer} from './atlas-picture-viewer.js?v=instant-1';
import {atlasTiles,images,measureAtlas} from './image-atlas-layout.js?v=review-2';

const viewport = document.querySelector('.atlas-viewport');
const edgeMotion = viewport.querySelector('.atlas-edge-motion');
const wall = viewport.querySelector('.atlas-wall');
const viewer = document.querySelector('.image-viewer');


const touch=matchMedia('(hover:none) and (pointer:coarse)').matches;
const motion = matchMedia('(prefers-reduced-motion:reduce)');
const eye = viewport.querySelector('.atlas-eye');
const lid = eye.querySelector('.eye-lid');
const picture = createPictureViewer(viewer,motion);

// Suppress browser gestures without canceling the pointer or click events
// used to steer the canvas and open a picture.
document.addEventListener('dragstart',event=>event.preventDefault());
document.addEventListener('selectstart',event=>event.preventDefault());
document.addEventListener('wheel',event => {
  if (event.ctrlKey || event.metaKey) event.preventDefault();
},{passive:false,capture:true});
document.addEventListener('keydown',event => {
  if (!(event.ctrlKey || event.metaKey)) return;
  if (['+','=','-','_','0'].includes(event.key) ||
      ['NumpadAdd','NumpadSubtract','Numpad0'].includes(event.code)) event.preventDefault();
},{capture:true});
for (const event of ['gesturestart','gesturechange']) {
  document.addEventListener(event,e=>e.preventDefault(),{passive:false});
}
const mounted = new Map();
const camera = {x:0,y:0};
let origin=null, coverage=null;
const velocity = {x:0,y:0};
let drag;
let glide;
let suppressClick = false;
let frame = 0;
let lastFrame = 0;
let width, height, layout;


let holdTimer;

function measure() {
  width = viewport.clientWidth;
  height = viewport.clientHeight;
  layout = measureAtlas(width,height);
  origin=coverage=null;
  wall.style.setProperty('--atlas-tile-width',`${layout.tileWidth}px`);
  wall.style.setProperty('--atlas-tile-height',`${layout.tileHeight}px`);
}

function draw(firstPaint = false) {
  // Move one wall. Only reconcile cards near the edge of the mounted area.
  const rebase=!origin||Math.abs(camera.x-origin.x)>4096||Math.abs(camera.y-origin.y)>4096;
  if(rebase)origin={...camera};
  const dx=camera.x-origin.x,dy=camera.y-origin.y;
  wall.style.transform=`translate3d(${dx}px,${dy}px,0)`;
  if(!rebase&&coverage&&Math.abs(camera.x-coverage.x)<coverage.slack&&Math.abs(camera.y-coverage.y)<coverage.slack)return;
  const alive = new Set();
  const initial = [];
  const speed = glide?.speed ?? Math.hypot(velocity.x,velocity.y);
  const margin = firstPaint ? 28 : Math.min(touch?260:420,Math.max(130,speed*.12));
  coverage={...camera,slack:firstPaint?1:Math.min(90,margin*.4)};
  for (const {key,index,x,y} of atlasTiles(layout,camera,margin)) {
    alive.add(key);
    let card = mounted.get(key);
    if (!card) {
      const item = images[index];
      card = document.createElement('button');
      card.type = 'button';
      card.className = 'atlas-tile';
      card.dataset.index = index;
      card.setAttribute('aria-label',`查看 ${item.title}`);
      const image = document.createElement('img');
      image.alt = '';
      image.draggable = false;
      image.decoding = 'async';
      if (firstPaint) {
        const visible = x < width && x+layout.tileWidth > 0 && y < height && y+layout.tileHeight > 0;
        image.fetchPriority = visible ? 'high' : 'low';
        if (visible) initial.push(image);
      }
      image.src = item.preview;
      card.append(image);
      wall.append(card);
      mounted.set(key,card);
    }
    if(rebase||!card.style.transform)card.style.transform = `translate(${x-dx}px,${y-dy}px)`;
  }
  for (const [key,card] of mounted) {
    if (alive.has(key)) continue;
    card.remove();
    mounted.delete(key);
  }
  return initial;
}

function tick(now) {
  frame = 0;
  const dt = lastFrame ? Math.min(.04,(now-lastFrame)/1000) : .016;
  if (drag?.held) {
    const dx = drag.x-width/2, dy = drag.y-height/2;
    const distance = Math.hypot(dx,dy);
    // Normalize against the screen edge in the direction of the pointer.
    // Diagonal steering reaches full speed when either axis reaches an edge.
    const edge = Math.max(Math.abs(dx)/Math.max(1,width/2),Math.abs(dy)/Math.max(1,height/2));
    const pull = Math.min(1,Math.max(0,(edge-.055)/.945));
    const impulse = motion.matches ? 0 : drag.speed*Math.exp(-Math.max(0,now-drag.last)/170);
    const edgeBurst = Math.min(1,Math.max(0,(edge-.74)/.26));
    const sprint = motion.matches ? 0 : 3120*edgeBurst**2*(3-2*edgeBurst);
    const pace = (motion.matches ? 540 : 1380)*pull**1.28*(1+Math.min(.45,impulse/3000)) + sprint;
    const response = 1-Math.exp(-dt*16);
    // Steering describes where the viewer looks; artwork passes the other way.
    velocity.x += (-dx/Math.max(1,distance)*pace-velocity.x)*response;
    velocity.y += (-dy/Math.max(1,distance)*pace-velocity.y)*response;
    camera.x += velocity.x*dt;
    camera.y += velocity.y*dt;
    look(dx,dy,pace);
    if (!motion.matches) setEdgeBlur(Math.hypot(velocity.x,velocity.y));
    if (pull || Math.hypot(velocity.x,velocity.y)>2) {
      lastFrame = now;
      schedule();
    } else {
      stop();
      setEdgeBlur(0);
    }
  } else if (glide) {
    const t = Math.min(1,Math.max(0,(now-glide.start)/glide.duration));
    const remaining = 1-t*t*(3-2*t);
    const travel = glide.duration/1000*(t-t**3+.5*t**4);
    camera.x = glide.x+glide.vx*travel;
    camera.y = glide.y+glide.vy*travel;
    setEdgeBlur(glide.speed*remaining);
    if (t < 1) schedule();
    else stop();
  } else {
    lastFrame = 0;
  }
  draw();
}
function schedule() {
  if (!frame) frame = requestAnimationFrame(tick);
}
function stop() {
  velocity.x = velocity.y = lastFrame = 0;
  if (glide) setEdgeBlur(0);
  glide = undefined;
}

function updateEye(event) {
  if (event.pointerType !== 'mouse' || viewer.open) return;
  viewport.classList.add('has-eye');
  eye.style.transform = `translate3d(${event.clientX}px,${event.clientY}px,0)`;
}
function look(dx,dy,speed) {
  if(touch)return;
  const distance = Math.hypot(dx,dy);
  const amount = Math.min(6,2+speed/410);
  eye.style.setProperty('--look-x',`${dx/Math.max(1,distance)*amount}px`);
  eye.style.setProperty('--look-y',`${dy/Math.max(1,distance)*amount*.72}px`);
}
function setEdgeBlur(speed) {
  const moving = speed > 55;
  viewport.classList.toggle('has-edge-motion',moving);
  if(touch)return;
  const value = `${moving ? Math.min(3.4,speed/470).toFixed(1) : 0}px`;
  if (edgeMotion.style.getPropertyValue('--edge-blur') !== value) edgeMotion.style.setProperty('--edge-blur',value);
}
async function blink() {
  if (motion.matches || !viewport.classList.contains('has-eye')) return;
  const animation = lid.animate([
    {transform:'scaleY(.77)'},
    {transform:'scaleY(.06)',offset:.46},
    {transform:'scaleY(.77)'},
  ],{duration:145,easing:'ease-in-out'});
  await animation.finished.catch(()=>{});
}

viewport.addEventListener('pointerenter',updateEye);
viewport.addEventListener('pointerleave',() => {
  if (!drag?.moved) viewport.classList.remove('has-eye');
});
viewport.addEventListener('pointerdown',event => {
  if (event.button !== 0 || drag || viewer.open) return;
  stop();
  suppressClick = false;
  drag = {id:event.pointerId,x:event.clientX,y:event.clientY,
    startX:event.clientX,startY:event.clientY,last:performance.now(),speed:0,moved:false,held:false};
  updateEye(event);
  holdTimer = setTimeout(()=> {
    if (!drag) return;
    drag.held = true;
    try { viewport.setPointerCapture(drag.id); } catch {}
    viewport.classList.add('is-looking','is-grabbing');
    schedule();
  },170);
});
viewport.addEventListener('pointermove',event => {
  updateEye(event);
  if (!drag || drag.id !== event.pointerId) return;
  const now = performance.now();
  const dx = event.clientX-drag.x, dy = event.clientY-drag.y;
  const dt = Math.max(.008,(now-drag.last)/1000);
  drag.moved ||= Math.hypot(event.clientX-drag.startX,event.clientY-drag.startY)>=6;
  Object.assign(drag,{x:event.clientX,y:event.clientY,last:now,speed:Math.min(3500,Math.hypot(dx,dy)/dt)});
  if (drag.held) schedule();
});
function endDrag(event) {
  if (!drag || drag.id !== event.pointerId) return;
  clearTimeout(holdTimer);
  suppressClick = drag.moved || drag.held;
  const speed = Math.hypot(velocity.x,velocity.y);
  const coast = drag.held && event.type === 'pointerup' && !motion.matches && speed > 18
    ? {
      x:camera.x,y:camera.y,vx:velocity.x,vy:velocity.y,speed,
      start:performance.now(),duration:170+420*speed/(speed+1100),
    } : undefined;
  stop();
  glide = coast;
  drag = undefined;
  viewport.classList.remove('is-grabbing','is-looking');
  if (event.type !== 'pointerup' || event.clientX < 0 || event.clientY < 0 ||
      event.clientX >= width || event.clientY >= height) viewport.classList.remove('has-eye');
  look(0,0,0);
  if (!glide) setEdgeBlur(0);
  schedule();
}
for (const event of ['pointerup','pointercancel','lostpointercapture']) window.addEventListener(event,endDrag);
window.addEventListener('blur',() => {
  if (drag) endDrag({type:'blur',pointerId:drag.id});
  viewport.classList.remove('has-eye');
});

viewport.addEventListener('wheel',event => {
  if (!event.ctrlKey) event.preventDefault();
},{passive:false});
viewport.addEventListener('keydown',event => {
  if (drag) return;
  const step = {ArrowLeft:[110,0],ArrowRight:[-110,0],ArrowUp:[0,110],ArrowDown:[0,-110]}[event.key];
  if (!step) return;
  event.preventDefault();
  stop();
  camera.x += step[0];
  camera.y += step[1];
  schedule();
});

viewport.addEventListener('click',event => {
  const card = event.target.closest('.atlas-tile');
  if (viewer.open || (suppressClick && event.detail)) return;
  if (event.detail) void blink();
  if (!card) return;
  stop();
  picture.select(card,images[Number(card.dataset.index)]);
});
viewport.addEventListener('contextmenu',event => {
  const card = event.target.closest('.atlas-tile');
  if (!card || !picture.pending) return;
  event.preventDefault();
  stop();
  picture.select(card,images[Number(card.dataset.index)]);
});
window.addEventListener('resize',() => { measure(); schedule(); },{passive:true});

measure();
const initial = draw(true);
dispatchEvent(new CustomEvent('atlas:mounted',{detail:initial}));
window.addEventListener('site:ready',()=>{coverage=null;schedule()},{once:true});
