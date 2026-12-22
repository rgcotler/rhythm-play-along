import {SYMBOLS,DYNAMICS,newPattern,blankPattern,waitItem,pickupItem,danceItem,isPause,kindOf,isMeasure,measureNo,barsOf,lineOf,placeInMeasure,placeInPickup,resizePickup,startsOn,buildTimeline,remap,segAt,eventAt} from './core.js';
import {CORNERS,STICKERS,artList,readImage} from './art.js';
import {drawFrame,glyph,FONT} from './render.js';
import {PARTS,typeOf,videoType,FONTS,fontById,familyFor,weightFor,uploaded,restoreFonts,addFont,removeFont} from './fonts.js';
import {listSaved,getSaved,putSaved,deleteSaved,getSong,setSong,dataOf,markOf,toFile,fromFile} from './projects.js';
import {PIC_SLOTS,iconSet,whenLoaded} from './icons.js';
import {Player,makeDemo} from './audio.js';
import {exportVideo} from './export.js';
import {SITE_FIELDS,VIDEO_FIELDS,SITE_PRESETS,VIDEO_PRESETS,withDancer} from './themes.js';

const $=id=>document.getElementById(id);
const el=(tag,props={},...kids)=>{ const n=document.createElement(tag); for(const [k,v] of Object.entries(props)){ if(k==='class') n.className=v; else if(k.startsWith('on')) n[k]=v; else if(k in n && typeof v!=='string') n[k]=v; else n.setAttribute(k,v); } n.append(...kids); return n; };
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const STORE='rhythm-play-along-v2';

const defaults=()=>({
  project:{title:'Rhythm Play-Along',dynamicsOn:true,ticksOn:true,bpm:90,delay:0,startMode:'automatic',
    pickup:{on:false,units:4,slots:['quarter'],dynamic:null},
    patterns:[newPattern(['quarter','quarter','eighths','quarter'],4,'f'),newPattern(['half','eighths','quarter'],2,'mf'),newPattern(['quarterRest','halfRest','eighths'],2,'p')]},
  site:{...SITE_PRESETS.Original}, video:{...VIDEO_PRESETS.Original}, gradient:true,
  show:{title:true,info:true,bpm:true,delay:false,beats:true,next:true,progress:true},
  art:{tl:null,tr:null,bl:null,br:null}, icons:{on:false,pics:{}}, titleFont:'glacial', volume:.8, filename:'rhythm-play-along', height:720,
});
let S=defaults();
try{ const raw=JSON.parse(localStorage.getItem(STORE)); if(raw&&raw.project) S={...S,...raw,project:{...S.project,...raw.project},site:{...S.site,...raw.site},video:{...S.video,...withDancer(raw.video)},show:{...S.show,...raw.show},art:{...S.art,...raw.art}}; }catch{}
const save=()=>{ try{ localStorage.setItem(STORE,JSON.stringify(S)); }catch{ toast('Your browser is out of storage space, so the latest change will not be remembered.'); } saveStatus(); };

let tl=buildTimeline(S.project);
let selected=0;            // pattern index, or -1 for the pickup
let dynBar=0, armed=null, slotSel=null, songLabel='', cueTime=null, lastUrl=null, abort=null;
const player=new Player(()=>({tl,project:S.project}),()=>refresh());
player.volume=S.volume;
const cur=()=>selected<0?S.project.pickup:S.project.patterns[selected];
const barCount=()=>selected<0?1:barsOf(cur());
const curBar=()=>Math.min(dynBar,barCount()-1);
const curDyn=()=>curBar()===1?cur().dynamic2:cur().dynamic;
function setDynamic(v){ cur()[curBar()===1?'dynamic2':'dynamic']=v; changed(); }
function setBars(n){ const c=cur(); if(n===2&&!c.blank&&!c.slots2?.length){ c.slots2=[...c.slots]; c.dynamic2=c.dynamic; } c.bars=n; dynBar=0; slotSel=null; player.stop(); changed(); }
const isPickSel=()=>selected<0||kindOf(cur())==='pickup';
const unitsNow=()=>cur().units;
const segIndexFor=i=>Math.max(0,tl.segs.findIndex(s=>s.pattern===i));
const fmt=t=>`${Math.floor(t/60)}:${(t%60).toFixed(1).padStart(4,'0')}`;
function toast(msg){ const t=$('toast'); t.textContent=msg||''; t.hidden=!msg; clearTimeout(toast.t); if(msg) toast.t=setTimeout(()=>t.hidden=true,7000); }

/* ---------- state changes ---------- */
function changed(){ tl=buildTimeline(S.project); if(player.pos>player.end()) player.pos=player.end(); save(); refresh(); }
// For edits that change section lengths: stay on the same musical spot and let the song run on.
function retimed(fn){ const t=player.position(), old=tl; fn(); const next=buildTimeline(S.project);
  if(t>0){ tl=next; player.retime(remap(old,next,t)); } changed(); }
const setBpm=v=>{ if(!Number.isFinite(v)) return refresh(); retimed(()=>S.project.bpm=clamp(Math.round(v),40,240)); };
const setDelay=v=>{ if(!Number.isFinite(v)) return refresh(); S.project.delay=clamp(Math.round(v*20)/20,0,600); changed(); if(player.status==='playing') player.reschedule(player.position()); };
function place(i,type,bar=0){
  const c=cur(); if(c.blank||isPause(kindOf(c))) return;
  if(isPickSel()){ if(SYMBOLS[type].units>c.units) return toast('That value is longer than this pickup. Make the pickup longer first.'); c.slots=placeInPickup(c.slots,i,type); }
  else { const key=bar===1?'slots2':'slots'; c[key]=placeInMeasure(c[key],i,type); }
  dynBar=bar; slotSel=null; changed();
}
// Waits and pickups drop in right after the selected item.
function insertAfter(item){ const i=Math.max(0,selected+1); S.project.patterns.splice(i,0,item); selected=i; armed=null; changed(); select(i); }
function select(i){
  selected=i; slotSel=null; dynBar=0;
  if(player.status!=='playing'){ if(player.status==='paused') player.seek(i<0?0:tl.segs[segIndexFor(i)].t0); else player.stop(); }
  refresh();
}
function move(from,to){ const a=S.project.patterns; if(to<0||to>=a.length||from===to) return; const [x]=a.splice(from,1); a.splice(to,0,x); selected=to; changed(); }

