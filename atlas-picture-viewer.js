const lifted = 'translateY(-103%)';
const landed = 'translateY(0%)';
const shutterFrames = [
  {transform:lifted},
  {transform:'translateY(1.2%)',offset:.73,easing:'ease-out'},
  {transform:'translateY(-.8%)',offset:.86},
  {transform:landed},
];

// A slightly uneven leading edge keeps the wipe looking like a brushstroke.
function paintEdge(y) {
  return `polygon(0 100%,100% 100%,100% ${y+.6}%,84% ${y-1.3}%,68% ${y+.9}%,51% ${y-1.8}%,33% ${y+.2}%,17% ${y-1.2}%,0 ${y+.6}%)`;
}
const painted = paintEdge(-4);
const unpainted = paintEdge(104);
const finish = animation => animation.finished.catch(()=>{});

export function createPictureViewer(viewer,motion) {
  let image = viewer.querySelector('img');
  const photo = viewer.querySelector('.viewer-photo');
  const dimmer = viewer.querySelector('.viewer-dimmer');
  const paint = viewer.querySelector('.viewer-paint');
  const feedback = document.querySelector('.atlas-feedback');
  let requested;
  let processing = false;
  let feedbackTimer;
  let activeView;
  let pan;
  let lastTap;

  function drop(card) {
    if (motion.matches) return {undo:async()=>{}};
    const cover = document.createElement('span');
    cover.className = 'atlas-picture-shutter';
    cover.setAttribute('aria-hidden','true');
    card.append(cover);
    const animation = cover.animate(shutterFrames,{
      duration:510,easing:'cubic-bezier(.48,.03,.65,1)',fill:'both',
    });
    return {
      async undo() {
        if (Number(animation.currentTime ?? 0)>0) {
          animation.reverse();
          animation.updatePlaybackRate(-2);
          await finish(animation);
        } else animation.cancel();
        cover.remove();
      },
    };
  }

  function reportFailure() {
    clearTimeout(feedbackTimer);
    feedback.textContent = '图片暂时未能加载，请再点一次。';
    feedbackTimer = setTimeout(()=>{feedback.textContent='';},3200);
  }

  function play(view,element,frames,duration,easing='cubic-bezier(.2,.65,.3,1)') {
    const animation = element.animate(frames,{duration,easing,fill:'both'});
    view.animations.push(animation);
    return animation;
  }

  async function show(entry,effect) {
    entry.image.alt = entry.item.title;
    image.replaceWith(entry.image);
    image = entry.image;
    viewer.querySelector('#imageTitle').textContent = entry.item.title;
    const animated = !motion.matches;
    const view = {animations:[],closing:false,animated,effect,scale:1,x:0,y:0,revealed:!animated};
    activeView = view;
    if (animated) {
      paint.style.clipPath = unpainted;
      image.style.clipPath = unpainted;
    }
    viewer.showModal();
    if (!animated) return;

    play(view,dimmer,[{opacity:0},{opacity:.82}],245);
    const coatTime = Math.round(155+Math.min(105,entry.loadTime*.13));
    const imageTime = Math.round(220+Math.min(110,entry.loadTime*.10));
    await finish(play(view,paint,[{clipPath:unpainted},{clipPath:painted}],coatTime));
    if (view.closing) return;
    const reveal = play(view,image,[{clipPath:unpainted},{clipPath:painted}],imageTime);
    await finish(reveal);
    if (view.closing) return;
    view.revealed = true;
  }

  async function close() {
    const view = activeView;
    if (!view || view.closing) return;
    view.closing = true;
    lastTap = undefined;
    endPan();
    if (view.animated && !motion.matches) {
      const coatPosition = getComputedStyle(paint).clipPath;
      const imagePosition = getComputedStyle(image).clipPath;
      const dimOpacity = getComputedStyle(dimmer).opacity;
      for (const animation of view.animations) animation.cancel();
      view.animations.length = 0;
      dimmer.style.opacity = dimOpacity;
      paint.style.clipPath = coatPosition;
      image.style.clipPath = imagePosition;
      // The coat is behind the image. Wiping the image down reveals the
      // green underneath, then clearing the coat follows the same direction.
      paint.style.clipPath = painted;
      await finish(play(view,image,[{clipPath:imagePosition},{clipPath:unpainted}],190));
      await finish(play(view,paint,[{clipPath:painted},{clipPath:unpainted}],155));
      await Promise.all([
        view.effect.undo(),
        finish(play(view,dimmer,[{opacity:Number(dimOpacity)},{opacity:0}],260)),
      ]);
    } else {
      await view.effect.undo();
    }
    viewer.close();
    activeView = undefined;
    for (const animation of view.animations) animation.cancel();
    dimmer.style.removeProperty('opacity');
    paint.style.removeProperty('clip-path');
    image.style.removeProperty('clip-path');
    photo.style.removeProperty('transform');
  }

  async function process() {
    if (processing) return;
    processing = true;
    try {
      while (requested) {
        const entry = requested;
        const effect = drop(entry.card);
        // Give the rolling screen a visible head start even for cached files.
        const lead = motion.matches ? Promise.resolve() : new Promise(resolve=>setTimeout(resolve,180));
        const ready = await Promise.race([
          Promise.all([entry.ready,lead]).then(([loaded])=>loaded),
          entry.cancelled,
        ]);
        if (requested !== entry || !ready) {
          await effect.undo();
          if (requested === entry) { requested = undefined; reportFailure(); }
          continue;
        }
        requested = undefined;
        await show(entry,effect);
      }
    } finally {
      processing = false;
    }
  }

  function select(card,item) {
    requested?.abort();
    const next = new Image();
    next.draggable = false;
    next.decoding = 'async';
    let cancel;
    let timeout;
    const cancelled = new Promise(resolve=>{cancel=resolve;});
    const started = performance.now();
    const entry = {
      card,item,image:next,cancelled,
      abort() { cancel(false); next.removeAttribute('src'); },
    };
    next.src = item.full;
    entry.ready = Promise.race([
      next.decode().then(()=>{entry.loadTime=performance.now()-started;return true;},()=>false),
      new Promise(resolve=>{timeout=setTimeout(()=>resolve(false),12000);}),
    ]).finally(()=>clearTimeout(timeout));
    requested = entry;
    void process();
  }

  function placePhoto(view,x,y,scale) {
    const limit = (size,viewport) => size > viewport ? (size-viewport)/2 : Math.max(0,(viewport-size)/2-12);
    const boundX = limit(photo.offsetWidth*scale,viewer.clientWidth);
    const boundY = limit(photo.offsetHeight*scale,viewer.clientHeight);
    view.x = Math.max(-boundX,Math.min(boundX,x));
    view.y = Math.max(-boundY,Math.min(boundY,y));
    view.scale = scale;
    photo.style.transform = `translate3d(${view.x}px,${view.y}px,0) scale(${scale})`;
  }

  function zoomAt(view,scale,clientX,clientY) {
    const ratio = scale/view.scale;
    const rect = photo.getBoundingClientRect();
    const focusX = Math.max(rect.left,Math.min(rect.right,clientX));
    const focusY = Math.max(rect.top,Math.min(rect.bottom,clientY));
    const x = view.x+(focusX-rect.left-rect.width/2)*(1-ratio);
    const y = view.y+(focusY-rect.top-rect.height/2)*(1-ratio);
    placePhoto(view,x,y,scale);
  }

  photo.addEventListener('pointerdown',event => {
    const view = activeView;
    if (!view?.revealed || view.closing || pan || event.button !== 0) return;
    pan = {id:event.pointerId,startX:event.clientX,startY:event.clientY,x:view.x,y:view.y,moved:false};
    photo.setPointerCapture(event.pointerId);
    photo.classList.add('is-panning');
  });
  photo.addEventListener('pointermove',event => {
    if (!pan || event.pointerId !== pan.id) return;
    pan.moved ||= Math.hypot(event.clientX-pan.startX,event.clientY-pan.startY)>5;
    if (!pan.moved) return;
    placePhoto(activeView,pan.x+event.clientX-pan.startX,pan.y+event.clientY-pan.startY,activeView.scale);
  });
  function endPan(event) {
    if (!pan || (event && event.pointerId !== pan.id)) return;
    const {id,moved} = pan;
    pan = undefined;
    photo.classList.remove('is-panning');
    if (photo.hasPointerCapture(id)) photo.releasePointerCapture(id);
    if (event?.type !== 'pointerup' || moved) {
      lastTap = undefined;
      return;
    }
    const view = activeView;
    const tap = {x:event.clientX,y:event.clientY,time:performance.now()};
    if (lastTap && tap.time-lastTap.time < 320 && Math.hypot(tap.x-lastTap.x,tap.y-lastTap.y)<24) {
      if (view.scale > 1.05) placePhoto(view,0,0,1);
      else zoomAt(view,2,tap.x,tap.y);
      lastTap = undefined;
    } else {
      lastTap = tap;
    }
  }
  for (const event of ['pointerup','pointercancel','lostpointercapture']) photo.addEventListener(event,endPan);

  viewer.addEventListener('wheel',event => {
    event.preventDefault();
    const view = activeView;
    if (!view?.revealed || view.closing || pan || event.ctrlKey || event.metaKey || !event.deltaY) return;
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 120 : 1;
    const scale = Math.max(.7,Math.min(4,view.scale*Math.exp(-event.deltaY*unit*.0015)));
    zoomAt(view,scale,event.clientX,event.clientY);
  },{passive:false});
  viewer.addEventListener('click',event=>{if (!photo.contains(event.target)) void close();});
  viewer.addEventListener('cancel',event=>{event.preventDefault();void close();});
  window.addEventListener('resize',() => {
    const view = activeView;
    if (view?.revealed && !view.closing) {
      endPan();
      placePhoto(view,view.x,view.y,view.scale);
    }
  },{passive:true});
  document.addEventListener('keydown',event => {
    if (event.key !== 'Escape' || !requested) return;
    event.preventDefault();
    requested.abort();
    requested = undefined;
  });
  return {select,get pending() { return Boolean(requested); }};
}
