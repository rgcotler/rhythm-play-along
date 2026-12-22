import {SYMBOLS,unitsOf,segAt,eventAt,kindOf,isMeasure,measureNo,barsOf,lineOf,isPause} from './core.js';
import {familyFor,weightFor} from './fonts.js';
import {drawIcon} from './icons.js';
export const FONT='"Glacial Indifference", "Century Gothic", sans-serif';
function rr(c,x,y,w,h,r){ r=Math.min(r,w/2,h/2); c.beginPath(); c.moveTo(x+r,y); c.arcTo(x+w,y,x+w,y+h,r); c.arcTo(x+w,y+h,x,y+h,r); c.arcTo(x,y+h,x,y,r); c.arcTo(x,y,x+w,y,r); c.closePath(); }
function head(c,x,y,filled,ink,s=1){ c.save(); c.translate(x,y); c.rotate(-20*Math.PI/180); c.beginPath(); c.ellipse(0,0,14*s,10*s,0,0,2*Math.PI); if(filled){c.fillStyle=ink;c.fill();}else{c.strokeStyle=ink;c.lineWidth=3.5*s;c.stroke();} c.restore(); }
function stem(c,x,y1,y2,w,ink){ c.strokeStyle=ink; c.lineWidth=w; c.lineCap='round'; c.beginPath(); c.moveTo(x,y1); c.lineTo(x,y2); c.stroke(); }
function ring(c,x,y,w,h,on,col){ if(!on) return; c.strokeStyle=col; c.lineWidth=7; rr(c,x,y,w,h,12); c.stroke(); }
function flag(c,x,y,ink){ c.fillStyle=ink; c.beginPath(); c.moveTo(x,y); c.bezierCurveTo(x+4,y+18,x+30,y+22,x+18,y+52); c.bezierCurveTo(x+22,y+30,x+8,y+24,x,y+20); c.closePath(); c.fill(); }
// Outline of the quarter rest, traced from the reference picture.
const QUARTER_REST=[[49.3,24.0],[48.8,25.0],[48.5,26.1],[50.0,27.7],[52.7,31.7],[54.7,35.6],[55.6,38.2],[55.7,38.9],[56.0,39.4],[56.6,42.1],[57.1,45.6],[57.1,51.2],[56.6,54.1],[55.9,56.6],[55.7,56.9],[55.1,58.7],[53.0,62.8],[51.2,65.3],[49.5,67.4],[46.4,70.5],[44.3,72.2],[44.1,72.7],[46.7,75.5],[60.8,90.2],[61.0,90.7],[60.6,90.9],[59.6,90.6],[58.8,90.6],[57.5,90.3],[52.9,90.3],[50.7,90.6],[47.9,91.6],[46.6,92.4],[45.1,93.7],[43.9,95.4],[42.9,97.8],[42.7,100.8],[43.2,103.5],[44.0,105.5],[44.9,107.2],[46.7,109.7],[50.9,114.2],[53.6,116.5],[57.6,119.5],[58.5,119.9],[58.5,119.6],[57.3,117.8],[55.6,114.2],[55.5,113.6],[55.1,113.0],[54.6,111.3],[54.1,108.2],[54.1,106.1],[54.3,104.6],[55.1,102.6],[56.4,100.9],[57.7,100.1],[59.0,99.6],[60.7,99.3],[62.8,99.3],[65.3,99.6],[69.1,100.5],[74.9,102.6],[76.4,103.3],[76.8,103.3],[77.2,102.8],[77.1,102.4],[73.9,99.1],[70.0,94.8],[67.3,91.1],[64.9,87.5],[64.4,86.5],[64.1,86.2],[63.0,84.1],[61.6,81.0],[60.8,78.8],[59.9,74.7],[59.9,70.8],[60.6,67.1],[61.5,64.4],[63.3,60.9],[65.2,58.2],[68.8,54.7],[72.1,52.4],[75.1,50.7],[50.0,24.3]];
// Draws one rhythm symbol in a 120x130 box fitted into (x,y,w,h). note = highlighted note index or null.
export function glyph(c,type,x,y,w,h,note,col){
  if(col.icons) return drawIcon(c,type,x,y,w,h,note,col,SYMBOLS[type].notes);
  const s=Math.max(.05,Math.min(w/120,h/130)), ink=col.ink, hi=col.highlight, on=note!==null&&note!==undefined;
  c.save(); c.translate(x+(w-120*s)/2,y+(h-130*s)/2); c.scale(s,s);
  if(type==='quarter'||type==='half'){ ring(c,28,14,64,112,on,hi); head(c,52,108,type==='quarter',ink); stem(c,64,108,28,5,ink); }
  else if(type==='eighths'){ ring(c,12,18,48,110,note===0,hi); ring(c,64,18,48,110,note===1,hi); head(c,34,108,true,ink,.95); head(c,86,108,true,ink,.95); stem(c,46,108,30,4.5,ink); stem(c,98,108,30,4.5,ink); c.fillStyle=ink; c.fillRect(46,30,52,10); }
  else if(type==='sixteenths'){ const xs=[18,46,74,102]; xs.forEach((px,i)=>{ ring(c,px-13,16,27,114,note===i,hi); head(c,px,112,true,ink,.72); stem(c,px+9,112,28,3.5,ink); }); c.fillStyle=ink; c.fillRect(27,28,84,7); c.fillRect(27,40,84,7); }
  else if(type==='eighth'||type==='sixteenth'){ ring(c,28,14,72,112,on,hi); head(c,50,108,true,ink); stem(c,62,108,28,5,ink); flag(c,63,27,ink); if(type==='sixteenth') flag(c,63,48,ink); }
  else if(type==='quarterRest'){ ring(c,30,18,60,108,on,hi); c.fillStyle=ink; c.beginPath(); QUARTER_REST.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1])); c.closePath(); c.fill(); }
  else if(type==='eighthRest'||type==='sixteenthRest'){ ring(c,30,30,60,96,on,hi); c.fillStyle=ink; const dot=(px,py)=>{c.beginPath();c.arc(px,py,7,0,7);c.fill(); c.strokeStyle=ink;c.lineWidth=4;c.beginPath();c.moveTo(px,py+5);c.quadraticCurveTo(px+10,py+13,px+27,py-3);c.stroke();}; dot(48,52); stem(c,76,48,58,110,4,ink); c.beginPath();c.moveTo(76,47);c.lineTo(58,112);c.lineWidth=5;c.stroke(); if(type==='sixteenthRest') dot(42,74); }
  else if(type==='halfRest'){ ring(c,28,40,64,70,on,hi); c.strokeStyle=col.restLine||'#94a3b8'; c.lineWidth=2.5; c.beginPath(); c.moveTo(34,78); c.lineTo(86,78); c.stroke(); c.fillStyle=ink; c.fillRect(40,62,40,16); }
  c.restore();
}
function text(c,str,x,y,size,color,o={}){ c.fillStyle=color; c.textAlign=o.align||'center'; c.textBaseline='alphabetic'; c.font=`${o.italic?'italic ':''}${o.weight||700} ${size}px ${o.family||FONT}`; if(o.max) c.fillText(str,x,y,o.max); else c.fillText(str,x,y); }

