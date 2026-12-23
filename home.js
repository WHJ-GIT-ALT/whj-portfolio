(() => {
  const topbar = document.querySelector('.topbar');
  const sections = [...topbar.querySelectorAll('nav a')].map(link => ({
    link,
    section:document.querySelector(link.hash==='#seabed' ? '.cinema-exit' : link.hash),
  }));
  let navigationFrame = 0;
  let currentLink;

  function updateNavigation() {
    navigationFrame = 0;
    const readingLine = topbar.offsetHeight + Math.min(140,innerHeight*.18);
    let nextLink;
    for (const {link,section} of sections) {
      if (section.getBoundingClientRect().top <= readingLine) nextLink = link;
    }
    const scrolling = document.scrollingElement;
    if (scrolling.scrollTop > 0 && scrolling.scrollTop + scrolling.clientHeight >= scrolling.scrollHeight - 2) {
      nextLink = sections.at(-1).link;
    }
    if (nextLink === currentLink) return;
    currentLink?.removeAttribute('aria-current');
    nextLink?.setAttribute('aria-current','location');
    currentLink = nextLink;
  }

  function scheduleNavigation() {
    if (!navigationFrame) navigationFrame = requestAnimationFrame(updateNavigation);
  }

  window.addEventListener('scroll',scheduleNavigation,{passive:true});
  window.addEventListener('resize',scheduleNavigation,{passive:true});
  window.addEventListener('site:ready',scheduleNavigation);
  scheduleNavigation();
})();


// One scroll per intent. A new click retargets immediately, including a long jump.
(() => {
  let frame=0;
  const stop=()=>{cancelAnimationFrame(frame);frame=0};
  for(const type of ['wheel','touchstart','pointerdown','keydown','popstate','pagehide'])
    window.addEventListener(type,stop,{passive:true});
  document.addEventListener('click',event=>{
    const a=event.target.closest('.topbar a[href^="#"],.space-next');
    if(!a||event.defaultPrevented||event.button||event.metaKey||event.ctrlKey||event.altKey||event.shiftKey)return;
    const target=document.getElementById(a.hash.slice(1));if(!target)return;
    event.preventDefault();stop();
    if(location.hash!==a.hash)history.pushState(history.state,'',a.hash);
    const y=scrollY,dy=Math.min(document.scrollingElement.scrollHeight-innerHeight-y,target.getBoundingClientRect().top);
    const start=performance.now(),ms=matchMedia('(prefers-reduced-motion:reduce)').matches?0:Math.min(430,225+Math.abs(dy)*.036);
    function step(now){
      const t=ms?Math.max(0,Math.min(1,(now-start)/ms)):1;
      window.scrollTo({top:y+dy*(1-(1-t)**3),behavior:'instant'});
      frame=t<1?requestAnimationFrame(step):0
    }
    step(start)
  });
})();
