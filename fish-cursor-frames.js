export const fishFrameSize = 64;
export const fishFrameRate = 9;
export const fishFrameCount = 12;
export const fishActionFrames = {turn:20, boost:18};
export const fishActionRate = 24;

export function fishActionPose(action, frame) {
  const t = Math.max(0, Math.min(1,frame/(fishActionFrames[action]-1)));
  const smooth = x => x*x*(3-2*x);
  if (action === 'turn') {
    const sweep = Math.PI * .72;
    const heading = sweep * smooth(t);
    return {heading, bend:-(Math.sin(Math.PI*t)**2)*1.3, distance:0};
  }
  const chargeEnd = .29;
  const charge = Math.sin(Math.PI*Math.min(1,t/chargeEnd));
  const burst = Math.max(0,(t-chargeEnd)/(1-chargeEnd));
  return {
    heading:0,
    bend:0,
    distance:-.045*charge + .21*(1-(1-burst)**2.5),
    stretch:1-.2*charge+.13*Math.sin(Math.PI*burst),
    amplitude:1+.58*charge+.38*Math.sin(Math.PI*burst),
    phase:2*Math.PI*(.55*t+2.65*t*t),
  };
}

export function drawFishFrame(context, frame, size = fishFrameSize, pose = {}) {
  const {bend = 0, stretch = 1, amplitude = 1, spineAngles} = pose;
  const phase = pose.phase ?? 2 * Math.PI * frame / fishFrameCount;
  let trailX = 58;
  let trailY = 32;
  const spine = Array.from({length:27}, (_,i) => {
    const t = i / 26;
    const distance = 43*t*stretch;
    const curve = bend*t;
    let x = 58 - distance*(curve ? Math.sin(curve)/curve : 1);
    let y = 32 - distance*(curve ? (1-Math.cos(curve))/curve : 0);
    let tangent = curve;
    if (spineAngles && i > 0) {
      const sample = (i-.5)/26*(spineAngles.length-1);
      const index = Math.floor(sample);
      const weight = sample-index;
      tangent = spineAngles[index]*(1-weight) + spineAngles[index+1]*weight;
      trailX -= (43*stretch/26)*Math.cos(tangent);
      trailY -= (43*stretch/26)*Math.sin(tangent);
      x = trailX;
      y = trailY;
    }
    const wave = 9*t**1.7*amplitude*Math.sin(phase - t*5.2);
    x -= Math.sin(tangent)*wave;
    y += Math.cos(tangent)*wave;
    const radius = 1.2*t + 6.3*Math.sin(Math.PI*t**.64)**1.4;
    return {x,y,radius};
  });

  // Offset each sample along the local normal so the silhouette bends as a body.
  const contour = (offset, reverse = false) => {
    const points = spine.map(({x,y,radius},i) => {
      const before = spine[Math.max(0,i-1)];
      const after = spine[Math.min(spine.length-1,i+1)];
      const dx = after.x-before.x;
      const dy = after.y-before.y;
      const length = Math.hypot(dx,dy);
      return {x:x + dy/length*radius*offset, y:y - dx/length*radius*offset};
    });
    return reverse ? points.reverse() : points;
  };

  const drawContour = points => {
    const middle = (first,second) => [(first.x+second.x)/2,(first.y+second.y)/2];
    context.beginPath();
    context.moveTo(...middle(points.at(-1),points[0]));
    points.forEach((point,i) => {
      context.quadraticCurveTo(point.x,point.y,...middle(point,points[(i+1)%points.length]));
    });
    context.closePath();
  };

  context.save();
  context.scale(size/fishFrameSize,size/fishFrameSize);
  const neck = spine.at(-1);
  const previous = spine.at(-2);
  const angle = Math.atan2(neck.y-previous.y, neck.x-previous.x);
  const tailPoint = (along, across) => ({
    x:neck.x + along*Math.cos(angle) - across*Math.sin(angle),
    y:neck.y + along*Math.sin(angle) + across*Math.cos(angle),
  });
  drawContour([
    ...contour(-1),
    tailPoint(6,3.25), tailPoint(11,4.5), tailPoint(10,3.6),
    tailPoint(6,0), tailPoint(10,-3.6), tailPoint(11,-4.5), tailPoint(6,-3.25),
    ...contour(1,true),
  ]);
  context.fillStyle = '#ff974b';
  context.fill();
  context.restore();
}
