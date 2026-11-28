const app=document.querySelector('#app');
const errorBox=document.querySelector('#error');
const context=document.querySelector('#context');
const params=new URLSearchParams(location.search);
const director=params.has('director');
let code=(params.get('director')||params.get('crew')||'').trim().toUpperCase();
let state=null, signature='',busy=false,version=0,clockOffset=0;
const cash=n=>n<0?'−$'+(-n).toLocaleString('en-CA'):'$'+n.toLocaleString('en-CA');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function key(keyName){
 let v=localStorage.getItem(keyName);
 if(!v){v=Array.from(crypto.getRandomValues(new Uint8Array(24)),x=>x.toString(16).padStart(2,'0')).join('');localStorage.setItem(keyName,v)}
 return v;
}
function entry(){
 const invited=params.has('crew')&&/^[A-Z2-9]{5}$/.test(code);
 const input=invited?'<p class="eyebrow">Room '+esc(code)+'</p>':'<label class="field" for="code">Room code</label><input id="code" name="code" required maxlength="5" autocomplete="off" autocapitalize="characters" placeholder="From the projector">';
 app.innerHTML='<div class="landing"><div class="poster"><img fetchpriority="high" src="/mascot-party.webp" alt="Big Tax Man, FinLit’s pinstriped mascot, runs the block party from his insurance desk"><div class="poster-copy"><h1 class="poster-title">Weekend<br><em>Wreckers</em></h1><p>Big Tax Man gives you $1,500. Can your crew get the show to opening night?</p></div></div><div class="ticket"><h2>Join the show</h2><form id="join">'+input+'<label class="field" for="name">Crew name</label><input id="name" name="name" required maxlength="24" placeholder="Name your crew" autocomplete="off"><button class="wide">Join with this phone</button></form>'+(!invited?'<div class="aux"><button data-act="host">Host a class</button><button data-act="solo">Try it solo</button></div>':'')+'</div></div><p class="arrival-strip"><b>One phone per crew.</b> Choose what to protect, then face four surprises before doors open.</p>';
}
function qr(url){
 const m=new RoomQR(-1,0);m.addData(url);m.make();const n=m.getModuleCount();let path='';
 for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(m.isDark(y,x))path+='M'+(x+4)+' '+(y+4)+'h1v1h-1z';
 return '<svg class="qr" role="img" aria-label="Scan to join the show" viewBox="0 0 '+(n+8)+' '+(n+8)+'"><rect width="100%" height="100%" fill="white"/><path d="'+path+'"/></svg>';
}
function hud(p){
 return '<div class="hud"><span>Cash<b>'+cash(p.cash)+'</b></span><span>Debt due<b>'+cash(p.debt)+'</b></span><span>Crowd<b>'+p.fans+'</b></span></div>';
}
function stage(p){
 const act=(n,alt)=>'<img src="/act-'+n+'.webp" alt="'+alt+'">';
 const list=[p.dj?'DJ':null,p.opener?'Acoustic opener':null,!p.dj&&!p.opener?'Community open mic':null,p.speakers?'Speakers ready':'Unamplified'].filter(Boolean);
 return '<div class="stage">'+(p.dj?act(0,'DJ at the decks'):'')+(p.opener?act(1,'Acoustic guitarist'):'')+(!p.dj&&!p.opener?'<b>Open mic</b>':'')+(p.speakers?act(2,'Speaker stack'):'')+'</div><p class="actlist">'+list.join(' · ')+'</p>';
}
function backstage(p){
 return '<aside><div class="box"><h2>Your stage</h2>'+stage(p)+'<div class="goal"><p class="eyebrow">Secret goal · 25 points</p><h3>'+esc(p.goal)+'</h3><p class="cue">'+esc(p.mission)+'</p></div></div></aside>';
}
function roomLobby(s){
 if(!s.host)return '<div class="layout"><section class="board"><p class="eyebrow">On the bill · room '+s.code+'</p><h1 class="crewname">'+esc(s.me.name)+'</h1><p>Your host will start soundcheck. You’ve booked the venue, DJ and speakers for $800.</p>'+hud(s.me)+'</section>'+backstage(s.me)+'</div>';
 const url=location.origin+'/?crew='+s.code;
 return '<div class="layout"><section class="board"><p class="eyebrow">Crew check-in</p><h1>Scan to join.</h1><p>One phone per crew. Pick a name and you’re on the bill.</p>'+qr(url)+mascot('Get your crew on the bill. One phone runs the whole show.')+'<p class="lobbycode">'+s.code+'</p><p><a href="'+url+'">Open crew join link</a></p></section><aside class="box"><h2>'+s.crews.length+' '+(s.crews.length===1?'crew':'crews')+' on the bill</h2>'+s.crews.map(p=>'<div class="row"><strong>'+esc(p.name)+'</strong></div>').join('')+'<button class="wide" data-act="advance" '+(!s.crews.length?'disabled':'')+'>Start soundcheck</button><p class="cue">Each crew gets 45 seconds to choose. Reveal sooner when everyone is ready.</p></aside></div>';
}
function mascot(note){
 return '<div class="mascot-note"><span class="mascot-mark" aria-hidden="true"></span><div><b>Big Tax Man</b><p>'+esc(note)+'</p></div></div>';
}
function poolView(s){
 if(!s.pool)return '';
 const {reserve,premiums,claims}=s.pool;
 return '<section class="box pool"><h2>Insurance pool</h2><p class="cue">In this simulation, Big Tax Man starts with a reserve. Premiums go into one pool and covered payouts come out of it.</p><dl><div><dt>Starting reserve</dt><dd>'+cash(reserve)+'</dd></div><div><dt>Premiums collected</dt><dd>'+cash(premiums)+'</dd></div><div><dt>Claims paid</dt><dd>'+cash(claims)+'</dd></div><div><dt>Pool balance</dt><dd>'+cash(reserve+premiums-claims)+'</dd></div></dl></section>';
}
const cue=s=>s.index===0?'Reveal first event':s.index===4?'Open the gates':'Reveal next event';
function hostView(s){
 const ready=s.crews.filter(p=>p.locked).length;
 return '<div class="layout"><section class="board"><p class="eyebrow">'+s.scene.label+' · '+s.scene.time+'</p><h1>'+esc(s.scene.title)+'</h1><p class="story">'+esc(s.scene.story)+'</p>'+mascot(s.scene.note)+'<p class="cue">Doors at 7 PM · <span class="clock"></span> discussion time</p><button data-act="advance" class="wide" id="advance">'+cue(s)+'</button><p class="cue" id="advance-hint"></p></section><aside class="box"><h2>'+ready+' of '+s.crews.length+' ready</h2>'+s.crews.map(p=>'<div class="row"><div><strong>'+esc(p.name)+'</strong><br><small>'+cash(p.cash)+' cash · '+cash(p.debt)+' debt · '+p.fans+' people</small></div><small>'+esc(p.locked?p.latest.label:'Choosing…')+'</small></div>').join('')+'</div>'+poolView(s)+'</aside></div>';
}
function receipt(p){
 if(!p.latest)return '';
 return '<div class="receipt"><span class="seal">'+esc(p.latest.stamp??'Logged')+'</span><strong>'+esc(p.latest.label)+'</strong><p>'+esc(p.latest.detail)+(p.latest.automatic?' Your crew used the free fallback.':'')+'</p></div>';
}
function playerView(s){
 const p=s.me;
 const controls=p.locked?'<div class="feedback"><p class="eyebrow">'+(p.latest.stamp==='Loss prevented'?'Your plan worked':'Move saved')+'</p>'+receipt(p)+(s.solo?'<button data-act="advance">'+cue(s)+'</button>':'<p>Watch the projector for the next reveal.</p>')+'</div>':
 '<p class="story">'+esc(s.scene.story)+'</p><div class="choices">'+p.options.map(o=>'<button class="move" data-act="choose" data-move="'+o.id+'" '+(!o.available?'disabled':'')+'><b>'+esc(o.label)+'</b><span>'+esc(o.detail)+(!o.available?' · Over budget':'')+'</span></button>').join('')+'</div>';
 return '<div class="topline"><b class="crewname">'+esc(p.name)+'</b><span class="mini-stage" aria-hidden="true">'+(p.dj?'<img src="/act-0.webp" alt="">':'')+(p.opener?'<img src="/act-1.webp" alt="">':'')+(p.speakers?'<img src="/act-2.webp" alt="">':'')+'</span><span class="stamp">'+s.scene.time+'</span></div><div class="layout"><section class="board"><p class="eyebrow">'+s.scene.label+(s.solo?'':' · <span class="clock"></span>')+'</p><h1>'+esc(s.scene.title)+'</h1>'+hud(p)+controls+mascot(s.scene.note)+'</section>'+backstage(p)+'</div>';
}
function finalView(s){
 const ordered=[...s.crews].sort((a,b)=>b.points-a.points||a.name.localeCompare(b.name));
 const p=s.me;
 return '<div class="layout"><section class="board"><p class="eyebrow">7:00 PM · Doors open</p><h1>'+(!p?'The final ledger.':'Your show is live.')+'</h1>'+(p?stage(p)+'<div class="hud"><span>Tickets sold<b>'+p.fans+'</b></span><span>Closing cash<b>'+cash(p.net)+'</b></span><span>Score<b>'+p.points+'</b></span></div><p>'+cash(p.cash)+' cash + '+cash(p.tickets)+' at the door − '+cash(p.debt)+' in debt.</p><p class="cue">'+esc(p.goal)+' · '+(p.bonus?'Goal earned (+25)':'Goal missed')+'</p>':'<img class="closeart" src="/mascot-party.webp" alt="Big Tax Man at the block party">')+mascot('Doors are open. I’ve added the ticket money and settled the bills.')+'<details><summary>How scoring works</summary><p>Tickets bring in $5 per attendee. Score one point per attendee, 15 per act, one per full $20 of closing cash and 25 for your secret goal. Tied scores share a place.</p></details><a href="/" class="button">Back to the lobby</a></section><aside class="box"><h2>Tonight’s crews</h2><ol class="scores">'+ordered.map(x=>'<li><span class="rank">#'+(ordered.filter(y=>y.points>x.points).length+1)+'</span> <b>'+esc(x.name)+'</b> · '+x.points+' pts<br><small>'+x.acts+' '+(x.acts===1?'act':'acts')+' · '+x.fans+' attendees · '+cash(x.net)+' after bills</small></li>').join('')+'</ol></aside></div>';
}
function clock(){
 if(state?.phase!=='play')return;
 const left=Math.max(0,Math.ceil(state.deadline-(Date.now()/1000+clockOffset)));
 document.querySelectorAll('.clock').forEach(x=>x.textContent=left+'s');
 const next=document.querySelector('#advance');
 if(next){
  const missing=state.crews.filter(p=>!p.locked).length;
  next.disabled=busy||!!(left&&missing);
  document.querySelector('#advance-hint').textContent=missing?(left?'Waiting for '+missing+' crew'+(missing===1?'':'s')+'.':'Unanswered crews take the free fallback when you reveal.'):'Everyone is ready.';
 }
}
function apply(s){
 if(s.kind!=='festival')throw Error('Use the Weekend Wreckers room code from the projector.');
 const changed=!state||s.step!==state.step;
 state=s;clockOffset=s.now-Date.now()/1000;
 const sig=JSON.stringify({...s,now:0});
 if(sig!==signature){
  signature=sig;
  context.textContent=s.solo?'Solo soundcheck':(s.host?'Projector':'Crew')+' · '+s.code;
  app.innerHTML=s.phase==='lobby'?roomLobby(s):s.phase==='end'?finalView(s):s.host&&!s.solo?hostView(s):playerView(s);
  if(changed)window.scrollTo(0,0);
 }
 clock();
}
async function api(action,body={},token){
 const res=await fetch('/api/'+action+'?code='+encodeURIComponent(code),{method:action==='state'?'GET':'POST',headers:{'X-Device':token??(director?localStorage.getItem('ww.host.'+code):key('ww.crew'))??''},body:action==='state'?undefined:JSON.stringify({code,kind:'festival',step:state?.step,...body})});
 const s=await res.json();if(!res.ok)throw Error(s.error||'Room unavailable. Try again.');return s;
}
async function act(action,data={}){
 if(busy)return;busy=true;version++;errorBox.textContent='';app.setAttribute('aria-busy','true');
 try{
  if(action==='host'||action==='solo'){
   const pending='ww.pending.'+action,token=key(pending),r=await api('create',{solo:action==='solo'},token);
   localStorage.setItem('ww.host.'+r.code,token);localStorage.removeItem(pending);location.assign('/?director='+r.code);return;
  }
  const s=await api(action,data);
  if(action==='join'){code=s.code;history.replaceState({},'','/?crew='+code)}
  apply(s);
 }catch(e){errorBox.textContent=e.message}finally{busy=false;app.removeAttribute('aria-busy');clock()}
}
app.addEventListener('submit',e=>{e.preventDefault();const f=new FormData(e.target);act('join',{name:f.get('name').trim(),code:(f.get('code')||code).trim().toUpperCase()})});
app.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(b&&!b.disabled)act(b.dataset.act,{move:b.dataset.move})});
async function sync(){
 if(code&&(state||director)&&!busy){
  const v=version;
  try{const s=await api('state');if(!busy&&v===version){apply(s);if(errorBox.dataset.network){errorBox.textContent='';delete errorBox.dataset.network}}}
  catch(e){if(v===version){errorBox.textContent=e.message;errorBox.dataset.network='1'}}
 }
 setTimeout(sync,1200);
}
async function init(){
 if(params.has('crew')){try{apply(await api('state'))}catch{entry()}}
 else if(!director)entry();
 sync();setInterval(clock,500);
}
init();
