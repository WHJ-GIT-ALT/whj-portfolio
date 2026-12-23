import {pixelMark} from './identity-marks.js?v=mobile-10';

const dock=document.querySelector('#quickDock');
const sheet=dock.querySelector('.zip-sheet');
const rail=document.querySelector('.zip-rail');
const tab=rail.querySelector('.zip-tab');
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const address=dock.querySelector('.zip-address');
const scrollKey='whj-quick-y';
const unlockKey='whj-shark-surfaced';
tab.innerHTML=`<i aria-hidden="true"></i>
<svg viewBox="0 0 20 34" shape-rendering="crispEdges" aria-hidden="true">
  <path fill="#172640" d="M4 0h12v2h2v8h-2v2H4v-2H2V2h2z"/>
  <path fill="#90a9c6" d="M5 2h10v1h1v6H4V3h1z"/>
  <path fill="#eefaff" d="M5 2h10v2H6v4H4V3h1z"/>
  <path fill="#172640" fill-rule="evenodd" d="M6 6h8v7h2v2h2v13h-2v2H4v-2H2V15h2v-2h2zM7 18v7h6v-7z"/>
  <path fill="#ff6a30" fill-rule="evenodd" d="M8 8h4v6h2v2h2v11h-2v1H6v-1H4V16h2v-2h2zM6 17v9h8v-9z"/>
  <path fill="#ffbd36" d="M8 10h4v4h2v2H6v10H4V16h2v-2h2zM6 26h8v1H6z"/>
  <path fill="#fff3a5" d="M4 17h1v7H4zM6 14h3v1H6z"/>
  <path fill="#172640" d="M7 3h6v8H7z"/><path fill="#f0f9ff" d="M9 4h2v5H9z"/>
  <path fill="#ff843a" d="M7 31h2v1h2v-1h2v1h-1v1h-1v1H9v-1H8v-1H7z"/>
</svg>`;

for(const item of document.querySelectorAll('.profile-contact > :is(a,button)')){
  const copy=item.cloneNode(true);
  copy.removeAttribute('class');
  address.append(copy);
}
const status=document.createElement('output');
status.setAttribute('aria-live','polite');
address.append(status);
let noteTimer;
address.querySelector('button').addEventListener('click',async e=>{
  const number=e.currentTarget.querySelector('strong');
  try{
    await navigator.clipboard.writeText(number.textContent.trim());
    status.textContent='微信号已复制';
  }catch{
    const range=document.createRange();
    range.selectNodeContents(number);
    getSelection().removeAllRanges();
    getSelection().addRange(range);
    status.textContent='请手动复制微信号';
  }
  clearTimeout(noteTimer);
  noteTimer=setTimeout(()=>status.textContent='',2000);
});

function view(name,animate=true){
  const target=dock.querySelector('[data-screen="'+name+'"]');
  for(const panel of dock.querySelectorAll('[data-screen]'))panel.hidden=panel!==target;
  dock.querySelector('.zip-center').scrollTop=0;
  if(!animate)return;
  if(!reduce.matches)target.animate([{opacity:0,transform:'translateY(10px)'},{opacity:1,transform:'none'}],{duration:175,easing:'ease-out'});
  target.querySelector('a,button').focus({preventScroll:true});
}
dock.querySelectorAll('[data-go]').forEach(button=>button.addEventListener('click',()=>view(button.dataset.go)));
dock.querySelectorAll('a[href*="via=quick"]').forEach(link=>link.addEventListener('click',()=>{
  try{sessionStorage.setItem(scrollKey,String(scrollY))}catch{}
}));


async function prepareIcons(){
  const thumbnails=await Promise.allSettled([...dock.querySelectorAll('.zip-marks a')].map(async link=>{
    const icon=await pixelMark(link.dataset.work);
    link.querySelector('b').replaceChildren(icon);
    const sample=icon.cloneNode();
    sample.getContext('2d').drawImage(icon,0,0);
    return sample;
  }));
  // Leave text links available if any source is missing.
  if(thumbnails.every(t=>t.status==='fulfilled')){
    dock.querySelector('.zip-samples').replaceChildren(...thumbnails.map(t=>t.value));
  }
}
let busy=false,drag=null,unlocked=false;
const shift=y=>'translate3d(0,'+y+'px,0)';
function reveal(animate){
  if(unlocked)return;
  unlocked=true;
  prepareIcons();
  try{sessionStorage.setItem(unlockKey,'1')}catch{}
  const moving=animate&&!reduce.matches;
  const items=moving?[...document.querySelectorAll('.topbar > *')]:[];
  const before=items.map(item=>item.getBoundingClientRect().left);
  rail.hidden=false;
  if(moving){
    // Clear a space for the pull before it swings down into the header.
    items.forEach((item,index)=>{
      const dx=before[index]-item.getBoundingClientRect().left;
      if(Math.abs(dx)>.5)item.animate([{translate:dx+'px 0'},{translate:'0px 0'}],
        {duration:340,easing:'cubic-bezier(.2,.76,.27,1)'});
    });
    tab.animate([
      {transform:'translateY(-105%)',easing:'cubic-bezier(.35,0,.7,.75)'},
      {transform:shift(17),offset:.47,easing:'ease-out'},
      {transform:shift(-7),offset:.69,easing:'ease-in-out'},
      {transform:shift(3),offset:.86,easing:'ease-out'},
      {transform:shift(0)}
    ],{duration:760,delay:130,fill:'backwards'});
  }
}
window.addEventListener('shark:surfaced',()=>reveal(true),{once:true});
try{if(sessionStorage.getItem(unlockKey)==='1')reveal(false)}catch{}

