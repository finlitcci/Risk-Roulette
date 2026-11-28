const main=document.querySelector('#app'),modal=document.querySelector('#dialog'),message=document.querySelector('#message');
const q=new URLSearchParams(location.search),desk=q.has('desk'),board=q.has('display'),invited=q.has('play');
document.body.classList.toggle('player-view', !desk && !board);
let code=(q.get('desk')||q.get('display')||q.get('play')||'').trim().toUpperCase();
let state,stamp='',working=false,offset=0,catalog=null,selected=[11,22,31,51,41],lastAnimation='',audioCtx,errTimer;
const namedSlots=['First case','Second case','Third case','Fourth case','Final case'];
const localFile=location.protocol==='file:';
const colors=['#43856a','#d69c43','#be5a4c','#748cc0'];
const s=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dollars=n=>(n<0?'−':'')+'$'+Math.abs(n).toLocaleString('en-CA',{maximumFractionDigits:2});
const signed=n=>(n>0?'+':'')+dollars(n);
const art=(name,cl='',alt='')=>'<img class="'+cl+'" src="/rr-art/'+name+'.webp" alt="'+s(alt)+'">';
const btn=(a,label,cl='',attrs='')=>'<button data-action="'+a+'" class="'+cl+'" '+attrs+'>'+label+'</button>';
const phaseName={lobby:'Open lobby',plan:'Choose a plan',spin:'Wheel reveal',receipt:'Settle the bill',end:'Year-end ledger'};
function readKey(k){try{return localStorage.getItem('risk.'+k)}catch{return null}}
function setKey(k,v){localStorage.setItem('risk.'+k,v)}
function token(k){let v=readKey(k);if(!v){v=Array.from(crypto.getRandomValues(new Uint8Array(24)),x=>x.toString(16).padStart(2,'0')).join('');setKey(k,v)}return v}
function alertUser(txt){clearTimeout(errTimer);message.textContent=txt;if(txt)errTimer=setTimeout(()=>message.textContent='',7000)}
function dialog(html){document.querySelector('#dialogBody').innerHTML=html;if(!modal.open)modal.showModal()}
function qr(url){const m=new RoomQR(-1,0);m.addData(url);m.make();const n=m.getModuleCount();let path='';for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(m.isDark(y,x))path+='M'+(x+4)+' '+(y+4)+'h1v1h-1z';return '<svg class="qr" aria-label="Scan to join room '+s(code)+'" role="img" viewBox="0 0 '+(n+8)+' '+(n+8)+'"><rect width="100%" height="100%" fill="white"/><path d="'+path+'"/></svg>'}
const characters=['Gold Ledger','Ruby Ace','Mint Marshall','Blue Chip'];
function portrait(index,cl='portrait'){return art('crew-'+(index||0),cl,characters[index||0])}
function cast(){
 return '<fieldset class="cast"><legend>Choose your character</legend>'+characters.map((name,i)=>'<label><input type="radio" name="avatar" value="'+i+'" '+(i===0?'checked':'')+'>'+portrait(i)+'<span>'+name+'</span></label>').join('')+'</fieldset>';
}
let schedule={mode:'days',limit:5};
function setupFields(){return '<div class="bank"><label>Finish after<select name="mode"><option value="days">A number of days</option><option value="time">A time limit</option></select></label><label><span id="limitLabel">Days (1–20)</span><input name="limit" type="number" min="1" max="20" value="5" required></label></div>'}
function setupDialog(solo){dialog('<form id="setup" data-solo="'+solo+'" class="stack"><p class="eyebrow">Game setup</p><h2>Set the finish line</h2>'+setupFields()+(solo?cast():'')+'<button>'+(solo?'Play solo':'Open classroom lobby')+'</button></form>')}
function intro(){
 const resume=readKey('resume'),valid=/^(desk|play)=[A-Z2-9]{5}$/.test(resume||'');
 main.innerHTML='<section class="hero"><div class="hero-copy"><p class="kicker">Big Tax Man presents</p><h1 class="wordmark">Risk<em>Roulette</em></h1><p>Start with $1,000. Protect your money and finish on top.</p></div><div class="poster-art"><div class="disc"></div>'+art('spin-wheel')+'</div></section><div class="entry-layout">'+(localFile?'':'<form id="join" class="stack"><h2>Join '+(invited?'room '+s(code):'the game')+'</h2><div class="bank">'+(invited?'<input name="code" type="hidden" value="'+s(code)+'">':'<label>Room code<input required name="code" maxlength="5" placeholder="5 characters"></label>')+'<label>Crew name<input name="name" required maxlength="24" placeholder="Name your crew"></label></div>'+cast()+'<button>Join game</button></form>')+'<aside class="panel stack"><h2>Solo run</h2><p>Pick a character and race the wheel.</p>'+btn('solo','Play solo')+(valid?'<p><a href="?'+resume+'">Return to room '+s(resume.split('=')[1])+'</a></p>':'')+'</aside></div>';
 if(localFile)document.querySelector('#hostnav').hidden=true;
}
function help(){dialog('<div class="stack"><h2>How to win</h2><ol class="steps"><li>Start with $1,000. Check today’s chances and the cost of each loss.</li><li>Preview a plan, then lock your choice. Coverage costs money up front.</li><li>Everyone gets the same spin. Pay the uncovered bill. Any amount beyond your wallet becomes debt.</li><li>'+(state&&state.shifts===false?'This saved game uses its original daily allowance.':state&&!state.tactile?'Finish a shift to earn $120.':'Finish a shift for $90 plus a precision tip of up to $60. Everyone gets the same job today.')+' Highest cash minus debt wins. '+(!state||state.tactile?'At the finish, a cash tie goes to the crew with the best single shift. An exact tie goes to the lowest ticket in a random draw.':'Equal balances share a place.')+'</li></ol><p>Each day’s clue changes the wheel before you choose. Weigh the size of a loss as well as its chance. All prices and odds are fictional.</p>'+btn('dismiss','Got it')+'</div>')}
function roomHref(role){return (localFile?location.href.split('?')[0]:location.origin+'/')+'?'+role+'='+encodeURIComponent(code)}
async function api(action,body={},auth){
 const get=['state','board'].includes(action);
 const key=auth??(desk?readKey('host.'+code):token('player'));
 const r=await fetch('/api/'+action+(get?'?kind=roulette&code='+encodeURIComponent(code):''),{method:get?'GET':'POST',headers:{'X-Device':key||'','Content-Type':'application/json'},body:get?undefined:JSON.stringify({kind:'roulette',code,step:state?.step,...body}),cache:'no-store'});
 let data;
 try { data=await r.json(); }
 catch { throw Error('The game server could not open this room. Ask your host to check the Worker deployment.'); }
 if(!r.ok)throw Error(data.error||'The room did not respond.');return data;
}
async function create(solo,mixed=false,avatar=0){
 const k=solo?'solo':'class',id=token('pending.'+k),r=await api('create',{solo,mixed,avatar,...schedule},id);setKey('settings.'+r.code,JSON.stringify(schedule));setKey('host.'+r.code,id);setKey('resume','desk='+r.code);localStorage.removeItem('risk.pending.'+k);location.assign((localFile?location.pathname:'/')+'?desk='+r.code);
}
const line=(a,b,cl='')=>'<div class="ledger-line '+cl+'"><span>'+s(a)+'</span><b>'+s(b)+'</b></div>';
function hud(p){return '<div class="hud player-hud">'+portrait(p.avatar)+'<span>Wallet<b>'+dollars(p.cash)+'</b></span><span>Debt<b>'+dollars(p.debt)+'</b></span><span>Place<b>#'+(p.rank||1)+'</b></span></div>'}
function headbar(v){
 return '<div class="scenehead"><b>'+(v.phase==='lobby'?'Classroom lobby':v.phase==='end'?'Final standings':'Day '+(v.index+1)+(v.mode==='time'?' · <span class="game-clock"></span>':' of '+(v.limit||5)))+'</b><span>'+s(v.solo?'Solo':board?'Projector':'Room '+v.code)+'</span></div>';
}
function hostTools(v){
 if(!desk||v.solo)return '';
 return '<div class="toolbar host-links">'+(localFile?'':'<a href="'+roomHref('display')+'" target="_blank" rel="noopener">Open projector</a>')+btn('event','Class event','quiet',(['receipt','lobby'].includes(v.phase)?'':'hidden'))+(v.phase!=='lobby'&&v.phase!=='end'?btn('pause',v.paused?'Resume':'Pause','outline'):'')+(v.phase==='plan'?btn('extend','Add 30 sec','outline'):'')+(v.phase!=='end'?btn('end','End game','quiet'):'')+'</div>';
}
function roster(v){return v.roster?.length?'<details><summary>Crews in the room ('+v.count+')</summary><ul class="roster">'+v.roster.map(p=>'<li>'+s(p.name)+(v.phase==='plan'?(p.locked?' · locked':' · choosing'):'')+'</li>').join('')+'</ul></details>':''}
function lobby(v){
 if(v.me&&!desk)return '<section class="board-hero stack">'+art('welcome','side-art')+'<p class="eyebrow">Checked in</p><h1>'+s(v.me.name)+'</h1><p class="waiting">Waiting for your teacher to start.</p><div class="clear"></div>'+hud(v.me)+'<p>Read the odds and choose what to protect before Big Tax Man spins.</p></section>';
 if(localFile)return '<section class="board-hero stack">'+art('welcome','side-art')+'<p class="eyebrow">Offline teacher desk</p><h1>Paper classroom</h1><p>Project this screen. Crews record plans and receipts on their play sheets.</p><div class="actions">'+btn('paper','Start paper session')+btn('deck','Choose cases','secondary')+'</div></section>';
 return '<section class="lobby board-hero"><div class="stack"><p class="eyebrow">Scan to join your class</p><h1 class="roomcode">'+s(v.code)+'</h1><p><b>'+v.count+'</b> '+(v.count===1?'crew':'crews')+' joined · One phone per crew</p>'+(desk?(btn('start','Start game','',v.count?'':'disabled')):'')+'</div>'+art('welcome','lobby-art')+'<div class="qr-wrap">'+qr(roomHref('play'))+'</div></section>'+(desk?'<div class="columns"><div class="stack"><h2>Teacher desk</h2><p>One shared spin per day. The standings update when the bills settle.</p><div class="actions">'+btn('deck','Choose cases','secondary')+'<span class="muted" id="deckNote">'+(selected.join()=== '11,22,31,51,41'?'Starter year selected':'Custom year selected')+'</span></div>'+roster(v)+'</div><aside class="panel stack small"><h3>Put the wheel on the wall</h3><p class="sub">Project the class view. Run the game from this tab.</p>'+hostTools(v)+'<a href="'+roomHref('play')+'" target="_blank" rel="noopener">Student join link</a></aside></div>':'<p class="layout-pad project-prompt">Choose a crew name on your phone. Your teacher will start the year.</p>');
}
function dial(v){
 let deg=0;const c=v.card,pieces=c.odds.map(([p],i)=>{const from=deg;deg+=p*3.6;return colors[i]+' '+from+'deg '+deg+'deg'});
 const stop=v.draw?1440+(360-(v.draw.draw-.5)*3.6):0,key=v.code+'-'+v.index;
 const animate=v.phase==='spin'&&lastAnimation!==key;if(animate){lastAnimation=key;playTicks()}
 return '<aside class="wheelzone"><h2>Risk wheel</h2><div class="wheel-shell"><div class="wheel '+(animate?'turn':'')+'" style="background:conic-gradient('+pieces.join(',')+');--stop:'+stop+'deg"></div><div class="dial-center"><b>'+(v.draw?s(v.draw.draw):'100')+'</b><small>'+(v.draw?'draw':'slots')+'</small></div></div><ul class="legend">'+c.odds.map(([p,name],i)=>'<li><span><i class="swatch" style="background:'+colors[i]+'"></i>'+s(name)+'</span><b>'+p+'%</b></li>').join('')+'</ul></aside>';
}
function controls(v){
 if(!desk||v.solo&&v.phase==='plan')return '';
 const a={plan:'spin',spin:'receipts',receipt:'next'}[v.phase];if(!a)return '';
 return '<div class="toolbar">'+btn(a,{plan:'Spin the wheel',spin:'Show receipts',receipt:v.mode!=='time'&&v.index+1>=(v.limit||5)?'Show podium':'Next day'}[v.phase],'',v.paused||(v.solo&&v.pending)?'disabled':'')+'</div>';
}
function terms(c){return '<details><summary>Read the case terms</summary><p>'+s(c.terms)+'</p><p>'+s(c.wheel)+'</p></details>'}
function caseTop(c,pose){return '<div class="case-intro">'+art(pose||c.art)+'<p class="eyebrow">'+s(c.group)+'</p><h1>'+s(c.title)+'</h1><p>'+s(c.setup)+'</p></div>'}
function progress(v){if(v.paper&&!v.count)return '<p class="note">Crews, mark your plan on paper. The teacher spins when everyone is ready.</p>';return '<div class="stack small"><h3>'+v.locked+' of '+v.count+' crews locked in</h3><div class="bar"><i style="width:'+(v.count?100*v.locked/v.count:0)+'%"></i></div><p class="muted">'+(v.locked===v.count?'All plans are in.':v.paused?'Decision time paused.':'Discussion timer · <b class="clock"></b>. Crews can choose until the teacher spins.')+'</p></div>'}
let draft={};
function draftFor(v){
 const key=v.code+'-'+v.index;
 if(draft.key!==key)draft={key,choice:null,outcome:null,inspected:false};
 return draft;
}
function originalBill(c,r){if(c.id===73&&c.plans[0].name==='Take fixed loan'&&r.choice!==2)return 250;return c.householdNeed?.[r.outcome]??rrMoney(r.due+r.paid)}
function sampleFor(c,choice){
 const o=c.plans[choice];
 // Lead with a covered event when possible, otherwise show the more likely loss.
 const losses=c.odds.map((_,i)=>i).slice(1);
 const guarded=losses.filter(i=>o.paid?.[i]>0||o.due[i]<(c.plans.find(p=>p.name==='Pay out of pocket')?.due[i]??0));
 return (guarded.length?guarded:losses).sort((a,b)=>c.odds[b][0]-c.odds[a][0])[0];
}
function billStory(c,r){
 const baseline=c.plans.find(p=>p.name==='Pay out of pocket'||p.name==='Proceed without checking');
 const gross=baseline?.due[r.outcome]??originalBill(c,r);
 if(r.choice<0)return '';
 if(!gross&&!r.due&&!r.paid)return r.outcome===0?'No loss on this spin.':'There’s nothing to pay for this outcome.';
 if(r.paid)return 'The bill is '+dollars(gross)+'. Your cover pays '+dollars(r.paid)+'.';
 if(r.newDebt>r.gap&&r.due===0)return 'The repair costs '+dollars(gross)+'. Financing adds '+dollars(r.newDebt)+' to debt, including the fee.';
 if(gross>r.due)return 'Your choice prevents '+dollars(gross-r.due)+' of the '+dollars(gross)+' loss.';
 return 'You cover the full '+dollars(gross)+' bill.';
}
function billSummary(c,r,preview=false,affordable=true){
 const unpaid=r.gap||0;
 return '<p>'+s(billStory(c,r))+'</p><div class="bill-bottom">'+line(r.newDebt>r.gap?'Due from your wallet today':preview?'You would owe':'You owe',dollars(r.due),'bill-emphasis')+
 (r.income?line('Other earnings','+'+dollars(r.income)):'')+
 (unpaid&&affordable?line('Added to debt',dollars(unpaid)):'')+(affordable?line(preview?'Wallet if this happens':'Wallet left',dollars(r.cash)):'')+'</div>';
}
function preview(v,d){
 const c=v.card,o=c.plans[d.choice];if(!o)return '';
 const affordable=o.price<=v.me.cash;
 const i=d.outcome??sampleFor(c,d.choice),r=rrBill(c,d.choice,i,Math.max(v.me.cash,o.price));
 return '<section class="plan-preview stack small" aria-label="Selected plan"><h3>'+s(o.name)+'</h3><p class="quote-pay">Pay <b>'+dollars(o.price)+'</b> now · '+(affordable?dollars(v.me.cash-o.price)+' left after buying':'You need '+dollars(o.price-v.me.cash)+' more to buy this.')+'</p>'+
 '<label>If the wheel lands on<select id="sampleOutcome">'+c.odds.map(([pct,label],j)=>'<option value="'+j+'" '+(j===i?'selected':'')+'>'+s(label)+' · '+pct+'%</option>').join('')+'</select></label>'+
 billSummary(c,r,true,affordable)+'<details><summary>What this choice covers</summary><p>'+s(c.terms)+'</p><p>Largest bill you could owe: '+dollars(Math.max(...o.due))+'.</p></details>'+
 btn('pick',o.price>v.me.cash?'Need '+dollars(o.price-v.me.cash)+' more':'Lock plan · '+dollars(o.price),'lock-plan','data-index="'+d.choice+'" '+(v.paused||o.price>v.me.cash?'disabled':''))+'</section>';
}
function forecast(c){
 const f=c.forecast;
 if(!f||f.before===undefined)return '';
 const [chance,label]=c.odds[f.target];
 return '<aside class="day-clue"><strong>Today’s clue</strong><p>'+s(f.story)+'</p><span>'+s(label)+' · '+f.before+'% → <b>'+chance+'%</b></span></aside>';
}
function choices(v){
 const p=v.me,c=v.card;if(!p)return (c.evidence?'<blockquote class="evidence">'+s(c.evidence)+'</blockquote>':'')+progress(v);
 if(p.pick!==null)return '<div class="note"><b>Plan locked · '+s(c.plans[p.pick]?.name||'Case unfunded')+'</b><p>Waiting for the class spin.</p></div>';
 const d=draftFor(v);
 const evidence=c.evidence?'<section class="evidence"><p class="eyebrow">Case evidence</p>'+(d.inspected?'<blockquote>'+s(c.evidence)+'</blockquote>':btn('inspect','Inspect '+(c.id<=60?'message':'account evidence'),'secondary'))+'</section>':'';
 if(c.evidence&&!d.inspected)return evidence;
 return evidence+'<div class="stack small"><h2>'+ (c.evidence?'Choose your response':c.art==='credit-shortfall'?'Compare your options':'Choose a plan')+'</h2><div class="options">'+c.plans.map((o,i)=>btn('preview','<span>'+s(o.name)+'</span><b>'+dollars(o.price)+'</b>','opt','aria-pressed="'+(i===d.choice)+'" data-index="'+i+'" '+(v.paused?'disabled':''))).join('')+'</div>'+preview(v,d)+(c.plans.every(o=>o.price>p.cash)?btn('pick','Lock unfunded case · 0 pts','secondary','data-index="-1" '+(v.paused?'disabled':'')):'')+'</div>';
}
function receipt(r,c){
 return '<div class="receipt"><span class="stamp">'+s(r.unsubmitted?'Default plan':'Filed by Big Tax Man')+'</span><h2>Your receipt</h2><p>'+s(c.plans[r.choice]?.name||'No plan')+' · '+dollars(r.price)+' paid up front</p>'+billSummary(c,r)+'</div>';
}
function compare(c,outcome){
 const columns=c.plans.map(o=>'<article><h3>'+s(o.name)+'</h3>'+line('Paid up front',dollars(o.price))+line('Benefits',dollars(o.paid?.[outcome]||0))+line('Your bill',dollars(o.due[outcome]))+(o.income?line('Money in',dollars(o.income[outcome])):'')+(o.debt?line('Debt added',dollars(o.debt[outcome])):'')+'</article>');
 return '<section class="stack small"><h3>Same spin, different bills</h3><div class="plan-columns">'+columns.join('')+'</div></section>';
}
function oddsStrip(c){return '<div class="odds-strip" aria-label="Chances before you choose">'+c.odds.map(([pct,label],i)=>'<span><i style="background:'+colors[i]+'"></i><b>'+pct+'%</b> '+s(label)+'</span>').join('')+'</div>'}
function playTicks(){
 if(!audioCtx||readKey('sound')!=='on')return;
 for(let i=0;i<10;i++){const start=audioCtx.currentTime+i*.075+i*i*.009,osc=audioCtx.createOscillator(),gain=audioCtx.createGain();osc.type='sine';osc.frequency.value=i===9?660:230;gain.gain.setValueAtTime(.07,start);gain.gain.exponentialRampToValueAtTime(.0001,start+.06);osc.connect(gain);gain.connect(audioCtx.destination);osc.start(start);osc.stop(start+.065)}
}
function screenTools(){return '<div class="toolbar">'+(document.fullscreenEnabled?btn('fullscreen','Full screen','outline'):'')+(typeof AudioContext==='function'?btn('sound',audioCtx&&readKey('sound')==='on'?'Mute wheel':'Enable wheel sound','outline'):'')+'</div>'}
function renderRound(v){
 const c=v.card,p=v.me;let body='';
 if(v.phase==='plan')body='<p class="eyebrow">'+s(c.group)+'</p><h1>'+s(c.title)+'</h1><p class="mission"><b>Goal</b> '+s(c.goal)+'</p>'+(p?hud(p):'')+'<p>'+s(c.setup)+'</p>'+(c.grant?'<p class="note">This case adds '+dollars(c.grant)+' in daily earnings to each wallet.</p>':'') +forecast(c)+oddsStrip(c)+shiftPanel(v)+choices(v);
 if(v.phase==='receipt'){
  const r=p?.receipt;body='<p class="eyebrow">'+s(c.title)+' · Day '+(v.index+1)+'</p><h1>'+s(c.odds[v.draw.outcome][1])+'</h1>';
  if(r){
   body+='<div class="receipt-wrap">'+art(r.gap?'credit-shortfall':r.paid?'claim-paid':r.due?'loss-bill':'no-loss','receipt-mascot')+receipt(r,c)+'</div>';if(r.recovery===null)body+='<section class="stack small"><h3>Your gap is '+dollars(r.gap)+'</h3><p>Choose how to handle the remaining need.</p><div class="options">'+[['borrow','Borrow '+dollars(r.gap)+' · debt '+dollars(rrMoney(p.debt+r.newDebt+r.gap))+' · '+r.score+' pts'],['temporary','Temporary fix · '+Math.min(1,r.score)+' pt · debt '+dollars(rrMoney(p.debt+r.newDebt))],['unmet','Leave unmet · 0 pts · debt '+dollars(rrMoney(p.debt+r.newDebt))]].map(([a,label])=>btn('recover',label,'secondary','data-mode="'+a+'" '+(v.paused?'disabled':''))).join('')+'</div></section>';else body+=hud(p)+(p.previous&&p.previous!==p.rank?'<p class="note">'+(p.previous>p.rank?'Up ':'Down ')+Math.abs(p.rank-p.previous)+' places · Your bill '+dollars(r.due)+'</p>':'');
  }else{
   body+=(v.count?'<div class="stats"><span>Benefits paid<b>'+dollars(v.totals.payout)+'</b></span><span>Crew bills<b>'+dollars(v.totals.billed)+'</b></span><span>New debt<b>'+dollars(v.totals.debt)+'</b></span></div>':'')+compare(c,v.draw.outcome)+(v.count?'<h3>What crews chose</h3>':'')+(v.count?c.plans:[]).map((o,i)=>'<div class="split"><div><span>'+s(o.name)+'</span><b>'+v.split[i]+'</b></div><div class="bar"><i style="width:'+100*v.split[i]/Math.max(1,v.count)+'%"></i></div></div>').join('')+(v.unfiled?line('Default plan used',v.unfiled+' crews'):'')+(v.pending?'<p class="note">'+v.pending+' '+(v.pending===1?'crew is':'crews are')+' working through a shortfall.</p>':'');
  }
  body+='<div class="note"><p class="eyebrow">At the table</p><p>'+s(c.ask)+'</p></div>';
 }
 if(v.phase==='spin')return '<div class="playgrid reveal">'+dial(v)+'<section class="case stack reveal-result">'+art('spin-wheel','side-art')+'<p class="eyebrow">Big Tax Man · draw '+v.draw.draw+'</p><h1>'+s(c.odds[v.draw.outcome][1])+'</h1><p class="callout">'+(p&&p.pick!==null&&p.pick>=0?'“Your share of this bill is '+dollars(c.plans[p.pick].due[v.draw.outcome])+'. Let’s open the receipt.”':'“One spin for the room. Let’s see who covered this bill.”')+'</p>'+controls(v)+'</section></div>'+hostTools(v);
 return '<div class="playgrid"><section class="case stack">'+body+controls(v)+(desk&&!v.solo?roster(v):'')+'</section><div class="stack">'+dial(v)+(v.phase==='receipt'?(p?compare(c,v.draw.outcome):''):'')+'</div></div>'+hostTools(v);
}
function ranks(v,final=false){
 const rows=v.ranking||[],rank=(x,i)=>x.rank||i+1;
 const tied=final&&v.tactile&&rows.length>1&&rows[0].net===rows[1].net;
 const reason=tied?'<p class="finish-note">'+(rows[0].best===rows[1].best?'Same balance and shift record. '+s(rows[0].name)+' wins the ticket draw (ticket '+rows[0].ticket+').':'Tied on money. '+s(rows[0].name)+' takes first with a '+(rows[0].best/10)+'% precision shift.')+'</p>':'';
 const item=(x,i)=>'<li>'+portrait(x.avatar)+'<b>#'+rank(x,i)+'</b><strong>'+s(x.name)+'</strong><span>'+dollars(x.net)+'</span></li>';
 return reason+(final?'<div class="winners">'+rows.map((x,i)=>rank(x,i)<=3?'<article>'+portrait(x.avatar)+'<b>#'+rank(x,i)+'</b><strong>'+s(x.name)+'</strong><span>'+dollars(x.net)+'</span></article>':'').join('')+'</div>':'')+'<details '+(board||desk?'open':'')+'><summary>Leaderboard · cash minus debt</summary><ol class="podium">'+rows.map(item).join('')+'</ol></details>';
}
function ended(v){
 let swing=0;
 for(let i=1;i<v.year.length;i++)if(spread(v.year[i])>spread(v.year[swing]))swing=i;
 return '<section class="board-hero stack"><p class="eyebrow">Big Tax Man’s final ledger</p><h1>Final podium</h1><p>'+v.completed+(v.completed===1?' day':' days')+' settled · Highest net cash wins</p>'+ranks(v,true)+(v.year.length?btn('replay','Replay the biggest swing · '+s(v.year[swing].card.title),'secondary','data-index="'+swing+'"'):'')+'<details><summary>Replay another day</summary>'+v.year.map((r,i)=>btn('replay',s(r.card.title),'secondary','data-index="'+i+'"')).join('')+'</details>'+(desk?btn('export','Download standings','secondary'):'')+'<p><a href="/">Return home</a></p></section>';
}
function spread(y){const costs=y.card.plans.map(o=>o.price+o.due[y.outcome]+(o.debt?.[y.outcome]||0)-(o.income?.[y.outcome]||0));return Math.max(...costs)-Math.min(...costs)}
function apply(v,force=false){
 const {now,...rest}=v;offset=now-Date.now()/1000;state=v;const sig=JSON.stringify(rest);if(!force&&sig===stamp)return;stamp=sig;
 const opened=[...main.querySelectorAll('details[open]>summary')].map(x=>x.textContent);const active=document.activeElement?.closest('button');const focused=active?.dataset.action;
 document.querySelector('#hostnav').hidden=true;document.body.classList.toggle('board-mode',board);document.body.classList.toggle('player-view',!board&&(!desk||state.solo));main.className=board?'board':'';
 const notice=v.event?'<p class="event '+(v.event.positive?'good':'bad')+'"><b>'+s(v.event.label)+'</b> · Wallet '+signed(v.event.money)+' · Debt '+signed(v.event.debt)+'</p>':'';
 main.innerHTML=headbar(v)+(v.paused?'<p class="paused">Game paused by the teacher.</p>':'')+(notice?'<div style="margin-bottom:12px">'+notice+'</div>':'')+(v.phase==='lobby'?lobby(v):v.phase==='end'?ended(v):renderRound(v))+(v.season&&v.phase!=='end'&&v.phase!=='lobby'?ranks(v):'')+(board||desk&&!v.solo?screenTools():'');
 for(const d of main.querySelectorAll('details'))if(opened.includes(d.querySelector('summary')?.textContent))d.open=true;
 syncStation();
 if(!modal.open&&focused&&/^[a-z]+$/.test(focused))main.querySelector('[data-action="'+focused+'"]'+(active?.dataset.index!==undefined?'[data-index="'+Number(active.dataset.index)+'"]':''))?.focus({preventScroll:true});tick();
}
document.addEventListener('change',e=>{if(e.target.name==='mode')document.querySelector('#limitLabel').textContent=e.target.value==='time'?'Minutes (1–20)':'Days (1–20)';if(e.target.id==='sampleOutcome'){draftFor(state).outcome=+e.target.value;apply(state,true);document.querySelector('#sampleOutcome')?.focus({preventScroll:true})}});
function tick(){if(!state)return;for(const e of document.querySelectorAll('.game-clock')){const n=Math.max(0,Math.ceil(state.paused?state.timeLeft:state.endsAt-Date.now()/1000-offset));e.textContent=Math.floor(n/60)+':'+String(n%60).padStart(2,'0')+' left'}const n=Math.max(0,Math.ceil(state.deadline-Date.now()/1000-offset));for(const e of document.querySelectorAll('.clock'))e.textContent=n?Math.floor(n/60)+':'+String(n%60).padStart(2,'0'):'time to spin'}
async function loadCards(){if(!catalog){const r=await fetch('/risk-cards.json');if(!r.ok)throw Error('Could not open the case bank.');catalog=await r.json()}return catalog}
async function deckDialog(){
 const cards=await loadCards();const list=(id)=>[...new Set(cards.map(c=>c.group))].map(g=>'<optgroup label="'+s(g)+'">'+cards.filter(c=>c.group===g).map(c=>'<option value="'+c.id+'" '+(c.id===id?'selected':'')+'>'+String(c.id).padStart(3,'0')+' · '+s(c.title)+'</option>').join('')+'</optgroup>').join('');
 dialog('<form id="deckform" class="stack"><p class="eyebrow">Teacher desk</p><h2>Build the year</h2><p>Choose the opening sequence. Longer games draw fresh cases automatically.</p><div class="bank">'+selected.map((id,i)=>'<label>'+namedSlots[i]+'<select name="c'+i+'">'+list(id)+'</select></label>').join('')+'</div><div class="actions"><button>Use these cases</button>'+btn('shuffle','Shuffle topics','secondary','type="button"')+'</div></form>');
}
function replay(i){
 const y=state.year[i],c=y.card,p=state.me,original=p?.history[i]??state.leader?.history[i];
 const plans=c.plans.map((o,j)=>btn('whatif',s(o.name)+' · '+dollars(o.price),'opt','data-index="'+i+'" data-plan="'+j+'" '+(original&&o.price>original.start?'disabled':'') )).join('');
 dialog('<section class="stack">'+art('compare-replay','side-art')+'<p class="eyebrow">Replay · Day '+(i+1)+'</p><h2>'+s(c.title)+'</h2><p>Saved draw '+y.draw+' · '+s(c.odds[y.outcome][1])+'</p><div class="clear"></div>'+(original?'<p>'+s(p?p.name:state.leader?.name||'Example crew')+' · original plan · '+s(c.plans[original.choice]?.name||'No plan')+' · Closing wallet '+dollars(original.cash)+'</p>':'')+'<div class="options">'+plans+'</div><div id="replayresult" aria-live="polite"></div></section>');
}
function whatIf(i,j){
 const y=state.year[i],original=state.me?.history[i]??state.leader?.history[i],start=original?.start??(1000+(y.card.grant||0)),r=rrBill(y.card,j,y.outcome,start);
 const mode=original&&['temporary','unmet','borrow'].includes(original.recovery)?original.recovery:'borrow';
 if(r.gap)rrRecover(r,mode);
 let html='<p class="eyebrow">Same draw · alternative plan</p>'+receipt(r,y.card)+(r.gap?'<p>Replay recovery · '+mode+' ('+dollars(r.gap)+')</p>':'');
 if(original&&state.me){
  let cash=r.cash,debt=rrMoney(original.beforeDebt+r.newDebt),points=state.me.history.slice(0,i).reduce((n,x)=>n+x.score,0)+r.score,blocked=false;
  for(let k=i;k<state.year.length;k++){
   for(const e of (state.me.events||[]).filter(e=>e.round===k+1)){
    debt=rrMoney(Math.max(0,debt+e.debt)+Math.max(0,-(cash+e.money)));cash=rrMoney(Math.max(0,cash+e.money));
   }
   if(k+1===state.year.length)break;
   const next=state.year[k+1],old=state.me.history[k+1],opening=rrMoney(cash+(next.card.grant||0)+(old.earned||0));
   if((next.card.plans[old.choice]?.price||0)>opening){blocked=true;break}
   const alt=rrBill(next.card,old.choice,next.outcome,opening);
   if(alt.gap)rrRecover(alt,['unmet','temporary','borrow'].includes(old.recovery)?old.recovery:'borrow');
   cash=alt.cash;debt=rrMoney(debt+alt.newDebt);points+=alt.score;
  }
  if(!blocked)cash=rrMoney(cash+(state.me.unsettledEarnings||0));
  html+=blocked?'<p>A later plan becomes unaffordable. Its original price would require a new choice.</p>':'<p><b>Replay year-end</b> · '+dollars(rrMoney(cash-debt))+' net. Later choices, class events and spins stay fixed. Any newly unfunded bill is borrowed.</p>';
 }else html+='<p>Class example uses '+dollars(start)+' opening cash.</p>';
 document.querySelector('#replayresult').innerHTML='<div class="stack">'+html+'</div>';
}
function eventDialog(){
 dialog('<form id="eventform" class="stack"><p class="eyebrow">Teacher desk</p><h2>Issue a class event</h2><label>Event name<input required name="label" maxlength="50" placeholder="Tax Refund Day"></label><div class="bank"><label>Affects<select name="target"><option value="">All crews</option>'+state.roster.map(x=>'<option>'+s(x.name)+'</option>').join('')+'</select></label><label>Event signal<select name="positive"><option value="1">Positive</option><option value="0">Negative</option></select></label><label>Cash change ($)<input name="money" type="number" min="-10000" max="10000" value="300" required></label><label>Debt change ($)<input name="debt" type="number" min="-10000" max="10000" value="0" required></label></div><button>Send event</button></form>');
}
function exportResults(){
 const cell=x=>'"'+String(x).replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"';
 const csv=[['Place','Crew','Cash','Debt','Net',...(state.tactile?['Best shift (%)','Draw ticket']:[])],...state.ranking.map(x=>[x.rank,x.name,x.cash,x.debt,x.net,...(state.tactile?[x.best<0?'':x.best/10,x.ticket]:[])])].map(r=>r.map(cell).join(',')).join('\r\n');
 const u=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=u;a.download='Risk-Roulette-'+code+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(u),2000);
}
async function run(fn){if(working)return;working=true;try{await fn();alertUser('')}catch(e){alertUser(e.message)}finally{working=false}}
function confirmAction(a,title,detail){dialog('<div class="stack"><h2>'+s(title)+'</h2><p>'+s(detail)+'</p><div class="actions">'+btn('confirm','Continue','','data-do="'+a+'"')+btn('dismiss','Go back','secondary')+'</div></div>')}
document.addEventListener('click',e=>{
 const el=e.target.closest('button[data-action]');if(!el)return;const a=el.dataset.action;
 run(async()=>{
  if(a==='inspect'||a==='preview'){const d=draftFor(state);if(a==='inspect')d.inspected=true;else{d.choice=+el.dataset.index;d.outcome=sampleFor(state.card,d.choice)}apply(state,true);document.querySelector('.plan-preview')?.scrollIntoView({block:'nearest'});return}
  
  if(a==='station')return openStation();
  if(a==='stationsound'){
   const enabled=readKey('sound')==='off';setKey('sound',enabled?'on':'off');
   if(enabled&&typeof AudioContext==='function'){audioCtx??=new AudioContext();await audioCtx.resume();stationTone()}
   el.textContent='Sound '+(enabled?'on':'off');return;
  }
  if(a==='help')return help();if(a==='dismiss')return modal.close();
  if(['another','solo','host'].includes(a))return setupDialog(a!=='host');if(a==='deck')return deckDialog();
  if(a==='shuffle'){const entries=[...document.querySelectorAll('#deckform select')],groups=Array.from({length:10},(_,i)=>i);for(let i=0;i<5;i++){const k=i+Math.floor(Math.random()*(10-i));[groups[i],groups[k]]=[groups[k],groups[i]];entries[i].value=groups[i]*10+1+Math.floor(Math.random()*10)}return}
  if(a==='paper')return apply(await api('start',{paper:true,deck:selected}));if(a==='sound'){if(!audioCtx){audioCtx=new AudioContext();await audioCtx.resume()}setKey('sound',readKey('sound')==='on'?'off':'on');apply(state,true);return}if(a==='fullscreen'){if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();return}if(a==='event')return eventDialog();if(a==='export')return exportResults();if(a==='replay')return replay(+el.dataset.index);if(a==='whatif')return whatIf(+el.dataset.index,+el.dataset.plan);
  if(a==='end')return confirmAction(a,'Close the game now?','Completed spins count. An unspun day is cancelled and its upfront payments are refunded.');
  if(a==='spin'&&state.locked<state.count)return confirmAction(a,'Spin before everyone locks in?','Crews still choosing get the free default plan and its bill.');
  if(a==='next'&&state.pending)return confirmAction(a,'Close outstanding receipts?','Crews with an unresolved shortfall will record an unmet need.');
  if(a==='confirm'){modal.close();return apply(await api(el.dataset.do,{close:true}))}
  if(a==='pick'){el.disabled=true;el.textContent='Locking plan…'}
  try{apply(await api(a,a==='start'?{deck:selected,...JSON.parse(readKey('settings.'+code)||'{}')}:a==='pick'?{choice:+el.dataset.index}:a==='recover'?{mode:el.dataset.mode}:{}))}catch(e){apply(state,true);throw e}
 });
});
document.addEventListener('submit',e=>{e.preventDefault();const f=e.target,fd=new FormData(f);run(async()=>{
 if(f.id==='setup'){schedule={mode:fd.get('mode'),limit:Number(fd.get('limit'))};await create(f.dataset.solo==='true',false,Number(fd.get('avatar')));return}
 if(f.id==='join'){code=String(fd.get('code')).toUpperCase().trim();const v=await api('join',{name:fd.get('name'),avatar:Number(fd.get('avatar'))});history.replaceState({},'','/?play='+code);setKey('resume','play='+code);apply(v);return}
 if(f.id==='deckform'){const d=[...fd.values()].map(Number);if(new Set(d).size!==5)throw Error('Pick five different cases.');selected=d;modal.close();apply(state,true);return}
 if(f.id==='eventform'){const v=await api('event',{...Object.fromEntries(fd),positive:fd.get('positive')==='1',money:+fd.get('money'),debt:+fd.get('debt')});modal.close();apply(v)}
})});
let polling=false;
async function refresh(){
 if(polling||working||!state)return;polling=true;
 try{const before=state,next=await api(board?'board':'state');if(before===state&&!working){apply(next);if(message.dataset.offline){delete message.dataset.offline;alertUser('Reconnected · room up to date.')}}}
 catch{message.dataset.offline='1';message.textContent='Reconnecting to your room…'}finally{polling=false}
}
async function boot(){if(!code){intro();return}try{apply(await api(board?'board':'state'));if(!board&&invited)alertUser('Rejoined · your crew ledger is up to date.');if(!board)setKey('resume',(desk?'desk=':'play=')+code)}catch(e){if(invited)intro();else main.innerHTML='<section class="panel stack"><h1>Room unavailable</h1><p>'+s(e.message)+'</p><a href="/">Return to the game room</a></section>'}}
modal.addEventListener('close',closeStation);
boot();setInterval(refresh,1800);setInterval(tick,500);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
