import {Output,Mp4OutputFormat,WebMOutputFormat,BufferTarget,CanvasSource,AudioBufferSource,canEncodeAudio,canEncodeVideo,QUALITY_HIGH} from 'mediabunny';
import {registerAacEncoder} from '@mediabunny/aac-encoder';
import {drawFrame} from './render.js';
import {mixDown} from './audio.js';
let aacRegistered=false;
export async function exportVideo({snapshot,song,volume,from,height,onProgress,signal}){
  const {tl}=snapshot, dur=tl.end, fps=30, width=height*16/9;
  if(dur>480) throw new Error('This activity is longer than 8 minutes. Reduce the repeats before exporting.');
  if(from>=dur-1/fps) throw new Error('The playhead is at the end. Move it earlier, or record from the beginning.');
  if(typeof VideoEncoder==='undefined') throw new Error('This browser cannot create video files. Please use a current version of Chrome, Edge, Firefox or Safari.');
  onProgress(0,'Preparing sound…');
  let format='mp4', vcodec='avc', acodec='aac';
  if(!await canEncodeVideo('avc',{width,height})){ format='webm'; vcodec='vp9'; acodec='opus'; if(!await canEncodeVideo('vp9',{width,height})) throw new Error('This browser cannot encode video. Please use Chrome or Edge.'); }
  if(acodec==='aac' && !await canEncodeAudio('aac') && !aacRegistered){ registerAacEncoder(); aacRegistered=true; }
  if(!await canEncodeAudio(acodec)) throw new Error('This browser cannot encode the sound track, so no file was made. Please use Chrome or Edge.');
  const mix=await mixDown({song,tl,volume,ticks:snapshot.project.ticksOn!==false});
  const canvas=document.createElement('canvas'); canvas.width=width; canvas.height=height;
  const c=canvas.getContext('2d',{alpha:false});
  const out=new Output({format:format==='mp4'?new Mp4OutputFormat({fastStart:'in-memory'}):new WebMOutputFormat(),target:new BufferTarget()});
  const video=new CanvasSource(canvas,{codec:vcodec,bitrate:QUALITY_HIGH,keyFrameInterval:2});
  const audio=new AudioBufferSource({codec:acodec,bitrate:192000});
  out.addVideoTrack(video,{frameRate:fps}); out.addAudioTrack(audio);
  await out.start();
  const frames=Math.ceil((dur-from)*fps), sr=mix.sampleRate, start=Math.floor(from*sr);
  let sent=start;
  const sendAudio=async upTo=>{ const end=Math.min(mix.length,Math.floor(upTo*sr)); if(end<=sent) return; const b=new AudioBuffer({length:end-sent,numberOfChannels:2,sampleRate:sr}); for(let ch=0;ch<2;ch++) b.copyToChannel(mix.getChannelData(ch).subarray(sent,end),ch); sent=end; await audio.add(b); };
  try{
    for(let i=0;i<frames;i++){
      if(signal.aborted) throw new Error('Export cancelled.');
      if(i%fps===0) await sendAudio(from+i/fps+1);
      c.setTransform(width/1280,0,0,height/720,0,0);
      drawFrame(c,{...snapshot,time:from+i/fps});
      await video.add(i/fps,1/fps);
      if(i%10===0){ onProgress(i/frames,`Rendering frame ${i+1} of ${frames}`); await new Promise(r=>setTimeout(r)); }
    }
    await sendAudio(dur);
    onProgress(.99,'Finishing file…');
    await out.finalize();
  }catch(e){ try{await out.cancel();}catch{} throw e; }
  onProgress(1,'Ready to download');
  return {blob:new Blob([out.target.buffer],{type:'video/'+format}),ext:format};
}
