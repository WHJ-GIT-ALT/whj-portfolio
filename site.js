const gallery = window.galleryData || [];
const films = document.querySelectorAll('.film-card video');
for (const film of films) {
  film.addEventListener('play',() => {
    for (const other of films) if (other !== film) other.pause();
  });
}
const projectInfo = {
  tea: {
    no:'01 / SCRIPT TO SCREEN', title:'茶经·泪', cover:'assets/tea-eyes.webp',
    intro:'剧本以陆羽从弃婴到著成《茶经》的历程为主线，并以茶灵建立可视化的情感线索。网页展示的是人物、场景、器物、分镜与宣传片共同构成的视觉世界。',
    facts:['独立创作','20 集剧本规划','角色 / 场景 / 分镜','约 62 秒宣传片'],
    process:'先从剧本确认人物成长与四重主题，再为唐代城市、茶山、茶器和茶灵分别确定画面职责。茶灵线的六张状态图继续进入分阶段视频提示词，最后通过影像和剪辑核对节奏。'
  },
  messenger: {
    no:'02 / STORY DEVELOPMENT', title:'信使的一天', cover:'assets/messenger-sunset.webp',
    intro:'北宋中秋，密州铺兵阿远接下苏轼寄往齐州的家书。送信任务串联起兄弟思念、一个铺兵的归途，以及等他回家的灯。成片可在本页的影像区观看。',
    facts:['独立创作','剧本与分镜','角色 / 场景 / 道具参考','约 8 分 37 秒成片'],
    process:'先用剧本确定阿远的身份与行动，再将旧衣、递筒、雨路和递铺拆成可核对的资产。递筒形制、服装磨损和天气状态在不同镜头中保持连续；封面则提取奔跑与落日，表达归途的情绪。',
    extraImages:[
      {src:'assets/messenger-ayan.webp',title:'阿远 · 人物参考',category:'角色设计'},
      {src:'assets/messenger-gate.webp',title:'递铺大门 · 场景参考',category:'场景设计'},
      {src:'assets/messenger-tube.webp',title:'递筒 · 道具参考',category:'道具设计'}
    ]
  },
  future: {
    no:'03 / COMMERCIAL FILM', title:'未来家园宣传片', cover:'assets/future-orchard.webp',
    intro:'围绕园区、农业培育、产品与生活场景，整理企业宣传片的视觉资产，并完成 24 张场景图的修复调色及 AIGC 宣传影像。',
    facts:['独立创作','24 张场景修复图','商业视觉','AIGC 宣传片'],
    process:'先统一园区与产品的视觉基调，再逐张处理航拍、建筑、花海和培育基地等场景的色彩与画面质量，使素材更适合在同一部片中连续出现。'
  }
};

const menuToggle = document.getElementById('menuToggle');
const siteNav = document.getElementById('siteNav');
menuToggle?.addEventListener('click', () => {
  const open = siteNav.classList.toggle('open');
  menuToggle.querySelector('span').textContent=open?'×':'☰';
  menuToggle.setAttribute('aria-expanded', String(open));
  menuToggle.setAttribute('aria-label', open ? '关闭导航' : '打开导航');
});
function closeSiteMenu(){
  siteNav.classList.remove('open');
  menuToggle.querySelector('span').textContent='☰';
  menuToggle.setAttribute('aria-expanded','false');
  menuToggle.setAttribute('aria-label','打开导航');
}
siteNav?.querySelectorAll('a').forEach(a => a.addEventListener('click',closeSiteMenu));
document.addEventListener('keydown',event=>{
  if(event.key==='Escape' && siteNav?.classList.contains('open')){
    closeSiteMenu();
    menuToggle.focus();
  }
});

const projectDialog = document.getElementById('projectDialog');
const dialogContent = document.getElementById('dialogContent');
const imageDialog = document.getElementById('imageDialog');
const imagePreview = document.getElementById('imagePreview');
const imageCaption = document.getElementById('imageCaption');
let projectReturnFocus = null;

