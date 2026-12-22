import {advanceSharkBody,createSharkRenderer,makeSharkPose,sharkColliders} from './video-shark.js?v=flow-5';
import {planSwimRoute,steerIntoWater} from './video-swim-route.js?v=shark-half-turn-3';

const clamp = (value,min,max) => Math.max(min,Math.min(value,max));
const turn = angle => Math.atan2(Math.sin(angle),Math.cos(angle));
const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);

export function createVideoBoat(section,cursor,reducedMotion) {
  const fin = section.querySelector('[data-video-fin]');
  let drawShark;
  let field;
  let viewport;
  let mode;
  let pointer;
  let target;
  let planTarget;
  let submergedAt;
  let heading = 0;
  let pose;
  let route;
  let previousSide = 0;
  let frame = 0;
  let lastFrame = 0;
  let nextPlan = 0;
  let surface = false;
  let dive = 1;
  let diveFrame = 0;
  let diveTime = 0;
  let paintFrame = 0;
  let lastRipple = -Infinity;

  const image=fin.querySelector('img');
  image.addEventListener('load',queuePaint);
  // Prepare the first mesh before the boat is visible, only on pointer devices.
  if(matchMedia('(hover:hover) and (pointer:fine)').matches){
    const warm=()=>{
      if(drawShark || document.hidden || !fin.clientWidth)return;
      drawShark=createSharkRenderer(fin);
      drawShark(makeSharkPose(0,0,0,fin.clientWidth));
    };
    const nearby=new IntersectionObserver(([entry])=>{
      if(!entry.isIntersecting)return;
      nearby.disconnect();
      image.loading='eager';
      image.decode().then(()=>{
        if(window.requestIdleCallback)requestIdleCallback(warm,{timeout:500});
        else setTimeout(warm,40);
      }).catch(()=>{});
    },{rootMargin:'2200px 0px'});
    nearby.observe(section);
  }

  function animateDive(now) {
    diveFrame = 0;
    const end = surface ? 0 : 1;
    const duration = surface ? 270 : 760;
    const step = reducedMotion.matches ? 1 : Math.max(0,now-diveTime)/duration;
    diveTime = now;
    const wasHidden = dive === 1;
    dive = clamp(dive+(surface ? -step : step),0,1);
    fin.style.opacity = 1-dive;
    if (dive === 1) fin.classList.remove('is-drawn');
    else if (wasHidden) queuePaint();
    if (dive !== end) diveFrame = requestAnimationFrame(animateDive);
  }

  function setSurface(visible) {
    if (surface === visible) return;
    if (!visible && mode && dive < 1) ripple();
    surface = visible;
    fin.classList.toggle('is-surfaced',visible);
    fin.classList.toggle('is-diving',!visible);
    if (!diveFrame) {
      diveTime = performance.now();
      diveFrame = requestAnimationFrame(animateDive);
    }
  }

  function ripple() {
    const now = performance.now();
    if (!pose || reducedMotion.matches || now-lastRipple < 520) return;
    const x = pose.x-Math.cos(pose.angle)*pose.width*.28;
    const y = pose.y-Math.sin(pose.angle)*pose.width*.28;
    if (x < viewport.left || x > viewport.right || y < viewport.top || y > viewport.bottom) return;
    lastRipple = now;

    const ring = document.createElement('span');
    ring.className = 'video-shark-ripple';
    ring.style.left = `${x}px`;
    ring.style.top = `${y}px`;
    fin.parentElement.append(ring);
    ring.addEventListener('animationend',event => {
      if (event.pseudoElement === '::after') ring.remove();
    });
  }

  function measure(bounds,navBottom) {
    field = {width:bounds.width,height:bounds.height};
    viewport = {
      left:Math.max(0,-bounds.left),
      right:Math.min(field.width,innerWidth-bounds.left),
      top:Math.max(0,navBottom-bounds.top),
      bottom:Math.min(field.height,innerHeight-bounds.top),
    };
  }

  function fits(next) {
    return sharkColliders(next).every(({x,y,radius}) =>
      x-radius >= -.001 && x+radius <= field.width+.001 &&
      y-radius >= -.001 && y+radius <= field.height+.001);
  }

  function launch(width) {
    const wantedX = target.x-Math.cos(heading)*110;
    const wantedY = target.y-Math.sin(heading)*110;
    let closest, score = Infinity;
    for (const delta of [0,Math.PI/2,-Math.PI/2,Math.PI]) {
      const angle = heading+delta;
      const hull = sharkColliders(makeSharkPose(0,0,angle,width));
      const left = Math.max(viewport.left+4,...hull.map(circle => circle.radius-circle.x));
      const right = Math.min(viewport.right-4,...hull.map(circle => field.width-circle.x-circle.radius));
      const top = Math.max(viewport.top+4,...hull.map(circle => circle.radius-circle.y));
      const bottom = Math.min(viewport.bottom-4,...hull.map(circle => field.height-circle.y-circle.radius));
      if (left > right || top > bottom) continue;
      const x = clamp(wantedX,left,right), y = clamp(wantedY,top,bottom);
      const cost = (x-wantedX)**2+(y-wantedY)**2+(width*.2*delta)**2;
      if (cost < score) { closest = makeSharkPose(x,y,angle,width); score = cost; }
    }
    return closest;
  }

  function paint() {
    paintFrame = 0;
    fin.classList.toggle('is-drawn',!!pose && dive < 1);
    if (!pose || dive === 1) return;
    fin.style.transform = `translate3d(${pose.x}px,${pose.y}px,0)`;
    drawShark??=createSharkRenderer(fin);
    drawShark(pose);
  }

  function queuePaint() {
    if (!paintFrame) paintFrame = requestAnimationFrame(paint);
  }

  function clearRoute() {
    route = planTarget = undefined;
    nextPlan = 0;
  }

  function checkNearBoat() {
    if (submergedAt && distance(submergedAt,target) <= Math.max(32,pose.width*.27)) return;
    const near = pose.width*.24;
    const close = sharkColliders(pose).some(circle => distance(circle,target) < circle.radius+near);
    if (close && !submergedAt) {
      submergedAt = target;
      setSurface(false);
      clearRoute();
    } else if (submergedAt && !close) {
      submergedAt = undefined;
      clearRoute();
      setSurface(true);
    }
  }

  function patrolRoute() {
    const margin = pose.width*.49;
    const {left,right,top,bottom} = patrolBounds(margin);

    let best, bestScore = Infinity;
    for (let i=0;i<8;i++) {
      const angle = pose.angle+(Math.random()-.5)*3.3;
      const step = pose.width*.95+Math.random()*pose.width*1.6;
      const destination = {
        x:clamp(pose.x+Math.cos(angle)*step,left,right),
        y:clamp(pose.y+Math.sin(angle)*step,top,bottom),
      };
      if (distance(destination,pose) < pose.width*.47 ||
          (submergedAt && distance(destination,submergedAt) < pose.width*.68)) continue;
      const candidate = planSwimRoute(pose,destination,field,previousSide);
      if (candidate) {
        const score = candidate.length+Math.random()*65;
        if (score < bestScore) { best = candidate; bestScore = score; }
      }
    }
    return best;
  }

  function patrolBounds(margin) {
    const left = Math.max(margin,viewport.left+24), right = Math.min(field.width-margin,viewport.right-24);
    const top = Math.max(margin,viewport.top+24), bottom = Math.min(field.height-margin,viewport.bottom-24);
    if (right-left >= margin && bottom-top >= margin) return {left,right,top,bottom};
    return {left:margin,right:field.width-margin,top:margin,bottom:field.height-margin};
  }

  function followRoute() {
    const margin = pose.width*.11;
    const destination = {
      x:clamp(target.x,margin,field.width-margin),
      y:clamp(target.y,margin,field.height-margin),
    };
    const direct = planSwimRoute(pose,destination,field,previousSide);
    if (direct) return direct;

    // When the boat is behind the fish, make room for the return turn.
    let best;
    for (const side of [1,-1]) {
      const distanceAhead = pose.width*.65;
      const room = pose.width*.85*side;
      const waypoint = {
        x:pose.x+Math.cos(pose.angle)*distanceAhead-Math.sin(pose.angle)*room,
        y:pose.y+Math.sin(pose.angle)*distanceAhead+Math.cos(pose.angle)*room,
      };
      if (waypoint.x < margin || waypoint.x > field.width-margin ||
          waypoint.y < margin || waypoint.y > field.height-margin) continue;
      const out = planSwimRoute(pose,waypoint,field,previousSide);
      if (!out) continue;
      const elbow = out.pointAt(out.length);
      const back = planSwimRoute({...elbow,width:pose.width},destination,field,out.side);
      if (!back || Math.abs(back.pointAt(back.length).angle-pose.angle) > Math.PI) continue;
      const length = out.length+back.length;
      if (!best || length < best.length) {
        best = {length,offset:0,side:out.side,pointAt:at => at < out.length ? out.pointAt(at) : back.pointAt(at-out.length)};
      }
    }
    return best;
  }

  function recoveryRoute() {
    const {left,right,top,bottom} = patrolBounds(pose.width*.48);
    if (left >= right || top >= bottom) return;

    let best;
    for (const [x,y] of [[.5,.5],[.25,.25],[.75,.25],[.25,.75],[.75,.75]]) {
      const destination = {x:left+(right-left)*x,y:top+(bottom-top)*y};
      if (distance(pose,destination) < pose.width*.5) continue;
      const candidate = planSwimRoute(pose,destination,field,previousSide);
      if (candidate && (!best || candidate.length < best.length)) best = candidate;
    }
    return best;
  }

  function advance(point,dt,speed) {
    const travel = distance(pose,point);
    Object.assign(pose,point,{speed});
    advanceSharkBody(pose,dt,travel);
    if (dive < 1) queuePaint();
  }

  function swim(now) {
    frame = 0;
    if (!mode || !pose || reducedMotion.matches) { lastFrame = 0; return; }
    const dt = lastFrame ? clamp((now-lastFrame)/1000,.001,.04) : 1/60;
    lastFrame = now;
    if (mode === 'follow') checkNearBoat();
    const onPatrol = mode !== 'follow' || !!submergedAt;

    if (now >= nextPlan && (!route || (!onPatrol && (!planTarget || distance(planTarget,target) > 1)))) {
      planTarget = target;
      const nextRoute = onPatrol ? patrolRoute() : followRoute();
      if (nextRoute) { route = nextRoute; previousSide = route.side; }
      else if (!route) route = recoveryRoute();
      nextPlan = now+(nextRoute ? 34 : 110);
    }

    if (!route) {
      planTarget = undefined;
      const bounds = patrolBounds(pose.width*.48);
      if (bounds.bottom <= bounds.top || bounds.right <= bounds.left) { lastFrame = 0; return; }
      const angle = pose.angle+clamp(steerIntoWater(pose,bounds),-1.65*dt,1.65*dt);
      advance({angle,x:pose.x,y:pose.y},dt,0);
      frame = requestAnimationFrame(swim);
      return;
    }

    const remaining = route.length-route.offset;
    const topSpeed = onPatrol ? 72 : 142;
    const desired = Math.min(topSpeed,Math.max(12,Math.sqrt(2*152*remaining)));
    const speed = pose.speed+(desired-pose.speed)*(1-Math.exp(-dt*4));
    const step = Math.min(remaining,speed*dt);
    route.offset += step;
    advance(route.pointAt(route.offset),dt,step/dt);
    if (route.length-route.offset < .08) {
      route = planTarget = undefined;
      nextPlan = now;
    }
    if (mode === 'follow') checkNearBoat();
    frame = requestAnimationFrame(swim);
  }

  function start() {
    if (pose && !frame && !reducedMotion.matches) frame = requestAnimationFrame(swim);
  }

  function move(point,bounds,navBottom) {
    const changedSize = field?.width !== bounds.width || field?.height !== bounds.height;
    measure(bounds,navBottom);
    if (pointer && distance(pointer,point) > 2) {
      heading += turn(Math.atan2(point.y-pointer.y,point.x-pointer.x)-heading);
      pointer = point;
    } else if (!pointer) pointer = point;
    cursor.style.setProperty('--boat-heading',`${heading}rad`);
    cursor.classList.add('is-boat');
    target = {x:point.x-bounds.left,y:point.y-bounds.top};
    if (mode !== 'follow') clearRoute();
    mode = 'follow';

    const width = fin.clientWidth;
    if (!pose || pose.width !== width || (changedSize && !fits(pose))) {
      pose = launch(width);
      submergedAt = undefined;
      clearRoute();
      lastFrame = 0;
      queuePaint();
    }
    if (pose) {
      if (!submergedAt) setSurface(true);
      checkNearBoat();
      start();
    }
  }

  function patrol() {
    if (!mode || !pose) return false;
    if (mode !== 'follow') return true;
    mode = 'patrol';
    pointer = submergedAt = undefined;
    clearRoute();
    cursor.classList.remove('is-boat');
    setSurface(true);
    start();
    return true;
  }

  function refresh(bounds,navBottom) {
    if (!mode || mode === 'follow') return;
    measure(bounds,navBottom);
    if (mode === 'patrol' && viewport.bottom <= viewport.top) leave(bounds,navBottom);
  }

  function leave(bounds,navBottom) {
    if (!mode) return;
    measure(bounds,navBottom);
    if (mode === 'underwater') return;
    mode = 'underwater';
    pointer = target = submergedAt = undefined;
    cursor.classList.remove('is-boat');
    cursor.style.removeProperty('--boat-heading');
    clearRoute();
    setSurface(false);
    start();
  }

  function hide() {
    if (!mode) return;
    cancelAnimationFrame(frame);
    frame = lastFrame = heading = 0;
    mode = pointer = target = submergedAt = undefined;
    clearRoute();
    cursor.classList.remove('is-boat');
    cursor.style.removeProperty('--boat-heading');
    setSurface(false);
  }

  return {move,patrol,refresh,leave,hide};
}