// A cartoon dancer who steps side to side, one side per beat, during a dance break.
function dancer(c,beat,k){
  const s=Math.sin(Math.PI*beat), hop=Math.abs(s), hx=640+22*s, hy=484-10*hop, sx=640+8*s, sy=hy-62;
  const limb=(pts,w,col)=>{ c.strokeStyle=col; c.lineWidth=w; c.lineCap='round'; c.lineJoin='round'; c.beginPath(); c.moveTo(...pts[0]); c.quadraticCurveTo(...pts[1],...pts[2]); c.stroke(); };
  const dot=(x,y,r,col)=>{ c.fillStyle=col; c.beginPath(); c.arc(x,y,r,0,7); c.fill(); };
  for(const d of [-1,1]){ // d: -1 left, 1 right
    const up=Math.max(0,d*s), fx=640+d*(42+26*up), fy=552-30*up; // foot kicks out on its beat
    limb([[hx+d*10,hy],[(hx+fx)/2+d*20,(hy+fy)/2],[fx,fy]],17,k.dancerLimbs); dot(fx+d*7,fy,12,k.dancerLimbs);
    const handX=sx+d*78, handY=sy+4+d*62*s; // one arm up while the other is down
    limb([[sx+d*16,sy+8],[sx+d*62,sy+26+d*14*s],[handX,handY]],13,k.dancerLimbs); dot(handX,handY,11,k.dancerLimbs);
  }
  limb([[sx,sy+6],[(sx+hx)/2,(sy+hy)/2],[hx,hy]],40,k.dancerShirt);
  const x=sx+6*s, y=sy-36;
  dot(x,y,31,k.dancerLines); dot(x,y,26,k.dancerFace); dot(x-9,y-5,4,k.dancerLines); dot(x+9,y-5,4,k.dancerLines);
  c.strokeStyle=k.dancerLines; c.lineWidth=3.5; c.beginPath(); c.arc(x,y+3,11,.15*Math.PI,.85*Math.PI); c.stroke();
}
function stopSign(c,x,y,r){
  const octagon=rad=>{ c.beginPath(); for(let i=0;i<8;i++){ const a=Math.PI/8+i*Math.PI/4; c.lineTo(x+rad*Math.cos(a),y+rad*Math.sin(a)); } c.closePath(); };
  c.fillStyle='#c81e1e'; octagon(r); c.fill();
  c.strokeStyle='#ffffff'; c.lineWidth=r*.07; octagon(r*.87); c.stroke();
  text(c,'STOP',x,y+r*.19,r*.54,'#ffffff',{max:r*1.45});
}
/* The whole video frame, in 1280x720 coordinates. Preview and export both call this,
   so they cannot drift apart. Note that no file name is ever passed in. */
