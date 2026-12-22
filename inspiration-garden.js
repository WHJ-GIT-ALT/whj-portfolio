import {sheet,random,pool,sin,cos,PI,smooth,min,max} from './ocean-render.js?v=pelagic-1';

// One sprite per species. Only the current, light and drifting spores move per frame.
const colors=[
  ['49,242,212','18,122,145','5,28,59'],
  ['181,129,255','97,70,177','24,21,81'],
  ['80,195,255','33,106,205','5,30,80'],
  ['255,174,98','200,78,63','72,25,58']
];
const rgba=(ink,a)=>'rgba('+ink+','+a+')';
function paintCap(id){
  const rand=random(5137+id),c=sheet(320,368);
  const [light,mid,base]=colors[id%4];
  const form=[0,1,2,1,2,0,1,0][id];
  const r=[73,59,84][form],rise=[54,78,41][form];
  const neck=rise-200,lean=[-16,8,17,-10,4,13,18,-5][id];
  const shade=(a,b,stops)=>{
    const g=c.createLinearGradient(...a,...b);
    for(const [p,col] of stops)g.addColorStop(p,col);
    return g;
  };
  c.translate(160,280);
  pool(c,lean,neck-10,133,118,light,.21);
  pool(c,0,-4,92,13,'0,6,15',.8);
  pool(c,0,-11,82,41,light,.25);
  // Tapered, curved stipe. Side-lit down to a granular foot buried in the dune.
  c.beginPath();c.moveTo(-18,0);
  c.bezierCurveTo(3,-46,lean-27,neck+36,lean-12,neck-6);
  c.lineTo(lean+16,neck-6);
  c.bezierCurveTo(lean-8,neck+41,6,-51,16,0);c.closePath();
  c.fillStyle=shade([0,neck],[0,0],[[0,'#eaffff'],[.22,rgba(light,.99)],[.59,rgba(mid,.97)],[.87,rgba(base,.93)],[1,rgba(base,0)]]);
  c.fill();
  c.save();c.clip();
  for(let i=0;i<16;i++){
    const u=(rand()-.5)*25;
    c.beginPath();c.moveTo(u,0);c.bezierCurveTo(u,-44,lean+u-15,neck+34,lean+u,neck-8);
    c.strokeStyle=rgba(i%2?'209,253,255':base,rand()*.26);c.lineWidth=1.6;c.stroke();
  }
  c.restore();
  for(let i=0;i<135;i++){
    const a=rand()-.5;
    c.fillStyle=rgba(i%5?base:light,rand()*.6);
    c.fillRect(a*90,-8*rand()+a*a*13,rand()*4+1,rand()*2+1);
  }
  c.translate(lean,neck);c.rotate(lean*.007);
  // Luminous gills underneath the scalloped canopy.
  c.beginPath();c.ellipse(0,0,r,r*.225,0,0,2*PI);
  c.fillStyle=shade([0,-16],[0,17],[[0,rgba(base,1)],[.6,rgba(mid,1)],[1,rgba(light,.88)]]);
  c.fill();
  for(let n=0;n<45;n++){
    const a=n*PI/44,x=r*cos(a),y=r*.225*sin(a);
    c.beginPath();c.moveTo(0,1);c.quadraticCurveTo(x*.6,y*.35+6,x,y);
    c.strokeStyle=rgba(n%3?light:'240,255,249',.43+rand()*.45);
    c.lineWidth=.75+rand()*.95;c.stroke();
  }
  pool(c,0,6,r*.65,26,light,.93);
  pool(c,0,8,22,13,'242,255,228',.93);
  const edge=t=>-r*.045*(1-t*t)+2.2*sin(16*t+id)+1.2*cos(t*22);
  const contour=(u,v)=>[r*u*(1-(1-v)**1.8),-rise*(1-v*v)+edge(u)*v*v];
  c.beginPath();c.moveTo(-r,edge(-1));
  c.bezierCurveTo(-r*.91,-rise*.55,-r*.56,-rise,0,-rise);
  c.bezierCurveTo(r*.56,-rise,r*.91,-rise*.55,r,edge(1));
  for(let i=60;i>=0;i--){const u=i/30-1;c.lineTo(u*r,edge(u))}
  c.closePath();
  c.fillStyle=shade([0,-rise],[0,3],[[0,rgba(light,1)],[.24,rgba(mid,.96)],[.67,rgba(base,.98)],[.91,rgba(mid,1)],[1,rgba(light,1)]]);
  c.fill();c.strokeStyle=rgba(light,.84);c.lineWidth=2;c.stroke();
  c.save();c.clip();
  pool(c,-r*.26,-rise*.83,r*.68,rise*.7,light,.65);
  for(let n=0;n<27;n++){
    const u=sin((n/26-.5)*PI);
    c.beginPath();c.moveTo(0,-rise);
    c.bezierCurveTo(r*u*.63,-rise*.85,r*u*.88,-rise*.41,r*u,edge(u));
    c.strokeStyle=rgba(light,rand()*.42);c.lineWidth=.5+rand()*1.9;c.stroke();
  }
  for(let i=0;i<130;i++){
    const [x,y]=contour(rand()*2-1,rand());
    c.beginPath();c.ellipse(x,y,.6+rand()**5*4.6,.65+rand()**3*2,x*.005,0,2*PI);
    c.fillStyle=rgba(i%3?light:'243,255,246',rand()*.8+.17);c.fill();
  }
  c.restore();
  c.beginPath();
  for(let i=0;i<=60;i++){const u=i/30-1;c.lineTo(u*r,edge(u))}
  c.strokeStyle='#f4ffffdf';c.lineWidth=1.65;c.stroke();
  return c.canvas;
}

