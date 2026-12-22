// Leave the usual immersive return routes intact when entered from the sea.
if(new URLSearchParams(location.search).get('via')==='quick'){
  const back=document.querySelector('.atlas-bar [rel="up"],.cinema-back,.surface');
  if(back){
    back.href='index.html?quick='+(back.classList.contains('surface')?'logos':'main');
    back.setAttribute('aria-label','返回快捷导航');
  }
}
