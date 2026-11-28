const now=()=>Date.now()/1000;
const initial=()=>({mode:'month',finds:{},phase:'lobby',index:0,step:0,players:{},votes:{},history:[],deadline:0});
class GameError extends Error{}
function need(ok,message){if(!ok)throw new GameError(message)}
const teams=g=>[...new Set(Object.values(g.players).map(p=>p.team))].sort((a,b)=>a-b);
const members=(g,t)=>Object.keys(g.players).filter(k=>g.players[k].team===t);
const roundsFor=g=>MODES[g.mode]??ROUNDS;
function result(g,t){
 const ballots=members(g,t).map(k=>g.votes[k]).filter(Boolean);
 const chosen=roundsFor(g)[g.index].polls.map((_,i)=>{
   const counts=[0,0,0];for(const b of ballots)counts[b[i]]++;
   return ballots.find(b=>counts[b[i]]===Math.max(...counts))?.[i]??-1;
 });
 const hits=chosen.map((v,i)=>v===roundsFor(g)[g.index].polls[i].correct);
 return {chosen,hits,score:hits.filter(Boolean).length,ballots:ballots.length};
}
function modify(a,b,g,t,isHost){
 if(a==='join'){
   need(!isHost,'Open the student join link to play.');
   if(g.players[t])return;
   need(g.phase==='lobby','This class has already started.');
   const name=String(b.name??'').trim(),team=Number(b.team);
   need(name.length>0&&name.length<=24&&Number.isInteger(team)&&team>=1&&team<=99,'Enter a nickname and flat number from 1 to 99.');
   need(members(g,String(team)).length<4,'That flat is full. Pick another flat.');
   g.players[t]={name,team:String(team)};return;
 }
 need(isHost||g.players[t],'Join this room first.');need(g.step===b.step,'The room advanced. Check the current round.');
 if(a==='inspect'){
   need(!isHost&&g.mode==='escape'&&g.phase==='open','The search is closed.');
   need(Number.isInteger(b.spot)&&b.spot>=0&&b.spot<3,'Choose an apartment location.');
   const flat=g.players[t].team,found=g.finds[flat]??=[];
   if(!found.includes(b.spot))found.push(b.spot);
   return;
 }
 if(a==='vote'){
   need(!isHost&&g.phase==='open','Voting is closed.');
   need(g.mode!=='escape'||g.finds[g.players[t].team]?.length===3,'Search all three locations first.');
   need(Array.isArray(b.choices)&&b.choices.length===3&&b.choices.every(x=>Number.isInteger(x)&&x>=0&&x<3),'Choose all three answers.');
   need(!g.votes[t]||JSON.stringify(g.votes[t])===JSON.stringify(b.choices),'Your votes are locked.');
   g.votes[t]=b.choices;return;
 }
 need(isHost,'Only the teacher can do that.');
 if(a==='reset'){need(g.phase==='end','Finish this workshop first.');const step=g.step;Object.assign(g,initial());g.step=step+1;return}
 if(a==='open'){
   need(['lobby','reveal'].includes(g.phase)&&teams(g).length,'At least one roommate must join before starting.');
   if(g.phase==='lobby'){need(['month','escape','court'].includes(b.mode??'month'),'Unknown classroom mode.');g.mode=b.mode??'month'}
   if(g.phase==='reveal'&&g.index===roundsFor(g).length-1)g.phase='end';
   else{if(g.phase==='reveal')g.index++;g.phase='open';g.votes={};g.finds={};g.deadline=now()+90}
 }else if(a==='reveal'){
   need(g.phase==='open','Open a round first.');
   g.history.push(Object.fromEntries(teams(g).map(team=>[team,result(g,team)])));g.phase='reveal';
 }else need(false,'Unknown action.');
 g.step++;
}
function snapshot(g,code,t,isHost){
 need(isHost||g.players[t],'Join this room first.');
 const {phase,index,step,deadline}=g,r=roundsFor(g)[index],s={mode:g.mode??'month',total:roundsFor(g).length,phase,index,step,deadline,code,now:now(),role:isHost?'host':'player',roster:Object.values(g.players)};
 s.teams=teams(g).map(name=>{const ids=members(g,name);return {name,size:ids.length,found:g.finds?.[name]?.length??0,votes:ids.filter(k=>g.votes[k]).length,score:g.history.reduce((v,row)=>v+(row[name]?.score||0),0),result:phase==='reveal'?g.history.at(-1)[name]:null}});
 if(!isHost){const flat=g.players[t].team;s.collection=g.history.map((row,i)=>row[flat]?.score>=2?i:null).filter(i=>i!==null)}
 if(['open','reveal'].includes(phase)){
   Object.assign(s,{day:r.day,title:r.title,sender:r.sender,message:r.message,polls:r.polls.map(({question,choices})=>({question,choices}))});
   if(!isHost){const team=g.players[t].team,ids=members(g,team);Object.assign(s,{team,clues:r.clues.filter((_,i)=>(i+index)%ids.length===ids.indexOf(t)),voted:!!g.votes[t]})}
   if(g.mode==='escape'||g.mode==='court'){
    s.voices=r.voices;s.sender=g.mode==='escape'?'Building office':'Court clerk';
    const found=g.finds?.[s.team]??[];
    s.exhibits=r.clues.map(([label,detail],i)=>({label,detail:isHost||g.mode==='court'||phase==='reveal'||found.includes(i)?detail:null}));
    delete s.clues;
   }
   if(phase==='reveal'){Object.assign(s,{reply:r.reply,why:r.why,answers:r.polls.map(p=>p.correct)});if(!index&&(!g.mode||g.mode==='month')){const homes=s.teams.length*10;s.pool={homes,total:homes*60,payout:600,remaining:homes*60-600}}}
 }
 return s;
}
async function api(req,db){
 const url=new URL(req.url),a=url.pathname.slice(5),t=req.headers.get('X-Device')||'';
 need(/^[0-9a-f]{48}$/.test(t),'Open the game in a browser to join.');
 need(req.method===(['board','state'].includes(a)?'GET':'POST'),'Invalid method.');
 const raw=req.method==='GET'?'{}':await req.text();need(raw.length<4096,'Request too large.');
 let b;try{b=JSON.parse(raw)}catch{need(false,'Invalid request.')}need(b&&typeof b==='object','Invalid request.');
 if(a==='create'){
   for(let i=0;i<12;i++){
    let found=await db.prepare('SELECT code FROM rooms WHERE host=?').bind(t).first();if(found)return found;
    const code=Array.from(crypto.getRandomValues(new Uint8Array(5)),x=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[x%32]).join('');
    await db.prepare('INSERT OR IGNORE INTO rooms(code,host,data) VALUES(?,?,?)').bind(code,t,JSON.stringify(b.kind==='roulette'?rrCreate(b.solo===true,t,b.mixed===true,b):b.kind==='festival'?newFestival(b.solo===true,t):b.kind==='boss'?bossInitial():initial())).run();
   }need(false,'Could not reserve a room. Try again.');
 }
 const code=String(b.code??url.searchParams.get('code')??'').trim().toUpperCase();
 need(/^[A-Z2-9]{5}$/.test(code),'Enter the five-character room code.');
 for(let i=0;i<30;i++){
  const row=await db.prepare('SELECT * FROM rooms WHERE code=?').bind(code).first();need(row,'Room not found. Check the projector code.');
  const g=JSON.parse(row.data),isHost=row.host===t;if(b.kind==='festival')need(g.kind==='festival','Use the Weekend Wreckers room code on the projector.');if(b.kind==='roulette'||url.searchParams.get('kind')==='roulette'||a==='board')need(g.kind==='roulette','Enter a Risk Roulette room code.');const read=g.kind==='roulette'?rrSnapshot:g.kind==='festival'?festivalSnapshot:g.kind==='boss'?bossSnapshot:snapshot;
  if(g.kind==='roulette'&&rrExpire(g)){
   const updated=await db.prepare('UPDATE rooms SET data=?,revision=revision+1 WHERE code=? AND revision=?').bind(JSON.stringify(g),code,row.revision).run();
   if(!updated.meta.changes)continue;
   return rrSnapshot(g,code,t,isHost,a==='board');
  }
  if(a==='board')return rrSnapshot(g,code,t,false,true);
  if(a==='state')return read(g,code,t,isHost);
  if(g.kind==='roulette')rrModify(a,b,g,t,isHost);else if(g.kind==='festival')festivalModify(a,b,g,t,isHost);else if(g.kind==='boss')bossModify(a,b,g,t,isHost);else modify(a,b,g,t,isHost);
  const out=await db.prepare('UPDATE rooms SET data=?,revision=revision+1 WHERE code=? AND revision=?').bind(JSON.stringify(g),code,row.revision).run();
  if(out.meta.changes)return read(g,code,t,isHost);
 }need(false,'Room busy. Please try again.');
}
export default {async fetch(req,env){
 const url=new URL(req.url);if(url.pathname.startsWith('/api/')){
  try{return Response.json(await api(req,env.DB),{headers:{'Cache-Control':'no-store'}})}
  catch(e){return Response.json({error:e instanceof GameError?e.message:'Room temporarily unavailable. Try again.'},{status:e instanceof GameError?400:503})}}
 const path=url.pathname==='/'&&(url.searchParams.has('teacher')||url.searchParams.has('room'))?'/classroom':url.pathname;
 const route=path==='/'&&(url.searchParams.has('host')||url.searchParams.has('join'))?'/raid':path;
 const key=route==='/'&&(url.searchParams.has('director')||url.searchParams.has('crew'))?'/weekend':route;
 const asset=Object.hasOwn(ASSETS,key)?ASSETS[key]:null;
 return asset?new Response((/^(image|font)\//.test(asset[0]))?Uint8Array.from(atob(asset[1]),c=>c.charCodeAt(0)):asset[1],{headers:{'Content-Type':asset[0],'Cache-Control':'no-cache'}}):new Response('Not found',{status:404})
}};
