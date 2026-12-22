// Saved play-alongs. They live in this browser (IndexedDB), with their song.
const open=()=>new Promise((ok,no)=>{ const r=indexedDB.open('rhythm-play-along-projects',1);
  r.onupgradeneeded=()=>{ r.result.createObjectStore('saved',{keyPath:'id'}); r.result.createObjectStore('working'); };
  r.onsuccess=()=>ok(r.result); r.onerror=()=>no(r.error); });
const run=async(store,mode,fn)=>{ const d=await open(); return new Promise((ok,no)=>{ const t=d.transaction(store,mode), req=fn(t.objectStore(store));
  t.oncomplete=()=>{d.close();ok(req.result);}; t.onerror=t.onabort=()=>{d.close();no(t.error);}; }); };
export const listSaved=async()=>(await run('saved','readonly',s=>s.getAll())).sort((a,b)=>b.updated-a.updated);
export const getSaved=id=>run('saved','readonly',s=>s.get(id));
export const putSaved=rec=>run('saved','readwrite',s=>s.put(rec));
export const deleteSaved=id=>run('saved','readwrite',s=>s.delete(id));
// The song for the work on screen: {name,bytes} | {demo:true} | null
export const getSong=()=>run('working','readonly',s=>s.get('song'));
export const setSong=song=>run('working','readwrite',s=>song?s.put(song,'song'):s.delete('song'));

// Same text for the same content, whatever order the keys are in.
export const stable=v=>Array.isArray(v)?`[${v.map(stable)}]`:v&&typeof v==='object'?`{${Object.keys(v).sort().filter(k=>v[k]!==undefined).map(k=>JSON.stringify(k)+':'+stable(v[k]))}}`:JSON.stringify(v)??'null';
// Website colors are about this computer, not about one play-along.
export const dataOf=S=>{ const {site,gradient,siteType,savedId,savedName,savedMark,...data}=S; return JSON.parse(JSON.stringify(data)); };
export const markOf=(S,song)=>{ const text=stable([dataOf(S),song?(song.demo?'demo':[song.name,song.bytes.byteLength]):null]); let h=5381; for(let i=0;i<text.length;i++) h=(h*33^text.charCodeAt(i))>>>0; return text.length+'-'+h; };

/* Backup files */
const toBase64=bytes=>new Promise((ok,no)=>{ const r=new FileReader(); r.onload=()=>ok(r.result.slice(r.result.indexOf(',')+1)); r.onerror=()=>no(r.error); r.readAsDataURL(new Blob([bytes])); });
const fromBase64=text=>Uint8Array.from(atob(text),c=>c.charCodeAt(0)).buffer;
export async function toFile(name,S,song){
  const packed=!song?null:song.demo?{demo:true}:{name:song.name,base64:await toBase64(song.bytes)};
  return new Blob([JSON.stringify({app:'rhythm-play-along',version:1,name,data:dataOf(S),song:packed})],{type:'application/json'});
}
export async function fromFile(file){
  const f=JSON.parse(await file.text());
  if(f.app!=='rhythm-play-along'||!Array.isArray(f.data?.project?.patterns)||!f.data.project.patterns.length) throw new Error('not a play-along');
  const data=f.data; delete data.site; delete data.gradient; delete data.siteType;
  for(const k of Object.keys(data.art||{})) if(data.art[k]&&!String(data.art[k].src).startsWith('data:image/')) data.art[k]=null;
  for(const [k,v] of Object.entries(data.icons?.pics||{})) if(!String(v).startsWith('data:image/')) delete data.icons.pics[k];
  if(data.icons&&!data.icons.pics) data.icons.pics={};
  if(data.icons) data.icons.words=Object.fromEntries(Object.entries(data.icons.words||{}).map(([k,v])=>[k,String(v).slice(0,24)]));
  const song=!f.song?null:f.song.demo?{demo:true}:{name:String(f.song.name),bytes:fromBase64(f.song.base64)};
  return {name:String(f.name||'Play-along').slice(0,80),data,song};
}