export function drawFrame(c,m){
  const {project:p,tl,time,colors:k,show}=m, W=1280,H=720;
  const fixed=m.focusSeg??null, items=p.patterns;
  const waiting=fixed===null&&(time<p.delay||m.awaiting);
  const si=fixed??segAt(tl,time), seg=tl.segs[si];
  const ev=(fixed!==null||waiting||time>=tl.end)?null:eventAt(tl,time);
  const beatIn=(time-seg.t0)*seg.bpm/60; // beats into this segment
  const art=m.art||[], topArt=Math.max(0,...art.filter(a=>a.corner[0]==='t').map(a=>a.size));
  // Text in the font and size chosen for that part of the video.
  const say=(part,str,x,y,size,color,o={})=>{ const t=m.type?.[part], own=t&&t.font!=='glacial';
    text(c,str,x,y,size*(t?.size??100)/100,color,own?{...o,family:familyFor(t.font),weight:weightFor(t.font)}:o); };
  c.fillStyle=k.bg; c.fillRect(0,0,W,H);
  if(show.title&&p.title.trim()) say('title',p.title,640,62,44,k.title,{max:topArt?1280-2*(topArt+36):1180});
  if(show.info){
    const total=items.filter(isMeasure).length;
    const s = m.awaiting?'Get ready…' : waiting?'Waiting for start delay…' : seg.kind==='pickup'?'Pickup' : seg.kind==='wait'?'Get ready…' : seg.kind==='dance'?'Time to move!' :
      `${k.icons?'Pattern':'Rhythm'} ${measureNo(items,seg.pattern)} of ${total}  ·  Repeat ${seg.repeat+1} of ${items[seg.pattern].repeats}`;
    say('info',s,640,104,26,k.subtitle,{max:1180});
  }
  const badges=[]; if(show.bpm) badges.push([`${seg.bpm} BPM`,k.bpmBg,k.bpmText]); if(show.delay) badges.push([`Delay ${p.delay.toFixed(2)}s`,k.delayBg,k.delayText]);
  badges.forEach((b,i)=>{ const x=640-(badges.length*200-20)/2+i*200; c.fillStyle=b[1]; rr(c,x,126,180,48,14); c.fill(); say('badges',b[0],x+90,159,26,b[2],{max:170}); });

  const pat=seg.pattern<0?p.pickup:items[seg.pattern];
  const two=seg.kind==='measure'&&barsOf(pat)===2;
  c.fillStyle=k.shape; if(two) rr(c,80,186,1120,390,100); else rr(c,80,200,1120,370,120); c.fill();
  if(seg.kind==='wait') { say('break','Wait',640,318,96,k.ink,{max:1000}); stopSign(c,640,452,100); }
  else if(seg.kind==='dance'){
    const still=fixed!==null||time<p.delay||time>=tl.end;
    dancer(c,still?.5:beatIn,k); say('break','Dance Break!',640,304,96,k.ink,{max:1000});
    say('countdown',String(Math.max(0,Math.ceil(seg.dur-(still?0:time-seg.t0)))),920,458,72,k.ink);
  }
  else if(!pat.blank){
    const dyn=d=>d&&p.dynamicsOn!==false;
    const row=(slots,x0,width,y,h,live,dashed)=>{ // one measure (or pickup) of tiles
      const pickup=seg.kind==='pickup', total=pickup?pat.units:16;
      let widths=slots.map(t=>(width-22*(Math.max(slots.length,1)-1))*SYMBOLS[t].units/total);
      if(pickup){ // a pickup takes only its share of the bar, right-aligned toward the downbeat
        widths=slots.map(t=>Math.max(130,width*SYMBOLS[t].units/16));
        const sum=widths.reduce((a,b)=>a+b,0), room=width-22*(slots.length-1); if(sum>room) widths=widths.map(w=>w*room/sum);
      }
      const used=widths.reduce((a,b)=>a+b,0)+22*(slots.length-1);
      let x=pickup?x0+width-used:x0;
      if(dashed && used<width-124) { c.save(); c.setLineDash([12,10]); c.strokeStyle=k.tile; c.lineWidth=5; rr(c,x0,y,width-used-22,h,28); c.stroke(); c.restore(); }
      slots.forEach((type,i)=>{ const w=widths[i], act=live&&ev&&ev.seg===si&&ev.slot===i;
        c.fillStyle=k.tile; rr(c,x,y,w,h,28); c.fill();
        if(act&&SYMBOLS[type].notes===1){ c.strokeStyle=k.highlight; c.lineWidth=9; c.stroke(); }
        const pad=Math.max(6,Math.min(28,.08*w)), gh=h-(two?14:36);
        glyph(c,type,x+pad,y+(h-gh)/2,Math.max(40,w-2*pad),gh,act&&SYMBOLS[type].notes>1?ev.note:null,k);
        x+=w+22; });
    };
    if(two){ // second measure sits under the first; each keeps its own dynamic on the left
      const marks=[0,1].map(b=>lineOf(pat,b).dynamic), side=marks.some(dyn), x0=side?196:136, width=1144-x0;
      [0,1].forEach(b=>{ const y=206+b*186; row(lineOf(pat,b).slots,x0,width,y,164,seg.bar===b,false);
        if(dyn(marks[b])) say('dynamics',marks[b],138,y+98,48,k.dynamic,{italic:true,max:90}); });
    } else {
      row(pat.slots,128,1024,236,230,true,seg.kind==='pickup');
      if(dyn(pat.dynamic)) say('dynamics',pat.dynamic,640,532,56,k.dynamic,{italic:true});
    }
  }
  // "Next:" preview during the last repeat
  let next=null;
  const after=i=>items.slice(i+1).find(x=>!isPause(kindOf(x)));
  if(seg.pattern<0) next=items.find(x=>!isPause(kindOf(x)));
  else if(seg.kind!=='measure'||(!waiting&&seg.repeat>=items[seg.pattern].repeats-1)) next=after(seg.pattern);
  if(show.next&&next){
    const corner=art.find(a=>a.corner==='br'); // step aside for bottom-right clipart
    if(two) drawNext(c,say,next,k,corner?W-28-corner.size:1240,566); else drawNext(c,say,next,k,1240,480);
  }
  if(show.beats&&!isPause(seg.kind)){ // 1 2 3 4 under the measure; pickup beats light up in their real place
    const posInBar = (fixed!==null||time<p.delay||time>=tl.end) ? -1 : seg.kind==='pickup' ? (4-seg.beats)+beatIn : beatIn;
    const first = seg.kind==='pickup' ? Math.floor(4-seg.beats+1e-9) : 0;
    for(let i=0;i<4;i++){ const x=640+(i-1.5)*74, on=posInBar>=i&&posInBar<i+1; c.globalAlpha=i<first?.3:1;
      c.fillStyle=on?k.beatOn:k.beat; c.beginPath(); c.arc(x,604,on?27:22,0,7); c.fill(); say('beats',String(i+1),x,613,26,on?k.beatOnText:k.beatText); }
    c.globalAlpha=1;
  }
  if(show.progress){
    const f=fixed!==null?0:Math.min(1,Math.max(0,time/Math.max(.01,tl.end)));
    c.fillStyle=k.track; rr(c,160,656,960,18,9); c.fill();
    if(f>0){ c.fillStyle=k.fill; rr(c,160,656,Math.max(18,960*f),18,9); c.fill(); }
  }
  for(const a of art){ const img=a.img; if(!img.complete||!img.naturalWidth) continue;
    const z=Math.min(a.size/img.naturalWidth,a.size/img.naturalHeight), w=img.naturalWidth*z, h=img.naturalHeight*z;
    c.drawImage(img, a.corner[1]==='l'?18:W-18-w, a.corner[0]==='t'?14:H-14-h, w, h); }
}
function drawNext(c,say,t,k,right,y){
  const rows=barsOf(t), lines=Array.from({length:rows},(_,b)=>t.blank?[]:lineOf(t,b).slots);
  const inner=t.blank?164:Math.max(...lines.map(s=>20+36*unitsOf(s)/4+6*Math.max(0,s.length-1))), w=inner+16, x=right-w;
  c.fillStyle=k.nextBg; rr(c,x,y,w,86,8); c.fill(); c.strokeStyle=k.nextText; c.lineWidth=3; c.stroke();
  c.fillStyle=k.shape; rr(c,x+8,y+8,inner,70,rows===2?14:22); c.fill();
  c.fillStyle=k.nextBg; rr(c,x-84,y+27,76,34,10); c.fill(); say('next','Next:',x-46,y+52,24,k.nextText,{max:72});
  if(t.blank) return;
  const h=rows===2?29:54;
  lines.forEach((slots,b)=>{ let px=x+18; const py=rows===2?y+12+b*33:y+16;
    slots.forEach(type=>{ const sw=36*SYMBOLS[type].units/4; c.fillStyle=k.tile; rr(c,px,py,sw,h,rows===2?6:10); c.fill(); glyph(c,type,px+2,py+1,sw-4,h-2,null,k); px+=sw+6; });
  });
}
