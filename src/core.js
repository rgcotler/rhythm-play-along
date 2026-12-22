// Rhythm data + timing. All lengths are in sixteenth-note "units" (4 = one beat).
export const SYMBOLS = {
  quarter:{label:'Quarter note',units:4,notes:1}, eighths:{label:'Eighth notes',units:4,notes:2},
  sixteenths:{label:'Sixteenth notes',units:4,notes:4}, half:{label:'Half note',units:8,notes:1},
  quarterRest:{label:'Quarter rest',units:4,notes:1,rest:true}, halfRest:{label:'Half rest',units:8,notes:1,rest:true},
  // pickup-only short values
  eighth:{label:'Single eighth',units:2,notes:1,pickupOnly:true}, eighthRest:{label:'Eighth rest',units:2,notes:1,rest:true,pickupOnly:true},
  sixteenth:{label:'Single sixteenth',units:1,notes:1,pickupOnly:true}, sixteenthRest:{label:'Sixteenth rest',units:1,notes:1,rest:true,pickupOnly:true},
};
export const DYNAMICS = [['pp','pianissimo',.12],['p','piano',.25],['mp','mezzo piano',.4],['mf','mezzo forte',.58],['f','forte',.78],['ff','fortissimo',1]];
export const gainFor = d => (DYNAMICS.find(x=>x[0]===(d||'mf'))||DYNAMICS[3])[2];
export const unitsOf = slots => slots.reduce((a,s)=>a+SYMBOLS[s].units,0);
export const uid = () => 'p'+Date.now().toString(36)+Math.random().toString(36).slice(2,8);
export const newPattern = (slots=['quarter','quarter','quarter','quarter'],repeats=4,dynamic=null) => ({id:uid(),slots:[...slots],repeats,dynamic,blank:false});
export const blankPattern = () => ({id:uid(),slots:[],repeats:1,dynamic:null,blank:true});
export const waitItem = () => ({id:uid(),kind:'wait',seconds:2,slots:[],repeats:1,dynamic:null});
export const danceItem = () => ({id:uid(),kind:'dance',seconds:16,slots:[],repeats:1,dynamic:null});
export const isPause = k => k==='wait'||k==='dance'; // timed breaks with no rhythm
export const pickupItem = () => ({id:uid(),kind:'pickup',units:4,slots:['quarter'],repeats:1,dynamic:null});
export const kindOf = it => it.kind || (it.blank?'blank':'rhythm');
export const isMeasure = it => kindOf(it)==='rhythm' || kindOf(it)==='blank';
export const barsOf = it => isMeasure(it)&&it.bars===2 ? 2 : 1;
// The measures inside a rhythm: the second one is stored separately so switching back and forth loses nothing.
export const lineOf = (it,bar) => bar===1 ? {slots:it.slots2||[],dynamic:it.dynamic2??null} : {slots:it.slots,dynamic:it.dynamic};
// "Rhythm 2" numbering counts only measures, not waits or pickups.
export const measureNo = (items,i) => items.slice(0,i+1).filter(isMeasure).length;

// Same fitting rules as the original app: a full measure is always 4 beats.
export function placeInMeasure(slots,i,type){
  const e=[...slots]; e[i]=type;
  while(unitsOf(e)>16 && e.length>1){
    let k=-1; for(let j=e.length-1;j>=0;j--) if(SYMBOLS[e[j]].units===4){k=j;break;}
    if(k>=0) e.splice(k,1); else e.pop();
  }
  while(unitsOf(e)<16 && (!e.some(s=>SYMBOLS[s].units===8) || e.length<3)) e.push('quarter');
  return e;
}
// Padding for a pickup: short values first so that later notes sit on the beat.
export function fill(units){
  const out=[]; if(units&1) out.push('sixteenth'); if(units&2) out.push('eighth');
  for(let k=Math.floor(units/4);k>0;k--) out.push('quarter');
  return out;
}
export function placeInPickup(slots,i,type){
  const need=SYMBOLS[type].units, total=unitsOf(slots);
  if(need>total) return slots;
  let start=i,end=i+1,have=SYMBOLS[slots[i]].units;
  while(have<need && end<slots.length) have+=SYMBOLS[slots[end++]].units;
  while(have<need) have+=SYMBOLS[slots[--start]].units;
  const rep = start<i ? [...fill(have-need),type] : [type,...fill(have-need)];
  return [...slots.slice(0,start),...rep,...slots.slice(end)];
}
// Resize keeps the END of the pickup, because that is what touches the downbeat.
export function resizePickup(slots,units){
  const s=[...slots];
  while(unitsOf(s)>units) s.shift();
  return [...fill(units-unitsOf(s)),...s];
}
const COUNT=['','e','&','a'];
export function startsOn(units){ const pos=16-units, b=Math.floor(pos/4)+1; return pos%4===0?`beat ${b}`:`the “${COUNT[pos%4]}” of ${b}`; }

export function buildTimeline(project){
  const {patterns,pickup}=project, segs=[], events=[]; let t=project.delay, bpm=project.bpm, measure=0;
  const add=(seg,beats,slots,dynamic)=>{
    const spb=60/bpm, s={...seg,t0:t,beats,bpm,dur:seg.dur??beats*spb}; segs.push(s);
    let at=t;
    slots.forEach((type,slot)=>{ const y=SYMBOLS[type], len=y.units/4*spb;
      for(let n=0;n<y.notes;n++) events.push({seg:segs.length-1,slot,note:n,time:at+n*len/y.notes,len:len/y.notes,sounds:!y.rest,dynamic:(project.dynamicsOn!==false&&dynamic)||'mf'});
      at+=len; });
    t+=s.dur;
  };
  if(pickup.on) add({kind:'pickup',pattern:-1,repeat:0},pickup.units/4,pickup.slots,pickup.dynamic);
  patterns.forEach((p,i)=>{
    if(i>0&&p.bpm) bpm=p.bpm; // a tempo change lasts until the next one
    const kind=kindOf(p);
    if(isPause(kind)) add({kind,pattern:i,repeat:0,dur:p.seconds},0,[],null);
    else if(kind==='pickup') add({kind,pattern:i,repeat:0},p.units/4,p.slots,p.dynamic);
    else for(let r=0;r<p.repeats;r++) for(let bar=0;bar<barsOf(p);bar++){ const line=lineOf(p,bar); add({kind:'measure',pattern:i,repeat:r,bar,number:++measure},4,p.blank?[]:line.slots,line.dynamic); }
  });
  return {segs,events,end:t};
}
export function segAt(tl,time){ let i=0; while(i<tl.segs.length-1 && time>=tl.segs[i+1].t0-1e-9) i++; return i; }
// Same musical spot after a tempo or wait-length change.
export function remap(from,to,time){
  if(time<from.segs[0].t0) return Math.min(time,to.segs[0].t0);
  if(time>=from.end) return to.end;
  const i=segAt(from,time), a=from.segs[i], b=to.segs[i]; return b.t0+(time-a.t0)/a.dur*b.dur;
}
export function eventAt(tl,time){ return tl.events.find(e=>time>=e.time-1e-9 && time<e.time+e.len-1e-9)||null; }