// Keep one handle across the modal boundary and animate from its screen position.
async function toggle(open,amount=0,screen='main'){
  if(!unlocked||busy||dock.open===open)return;
  busy=true;
  const start=tab.getBoundingClientRect().top;
  const height=dock.open?dock.clientHeight:innerHeight;
  const bounce=Math.min(24,height*.034);
  const from=open?-height+amount:amount*.25;
  rail.classList.add('in-flight');
  tab.classList.remove('dragging');
  tab.style.removeProperty('--pull');
  if(open){
    view(screen,false);
    dock.classList.remove('preview');
    dock.inert=false;
    dock.prepend(rail);
    dock.showModal();
  }
  tab.setAttribute('aria-expanded',String(open));
  tab.setAttribute('aria-label',open?'再拉一下收起目录':'下拉展开目录');
  sheet.style.transform='';
  const frames=open?[
    {transform:shift(from),easing:'cubic-bezier(.3,.02,.24,1)'},
    {transform:shift(bounce),offset:.72,easing:'ease-out'},
    {transform:shift(-5),offset:.88,easing:'ease-in-out'},
    {transform:shift(0)}
  ]:[
    {transform:shift(from),easing:'ease-out'},
    {transform:shift(bounce+amount*.25),offset:.19,easing:'cubic-bezier(.56,0,.32,1)'},
    {transform:shift(-height-48)}
  ];
  if(!reduce.matches){
    const duration=open?580:470;
    const overshoot=Math.min(6,start*.08);
    const pull=tab.animate([
      {transform:shift(start),easing:'cubic-bezier(.23,.55,.24,1)'},
      {transform:shift(-overshoot),offset:.76,easing:'ease-in-out'},
      {transform:shift(0)}
    ],{duration,fill:'both'});
    const slide=sheet.animate(frames,{duration,fill:'both'});
    await slide.finished.catch(()=>{});
    pull.cancel();slide.cancel();
  }
  if(!open){
    dock.close();
    dock.before(rail);
  }
  // Commit the final parent and resting transform before enabling CSS motion.
  rail.getBoundingClientRect();
  tab.focus({preventScroll:true});
  rail.classList.remove('in-flight');
  busy=false;
}
function endDrag(event,cancelled=false){
  if(!drag||event.pointerId!==drag.id)return;
  const {amount,moved}=drag;
  drag=null;
  tab.dataset.pulled=String(!!moved);
  if(!cancelled&&amount>=30){
    toggle(!dock.open,amount);
    return;
  }
  tab.classList.remove('dragging');
  tab.style.removeProperty('--pull');
  const clear=()=>{
    dock.classList.remove('preview');
    dock.inert=false;
    sheet.style.transform='';
    busy=false;
  };
  if(moved&&!reduce.matches){
    busy=true;
    const rest=shift(dock.open?0:-innerHeight-48);
    sheet.animate([{transform:sheet.style.transform},{transform:rest}],{duration:180,easing:'ease-out'}).finished.then(clear,clear);
  }else clear();
}
tab.addEventListener('pointerdown',event=>{
  if(event.button!==0||!event.isPrimary||busy||drag)return;
  tab.setPointerCapture(event.pointerId);
  delete tab.dataset.pulled;
  drag={id:event.pointerId,start:event.clientY,amount:0};
  tab.classList.add('dragging');
});
tab.addEventListener('pointermove',event=>{
  if(drag?.id!==event.pointerId)return;
  const amount=drag.amount=Math.max(0,Math.min(140,event.clientY-drag.start));
  if(Math.abs(event.clientY-drag.start)>6)drag.moved=true;
  tab.style.setProperty('--pull',amount+'px');
  if(reduce.matches||!drag.moved)return;
  if(!dock.open){
    dock.inert=true;
    dock.classList.add('preview');
  }
  sheet.style.transform=shift(dock.open?amount*.25:-innerHeight+amount);
});
tab.addEventListener('pointerup',event=>endDrag(event));
for(const type of ['pointercancel','lostpointercapture'])tab.addEventListener(type,event=>endDrag(event,true));
tab.addEventListener('click',event=>{
  if(event.detail&&tab.dataset.pulled==='true')return;
  if(!busy&&!drag)toggle(!dock.open);
});
dock.addEventListener('cancel',event=>{
  event.preventDefault();
  if(!drag)toggle(false);
});

const url=new URL(location.href);
const requested=url.searchParams.get('quick');
if(requested==='main'||requested==='logos'){
  const restore=()=>{
    try{
      const y=Number(sessionStorage.getItem(scrollKey));
      if(y>0)scrollTo({top:y,behavior:'instant'});
      sessionStorage.removeItem(scrollKey);
    }catch{}
    url.searchParams.delete('quick');
    history.replaceState(history.state,'',url);
    if(unlocked)toggle(true,0,requested);
  };
  if(document.body.classList.contains('is-loading'))window.addEventListener('site:ready',restore,{once:true});
  else restore();
}
