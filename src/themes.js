export const SITE_FIELDS = {
  'Page':[['page','Page background'],['page2','Gradient middle'],['page3','Gradient end'],['card','Panel background'],['cardBorder','Panel border']],
  'Text':[['heading','Headings'],['text','Body text'],['muted','Instructions & hints'],['accent','Small section labels']],
  'Buttons':[['primary','Main buttons & tabs'],['primaryText','Main button text'],['play','Play button'],['playText','Play button text'],['upload','Upload & download'],['uploadText','Upload & download text'],['btn','Other buttons'],['btnText','Other button text'],['btnBorder','Button borders'],['danger','Delete button'],['dangerText','Delete button text']],
  'Controls':[['input','Input background'],['inputText','Input text'],['inputBorder','Input border'],['slider','Sliders & timeline'],['track','Slider track'],['focus','Keyboard focus ring']],
  'Rhythm editor':[['board','Board background'],['shape','Measure shape'],['tile','Note tiles'],['ink','Notation'],['select','Selection & highlight'],['dyn','Dynamic markings'],['boardText','Board text']],
};
export const VIDEO_FIELDS = {
  'Video background & text':[['bg','Video background'],['title','Title'],['subtitle','Rhythm / repeat line'],['dynamic','Dynamic marking']],
  'Video measure':[['shape','Measure shape'],['tile','Note tiles'],['ink','Notation'],['restLine','Half-rest line'],['highlight','Active-note highlight']],
  'Dancer (dance break)':[['dancerShirt','Shirt'],['dancerLimbs','Arms, legs, hands & feet'],['dancerFace','Face'],['dancerLines','Eyes, smile & head outline']],
  'Video badges & indicators':[['bpmBg','BPM badge'],['bpmText','BPM text'],['delayBg','Delay badge'],['delayText','Delay text'],['beat','Beat dots'],['beatText','Beat numbers'],['beatOn','Current beat'],['beatOnText','Current beat number'],['nextBg','“Next” box'],['nextText','“Next” text & border'],['track','Progress track'],['fill','Progress fill']],
};
const site={page:'#e0f2fe',page2:'#fff7ed',page3:'#ecfdf5',card:'#ffffff',cardBorder:'#e2e8f0',heading:'#0f172a',text:'#334155',muted:'#64748b',accent:'#0369a1',primary:'#0369a1',primaryText:'#ffffff',play:'#c2410c',playText:'#ffffff',upload:'#047857',uploadText:'#ffffff',btn:'#ffffff',btnText:'#1e293b',btnBorder:'#cbd5e1',danger:'#be123c',dangerText:'#ffffff',input:'#ffffff',inputText:'#1e293b',inputBorder:'#cbd5e1',slider:'#0284c7',track:'#e2e8f0',focus:'#38bdf8',board:'#cfe6f5',shape:'#f0c43a',tile:'#f7f2e8',ink:'#111827',select:'#ff7a00',dyn:'#6d28d9',boardText:'#334155'};
const video={bg:'#cfe6f5',title:'#0f172a',subtitle:'#334155',dynamic:'#6d28d9',shape:'#f0c43a',tile:'#f7f2e8',ink:'#111827',restLine:'#94a3b8',highlight:'#ff7a00',bpmBg:'#0284c7',bpmText:'#ffffff',delayBg:'#ea580c',delayText:'#ffffff',beat:'#ffffff',beatText:'#334155',beatOn:'#ff7a00',beatOnText:'#ffffff',nextBg:'#cfe6f5',nextText:'#0f172a',track:'#e2e8f0',fill:'#ff7a00'};
export const SITE_PRESETS={
  'Original':site,
  'Midnight':{...site,page:'#0b1220',page2:'#111a2e',page3:'#0b1220',card:'#172033',cardBorder:'#2b3852',heading:'#f8fafc',text:'#dbe4f0',muted:'#a3b1c6',accent:'#7dd3fc',btn:'#22304a',btnText:'#f1f5f9',btnBorder:'#3b4a68',input:'#0f172a',inputText:'#f1f5f9',inputBorder:'#3b4a68',track:'#334155',board:'#1e3a5f',boardText:'#dbe4f0'},
  'Berry':{...site,page:'#fdf2f8',page2:'#f5f3ff',page3:'#eef2ff',accent:'#a21caf',primary:'#7e22ce',play:'#be185d',upload:'#4338ca',slider:'#9333ea',board:'#ede9fe',shape:'#f9a8d4',select:'#db2777'},
};
// Colors added later: anything missing is taken from the video's own colors.
export const withDancer=v=>v&&({dancerShirt:v.highlight,dancerLimbs:v.ink,dancerFace:v.tile,dancerLines:v.ink,...v});
const PRESETS={
  'Original':video,
  'Chalkboard':{...video,bg:'#173b2f',title:'#ffffff',subtitle:'#d1e7dd',dynamic:'#14532d',shape:'#f4e7b0',tile:'#fffdf4',beat:'#2f5c4c',beatText:'#ffffff',nextBg:'#173b2f',nextText:'#ffffff',track:'#2f5c4c',fill:'#fbbf24',highlight:'#e11d48',beatOn:'#fbbf24',beatOnText:'#111827'},
  'High contrast':{...video,bg:'#000000',title:'#ffffff',subtitle:'#ffffff',dynamic:'#000000',shape:'#ffd400',tile:'#ffffff',ink:'#000000',restLine:'#555555',highlight:'#d00000',bpmBg:'#ffffff',bpmText:'#000000',delayBg:'#ffffff',delayText:'#000000',beat:'#333333',beatText:'#ffffff',beatOn:'#ffd400',beatOnText:'#000000',nextBg:'#000000',nextText:'#ffffff',track:'#333333',fill:'#ffd400'},
};
export const VIDEO_PRESETS=Object.fromEntries(Object.entries(PRESETS).map(([name,v])=>[name,withDancer(v)]));
