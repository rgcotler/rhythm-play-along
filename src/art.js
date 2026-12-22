export const CORNERS={tl:'Top left',tr:'Top right',bl:'Bottom left',br:'Bottom right'};
// Simple original drawings; teachers can also upload their own pictures.
const svg=body=>'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 100 100" stroke="#111827" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">${body}</svg>`);
export const STICKERS={
  Star:svg('<path fill="#fbbf24" d="M50 6l13 28 31 4-23 21 6 31-27-15-27 15 6-31L6 38l31-4z"/>'),
  Heart:svg('<path fill="#f43f5e" d="M50 88C20 68 8 52 8 34 8 20 18 12 30 12c9 0 16 5 20 13 4-8 11-13 20-13 12 0 22 8 22 22 0 18-12 34-42 54z"/>'),
  'Music notes':svg('<path fill="#7c3aed" d="M34 22l52-10v54a13 11 0 1 1-8-10V30l-36 7v39a13 11 0 1 1-8-10z"/>'),
  Sun:svg('<path fill="none" stroke="#f59e0b" stroke-width="7" d="M50 6v12M50 82v12M6 50h12M82 50h12M19 19l9 9M72 72l9 9M81 19l-9 9M28 72l-9 9"/><circle cx="50" cy="50" r="24" fill="#fde047"/>'),
  Drum:svg('<path fill="#ef4444" d="M14 44v30c0 8 16 14 36 14s36-6 36-14V44z"/><ellipse cx="50" cy="44" rx="36" ry="13" fill="#fef3c7"/><path fill="none" d="M20 54l12 30 12-28 12 30 12-30 12 26M22 10l24 28M78 10L54 38"/>'),
  Smiley:svg('<circle cx="50" cy="50" r="42" fill="#fde047"/><path fill="none" stroke-width="5" d="M30 60q20 22 40 0M36 36v6M64 36v6"/>'),
};
const cache=new Map();
export function artList(art){
  return Object.entries(art).filter(([,a])=>a).map(([corner,a])=>{ let img=cache.get(a.src); if(!img){ img=new Image(); img.src=a.src; cache.set(a.src,img); } return {corner,size:Math.min(a.size,corner[0]==='t'?180:130),img}; });
}
// Shrinks uploads so they can be remembered between visits.
export async function readImage(file){
  const url=URL.createObjectURL(file);
  try{ const img=new Image(); img.src=url; await img.decode();
    const w=img.naturalWidth||300, h=img.naturalHeight||300, z=Math.min(1,360/Math.max(w,h)), cv=document.createElement('canvas');
    cv.width=Math.max(1,Math.round(w*z)); cv.height=Math.max(1,Math.round(h*z)); cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height);
    return cv.toDataURL('image/png');
  } finally{ URL.revokeObjectURL(url); }
}
