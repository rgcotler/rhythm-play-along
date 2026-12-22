// Iconic notation: one picture per sound, for students who do not read music notes yet.
import {STICKERS} from './art.js';
import {familyFor,weightFor} from './fonts.js';
export const PIC_SLOTS=[['main','Every sound (main picture)'],['quarter','1 sound on a beat'],['eighths','2 sounds on a beat'],['sixteenths','4 sounds on a beat'],['half','Long sound (2 beats)'],['rest','Quiet beat (rest)']];
const family=type=>type.endsWith('Rest')?'rest':type==='eighth'?'eighths':type==='sixteenth'?'sixteenths':type;
const cache=new Map(); let loaded=0, onload=()=>{};
export const whenLoaded=fn=>onload=fn;
function image(src){ let img=cache.get(src); if(!img){ img=new Image(); img.onload=()=>{loaded++;onload();}; img.src=src; cache.set(src,img); } return img; }
// null when the play-along uses music notes. "key" changes whenever something needs redrawing.
export function iconSet(icons,wordType){
  if(!icons?.on) return null;
  const pics=icons.pics||{}, src=type=>{ const f=family(type); return f==='rest'?pics.rest||null:pics[f]||pics.main||STICKERS.Heart; };
  const images=[pics.main||STICKERS.Heart,...Object.values(pics).filter(Boolean)].map(image);
  const words=icons.words||{};
  // A picture's own word; sounds that borrow the main picture borrow its word too.
  const word=type=>{ if(!icons.showWords) return ''; const f=family(type); return String((words[f]||(f!=='rest'&&!pics[f]?words.main:''))||'').trim(); };
  const font={family:familyFor(wordType?.font||'glacial'),weight:weightFor(wordType?.font||'glacial'),scale:(wordType?.size||100)/100};
  return {word, font, oneForTwo:!!icons.oneForTwo,
    key:JSON.stringify([words,!!icons.showWords,!!icons.oneForTwo,font])+JSON.stringify(pics).length+':'+images.map(i=>i.src.slice(-40)).join()+':'+loaded, images, get:type=>{ const s=src(type); return s?image(s):null; }};
}
export function drawIcon(c,type,x,y,w,h,note,col,notes){
  const img=col.icons.get(type), on=note!==null&&note!==undefined, rest=type.endsWith('Rest'), long=type.startsWith('half');
  const word=col.icons.word(type), font=col.icons.font;
  const ringAt=(bx,by,bw,bh)=>{ c.strokeStyle=col.highlight; c.lineWidth=Math.max(3,Math.min(bw,bh)*.06); c.beginPath(); c.roundRect(bx,by,bw,bh,12); c.stroke(); };
  // Words go under the pictures. Small drawings (buttons, "Next") are too tiny to read, so they skip them.
  const textH=word&&h>=90?h*.24:0, ph=h-textH;
  // Draws the pieces side by side, centred, shrinking to fit; the sounding syllable is coloured.
  const write=(pieces,cx,maxW,lit)=>{ if(!textH) return; let size=textH*.74*font.scale;
    const measure=()=>{ c.font=`${font.weight} ${size}px ${font.family}`; return pieces.map(p=>c.measureText(p).width); };
    let widths=measure(); const total=()=>widths.reduce((a,b)=>a+b,0);
    if(total()>maxW){ size*=maxW/total(); widths=measure(); }
    let px=cx-total()/2; c.textAlign='left'; c.textBaseline='alphabetic';
    pieces.forEach((p,i)=>{ c.fillStyle=i===lit?col.highlight:col.ink; c.fillText(p,px,y+h-textH*.22); px+=widths[i]; }); };
  const put=(bx,bw,active)=>{
    if(active) ringAt(bx,y,bw,h);
    const pad=Math.min(bw,ph)*(active?.04:.09);
    if(img){ if(!img.complete||!img.naturalWidth) return; const z=Math.min((bw-2*pad)/img.naturalWidth,(ph-2*pad)/img.naturalHeight), iw=img.naturalWidth*z, ih=img.naturalHeight*z; c.drawImage(img,bx+(bw-iw)/2,y+(ph-ih)/2,iw,ih); }
    else { c.save(); c.globalAlpha*=.35; c.setLineDash([bw*.07,bw*.06]); c.strokeStyle=col.ink; c.lineWidth=Math.max(2,bw*.03); c.beginPath(); c.arc(bx+bw/2,y+ph/2,Math.min(bw,ph)*.26,0,7); c.stroke(); c.restore(); }
  };
  if(long){ // one picture held over two beats (a half rest is two quiet beats)
    if(rest){ put(x,w/2,on); put(x+w/2,w/2,on); if(word){ write([word],x+w/4,w*.46); write([word],x+w*.75,w*.46); } return; }
    if(on) ringAt(x,y,w,h);
    c.save(); c.strokeStyle=col.ink; c.lineCap='round'; c.lineWidth=Math.max(3,ph*.08); c.beginPath(); c.moveTo(x+w*.44,y+ph/2); c.lineTo(x+w*.92,y+ph/2); c.stroke(); c.restore();
    put(x,w*.5,false); if(word) write([word],x+w/2,w*.9); return;
  }
  // "ap-ple" or "ap ple" splits into one syllable per sound.
  const parts=word.split(/[-\s]+/).filter(Boolean), split=notes>1&&parts.length===notes;
  const together=notes===2&&col.icons.oneForTwo, n=rest||together?1:notes, cell=w/n;
  for(let i=0;i<n;i++) put(x+i*cell,cell,on&&(n===1||note===i));
  if(!word) return;
  if(n>1) for(let i=0;i<n;i++) write([split?parts[i]:word],x+(i+.5)*cell,cell*.9,on&&split&&note===i?0:-1);
  else write(split?parts:[word],x+w/2,w*.92,on&&split?note:-1);
}
