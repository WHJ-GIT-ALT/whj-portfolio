import archive from './image-atlas-data.js?v=full-bleed-1';

const images = archive.map((item,index) => {
  const group = item.group.replace(/^工作_/,'');
  const title = item.title.replace(/_(工作_)?[\da-f]{6}$/i,'');
  const isFileName = /^(微信图片|未标题|画板|[\da-f]{8}-)|^[\d. ()-]+$/i.test(title);
  const label = isFileName ? group : title;
  return {...item,title:`${label} · ${index+1}`};
});

const columns = Math.max(2,Math.round(Math.sqrt(images.length*1.25)/2)*2);

export function measureAtlas(width,height) {
  const tileWidth = Math.min(420,Math.max(104,Math.min(190,width*.36),width*.165));
  const tileHeight = tileWidth*16/9;
  const pitchX = tileWidth*1.43;
  const narrowOrigin = (width-tileWidth-pitchX)/2;
  const wideOrigin = -tileWidth*.39;
  const wideWeight = Math.min(1,Math.max(0,(width-620)/290));
  const originX = narrowOrigin+(wideOrigin-narrowOrigin)*wideWeight;
  return {width,height,tileWidth,tileHeight,pitchX,pitchY:tileHeight+tileWidth*.43,originX};
}

export function atlasTiles({width,height,tileWidth,tileHeight,pitchX,pitchY,originX},camera,margin=0) {
  const tiles = [];
  if (!images.length || !pitchX || !pitchY) return tiles;
  const left = camera.x+originX;
  const firstCol = Math.ceil((-margin-tileWidth-left)/pitchX);
  const lastCol = Math.floor((width+margin-left)/pitchX);
  for (let col=firstCol;col<=lastCol;col++) {
    const x = left+col*pitchX;
    const top = camera.y+Math.abs(col%2)*pitchY*.5-tileHeight*.36;
    const firstRow = Math.ceil((-margin-tileHeight-top)/pitchY);
    const lastRow = Math.floor((height+margin-top)/pitchY);
    for (let row=firstRow;row<=lastRow;row++) {
      // Wrap the image sequence, so a partial last row never leaves a hole.
      const index = ((row*columns+col)%images.length+images.length)%images.length;
      tiles.push({index,key:`${col}:${row}`,x,y:top+row*pitchY});
    }
  }
  return tiles;
}

export {images};
