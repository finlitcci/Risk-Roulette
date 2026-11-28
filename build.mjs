import fs from 'node:fs';
const read=p=>fs.readFileSync(new URL(p,import.meta.url),'utf8');
const assets={
 '/':['text/html;charset=utf-8',read('index.html')],
 '/qr.js':['application/javascript',read('qr.js')],
 '/qr-license.txt':['text/plain',read('QR-License.txt')]
};
for(const f of ['risk-ui.js','risk-station.js','risk-math.js','risk.css','risk-packet.html','risk-cards.json']){
 const type=f.endsWith('.css')?'text/css':f.endsWith('.html')?'text/html':f.endsWith('.json')?'application/json':'application/javascript';
 assets['/'+f]=[type+';charset=utf-8',read(f)];
}
for(const f of fs.readdirSync(new URL('rr-art/',import.meta.url))){
 const type=f.endsWith('.woff')?'font/woff':f.endsWith('.txt')?'text/plain':'image/webp';
 assets['/rr-art/'+f]=[type,type==='text/plain'?read('rr-art/'+f):fs.readFileSync(new URL('rr-art/'+f,import.meta.url)).toString('base64')];
}
fs.mkdirSync('dist/server',{recursive:true});fs.mkdirSync('dist/.openai',{recursive:true});
fs.writeFileSync('dist/server/index.js','const ROOM_SCHEMA='+JSON.stringify(read('drizzle/0000_flats.sql'))+';\nconst ASSETS='+JSON.stringify(assets)+';\n'+'const RR_CLASSIC='+read('risk-classic.json')+';\nconst RR_CARDS='+read('risk-cards.json')+';\n'+read('risk-math.js')+'\n'+read('risk-game.js')+'\n'+read('game.js'));
fs.copyFileSync('.openai/hosting.json','dist/.openai/hosting.json');
