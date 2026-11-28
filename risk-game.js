const RR_FIRST=[11,22,31,51,41];
const rrCard=id=>RR_CARDS[id-1];
// Classroom quotes use diminishing increments so a larger fictional loss stays insurable.
function rrQuote(expected,factor){
 return Math.max(10,Math.min(145,5*Math.round((8+4*Math.sqrt(expected)*factor/100)/5)));
}
function dayCard(g,index=g.index){
 const id=g.deck[index];if(!g.season)return RR_CLASSIC[id-1];
 const c=rrCard(id),weights=g.weights[index];if(!weights)return c;
 const odds=c.odds.map((x,i)=>[weights[i],x[1]]);
 const plans=c.plans.map(o=>{
  if(!o.paid)return o;
  const expected=o.paid.reduce((n,x,i)=>n+x*weights[i]/100,0);
  const quote=g.quotes?.[index]??100;
  if(!g.shifts)return {...o,price:Math.max(10,Math.round(expected*quote/500)*5)};
  const parts=o.paid.map((cash,i)=>cash*weights[i]/100).filter(Boolean);
  const bundle=c.plans.some(p=>p.name==='Cover both')&&parts.length===2;
  const price=bundle?Math.min(245,parts.reduce((n,x)=>n+rrQuote(x,quote),0)-5):rrQuote(expected,quote);
  return {...o,price};
 });
 return {...c,odds,plans,forecast:g.shifts?{...c.forecast,...g.forecasts[index]}:null,grant:!g.shifts&&index>0?250:0};
}
function rrConfigure(g,b){
 const mode=b.mode??'days',limit=b.limit??5;
 need(['days','time'].includes(mode)&&Number.isInteger(limit)&&limit>=1&&limit<=20,'Choose 1 to 20 days or minutes.');
 g.mode=mode;g.limit=limit;g.endsAt=mode==='time'?now()+60*limit:0;
}
function rrExpire(g){
 if(!g.endsAt||g.paused||g.phase==='end'||now()<g.endsAt)return false;
 rrEnd(g);g.step++;return true;
}
function rrRanks(g){
 const rows=Object.values(g.players).map(p=>{
 const cash=['plan','spin'].includes(g.phase)?p.start:p.cash;
 return {name:p.name,avatar:p.avatar||0,cash,debt:p.debt,net:rrMoney(cash-p.debt),points:p.points,best:p.bestShift??-1,ticket:p.ticket};
 }).sort((a,b)=>b.net-a.net||(g.tactile&&g.phase==='end'?(b.best-a.best||a.ticket-b.ticket):0)||a.name.localeCompare(b.name));
 rows.forEach((x,i)=>x.rank=i&&rows[i-1].net===x.net&&!(g.tactile&&g.phase==='end')?rows[i-1].rank:i+1);return rows;
}

