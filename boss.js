const bossCategories = ['Health insurance', 'Emergency savings', 'Investments', 'RESP'];
const bossDeck = [...ROUNDS, ...MODES.escape, ...MODES.court].flatMap(round =>
 round.polls.map(poll => ({...poll, context: [round.message, ...round.clues.map(clue => clue.join(' · '))]})));
function quotaFor(tier){
 const roll=()=>200+100*(crypto.getRandomValues(new Uint8Array(1))[0]%4);
 return bossCategories.map((_,i)=>tier===2||Math.floor(i/2)===tier?roll():0);
}
function bossInitial(){
 return {kind:'boss',phase:'lobby',bossDebt:0,peak:0,players:{},event:null};
}
function bossModify(action,b,g,t,host){
 const p=g.players[t];
 if(action==='join'){
  need(!host,'Use the player link to join.');
  if(p)return;
  need(g.phase==='lobby','The raid has started.');
  const name=String(b.name??'').trim();
  need(name.length>0&&name.length<=24,'Enter a display name (up to 24 characters).');
  g.players[t]={id:crypto.randomUUID(),name,wallet:300,buckets:[0,0,0,0],paid:0,tier:0,target:quotaFor(0),baseline:[0,0,0,0],basePaid:0,earned:0,seen:[]};
  return;
 }
 need(host||p,'Join this room first.');
 if(action==='start'){
  need(host&&g.phase==='lobby'&&Object.keys(g.players).length>0,'Join with at least one player before starting.');
  g.bossDebt=g.peak=2000*Object.keys(g.players).length;
  g.phase='open';return;
 }
 if(action==='end'){
  need(host&&g.phase!=='end','Only the host can end an active raid.');
  g.phase='end';return;
 }
 need(g.phase==='open','The raid is closed.');
 if(action==='grant'||action==='event'){
  need(host,'Only the host can do that.');
  const cash=Number(b.cash??0),debt=Number(b.debt??0);
  need([cash,debt].every(v=>Number.isSafeInteger(v)&&Math.abs(v)<=100000),'Enter whole amounts up to 100,000.');
  if(action==='grant'){
   const target=Object.values(g.players).find(x=>x.id===b.id);
   need(target&&cash>0,'Select a player and enter a positive amount.');
   target.wallet+=cash;return;
  }
  const name=String(b.name??'').trim();
  need(name&&name.length<=64&&['good','bad'].includes(b.tone),'Enter an event name and choose a colour.');
  g.bossDebt=Math.max(0,g.bossDebt+debt);g.peak=Math.max(g.peak,g.bossDebt);
  for(const player of Object.values(g.players))player.wallet=Math.max(0,player.wallet+cash);
  g.event={id:crypto.randomUUID(),name,tone:b.tone,cash,debt,balance:g.bossDebt};
  if(g.bossDebt===0)Object.values(g.players).forEach(player=>settleQuota(player,g));
  return;
 }
 need(!host&&p,'Join as a player to do that.');
 if(action==='next'){
  if(p.question)return;
  const available=bossDeck.map((_,i)=>i).filter(i=>!p.seen.includes(i));
  need(available.length,'You cleared the question deck. Use your wallet to finish the raid.');
  const i=available[crypto.getRandomValues(new Uint32Array(1))[0]%available.length];
  p.question={i,at:now(),id:crypto.randomUUID()};p.feedback=null;return;
 }
 if(action==='answer'){
  need(p.question&&p.question.id===b.id,'This answer has already been recorded.');
  const q=bossDeck[p.question.i];
  need(Number.isInteger(b.choice)&&b.choice>=0&&b.choice<q.choices.length,'Choose an answer.');
  const correct=b.choice===q.correct;
  const speed=Math.max(0,200-4*(now()-p.question.at));
  const reward=correct?Math.round((300+speed)*bossMultiplier(g)):0;
  p.wallet+=reward;p.earned+=reward;p.seen.push(p.question.i);
  p.feedback={correct,reward,answer:q.choices[q.correct]};p.question=null;return;
 }
 need(action==='allocate','Unknown raid action.');
 const {category,amount,id}=b;
 need(typeof id==='string'&&id.length<=50&&id.length>0,'Missing transaction ID.');
 p.transfers??=[];
 if(p.transfers.includes(id))return;
 need(Number.isSafeInteger(amount)&&amount>0&&amount<=p.wallet,'Enter a whole amount within your wallet.');
 if(category==='debt'){
  need(amount<=g.bossDebt,'That is more than the remaining debt.');
  g.bossDebt-=amount;p.paid+=amount;
 }else{
  const i=bossCategories.indexOf(category);
  need(i>=0,'Select a category.');
  p.buckets[i]+=amount;
 }
 p.wallet-=amount;p.transfers.push(id);
 p.bonus=0;settleQuota(p,g);
 if(category==='debt'&&g.bossDebt===0)Object.values(g.players).filter(player=>player!==p).forEach(player=>settleQuota(player,g));
}
function settleQuota(p,g){
 if(p.tier<3&&p.target.every((v,i)=>p.buckets[i]-p.baseline[i]>=v)&&(p.tier!==2||p.paid-p.basePaid>=300||g.bossDebt===0)){
  p.bonus=Math.round(p.target.reduce((a,b)=>a+b,0)*1.5);
  p.wallet+=p.bonus;p.tier++;p.baseline=[...p.buckets];p.basePaid=p.paid;
  p.target=p.tier<3?quotaFor(p.tier):[0,0,0,0];
 }
}
const bossMultiplier=g=>g.peak?1-.35*g.bossDebt/g.peak:1;
function bossSnapshot(g,code,t,host){
 const p=g.players[t];
 need(host||p,'Join this room first.');
 const roster=Object.values(g.players).map(({id,name,wallet,buckets,paid,tier})=>({id,name,wallet,buckets,paid,tier}));
 const me=p?{...roster.find(x=>x.id===p.id),earned:p.earned,target:p.target,baseline:p.baseline,basePaid:p.basePaid,bonus:p.bonus,feedback:p.feedback,remaining:bossDeck.length-p.seen.length}:null;
 if(p?.question){
  const {context,question,choices}=bossDeck[p.question.i];
  me.question={id:p.question.id,context,question,choices};
 }
 return {phase:g.phase,code,host,debt:g.bossDebt,peak:g.peak,rate:Math.round(bossMultiplier(g)*100),event:g.event,me,roster:host||g.phase!=='open'?roster:undefined};
}