/* ---------- transport ---------- */
async function playPause(){
  try{
    if(player.status==='playing'){ player.pause(); selected=tl.segs[segAt(tl,player.pos)].pattern; }
    else if(player.status==='awaiting') player.toggleCueSong();
    else if(S.project.startMode==='click'&&player.pos===0){ if(!player.song) return toast('Upload a song first, so there is something to cue from.'); await player.awaitCue(); }
    else await player.play();
  }catch(e){ toast('Playback failed: '+e.message); }
  refresh();
}
async function startRhythm(){ cueTime=await player.cue(); refresh(); }
function stop(){ player.stop(); refresh(); }
async function seek(t){ await player.seek(t); if(player.status!=='playing') selected=tl.segs[segAt(tl,player.pos)].pattern; slotSel=null; refresh(); }
function jumpMeasure(dir){
  const now=player.position(), starts=[0,...tl.segs.map(s=>s.t0)];
  const t=dir>0?starts.find(s=>s>now+.05):[...starts].reverse().find(s=>s<now-.3);
  seek(t??(dir>0?player.end():0));
}

/* ---------- song ---------- */
async function loadSong(file){
  if(!file) return;
  try{ player.stop(); await player.ensure(); const bytes=await file.arrayBuffer(); player.song=await player.ctx.decodeAudioData(bytes.slice(0)); songLabel=file.name; toast(''); await keepSong({name:file.name,bytes}); }
  catch{ toast('Could not read that audio file. Please try an MP3.'); }
  $('file').value=''; refresh();
}
async function demoSong(){
  player.stop(); await player.ensure(); player.song=makeDemo(player.ctx); songLabel=DEMO; await keepSong({demo:true});
  S.project.patterns=[newPattern(['quarter','quarter','eighths','quarter'],1,'f'),newPattern(['half','eighths','quarter'],1,'p')];
  S.project.bpm=100; S.project.pickup.on=false; selected=0; changed();
}

/* ---------- saved play-alongs ---------- */
const DEMO='Demo beat (100 BPM)';
let workingSong=null, songReady=false;
async function keepSong(song){ workingSong=song; try{ await setSong(song); }catch{ toast('This browser could not keep the song. You will need to upload it again next time.'); } saveStatus(); }
async function restoreSong(){
  try{
    const song=await getSong();
    if(song&&!player.song){ await player.ensureDecoder();
      player.song=song.demo?makeDemo(player.ctx):await player.ctx.decodeAudioData(song.bytes.slice(0)); songLabel=song.demo?DEMO:song.name; workingSong=song; }
  }catch{ toast('The song could not be reopened. Please upload it again.'); }
  songReady=true; refresh(); saveStatus();
}
const unsaved=()=>!S.savedId||S.savedMark!==markOf(S,workingSong);
function saveStatus(){
  if(!songReady) return;
  $('saveStatus').textContent=!S.savedId?'Not saved to your list yet.':unsaved()?`Changes to “${S.savedName}” are not saved yet.`:`“${S.savedName}” is saved.`;
  $('saveCopy').hidden=!S.savedId;
}
const nameNow=()=>($('saveName').value.trim()||S.project.title.trim()||'Play-along').slice(0,80);
async function savePlayAlong(asCopy){
  const id=(!asCopy&&S.savedId)||'s'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
  let name=nameNow(); if(asCopy&&name===S.savedName) name=(name+' (copy)').slice(0,80);
  try{
    await putSaved({id,name,updated:Date.now(),data:dataOf(S),song:workingSong});
    navigator.storage?.persist?.().catch(()=>{});
    S.savedId=id; S.savedName=name; S.savedMark=markOf(S,workingSong); $('saveName').value=name; save(); await savedUI();
  }catch{ toast('Could not save. The browser may be out of space. Use “Download backup file” instead.'); }
}
// Opening or starting over replaces what is on screen, then reloads so every control matches.
const okToReplace=()=>!unsaved()||confirm('The play-along on screen has changes that are not saved in your list. Continue and lose them?');
async function replaceWith(data,song,meta){
  const next={...defaults(),...data,site:S.site,gradient:S.gradient,siteType:S.siteType,...meta};
  try{ player.stop(); await setSong(song); localStorage.setItem(STORE,JSON.stringify(next)); location.reload(); }
  catch{ toast('Could not open it. The browser may be out of space.'); }
}
async function openSaved(id){
  const rec=await getSaved(id); if(!rec||!okToReplace()) return;
  if(rec.data.video) rec.data.video=withDancer(rec.data.video);
  const meta={savedId:rec.id,savedName:rec.name}; meta.savedMark=markOf({...defaults(),...rec.data},rec.song);
  replaceWith(rec.data,rec.song,meta);
}
async function savedUI(){
  let all=[]; try{ all=await listSaved(); }catch{ toast('This browser will not allow saving. Private windows often block it.'); }
  $('savedCount').textContent=`My saved play-alongs (${all.length})`;
  $('savedList').replaceChildren(...all.map(r=>el('div',{class:'saved'},
    el('span',{},el('b',{},r.name),el('small',{},new Date(r.updated).toLocaleString()+(r.song?' · with song':''))),
    el('button',{class:'btn',onclick:()=>openSaved(r.id)},'Open'),
    el('button',{class:'danger',onclick:async()=>{ if(!confirm(`Delete “${r.name}” from your saved list? This cannot be undone.`)) return;
      await deleteSaved(r.id); if(S.savedId===r.id){ delete S.savedId; delete S.savedName; delete S.savedMark; save(); } savedUI(); }},'Delete'))));
  saveStatus();
}
function initSaved(){
  $('saveName').value=S.savedName||'';
  $('saveBtn').onclick=()=>savePlayAlong(false); $('saveCopy').onclick=()=>savePlayAlong(true);
  $('newBtn').onclick=()=>{ if(okToReplace()) replaceWith({},null,{savedId:undefined,savedName:undefined,savedMark:undefined}); };
  $('backupBtn').onclick=async()=>{ try{ const url=URL.createObjectURL(await toFile(nameNow(),S,workingSong));
    el('a',{href:url,download:cleanName(nameNow())+'.playalong'}).click(); setTimeout(()=>URL.revokeObjectURL(url),60000); }catch{ toast('Could not make the backup file.'); } };
  $('restoreBtn').onclick=()=>$('restoreFile').click();
  $('restoreFile').onchange=async e=>{ const file=e.target.files[0]; e.target.value=''; if(!file) return;
    let got; try{ got=await fromFile(file); buildTimeline(got.data.project); }catch{ return toast('That is not a play-along backup file, or it is damaged.'); }
    if(okToReplace()) replaceWith(got.data,got.song,{savedId:undefined,savedName:got.name,savedMark:undefined}); };
  savedUI(); restoreSong();
}

