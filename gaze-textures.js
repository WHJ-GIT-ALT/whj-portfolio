import {random,sheet,pool,tau} from './ocean-render.js?v=pelagic-1';
const {cos,sin,min,max,exp}=Math;
const rgb=(r,g,b,a)=>'rgba('+r+','+g+','+b+','+a+')';
function disk(c,x,y,r,color){
  c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=color;c.fill();
}

// Build the radial pigment and branching fibres once, independently of the gaze.
export function makeIris(){
  const c=sheet(640,640),rand=random(94027);
  c.translate(320,320);
  const pigment=c.createRadialGradient(0,0,0,0,0,318);
  for(const [stop,color] of [[0,'#290902'],[.125,'#7c2305'],[.24,'#f3770c'],[.45,'#b63706'],[.55,'#8a370b'],[.58,'#ffb539'],
    [.63,'#ff6c0d'],[.73,'#f94b03'],[.83,'#ff8714'],[.91,'#ee5709'],[.98,'#63230e'],[1,'#0a0809']]){
    pigment.addColorStop(stop,color);
  }
  disk(c,0,0,319,pigment);
  for(let i=0;i<2900;i++){
    const angle=rand()*tau;
    const start=164+rand()**2*78,end=min(314,start+rand()*130+14);
    const bend=rand()*14-7;
    c.save();c.rotate(angle);c.beginPath();c.moveTo(start,0);
    c.bezierCurveTo(start+15,bend,(start+end)/2,-bend,end,bend*.3);
    c.lineWidth=.4+rand()**4*5;
    c.strokeStyle=rand()<.51?rgb(56,9,1,.14+rand()*.55):
      (start<185&&rand()<.4?rgb(255,201,111,rand()*.65):rgb(255,158,48,rand()*.55));
    c.stroke();c.restore();
  }
  for(let i=0;i<1700;i++){
    const a=rand()*tau,r=176+rand()*126;
    disk(c,cos(a)*r,sin(a)*r,.36+rand()**4*2.4,rgb(255,214,133,rand()*.74));
  }
  // Inner fibres are revealed as the independent pupil constricts.
  for(let i=0;i<1100;i++){
    const a=rand()*tau,inner=25+rand()*70,outer=142+rand()*60;
    c.save();c.rotate(a);c.beginPath();c.moveTo(inner,0);
    c.quadraticCurveTo(112,rand()*10-5,outer,0);
    c.strokeStyle=rand()<.55?rgb(61,7,0,rand()*.63):rgb(255,191,57,rand()*.7);
    c.lineWidth=.35+rand()**3*3;c.stroke();c.restore();
  }
  return c.canvas;
}

// The skin, socket and gill slits are fixed to the head, independent of the pupil.
export function makeSkin(){
  const c=sheet(1800,960),rand=random(582);
  c.translate(900,480);c.scale(450,450);
  pool(c,0,0,2,1.05,'10,28,44',.96);
  pool(c,-.08,-.39,1.63,.53,'181,67,16',.61);
  pool(c,-.34,.34,1.42,.54,'38,119,155',.36);
  pool(c,0,.32,.95,.34,'220,82,14',.48);
  for(let i=0;i<58000;i++){
    const a=4*rand()-2,b=2*rand()-1;
    const k=1-a*a*.26-b*b;
    if(k<=0)continue;
    c.fillStyle=rand()<.54?rgb(0,2,9,rand()*.56*k):rgb(238,188,133,rand()*.24*k);
    c.fillRect(a,b,.002+.011*rand(),.001+.005*rand());
  }
  for(let i=0;i<3;i++){
    const u=1.02+i*.18;
    c.beginPath();c.moveTo(u,-.55+.043*i);
    c.quadraticCurveTo(u+.31,.015,u+.02,.46-.07*i);
    c.quadraticCurveTo(u+.19,.025,u,-.55+.043*i);
    c.fillStyle='#01050cd0';c.fill();
  }
  const socket=c.createRadialGradient(0,0,.34,0,0,.95);
  socket.addColorStop(0,'#00030a');socket.addColorStop(.4,'#010306');
  socket.addColorStop(.53,'#0c0808');socket.addColorStop(.61,'#201211');
  socket.addColorStop(.64,'#191419');socket.addColorStop(.72,'#07122099');
  socket.addColorStop(.8,'#03091140');socket.addColorStop(1,'#01061200');
  c.save();c.scale(1.38,.92);disk(c,0,0,.95,socket);c.restore();
  pool(c,-.22,-.54,.87,.114,'241,99,25',.41);
  pool(c,.54,-.39,.46,.18,'252,90,18',.18);
  for(let i=0;i<10000;i++){
    const a=rand()*tau,t=.56+.25*rand()**1.6;
    const u=1.38*t*cos(a),v=.92*t*sin(a);
    c.fillStyle=rand()<.55?rgb(0,2,8,rand()*.42):rgb(255,161,94,rand()*.13);
    c.fillRect(u,v,.003+rand()*.01,.003+rand()*.006);
  }
  // A narrow reflected strip along the brow and a cool lower water line.
  function ridge(start,points,tone,w){
    const g=c.createLinearGradient(-1,0,1,0);
    g.addColorStop(0,'transparent');g.addColorStop(.42,tone);g.addColorStop(1,'transparent');
    c.beginPath();c.moveTo(...start);c.bezierCurveTo(...points);c.lineWidth=w;
    c.strokeStyle=g;c.stroke();
  }
  ridge([-.98,.01],[-.57,-.76,.39,-.8,1.01,-.13],'#ff7b2399',.011);
  ridge([-.9,.11],[-.58,.67,.52,.74,.97,-.08],'#7db0c966',.009);
  const falloff=c.createRadialGradient(0,0,.48,0,0,1);
  falloff.addColorStop(0,'#fff');falloff.addColorStop(1,'transparent');
  c.globalCompositeOperation='destination-in';c.scale(2,1);c.fillStyle=falloff;c.fillRect(-1,-1,2,2);
  return c.canvas;
}

if(typeof document==='undefined'){
  self.onmessage=()=>{
    try{
      const iris=makeIris().transferToImageBitmap();
      const skin=makeSkin().transferToImageBitmap();
      self.postMessage({iris,skin},[iris,skin]);
    }catch{self.postMessage(null)}
  };
}