function openImage(item) {
  imagePreview.src = item.src;
  imagePreview.alt = item.title;
  imageCaption.textContent = `${item.title} · ${item.category}`;
  imageDialog.showModal();
}
document.getElementById('imageClose').addEventListener('click', () => imageDialog.close());
imageDialog.addEventListener('click', e => { if (e.target === imageDialog) imageDialog.close(); });

function openProject(key, trigger) {
  const p = projectInfo[key]; if (!p) return;
  projectReturnFocus = trigger;
  dialogContent.replaceChildren();
  const cover = document.createElement('img');
  cover.className = 'dialog-cover'; cover.src = p.cover; cover.alt = `${p.title}视觉作品`;
  const body = document.createElement('div'); body.className = 'dialog-body';
  const no = document.createElement('small'); no.textContent = p.no;
  const title = document.createElement('h2'); title.id = 'dialogTitle'; title.textContent = p.title;
  const intro = document.createElement('p'); intro.textContent = p.intro;
  const facts = document.createElement('div'); facts.className = 'dialog-facts';
  p.facts.forEach(x => { const span=document.createElement('span'); span.textContent=x; facts.append(span); });
  const processHead = document.createElement('h3'); processHead.textContent = '创作过程';
  const process = document.createElement('p'); process.textContent = p.process;
  const galleryHead = document.createElement('h3'); galleryHead.textContent = '项目图像';
  const grid = document.createElement('div'); grid.className = 'dialog-gallery';
  [...gallery.filter(x => x.project === key), ...(p.extraImages || [])].slice(0,12).forEach(x => {
    const btn=document.createElement('button'); btn.type='button'; btn.setAttribute('aria-label',`放大 ${x.title}`);
    const img=document.createElement('img'); img.src=x.src; img.alt=x.title; img.loading='lazy';
    btn.append(img); btn.addEventListener('click',()=>openImage(x)); grid.append(btn);
  });
  body.append(no,title,intro,facts,processHead,process,galleryHead,grid);
  dialogContent.append(cover,body);
  projectDialog.showModal();
}
document.querySelectorAll('[data-project]').forEach(btn => btn.addEventListener('click', () => openProject(btn.dataset.project,btn)));
document.getElementById('dialogClose').addEventListener('click', () => projectDialog.close());
projectDialog.addEventListener('click', e => { if (e.target === projectDialog) projectDialog.close(); });
projectDialog.addEventListener('close',()=>projectReturnFocus?.focus());

const archiveGrid = document.getElementById('archiveGrid');
const loadMore = document.getElementById('loadMore');
let activeFilter='all', visibleCount=12;
function renderArchive() {
  const items = gallery.filter(x => activeFilter==='all' || x.category===activeFilter);
  archiveGrid.replaceChildren();
  items.slice(0,visibleCount).forEach(x => {
    const btn=document.createElement('button'); btn.type='button'; btn.className='archive-tile'; btn.setAttribute('aria-label',`查看 ${x.title}`);
    const img=document.createElement('img'); img.src=x.src; img.alt=x.title; img.loading='lazy';
    const category=document.createElement('small'); category.textContent=x.category;
    const caption=document.createElement('span'); caption.textContent=x.title;
    btn.append(img,category,caption); btn.addEventListener('click',()=>openImage(x)); archiveGrid.append(btn);
  });
  loadMore.hidden = visibleCount>=items.length;
  document.getElementById('archiveCount').textContent = `已显示 ${Math.min(visibleCount,items.length)} / ${items.length} 张`;
}
document.querySelectorAll('.filter').forEach(btn => btn.addEventListener('click',()=>{
  document.querySelectorAll('.filter').forEach(x=>{x.classList.toggle('active',x===btn);x.setAttribute('aria-pressed',String(x===btn));});
  activeFilter=btn.dataset.filter; visibleCount=12; renderArchive();
}));
loadMore.addEventListener('click',()=>{visibleCount+=12;renderArchive();});
renderArchive();

const toast=document.getElementById('toast');
let toastTimer;
function showToast(message){toast.textContent=message;toast.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.remove('show'),2600);}
document.getElementById('copyWechat').addEventListener('click',async()=>{
  try{await navigator.clipboard.writeText('xiaobaitu5910');showToast('微信号已复制');}
  catch{showToast('微信号：xiaobaitu5910');}
});
