import fs from 'node:fs';
const assets=Object.fromEntries(['index.html','engine.js','ui.js'].map(n=>[n,fs.readFileSync('src/'+n,'utf8')]));
const api=fs.readFileSync('src/worker-api.js','utf8');fs.writeFileSync('worker/index.js','const assets='+JSON.stringify(assets)+';\n'+api);
