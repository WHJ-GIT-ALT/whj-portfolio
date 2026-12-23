(() => {
  const section = document.querySelector('.abyss-section');
  if (!section) return;

  const touch=matchMedia('(hover:none) and (pointer:coarse)').matches;
  const river = section.querySelector('.image-river');
  const rows = [...section.querySelectorAll('.river-row')];
  const atlasLink = section.querySelector('.image-atlas-link');
  // Keep each work on just one belt. Numbers are local poster IDs.
  const poster = id => typeof id==='number'
    ? touch ? 'assets/abyss/mobile/loop-'+String(id).padStart(2,'0')+'.webp' : 'assets/abyss/loop-'+String(id).padStart(2,'0')+'.jpg'
    : 'assets/image-atlas/'+id+'-fill.webp';
  const groups = [
    [1, 7, 19, 3, '2ff42179b04a70d2fbc8', 25, 10, 18, 4, 9, 13, 36, 'bed5f850a16f88135372', 30, 38],
    [17, 21, 26, '850bd16025f03e226b6a', 24, 'b33ffc0aaadcd0b11e3c', 6, 33, 22, '49c198b0ade101bc27a9', 37, 2, '5039013c3c741a74ef94', 23, 46],
    [28, '705c6d0eea72e591774b', 16, 29, 47, 31, 'a9d4b316f2c0187da8ba', 34, 20, 42, 8, 50, 27, 48, 32],
  ].map(row=>row.map(poster));
  const tracks = rows.map((row, index) => ({
    row,
    files: groups[index],
    sequences: [],
    width: 0,
    offset: 0,
    direction: index === 1 ? 1 : -1,
  }));
  let postersRequested = false;
  const cardMarkup = files => files.map(file =>
    `<figure class="river-card"><img data-src="${file}" alt="" decoding="async" draggable="false"></figure>`
  ).join('');
  function setPosterSources(root) {
    for (const image of root.querySelectorAll('img[data-src]:not([src])')) image.src = image.dataset.src;
  }
  function appendSequence(track) {
    const sequence = document.createElement('div');
    sequence.className = 'river-sequence';
    if (track.sequences.length) sequence.setAttribute('aria-hidden','true');
    sequence.innerHTML = cardMarkup(track.files);
    track.row.append(sequence);
    track.sequences.push(sequence);
    if (postersRequested) setPosterSources(sequence);
  }
  function loadPosters() {
    if (postersRequested) return;
    postersRequested = true;
    // Request the leading posters on every belt before their off-screen neighbours.
    const priority = new Set();
    for(const track of tracks){
      const count=Math.ceil(river.clientWidth/Math.max(1,track.width)*track.files.length)+1;
      for(const file of track.files.slice(0,count)) priority.add(file);
      if(track.direction>0)priority.add(track.files.at(-1));
    }
    const cards=[...river.querySelectorAll('img[data-src]')];
    for(const image of cards)if(priority.has(image.dataset.src))image.src=image.dataset.src;
    for(const image of cards)if(!image.hasAttribute('src')){
      image.fetchPriority='low';
      image.src=image.dataset.src;
    }
    preloadObserver?.disconnect();
  }
  const preloadObserver = 'IntersectionObserver' in window
    ? new IntersectionObserver(([entry]) => { if (entry.isIntersecting) loadPosters(); },{rootMargin:touch||navigator.connection?.saveData?'100px 0px':'360px 0px'})
    : null;
  tracks.forEach(appendSequence);
  section.addEventListener('gallery:prepare',loadPosters,{once:true});
  function watchPosters(){
    if(postersRequested)return;
    if(preloadObserver)preloadObserver.observe(river);
    else loadPosters();
  }
  if(document.body.classList.contains('is-loading'))window.addEventListener('site:ready',watchPosters,{once:true});
  else watchPosters();

  let resizeBelt;
  const measure = () => tracks.forEach(track => {
    const width = track.sequences[0].getBoundingClientRect().width;
    if (!width) return;
    const copies = Math.max(2,Math.ceil(river.clientWidth/width)+1);
    while (track.sequences.length < copies) appendSequence(track);
    while (track.sequences.length > copies) track.sequences.pop().remove();
    if(track.width===width)return;
    if(track.belt)stopBelt(track);
    if (track.width) track.offset *= width/track.width;
    else track.offset = width/track.files.length * [0,.36,.54][tracks.indexOf(track)];
    track.width = width;
    track.offset %= width;
    resizeBelt?.(track);
  });
  measure();
  if ('ResizeObserver' in window) new ResizeObserver(measure).observe(section);
  else window.addEventListener('resize', measure, { passive: true });

  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  if (reducedMotion) {
    rows.forEach(row => { row.style.transform = 'none'; });
    return;
  }
  const baseDuration = 36;
  const maxRate = 90;
  const holdDuration = 2000;
  const field = document.createElement('div');
  field.className = 'gallery-current';
  field.setAttribute('aria-hidden','true');
  const streamlines = tracks.map(() => {
    const lane = document.createElement('span');
    field.append(lane);
    return lane;
  });
  river.append(field);
  let currentDirection = -1;
  let activePointer;
  let pressPoint;
  let maxReached = false;
  let currentVisible = false;
  let currentDistance = 0;
  let holdStart = 0;
  let releaseStart = 0;
  let releaseFrom = 1;
  let rate = 1;
  let lastFrame = 0;
  let frame = 0;
  let running = false;
  let visible = false;
  const ease = t => t * t * (3 - 2 * t);
  const releaseDuration = 680;

  const publishCurrent = (now, delta) => {
    const phase = holdStart ? 'holding' : releaseStart ? 'releasing' : 'idle';
    if (phase === 'idle' && !currentVisible) return;
    currentVisible = phase !== 'idle';
    const power = Math.max(0,(rate-1)/(maxRate-1));
    field.style.opacity = (Math.sqrt(power)*.78).toFixed(3);
    currentDistance = (currentDistance+(40+620*power)*delta)%640;
    streamlines.forEach((lane,i) => {
      lane.style.backgroundPositionX = `${tracks[i].direction*currentDistance}px`;
    });
    section.dispatchEvent(new CustomEvent('gallerycurrentchange',{
      detail:{phase,power,direction:currentDirection,elapsed:now-(holdStart || releaseStart || now)},
    }));
  };


  // Hand steady motion to the compositor. Recover the exact phase for acceleration.
  function stopBelt(track){
    if(!track.belt)return;
    const phase=(track.belt.currentTime??0)/(baseDuration*1000);
    track.offset=(phase%1)*track.width;
    const x=track.direction<0?-track.offset:track.offset-track.width;
    track.row.style.transform='translate3d('+x+'px,0,0)';
    track.belt.cancel();
    track.belt=null;
  }
  function cruise(track){
    if(track.belt||!track.width)return;
    const edge='translate3d(-'+track.width+'px,0,0)',zero='translate3d(0,0,0)';
    track.belt=track.row.animate({transform:track.direction<0?[zero,edge]:[edge,zero]},
      {duration:baseDuration*1000,iterations:Infinity,easing:'linear'});
    track.belt.currentTime=track.offset/track.width*baseDuration*1000;
  }
  if(touch)resizeBelt=track=>{if(visible&&!holdStart&&!releaseStart)cruise(track)};
  const schedule = () => {
    if (running || !visible || document.hidden) return;
    if(touch&&!holdStart&&!releaseStart){tracks.forEach(cruise);lastFrame=0;return}
    running = true;
    frame = requestAnimationFrame(render);
  };
  const pause = () => {
    if(touch)tracks.forEach(stopBelt);
    if (!running) return;
    cancelAnimationFrame(frame);
    running = false;
    lastFrame = 0;
  };
  const render = now => {
    running = false;
    if (!visible || document.hidden) return;
    const delta = lastFrame ? Math.min((now - lastFrame) / 1000, 0.05) : 0;
    lastFrame = now;

    if (holdStart) {
      const progress = Math.max(0,Math.min(1, (now - holdStart) / holdDuration));
      atlasLink?.style.setProperty('--atlas-hold-angle',`${Math.round(progress*360)}deg`);
      rate = 1 + (maxRate - 1) * ease(progress);
      if (progress >= 1 && !maxReached) {
        maxReached = true;
        section.classList.add('is-maximum');
        section.dispatchEvent(new CustomEvent('gallerymaxspeed',{detail:pressPoint}));
      }
    } else if (releaseStart) {
      const progress = Math.max(0,Math.min(1, (now - releaseStart) / releaseDuration));
      rate = 1 + (releaseFrom-1)*(1-progress)**1.7;
      if (progress >= 1) {
        releaseStart = 0;
        section.classList.remove('is-accelerating', 'is-maximum');
      }
    } else {
      rate = 1;
    }

    publishCurrent(now,delta);
    tracks.forEach(track => {
      if (!track.width) return;
      const travel = track.width / baseDuration * rate * delta;
      track.offset = (track.offset + travel) % track.width;
      const x = track.direction < 0 ? -track.offset : -track.width + track.offset;
      track.row.style.transform = `translate3d(${x}px,0,0)`;
    });
    schedule();
  };

  let holdTimer;
  const release = event => {
    if(holdTimer){clearTimeout(holdTimer);holdTimer=0;}
    if (!holdStart || (event?.pointerId !== undefined && event.pointerId !== activePointer)) return;
    holdStart = 0;
    activePointer = undefined;
    atlasLink?.style.removeProperty('--atlas-hold-angle');
    section.classList.remove('is-holding-atlas');
    releaseFrom = rate;
    releaseStart = performance.now();
    schedule();
  };
  function syncVisibility() {
    const bounds = section.getBoundingClientRect();
    visible = !document.body.classList.contains('is-loading') && !document.hidden && !document.querySelector('dialog[open]') && bounds.bottom > 0 && bounds.top < innerHeight;
    if (visible) schedule();
    else { release(); pause(); }
  }
  new IntersectionObserver(syncVisibility).observe(section);
  new MutationObserver(syncVisibility).observe(document.querySelector('#quickDock'),{attributes:true,attributeFilter:['open']});
  window.addEventListener('resize',syncVisibility,{passive:true});
  window.addEventListener('site:ready',syncVisibility);
  document.addEventListener('visibilitychange',syncVisibility);
  syncVisibility();
  section.addEventListener('pointerdown', event => {
    if (event.button !== undefined && event.button !== 0) return;
    const control = event.target.closest('a,button');
    if (control && control !== atlasLink) return;
    if (holdTimer||holdStart) return;
    loadPosters();
    const row = event.target.closest('.river-row');
    currentDirection = tracks.find(track => track.row === row)?.direction ?? -1;
    activePointer = event.pointerId;
    pressPoint = {x:event.clientX,y:event.clientY};
    maxReached = false;
    const start=performance.now();
    function accelerate(){
      holdTimer=0;
      if(touch){tracks.forEach(stopBelt);section.dispatchEvent(new Event('gallery:intent'))}
      holdStart=start;
      releaseStart=0;
      section.classList.add('is-accelerating','is-holding-atlas');
      syncVisibility();
    }
    section.setPointerCapture?.(event.pointerId);
    if(touch)holdTimer=setTimeout(accelerate,150);
    else accelerate();
  });
  section.addEventListener('pointermove',event => {
    if (event.pointerId === activePointer) pressPoint = {x:event.clientX,y:event.clientY};
  },{passive:true});
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(type =>
    section.addEventListener(type, release)
  );
  window.addEventListener('blur',() => release());
  window.addEventListener('pagehide',() => release());
  section.addEventListener('contextmenu', event => event.preventDefault());
})();


