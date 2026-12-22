import {createSharkMesh} from './video-shark-mesh.js?v=shark-uniform-fade-6';

const jointRadii = [.055,.068,.074,.069,.049,.031,.019,.016];
// Longitudinal location, offset from the spine, and radius, all relative to the original sprite width.
const spineColliders = [
  [.945,.004,.014], [.84,.006,.059], [.72,.005,.081], [.60,.006,.073],
  [.48,.007,.061], [.36,.006,.044], [.24,.006,.021], [.12,.005,.038],
];
const finColliders = [
  [.67,.105,.045], [.63,.158,.035], [.598,.202,.016],
  [.135,.043,.028], [.09,.073,.023], [.057,.095,.016],
];
const nose = .90;
const spacing = .12;
const stripCount = 40;
const canvasScale = 2.3;
const turn = angle => Math.atan2(Math.sin(angle),Math.cos(angle));

export function makeSharkPose(x,y,angle,width) {
  const joints = jointRadii.map((radius,index) => {
    const distance = index*spacing*width;
    return {x:x-Math.cos(angle)*distance,y:y-Math.sin(angle)*distance,radius:radius*width,angle,course:angle};
  });
  return {x,y,angle,width,joints,speed:0,effort:0,phase:0};
}

export function advanceSharkBody(pose,dt,travel,bendScale = 1) {
  const {joints,width} = pose;
  const [head] = joints;
  const length = spacing*width;
  head.x = pose.x;
  head.y = pose.y;
  head.angle = head.course = pose.angle;
  pose.effort += (Math.min(1,travel/dt/104)-pose.effort)*(1-Math.exp(-dt*6));
  pose.phase = (pose.phase+dt*(4.8+3.8*pose.effort))%(2*Math.PI);

  let movement = 0;
  for (let i=1;i<joints.length;i++) {
    const joint = joints[i], leader = joints[i-1];
    const taper = i/(joints.length-1);
    joint.course += turn(leader.course-joint.course)*(1-Math.exp(-dt*(18-8*taper)));
    const wag = Math.sin(pose.phase-i*.82)*taper**1.42*pose.effort*.31;
    const bend = Math.max(-.66,Math.min(.66,turn(joint.course-pose.angle)+wag))*bendScale;
    const previousBend = turn(leader.angle-pose.angle);
    const direction = pose.angle+Math.max(previousBend-.20,Math.min(previousBend+.20,bend));
    const x = leader.x-Math.cos(direction)*length;
    const y = leader.y-Math.sin(direction)*length;
    movement = Math.max(movement,Math.hypot(x-joint.x,y-joint.y));
    joint.x = x;
    joint.y = y;
    joint.angle = direction;
  }
  return movement;
}

export function sharkColliders(pose) {
  const {joints,width} = pose;
  const body = [...joints];
  for (const [u,offset,radius] of spineColliders) {
    const {x,y,angle} = sampleSpine(joints,u,width);
    body.push({x:x-Math.sin(angle)*offset*width,y:y+Math.cos(angle)*offset*width,radius:radius*width});
  }
  for (const [u,offset,radius] of finColliders) {
    const {x,y,angle} = sampleSpine(joints,u,width);
    const dx = -Math.sin(angle)*offset*width, dy = Math.cos(angle)*offset*width;
    body.push({x:x+dx,y:y+dy,radius:radius*width},{x:x-dx,y:y-dy,radius:radius*width});
  }
  return body;
}

function spinePoint(joints,u,width) {
  const segment = (nose-u)/spacing;
  if (segment <= 0) {
    const head = joints[0], length = (u-nose)*width;
    return {x:head.x+Math.cos(head.angle)*length,y:head.y+Math.sin(head.angle)*length};
  }
  const index = Math.min(joints.length-2,Math.max(0,Math.floor(segment)));
  const fraction = segment-index;
  const a = joints[index], b = joints[index+1];
  if (fraction <= 0 || fraction >= 1) return {x:a.x+(b.x-a.x)*fraction,y:a.y+(b.y-a.y)*fraction};
  const before = joints[index-1] ?? {
    x:a.x+Math.cos(a.angle)*spacing*width,y:a.y+Math.sin(a.angle)*spacing*width,
  };
  const after = joints[index+2];
  const curve = (key) => {
    const v0 = before[key];
    const v1 = a[key], v2 = b[key], v3 = after?.[key] ?? 2*b[key]-a[key];
    const t = fraction, t2 = t*t;
    return .5*(2*v1+(v2-v0)*t+(2*v0-5*v1+4*v2-v3)*t2+(3*v1-v0-3*v2+v3)*t2*t);
  };
  return {x:curve('x'),y:curve('y')};
}