/* ---------- drawing ---------- */
const videoColors=()=>({...S.video,icons:iconSet(S.icons,typeOf(S,'words'))});
function snapshot(){ return {project:structuredClone(S.project),tl:buildTimeline(S.project),colors:videoColors(),show:{...S.show},art:artList(S.art),type:videoType(S)}; }
const screen=$('screen'), sctx=screen.getContext('2d',{alpha:false});
let lastSeg=-2,lastKey='';
function paint(){
  const t=player.visualPosition(), p=S.project, idle=player.status==='stopped'&&player.pos===0;
  drawFrame(sctx,{project:p,tl,time:t,colors:videoColors(),show:S.show,art:artList(S.art),type:videoType(S),focusSeg:idle?segIndexFor(selected):null,awaiting:player.status==='awaiting'});
  const end=player.end(); $('clock').textContent=`${fmt(t)} / ${fmt(end)}`; $('ms').textContent=Math.round((player.status==='awaiting'?player.songClock():t)*1000).toLocaleString()+' ms';
  $('head').style.left=(end?100*t/end:0)+'%'; $('done').style.width=$('head').style.left;
  $('timeline').setAttribute('aria-valuenow',t.toFixed(1)); $('timeline').setAttribute('aria-valuemax',end.toFixed(1)); $('timeline').setAttribute('aria-valuetext',fmt(t));
  if(player.status==='playing'){
    const si=segAt(tl,t), ev=eventAt(tl,t), key=si+':'+(ev?ev.slot+'.'+ev.note:'');
    if(tl.segs[si].pattern!==selected){ selected=tl.segs[si].pattern; refresh(); }
    else if(key!==lastKey) drawBoard(ev&&ev.seg===si?ev:null,tl.segs[si].bar||0);
    lastKey=key;
  }
}
function canvasGlyph(type,w,h,note,colors){
  const cv=el('canvas',{width:w*2,height:h*2,style:`width:100%;max-width:${w}px;height:auto`,'aria-hidden':'true'}); const c=cv.getContext('2d'); c.scale(2,2);
  glyph(c,type,0,0,w,h,note,colors); return cv;
}
const editColors=()=>({ink:S.site.ink,highlight:S.site.select,restLine:S.site.muted,icons:iconSet(S.icons,typeOf(S,'words'))});
// Elements are only rebuilt when their content changes, so a click is never lost to a redraw
// (for example when leaving a number box triggers an update just as you press a button).
const stamps=new Map();
const stale=(node,key)=>{ if(stamps.get(node)===key) return false; stamps.set(node,key); return true; };
function drawPalette(){
  const box=$('palette'), c=cur(), locked=player.status==='playing'||!!c.blank||isPause(kindOf(c));
  if(!box.children.length) for(const [type,s] of Object.entries(SYMBOLS)){
    box.append(el('button',{class:'sym','data-type':type,onclick:()=>{ if(slotSel!==null) return place(slotSel%100,type,Math.floor(slotSel/100)); armed=armed===type?null:type; refresh(); }},
      el('canvas',{width:140,height:152,style:'width:100%;max-width:70px;height:auto','aria-hidden':'true'}), el('span',{},s.label), el('small',{},s.units===8?'2 beats':s.units===2?'½ beat':s.units===1?'¼ beat':'1 beat')));
  }
  const colors=editColors(), pictureNames={quarter:'1 sound',eighths:'2 sounds',sixteenths:'4 sounds',half:'Long sound',quarterRest:'Quiet beat',halfRest:'2 quiet beats',eighth:'Short sound',eighthRest:'Short quiet',sixteenth:'Tiny sound',sixteenthRest:'Tiny quiet'};
  for(const b of box.children){
    const type=b.dataset.type, s=SYMBOLS[type];
    b.hidden=!!s.pickupOnly&&!isPickSel();
    b.querySelector('span').textContent=colors.icons?pictureNames[type]:s.label;
    b.disabled=locked||(isPickSel()&&s.units>unitsNow());
    b.setAttribute('aria-pressed',String(armed===type));
    const cv=b.firstChild;
    if(stale(cv,JSON.stringify(colors))){ const g=cv.getContext('2d'); g.setTransform(2,0,0,2,0,0); g.clearRect(0,0,70,76); glyph(g,type,0,0,70,76,null,colors); }
  }
}
function drawBoard(ev,playBar=0){
  const c=cur(), board=$('measure'), locked=player.status==='playing', bars=barCount();
  if(!stale(board,JSON.stringify([selected,c.id,c.seconds,c.units,c.slots,c.slots2,c.dynamic,c.dynamic2,bars,c.blank,S.project.dynamicsOn,slotSel,locked,ev&&[ev.slot,ev.note],playBar,editColors()]))) return;
  board.replaceChildren();
  if(kindOf(c)==='dance'){ board.append(el('p',{class:'blank'},`Dance break for ${c.seconds} s — the song plays on while students dance.`)); return; }
  if(kindOf(c)==='wait'){ board.append(el('p',{class:'blank'},`Waiting ${c.seconds} s — the song plays on while students get ready.`)); return; }
  if(c.blank){ board.append(el('p',{class:'blank'},`Blank ${bars*4}-beat slide — students wait with no notes or rests.`)); return; }
  const total=isPickSel()?unitsNow():16;
  for(let bar=0;bar<bars;bar++){
    const line=selected<0?c:lineOf(c,bar), row=el('div',{class:'bar'});
    line.slots.forEach((type,i)=>{
      const act=ev&&playBar===bar&&ev.slot===i, one=SYMBOLS[type].notes===1, id=bar*100+i;
      row.append(el('button',{class:'slot'+((act&&one)||slotSel===id?' on':''),style:`flex:${SYMBOLS[type].units} 1 0`,disabled:locked,
        'aria-label':(bars===2?`Measure ${bar+1}, `:'')+`position ${i+1}: ${SYMBOLS[type].label}${S.icons.on?' (shown as pictures)':''}`,
        onclick:()=>{ if(armed) return place(i,armed,bar); slotSel=slotSel===id?null:id; dynBar=bar; refresh(); }},
        canvasGlyph(type,total<8&&line.slots.length<3?110:120,bars===2?110:140,act&&!one?ev.note:null,editColors())));
    });
    if(bars===2) board.append(el('p',{class:'barLabel'},(S.project.dynamicsOn&&line.dynamic)||''));
    board.append(row);
  }
}
function refresh(){
  const p=S.project, playing=player.status==='playing', awaiting=player.status==='awaiting';
  if(selected<0&&!p.pickup.on) selected=0;
  if(selected>=p.patterns.length) selected=p.patterns.length-1;
  const c=cur(), isStart=selected<0, kind=isStart?'startPickup':kindOf(c), isPick=isPickSel(), many=p.patterns.filter(isMeasure).length;
  if(armed&&(c.blank||isPause(kind)||(!isPick&&SYMBOLS[armed].pickupOnly)||(isPick&&SYMBOLS[armed].units>c.units))) armed=null;
  drawPalette(); drawBoard(null);
  $('boardTitle').textContent=isStart?'Pickup (before measure 1)':kind==='wait'?'Wait':kind==='dance'?'Dance break':kind==='pickup'?'Pickup (mid-song)':c.blank?`Blank slide · ${measureNo(p.patterns,selected)} of ${many}`:`Rhythm ${measureNo(p.patterns,selected)} of ${many}`;
  $('boardDyn').textContent=(p.dynamicsOn&&c.dynamic)||''; $('boardDyn').hidden=!p.dynamicsOn||isPause(kind)||barCount()===2;
  $('lengthRow').hidden=isStart||!isMeasure(c);
  [1,2].forEach(n=>{ $('bars'+n).setAttribute('aria-pressed',String(barCount()===n)); $('bars'+n).disabled=playing; });
  $('dynTarget').hidden=barCount()!==2;
  [0,1].forEach(b=>$('dynBar'+b).setAttribute('aria-pressed',String(curBar()===b)));
  $('ticksOn').checked=p.ticksOn!==false;
  $('dynOn').checked=p.dynamicsOn; $('dynBody').hidden=!p.dynamicsOn;
  $('boardHint').textContent=playing?'Pause to edit.':c.blank||isPause(kind)?'':armed?`${SYMBOLS[armed].label} selected — tap a position to place it.`:slotSel!==null?`Position ${slotSel%100+1} selected — tap a rhythm above.`:'Tap a rhythm, then tap a position. Or tap a position first.';
  // chips
  const chips=$('chips');
  if(stale(chips,JSON.stringify([selected,p.pickup.on,p.patterns.map(x=>[x.id,x.repeats,x.blank,x.seconds,x.bpm,x.bars])]))){ chips.replaceChildren();
  if(p.pickup.on) chips.append(el('button',{class:'chip pick','aria-pressed':String(isPick),onclick:()=>select(-1)},'Pickup'));
  p.patterns.forEach((pt,i)=>chips.append(el('button',{class:'chip','aria-pressed':String(i===selected),draggable:true,
    ondragstart:e=>{e.dataTransfer.setData('text/plain',String(i));}, ondragover:e=>e.preventDefault(),
    ondrop:e=>{e.preventDefault(); const f=Number(e.dataTransfer.getData('text/plain')); if(Number.isInteger(f)) move(f,i);},
    onclick:()=>select(i)},kindOf(pt)==='wait'?`Wait ${pt.seconds}s`:kindOf(pt)==='dance'?`Dance ${pt.seconds}s`:kindOf(pt)==='pickup'?'Pickup':pt.blank?`Blank ${barsOf(pt)*4}-Beat`:`Rhythm ${measureNo(p.patterns,i)}`,
    isMeasure(pt)?el('b',{},'×'+pt.repeats):'', barsOf(pt)===2&&!pt.blank?el('b',{},'8 beats'):'', i>0&&pt.bpm?el('b',{},`→ ${pt.bpm} BPM`):''))); }
  // settings for the selected item
  $('patternSettings').hidden=isStart;
  if(!isStart){
    $('repeatGroup').hidden=!isMeasure(c); $('waitGroup').hidden=!isPause(kind); $('waitLabel').textContent=kind==='dance'?'Dance for':'Wait for'; $('midPickGroup').hidden=kind!=='pickup';
    if(document.activeElement!==$('repeats')) $('repeats').value=c.repeats;
    if(isPause(kind)&&document.activeElement!==$('waitSec')) $('waitSec').value=c.seconds;
    if(kind==='pickup'){ const size=c.units%4===0?4:c.units%2===0?2:1; if(document.activeElement!==$('midCount')) $('midCount').value=c.units/size; $('midSize').value=size; $('midCount').max=Math.floor(15/size); $('midInfo').textContent=`Starts on ${startsOn(c.units)}.`; }
    for(const id of ['up','down','del','repeats','waitSec','midCount','midSize','tempoOn','tempoBpm']) $(id).disabled=playing;
    $('up').disabled=playing||selected===0; $('down').disabled=playing||selected>=p.patterns.length-1;
    $('del').disabled=playing||p.patterns.length<2||(isMeasure(c)&&many<2);
  }
  $('tempoRow').hidden=isStart||selected===0;
  if(!isStart){ $('tempoOn').checked=!!c.bpm; $('tempoBpmGroup').hidden=!c.bpm; if(c.bpm&&document.activeElement!==$('tempoBpm')) $('tempoBpm').value=c.bpm; }
  for(const id of ['add','addBlank','addWait','addDance','addPickup','clearDyn']) $(id).disabled=playing;
  $('clearDyn').disabled=playing||!curDyn();
  document.querySelectorAll('[data-dyn]').forEach(b=>{ b.setAttribute('aria-pressed',String(curDyn()===b.dataset.dyn)); b.disabled=playing||c.blank||isPause(kind); });
  const beats=tl.segs.reduce((a,s)=>a+s.beats,0), end=player.end();
  $('total').textContent=`Activity total: ${beats} beats · ${end.toFixed(1)} s including a ${p.delay.toFixed(2)} s start delay.`;
  // pickup panel
  $('startFull').setAttribute('aria-pressed',String(!p.pickup.on)); $('startPick').setAttribute('aria-pressed',String(p.pickup.on));
  $('pickOpts').hidden=!p.pickup.on;
  $('pickInfo').textContent=p.pickup.on?`Pickup = ${p.pickup.units/4} beat${p.pickup.units===4?'':'s'}, starting on ${startsOn(p.pickup.units)}. Measure 1 begins at ${fmt(p.delay+p.pickup.units/4*60/p.bpm)} in the video.`:'';
  // tempo, timing
  if(document.activeElement!==$('bpm')) $('bpm').value=p.bpm; $('bpmRange').value=p.bpm; $('bpmBig').textContent=p.bpm;
  if(document.activeElement!==$('delay')) $('delay').value=p.delay.toFixed(2); $('delayRange').value=Math.min(60,p.delay); $('delayBig').textContent=p.delay.toFixed(2)+'s';
  $('modeAuto').setAttribute('aria-pressed',String(p.startMode==='automatic')); $('modeClick').setAttribute('aria-pressed',String(p.startMode==='click'));
  $('modeHint').textContent=p.startMode==='click'?'Press Play to start the song, then press Start on your cue. The start delay counts from that click.':'When you press Play the song starts at once; the rhythm waits for the start delay so the first note can land on the beat.';
  $('saveCue').hidden=cueTime===null;
  if(cueTime!==null) $('saveCue').textContent=`Use my last cue as the start delay (${(cueTime+p.delay).toFixed(2)} s)`;
  // song
  $('songName').textContent=songLabel?`Loaded: ${songLabel}`:p.ticksOn===false?'No song yet, and ticks are off, so there is no sound.':'No song yet. Without one you hear (and export) only the ticks.';
  $('uploadBtn').textContent=songLabel?'Replace MP3':'Upload MP3';
  $('previewSong').disabled=$('pausePreview').disabled=!player.song||playing||awaiting;
  // transport
  $('play').textContent=playing?'❚❚ Pause':awaiting?(player.cuePaused?'▶ Resume song':'❚❚ Pause song'):'▶ Play';
  $('go').hidden=!awaiting;
  $('fromHere').disabled=!!abort||player.position()<=0; $('fromStart').disabled=!!abort;
  // timeline blocks
  const bar=$('segs'); bar.replaceChildren();
  if(p.delay>0) bar.append(el('i',{class:'intro',style:`flex:${p.delay} 0 0`,title:'Start delay'}));
  tl.segs.forEach(s=>bar.append(el('i',{class:s.kind==='pickup'?'pu':s.kind==='wait'?'intro':s.kind==='dance'?'dance':(s.pattern%2?'odd':''),style:`flex:${s.dur} 0 0`,
    title:(s.kind==='pickup'?'Pickup':s.kind==='wait'?'Wait':s.kind==='dance'?'Dance break':`Measure ${s.number}`)+` · ${s.bpm} BPM`},s.kind==='measure'&&(tl.segs.length<=24||s.repeat===0)?String(s.number):'')));
  paint();
}

