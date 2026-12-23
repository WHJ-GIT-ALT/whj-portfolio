// A finite back wall and four connected planes make this a room, never a tunnel to a point.
const space = document.querySelector('[data-green-room]');

if (space) {
  const compact = matchMedia('(max-width:700px)');
  const hero = space.closest('.space-hero');
  const core = hero.querySelector('.space-room-core');
  const fitRoom = () => {
    const width = hero.clientWidth;
    const height = core.clientHeight;
    if (!width || !height) return;
    const scale = Math.max(width / 1600, height / 900);
    const scaleX = compact.matches ? width / 1600 : scale;
    const scaleY = compact.matches ? height / 900 : scale;
    const viewWidth = width / scaleX;
    const viewHeight = height / scaleY;
    space.setAttribute('viewBox', `${(1600-viewWidth)/2} ${(900-viewHeight)/2} ${viewWidth} ${hero.clientHeight/scaleY}`);
    hero.dispatchEvent(new Event('roomprojectionchange'));
  };

  let magnetSegments = [];
  let magnetPaths = [];
  const bentPaths = new Set();
  const renderRoom = () => {
  bentPaths.clear();
  const back = compact.matches
    ? {left:350, right:1250, top:225, bottom:665}
    : {left:530, right:1070, top:225, bottom:665};
  space.dataset.roomBack = [back.left,back.right,back.top,back.bottom].join(",");
  const floorEnd = 1550;
  const floorX = (origin, atFront, y) => origin + (atFront-origin) * (y-back.bottom) / (900-back.bottom);
  const floorLeft = floorX(back.left,0,floorEnd);
  const floorRight = floorX(back.right,1600,floorEnd);
  const grid = [];
  const divisions = 10;
  for (let i = 0; i <= divisions; i++) {
    const t = i / divisions;
    const backX = back.left + (back.right - back.left) * t;
    const frontX = 1600 * t;
    const backY = back.top + (back.bottom - back.top) * t;
    const frontY = 900 * t;
    grid.push([backX,back.bottom,floorX(backX,frontX,floorEnd),floorEnd],[backX,back.top,frontX,0]);
    grid.push([back.left,backY,0,frontY],[back.right,backY,1600,frontY]);
  }
  const depth = [.13,.26,.42,.61,.81,1];
  const crossbars = depth.map((t,i) => {
    const left = back.left * (1-t);
    const right = back.right + (1600-back.right)*t;
    const top = back.top * (1-t);
    const bottom = back.bottom + (900-back.bottom)*t;
    return `<rect x="${left.toFixed(1)}" y="${top.toFixed(1)}" width="${(right-left).toFixed(1)}" height="${(bottom-top).toFixed(1)}" opacity="${(.3+i*.09).toFixed(2)}"/>`;
  }).join('');
  const floorBars = [942,995,1056,1125,1202,1287,1380,1481].map(y =>
    `M${floorX(back.left,0,y)} ${y}H${floorX(back.right,1600,y)}`).join('');
  const backGrid = [];
  for (let i=1;i<6;i++) {
    const x = back.left + (back.right-back.left)*i/6;
    const y = back.top + (back.bottom-back.top)*i/6;
    backGrid.push([x,back.top,x,back.bottom],[back.left,y,back.right,y]);
  }
  magnetSegments = backGrid.concat(grid);
  const pulses = Array.from({length:6}, (_,i) => `<path class="space-pulse" style="animation-delay:${(-i*2.4).toFixed(2)}s"/>`).join('');
  space.innerHTML = `<defs>
    <radialGradient id="space-bg" cx="50%" cy="49%" r="70%"><stop stop-color="#173b2a"/><stop offset=".4" stop-color="#10251a"/><stop offset="1" stop-color="#06110c"/></radialGradient>
    <radialGradient id="back-glow"><stop stop-color="#53b876" stop-opacity=".44"/><stop offset="1" stop-color="#2e8b57" stop-opacity="0"/></radialGradient>
    <linearGradient id="space-floor" gradientUnits="userSpaceOnUse" x1="0" y1="665" x2="0" y2="1130"><stop stop-color="#1b3927"/><stop offset=".49" stop-color="#0b1b12"/><stop offset="1" stop-color="#0d2017"/></linearGradient>
    <linearGradient id="space-vignette" x2="0" y2="1"><stop stop-color="#050407" stop-opacity=".42"/><stop offset=".33" stop-opacity="0"/><stop offset="1" stop-opacity="0"/></linearGradient>
    <filter id="space-glow"><feGaussianBlur stdDeviation="3"/></filter>
  </defs>
  <rect width="1600" height="900" fill="url(#space-bg)"/>
  <path d="M0 0H1600L${back.right} ${back.top}H${back.left}Z" fill="#0a1a12"/>

  <path d="M0 0L${back.left} ${back.top}V${back.bottom}L0 900Z" fill="#0d2419"/>
  <path d="M1600 0L${back.right} ${back.top}V${back.bottom}L1600 900Z" fill="#0e281b"/>
  <path d="M${floorLeft} ${floorEnd}H${floorRight}L${back.right} ${back.bottom}H${back.left}Z" fill="url(#space-floor)"/>
  <rect x="${back.left}" y="${back.top}" width="${back.right-back.left}" height="${back.bottom-back.top}" fill="#123524"/>
  <rect x="${back.left-60}" y="${back.top-60}" width="${back.right-back.left+120}" height="${back.bottom-back.top+120}" fill="url(#back-glow)"/>
  <g class="space-back-grid" fill="none" stroke="#69bc83" stroke-width="1" opacity=".5">${backGrid.map(([x1,y1,x2,y2]) => `<path d="M${x1} ${y1}L${x2} ${y2}"/>`).join('')}</g>
  <rect x="${back.left+30}" y="${back.top+30}" width="${back.right-back.left-60}" height="${back.bottom-back.top-60}" fill="none" stroke="#9ad9a7" stroke-width="1.5" opacity=".55"/>
  <g class="space-grid" fill="none" stroke="#63b87e" stroke-width="1.1" opacity=".6">${grid.map(([x1,y1,x2,y2]) => `<path d="M${x1} ${y1}L${x2} ${y2}"/>`).join('')}</g>
  <path d="${floorBars}" fill="none" stroke="#78d39a" stroke-width="1.1" opacity=".35"/>
  <g class="space-bars" fill="none" stroke="#78d39a" stroke-width="1.2">${crossbars}</g>
  <g class="space-edge-glow" fill="none" stroke="#69cc88" stroke-width="7" opacity=".38" filter="url(#space-glow)"><path d="M0 0L${back.left} ${back.top}H${back.right}L1600 0M0 900L${back.left} ${back.bottom}H${back.right}L1600 900"/></g>
  <g fill="none" stroke="#96e2ab" stroke-width="2" opacity=".8"><path d="M0 0L${back.left} ${back.top}H${back.right}L1600 0M0 900L${back.left} ${back.bottom}H${back.right}L1600 900"/></g>
  <g class="space-pulses" fill="none" stroke="#9de5af" stroke-width="2">${pulses}</g>
  <rect width="1600" height="900" fill="url(#space-vignette)" pointer-events="none"/>`;
  magnetPaths = [...space.querySelectorAll('.space-back-grid path, .space-grid path')];
  };
  renderRoom();
  fitRoom();
  compact.addEventListener?.('change', () => { renderRoom(); fitRoom(); });
  if (window.ResizeObserver) new ResizeObserver(fitRoom).observe(hero);
  else window.addEventListener('resize', fitRoom, {passive:true});

  const identity = hero.querySelector('.space-identity');
  const waterLayer = hero.querySelector('.water-effects');
  const eggCursor = document.querySelector('[data-egg-cursor]');
  const motionOff = matchMedia('(prefers-reduced-motion:reduce)').matches;
  if (!motionOff && waterLayer) {
    let bubbleSeed = 2371;
    const random = () => ((bubbleSeed = (bubbleSeed * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < (compact.matches?7:16); i++) {
      const bubble = document.createElement('span');
      bubble.className = 'water-bubble';
      const duration = 10 + random() * 9;
      bubble.style.cssText = `--bubble-origin-x:${(42+random()*16).toFixed(1)}%;--bubble-origin-y:${(43+random()*14).toFixed(1)}%;--bubble-size:${(4+random()*5).toFixed(1)}px;--bubble-duration:${duration.toFixed(1)}s;--bubble-delay:${(-random()*duration).toFixed(1)}s;--bubble-dx:${(-45+random()*90).toFixed(1)}vw;--bubble-dy:${(-44+random()*88).toFixed(1)}vh;--bubble-opacity:${(.23+random()*.25).toFixed(2)}`;
      waterLayer.append(bubble);
    }
  }
  if (matchMedia('(pointer:fine)').matches && !motionOff) {
    let goalX = 0, goalY = 0, currentX = 0, currentY = 0, running = false;
    let goalPX = 800, goalPY = 450, currentPX = 800, currentPY = 450;
    let goalPull = 0, currentPull = 0;
    const updateMagnet = () => {
      const radius = 155;
      for (let i = 0; i < magnetSegments.length; i++) {
        const [x1,y1,x2,y2] = magnetSegments[i];
        const path = magnetPaths[i];
        const dx = x2-x1, dy = y2-y1;
        const along = Math.max(0,Math.min(1,((currentPX-x1)*dx+(currentPY-y1)*dy)/(dx*dx+dy*dy)));
        const offX = currentPX-x1-dx*along, offY = currentPY-y1-dy*along;
        if (currentPull <= .002 || offX*offX+offY*offY >= radius*radius) {
          if (bentPaths.delete(path)) {
            path.setAttribute('d',`M${x1} ${y1}L${x2} ${y2}`);
            path.style.stroke = '';
          }
          continue;
        }
        bentPaths.add(path);
        let d = '';
        let nearest = radius;
        for (let step = 0; step <= 14; step++) {
          const t = step / 14;
          let x = x1 + (x2-x1)*t;
          let y = y1 + (y2-y1)*t;
          const distance = Math.hypot(currentPX-x,currentPY-y);
          nearest = Math.min(nearest,distance);
          if (distance < radius && currentPull > .002) {
            const falloff = (1-distance/radius)**2 * currentPull * .43;
            x += (currentPX-x)*falloff;
            y += (currentPY-y)*falloff;
          }
          d += `${step ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
        }
        path.setAttribute('d',d);
        path.style.stroke = nearest < radius*.65 && currentPull > .08 ? '#ffaf70' : '';
      }
    };
    const paint = () => {
      currentX += (goalX - currentX) * .085;
      currentY += (goalY - currentY) * .085;
      currentPX += (goalPX-currentPX)*.16;
      currentPY += (goalPY-currentPY)*.16;
      currentPull += (goalPull-currentPull)*.12;
      space.style.setProperty('--room-x', `${(-currentX * 18).toFixed(2)}px`);
      space.style.setProperty('--room-y', `${(-currentY * 13).toFixed(2)}px`);
      space.style.setProperty('--room-ry', `${(-currentX * 2.2).toFixed(2)}deg`);
      space.style.setProperty('--room-rx', `${(currentY * 1.5).toFixed(2)}deg`);
      identity.style.setProperty('--name-x', `${(currentX * 7).toFixed(2)}px`);
      identity.style.setProperty('--name-y', `${(currentY * 5).toFixed(2)}px`);
      updateMagnet();
      hero.dispatchEvent(new Event('roomprojectionchange'));
      if (Math.abs(goalX-currentX) > .003 || Math.abs(goalY-currentY) > .003 ||
          Math.abs(goalPX-currentPX) > .3 || Math.abs(goalPY-currentPY) > .3 ||
          Math.abs(goalPull-currentPull) > .003) {
        requestAnimationFrame(paint);
      } else {
        running = false;
      }
    };
    const update = () => { if (!running) { running = true; requestAnimationFrame(paint); } };
    hero.addEventListener('pointermove', event => {
      eggCursor?.classList.add('is-in-room');
      const rect = hero.getBoundingClientRect();
      goalX = Math.max(-1, Math.min(1, (event.clientX - rect.left) / rect.width * 2 - 1));
      goalY = Math.max(-1, Math.min(1, (event.clientY - rect.top) / rect.height * 2 - 1));
      const projection = space.getScreenCTM();
      goalPull = 0;
      if (projection) {
        const matrix = projection.m11 === undefined
          ? new DOMMatrix([projection.a,projection.b,projection.c,projection.d,projection.e,projection.f])
          : projection;
        // Solve for the pointer on the drawing plane after perspective division.
        const x = event.clientX;
        const y = event.clientY;
        const a = matrix.m11 - x * matrix.m14;
        const b = matrix.m21 - x * matrix.m24;
        const c = matrix.m12 - y * matrix.m14;
        const d = matrix.m22 - y * matrix.m24;
        const e = x * matrix.m44 - matrix.m41;
        const f = y * matrix.m44 - matrix.m42;
        const determinant = a*d - b*c;
        if (Number.isFinite(determinant) && Math.abs(determinant) > 1e-8) {
          goalPX = (e*d - b*f) / determinant;
          goalPY = (a*f - e*c) / determinant;
          goalPull = 1;
        }
      }
      update();
    }, {passive:true});
    hero.addEventListener('pointerleave', () => {
      eggCursor?.classList.remove('is-in-room');
      goalX = goalY = goalPull = 0;
      update();
    });
  }
  if (!motionOff && waterLayer) {
    let pressX = NaN, pressY = NaN;
    hero.addEventListener('pointerdown', event => {
      pressX = event.clientX;
      pressY = event.clientY;
    }, {passive:true});
    hero.addEventListener('click', event => {
      if (event.detail === 0) return;
      if (Number.isFinite(pressX) && Math.hypot(event.clientX-pressX,event.clientY-pressY) > 8) return;
      const rect = hero.getBoundingClientRect();
      addClickRipple(event.clientX-rect.left,event.clientY-rect.top);
    }, {passive:true});
    function addClickRipple(x,y) {
      const ripple = document.createElement('span');
      ripple.className = 'water-ripple';
      ripple.style.left = `${x}px`;
      ripple.style.top = `${y}px`;
      waterLayer.append(ripple);
      setTimeout(() => ripple.remove(), 1600);
    }
  }
}

if(matchMedia('(hover:none) and (pointer:coarse)').matches){
  addEventListener('site:ready',()=>{
    const hero=document.querySelector('.space-hero');
    if(!hero||scrollY>80||location.hash&&location.hash!=='#top'||location.search.includes('entry=')||location.search.includes('quick='))return;
    try{
      if(sessionStorage.getItem('whj-touch-note'))return;
      sessionStorage.setItem('whj-touch-note','1');
    }catch{}
    const note=document.createElement('p');
    note.className='touch-note';
    note.textContent='电脑端可体验完整交互';
    hero.append(note);
    setTimeout(()=>note.remove(),5400);
  },{once:true});
}
