// Title / heading fonts. "pkg" fonts have open licenses and are built into the page.
// "upload" fonts are NOT included: the user supplies a file they are licensed to use.
const P='Playful, bold & elementary-friendly', M='Modern & clean', E='Elegant, decorative & serif', H='Handwritten & specialty';
export const FONTS=[
  {id:'glacial',label:'Glacial Indifference (original)',group:'Default',weight:700},
  {id:'fredoka',label:'Fredoka',group:P,pkg:'fredoka',file:700},
  {id:'grandstander',label:'Grandstander',group:P,pkg:'grandstander',file:700},
  {id:'bungee',label:'Bungee',group:P,pkg:'bungee',file:400},
  {id:'atkinson',label:'Atkinson Hyperlegible Next (Bold)',group:P,pkg:'atkinson-hyperlegible-next',file:700},
  {id:'concert',label:'Concert One',group:P,pkg:'concert-one',file:400},
  {id:'mplus',label:'M PLUS Rounded 1c (ExtraBold)',group:P,pkg:'m-plus-rounded-1c',file:800},
  {id:'titan',label:'Titan One',group:P,pkg:'titan-one',file:400},
  {id:'dynapuff',label:'DynaPuff',group:P,pkg:'dynapuff',file:700},
  {id:'cooper',label:'Cooper Black',group:P,pkg:'cooper',file:900,local:'Cooper Black',optionalUpload:true},
  {id:'poppins',label:'Poppins (ExtraBold)',group:M,pkg:'poppins',file:800},
  {id:'montserrat',label:'Montserrat',group:M,pkg:'montserrat',file:700},
  {id:'bodoni',label:'Bodoni Moda',group:E,pkg:'bodoni-moda',file:700},
  {id:'playfair',label:'Playfair Display',group:E,pkg:'playfair-display',file:700},
  {id:'cormorant',label:'Cormorant Garamond',group:E,pkg:'cormorant-garamond',file:700},
  {id:'lora',label:'Lora',group:E,pkg:'lora',file:700},
  {id:'tanpearl',label:'TAN Pearl',group:E,upload:true},
  {id:'brittany',label:'Brittany Signature',group:H,upload:true},
  {id:'gloria',label:'Gloria Hallelujah',group:H,pkg:'gloria-hallelujah',file:400},
  {id:'riley',label:'Riley',group:H,upload:true},
  {id:'alaya',label:'Alaya',group:H,upload:true},
  {id:'gloomy',label:'Gloomy Sunday',group:H,upload:true},
];
export const fontById=id=>FONTS.find(f=>f.id===id)||FONTS[0];
const BASE='"Glacial Indifference", "Century Gothic", sans-serif';
export function familyFor(id){
  const f=fontById(id); if(f.id==='glacial') return BASE;
  const list=[`"U-${f.id}"`]; if(f.local) list.push(`"${f.local}"`); if(f.pkg) list.push(`"T-${f.id}"`);
  return [...list,BASE].join(', ');
}
export const weightFor=id=>fontById(id).weight||400;

/* Uploaded font files are kept in this browser only (IndexedDB). */
export const uploaded=new Map(); // id -> {name, face}
const db=()=>new Promise((ok,no)=>{ const r=indexedDB.open('rhythm-play-along-fonts',1); r.onupgradeneeded=()=>r.result.createObjectStore('fonts'); r.onsuccess=()=>ok(r.result); r.onerror=()=>no(r.error); });
const run=async(mode,fn)=>{ const d=await db(); return new Promise((ok,no)=>{ const t=d.transaction('fonts',mode), req=fn(t.objectStore('fonts')); t.oncomplete=()=>{d.close();ok(req.result);}; t.onerror=t.onabort=()=>{d.close();no(t.error);}; }); };
async function register(id,name,data){
  const face=new FontFace('U-'+id,data,{weight:'100 900'}); await face.load(); // throws if not a real font
  if(uploaded.has(id)) document.fonts.delete(uploaded.get(id).face);
  document.fonts.add(face); uploaded.set(id,{name,face});
}
export async function restoreFonts(){
  for(const f of FONTS) try{ const rec=await run('readonly',s=>s.get(f.id)); if(rec) await register(f.id,rec.name,rec.data); }catch{}
}
// Returns false if the font works now but could not be remembered.
export async function addFont(id,file){
  const data=await file.arrayBuffer(); await register(id,file.name,data.slice(0));
  try{ await run('readwrite',s=>s.put({name:file.name,data},id)); return true; }catch{ return false; }
}
export async function removeFont(id){
  const u=uploaded.get(id); if(u) document.fonts.delete(u.face); uploaded.delete(id);
  try{ await run('readwrite',s=>s.delete(id)); }catch{}
}

/* Every text area that can have its own font and size. min/max are percentages that still fit the layout. */
export const PARTS=[
  {key:'title',label:'Video title',where:'video',min:50,max:160,titleish:true},
  {key:'info',label:'Rhythm and repeat line',where:'video',min:50,max:150},
  {key:'badges',label:'BPM and delay badges',where:'video',min:50,max:140},
  {key:'break',label:'“Wait” and “Dance Break!”',where:'video',min:50,max:130,titleish:true},
  {key:'countdown',label:'Dance break countdown',where:'video',min:50,max:130},
  {key:'dynamics',label:'Dynamics (p, mf, f)',where:'video',min:50,max:130},
  {key:'beats',label:'Beat numbers (1 2 3 4)',where:'video',min:50,max:150},
  {key:'next',label:'“Next:” label',where:'video',min:50,max:130},
  {key:'words',label:'Words under pictures',where:'video',min:60,max:130},
  {key:'siteTitle',label:'Page title',where:'site',min:70,max:160,titleish:true},
  {key:'siteHeadings',label:'Section headings',where:'site',min:80,max:150,titleish:true},
  {key:'siteText',label:'Buttons and other text',where:'site',min:80,max:130},
];
// The font and size in use for one part. S.titleFont is the earlier single setting, still honoured.
export function typeOf(S,key){
  const p=PARTS.find(x=>x.key===key), own=(p.where==='site'?S.siteType:S.type)?.[key]||{};
  return {font:own.font||(p.titleish?S.titleFont:'glacial'),size:Math.min(p.max,Math.max(p.min,own.size||100))};
}
export const videoType=S=>Object.fromEntries(PARTS.filter(p=>p.where==='video').map(p=>[p.key,typeOf(S,p.key)]));
