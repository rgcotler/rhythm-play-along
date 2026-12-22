import {gainFor} from './core.js';
export function makeTap(ctx){ // the original percussive tap
  const sr=ctx.sampleRate,n=Math.floor(.07*sr),b=ctx.createBuffer(1,n,sr),d=b.getChannelData(0); let lp=0,seed=7;
  const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  for(let i=0;i<n;i++){ const t=i/sr,w=2*rnd()-1; lp=.55*lp+.45*w; d[i]=(.85*lp*Math.exp(-70*t)+.4*(t<.002?.6*w:0)*Math.exp(-200*t))*.9; }
  return b;
}
export function makeDemo(ctx){ // 4 bars at 100 BPM
  const sr=ctx.sampleRate, beat=.6, n=Math.round(16*beat*sr), b=ctx.createBuffer(1,n,sr), d=b.getChannelData(0);
  const add=(at,len,f)=>{ const s=Math.round(at*sr); for(let i=0;i<len*sr&&s+i<n;i++) d[s+i]+=f(i/sr); };
  let seed=3; const rnd=()=>2*((seed=(seed*48271)%2147483647)/2147483647)-1;
  const roots=[130.81,98,110,87.31];
  for(let i=0;i<16;i++){ const at=i*beat;
    if(i%2===0) add(at,.25,t=>.6*Math.sin(2*Math.PI*(50*t+4*(1-Math.exp(-25*t))))*Math.exp(-14*t));
    else add(at,.18,t=>.22*rnd()*Math.exp(-22*t));
    add(at,.04,t=>.08*rnd()*Math.exp(-90*t)); add(at+beat/2,.04,t=>.06*rnd()*Math.exp(-90*t));
    const f=roots[Math.floor(i/4)]; add(at,.5,t=>.16*Math.sin(2*Math.PI*f*t)*Math.exp(-3*t)*Math.min(1,t*200));
  }
  return b;
}
/* One clock (the AudioContext) drives song, taps and picture, so jumping anywhere stays in sync.
   "position" is seconds in the video; the song is heard at position + songOffset. */
