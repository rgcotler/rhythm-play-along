// Iconic notation: one picture per sound, for students who do not read music notes yet.
import {STICKERS} from './art.js';
export const PIC_SLOTS=[['main','Every sound (main picture)'],['quarter','1 sound on a beat'],['eighths','2 sounds on a beat'],['sixteenths','4 sounds on a beat'],['half','Long sound (2 beats)'],['rest','Quiet beat (rest)']];
const family=type=>type.endsWith('Rest')?'rest':type==='eighth'?'eighths':type==='sixteenth'?'sixteenths':type;
const cache=new Map(); let loaded=0, onload=()=>{};
export const whenLoaded=fn=>onload=fn;
function image(src){ let img=cache.get(src); if(!img){ img=new Image(); img.onload=()=>{loaded++;onload();}; img.src=src; cache.set(src,img); } return img; }
// null when the play-along uses music notes. "key" changes whenever something needs redrawing.
export function iconSet(icons){
  if(!icons?.on) return null;
  const pics=icons.pics||{}, src=type=>{ const f=family(type); return f==='rest'?pics.rest||null:pics[f]||pics.main||STICKERS.Heart; };
  const images=[pics.main||STICKERS.Heart,...Object.values(pics).filter(Boolean)].map(image);
  return {key:JSON.stringify(pics).length+':'+images.map(i=>i.src.slice(-40)).join()+':'+loaded, images, get:type=>{ const s=src(type); return s?image(s):null; }};
}
export function drawIcon(c,type,x,y,w,h,note,col,notes){
  const img=col.icons.get(type), on=note!==null&&note!==undefined, rest=type.endsWith('Rest'), long=type.startsWith('half');
  const ringAt=(bx,by,bw,bh)=>{ c.strokeStyle=col.highlight; c.lineWidth=Math.max(3,Math.min(bw,bh)*.06); c.beginPath(); c.roundRect(bx,by,bw,bh,12); c.stroke(); };
  const put=(bx,by,bw,bh,active)=>{
    if(active) ringAt(bx,by,bw,bh);
    const pad=Math.min(bw,bh)*(active?.04:.09);
    if(img){ if(!img.complete||!img.naturalWidth) return; const z=Math.min((bw-2*pad)/img.naturalWidth,(bh-2*pad)/img.naturalHeight), iw=img.naturalWidth*z, ih=img.naturalHeight*z; c.drawImage(img,bx+(bw-iw)/2,by+(bh-ih)/2,iw,ih); }
    else { c.save(); c.globalAlpha*=.35; c.setLineDash([bw*.07,bw*.06]); c.strokeStyle=col.ink; c.lineWidth=Math.max(2,bw*.03); c.beginPath(); c.arc(bx+bw/2,by+bh/2,Math.min(bw,bh)*.26,0,7); c.stroke(); c.restore(); }
  };
  if(long){ // one picture held over two beats (a half rest is two quiet beats)
    if(rest){ put(x,y,w/2,h,on); put(x+w/2,y,w/2,h,on); return; }
    if(on) ringAt(x,y,w,h);
    c.save(); c.strokeStyle=col.ink; c.lineCap='round'; c.lineWidth=Math.max(3,h*.08); c.beginPath(); c.moveTo(x+w*.44,y+h/2); c.lineTo(x+w*.92,y+h/2); c.stroke(); c.restore();
    put(x,y,w*.5,h,false); return;
  }
  const n=rest?1:notes, cell=w/n;
  for(let i=0;i<n;i++) put(x+i*cell,y,cell,h,on&&(n===1||note===i));
}
