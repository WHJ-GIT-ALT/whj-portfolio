const webStreams={"messenger":{"codec":"avc1.64001f","durations":[12,12,12,12,12,12,12,12,12,12,12,12,12,12,12,12,12,12,12,12,12,12,12,12,12,12,12,12,12,12,12,12,12,12,12,12,12,12,12,12,12,12,12,1.1]},"ink-city":{"codec":"avc1.640020","durations":[12,12,12,12,12,12,12,12,12,12,12,12,12,12,12,1.433333]}};
// Native HLS on Apple devices, fragmented MP4 on Media Source browsers.
(() => {
  const base='assets/video-library/';
  const jobs=new WeakMap();
  window.loadMovie=(video,key,onError)=>{
    jobs.get(video)?.();
    const track=webStreams[key];
    if(!track){video.src=base+key+'.mp4';return}
    const root=base+key+'/';
    if(video.canPlayType('application/vnd.apple.mpegurl')){
      video.src=root+'index.m3u8';
      return;
    }
    const mime='video/mp4; codecs="'+track.codec+', mp4a.40.2"';
    const controller=new AbortController();
    const {signal}=controller;
    const get=async file=>{
      for(let attempt=0;attempt<3;attempt++){
        signal.throwIfAborted();
        try{
          const res=await fetch(root+file,{signal});
          if(!res.ok)throw Error('Video '+res.status);
          return await res.arrayBuffer();
        }catch(e){if(attempt===2||signal.aborted)throw e}
      }
    };
    let url,source;
    const part=i=>'part'+String(i).padStart(3,'0')+'.mp4';
    jobs.set(video,()=>{
      controller.abort();
      if(url)URL.revokeObjectURL(url);
      jobs.delete(video);
    });
    const fail=()=>{
      if(signal.aborted)return;
      if(source?.readyState==='open'&&!source.sourceBuffers[0]?.updating)source.endOfStream('network');
      onError?.();
    };
    if(!window.MediaSource?.isTypeSupported(mime)){
      const start=async()=>{
        const parts=[await get('init.mp4')];
        for(let i=0;i<track.durations.length;i++)parts.push(await get(part(i)));
        signal.throwIfAborted();
        video.src=url=URL.createObjectURL(new Blob(parts,{type:'video/mp4'}));
      };
      start().catch(fail);
      return;
    }
    source=new MediaSource();
    source.addEventListener('sourceopen',async()=>{
      try{
        const sb=source.addSourceBuffer(mime);
        const append=async data=>{
          if(signal.aborted)return;
          await new Promise((resolve,reject)=>{
            sb.addEventListener('updateend',resolve,{once:true,signal});
            sb.addEventListener('error',reject,{once:true,signal});
            sb.appendBuffer(data);
          });
        };
        const durations=track.durations;
        await append(await get('init.mp4'));
        if(signal.aborted)return;
        source.duration=durations.reduce((a,b)=>a+b,0);
        let running=false;
        const pump=async()=>{
          if(running||signal.aborted||source.readyState!=='open')return;
          running=true;
          try{
            while(!signal.aborted&&source.readyState==='open'){
              const t=video.currentTime;
              let start=0,missing=-1;
              for(let i=0;i<durations.length&&start<t+38;i++){
                const end=start+durations[i],mid=(start+end)/2;
                start=end;
                if(end<t-.08)continue;
                const ranges=sb.buffered;
                let buffered=false;
                for(let j=0;j<ranges.length;j++)if(ranges.start(j)<=mid&&ranges.end(j)>mid)buffered=true;
                if(!buffered){missing=i;break}
              }
              if(missing<0){
                if(sb.buffered.length===1&&sb.buffered.start(0)<.15&&sb.buffered.end(0)>source.duration-.3)source.endOfStream();
                break;
              }
              await append(await get(part(missing)));
            }
          }catch{fail()}finally{running=false}
        };
        for(const e of ['timeupdate','seeking','playing'])video.addEventListener(e,pump,{signal});
        pump();
      }catch{fail()}
    },{once:true,signal});
    video.src=url=URL.createObjectURL(source);
  };
  for(const el of document.querySelectorAll('video[data-stream]')){
    const onView=new IntersectionObserver(entries=>{
      if(!entries.some(e=>e.isIntersecting))return;
      onView.disconnect();
      window.loadMovie(el,el.dataset.stream);
    },{rootMargin:'220px'});
    onView.observe(el);
  }
})();