export class Player{
  constructor(get,onEnd){ this.get=get; this.onEnd=onEnd; this.status='stopped'; this.pos=0; this.songOffset=0; this.cueOffset=0; this.song=null; this.nodes=[]; this.volume=.8; this.ctx=null; }
  ensure(){ if(!this.ctx){ this.ctx=new AudioContext(); this.songGain=this.ctx.createGain(); this.songGain.connect(this.ctx.destination); this.tap=makeTap(this.ctx); } this.songGain.gain.value=this.volume; return this.ctx.state==='suspended'?this.ctx.resume():Promise.resolve(); }
  ensureDecoder(){ this.ensure().catch(()=>{}); } // resume() may stay pending until the first click; decoding works without it
  setVolume(v){ this.volume=v; if(this.songGain) this.songGain.gain.value=v; }
  end(){ return this.get().tl.end; }
  songSource(at,offset){ if(!this.song) return; const s=this.ctx.createBufferSource(); s.buffer=this.song; s.loop=true; s.connect(this.songGain); s.start(at,((offset%this.song.duration)+this.song.duration)%this.song.duration); this.songNode=s; }
  stopSong(){ try{this.songNode?.stop();}catch{} this.songNode=null; }
  stopTaps(){ this.nodes.forEach(n=>{try{n.stop();}catch{}}); this.nodes=[]; }
  halt(){ clearInterval(this.timer); this.stopSong(); this.stopTaps(); this.previewing=false; }
  position(){ if(this.status!=='playing') return this.pos; return this.anchorPos+Math.max(0,this.ctx.currentTime-this.anchorCtx); }
  visualPosition(){ return this.status==='playing'?Math.max(this.anchorPos,this.position()-(this.ctx.outputLatency||0)):this.pos; }
  async play(){
    await this.ensure(); this.halt();
    if(this.pos>=this.end()-.01){ this.pos=0; this.songOffset=this.cueOffset; }
    this.anchorCtx=this.ctx.currentTime+.06; this.anchorPos=this.pos; this.status='playing';
    this.songSource(this.anchorCtx,this.pos+this.songOffset); this.reschedule(this.pos);
    this.timer=setInterval(()=>this.tick(),25); this.tick();
  }
  reschedule(from){ this.stopTaps(); this.from=from; }
  tick(){
    if(this.status!=='playing') return;
    const now=this.position(), {tl,project}=this.get();
    if(now>=this.end()){ this.halt(); this.status='stopped'; this.pos=this.end(); this.onEnd(); return; }
    const until=now+.3;
    for(const e of tl.events){ const t=e.time; if(project.ticksOn===false||!e.sounds||t<this.from-1e-6||t>=until) continue;
      const s=this.ctx.createBufferSource(),g=this.ctx.createGain(); s.buffer=this.tap; g.gain.value=gainFor(e.dynamic); s.connect(g); g.connect(this.ctx.destination); s.start(this.anchorCtx+t-this.anchorPos); this.nodes.push(s); s.onended=()=>{this.nodes=this.nodes.filter(x=>x!==s);}; }
    this.from=Math.max(this.from,until);
  }
  pause(){ if(this.status!=='playing') return; this.pos=this.position(); this.halt(); this.status='paused'; }
  stop(){ this.halt(); this.status='stopped'; this.pos=0; this.songOffset=this.cueOffset=0; }
  async seek(t){
    t=Math.min(Math.max(0,t),this.end());
    const was=this.status; if(was==='awaiting') this.halt();
    this.pos=t; this.songOffset=this.cueOffset;
    if(was==='playing'){ await this.play(); } else { this.status=t>0?'paused':'stopped'; this.halt(); }
  }
  // Tempo / delay changed mid-play: keep the same beat, and let the song carry on uninterrupted.
  retime(newPos){
    if(this.status==='playing'){ const now=this.position(); this.songOffset+=now-newPos; this.anchorPos=newPos; this.anchorCtx=this.ctx.currentTime; this.reschedule(newPos); }
    else this.pos=newPos;
  }
  // Click-to-start
  async awaitCue(){ await this.ensure(); this.halt(); this.pos=0; this.status='awaiting'; this.cueSong=0; this.cueAt=this.ctx.currentTime; this.songSource(this.cueAt,0); this.cuePaused=false; }
  songClock(){ return this.cuePaused?this.cueSong:this.cueSong+Math.max(0,this.ctx.currentTime-this.cueAt); }
  toggleCueSong(){ if(this.cuePaused){ this.cueAt=this.ctx.currentTime; this.songSource(this.cueAt,this.cueSong); this.cuePaused=false; } else { this.cueSong=this.songClock(); this.stopSong(); this.cuePaused=true; } }
  async cue(){ const at=this.songClock(); this.stopSong(); this.songOffset=this.cueOffset=at; this.pos=0; this.status='paused'; await this.play(); return at; }
  async previewSong(){ await this.ensure(); this.stop(); this.songSource(this.ctx.currentTime,0); this.previewing=true; }
  pausePreview(){ if(this.previewing){ this.stopSong(); this.previewing=false; } }
}
export async function mixDown({song,tl,volume,ticks=true}){
  const sr=48000, dur=tl.end, o=new OfflineAudioContext(2,Math.ceil(sr*dur),sr);
  if(song){ const s=o.createBufferSource(),g=o.createGain(); s.buffer=song; s.loop=true; g.gain.value=volume; s.connect(g); g.connect(o.destination); s.start(0); }
  const tap=makeTap(o);
  for(const e of ticks?tl.events:[]){ const t=e.time; if(!e.sounds||t>=dur) continue; const s=o.createBufferSource(),g=o.createGain(); s.buffer=tap; g.gain.value=gainFor(e.dynamic); s.connect(g); g.connect(o.destination); s.start(t); }
  return o.startRendering();
}
