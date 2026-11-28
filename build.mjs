import fs from 'node:fs';
const read=p=>fs.readFileSync(new URL(p,import.meta.url),'utf8');
const assets={'/classroom':['text/html;charset=utf-8',read('index.html')],'/raid-art.webp':['image/webp',fs.readFileSync(new URL('raid-art.webp',import.meta.url)).toString('base64')],'/building.webp':['image/webp',fs.readFileSync(new URL('building.webp',import.meta.url)).toString('base64')],'/sprites.png':['image/png',fs.readFileSync(new URL('sprites.png',import.meta.url)).toString('base64')],'/packet':['text/html;charset=utf-8',read('packet.html')],'/raid':['text/html;charset=utf-8',read('raid.html')],'/weekend':['text/html;charset=utf-8',read('weekend.html')],'/':['text/html;charset=utf-8',read('risk.html')],'/qr.js':['application/javascript',read('qr.js')],'/qr-license.txt':['text/plain',read('QR-License.txt')]};
for(const file of ['weekend','act-0','act-1','act-2','mascot-face','mascot-party']){
 const path=file+'.webp';
 assets['/'+path]=['image/webp',fs.readFileSync(new URL(path,import.meta.url)).toString('base64')];
}
assets['/weekend.css']=['text/css;charset=utf-8',read('weekend.css')];
assets['/weekend.js']=['application/javascript',read('weekend-ui.js')];
assets['/weekend-packet']=['text/html;charset=utf-8',read('weekend-packet.html')];
for(const f of ['risk-ui.js','risk-station.js','risk-math.js','risk.css','risk-packet.html','risk-cards.json']){
 const type=f.endsWith('.css')?'text/css':f.endsWith('.html')?'text/html':f.endsWith('.json')?'application/json':'application/javascript';
 assets['/'+f]=[type+';charset=utf-8',read(f)];
}
for(const f of fs.readdirSync(new URL('rr-art/',import.meta.url))){
 const type=f.endsWith('.woff')?'font/woff':f.endsWith('.txt')?'text/plain':'image/webp';
 assets['/rr-art/'+f]=[type,type==='text/plain'?read('rr-art/'+f):fs.readFileSync(new URL('rr-art/'+f,import.meta.url)).toString('base64')];
}
fs.mkdirSync('dist/server',{recursive:true});fs.mkdirSync('dist/.openai',{recursive:true});
fs.writeFileSync('dist/server/index.js','const ROUNDS='+read('rounds.json')+';\nconst MODES='+read('modes.json')+';\nconst ASSETS='+JSON.stringify(assets)+';\n'+'const RR_CLASSIC='+read('risk-classic.json')+';\nconst RR_CARDS='+read('risk-cards.json')+';\n'+read('risk-math.js')+'\n'+read('risk-game.js')+'\n'+read('weekend-game.js')+'\n'+read('boss.js')+'\n'+read('game.js'));
fs.copyFileSync('.openai/hosting.json','dist/.openai/hosting.json');
