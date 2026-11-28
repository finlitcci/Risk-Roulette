// The four events and the opening booking share one decision pipeline.
const bill = n => '$' + n;
const festivalScenes = [
  {time:'1:15 PM',label:'Soundcheck',title:'What’s your first booking?',story:'Your $1,500 budget already paid $800 for the venue, DJ and speakers. The speakers are in the basement. Choose a plan before the weather turns.'},
  {time:'2:00 PM',label:'Event 1 of 4',title:'The speakers are underwater.',story:'A pipe burst in storage. The rental shop has a replacement set for $600. Doors open in five hours.'},
  {time:'3:30 PM',label:'Event 2 of 4',title:'“Send the deposit. Now.”',story:'A text from a new number wants $75 to hold the food truck. Your booking sheet lists the vendor’s original number. Doors prep and phone calls both take time.'},
  {time:'5:00 PM',label:'Event 3 of 4',title:'Your ride just cancelled.',story:'The volunteer van is stuck across town. Your gear is three blocks from the stage. How will you get there for soundcheck?'},
  {time:'6:30 PM',label:'Event 4 of 4',title:'Half an hour to doors.',story:'The stage is ready. Spend your final half hour selling the show or getting the crowd inside.'}
];
const mascotNotes = [
 'The venue, DJ and speakers are paid for. What will you do with what’s left?',
 'I have the repair bill. Your storage plan and policy decide what you owe.',
 'That text came from a new number. Who can confirm where the money goes?',
 'The van is late. Check what the replacement costs today or at closing.',
 'One move left. I’ll settle the receipts when the doors open.'
];
const goals = [
 {name:'Double bill',text:'Open with two live acts.',met:p=>p.dj&&p.opener},
 {name:'Rainy-day fund',text:'Keep $400 cash before ticket sales, after subtracting debt.',met:p=>p.cash-p.debt>=400},
 {name:'Packed house',text:'Bring at least 60 people to the show.',met:p=>p.fans>=60}
];
function newFestival(solo,token){
 const room={kind:'festival',solo,phase:'lobby',index:0,step:0,players:{},deadline:0};
 if(solo){room.players[token]=festivalCrew('Your crew',0);festivalNext(room)}
 return room;
}
function festivalCrew(name,idx){
 return {name,cash:700,debt:0,fans:40,dj:true,opener:false,speakers:true,insured:false,goal:idx%goals.length,locked:null,history:[]};
}
function festivalOptions(i,p){
 const option=(id,label,detail,effect,available=true)=>({id,label,detail,effect,available});
 const loan=Math.max(0,600-p.cash), due=Math.ceil(loan*1.2);
 switch(i){
 case 0:return [
  option('cover','Cover the speakers','$100 coverage · $150 deductible for water damage',{cash:-100,insured:true}),
  option('move','Move gear upstairs','$30 · avoid damage if the basement floods',{cash:-30,upstairs:true}),
  option('book-cover','Book the opener and buy coverage','$300 total · add a guitarist and cover water damage with a $150 deductible',{cash:-300,opener:true,insured:true}),
  option('book','Book an opening act','$200 · add an acoustic guitarist to your bill',{cash:-200,opener:true}),
  option('save','Keep the cash','Carry all $700 into the afternoon',{})
 ];
 case 1:{
  if(p.upstairs)return [option('safe','Keep your speakers','The basement flooded. Your gear stayed dry upstairs, so there’s no claim to file.',{})];
  const opts=[];
  if(p.insured)opts.push(option('claim','Claim the covered loss','Pay the $150 deductible. The policy pays the other $450 for replacement speakers.',{cash:-150,speakers:true}));
  else if(loan)opts.push(option('borrow','Borrow '+bill(loan),'Replace the speakers · owe '+bill(due)+' at closing',{cash:-p.cash,debt:due,speakers:true}));
  else opts.push(option('replace','Replace the speakers','Pay $600 out of pocket · keep the DJ',{cash:-600,speakers:true}));
  if(p.opener)opts.push(option('cancel','Cancel the opener','Get $150 back and buy speakers for $600',{cash:-450,opener:false,speakers:true},p.cash>=450));
  opts.push(option('acoustic',p.opener?'Play an acoustic set':'Switch to a community open mic',p.opener?'Keep your cash and guitarist · release the DJ':'A volunteer hosts for free · release the DJ and lose 10 attendees',{dj:false,speakers:false,fans:p.opener?0:-10}));
  return opts;
 }
 case 2:return [
  option('verify','Call the booked vendor','Use the number on your booking sheet · spend your promotion slot checking the text',{fans:8}),
  option('pay','Send the $75 deposit','Use the details from the new number · keep promoting',{cash:-75,fans:3},p.cash>=75),
  option('skip','Drop the food truck','Spend the hour flyering · six people who wanted food leave',{fans:2})
 ];
 case 3:return [
  option('courier','Hire the cargo bikes','$120 · arrive on time and gain 14 attendees',{cash:-120,fans:14},p.cash>=120),
  option('carry','Carry the gear together',p.speakers?'Free · the heavy cabinets cost you 8 early arrivals':'Free · the acoustic setup fits in two trips',{fans:p.speakers?-8:0}),
  option('tab','Put delivery on a tab','No cash today · owe $90 at closing and gain 7 attendees',{debt:90,fans:7})
 ];
 default:return [
  option('boost','Buy the local promo slot','$100 · bring 20 more people',{cash:-100,fans:20},p.cash>=100),
  option('encore','Tease the last song',p.opener?'Two-song acoustic preview · bring 16 more people':'Preview the set list · bring 6 more people',{fans:p.opener?16:6}),
  option('gate','Open the gate early','Welcome the queue · bring 9 more people',{fans:9})
 ];
 }
}
const festivalDefault=[ 'save','acoustic','skip','carry','gate' ];
function festivalResult(p){
 const tickets=p.fans*5,net=p.cash+tickets-p.debt,goal=goals[p.goal],bonus=goal.met(p)?25:0,acts=p.dj+p.opener||1;
 return {tickets,net,bonus,acts,points:p.fans+Math.floor(net/20)+acts*15+bonus};
}
function festivalChoose(g,p,id,automatic=false){
 const move=festivalOptions(g.index,p).find(o=>o.id===id);
 need(move?.available,'Choose an available move.');
 for(const [k,v] of Object.entries(move.effect))p[k]=typeof v==='number'?p[k]+v:v;
 let detail=move.detail;
 if(g.index===2)detail={verify:'The booked vendor confirms the text was fake. The real truck arrives with eight hungry friends.',pay:'The text was fake. The $75 is gone. Your extra promotion brings three attendees.',skip:'Flyering brings eight people. Six leave when the food truck drops off.'}[id];
 const stamp={claim:'Claim paid',safe:'Loss prevented',verify:'Scam stopped',pay:'Loss recorded',borrow:'Credit issued'}[id]??'Logged';
 p.history.push({label:move.label,detail,automatic,stamp});p.locked=id;
}
function festivalNext(g){
 for(const p of Object.values(g.players))p.locked=null;
 if(g.phase==='lobby')g.phase='play';
 else if(++g.index===festivalScenes.length){g.phase='end';g.index--;g.step++;return}
 if(g.index===1){
  for(const p of Object.values(g.players)){
   p.speakers=!!p.upstairs;
   if(p.upstairs)festivalChoose(g,p,'safe');
  }
 }
 g.deadline=now()+45;g.step++;
}
function festivalModify(action,b,g,t,host){
 const p=g.players[t];
 if(action==='join'){
  if(p)return;
  need(!host&&g.phase==='lobby','This show has already started.');
  const name=String(b.name??'').trim();
  need(name&&name.length<=24,'Enter a crew name, up to 24 characters.');
  need(!Object.values(g.players).some(x=>x.name.toLowerCase()===name.toLowerCase()),'That name is on the bill. Pick another crew name.');
  g.players[t]=festivalCrew(name,Object.keys(g.players).length);return;
 }
 need(g.step===b.step,'The show has advanced. Your screen will update.');
 if(action==='advance'){
  need(host&&g.phase!=='end','Only the host can advance the clock.');
  const crews=Object.values(g.players);
  need(crews.length,'Waiting for the first crew.');
  if(g.phase==='play'){
   need(crews.every(x=>x.locked)||now()>=g.deadline,'Crews still have time to choose.');
   for(const crew of crews)if(!crew.locked)festivalChoose(g,crew,festivalDefault[g.index],true);
  }
  festivalNext(g);return;
 }
 if(action==='choose'){
  need(p&&g.phase==='play','Join a crew to make a move.');
  if(p.locked){need(p.locked===b.move,'Your crew already chose.');return}
  festivalChoose(g,p,b.move);return;
 }
 need(false,'Unknown action.');
}
function festivalSnapshot(g,code,t,host){
 const p=g.players[t];need(host||p,'Join a crew first.');
 const expose=x=>({name:x.name,cash:x.cash,debt:x.debt,fans:x.fans,dj:x.dj,opener:x.opener,speakers:x.speakers,insured:x.insured,locked:!!x.locked,latest:x.history.at(-1),goal:goals[x.goal].name,mission:goals[x.goal].text});
 const scene=festivalScenes[g.index],s={kind:g.kind,phase:g.phase,code,host,solo:g.solo,step:g.step,index:g.index,deadline:g.deadline,now:now(),scene:{...scene,note:mascotNotes[g.index]}};
 if(host&&g.index>0){
  const players=Object.values(g.players);
  const premiums=100*players.filter(x=>x.insured).length;
  const claims=450*players.filter(x=>x.history[1]?.stamp==='Claim paid'||x.history[1]?.label==='Claim the covered loss').length;
  s.pool={reserve:450*players.length,premiums,claims};
 }
 if(host||g.phase==='end')s.crews=Object.values(g.players).map(x=>({...expose(x),...(g.phase==='end'?festivalResult(x):{})}));
 if(p)s.me={...expose(p),options:g.phase==='play'&&!p.locked?festivalOptions(g.index,p).map(({effect,...o})=>o):[],...(g.phase==='end'?festivalResult(p):{})};
 return s;
}
