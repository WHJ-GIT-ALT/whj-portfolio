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

