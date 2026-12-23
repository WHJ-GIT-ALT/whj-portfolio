(() => {
  const standby = '正在加载…';
  const cards = [...document.querySelectorAll('#videos [data-preview]')];
  const visible = new Set();
  const touch = matchMedia('(hover:none) and (pointer:coarse)');
  let current=null,pickTimer;
  const reduced = matchMedia('(prefers-reduced-motion:reduce)');
  const modalOpen = () => !!document.querySelector('dialog[open]');
  const section = document.getElementById('videos');
  const returnKey = 'whj-cinema-return';

  const entrance = section.querySelector('.cinema-exit');
  function previewTimes() {
    const times = {};
    for (const card of cards) {
      const video = card.querySelector('.film-sample');
      if (video) times[card.dataset.preview] = video.currentTime;
    }
    return times;
  }
  window.addEventListener('seabed:open',()=>{
    try { sessionStorage.setItem('whj-dive-previews',JSON.stringify(previewTimes())); } catch {}
  });
  if (new URLSearchParams(location.search).get('entry')==='logos') {
    let times;
    try { times=JSON.parse(sessionStorage.getItem('whj-dive-previews')); } catch {}
    for (const card of cards) {
      const time=times?.[card.dataset.preview];
      if (Number.isFinite(time)) start(card,time);
    }
  }
  entrance.addEventListener('click',() => {
    const times=previewTimes();
    const offset = section.getBoundingClientRect().top;
    const anchor = entrance.getBoundingClientRect().top / innerHeight;
    const snapshot = {times,offset,anchor,width:innerWidth,height:innerHeight};
    try { history.replaceState({...history.state,cinemaPreview:snapshot},''); } catch {}
    try {
      sessionStorage.setItem(returnKey,JSON.stringify(snapshot));
    } catch {}
  });

  section.addEventListener('cinema:restore',() => {
    let saved = history.state?.cinemaPreview;
    if (!saved) {
      try { saved = JSON.parse(sessionStorage.getItem(returnKey)); } catch {}
    }
    if (!saved?.times) return;
    function restorePosition() {
      if (saved.width === innerWidth && saved.height === innerHeight && Number.isFinite(saved.offset)) {
        window.scrollBy({top:section.getBoundingClientRect().top-saved.offset,behavior:'instant'});
      } else if (Number.isFinite(saved.anchor)) {
        window.scrollBy({top:entrance.getBoundingClientRect().top-saved.anchor*innerHeight,behavior:'instant'});
      }
    }
    restorePosition();
    window.addEventListener('site:ready',restorePosition,{once:true});
    for (const card of cards) {
      const time = saved.times[card.dataset.preview];
      if (Number.isFinite(time)) start(card,time);
    }
  },{once:true});

  function canPlay(card) {
    return (!touch.matches||reduced.matches||current===card) && visible.has(card) && !document.hidden && !modalOpen();
  }

  async function sync(card) {
    const frame = card.querySelector('.film-preview');
    const video = frame.querySelector('.film-sample');
    if (!video) {
      if (touch.matches && !reduced.matches && canPlay(card)) start(card);
      return;
    }
    if (!canPlay(card)) {
      video.pause();
      return;
    }
    if(video.preload==='none'){video.preload='auto';video.load();return}
    if (video.readyState < 2 || frame.dataset.previewState === 'tuning' || !video.paused) return;
    try {
      await video.play();
      if (video.isConnected && canPlay(card)) frame.dataset.previewState = 'playing';
    } catch (error) {
      if (error.name !== 'AbortError' && video.isConnected) fail(frame,video);
    }
  }

  function fail(frame,video) {
    video.pause();
    video.remove();
    frame.dataset.previewState = 'error';
    frame.querySelector('.film-status').textContent = '预览暂不可用';
  }

  function start(card,resumeTime) {
    const restoring = Number.isFinite(resumeTime);
    if (!restoring && (document.hidden || modalOpen() || document.body.classList.contains('is-loading'))) return;
    const frame = card.querySelector('.film-preview');
    if (frame.querySelector('.film-sample')) return;
    const status = frame.querySelector('.film-status');
    const video = document.createElement('video');
    video.className = 'film-sample';
    video.preload = touch.matches&&restoring&&!canPlay(card)?'none':'auto';
    video.defaultMuted = true;
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    frame.append(video);
    status.textContent = standby;
    frame.dataset.previewState = restoring ? 'playing' : 'tuning';
    frame.querySelector('.film-flash').hidden = restoring;
    if (restoring) {
      video.poster = card.dataset.preview.replace('-preview-720.mp4','.jpg');
      video.addEventListener('loadedmetadata',() => {
        if (video.duration > 0) video.currentTime = resumeTime % video.duration;
      },{once:true});
    }

    const glitch = frame.querySelector('.film-glitch').getAnimations()[0];
    const tuning = glitch?.finished.catch(() => {});
    video.addEventListener('error',() => fail(frame,video),{once:true});
    video.addEventListener('canplay',async () => {
      await tuning;
      if (!video.isConnected) return;
      if (!restoring) frame.dataset.previewState = 'ready';
      sync(card);
    },{once:true});
    video.src=touch.matches?card.dataset.preview.replace('video-library/','video-library/mobile/').replace('-720.mp4','-360.mp4'):card.dataset.preview;
  }

  // A swipe across the film list should not start seven decoders.
  function choosePreview(){
    clearTimeout(pickTimer);
    if(!touch.matches||reduced.matches||!visible.size)return;
    pickTimer=setTimeout(()=>{
      let closest=null,best=Infinity;
      for(const card of visible){
        const r=card.getBoundingClientRect();
        const distance=Math.abs((r.top+r.bottom-innerHeight)*.5);
        if(distance<best){best=distance;closest=card}
      }
      current=closest;
      syncAll();
    },135);
  }
  window.addEventListener('scroll',choosePreview,{passive:true});
  let observer;
  function observeCards() {
    observer?.disconnect();
    visible.clear();current=null;syncAll();
    // On touch screens only the central band should start a preview.
    const inset = touch.matches && !reduced.matches ? Math.round(innerHeight*.36) : 0;
    observer = new IntersectionObserver(entries => {
      for (const {target:card,isIntersecting} of entries) {
        if (isIntersecting) visible.add(card);
        else visible.delete(card);
        sync(card);
      }
      choosePreview();
    },{rootMargin:`-${inset}px 0px`});
    cards.forEach(card => observer.observe(card));
  }

  function syncAll() {
    cards.forEach(sync);
  }
  document.addEventListener('visibilitychange',syncAll);
  window.addEventListener('site:ready',()=>{syncAll();choosePreview()});
  window.addEventListener('pageshow',syncAll);
  const modalObserver = new MutationObserver(syncAll);
  document.querySelectorAll('dialog').forEach(dialog=>modalObserver.observe(dialog,{attributes:true,attributeFilter:['open']}));
  for (const card of cards) {
    card.addEventListener('pointerenter',event => {
      if (event.pointerType !== 'touch' || reduced.matches || !touch.matches) start(card);
    });
    card.addEventListener('focus',() => {
      if (card.matches(':focus-visible')) start(card);
    });
  }
  observeCards();
  let resizeTimer;
  window.addEventListener('resize',()=>{if(touch.matches){clearTimeout(resizeTimer);resizeTimer=setTimeout(observeCards,240)}},{passive:true});
  touch.addEventListener('change',observeCards);
  reduced.addEventListener('change',observeCards);
  window.addEventListener('resize',observeCards);
})();
