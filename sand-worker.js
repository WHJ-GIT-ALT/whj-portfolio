import {makeBed} from './ocean-render.js?v=pelagic-1';
import {makeDrift} from './sand-drift.js?v=4';
self.onmessage=({data:[width,height,scale,marks]})=>{
  try{
    const bed=makeBed(width,height).transferToImageBitmap();
    const drifts=marks.map(m=>makeDrift(m,bed,width,height,scale).transferToImageBitmap());
    self.postMessage({bed,drifts},[bed,...drifts]);
  }catch{ self.postMessage(null); }
};