function rrInt(n){
 const range=2**32,limit=range-range%n,buf=new Uint32Array(1);
 do{crypto.getRandomValues(buf)}while(buf[0]>=limit);
 return buf[0]%n;
}
function rrCrew(name,avatar=0){return {name,avatar:Number.isInteger(avatar)&&avatar>=0&&avatar<4?avatar:0,cash:1000,debt:0,points:0,history:[],pick:null,start:1000}}
function rrMixedDeck(){
 const groups=Array.from({length:10},(_,i)=>i);const deck=[];
 for(let i=0;i<5;i++){const j=rrInt(groups.length);deck.push(groups.splice(j,1)[0]*10+1+rrInt(10))}
 return deck;
}
function rrCreate(solo,t,mixed=false,b={}){
 const g={kind:'roulette',season:2,shifts:true,tactile:true,forecasts:[],weights:[],quotes:[],mode:'days',limit:5,phase:'lobby',step:0,index:0,deck:[...RR_FIRST],players:{},solo,paused:false,deadline:0,remaining:0,draws:[],events:[]};
 if(solo){rrConfigure(g,b);if(mixed)g.deck=rrMixedDeck();g.players[t]=rrCrew('Solo crew',b.avatar);rrOpen(g)}
 return g;
}
function rrOpen(g){
 if(g.season){
  if(!g.deck[g.index]){const used=g.deck.slice(Math.floor(g.index/100)*100),pool=RR_CARDS.filter(c=>!used.includes(c.id));g.deck.push(pool[rrInt(pool.length)].id)}
  const family=g.deck[g.index]>=41&&g.deck[g.index]<=50;
  if(g.shifts){
   const target=rrCard(g.deck[g.index]).forecast.target,source=family?1:0;
   const clear=family?76+rrInt(13):32+rrInt(39),loss=100-clear;
   const first=family?Math.ceil(loss*.65):Math.round(loss*(.25+rrInt(51)/100));
   const weights=[clear,first,loss-first],before=weights[target];
   const delta=Math.min(weights[source]-1,6+rrInt(8));
   weights[source]-=delta;weights[target]+=delta;
   g.forecasts[g.index]={before,delta};g.weights[g.index]=weights;
  }else{
   const clear=family?76+rrInt(18):20+rrInt(51),first=1+rrInt(99-clear);g.weights[g.index]=[clear,first,100-clear-first];
  }
  g.quotes[g.index]=80+rrInt(51);
 }
 for(const row of rrRanks(g))Object.values(g.players).find(p=>p.name===row.name).previous=row.rank;
 g.phase='plan';g.deadline=g.solo?0:Math.floor(now())+120;g.paused=false;
 const grant=dayCard(g).grant||0;
 if(g.tactile){
  if(!g.shiftCycle||g.shiftCycle.length!==6||g.index-g.shiftCycleStart>=6){
   const pool=[0,1,2,3,4,5];
   const first=g.lastShift===undefined?3+rrInt(3):pool.filter(k=>k!==g.lastShift)[rrInt(5)];
   pool.splice(pool.indexOf(first),1);
   g.shiftCycle=[first];
   while(pool.length)g.shiftCycle.push(pool.splice(rrInt(pool.length),1)[0]);
   g.shiftCycleStart=g.index;
  }
  g.lastShift=g.shiftCycle[g.index-g.shiftCycleStart];g.shiftVariant=rrInt(3);
 }
 for(const p of Object.values(g.players)){p.cash=rrMoney(p.cash+grant);p.start=p.cash;p.pick=null;
  if(g.tactile)p.job={kind:g.lastShift,variant:g.shiftVariant,done:[],pay:0};
  else if(g.shifts){
   const kind=p.job?(p.job.kind+1+rrInt(2))%3:rrInt(3);
   p.job={kind,order:[0,1,2],done:[],pay:120};
   for(let i=2;i>0;i--){const j=rrInt(i+1);[p.job.order[i],p.job.order[j]]=[p.job.order[j],p.job.order[i]]}
  }
 }
}
function rrFinishReceipt(p,r){
 p.cash=r.cash;p.debt=rrMoney(p.debt+r.newDebt);p.points+=r.score;
}
function rrSpin(g){
 const c=dayCard(g),draw=rrInt(100)+1;
 let sum=0;const outcome=c.odds.findIndex(([weight])=>(sum+=weight)>=draw);
 g.draws.push({draw,outcome});g.phase='spin';g.deadline=0;
 for(const p of Object.values(g.players)){
  let choice=p.pick??-1;
  if(g.season&&choice===-1){choice=c.plans.findIndex(o=>o.name==='Pay out of pocket');if(choice<0)choice=c.plans.findIndex(o=>o.price===0)}
  const r=rrBill(c,choice,outcome,p.start);r.unsubmitted=p.pick===null;
  if(g.season&&r.gap)rrRecover(r,'borrow');
  p.history.push({...r,id:c.id,beforeDebt:p.debt,earned:p.job?.done.length===3?p.job.pay:0});
 }
}
function rrReceipts(g){
 g.phase='receipt';
 for(const p of Object.values(g.players)){
  const r=p.history.at(-1);p.cash=r.cash;
  if(r.recovery!==null)rrFinishReceipt(p,r);
 }
}
function rrResolve(p,mode){const r=p.history.at(-1);if(r?.recovery===null){rrRecover(r,mode);rrFinishReceipt(p,r)}}
function rrEnd(g){
 if(g.phase==='plan')for(const p of Object.values(g.players)){p.cash=rrMoney(p.start-(dayCard(g).grant||0));p.unsettledEarnings=p.job?.done.length===3?p.job.pay:0}
 if(g.phase==='spin')rrReceipts(g);
 if(g.phase==='receipt')for(const p of Object.values(g.players))rrResolve(p,'unmet');
 if(g.tactile&&g.phase!=='end'){
  const crews=Object.values(g.players);
  for(let i=crews.length-1;i>0;i--){const j=rrInt(i+1);[crews[i],crews[j]]=[crews[j],crews[i]]}
  crews.forEach((crew,i)=>crew.ticket=i+1);
 }
 g.phase='end';g.deadline=0;g.paused=false;
}
function rrModify(a,b,g,t,isHost){
 let p=g.players[t];
 if(a==='join'){
  if(p)return;need(!isHost&&g.phase==='lobby','This class has already started. Ask the teacher for the next room.');
  let name=String(b.name||'').trim();need(name&&name.length<=24,'Enter a crew name up to 24 characters.');need(Object.keys(g.players).length<100,'This room is full.');
  need(!Object.values(g.players).some(x=>x.name.toLowerCase()===name.toLowerCase()),'Another crew has that name. Choose a different one.');
  g.players[t]=rrCrew(name,b.avatar);return;
 }
 need(isHost||p,'Join this room first.');need(b.step===g.step,'The room has moved on. Check the current screen.');
 if(a==='gesture'){
  need(p&&p.job&&g.phase==='plan'&&!g.paused&&p.pick===null,'This shift is closed.');
  const job=p.job,n=job.done.length;
  need(n<3&&b.progress===n,'This part of the shift has already been recorded.');
  const grade=shiftGrade(job,b.trace);
  need(grade!==null,'Try that movement again.');
  job.done.push(grade);
  if(n===2){
   if(g.tactile){
    job.quality=Math.round(job.done.reduce((a,b)=>a+b,0)/3);
    job.pay=90+Math.round(job.quality*.06);p.bestShift=Math.max(p.bestShift??-1,job.quality);
   }
   p.cash=rrMoney(p.cash+job.pay);p.start=rrMoney(p.start+job.pay);
  }
  return;
 }
 if(a==='work'){
  need(!g.tactile,'Open the shift and use its work surface.');
  need(p&&p.job&&g.phase==='plan'&&!g.paused&&p.pick===null,'This shift is closed.');
  const job=p.job,n=job.done.length;
  need(n<3&&n===b.progress,'This part of the shift has already been recorded.');
  const input=b.input;
  need(Number.isInteger(input)&&input>=0&&input<3,'Choose a station.');
  need(job.kind===0?!job.done.includes(input):input===job.order[n],job.kind===0?'That spot is already clean.':job.kind===1?'Check the parcel label and try its matching bin.':'Check the next ingredient on the ticket.');
  job.done.push(input);
  if(job.done.length===3){p.cash=rrMoney(p.cash+job.pay);p.start=rrMoney(p.start+job.pay)}
  return;
 }
 if(a==='pick'){
  need(p&&g.phase==='plan'&&!g.paused,'Plans are closed.');need(p.pick===null,'Your plan is locked.');
  const c=dayCard(g),k=b.choice;
  need(Number.isInteger(k)&&((c.plans[k]&&p.cash>=c.plans[k].price)||(k===-1&&c.plans.every(o=>o.price>p.cash))),'Choose a plan you can afford.');
  p.pick=k;p.cash=rrMoney(p.cash-(c.plans[k]?.price||0));if(g.solo){rrSpin(g);g.step++}return;
 }
 if(a==='recover'){
  need(p&&g.phase==='receipt'&&!g.paused&&p.history.at(-1)?.recovery===null,'This receipt is already closed.');
  need(['borrow','temporary','unmet'].includes(b.mode),'Choose a recovery plan.');rrResolve(p,b.mode);return;
 }
 need(isHost,'Only the teacher can do that.');
 if(a==='start'){
  need(g.phase==='lobby'&&(Object.keys(g.players).length||b.paper===true),'Start a paper session or wait for a crew to join.');g.paper=b.paper===true;
  if(g.season)rrConfigure(g,b);
  if(b.deck){need(Array.isArray(b.deck)&&b.deck.length===5&&new Set(b.deck).size===5&&b.deck.every(x=>Number.isInteger(x)&&rrCard(x)),'Choose five different cases.');g.deck=b.deck}
  rrOpen(g);
 }else if(a==='pause'){
  need(['plan','receipt','spin'].includes(g.phase),'Pause during a round.');
  if(!g.paused){g.remaining=Math.max(0,g.deadline-now());g.deadline=0}else if(g.phase==='plan'&&!g.solo)g.deadline=now()+g.remaining;
  if(g.endsAt){if(!g.paused)g.timeLeft=Math.max(0,g.endsAt-now());else g.endsAt=now()+g.timeLeft}g.paused=!g.paused;
 }else if(a==='extend'){
  need(g.phase==='plan'&&!g.solo,'Extend the planning round.');
  if(g.paused)g.remaining+=30;else g.deadline=Math.max(now(),g.deadline)+30;
 }else if(a==='spin'){
  need(g.phase==='plan'&&!g.paused,'Open a planning round first.');
  need(Object.values(g.players).every(x=>x.pick!==null)||b.close===true,'Some crews are still choosing.');rrSpin(g);
 }else if(a==='receipts'){need(g.phase==='spin'&&!g.paused,'Spin first.');rrReceipts(g)}
 else if(a==='next'){
  need(g.phase==='receipt'&&!g.paused,'Show receipts first.');
  need(Object.values(g.players).every(x=>x.history.at(-1).recovery!==null)||b.close===true,'Some crews still have a shortfall.');
  for(const player of Object.values(g.players))rrResolve(player,'unmet');
  if(g.mode!=='time'&&g.index+1>=(g.limit||5))rrEnd(g);else{g.index++;rrOpen(g)}
 }else if(a==='end'){need(g.phase!=='end','The year is already closed.');rrEnd(g)}
 else if(a==='event'){
  need(['lobby','receipt'].includes(g.phase)&&!g.paused,'Use class events in the lobby or after receipts.');
  need(g.events.length<80,'This room has reached its event limit.');
  const label=String(b.label||'').trim(),money=b.money,debt=b.debt;
  need(label&&label.length<=50&&[money,debt].every(x=>Number.isInteger(x)&&Math.abs(x)<=10000)&&(debt||money),'Name the event and enter a cash or debt change up to $10,000.');
  const target=b.target||'',players=Object.values(g.players).filter(x=>!target||x.name===target);need(players.length,'Select a crew that has joined.');
  need(!players.some(x=>x.history.at(-1)?.recovery===null),'Settle those crews’ shortfalls first.');
  for(const x of players){x.debt=rrMoney(Math.max(0,x.debt+debt)+Math.max(0,-(x.cash+money)));x.cash=rrMoney(Math.max(0,x.cash+money))}
  g.events.push({label,money,debt,target,positive:b.positive===true,round:g.draws.length});
 }else need(false,'Unknown room action.');
 g.step++;
}
function rrSnapshot(g,code,t,isHost,board=false){
 const p=board?null:g.players[t];need(board||isHost||p,'Join this room first.');
 const players=Object.values(g.players),c=dayCard(g);
 const s={code,role:board?'board':isHost?'host':'player',solo:g.solo,phase:g.phase,index:g.index,step:g.step,paused:g.paused,deadline:g.deadline,now:now(),paper:!!g.paper,count:players.length,locked:players.filter(x=>x.pick!==null).length,completed:g.draws.length};
 if(g.season){Object.assign(s,{season:2,tactile:!!g.tactile,shifts:!!g.shifts,mode:g.mode,limit:g.limit,endsAt:g.endsAt,timeLeft:g.timeLeft,ranking:rrRanks(g)});}
 if(!board&&!g.solo&&isHost)s.roster=players.map(x=>({name:x.name,locked:x.pick!==null}));
 if(g.phase!=='lobby')s.card=c;
 if(g.phase==='spin'||g.phase==='receipt')s.draw=g.draws.at(-1);
 if(g.phase==='receipt'){
  const bills=players.map(x=>x.history.at(-1));
  s.totals={payout:rrMoney(bills.reduce((n,r)=>n+r.paid,0)),billed:rrMoney(bills.reduce((n,r)=>n+r.due,0)),debt:rrMoney(bills.reduce((n,r)=>n+r.newDebt,0))};
  s.pending=players.filter(x=>x.history.at(-1)?.recovery===null).length;
  s.unfiled=players.filter(x=>x.pick===null||x.pick===-1).length;
  s.split=c.plans.map((_,i)=>players.filter(x=>x.pick===i).length);
 }
 if(p)s.me={job:p.job,name:p.name,avatar:p.avatar||0,rank:s.ranking?.find(x=>x.name===p.name)?.rank,previous:p.previous,cash:p.cash,points:p.points,debt:p.debt,pick:p.pick,start:p.start,receipt:['receipt','end'].includes(g.phase)?p.history.at(-1):null};
 if(g.phase==='end'){
  if(!g.season)s.ranking=players.map(x=>({name:x.name,points:x.points,net:rrMoney(x.cash-x.debt),cash:x.cash,debt:x.debt})).sort((a,b)=>b.points-a.points||b.net-a.net||(g.tactile&&g.phase==='end'?(b.best-a.best||a.ticket-b.ticket):0)||a.name.localeCompare(b.name));
  s.year=g.draws.map((d,i)=>({...d,card:dayCard(g,i)}));if(g.season&&s.ranking.length){const leader=players.find(x=>x.name===s.ranking[0].name);s.leader={name:leader.name,history:leader.history}}if(p){s.me.history=p.history;s.me.unsettledEarnings=p.unsettledEarnings||0;s.me.events=g.events.filter(e=>!e.target||e.target===p.name)}
 }
 const event=g.events.filter(e=>!e.target||isHost&&!board||e.target===p?.name).at(-1);if(event)s.event=event;
 return s;
}
