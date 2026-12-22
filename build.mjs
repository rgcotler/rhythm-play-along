// Builds docs/index.html: one self-contained page with the code and fonts inside it.
import {build} from 'esbuild';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
const out = await build({entryPoints:['src/app.js'],bundle:true,minify:true,format:'iife',legalComments:'eof',write:false});
const js = out.outputFiles[0].text.replaceAll('</script','<\\/script');
let fonts = '';
for (const w of [400,700]) {
  const data = await readFile(`node_modules/@fontsource/glacial-indifference/files/glacial-indifference-latin-${w}-normal.woff2`);
  fonts += `@font-face{font-family:"Glacial Indifference";font-weight:${w};font-display:block;src:url(data:font/woff2;base64,${data.toString('base64')}) format("woff2")}`;
}
const page = await readFile('src/page.html','utf8');
await mkdir('docs',{recursive:true});
await writeFile('docs/index.html', page.replace('/*FONTS*/',()=>fonts).replace('/*APP*/',()=>js));
console.log('Built docs/index.html');
