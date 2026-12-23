(() => {
  const section = document.querySelector('.abyss-section');
  const river = section?.querySelector('.image-river');
  if (!section || !river || section.querySelector('.image-grid-backdrop')) return;

  const svgNS = 'http://www.w3.org/2000/svg';
  const compact = matchMedia('(max-width:700px)');
  const svg = document.createElementNS(svgNS, 'svg');
  svg.classList.add('image-grid-svg');
  svg.setAttribute('viewBox', '0 0 1600 900');

  svg.setAttribute('preserveAspectRatio', 'none');
  svg.innerHTML = `
    <defs>
      <linearGradient id="gallery-recess-depth" x2="0%" y2="100%">
        <stop stop-color="#07130e"/><stop offset="1" stop-color="#0a1b13"/>
      </linearGradient>
      <linearGradient id="gallery-step-top" x2="0%" y2="100%">
        <stop stop-color="#13271c"/><stop offset="1" stop-color="#203c2c"/>
      </linearGradient>
      <linearGradient id="gallery-step-front" x2="0%" y2="100%">
        <stop stop-color="#152b1f"/><stop offset="1" stop-color="#08170f"/>
      </linearGradient>
    </defs>
    <path class="gallery-recess-walls"/>
    <path class="gallery-recess-bed" fill="url(#gallery-recess-depth)"/>
    <path class="gallery-step-top" fill="url(#gallery-step-top)"/>
    <path class="gallery-step-front" fill="url(#gallery-step-front)"/>
    <path class="gallery-drop-grid" fill="none"/>
    <path class="gallery-recess-rim" fill="none"/>
    <path class="gallery-step-edge" fill="none"/>
    <g class="drop-pulses"></g>`;

  const backdrop = document.createElement('div');
  backdrop.className = 'image-grid-backdrop';
  backdrop.setAttribute('aria-hidden', 'true');
  backdrop.appendChild(svg);
  section.insertBefore(backdrop, river);

  // Carry the gallery rails through the first part of the video section.
  const panels = [section, ...document.querySelectorAll('#videos')].map(element => {
    let canvas = svg;
    if (element !== section) {
      canvas = document.createElementNS(svgNS, 'svg');
      canvas.classList.add('site-grid-surface');
      canvas.setAttribute('preserveAspectRatio', 'none');
      canvas.setAttribute('aria-hidden', 'true');
      canvas.innerHTML = `
        <defs>
          <linearGradient id="film-depth-grid" gradientUnits="userSpaceOnUse" x2="0" y2="100%">
            <stop stop-color="#80c894"/>
            <stop offset=".28" stop-color="#81b1df"/>
          </linearGradient>
        </defs>
        <path class="gallery-drop-grid" fill="none"/>
        <g class="drop-pulses"></g>`;
      element.prepend(canvas);
    }
    const light = document.createElementNS(svgNS, 'path');
    canvas.querySelector('.drop-pulses').appendChild(light);
    return {element,canvas,grid:canvas.querySelector('.gallery-drop-grid'),light,offset:0,height:0};
  });

  const heroSvg = document.querySelector('[data-green-room]');
  const hero = heroSvg?.closest('.space-hero');
  if (!hero) return;

  const motion = matchMedia('(prefers-reduced-motion:reduce)');
  const visibleParts = new Set();
  let projectionFrame = 0;
  let pulseFrame = 0;
  let geometry;

  const screenPoint = (matrix, x, y) => {
    const point = new DOMPoint(x, y).matrixTransform(matrix);
    return {x:point.x / point.w, y:point.y / point.w};
  };

  const intersectFloor = (path, matrix, seamY) => {
    // The last visible segment includes the current camera and magnetic distortion.
    const coordinates = path.getAttribute('d').match(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/gi).map(Number);
    let next;
    for (let i = coordinates.length - 2; i >= 0; i -= 2) {
      const point = screenPoint(matrix, coordinates[i], coordinates[i+1]);
      if (next && next.y > point.y && point.y <= seamY) {
        const slope = (next.x - point.x) / (next.y - point.y);
        return point.x + (seamY - point.y) * slope;
      }
      next = point;
    }
    return null;
  };

  const drawRecess = (panel, width, verticals, rowHeight, drop) => {
    const posters = river.getBoundingClientRect();
    const inset = posters.left - drop.left;
    const innerTop = posters.top - drop.top - 10;
    const innerBottom = posters.bottom - drop.top + 8;
    const rimTop = Math.max(12, innerTop - Math.min(64, innerTop * .64));
    const stepEdge = panel.height - Math.max(21,Math.round(rowHeight*.58));
    const rimBottom = stepEdge-rowHeight;
    const innerRight = width - inset;
    const outer = `M0 ${rimTop}H${width}V${rimBottom}H0Z`;
    const inner = `M${inset} ${innerTop}H${innerRight}V${innerBottom}H${inset}Z`;
    panel.canvas.querySelector('.gallery-recess-walls').setAttribute('d', outer + inner);
    panel.canvas.querySelector('.gallery-recess-bed').setAttribute('d', inner);
    panel.canvas.querySelector('.gallery-recess-rim').setAttribute('d', outer + inner +
      `M0 ${rimTop}L${inset} ${innerTop}M${width} ${rimTop}L${innerRight} ${innerTop}` +
      `M0 ${rimBottom}L${inset} ${innerBottom}M${width} ${rimBottom}L${innerRight} ${innerBottom}`);
    panel.canvas.querySelector('.gallery-step-top').setAttribute('d',`M0 ${rimBottom}H${width}V${stepEdge}H0Z`);
    panel.canvas.querySelector('.gallery-step-front').setAttribute('d',`M0 ${stepEdge}H${width}V${panel.height}H0Z`);
    panel.canvas.querySelector('.gallery-step-edge').setAttribute('d',`M0 ${stepEdge}H${width}`);

    // Keep each rail on the same slope through the recess lip and tread.
    const lines = verticals.map(x => {
      const innerX = inset + x * (width - 2 * inset) / width;
      return `M${x} 0V${rimTop}L${innerX} ${innerTop}V${innerBottom}L${x} ${stepEdge}V${panel.height}`;
    });
    for (let y = rowHeight; y < rimTop; y += rowHeight) lines.push(`M0 ${y}H${width}`);
    for (let y = innerTop + rowHeight; y < innerBottom; y += rowHeight) {
      lines.push(`M0 ${y-10}L${inset} ${y}H${innerRight}L${width} ${y-10}`);
    }
    panel.grid.setAttribute('d', lines.join(''));
    panel.lightRow = y => {
      if (y <= rimTop || y >= rimBottom) return `M0 ${y}H${width}`;
      const depth = Math.min(1,(y-rimTop)/(innerTop-rimTop),(rimBottom-y)/(rimBottom-innerBottom));
      const edgeX = inset * depth;
      const edgeY = y - 10 * depth;
      return `M0 ${edgeY}L${edgeX} ${y}H${width-edgeX}L${width} ${edgeY}`;
    };
  };

  const updateConnections = () => {
    projectionFrame = 0;
    const drop = section.getBoundingClientRect();
    const projection = heroSvg.getScreenCTM();
    const paths = [...heroSvg.querySelectorAll('.space-grid path')].filter((_, i) => i % 4 === 0);
    if (!projection || !drop.width || !drop.height || paths.length !== 11) return;
    const matrix = projection.m11 === undefined
      ? new DOMMatrix([projection.a,projection.b,projection.c,projection.d,projection.e,projection.f])
      : projection;
    const rails = paths.map(path => intersectFloor(path, matrix, drop.top));
    if (rails.some(x => !Number.isFinite(x))) return;

    const width = drop.width;
    const depth = parseFloat(getComputedStyle(hero).paddingBottom);
    const rowHeight = Math.max(34, Math.min(62, depth * .37));
    const verticals = rails.map(x => x - drop.left);
    for (const panel of panels) {
      const rect = panel.element.getBoundingClientRect();
      panel.offset = rect.top - drop.top;
      panel.height = rect.height;
      panel.canvas.setAttribute('viewBox', `0 0 ${width} ${panel.height}`);
      if (panel.element === section) {
        drawRecess(panel,width,verticals,rowHeight,drop);
        continue;
      }
      const lines = verticals.map(x => `M${x} 0V${panel.height}`);
      const firstRow = (rowHeight - panel.offset % rowHeight) % rowHeight;
      for (let y = firstRow; y < panel.height; y += rowHeight) {
        lines.push(`M0 ${y}H${width}`);
      }
      panel.grid.setAttribute('d', lines.join(''));
    }
    geometry = {width,matrix,fold:drop.top,
      roomBack:heroSvg.dataset.roomBack.split(",").map(Number),
      pulses:[...heroSvg.querySelectorAll('.space-pulse')]};
  };

  const scheduleConnections = () => {
    if (!projectionFrame) projectionFrame = requestAnimationFrame(updateConnections);
  };
  // Only the visible seam needs to follow the pointer on every frame.
  hero.addEventListener('roomprojectionchange',() => {
    if (visibleParts.has(section)) scheduleConnections();
  });
  compact.addEventListener?.('change', scheduleConnections);
  window.addEventListener('resize', scheduleConnections, {passive:true});
  if (window.ResizeObserver) {
    const observer = new ResizeObserver(scheduleConnections);
    [hero,...panels.map(panel => panel.element)].forEach(element => observer.observe(element));
  }
  scheduleConnections();

  let inView = false;
  const dock = document.querySelector('#quickDock');
  const touch=matchMedia('(hover:none) and (pointer:coarse)').matches;
  let pulseTime=-Infinity;
  const animate = now => {
    pulseFrame = 0;
    if (!inView || motion.matches || document.hidden || dock.open) return;
    if(touch&&now-pulseTime<32){schedulePulse();return}
    pulseTime=now;
    if (geometry) {
      const {width,matrix,fold,pulses,roomBack} = geometry;
      const [backLeft,backRight,backTop,backBottom] = roomBack;
      const endY = 1500;
      const travel = endY-backBottom;
      const clock = touch ? now/14400%1 : pulses[0]?.getAnimations()[0]?.effect.getComputedTiming().progress ?? 0;
      const count = pulses.length;
      if (visibleParts.has(hero)) {
        pulses.forEach((pulse,i) => {
          const progress = (clock + count - i/count) % 1;
          if(touch)pulse.style.opacity=String(progress<.12?progress*.38/.12:progress<.55 ? .38-(progress-.12)*.2/.43:(1-progress)*.18/.45);
        const y = backBottom + travel*progress;
          const depth = (y-backBottom)/(900-backBottom);
          const left = backLeft*(1-depth);
          const right = backRight+(1600-backRight)*depth;
          const top = backTop*(1-depth);
          pulse.setAttribute('d',`M${left} ${top}H${right}V${y}H${left}Z`);
        });
      }

      // Find the fold on the room's projected centerline. Keep the same
      // position and speed as each pulse passes onto the vertical grid.
      const a = 800*matrix.m12 + matrix.m42;
      const b = 800*matrix.m14 + matrix.m44;
      const foldY = (fold*b-a)/(matrix.m22-fold*matrix.m24);
      const speed = (screenPoint(matrix,800,foldY+1).y-screenPoint(matrix,800,foldY-1).y)/2;
      const spacing = speed*travel/count;
      if (Number.isFinite(spacing) && spacing > 0) {
        const phase = (backBottom + travel*clock - foldY)*speed;
        for (const panel of panels) {
          if (!visibleParts.has(panel.element)) continue;
          const startY = ((phase-panel.offset)%spacing+spacing)%spacing;
          const lines = [];
          for (let y = startY; y < panel.height; y += spacing) lines.push(panel.lightRow ? panel.lightRow(y) : `M0 ${y}H${width}`);
          panel.light.setAttribute('d',lines.join(''));
        }
      }
    }
    pulseFrame = requestAnimationFrame(animate);
  };
  const schedulePulse = () => {
    if (touch&&document.body.classList.contains('is-loading'))return;
    if (!pulseFrame && inView && !motion.matches && !document.hidden) pulseFrame = requestAnimationFrame(animate);
  };
  const pulseObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => entry.isIntersecting ? visibleParts.add(entry.target) : visibleParts.delete(entry.target));
    if (entries.some(entry => entry.target === section && entry.isIntersecting)) scheduleConnections();
    inView = visibleParts.size > 0;
    schedulePulse();
  });
  window.addEventListener('site:ready',schedulePulse);
  pulseObserver.observe(hero);
  panels.forEach(panel => pulseObserver.observe(panel.element));
  document.addEventListener('visibilitychange',schedulePulse);
  new MutationObserver(schedulePulse).observe(dock,{attributes:true,attributeFilter:['open']});
  motion.addEventListener?.('change',schedulePulse);
})();
