const fullTurn = Math.PI*2;
const maxTurn = Math.PI*1.08;
const angleDelta = angle => Math.atan2(Math.sin(angle),Math.cos(angle));

function turnToPoint({x,y,angle:entryHeading},target,radius,side) {
  const cx = x-Math.sin(entryHeading)*radius*side;
  const cy = y+Math.cos(entryHeading)*radius*side;
  const dx = target.x-cx, dy = target.y-cy;
  const distance = Math.hypot(dx,dy);
  if (distance < radius) return;
  const first = entryHeading-side*Math.PI/2;
  const tangent = Math.atan2(dy,dx)-side*Math.acos(radius/distance);
  const angle = side*angleDelta(tangent-first);
  const sweep = Math.abs(angle) < 1e-7 ? 0 : (angle+fullTurn)%fullTurn;
  const arc = sweep*radius;
  const length = arc+Math.sqrt(Math.max(0,distance**2-radius**2));
  if (sweep > maxTurn) return;

  const tx = cx+Math.cos(tangent)*radius, ty = cy+Math.sin(tangent)*radius;
  const heading = entryHeading+side*sweep;
  return {
    length,side,offset:0,
    pointAt(distanceAlong) {
      const step = Math.max(0,Math.min(length,distanceAlong));
      if (step < arc) {
        const angle = first+side*step/radius;
        return {x:cx+Math.cos(angle)*radius,y:cy+Math.sin(angle)*radius,angle:entryHeading+side*step/radius};
      }
      const tail = step-arc;
      return {x:tx+Math.cos(heading)*tail,y:ty+Math.sin(heading)*tail,angle:heading};
    },
  };
}

export function planSwimRoute(start,target,size,lastSide = 0) {
  if (Math.hypot(target.x-start.x,target.y-start.y) < 2) return;
  const margin = start.width*.075;
  const left = Math.min(margin,start.x), right = Math.max(size.width-margin,start.x);
  const top = Math.min(margin,start.y), bottom = Math.max(size.height-margin,start.y);
  const minimumRadius = Math.max(33,start.width*.31);
  let best, bestScore = Infinity;

  for (const radius of [minimumRadius*1.25,minimumRadius]) for (const side of [1,-1]) {
    const path = turnToPoint(start,target,radius,side);
    if (!path) continue;
    const score = path.length+(minimumRadius*1.25-radius)*.7+(lastSide && lastSide !== side ? 9 : 0);
    if (score >= bestScore) continue;
    const points = Math.max(12,Math.ceil(path.length/18));
    let clear = true;
    for (let i=1;i<=points;i++) {
      const {x,y} = path.pointAt(path.length*i/points);
      if (x < left-.5 || x > right+.5 || y < top-.5 || y > bottom+.5) { clear = false; break; }
    }
    if (clear) { best = path; bestScore = score; }
  }
  return best;
}

export function steerIntoWater(pose,viewport) {
  const x = (viewport.left+viewport.right)/2;
  const y = (viewport.top+viewport.bottom)/2;
  return angleDelta(Math.atan2(y-pose.y,x-pose.x)-pose.angle);
}
