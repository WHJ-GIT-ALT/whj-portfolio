// Each point on the path displaces water. The outside of the expanding
// circles makes one continuous bow wave, even as the pointer changes course.
const size = 320;
const center = size / 2;
const clamp01 = value => Math.max(0,Math.min(1,value));
const cell = {length:112,life:900,spread:48,light:[201,255,224],shade:[0,35,24]};
const boat = {length:152,life:1020,spread:52,light:[200,241,255],shade:[1,24,53]};

export function createWaterWake() {
  const canvas = document.createElement('canvas');
  canvas.className = 'water-wake-canvas';
  canvas.setAttribute('aria-hidden','true');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return {move(){},clear(){}};
  canvas.hidden = true;
  document.body.append(canvas);

  const image = ctx.createImageData(size,size);
  const depth = new Float32Array(size*size);
  const intensity = new Float32Array(size*size);
  const points = [];
  const foam = [];
  let nextFoam = 0;
  let water;
  let last;
  let frame = 0;
  let lastDraw = 0;
  let speed = 0;

  function clear() {
    if (!last) return;
    cancelAnimationFrame(frame);
    frame = lastDraw = speed = nextFoam = 0;
    points.length = foam.length = 0;
    last = undefined;
    canvas.hidden = true;
  }

  function move(x,y,kind) {
    const now = performance.now();
    const style = kind === 'boat' ? boat : cell;
    if (!last || style !== water || Math.hypot(x-last.x,y-last.y) > 320) {
      clear();
      water = style;
      last = {x,y,time:now,travel:0};
      return;
    }
    const dx = x-last.x, dy = y-last.y;
    const distance = Math.hypot(dx,dy);
    if (distance < 2) return;
    const dt = Math.min(100,Math.max(4,now-last.time));
    if (now-last.time > 100) speed = 0;
    speed += (Math.min(1500,1000*distance/dt)-speed)*(1-Math.exp(-dt/46));
    const power = .34+.66*clamp01(speed/950);
    const travel = last.travel+distance;
    const bow = water === boat ? 18 : 0;
    const frontX = x+bow*dx/distance, frontY = y+bow*dy/distance;
    const previous = points.at(-1) ?? last;
    const frontDX = frontX-previous.x, frontDY = frontY-previous.y;
    const steps = Math.max(1,Math.ceil(Math.hypot(frontDX,frontDY)/4));
    for (let i=1;i<=steps;i++) {
      const t = i/steps;
      points.push({
        x:previous.x+frontDX*t,
        y:previous.y+frontDY*t,
        time:now-dt*(1-t),
        travel:last.travel+distance*t,
        power,
      });
    }
    if (water === boat) {
      // Emit by distance so high polling rates do not thicken the spray.
      while (nextFoam < travel) {
        const side = Math.random() < .5 ? -1 : 1;
        const offset = nextFoam-last.travel-13;
        const lateral = side*(1+Math.random()*4);
        foam.push({
          x:last.x+(dx*offset-dy*lateral)/distance,
          y:last.y+(dy*offset+dx*lateral)/distance,
          nx:-dy/distance*side,ny:dx/distance*side,
          time:now-dt*(travel-nextFoam)/distance,
          travel:nextFoam, radius:.45+Math.random()*.7, power,
        });
        nextFoam += 4+Math.random()*6;
      }
    }
    last = {x,y,time:now,travel};
    while (points.length && travel-points[0].travel > water.length) points.shift();
    if (!frame) frame = requestAnimationFrame(paint);
  }

  function stamp(x,y,radius,strength) {
    const extent = radius+10;
    const left = Math.max(0,Math.floor(x-extent));
    const right = Math.min(size-1,Math.ceil(x+extent));
    const top = Math.max(0,Math.floor(y-extent));
    const bottom = Math.min(size-1,Math.ceil(y+extent));
    for (let row=top;row<=bottom;row++) {
      const dy = row-y;
      let index = row*size+left;
      for (let col=left;col<=right;col++,index++) {
        const dx = col-x;
        const d = Math.sqrt(dx*dx+dy*dy)-radius;
        if (d >= depth[index]) continue;
        depth[index] = d;
        intensity[index] = strength;
      }
    }
  }

  function paintFoam(now,left,top) {
    while (foam.length && (now-foam[0].time > 380 || last.travel-foam[0].travel > 96)) foam.shift();
    ctx.fillStyle = '#cef4ff';
    for (const fleck of foam) {
      const age = clamp01((now-fleck.time)/380);
      const distance = last.travel-fleck.travel;
      const spread = age*8+distance*.085;
      ctx.globalAlpha = fleck.power*.68*(1-age)*(1-distance/96);
      ctx.beginPath();
      ctx.arc(fleck.x-left+fleck.nx*spread,fleck.y-top+fleck.ny*spread,fleck.radius,0,Math.PI*2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // A narrow sunlit edge and a darker trough read on both the green grid
  // and moving footage. The weaker second crest disperses farther out.
  function shade() {
    const pixels = image.data;
    const {light,shade} = water;
    for (let i=0;i<depth.length;i++) {
      const d = depth[i];
      if (d < -8 || d >= 10) continue;
      const crest = Math.max(0,1-Math.abs(d)/2.5);
      const trough = Math.max(0,1-Math.abs(d+3.1)/4.9);
      const echo = Math.max(0,1-Math.abs(d-6.2)/2.6);
      const strength = (.68*crest*crest-.46*trough*trough+.26*echo*echo)*intensity[i];
      const color = strength > 0 ? light : shade;
      pixels[i*4] = color[0];
      pixels[i*4+1] = color[1];
      pixels[i*4+2] = color[2];
      const x = i%size, y = Math.floor(i/size);
      const edge = Math.min(x,y,size-1-x,size-1-y);
      pixels[i*4+3] = Math.abs(strength)*255*clamp01(edge/22);
    }
    ctx.putImageData(image,0,0);
  }

  function paint(now) {
    frame = 0;
    while (points.length && now-points[0].time >= water.life) points.shift();
    if (!points.length) { clear(); return; }
    frame = requestAnimationFrame(paint);
    if (now-lastDraw < 8) return;
    lastDraw = now;
    canvas.hidden = false;
    const left = Math.round(last.x)-center, top = Math.round(last.y)-center;
    canvas.style.transform = `translate3d(${left}px,${top}px,0)`;
    depth.fill(10);
    image.data.fill(0);
    for (const point of points) {
      const age = clamp01((now-point.time)/water.life);
      const behind = last.travel-point.travel;
      const tail = clamp01(1-behind/water.length);
      const fade = (1-age)**2*(1+1.35*age);
      const strength = point.power*fade*tail**.88;
      // Carry the wave sideways, easing its speed as the crest dissolves.
      const spread = water.spread*age*(1.38-.38*age);
      const radius = water === boat
        ? 3+7*(1-Math.exp(-behind/13))+.22*behind+spread
        : 17+1.18*Math.sqrt(behind)+spread;
      stamp(point.x-left,point.y-top,radius,strength);
    }
    shade();
    if (water === boat) paintFoam(now,left,top);
  }

  return {move,clear};
}
