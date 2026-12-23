(() => {
  const gallery = document.querySelector('#images');
  const link = gallery?.querySelector('.image-atlas-link');
  if (!link) return;
  const motion = matchMedia('(prefers-reduced-motion:reduce)');
  let prepared = false;
  let overlay;
  function prepare() {
    if (prepared) return;
    prepared = true;
    void import('./image-atlas-layout.js?v=review-2').then(({atlasTiles,images,measureAtlas}) => {
      const tiles = atlasTiles(measureAtlas(innerWidth,innerHeight),{x:0,y:0});
      const previews = new Set(tiles.map(({index}) => images[index].preview));
      for (const url of previews) {
        const image = new Image();
        image.fetchPriority = 'low';
        image.src = url;
      }
    }).catch(() => {});
    for (const [rel,href] of [
      ['prefetch',link.href],
      ['prefetch','image-atlas.css?v=mobile-10'],
      ['modulepreload','image-atlas.js?v=mobile-10'],
      ['modulepreload','atlas-picture-viewer.js?v=instant-1'],
    ]) {
      const resource = document.createElement('link');
      resource.rel = rel;
      resource.href = href;
      resource.dataset.atlasPrefetch = '';
      if (rel === 'modulepreload') resource.fetchPriority = 'low';
      document.head.append(resource);
    }
  }
  if(matchMedia('(hover:none) and (pointer:coarse)').matches)gallery.addEventListener('gallery:intent',prepare,{once:true});
  else for(const name of ['pointermove','pointerdown'])gallery.addEventListener(name,prepare,{passive:true,once:true});
  link.addEventListener('focus',prepare,{once:true});

  const go=()=>window.whjNavigate?window.whjNavigate(link.href):location.assign(link.href);
  window.addEventListener('whj:cancel',()=>{overlay?.remove();overlay=undefined});
  async function enter(point) {
    if (overlay) return;
    prepare();
    if (motion.matches) { go(); return; }
    overlay = document.createElement('div');
    overlay.className = 'atlas-portal';
    overlay.setAttribute('aria-hidden','true');
    overlay.style.setProperty('--portal-x',`${point?.x ?? innerWidth/2}px`);
    overlay.style.setProperty('--portal-y',`${point?.y ?? innerHeight/2}px`);
    const iris = document.createElement('div');
    iris.className = 'atlas-portal-iris';
    overlay.append(iris);
    document.body.append(overlay);
    const animation = iris.getAnimations()[0];
    await animation?.finished.catch(() => {});
    go();
  }

  gallery.addEventListener('gallerymaxspeed',event=>{ void enter(event.detail); });
  link.addEventListener('click',event => {
    event.preventDefault();
    if (!event.detail || motion.matches) void enter();
  });
  window.addEventListener('pageshow',event => {
    if (event.persisted) { overlay?.remove(); overlay = undefined; }
  });
})();
