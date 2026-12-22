const siteLoader = document.getElementById('siteLoader');

if (siteLoader) {
  siteLoader.innerHTML = `
    <div class="loader-topline"><span class="loader-brand">WHJ<span>.</span></span><span>王昊杰 · 个人网站</span></div>
    <div class="loader-center">
      <div class="loader-stage" aria-hidden="true">
        <div class="loader-orbit"></div>
        <div class="loader-sweep"></div>
        <div class="loader-icons">
          <div class="loader-icon loader-palette" data-loader-step="0"><svg class="loader-art" viewBox="0 0 160 160"><path d="M75 28c-30 0-53 22-53 52 0 28 20 45 47 47 12 0 17-8 14-17-2-8 2-14 12-13 23 3 40-12 40-30 0-21-25-39-60-39z" fill="#aa99fb"/><circle cx="65" cy="48" r="7" fill="#d4fc70"/><circle cx="46" cy="66" r="7.5" fill="#f2f1f6"/><circle cx="92" cy="49" r="7" fill="#33303e"/><circle cx="109" cy="68" r="7.5" fill="#f2f1f6"/><circle cx="61" cy="106" r="7" fill="#0b0b0e"/><g class="loader-brush"><path d="M123 27L67 105" fill="none" stroke="#f3f2f6" stroke-width="11" stroke-linecap="round"/><path d="M65 105l-8-6-7 12 12 7 9-10z" fill="#31303d"/><path d="M50 109c-3 9-7 15-15 18 14 1 22-4 27-13z" fill="#d4fc70"/></g></svg></div>
          <div class="loader-icon loader-keyboard" data-loader-step="1"><svg class="loader-art" viewBox="0 0 160 160"><rect x="18" y="39" width="124" height="86" rx="8" fill="#ab9afb"/><rect x="23" y="44" width="114" height="76" rx="5" fill="#33303e"/><g class="loader-keys"></g><rect class="loader-space-key" x="58" y="99" width="57" height="11" rx="2" fill="#d4fc70"/><rect x="30" y="99" width="11" height="11" rx="1.5" fill="#aa99fb"/><rect x="44" y="99" width="11" height="11" rx="1.5" fill="#f0eff4"/><rect x="118" y="99" width="11" height="11" rx="1.5" fill="#aa99fb"/></svg></div>
          <div class="loader-icon loader-film" data-loader-step="2"><svg class="loader-art" viewBox="0 0 160 160"><rect x="16" y="38" width="128" height="84" rx="2" fill="#aa99fb"/><path d="M23 56h34v51H23zm41 0h37v51H64zm44 0h29v51h-29z" fill="#050509"/><path d="M23 56h34v51H23zm41 0h37v51H64zm44 0h29v51h-29z" fill="none" stroke="#f1f0f5" stroke-width="3"/><path d="M60 55h42v4H60z" fill="#d4fc70"/><path d="M60 105h42v4H60z" fill="#aa99fb"/><g class="loader-perforations" fill="#050509"></g></svg><span class="loader-film-blade"></span></div>
          <div class="loader-icon loader-ruler" data-loader-step="3"><svg class="loader-art" viewBox="0 0 160 160"><path d="M26 25v110h112L26 25z" fill="#aa99fb"/><path d="M26 25v110h112" fill="none" stroke="#f2f1f5" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M52 76v33h34L52 76z" fill="#050509"/><path d="M30 48h10m-10 12h7m-7 12h10m-10 12h7m-7 12h10m-7 12h7m-7 12h10m14 11v-9m12 9v-6m12 6v-9m12 9v-6m12 6v-9" stroke="#33303e" stroke-width="2"/><circle cx="40" cy="42" r="3.5" fill="#d4fc70"/></svg></div>
          <div class="loader-icon loader-ai" data-loader-step="4"><svg class="loader-art" viewBox="0 0 160 160"><path d="M22 124l26-85h24l26 85H74l-4-17H49l-4 17zm32-35h12l-6-25z" fill="#aa99fb" fill-rule="evenodd"/><path d="M51 103h19" stroke="#d4fc70" stroke-width="7"/><rect x="109" y="39" width="23" height="85" fill="#f2f1f5"/><path d="M109 39h23v17h-23z" fill="#d4fc70"/></svg></div>
        </div>
        <div class="loader-dots"><i></i><i></i><i></i><i></i><i></i></div>
      </div>
      <div class="loader-finale" id="loaderFinale" aria-hidden="true"></div>
      <div class="loader-progress" role="progressbar" aria-label="网页加载进度" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><span id="loaderProgressFill"></span></div>
      <div class="loader-progress-meta"><span id="loaderStatus">正在准备</span><span id="loaderPercent">00%</span></div>
    </div>
    <div class="loader-footer"><span>VISUAL DESIGNER</span><span>© WHJ</span></div>
    <div class="loader-turn" aria-hidden="true"><div class="loader-turn-pattern"></div><div class="loader-turn-sheet"></div></div>
  `;
  const steps = [...siteLoader.querySelectorAll('[data-loader-step]')];
  const dots = [...siteLoader.querySelectorAll('.loader-dots i')];
  const sweep = siteLoader.querySelector('.loader-sweep');
  const finale = document.getElementById('loaderFinale');
  const progress = siteLoader.querySelector('[role="progressbar"]');
  const progressFill = document.getElementById('loaderProgressFill');
  const percentLabel = document.getElementById('loaderPercent');
  const statusLabel = document.getElementById('loaderStatus');
  const turnPanels = [...siteLoader.querySelectorAll('.loader-turn-pattern,.loader-turn-sheet')];
  const motionOff = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
  const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve));
  const labels = ['画面准备中', '灵感正在输入', '影像正在整理', '版式调整中', '即将完成'];
  const caps = [18, 34, 52, 70, 95];
  const isAtlas = document.body.classList.contains('atlas-page');
  const isCinema = document.body.classList.contains('cinema-page');
  const openingKey = 'whj-opening-seen';
  const entry = new URLSearchParams(location.search).get('entry');
  if (entry && ['atlas','cinema','logos'].includes(entry)) history.scrollRestoration='manual';
  const isLogos = document.body.classList.contains('identity-page');
  const isReturn = entry === 'atlas' || entry === 'cinema' || entry === 'logos' || isLogos;
  let openingSeen = false;
  try { openingSeen = !!sessionStorage.getItem(openingKey); } catch {}
  const isOpening = !isAtlas && !isCinema && !isReturn && !openingSeen;
  siteLoader.dataset.flow = isOpening ? 'opening' : 'route';
  const blockedContent = [...document.querySelectorAll('body > main, body > header, body > footer, body > a, body > button')].filter(element => !element.inert);
  blockedContent.forEach(element => { element.inert = true; });
  let loadedWeight = 0;
  let currentStage = -1;
  let highestStage = 0;
  let progressValue = 0;
  let resourcesReady = false;
  let cycle = 0;

  const svgNS = 'http://www.w3.org/2000/svg';
  const keys = steps[1].querySelector('.loader-keys');
  for (const row of [0,1,2]) {
    for (let col = 0; col < 7; col++) {
      const key = document.createElementNS(svgNS, 'rect');
      key.setAttribute('x', String(30 + col * 14));
      key.setAttribute('y', String(50 + row * 16));
      key.setAttribute('width', '11');
      key.setAttribute('height', '11');
      key.setAttribute('rx', '1.5');
      key.setAttribute('fill', row === 0 && col === 0 ? '#d4fc70' : '#f0eff4');
      keys.append(key);
    }
  }
  const holes = steps[2].querySelector('.loader-perforations');
  for (const y of [43,113]) {
    for (let col = 0; col < 11; col++) {
      const hole = document.createElementNS(svgNS, 'rect');
      hole.setAttribute('x', String(22 + col * 11));
      hole.setAttribute('y', String(y));
      hole.setAttribute('width', '5');
      hole.setAttribute('height', '5');
      hole.setAttribute('rx', '1');
      holes.append(hole);
    }
  }
  const filmFirst = steps[2].querySelector('.loader-art');
  const filmSecond = filmFirst.cloneNode(true);
  filmFirst.classList.add('film-half-a');
  filmSecond.classList.add('film-half-b');
  steps[2].insertBefore(filmSecond, steps[2].querySelector('.loader-film-blade'));
  if (isOpening) steps.forEach(step => {
    const item = document.createElement('div');
    item.className = 'loader-finale-item';
    const art = step.querySelector('.loader-art').cloneNode(true);
    art.classList.remove('film-half-a');
    item.append(art);
    finale.append(item);
  });

  function setProgress(value) {
    if(value<=progressValue)return;
    progressValue = Math.max(progressValue, value);
    progressFill.style.width = `${progressValue}%`;
    progress.setAttribute('aria-valuenow', String(progressValue));
    percentLabel.textContent = `${String(progressValue).padStart(2, '0')}%`;
  }

  function updateProgress() {
    setProgress(Math.min(8 + Math.round(loadedWeight),isOpening ? caps[highestStage] : 95));
  }

  function track(promise,weight) {
    return Promise.resolve(promise).catch(() => {}).then(() => {
      loadedWeight += weight;
      updateProgress();
    });
  }

  function trackImages(images) {
    const unique = [...new Map(images.map(image => [image.src,image])).values()];
    return unique.length ? Promise.all(unique.map(image => track(waitForImage(image),72/unique.length)))
      : track(undefined,72);
  }

  function setStage(index) {
    if (currentStage >= 0) steps[currentStage].classList.remove('is-active');
    steps[index].classList.add('is-active');
    dots.forEach((dot, dotIndex) => dot.classList.toggle('is-active', dotIndex === index));
    currentStage = index;
    highestStage = Math.max(highestStage, index);
    siteLoader.dataset.phase = String(index);
    statusLabel.textContent = labels[index];
    updateProgress();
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
      await trackImages([...document.querySelectorAll('[data-egg-cursor] img')]);
    }
  }

  const pattern = new Image();
  pattern.src = 'assets/whj-transition-tile.svg';
  const allReady = Promise.all([
    isAtlas ? waitForAtlas() : waitForHome(),
    track(document.fonts?.ready,8),
    track(waitForImage(pattern),15),
  ]).then(() => { resourcesReady = true; });
  const waitForBeat = (duration,interruptible) => interruptible ? Promise.race([pause(duration),allReady]) : pause(duration);

  async function playEntry() {
    const animation = steps[0].animate([
      {opacity:0,transform:'translate3d(0,18px,0) scale(.72) rotate(-18deg)'},
      {offset:.7,opacity:1,transform:'translate3d(0,-3px,0) scale(1.06) rotate(4deg)'},
      {opacity:1,transform:'translate3d(0,0,0) scale(1) rotate(0deg)'}
    ], {duration:360,easing:'cubic-bezier(.22,.75,.25,1)',fill:'both'});
    await Promise.race([animation.finished.catch(() => {}), pause(450)]);
    animation.cancel();
  }

  async function transitionTo(nextIndex,interruptible) {
    if (motionOff) { setStage(nextIndex); return; }
    const outgoing = steps[currentStage];
    const incoming = steps[nextIndex];
    const exitAnimation = outgoing.animate([
      {opacity:1,transform:'translate3d(0,0,0) scale(1) rotate(0deg)'},
      {offset:.2,opacity:1,transform:'translate3d(5px,0,0) scale(.97) rotate(6deg)'},
      {opacity:0,transform:'translate3d(-42px,-12px,0) scale(.72) rotate(-24deg)'}
    ], {duration:230,easing:'cubic-bezier(.55,.05,.78,.58)',fill:'forwards'});
    const enterAnimation = incoming.animate([
      {opacity:0,transform:'translate3d(48px,16px,0) scale(.68) rotate(28deg)'},
      {offset:.72,opacity:1,transform:'translate3d(-4px,-3px,0) scale(1.06) rotate(-5deg)'},
      {opacity:1,transform:'translate3d(0,0,0) scale(1) rotate(0deg)'}
    ], {duration:300,delay:140,easing:'cubic-bezier(.18,.72,.24,1)',fill:'forwards'});
    const arcAnimation = sweep.animate([
      {opacity:0,transform:'rotate(-75deg) scale(.93)'},
      {offset:.25,opacity:.9,transform:'rotate(0deg) scale(1)'},
      {offset:.75,opacity:.9,transform:'rotate(190deg) scale(1)'},
      {opacity:0,transform:'rotate(275deg) scale(.93)'}
    ], {duration:440,easing:'cubic-bezier(.3,.45,.4,1)',fill:'forwards'});
    await Promise.race([enterAnimation.finished.catch(() => {}), waitForBeat(580,interruptible)]);
    if (!interruptible || !resourcesReady) setStage(nextIndex);
    exitAnimation.cancel();
    enterAnimation.cancel();
    arcAnimation.cancel();
  }

  function finish() {
    siteLoader.remove();
    blockedContent.forEach(element => { element.inert = false; });
    document.body.classList.remove('is-loading');
    document.body.setAttribute('aria-busy', 'false');
    dispatchEvent(new Event('site:ready'));
  }

  async function playLoadingCycle(interruptible) {
    siteLoader.dataset.cycle = String(++cycle);
    await waitForBeat(300,interruptible);
    const holds = [0,620,680,640,550];
    for (let index = 1; index < steps.length; index++) {
      if (interruptible && resourcesReady) return;
      await transitionTo(index,interruptible);
      await waitForBeat(holds[index],interruptible);
    }
  }

  async function playEnteringSequence() {
    siteLoader.dataset.mode = 'entering';
    setProgress(100);
    statusLabel.textContent = '准备进入';
    if (motionOff) { finish(); return; }
    if (isOpening) {
      await pause(105);
      siteLoader.classList.add('is-progress-out');
      await pause(360);
      siteLoader.classList.add('is-finale');
      await pause(950);
      try { sessionStorage.setItem(openingKey,'1'); } catch {}
    }
    siteLoader.dataset.mode = 'transition';
    // Flush the initial positions so a cached route still gets both folds.
    siteLoader.getBoundingClientRect();
    siteLoader.classList.add('is-turning');
    await waitForTurnPanels();
    siteLoader.classList.add('is-revealing');
    await waitForTurnPanels();
    finish();
  }

  function waitForTurnPanels() {
    const animations = turnPanels.flatMap(panel => panel.getAnimations());
    return Promise.allSettled(animations.map(animation => animation.finished));
  }

  async function runLoader() {
    siteLoader.dataset.mode = 'loading';
    setStage(0);
    if (motionOff) {
      await allReady;
    } else {
      if (isOpening) {
        await playEntry();
        await playLoadingCycle(false);
        if (!resourcesReady) await transitionTo(0,true);
      } else {
        // Give the loading screen one paint even when the first previews are cached.
        await nextFrame();
        await nextFrame();
      }
      while (!resourcesReady) {
        await playLoadingCycle(true);
        if (!resourcesReady) await transitionTo(0,true);
      }
    }
    await playEnteringSequence();
  }

  runLoader().catch(error => {
    console.error('Loading sequence failed:', error);
    finish();
  });
}
