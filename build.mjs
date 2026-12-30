import fs from 'node:fs/promises';
import path from 'node:path';
import {build} from 'esbuild';
const root=import.meta.dirname,assets={};
for(const name of ['index.html','app.js','prices-ui.js','style.css','favicon.svg','sample.json']){
 let body=await fs.readFile(path.join(root,'source/public',name),'utf8');
 if(name==='index.html')body=body.replace('V1.4.0 · LOCAL PREVIEW','V1.4.2 · ONLINE PREVIEW');
 assets['/'+name]={body,type:({'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.json':'application/json; charset=utf-8'})[path.extname(name)]};
}
await fs.writeFile(path.join(root,'cloud/assets.mjs'),'export default '+JSON.stringify(assets)+';\n');
await fs.mkdir(path.join(root,'dist/server'),{recursive:true});
await fs.mkdir(path.join(root,'dist/.openai'),{recursive:true});
await build({entryPoints:[path.join(root,'cloud/index.mjs')],bundle:true,format:'esm',platform:'neutral',target:'es2022',outfile:path.join(root,'dist/server/index.js'),minify:true,external:['node:buffer','node:crypto','cloudflare:workers'],define:{'import.meta.url':JSON.stringify('file:///app/source/base/module.mjs')},plugins:[{name:'cloud-storage-adapter',setup(b){b.onResolve({filter:/^node:fs\/promises$/},()=>({path:path.join(root,'cloud/fs.mjs')}));b.onResolve({filter:/excel-import\.mjs$/},args=>({path:path.join(root,'cloud/excel-import.mjs')}));}}]});
await fs.copyFile(path.join(root,'.openai/hosting.json'),path.join(root,'dist/.openai/hosting.json'));
await fs.cp(path.join(root,'drizzle'),path.join(root,'dist/server/drizzle'),{recursive:true});
console.log('Built existing UI and cloud data services');