// Normalized coordinates follow the sand, including while returning from the contact section.
const groups=[
  [.44,.255,.44,2], [.89,.26,.38,0], [.255,.285,.31,1],
  [.344,.39,.88,1], [.94,.373,1.11,2], [.056,.564,1.22,0],
  [.655,.574,1.06,0], [.296,.688,.62,2], [.87,.723,.8,1], [.577,.743,.43,3],
];
const sprites=new Map();
function sprite(id){
  if(!sprites.has(id))sprites.set(id,paintCap(id));
  return sprites.get(id);
}
const unit=(w,h)=>min(w*.135,h*.124,160);
export function inspirationGarden(){
  const wild=[],planted=[],rand=random(1303);
  let serial=0;
  for(const [index,[u,v,size,type]] of groups.entries()){
    const side=rand()>.5?1:-1;
    const clump=[[0,0,1],[-.42*side,.056,.48],[.45*side,.035,.61],[.25*side,.1,.29],[-.18*side,.088,.22]];
    for(const [i,[x,y,f]] of clump.entries()){
      if((size<.5&&i>2)||(i>1&&rand()<.35))continue;
      const spread=.91+.3*rand(),height=i?f*(.72+.44*rand()):1;
      wild.push({u,v,x:x*size*spread,y:(y+(i?rand()*.11-.04:0))*size,
        size:size*height,id:type+4*((i+(index===6||index===8?1:0))%2),phase:rand()*2*PI});
    }
  }
  function plant(x,y,w,h,bedY,bedH,marks){
    const v=(y-bedY)/bedH,s=unit(w,h);
    if(v<.218||v>.79||planted.length>=16||x<.16*s||x>w-.16*s)return false;
    const neighbours=[...wild,...planted];
    if(neighbours.some(p=>Math.hypot(x-p.u*w-p.x*s,y-bedY-p.v*bedH-p.y*s)<s*(.14+p.size*.24)))return false;
    // Fit the new cap into the gap instead of rejecting an entire logo-sized rectangle.
    const size=[.88+rand()*.21,.72,.49,.32].find(f=>{
      const r=f*s;
      if(x<r*.37||w-x<r*.37)return false;
      const blocked=marks.some(m=>Math.abs(x-m.x)<r*.37+m.size*.48&&
        y>m.line-.76*m.size&&y<m.line+r+.04*m.size);
      if(blocked)return false;
      return neighbours.every(p=>{
        const dx=x-p.u*w-p.x*s,dy=y-bedY-p.v*bedH-p.y*s;
        return Math.hypot(dx,dy-.76*(r-p.size*s))>.33*(r+p.size*s);
      });
    });
    if(!size)return false;
    planted.push({u:x/w,v,x:0,y:0,size,id:[3,0,5,2,7,4,1,6][serial++%8],
      phase:rand()*2*PI,birth:performance.now()});
    return true;
  }
  function draw(c,w,h,bedY,bedH,marks,t,pointer,dt,reduced){
    const s=unit(w,h),now=performance.now();
    for(let i=planted.length-1;i>=0;i--)if(now-planted[i].birth>5650)planted.splice(i,1);
    function drawOne(p){
      const x=p.u*w+p.x*s,y=bedY+p.v*bedH+p.y*s,r=s*p.size;
      if(y-r>h||y<0||r<4)return;
      const age=p.birth===undefined?null:(now-p.birth)/1000;
      const growth=age===null||reduced?1:smooth(0,.49,age)*smooth(5.65,5,age);
      if(!growth)return;
      // Shorten a clump as a logo lands on it, then let it recover when lifted.
      let room=1;
      for(const m of marks){
        const dx=Math.abs(x-m.x-m.dx)-m.size*.48;
        const dy=Math.abs(y-r*.48-m.y+m.up)-m.size*.47;
        room=min(room,smooth(-.22,.35,max(dx/r,dy/r)));
      }
      p.space=reduced||p.space===undefined?room:p.space+(room-p.space)*(1-Math.exp(-dt*8));
      if(p.space<.02)return;
      const pulse=.5+.5*sin(1.41*t+p.phase);
      const near=pointer&&!reduced?smooth(s*1.65,0,Math.hypot(x-pointer.x,y-r*.68-pointer.y)):0;
      const light=colors[p.id%4][0];
      const height=r*growth*(.55+.45*p.space);
      c.save();c.translate(x,y);
      c.globalAlpha=p.space*min(1,growth*3)*(.48+.52*smooth(.22,.47,p.v));
      if(r>19){
        pool(c,0,-r*.05,r*.82,r*.192,light,.16+.13*pulse+.24*near);
        pool(c,0,-height*.76,r*.79,r*.67,light,.065+.11*pulse+.19*near);
      }
      const drift=.034*sin(t*.83+p.phase)+.08*near*sin(t*1.6+p.phase);
      c.transform(1,0,drift,1,0,0);
      const width=r*(.37+.63*growth);
      c.drawImage(sprite(p.id),-.8*width,-1.4*height,1.6*width,1.84*height);
      if(r>30){
        for(let j=0;j<5;j++){
          const k=(p.phase+j*.39+t*.2)%1;
          const a=r*(.29*cos(19*j+p.phase)+.12*sin(k*6+p.phase));
          const b=-height*(.87+k*.8);
          c.fillStyle=rgba(light,sin(k*PI)*(.48+.44*near));
          c.beginPath();c.arc(a,b,.55+r*.008,0,2*PI);c.fill();
        }
      }
      c.restore();
    }
    wild.forEach(drawOne);planted.forEach(drawOne);
  }
  return {plant,draw};
}
