(() => {
  const films = [
    ['tea-teaser','《茶经·泪》先导片'],
    ['messenger','《信使的一天》'],
    ['ink-city','《墨城》'],
    ['future-home-student','未来家园宣传片（学生版）'],
    ['future-home-practice','未来家园社会实践'],
    ['color-run','彩色跑活动宣传片'],
    ['cordyceps-spot','蛹虫草泡腾片广告'],
  ];
  const screen = document.querySelector('.cinema-screen');
  const video = screen.querySelector('video');
  const title = screen.querySelector('#filmTitle');
  const seek = screen.querySelector('.seek');
  const time = screen.querySelector('.time');
  const retry = screen.querySelector('.retry');
  const play = screen.querySelector('.toggle-play');
  const sound = screen.querySelector('.sound');
  const expand = screen.querySelector('.expand');
  const back = document.querySelector('.cinema-back');
  const light = document.querySelector('.reflected-light').getContext('2d');
  const reducedMotion = matchMedia('(prefers-reduced-motion:reduce)');
  let index = 0;
  let generation = 0;

  let entered = false;
  let touchTimer,seekFrame=0,seekTarget=null;
  const relative=delta=>films[(index+films.length+delta)%films.length][0];
  let lastTouch = -Infinity;
  let lastLight = 0;

  function clock(seconds) {
    if (!Number.isFinite(seconds)) return '0:00';
    return Math.floor(seconds/60)+':'+String(Math.floor(seconds%60)).padStart(2,'0');
  }

  function updateProgress() {
    const duration = Number.isFinite(video.duration) ? video.duration : 0;
    const current = seekTarget ?? video.currentTime;
    seek.disabled = !duration;
    seek.max = duration || 1;
    seek.value = current;
    seek.style.setProperty('--progress',(duration ? 100*current/duration : 0)+'%');
    time.textContent = clock(current)+' / '+clock(duration);
    seek.setAttribute('aria-valuetext',time.textContent);
    // Sample the film at low resolution, using the existing decoder.
    if (light && video.readyState >= 2 && !reducedMotion.matches && performance.now()-lastLight > 150) {
      light.drawImage(video,0,0,16,9);
      lastLight = performance.now();
    }
  }

  function updateControls() {
    const playing = !video.paused && !video.ended;
    screen.classList.toggle('playing',playing);
    screen.classList.toggle('muted',video.muted);
    play.setAttribute('aria-label',playing ? '暂停' : '播放');
    sound.setAttribute('aria-label',video.muted ? '开启声音' : '静音');
    expand.setAttribute('aria-label',document.fullscreenElement ? '退出全屏' : '全屏');
  }

  async function begin() {
    const request = generation;
    try {
      await video.play();
    } catch (error) {
      if (request !== generation || error.name === 'AbortError') return;
      if (error.name === 'NotAllowedError') {
        if (!video.muted) {
          video.muted = true;
          return begin();
        }
        screen.dataset.state = 'paused';
        return;
      }
      if (video.error) handleError();
    }
  }

  function loadFilm(next) {
    const token=++generation;
    cancelAnimationFrame(seekFrame);seekFrame=0;seekTarget=null;
    video.pause();

    index = (next+films.length)%films.length;
    const [id,name] = films[index];
    title.textContent = name;
    screen.style.setProperty('--still','url("assets/video-library/'+id+'.jpg")');
    retry.hidden = true;
    screen.dataset.state = 'loading';
    light?.clearRect(0,0,16,9);
    window.loadMovie(video,id,()=>{if(token===generation){screen.dataset.state='failed';retry.hidden=false}});
    updateProgress();
    if (entered) begin();
    updateControls();
  }

  function handleError() {
    if (!video.error) return;

    screen.dataset.state = 'failed';
    retry.hidden = false;
  }

  function togglePlay() {
    if (video.error || screen.dataset.state==='failed') loadFilm(index);
    else if (video.paused) begin();
    else video.pause();
    updateControls();
  }

  async function fullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (screen.requestFullscreen) await screen.requestFullscreen();
      else video.webkitEnterFullscreen?.();
    } catch {
      video.webkitEnterFullscreen?.();
    }
  }

  function showControls(event) {
    clearTimeout(touchTimer);
    screen.classList.add('show-controls');
    if (event.pointerType === 'touch') {
      touchTimer = setTimeout(() => screen.classList.remove('show-controls'),3500);
    }
  }

  for (const type of ['pointerenter','pointermove']) {
    screen.addEventListener(type,event => {
      if (event.pointerType !== 'touch') showControls(event);
    });
  }
  screen.addEventListener('pointerleave',event => {
    if (event.pointerType !== 'touch') screen.classList.remove('show-controls');
  });
  screen.addEventListener('pointerdown',event => {
    if (event.pointerType === 'touch') {
      lastTouch = performance.now();
      if (event.target === video && screen.classList.contains('show-controls')) screen.classList.remove('show-controls');
      else showControls(event);
    }
  });
  for(const [selector,delta] of [['.previous',-1],['.next',1]]){
    const button=screen.querySelector(selector);
    const warm=()=>window.warmMovie?.(relative(delta));
    for(const type of ['pointerenter','focus','pointerdown'])button.addEventListener(type,warm,{passive:true})
  }
  screen.querySelector('.previous').addEventListener('click',() => loadFilm(index-1));
  screen.querySelector('.next').addEventListener('click',() => loadFilm(index+1));
  play.addEventListener('click',togglePlay);
  video.addEventListener('click',event => {
    if (event.pointerType !== 'touch' && performance.now()-lastTouch > 600) togglePlay();
  });
  sound.addEventListener('click',() => { video.muted = !video.muted;updateControls(); });
  seek.addEventListener('input',() => {
    seekTarget = Number(seek.value);
    updateProgress();
    if(!seekFrame)seekFrame=requestAnimationFrame(()=>{
      seekFrame=0;
      if(seekTarget!==null){video.currentTime=seekTarget;seekTarget=null}
    });
  });
  retry.addEventListener('click',() => loadFilm(index));
  expand.addEventListener('click',fullscreen);
  document.addEventListener('fullscreenchange',updateControls);
  document.addEventListener('keydown',event => {
    if (!entered || event.altKey || event.ctrlKey || event.metaKey || event.target === seek) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      if (!event.repeat) loadFilm(index+(event.key === 'ArrowLeft' ? -1 : 1));
    } else if (event.code === 'Space' && !event.target.closest('button,a')) {
      event.preventDefault();
      if (!event.repeat) togglePlay();
    }
  });

  video.addEventListener('error',handleError);
  video.addEventListener('loadeddata',()=>{if(video.paused&&video.readyState>=2)screen.dataset.state='paused'});
  video.addEventListener('playing',() => { screen.dataset.state = 'playing'; });
  video.addEventListener('waiting',() => {
    if (!video.paused) screen.dataset.state = 'waiting';
  });
  video.addEventListener('pause',() => {
    if (!video.error && video.paused && video.readyState >= 2) screen.dataset.state = 'paused';
  });
  video.addEventListener('ended',() => { if (video.ended) loadFilm(index+1); });
  for (const event of ['play','pause','volumechange','ended']) video.addEventListener(event,updateControls);
  for (const event of ['loadedmetadata','loadeddata','timeupdate','durationchange']) video.addEventListener(event,updateProgress);
  window.addEventListener('site:ready',() => {
    entered = true;
    if (!video.error) begin();
  },{once:true});
  window.addEventListener('pagehide',() => video.pause());
  back.addEventListener('click',event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    video.pause();
    if(window.whjNavigate)window.whjNavigate(back.href,true);
    else location.replace(back.href);
  });
  updateControls();
  loadFilm(0);
})();