function sampleSpine(joints,u,width,tangentSpan = .003) {
  const a = spinePoint(joints,u-tangentSpan,width), b = spinePoint(joints,u+tangentSpan,width);
  return {...spinePoint(joints,u,width),angle:Math.atan2(b.y-a.y,b.x-a.x)};
}

function stripEdge(joints,u,width,halfHeight,offsetX,offsetY) {
  const {x,y,angle} = sampleSpine(joints,u,width,.012);
  const nx = -Math.sin(angle)*halfHeight, ny = Math.cos(angle)*halfHeight;
  return [
    {x:x+offsetX-nx,y:y+offsetY-ny},
    {x:x+offsetX+nx,y:y+offsetY+ny},
  ];
}

function drawFace(context,texture,sourceX,sourceWidth,width,height,a,b,c,reverse) {
  const sign = reverse ? -1 : 1;
  const ux = (b.x-a.x)/width*sign, uy = (b.y-a.y)/width*sign;
  const vx = (c.x-a.x)/height*sign, vy = (c.y-a.y)/height*sign;
  const x = reverse ? a.x-ux*width-vx*height : a.x;
  const y = reverse ? a.y-uy*width-vy*height : a.y;
  const cx = (a.x+b.x+c.x)/3, cy = (a.y+b.y+c.y)/3;

  context.save();
  context.beginPath();
  context.moveTo(a.x+(a.x-cx)*.018,a.y+(a.y-cy)*.018);
  context.lineTo(b.x+(b.x-cx)*.018,b.y+(b.y-cy)*.018);
  context.lineTo(c.x+(c.x-cx)*.018,c.y+(c.y-cy)*.018);
  context.closePath();
  context.clip();
  context.transform(ux,uy,vx,vy,x,y);
  const pad = Math.max(0,Math.min(.45*sourceWidth/width,sourceX,texture.width-sourceX-sourceWidth));
  const displayPad = pad*width/sourceWidth;
  context.drawImage(texture,sourceX-pad,0,sourceWidth+2*pad,texture.height,-displayPad,0,width+2*displayPad,height);
  context.restore();
}

export function createSharkRenderer(element) {
  const canvas = element.querySelector('canvas');
  const image = element.querySelector('img');
  const mesh = createSharkMesh(canvas,stripCount+1);
  const context = mesh ? null : canvas.getContext('2d');
  const showImage = pose => {
    image.style.rotate = `${pose.angle}rad`;
    element.classList.remove('is-rigged');
  };
  if (!mesh && !context) return showImage;
  const texture = document.createElement('canvas');
  const textureContext = texture.getContext('2d',{willReadFrequently:true});
  if (!textureContext) return showImage;
  let sourceReady = false;
  let lastPose;

  function render(pose) {
    lastPose = pose;
    if (!image.complete || !image.naturalWidth) return;
    const {width,joints} = pose;
    const ratio = Math.max(mesh ? 2 : 1.75,Math.min(devicePixelRatio || 1,2.5));
    const span = Math.round(width*canvasScale);
    const resolution = Math.round(span*ratio);
    const height = width*image.naturalHeight/image.naturalWidth;
    if (canvas.width !== resolution) canvas.width = canvas.height = resolution;
    if (!sourceReady) {
      texture.width = 512;
      texture.height = 2**Math.round(Math.log2(texture.width*image.naturalHeight/image.naturalWidth));
      textureContext.imageSmoothingQuality = 'high';
      textureContext.drawImage(image,0,0,texture.width,texture.height);
      sourceReady = true;
    }
    const offsetX = span/2-pose.x, offsetY = span/2-pose.y;
    const edges = Array.from({length:stripCount+1},(_,i) => stripEdge(joints,i/stripCount,width,height/2,offsetX,offsetY));
    if (mesh) {
      if (mesh(edges,span,texture)) element.classList.add('is-rigged');
      else showImage(pose);
      return;
    }

    const scale = resolution/span;
    context.setTransform(scale,0,0,scale,0,0);
    context.imageSmoothingQuality = 'high';
    context.clearRect(0,0,span,span);
    const stripWidth = width/stripCount, sourceWidth = texture.width/stripCount;
    for (let i=0;i<stripCount;i++) {
      const [top,bottom] = edges[i];
      const [nextTop,nextBottom] = edges[i+1];
      drawFace(context,texture,i*sourceWidth,sourceWidth,stripWidth,height,top,nextTop,bottom,false);
      drawFace(context,texture,i*sourceWidth,sourceWidth,stripWidth,height,nextBottom,bottom,nextTop,true);
    }
    element.classList.add('is-rigged');
  }
  if (mesh) {
    canvas.addEventListener('webglcontextlost',() => { if (lastPose) showImage(lastPose); });
    canvas.addEventListener('webglcontextrestored',() => { if (lastPose) render(lastPose); });
  }
  return render;
}

