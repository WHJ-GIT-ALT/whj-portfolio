import {drawFishFrame, fishFrameRate, fishFrameCount, fishActionRate, fishActionPose} from './fish-cursor-frames.js?v=fish-inertia-1';
import {createVideoBoat} from './video-boat.js?v=flow-5';
import {createWaterWake} from './water-wake.js?v=water-motion-3';

const cursor = document.querySelector('[data-egg-cursor]');
const seam = document.querySelector('.fish-crossing-line');
const gallery = seam?.closest('.abyss-section');
const template = document.querySelector('#fish-swimmer-template');
const videos = document.querySelector('#videos');
const deep = document.querySelector('#deep');
const profile = document.querySelector('#profile');

if (cursor && seam && gallery && template) {
  const finePointer = matchMedia('(hover:hover) and (pointer:fine)');
  const motion = matchMedia('(prefers-reduced-motion:reduce)');
  const boat = videos && createVideoBoat(videos,cursor,motion);
  const wake = createWaterWake();
  const nav = document.querySelector('.topbar');
  const size = 224;
  const baseFishSize = 76;
  const mealsToSplit = 5;
  const schoolLimit = 14;
  const wrapAngle = angle => Math.atan2(Math.sin(angle),Math.cos(angle));
  const clamp = (number,min,max) => Math.max(min,Math.min(max,number));
  const canShow = () => finePointer.matches && !document.hidden &&
    !document.body.classList.contains('is-loading') && !document.querySelector('dialog[open]');
  const fish = [];
  const food = [];
  let pointer;
  let previousFishSide;
  let frame = 0;
  let lastFrame = 0;
  let nextId = 0;
  let scatter = 0;
  let press;
  let appetite = 0;
  let current = {phase:'idle',power:0,direction:-1,elapsed:0};
  gallery.addEventListener('gallerycurrentchange',event => { current = event.detail; });

  const place = (element,x,y) => {
    element.style.left = `${x}px`;
    element.style.top = `${y}px`;
  };

  const splash = (x,y,kind = '') => {
    if (motion.matches) return;
    const wave = document.createElement('span');
    wave.className = `fish-crossing-splash fish-water-ripple ${kind}`;
    wave.setAttribute('aria-hidden','true');
    place(wave,x,y);
    document.body.append(wave);
    wave.addEventListener('animationend',() => wave.remove(),{once:true});
    setTimeout(() => wave.remove(),800);
  };

  const addFish = (x,y,heading,now,splitDirection = 0) => {
    const element = template.content.firstElementChild.cloneNode(true);
    const canvas = element.querySelector('canvas');
    const context = canvas.getContext('2d');
    if (!context) return;
    const id = nextId++;
    const member = {
      id,element,canvas,context,x,y,heading,
      vx:Math.cos(heading)*45*splitDirection,
      vy:Math.sin(heading)*45*splitDirection,
      body:Array(9).fill(heading),spine:Array(9).fill(0),
      meals:0,length:baseFishSize,phase:(id*.97)%(2*Math.PI),
      untetheredUntil:splitDirection ? now+310 : now,
      idleX:x,idleY:y,
    };
    fish.push(member);
    place(element,x,y);
    element.classList.add('is-visible');
    document.body.append(element);
    return member;
  };

  const removeFood = pellet => {
    const index = food.indexOf(pellet);
    if (index < 0) return;
    food.splice(index,1);
    pellet.node.remove();
    for (const member of fish) if (member.target === pellet) member.target = undefined;
  };

  const clearPool = dissolve => {
    for (const member of fish) {
      if (dissolve) splash(member.x,member.y,'is-dissolve');
      member.element.remove();
    }
    fish.length = 0;
    while (food.length) removeFood(food.at(-1));
    appetite = 0;
  };

  const hide = () => {
    wake.clear();
    cancelAnimationFrame(frame);
    frame = lastFrame = 0;
    pointer = press = previousFishSide = undefined;
    clearPool(false);
    boat?.hide();
    document.body.classList.remove('egg-cursor-active');
    cursor.classList.remove('is-in-room','is-pressing','is-bait');
  };

  const chooseCursor = (previous,moving = false) => {
    const line = seam.getBoundingClientRect();
    const lineY = line.top+line.height/2;
    const navBottom = nav?.getBoundingClientRect().bottom ?? 0;
    const videoBounds = videos?.getBoundingClientRect();
    const boatSide = boat && videoBounds && pointer.y >= Math.max(videoBounds.top,navBottom) && pointer.y < videoBounds.bottom;
    const fishSide = !boatSide && pointer.y >= Math.max(lineY,navBottom) && pointer.y < gallery.getBoundingClientRect().bottom;
    const water = deep?.getBoundingClientRect();
    const diving = water && !boatSide && pointer.y >= Math.max(navBottom,water.top) &&
      (pointer.y < water.bottom || (profile && pointer.y < profile.getBoundingClientRect().bottom));
    cursor.classList.toggle('is-plankton',!!diving);
    if (moving && !motion.matches && pointer.y >= navBottom && !fishSide && !diving) {
      wake.move(pointer.x,pointer.y,boatSide ? 'boat' : 'cell');
    } else {
      wake.clear();
    }
    if (fishSide && !fish.length) {
      const crosses = previousFishSide === false && previous && previous.y < lineY &&
        lineY >= navBottom && lineY < innerHeight;
      const t = crosses ? (lineY-previous.y)/(pointer.y-previous.y) : 0;
      const x = clamp(crosses ? previous.x+(pointer.x-previous.x)*t : pointer.x-55,12,innerWidth-12);
      const y = crosses ? lineY : pointer.y;
      if (crosses) splash(x,y);
      addFish(x,y,Math.atan2(pointer.y-y,pointer.x-x),performance.now());
    } else if (!fishSide && fish.length) {
      clearPool(true);
    }
    previousFishSide = fishSide;
    cursor.classList.toggle('is-bait',fishSide);
    cursor.style.translate = `${pointer.x}px ${pointer.y}px`;
    if (boatSide) boat.move(pointer,videoBounds,navBottom);
    else if (boat) boat.leave(videoBounds,navBottom);
  };

  const feed = (x,y) => {
    const now = performance.now();
    for (let i=0;i<3;i++) {
      const radius = 10+9*i;
      const angle = scatter++*2.39996;
      const px = clamp(x+radius*Math.cos(angle),8,innerWidth-8);
      const py = clamp(y+radius*Math.sin(angle),8,innerHeight-8);
      const pellet = document.createElement('span');
      pellet.className = 'fish-food-pellet';
      pellet.setAttribute('aria-hidden','true');
      place(pellet,px,py);
      pellet.style.setProperty('--sprinkle-x',`${x-px}px`);
      pellet.style.setProperty('--sprinkle-y',`${y-py}px`);
      document.body.append(pellet);
      food.push({x:px,y:py,node:pellet,expires:now+6400});
      if (food.length > 32) removeFood(food[0]);
    }
  };

  const eat = (member,pellet,now) => {
    removeFood(pellet);
    member.meals = Math.min(mealsToSplit,member.meals+1);
    if (member.meals !== mealsToSplit || fish.length >= schoolLimit) return;

    splash(member.x,member.y,'is-split');
    const turn = member.heading;
    const nose = {x:member.x,y:member.y};
    const sideX = Math.sin(turn)*13, sideY = -Math.cos(turn)*13;
    member.meals = 0;
    member.length = baseFishSize;
    member.x = clamp(nose.x+sideX,10,innerWidth-10);
    member.y = clamp(nose.y+sideY,10,innerHeight-10);
    member.heading = turn-.65;
    member.body.fill(member.heading);
    member.vx = Math.cos(member.heading)*115;
    member.vy = Math.sin(member.heading)*115;
    member.untetheredUntil = now+310;
    const child = addFish(clamp(nose.x-sideX,10,innerWidth-10),clamp(nose.y-sideY,10,innerHeight-10),turn+.65,now,1);
    if (child) {
      child.vx = Math.cos(child.heading)*115;
      child.vy = Math.sin(child.heading)*115;
    }
  };

  const advance = (member,now,elapsed,holding) => {
    const seconds = elapsed/1000;
    const wasEntrained = member.entrained;
    const coasting = wasEntrained && current.phase === 'releasing' && current.elapsed < 230;
    member.entrained = holding || coasting;
    if (member.entrained) {
      member.heading = current.direction < 0 ? Math.PI : 0;
      const edge = current.direction < 0 ? 20 : innerWidth-20;
      if (holding) {
        if (!member.surge || !wasEntrained || current.elapsed < member.surge.elapsed) {
          const available = Math.max(0,(edge-member.x)*current.direction);
          member.surge = {x:member.x,range:Math.min(66,available),start:current.elapsed};
        }
        const surge = member.surge;
        surge.elapsed = current.elapsed;
        const t = clamp((current.elapsed-surge.start)/820,0,1);
        member.x = surge.x + current.direction*surge.range*(1-Math.cos(t*Math.PI))/2;
        member.vx = current.direction*surge.range*Math.PI*Math.sin(t*Math.PI)/1.64;
        member.vy = 0;
      } else {
        member.vx *= Math.exp(-elapsed/120);
        const room = Math.max(0,(edge-member.x)*current.direction);
        member.x += current.direction*Math.min(room,Math.abs(member.vx)*seconds);
      }
      return;
    }

    member.surge = undefined;
    if (now < member.untetheredUntil) {
      member.x = clamp(member.x+member.vx*seconds,9,innerWidth-9);
      member.y = clamp(member.y+member.vy*seconds,9,innerHeight-9);
      member.vx *= Math.exp(-elapsed/280);
      member.vy *= Math.exp(-elapsed/280);
      return;
    }
    const distanceTo = pellet => Math.hypot(pellet.x-member.x,pellet.y-member.y);
    if (!member.target && food.length) {
      const reserved = new Set(fish.map(other => other.target));
      for (const pellet of food) {
        if (!reserved.has(pellet) && (!member.target || distanceTo(pellet) < distanceTo(member.target))) member.target = pellet;
      }
    }

    const yaw = member.id*2.39996;
    const radius = fish.length > 1 ? 16+9*(member.id%4) : 0;
    const bait = pointer
      ? {x:pointer.x+radius*Math.cos(yaw),y:pointer.y+radius*Math.sin(yaw)}
      : {x:member.idleX+22*Math.sin(now/670+yaw),y:member.idleY+9*Math.sin(now/510+yaw)};
    const target = member.target ?? bait;
    const dx = clamp(target.x,7,innerWidth-7)-member.x;
    const dy = clamp(target.y,7,innerHeight-7)-member.y;
    const distance = Math.hypot(dx,dy);
    const stopGap = member.target ? 0 : pointer ? 12 : 0;
    const speed = Math.min(205+350*appetite,Math.max(0,distance-stopGap)*(5+4*appetite));
    const response = 1-Math.exp(-elapsed/105);
    member.vx += (dx/Math.max(1,distance)*speed-member.vx)*response;
    member.vy += (dy/Math.max(1,distance)*speed-member.vy)*response;
    member.x = clamp(member.x+member.vx*seconds,7,innerWidth-7);
    member.y = clamp(member.y+member.vy*seconds,7,innerHeight-7);
    if (Math.hypot(member.vx,member.vy) > 9) {
      const turn = wrapAngle(Math.atan2(member.vy,member.vx)-member.heading);
      member.heading += turn*(1-Math.exp(-elapsed/(125-55*appetite)));
    }
    if (member.target && distanceTo(member.target) < 8) eat(member,member.target,now);
  };

  const draw = (member,elapsed,holding,thrust) => {
    const {canvas,context,body,spine} = member;
    body[0] = member.heading;
    for (let i=1;i<body.length;i++) {
      body[i] += wrapAngle(body[i-1]-body[i])*(1-Math.exp(-elapsed/24));
      spine[i] = clamp(wrapAngle(body[i]-member.heading),-1.45,1.45);
    }
    member.phase = (member.phase+elapsed/1000*2*Math.PI*(fishFrameRate/fishFrameCount+2*appetite+4.8*thrust))%(2*Math.PI);
    member.length += (baseFishSize*(1+.105*member.meals)-member.length)*(1-Math.exp(-elapsed/180));
    const chargeFrame = Math.floor(Math.max(0,current.elapsed-155)*fishActionRate/1000);
    const impulse = holding && chargeFrame < 17 ? fishActionPose('boost',chargeFrame) : null;
    const pose = {spineAngles:spine,stretch:(impulse?.stretch ?? 1)+.1*thrust,amplitude:1+.22*thrust,phase:member.phase};
    member.element.classList.toggle('is-boosting',thrust > .16);
    place(member.element,member.x,member.y);
    const resolution = Math.round(size*clamp(devicePixelRatio,1,2));
    if (canvas.width !== resolution) canvas.width = canvas.height = resolution;
    context.setTransform(resolution/size,0,0,resolution/size,0,0);
    context.clearRect(0,0,size,size);
    context.save();
    context.translate(size/2,size/2);
    context.rotate(member.heading);
    context.translate(-member.length*58/64,-member.length/2);
    drawFishFrame(context,0,member.length,motion.matches ? {} : pose);
    context.restore();
  };

  const paint = now => {
    frame = 0;
    if (!canShow()) { hide(); return; }
    if (!fish.length) { lastFrame = 0; return; }
    const elapsed = lastFrame ? clamp(now-lastFrame,0,50) : 16;
    lastFrame = now;
    for (let i=food.length-1;i>=0;i--) if (now >= food[i].expires) removeFood(food[i]);
    appetite += (Math.min(1,food.length/12)-appetite)*(1-Math.exp(-elapsed/135));
    const holding = !motion.matches && current.phase === 'holding' && current.elapsed >= 155;
    const thrust = motion.matches ? 0 : Math.sqrt(current.power);
    for (const member of fish.slice()) {
      if (!motion.matches) advance(member,now,elapsed,holding);
      draw(member,elapsed,holding,thrust);
    }
    if (!motion.matches) frame = requestAnimationFrame(paint);
  };

  const schedulePaint = () => {
    if (!frame && fish.length) frame = requestAnimationFrame(paint);
  };

  const rememberPointer = event => {
    const previous = pointer;
    pointer = {x:event.clientX,y:event.clientY};
    document.body.classList.add('egg-cursor-active');
    chooseCursor(previous,event.type === 'pointermove' || event.type === 'pointerdown');
    schedulePaint();
  };

  const patrolWithoutPointer = () => {
    wake.clear();
    if (!canShow() || !boat?.patrol()) return false;
    pointer = press = previousFishSide = undefined;
    document.body.classList.remove('egg-cursor-active');
    cursor.classList.remove('is-pressing');
    return true;
  };

  document.addEventListener('pointermove',event => {
    if (!canShow() || event.pointerType === 'touch') { hide(); return; }
    rememberPointer(event);
  },{passive:true});
  document.addEventListener('pointerout',event => {
    if (event.relatedTarget) return;
    if (patrolWithoutPointer()) return;
    if (!motion.matches && fish.length) {
      for (const member of fish) { member.idleX = member.x; member.idleY = member.y; }
      pointer = previousFishSide = undefined;
      document.body.classList.remove('egg-cursor-active');
    } else hide();
  });
  document.addEventListener('pointerdown',event => {
    if (event.pointerType === 'touch' || event.button !== 0 || !canShow()) return;
    rememberPointer(event);
    cursor.classList.add('is-pressing');
    if (!motion.matches && fish.length && !event.target.closest?.('button,a,input,textarea,select,label,video,[contenteditable]')) {
      press = {id:event.pointerId,x:event.clientX,y:event.clientY,time:performance.now()};
    }
  },{passive:true});
  document.addEventListener('pointerup',event => {
    cursor.classList.remove('is-pressing');
    if (!press || press.id !== event.pointerId) return;
    if (fish.length && performance.now()-press.time < 215 &&
        Math.hypot(event.clientX-press.x,event.clientY-press.y) < 12) feed(event.clientX,event.clientY);
    press = undefined;
  },{passive:true});
  document.addEventListener('pointercancel',hide);
  document.addEventListener('click',() => { if (document.querySelector('dialog[open]')) hide(); });
  document.addEventListener('visibilitychange',() => { if (document.hidden) hide(); });
  const dock=document.querySelector('#quickDock');
  new MutationObserver(()=>{if(dock.open)hide()}).observe(dock,{attributes:true,attributeFilter:['open']});
  document.addEventListener('wheel',event => {
    if (!pointer && !event.ctrlKey && canShow()) rememberPointer(event);
  },{passive:true});
  const syncCursorToLayout = () => {
    if (!canShow()) return;
    if (pointer) {
      chooseCursor();
      schedulePaint();
    } else {
      const navBottom = nav?.getBoundingClientRect().bottom ?? 0;
      if (boat) boat.refresh(videos.getBoundingClientRect(),navBottom);
      if (fish.length) {
        const {top,bottom} = gallery.getBoundingClientRect();
        if (top >= innerHeight || bottom <= navBottom) clearPool(false);
      }
    }
  };
  window.addEventListener('scroll',syncCursorToLayout,{passive:true});
  window.addEventListener('resize',syncCursorToLayout,{passive:true});
  window.addEventListener('blur',() => { if (!patrolWithoutPointer()) hide(); });
  finePointer.addEventListener?.('change',hide);
  motion.addEventListener?.('change',hide);
}
