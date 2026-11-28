import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.dirname(fileURLToPath(import.meta.url));
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const data=(f,mime)=>'data:'+mime+';base64,'+fs.readFileSync(path.join(root,f)).toString('base64');
const artwork=Object.fromEntries(fs.readdirSync(path.join(root,'rr-art')).filter(f=>f.endsWith('.webp')).map(f=>[f.slice(0,-5),data('rr-art/'+f,'image/webp')]));
const css=read('risk.css').replace(/url\('\/(rr-art\/[^']+\.woff)'\)/g,(_,f)=>'url('+data(f,'font/woff')+')');
const packet=read('risk-packet.html').replace('<a href="/">Back to game room</a>','');
const prelude='const RR_CLASSIC='+read('risk-classic.json')+';\nconst RR_CARDS='+read('risk-cards.json')+';\nconst rrImages='+JSON.stringify(artwork)+';\nconst rrSheet='+JSON.stringify(packet)+';\nconst now=()=>Date.now()/1000;function need(test,msg){if(!test)throw Error(msg)}\n';
let ui=read('risk-ui.js');
ui=ui.replace('src="/rr-art/\'+name+\'.webp"', 'src="\'+rrImages[name]+\'"');
const localApi=`async function api(action,body={},auth){
 const id=auth??(desk?readKey('host.'+code):token('player'));
 if(action==='create'){
  const code=Array.from(crypto.getRandomValues(new Uint8Array(5)),n=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[n%32]).join('');
  setKey('offline.'+code,JSON.stringify({id,g:rrCreate(!!body.solo,id,body.mixed===true,body)}));return {code};
 }
 const stored=readKey('offline.'+code);if(!stored)throw Error('This offline room is unavailable on this device.');
 const row=JSON.parse(stored),host=row.id===id;
 if(rrExpire(row.g)){setKey('offline.'+code,JSON.stringify(row));return rrSnapshot(row.g,code,id,host,action==='board')}
 if(!['board','state'].includes(action)){rrModify(action,{step:state?.step,...body},row.g,id,host);setKey('offline.'+code,JSON.stringify(row))}
 return rrSnapshot(row.g,code,id,host,action==='board');
}
`;
ui=ui.slice(0,ui.indexOf('async function api('))+localApi+ui.slice(ui.indexOf('async function create('));
ui=ui.replace(/async function loadCards\(\)\{[^\n]+/,'async function loadCards(){return RR_CARDS}');
ui=ui.replace("const localFile=location.protocol==='file:';","const localFile=true;");
ui=ui.replace("location.assign((localFile?location.pathname:'/')+'?desk='+r.code)","location.search='?desk='+r.code");
ui+='\ndocument.querySelectorAll(\'[href="/"]\').forEach(a=>a.href=location.pathname);document.addEventListener("click",e=>{const a=e.target.closest("a");if(a?.getAttribute("href")==="/"){e.preventDefault();location.search=""}});';
let html=read('index.html').replace('/rr-art/finlit-logo.webp',artwork['finlit-logo']).replace(/<link rel="stylesheet"[^>]+>/,'<style>'+css+'</style>').replace(/<script defer[^>]*><\/script>/g,'').replace(/<button data-action="more"[^<]+<\/button>/,'');
const js=[prelude,read('risk-math.js'),read('risk-game.js'),read('risk-station.js'),ui].join('\n').replace(/<\/script/gi,'<\\/script');
html=html.replace('</body>',()=>'<script>'+js+'</script></body>');
fs.writeFileSync(process.argv[2]||'Risk-Roulette-Offline.html',html);
