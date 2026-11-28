const now=()=>Date.now()/1000;
class GameError extends Error{}
function need(ok,message){if(!ok)throw new GameError(message)}
async function api(req,db){
 const url=new URL(req.url),a=url.pathname.slice(5),t=req.headers.get('X-Device')||'';
 need(/^[0-9a-f]{48}$/.test(t),'Open the game in a browser to join.');
 need(req.method===(['board','state'].includes(a)?'GET':'POST'),'Invalid method.');
 const raw=req.method==='GET'?'{}':await req.text();need(raw.length<4096,'Request too large.');
 let b;try{b=JSON.parse(raw)}catch{need(false,'Invalid request.')}need(b&&typeof b==='object','Invalid request.');
 if(a==='create'){
   await db.prepare(ROOM_SCHEMA).run();
   for(let i=0;i<12;i++){
    let found=await db.prepare('SELECT code FROM rooms WHERE host=?').bind(t).first();if(found)return found;
    const code=Array.from(crypto.getRandomValues(new Uint8Array(5)),x=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[x%32]).join('');
    await db.prepare('INSERT OR IGNORE INTO rooms(code,host,data) VALUES(?,?,?)').bind(code,t,JSON.stringify(rrCreate(b.solo===true,t,b.mixed===true,b))).run();
   }need(false,'Could not reserve a room. Try again.');
 }
 const code=String(b.code??url.searchParams.get('code')??'').trim().toUpperCase();
 need(/^[A-Z2-9]{5}$/.test(code),'Enter the five-character room code.');
 for(let i=0;i<30;i++){
  const row=await db.prepare('SELECT * FROM rooms WHERE code=?').bind(code).first();need(row,'Room not found. Check the projector code.');
  const g=JSON.parse(row.data),isHost=row.host===t;
  need(g.kind==='roulette','Enter a Risk Roulette room code.');
  if(rrExpire(g)){
   const updated=await db.prepare('UPDATE rooms SET data=?,revision=revision+1 WHERE code=? AND revision=?').bind(JSON.stringify(g),code,row.revision).run();
   if(!updated.meta.changes)continue;
   return rrSnapshot(g,code,t,isHost,a==='board');
  }
  if(a==='board')return rrSnapshot(g,code,t,false,true);
  if(a==='state')return rrSnapshot(g,code,t,isHost);
  rrModify(a,b,g,t,isHost);
  const out=await db.prepare('UPDATE rooms SET data=?,revision=revision+1 WHERE code=? AND revision=?').bind(JSON.stringify(g),code,row.revision).run();
  if(out.meta.changes)return rrSnapshot(g,code,t,isHost);
 }need(false,'Room busy. Please try again.');
}
export default {async fetch(req,env){
 const url=new URL(req.url);if(url.pathname.startsWith('/api/')){
  try{return Response.json(await api(req,env.DB),{headers:{'Cache-Control':'no-store'}})}
  catch(e){return Response.json({error:e instanceof GameError?e.message:'Room temporarily unavailable. Try again.'},{status:e instanceof GameError?400:503})}}
 const key=url.pathname==='/index.html'?'/':url.pathname;
 const asset=Object.hasOwn(ASSETS,key)?ASSETS[key]:null;
 return asset?new Response((/^(image|font)\//.test(asset[0]))?Uint8Array.from(atob(asset[1]),c=>c.charCodeAt(0)):asset[1],{headers:{'Content-Type':asset[0],'Cache-Control':'no-cache'}}):new Response('Not found',{status:404})
}};
