const webStreams={"color-run":{"codec":"avc1.64001f","durations":[1.2,4,4,4,4,4,4,4,4,4,4,4,4,1.3]},"cordyceps-spot":{"codec":"avc1.64001f","durations":[1.2,4,4,4,4,4,4,4,1.166667]},"future-home-practice":{"codec":"avc1.64001f","durations":[1.2,4,4,4,4,4,4,4,4,4,4,4,4,4,0.033333,4,4,3.966667,4,4]},"future-home-student":{"codec":"avc1.64001f","durations":[1.2,4,4,4,4,4,4,4,4,4,4,4,4,4,0.033333,4,4,3.966667,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,1.933333]},"ink-city":{"codec":"avc1.640020","durations":[1.2,4,4,4,4,4,4,4,4,4,4,4,4,4,0.033333,4,4,3.966667,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,0.233333]},"messenger":{"codec":"avc1.640020","durations":[1.2,4,4,4,4,4,4,4,4,4,4,4,4,4,0.033333,4,4,3.966667,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4,3.9]},"tea-teaser":{"codec":"avc1.64001f","durations":[1.2,4,4,4,4,4,4,4,4,4,4,4,4,4,0.033333,4,4,0.633333]}};
// HD fMP4. Keep the first fragment small, and never queue an entire film.
(() => {
  const base='assets/video-library/hd/';
  const jobs=new WeakMap(), warm=new Map();
  const first='part000.mp4',init='init.mp4';
  const mimeFor=track=>'video/mp4; codecs="'+track.codec+', mp4a.40.2"';
  const allowed=()=>!navigator.connection?.saveData&&!/2g/.test(navigator.connection?.effectiveType||'');
  async function read(url,signal,priority='auto'){
    for(let n=0;n<3;n++){
      try{
        const r=await fetch(url,{signal,priority});
        if(!r.ok)throw Error('Video '+r.status);
        return await r.arrayBuffer();
      }catch(e){if(signal?.aborted||n===2)throw e}
    }
  }
  window.warmMovie=key=>{
    if(!allowed()||!webStreams[key]||!window.MediaSource?.isTypeSupported(mimeFor(webStreams[key])))return;
    if(warm.has(key))return;
    const root=base+key+'/';
    if(warm.size>=2)warm.delete(warm.keys().next().value);
    warm.set(key,new Map([init,first].map(f=>[f,read(root+f,undefined,'low').catch(()=>null)])));
  };
  window.loadMovie=(video,key,onError)=>{
    jobs.get(video)?.();
    const track=webStreams[key],root=base+key+'/';
    if(!track){onError?.();return}
    const mime=mimeFor(track),controller=new AbortController(),{signal}=controller;
    let url,source,fetching=null,running=false;
    const preload=warm.get(key);
    warm.delete(key);
    const part=i=>'part'+String(i).padStart(3,'0')+'.mp4';
    const get=async (file,abort=signal)=>{
      const cached=preload?.get(file);
      if(cached){preload.delete(file);const bytes=await cached;if(bytes)return bytes}
      return read(root+file,abort,'high')
    };
    jobs.set(video,()=>{
      controller.abort();fetching?.cancel.abort();
      if(url)URL.revokeObjectURL(url);
      jobs.delete(video);
    });
    const fail=()=>{if(!signal.aborted)onError?.()};
    if(video.canPlayType('application/vnd.apple.mpegurl')&&(!window.MediaSource?.isTypeSupported(mime)||/Apple/.test(navigator.vendor))){
      video.src=root+'index.m3u8';return
    }
    if(!window.MediaSource?.isTypeSupported(mime)){
      (async()=>{
        const parts=[await get(init)];
        for(let i=0;i<track.durations.length;i++)parts.push(await get(part(i)));
        if(!signal.aborted)video.src=url=URL.createObjectURL(new Blob(parts,{type:'video/mp4'}))
      })().catch(fail);return
    }
    const ends=[];let total=0;
    for(const d of track.durations)ends.push(total+=d);
    const indexAt=t=>{const i=ends.findIndex(x=>x>t);return i<0?ends.length-1:i};
    source=new MediaSource();
    source.addEventListener('sourceopen',async()=>{
      try{
        const sb=source.addSourceBuffer(mime);
        const change=fn=>new Promise((resolve,reject)=>{
          const done=()=>{clear();resolve()};
          const error=()=>{clear();reject(Error('Source buffer stopped'))};
          function clear(){sb.removeEventListener('updateend',done);sb.removeEventListener('error',error);signal.removeEventListener('abort',error)}
          signal.addEventListener('abort',error,{once:true});sb.addEventListener('updateend',done);sb.addEventListener('error',error);
          try{fn()}catch(e){clear();reject(e)}
        });
        const [head,start]=await Promise.all([get(init),get(first)]);
        if(signal.aborted)return;
        await change(()=>sb.appendBuffer(head));
        if(signal.aborted)return;
        source.duration=total;
        await change(()=>sb.appendBuffer(start));
        function contains(t){
          const ranges=sb.buffered;
          for(let i=0;i<ranges.length;i++)if(t>=ranges.start(i)&&t<=ranges.end(i))return true;
          return false
        }
        const pump=async()=>{
          if(running||signal.aborted||source.readyState==='closed')return;
          running=true;
          try{
            while(!signal.aborted&&source.readyState!=='closed'){
              const t=video.currentTime;
              if(t>55&&sb.buffered.length&&sb.buffered.start(0)<t-48){
                await change(()=>sb.remove(0,t-32));continue
              }
              let i=indexAt(t);
              while(i<ends.length && contains(ends[i]-track.durations[i]/2))i++;
              if(i===ends.length){
                // After a seek or eviction, earlier gaps must not strand the last frame.
                if(source.readyState==='open'&&sb.buffered.length&&sb.buffered.end(sb.buffered.length-1)>total-.3)source.endOfStream();
                break;
              }
              if(i>0&&ends[i-1]>t+(video.paused?4:14))break;
              const cancel=new AbortController();
              fetching={i,cancel};
              let bytes;
              try{bytes=await get(part(i),cancel.signal)}
              catch(e){if(cancel.signal.aborted)continue;throw e}
              finally{fetching=null}
              if(signal.aborted||cancel.signal.aborted)continue;
              await change(()=>sb.appendBuffer(bytes))
            }
          }catch{fail()}finally{running=false}
        };
        video.addEventListener('seeking',()=>{
          if(fetching&&fetching.i!==indexAt(video.currentTime))fetching.cancel.abort();
          pump()
        },{signal});
        for(const e of ['timeupdate','playing','play','waiting'])video.addEventListener(e,pump,{signal});
        pump()
      }catch{fail()}
    },{once:true,signal});
    video.src=url=URL.createObjectURL(source)
  };
  for(const el of document.querySelectorAll('video[data-stream]')){
    const onView=new IntersectionObserver(entries=>{
      if(!entries.some(e=>e.isIntersecting))return;
      onView.disconnect();window.loadMovie(el,el.dataset.stream);
    },{rootMargin:'220px'});
    onView.observe(el)
  }
})();