/* ---------- colors ---------- */
function applySite(){
  const r=document.documentElement.style;
  for(const [k,v] of Object.entries(S.site)) r.setProperty('--'+k,v);
  r.setProperty('--pagefill',S.gradient?`linear-gradient(160deg,${S.site.page} 0%,${S.site.page2} 45%,${S.site.page3} 100%)`:S.site.page);
}
function colorRows(box,fields,key){
  box.replaceChildren();
  for(const [group,list] of Object.entries(fields)){
    const g=el('details',{open:group===Object.keys(fields)[0]},el('summary',{},group));
    for(const [k,label] of list){
      const pick=el('input',{type:'color',id:`${key}-${k}`,value:S[key][k],'aria-label':label});
      const hex=el('input',{type:'text',class:'hex',value:S[key][k],maxLength:7,spellcheck:false,'aria-label':label+' hex code'});
      const set=v=>{ S[key][k]=v; pick.value=v; hex.value=v; if(key==='site') applySite(); save(); refresh(); };
      pick.oninput=()=>set(pick.value);
      hex.onchange=()=>{ let v=hex.value.trim(); if(!v.startsWith('#')) v='#'+v; /^#[0-9a-f]{6}$/i.test(v)?set(v.toLowerCase()):hex.value=S[key][k]; };
      g.append(el('div',{class:'crow'},el('label',{for:pick.id},label),pick,hex));
    }
    box.append(g);
  }
}
function buildColorUI(){
  colorRows($('siteColors'),SITE_FIELDS,'site'); colorRows($('videoColors'),VIDEO_FIELDS,'video');
  for(const [box,presets,key] of [[$('sitePresets'),SITE_PRESETS,'site'],[$('videoPresets'),VIDEO_PRESETS,'video']]){
    box.replaceChildren(...Object.entries(presets).map(([name,v])=>el('button',{class:'btn',onclick:()=>{ S[key]={...v}; if(key==='site'){S.gradient=true;$('gradient').checked=true;applySite();} save(); buildColorUI(); refresh(); }},name==='Original'?'Reset to original':name)));
  }
}

/* ---------- fonts and text sizes ---------- */
let pickFor=null, part='all'; // which font a chosen file belongs to; which text area is being edited
const chosenParts=()=>part==='all'?PARTS:PARTS.filter(p=>p.key===part);
const current=()=>typeOf(S,part==='all'?'title':part);
function setType(change){
  for(const p of chosenParts()){ const key=p.where==='site'?'siteType':'type'; S[key]={...S[key],[p.key]:{...S[key]?.[p.key],...change}}; }
  save(); applyFont(); paint();
}
function applyFont(){
  const r=document.documentElement.style;
  for(const [key,name] of [['siteTitle','title'],['siteHeadings','head'],['siteText','body']]){
    const t=typeOf(S,key); r.setProperty('--'+name+'font',familyFor(t.font)); r.setProperty('--'+name+'scale',t.size/100);
    if(name!=='body') r.setProperty('--'+name+'weight',weightFor(t.font));
  }
}
const loadFonts=()=>Promise.all([...new Set(PARTS.map(p=>typeOf(S,p.key).font))].map(id=>document.fonts.load(`${weightFor(id)} 44px ${familyFor(id)}`).catch(()=>{})));
const usable=f=>!f.upload||uploaded.has(f.id);
function chooseFont(id){ setType({font:id}); fontUI(); loadFonts().then(paint); }
const askFile=id=>{ pickFor=id; $('fontFile').click(); };
function sizeUI(){
  const ps=chosenParts(), slider=$('textSize');
  slider.min=Math.max(...ps.map(p=>p.min)); slider.max=Math.min(...ps.map(p=>p.max)); slider.value=current().size;
  $('textSizeText').textContent=slider.value+'%';
}
function fontUI(){
  const now=fontById(current().font), btn=$('fontBtn'), list=$('fontList');
  const mixed=part==='all'&&new Set(PARTS.map(p=>typeOf(S,p.key).font)).size>1;
  btn.textContent=(mixed?'Mixed fonts: pick one for all':now.label)+' ▾';
  btn.style.fontFamily=familyFor(!mixed&&usable(now)?now.id:'glacial'); btn.style.fontWeight=mixed?700:weightFor(now.id);
  const missing=[...new Set(PARTS.map(p=>fontById(typeOf(S,p.key).font)).filter(f=>!usable(f)).map(f=>f.label))];
  $('fontNote').textContent=missing.length?`${missing.join(', ')} needs its font file on this computer. Glacial Indifference is showing for now.`:'';
  let group=''; list.replaceChildren();
  for(const f of FONTS){
    if(f.group!==group) list.append(el('p',{class:'eyebrow'},group=f.group));
    const has=uploaded.has(f.id), ok=usable(f), note=f.upload?(has?'Your file: '+uploaded.get(f.id).name:'Not included: click to add your licensed font file'):has?'Your file: '+uploaded.get(f.id).name:'';
    const sample=el('span',{class:'fname',style:`font-family:${familyFor(ok?f.id:'glacial')};font-weight:${weightFor(f.id)}`},f.label);
    const row=el('div',{class:'frow'},el('button',{class:'fpick','data-font':f.id,'aria-pressed':String(!mixed&&f.id===now.id),
      onclick:()=>{ if(!ok) return askFile(f.id); chooseFont(f.id); list.hidden=true; btn.setAttribute('aria-expanded','false'); }},
      sample, ok?el('span',{class:'fsample',style:sample.getAttribute('style')},'Clap along! 1 2 3 4'):'', note?el('small',{},note):''));
    if(has) row.append(el('button',{onclick:()=>removeFont(f.id).then(()=>{ fontUI(); applyFont(); paint(); })},'Remove file'));
    else if(f.optionalUpload) row.append(el('button',{title:'Use your own licensed Cooper Black file',onclick:()=>askFile(f.id)},'Add file'));
    list.append(row);
  }
}
function initFonts(){
  const group=(label,where)=>el('optgroup',{label},...PARTS.filter(p=>p.where===where).map(p=>el('option',{value:p.key},p.label)));
  $('fontPart').append(el('option',{value:'all'},'All parts'),group('In the video','video'),group('On this website','site'));
  $('fontPart').onchange=e=>{ part=e.target.value; fontUI(); sizeUI(); };
  $('textSize').oninput=e=>{ setType({size:Number(e.target.value)}); $('textSizeText').textContent=e.target.value+'%'; };
  $('fontReset').onclick=()=>{ for(const p of chosenParts()){ const key=p.where==='site'?'siteType':'type'; S[key]={...S[key],[p.key]:{font:'glacial',size:100}}; } save(); applyFont(); fontUI(); sizeUI(); paint(); };
  $('fontBtn').onclick=()=>{ const l=$('fontList'); l.hidden=!l.hidden; $('fontBtn').setAttribute('aria-expanded',String(!l.hidden)); };
  $('fontFile').onchange=async e=>{ const file=e.target.files[0]; e.target.value=''; if(!file||!pickFor) return;
    try{ const kept=await addFont(pickFor,file); chooseFont(pickFor); if(!kept) toast('The font works now, but this browser could not save it for next time.'); }
    catch{ toast('That file is not a font this browser can read. Use a .ttf, .otf, .woff or .woff2 file.'); } };
  applyFont(); fontUI(); sizeUI();
  restoreFonts().then(()=>{ applyFont(); fontUI(); return loadFonts(); }).then(paint);
}

/* ---------- pictures instead of notes ---------- */
function initPictures(){
  let slot='main';
  const ui=()=>{
    const on=!!S.icons.on;
    $('showWords').checked=!!S.icons.showWords;
    $('useNotes').setAttribute('aria-pressed',String(!on)); $('usePics').setAttribute('aria-pressed',String(on)); $('picBox').hidden=!on;
    $('picSlots').replaceChildren(...PIC_SLOTS.map(([key,label])=>{ const src=S.icons.pics[key];
      return el('div',{class:'saved'},el('span',{class:'thumb'},src?el('img',{src,alt:''}):''),el('span',{},el('b',{},label),
        el('small',{},src?'Your picture':key==='main'?'Hearts until you add one':key==='rest'?'Empty circle until you add one':'Uses the main picture')),
        el('button',{class:'upload','data-slot':key,onclick:()=>{ slot=key; $('picFile').click(); }},'Upload'),
        src?el('button',{onclick:()=>set(key,null)},'Remove'):'',
        S.icons.showWords?el('input',{type:'text',class:'word','data-word':key,maxLength:24,value:S.icons.words?.[key]||'','aria-label':'Word for '+label,
          placeholder:{main:'Word, e.g. pear',eighths:'Word, e.g. ap-ple',sixteenths:'Word, e.g. wa-ter-mel-on',rest:'Word, e.g. shh'}[key]||'Word',
          oninput:e=>{ S.icons={...S.icons,words:{...S.icons.words,[key]:e.target.value}}; save(); refresh(); }}):'',
        key==='eighths'?el('div',{class:'row two'},el('b',{},'Show this 2-sound beat as:'),
          ...[[true,'twoOne','1 picture'],[false,'twoTwo','2 pictures']].map(([one,id,text])=>el('button',{class:'toggle',id,'aria-pressed':String(!!S.icons.oneForTwo===one),onclick:()=>option({oneForTwo:one})},text))):''); }));
  };
  const set=(key,src)=>{ const pics={...S.icons.pics}; if(src) pics[key]=src; else delete pics[key]; S.icons={...S.icons,pics,...(key==='eighths'&&src?{oneForTwo:true}:{})}; save(); ui(); refresh(); };
  const option=change=>{ S.icons={...S.icons,...change}; save(); ui(); refresh(); };
  const mode=on=>{ S.icons={...S.icons,on}; save(); ui(); refresh(); };
  $('showWords').onchange=e=>option({showWords:e.target.checked});
  $('useNotes').onclick=()=>mode(false); $('usePics').onclick=()=>mode(true);
  $('picStickers').append(...Object.entries(STICKERS).map(([name,src])=>el('button',{class:'sticker',title:name,'aria-label':'Use '+name+' as the main picture',onclick:()=>set('main',src)},el('img',{src,alt:''}))));
  $('picFile').onchange=async e=>{ const f=e.target.files[0]; e.target.value=''; if(!f) return; try{ set(slot,await readImage(f)); }catch{ toast('Could not read that picture. Try a PNG or JPG.'); } };
  whenLoaded(()=>refresh()); ui();
}

/* ---------- export ---------- */
const cleanName=s=>(s.replace(/\.(mp4|webm)$/i,'').replace(/[\\/:*?"<>|\u0000-\u001f]+/g,'-').replace(/^[.\s-]+|[.\s]+$/g,'').slice(0,100))||'rhythm-play-along';
async function doExport(fromPlayhead){
  if(abort) return;
  const from=fromPlayhead?player.position():0;
  if(player.status==='playing') player.pause();
  abort=new AbortController(); $('progressBox').hidden=false; $('result').hidden=true; $('cancel').hidden=false; refresh();
  try{
    await document.fonts.load(`700 20px "Glacial Indifference"`);
    await loadFonts();
    await Promise.all([...artList(S.art).map(a=>a.img),...(iconSet(S.icons)?.images||[])].map(img=>img.decode().catch(()=>{})));
    const r=await exportVideo({snapshot:snapshot(),song:player.song,volume:S.volume,from,height:S.height,signal:abort.signal,
      onProgress:(f,msg)=>{ $('pbar').value=f; $('pmsg').textContent=`${msg} (${Math.round(f*100)}%)`; }});
    if(lastUrl) URL.revokeObjectURL(lastUrl); lastUrl=URL.createObjectURL(r.blob);
    const link=$('download'); link.href=lastUrl; link.dataset.ext=r.ext; nameLink(); $('resultVideo').src=lastUrl; $('result').hidden=false;
    $('resultNote').textContent=(from>0?`Starts at ${fmt(from)}. `:'')+`${(r.blob.size/1048576).toFixed(1)} MB ${r.ext.toUpperCase()}.`+(r.ext==='webm'?' This browser cannot make MP4, so this is a WebM file. Use Chrome or Edge for MP4.':'');
  }catch(e){ $('progressBox').hidden=true; toast(e.message||'Export failed.'); }
  abort=null; $('cancel').hidden=true; refresh();
}
function nameLink(){ const a=$('download'); const n=cleanName($('filename').value)+'.'+(a.dataset.ext||'mp4'); a.download=n; a.textContent='⬇ Download '+n; }

/* ---------- wiring ---------- */
function init(){
  applySite(); buildColorUI(); initFonts(); initSaved(); initPictures();
  const tabs=[...document.querySelectorAll('[role=tab]')];
  tabs.forEach(t=>t.onclick=()=>{ tabs.forEach(x=>{ x.setAttribute('aria-selected',String(x===t)); $(x.getAttribute('aria-controls')).hidden=x!==t; }); });
  $('dynamics').append(...DYNAMICS.map(([v,name])=>el('button',{class:'dyn','data-dyn':v,title:name,onclick:()=>setDynamic(v)},el('em',{},v),el('span',{},name))));
  $('clearDyn').onclick=()=>setDynamic(null);
  [1,2].forEach(n=>$('bars'+n).onclick=()=>setBars(n));
  [0,1].forEach(b=>$('dynBar'+b).onclick=()=>{ dynBar=b; refresh(); });
  $('add').onclick=()=>{ S.project.patterns.push(newPattern()); selected=S.project.patterns.length-1; changed(); select(selected); };
  $('addBlank').onclick=()=>{ S.project.patterns.push(blankPattern()); selected=S.project.patterns.length-1; armed=null; changed(); select(selected); };
  $('repeats').onchange=e=>{ cur().repeats=clamp(Math.round(Number(e.target.value))||1,1,99); changed(); };
  $('up').onclick=()=>move(selected,selected-1); $('down').onclick=()=>move(selected,selected+1);
  $('del').onclick=()=>{ const a=S.project.patterns; if(a.length<2||(isMeasure(cur())&&a.filter(isMeasure).length<2)) return; S.project.patterns.splice(selected,1); selected=Math.max(0,selected-1); changed(); };
  // waits, mid-song pickups, tempo changes
  $('addWait').onclick=()=>insertAfter(waitItem()); $('addDance').onclick=()=>insertAfter(danceItem()); $('addPickup').onclick=()=>insertAfter(pickupItem());
  $('waitSec').onchange=e=>retimed(()=>cur().seconds=clamp(Math.round((Number(e.target.value)||2)*20)/20,.05,600));
  const midLen=()=>{ const size=Number($('midSize').value), n=clamp(Math.round(Number($('midCount').value))||1,1,Math.floor(15/size)); $('midCount').value=n;
    player.stop(); const c=cur(); c.units=n*size; c.slots=resizePickup(c.slots,c.units); changed(); };
  $('midCount').onchange=$('midSize').onchange=midLen;
  $('tempoOn').onchange=e=>retimed(()=>{ const i=selected; if(e.target.checked){ const s=tl.segs.find(x=>x.pattern===i); cur().bpm=s?s.bpm:S.project.bpm; } else delete cur().bpm; });
  $('tempoBpm').onchange=e=>retimed(()=>cur().bpm=clamp(Math.round(Number(e.target.value))||S.project.bpm,40,240));
  $('ticksOn').onchange=e=>{ S.project.ticksOn=e.target.checked; changed(); if(player.status==='playing') player.reschedule(player.position()); };
  $('dynOn').onchange=e=>{ S.project.dynamicsOn=e.target.checked; changed(); if(player.status==='playing') player.reschedule(player.position()); };
  // clipart
  let corner='tr';
  const artUI=()=>{ const a=S.art[corner];
    $('corners').querySelectorAll('button').forEach(b=>{ b.setAttribute('aria-pressed',String(b.dataset.corner===corner)); b.classList.toggle('filled',!!S.art[b.dataset.corner]); });
    $('artSize').disabled=$('artRemove').disabled=!a; $('artSize').max=corner[0]==='t'?180:130; $('artSize').value=a?a.size:$('artSize').max; };
  const setArt=src=>{ S.art[corner]={src,size:S.art[corner]?.size??(corner[0]==='t'?150:120)}; save(); artUI(); paint(); };
  $('corners').append(...Object.entries(CORNERS).map(([k,name])=>el('button',{class:'toggle','data-corner':k,onclick:()=>{corner=k; artUI();}},name)));
  $('stickers').append(...Object.entries(STICKERS).map(([name,src])=>el('button',{class:'sticker',title:name,'aria-label':'Add '+name,onclick:()=>setArt(src)},el('img',{src,alt:''}))));
  $('artUpload').onclick=()=>$('artFile').click();
  $('artFile').onchange=async e=>{ const f=e.target.files[0]; e.target.value=''; if(!f) return; try{ setArt(await readImage(f)); }catch{ toast('Could not read that picture. Try a PNG or JPG.'); } };
  $('artSize').oninput=e=>{ if(!S.art[corner]) return; S.art[corner].size=Number(e.target.value); save(); paint(); };
  $('artRemove').onclick=()=>{ S.art[corner]=null; save(); artUI(); paint(); };
  artUI();
  // pickup
  const pk=()=>S.project.pickup;
  const UNIT={4:'quarter',2:'eighth',1:'sixteenth'};
  const syncPickInputs=()=>{ const u=pk().units, size=u%4===0?4:u%2===0?2:1; $('pickSize').value=size; $('pickCount').value=u/size; $('pickCount').max=Math.floor(15/size); };
  const setUnits=()=>{ const size=Number($('pickSize').value), n=clamp(Math.round(Number($('pickCount').value))||1,1,Math.floor(15/size));
    $('pickCount').value=n; $('pickCount').max=Math.floor(15/size); player.stop(); pk().units=n*size; pk().slots=resizePickup(pk().slots,pk().units); changed(); };
  $('pickCount').onchange=$('pickSize').onchange=setUnits; syncPickInputs();
  $('startFull').onclick=()=>{ player.stop(); pk().on=false; selected=0; changed(); };
  $('startPick').onclick=()=>{ player.stop(); pk().on=true; selected=-1; changed(); };
  // tempo & delay
  $('bpm').onchange=e=>setBpm(Number(e.target.value)); $('bpmRange').oninput=e=>setBpm(Number(e.target.value));
  document.querySelectorAll('[data-bpm]').forEach(b=>b.onclick=()=>setBpm(S.project.bpm+Number(b.dataset.bpm)));
  $('delay').onchange=e=>setDelay(Number(e.target.value)); $('delayRange').oninput=e=>setDelay(Number(e.target.value));
  document.querySelectorAll('[data-delay]').forEach(b=>b.onclick=()=>setDelay(S.project.delay+Number(b.dataset.delay)));
  document.querySelectorAll('[data-setdelay]').forEach(b=>b.onclick=()=>setDelay(Number(b.dataset.setdelay)));
  $('modeAuto').onclick=()=>{ player.stop(); S.project.startMode='automatic'; changed(); };
  $('modeClick').onclick=()=>{ player.stop(); S.project.startMode='click'; changed(); };
  $('saveCue').onclick=()=>{ const d=cueTime+S.project.delay; cueTime=null; player.stop(); S.project.startMode='automatic'; S.project.delay=clamp(Math.round(d*20)/20,0,600); changed(); };
  // song
  $('uploadBtn').onclick=()=>$('file').click(); $('file').onchange=e=>loadSong(e.target.files[0]);
  $('demo').onclick=demoSong;
  $('previewSong').onclick=()=>player.previewSong().then(refresh); $('pausePreview').onclick=()=>player.pausePreview();
  $('volume').value=Math.round(S.volume*100); $('volText').textContent=$('volume').value+'%';
  $('volume').oninput=e=>{ S.volume=e.target.value/100; player.setVolume(S.volume); $('volText').textContent=e.target.value+'%'; save(); };
  // video content
  $('title').value=S.project.title; $('title').oninput=e=>{ S.project.title=e.target.value; save(); paint(); };
  document.querySelectorAll('[data-show]').forEach(b=>{ b.checked=S.show[b.dataset.show]; b.onchange=()=>{ S.show[b.dataset.show]=b.checked; save(); paint(); }; });
  $('gradient').checked=S.gradient; $('gradient').onchange=e=>{ S.gradient=e.target.checked; applySite(); save(); };
  // export
  $('filename').value=S.filename; $('filename').oninput=e=>{ S.filename=e.target.value; save(); nameLink(); };
  $('quality').value=S.height; $('quality').onchange=e=>{ S.height=Number(e.target.value); save(); };
  $('fromStart').onclick=()=>doExport(false); $('fromHere').onclick=()=>doExport(true); $('cancel').onclick=()=>abort?.abort();
  $('resetAll').onclick=()=>{ if(!confirm('Reset rhythms, settings and all colors on screen to the originals? Your saved play-alongs are kept.')) return; try{localStorage.removeItem(STORE);}catch{} setSong(null).catch(()=>{}).then(()=>location.reload()); };
  // transport + timeline
  $('play').onclick=playPause; $('go').onclick=startRhythm; $('stop').onclick=stop; $('reset').onclick=stop;
  $('restart').onclick=async()=>{ player.stop(); await playPause(); };
  $('prevM').onclick=()=>jumpMeasure(-1); $('nextM').onclick=()=>jumpMeasure(1);
  screen.onclick=playPause;
  const bar=$('timeline'); let drag=false, resume=false;
  const at=e=>{ const r=bar.getBoundingClientRect(); return clamp((e.clientX-r.left)/r.width,0,1)*player.end(); };
  bar.onpointerdown=async e=>{ drag=true; bar.setPointerCapture(e.pointerId); resume=player.status==='playing'; if(resume) player.pause(); await seek(at(e)); };
  bar.onpointermove=e=>{ if(drag) seek(at(e)); };
  bar.onpointerup=bar.onpointercancel=async()=>{ if(!drag) return; drag=false; if(resume&&player.pos<player.end()){ await player.play(); refresh(); } };
  document.addEventListener('keydown',e=>{
    if(e.target.closest('input,select,textarea,summary')||e.ctrlKey||e.metaKey||e.altKey) return;
    if(e.code==='Space'){ if(e.target.closest('button,a')) return; e.preventDefault(); playPause(); }
    else if(e.key==='ArrowLeft'){ e.preventDefault(); seek(player.position()-(e.shiftKey?5:1)); }
    else if(e.key==='ArrowRight'){ e.preventDefault(); seek(player.position()+(e.shiftKey?5:1)); }
    else if(e.key==='Home'&&e.target===bar){ e.preventDefault(); seek(0); }
  });
  const loop=()=>{ paint(); requestAnimationFrame(loop); };
  refresh(); document.fonts.load(`700 20px "Glacial Indifference"`).then(()=>{ refresh(); requestAnimationFrame(loop); });
  window.__rpa={S,player,get tl(){return tl;}};
}
init();
