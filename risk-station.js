// The same normalized trace drives the workbench animation and the settled tip.
const stationNames=['Dish pit','Packing bench','Café counter','Soundcheck','Leak Patrol','Claims Desk'];
const stationVerbs=['Scrub back and forth','Pull tape along the seam','Hold to pour · lift at the line'];
function stationHint(job){
 const beat=Math.min(2,job.done.length);
 if(job.kind===3)return 'Loop the lead over the peg into the jack';
 if(job.kind===4)return beat===2?'Slide the tray under the drip':'Turn the wheel along the arrow';
 if(job.kind===5)return ['Pull the curl flat and hold','Press the stamp into the ink','Stamp the claim'][beat];
 return stationVerbs[job.kind];
}
let bench=null;

function shiftPanel(v){
 const job=v.me?.job;
 if(!job||v.me.pick!==null)return '';
 if(job.done.length===3)return '<p class="shift-paid" role="status">✓ '+s(stationNames[job.kind])+' · '+dollars(job.pay)+' earned'+(v.tactile?' including a '+dollars(job.pay-90)+' tip · '+(job.quality/10)+'% precision':'')+'</p>';
 return btn('station','<span>'+s(stationNames[job.kind])+'</span><b>'+ (job.done.length?'Resume shift':'Work a shift')+' · '+(v.tactile?'$90–150':dollars(job.pay))+'</b>','station-open',v.paused?'disabled':'');
}
function stationTone(high=false,kind=-1){
 if(!audioCtx||readKey('sound')==='off')return;
 const start=audioCtx.currentTime,notes=kind===3?(high?[98,147,196]:[110,165]):kind===4?(high?[620,920]:[280,340]):kind===5?(high?[128,512,660]:[155,104]):high?[523,659,784]:[410,560];
 notes.forEach((hz,i)=>{const t=start+i*.072,osc=audioCtx.createOscillator(),gain=audioCtx.createGain();
  osc.type='sine';osc.frequency.value=hz;gain.gain.setValueAtTime(.045,t);gain.gain.exponentialRampToValueAtTime(.0001,t+.135);
  osc.connect(gain);gain.connect(audioCtx.destination);osc.start(t);osc.stop(t+.14)});
}
function openStation(){
 const job=state.me?.job;if(!job||state.paused||state.phase!=='plan'||job.done.length===3)return;
 if(typeof AudioContext==='function'&&readKey('sound')!=='off'){try{audioCtx??=new AudioContext();audioCtx.resume().catch(()=>{})}catch{}}
 dialog('<section class="workbench"><p class="eyebrow">'+(state.tactile?'$90 base · up to $60 in tips':'Crew shift')+'</p><h2>'+stationNames[job.kind]+'</h2><div class="work-pips" aria-label="Shift progress"><i></i><i></i><i></i></div><canvas width="600" height="360" tabindex="0" aria-label="'+stationHint(job)+'. Keyboard: hold Space, use arrow keys to move, then release."></canvas><div class="work-foot"><b class="work-status" role="status">'+stationHint(job)+'</b><button type="button" class="quiet" data-action="stationsound" aria-label="Toggle shift sound">Sound '+(readKey('sound')==='off'?'off':'on')+'</button></div></section>');
 const canvas=modal.querySelector('canvas'),b={canvas,ctx:canvas.getContext('2d'),day:state.index,step:state.step,kind:job.kind,job,trace:null,pointer:null,busy:false,raf:0,closed:false,flash:0,miss:0,reduce:matchMedia('(prefers-reduced-motion: reduce)').matches};
 bench=b;
 const coords=e=>{const r=canvas.getBoundingClientRect();return [Math.round(Math.max(0,Math.min(300,(e.clientX-r.left)*300/r.width))),Math.round(Math.max(0,Math.min(180,(e.clientY-r.top)*180/r.height)))]};
 canvas.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0||b.pointer!==null)return;
  e.preventDefault();
  const p=coords(e);if(!beginStroke(b,p))return;
  canvas.setPointerCapture(e.pointerId);b.pointer=e.pointerId;
 };
 canvas.onpointermove=e=>{if(b.pointer===e.pointerId){const p=coords(e);b.cursor=p;
   if(b.busy&&b.returnStroke){const back=b.returnStroke,ms=Math.round(performance.now()-back.start);
    if(back.points.length<86&&ms-back.points.at(-1)[2]>=25)back.points.push([...p,ms]);
   }else moveStroke(b,p)}};
 canvas.onpointerup=e=>{if(b.pointer!==e.pointerId)return;b.pointer=null;b.cursor=coords(e);if(b.busy&&b.returnStroke)b.returnStroke.released=true;else finishStroke(b,b.cursor)};
 canvas.onpointercancel=canvas.onlostpointercapture=e=>{if(b.pointer===e.pointerId){b.pointer=null;b.trace=null;b.returnStroke=null}};
 canvas.onkeydown=e=>{
  if(e.code==='Space'){e.preventDefault();if(!e.repeat&&b.pointer===null){const g=currentGuide(b),p=g.start||[226,81];if(beginStroke(b,p))b.pointer='keys'}return}
  const dir={ArrowLeft:[-9,0],ArrowRight:[9,0],ArrowUp:[0,-9],ArrowDown:[0,9]}[e.key];
  if(dir&&b.trace&&b.pointer==='keys'){e.preventDefault();b.cursor=b.cursor.map((n,i)=>Math.min(i?180:300,Math.max(0,n+dir[i])));moveStroke(b,b.cursor)}
 };
 canvas.onkeyup=e=>{if(e.code==='Space'&&b.pointer==='keys'){e.preventDefault();b.pointer=null;finishStroke(b,b.cursor)}};
 canvas.focus({preventScroll:true});syncStation();renderStation(b);
}
function currentGuide(b){return shiftGuide(b.kind,Math.min(2,b.job.done.length),b.job.variant)}
function beginStroke(b,p){
 if(b.busy||b.job.done.length===3||state.paused||b.closed)return false;
 const start=currentGuide(b).start||[226,81];
 if(Math.hypot(p[0]-start[0],p[1]-start[1])>(b.kind===2?40:34)){b.miss=performance.now()+220;return false}
 b.startTime=performance.now();b.cursor=p;b.trace=[[...p,0]];b.miss=0;return true;
}
function moveStroke(b,p){
 if(!b.trace||b.busy)return;
 const ms=Math.min(19999,Math.round(performance.now()-b.startTime)),prev=b.trace.at(-1);
 if(ms-prev[2]>=25){
  if(b.trace.length>=86)b.trace=b.trace.filter((_,i)=>i%2===0);
  b.trace.push([...p,ms]);
 }
 // A clean return stroke can start under the same held finger.
 if(b.kind===0&&ms>=180){const target=currentGuide(b).end;if(Math.hypot(p[0]-target[0],p[1]-target[1])<12)finishStroke(b,p)}
}
async function finishStroke(b,p){
 if(!b.trace||b.busy||b.closed)return;
 const trace=b.trace;b.trace=null;trace.push([...p,Math.min(20000,Math.round(performance.now()-b.startTime))]);
 const grade=shiftGrade(b.job,trace);
 if(grade===null){b.miss=performance.now()+350;setStationStatus(b,b.kind===2?(trace.at(-1)[2]<currentGuide(b).fill*currentGuide(b).period?'A little more':'Lift a little earlier'):'Follow the arrow');return}
 const progress=b.job.done.length;b.busy=true;b.flash=performance.now()+260;stationTone(false,b.kind);
 // Buffer the return scrub while the completed pass travels to the classroom server.
 if(b.kind===0&&b.pointer!==null&&progress<2)b.returnStroke={start:performance.now(),points:[[...p,0]],released:false};
 try{
  const next=await api('gesture',{progress,trace,step:b.step});
  if(b.closed&&state.index!==b.day)return;
  if(next.step>=state.step)apply(next);
  if(!b.closed&&next.me?.job?.done.length===3)stationTone(true,b.kind);
 }catch(e){
  if(!b.closed){setStationStatus(b,e.message);b.miss=performance.now()+350}
 }finally{
  b.busy=false;
  const back=b.returnStroke;b.returnStroke=null;
  if(!b.closed&&back&&!state.paused&&b.job.done.length===progress+1&&b.job.done.length<3){
   if(!back.released||back.points.length>1){b.startTime=back.start;b.trace=back.points;
    if(back.released)finishStroke(b,b.cursor);else moveStroke(b,b.cursor)}
  }
 }
}
function setStationStatus(b,txt){if(!b.closed)modal.querySelector('.work-status').textContent=txt}
function syncStation(){
 const b=bench;if(!b)return;
 if(!modal.open||!modal.querySelector('canvas')||state.phase!=='plan'||state.index!==b.day||state.me?.pick!==null){closeStation();if(modal.open&&modal.querySelector('canvas'))modal.close();return}
 b.job=state.me.job;b.step=state.step;
 if(state.paused){b.trace=null;b.pointer=null;b.returnStroke=null}
 const n=b.job.done.length,box=modal.querySelector('.workbench');
 b.canvas.setAttribute('aria-label',stationHint(b.job)+'. Keyboard: hold Space, use arrow keys to move, then release.');box.classList.toggle('job-finished',n===3);
 modal.querySelectorAll('.work-pips i').forEach((p,i)=>p.classList.toggle('filed',i<n));
 setStationStatus(b,state.paused?'Teacher paused the game':n===3?'Earned '+dollars(b.job.pay)+(state.tactile?' · '+dollars(b.job.pay-90)+' tip · '+(b.job.quality/10)+'% precision':''):stationHint(b.job));
 if(n===3&&!box.querySelector('[data-action="dismiss"]'))box.insertAdjacentHTML('beforeend',btn('dismiss','Back to my plan','return-plan'));
}
function closeStation(){if(bench){bench.closed=true;cancelAnimationFrame(bench.raf);bench=null}}
function drawTradeBench(b,g,pointer,n,t,tools){
 const {ctx,box,oval,line,label,poly}=tools,ink='#152724',cream='#f7edcf',mint='#85e8bd',gold='#ffd273';
 const active=n<3,beat=Math.min(2,n),cursor=pointer||g.start;
 const path=g.path||[g.start,g.end];
 const hit=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
 const aim=(color=cream)=>{
  if(!active)return;
  for(let i=1;i<path.length;i++)line(path[i-1],path[i],color,2,[4,5]);
  oval(...g.end,16,16,'#1d423f55',mint);
  const f=b.reduce?.57:(t%1300)/1300,segment=Math.min(path.length-2,Math.floor(f*(path.length-1)));
  const a=path[segment],z=path[segment+1],u=f*(path.length-1)-segment;
  ctx.save();ctx.translate(a[0]+(z[0]-a[0])*u,a[1]+(z[1]-a[1])*u);ctx.rotate(Math.atan2(z[1]-a[1],z[0]-a[0]));
  poly([[-5,-5],[4,0],[-5,5],[-2,0]],gold);ctx.restore();
 };
 if(b.kind===3){
  box(13,22,274,138,8,'#263534','#63756b');box(21,33,54,110,4,'#172326');
  for(let y=44;y<118;y+=9)line([30,y],[65,y],'#50605a',3);
  box(230,28,45,116,5,'#1a2322','#6c7871');
  const cableColors=['#e19854','#7cc5dd','#c98ba8'];
  for(let k=0;k<3;k++){
   const h=shiftGuide(3,k,b.job.variant),color=cableColors[k],peg=h.path[4];
   oval(253,h.end[1],9,9,'#090f11','#958d76');
   if(k>=n&&k!==beat)continue;
   oval(peg[0],peg[1]+11,9,9,'#192423','#9d9982');
   let points=k<n?h.path:[h.start];
   if(k===beat&&active&&pointer){
    // Keep the cord wrapped around each guide the player has passed.
    let reached=0;
    for(const pt of b.trace)if(reached<h.path.length-2&&hit(pt,h.path[reached+1])<25)reached++;
    points=[...h.path.slice(0,reached+1),pointer];
   }
   const run=[[32,135],...points];for(let i=1;i<run.length;i++){line(run[i-1],run[i],ink,7);line(run[i-1],run[i],color,4)}
   if(k<n)box(h.end[0]-8,h.end[1]-4,13,8,3,color);
  }
  aim('#b9c9af');
  if(active){const [x,y]=cursor;box(x-13,y-7,18,14,4,cableColors[beat],ink);box(x+4,y-3,9,6,2,'#e7cf9e',ink)}
  for(let k=0;k<3;k++)box(88+k*11,141,7,7,2,k<n?mint:'#50605a');
 }else if(b.kind===4){
  box(18,39,216,18,4,'#77928c',ink);box(211,43,25,35,4,'#78938d',ink);box(208,70,31,10,3,'#acbcb1',ink);
  let turns=Math.min(n,2);
  if(pointer&&beat<2){
   const start=Math.atan2(g.start[1]-83,g.start[0]-105),angle=Math.atan2(pointer[1]-83,pointer[0]-105);
   const swept=(angle-start+2*Math.PI)%(2*Math.PI);
   turns+=swept>1.5*Math.PI?0:Math.min(1,swept/Math.PI);
  }
  const water=Math.max(1,Math.ceil(4-turns*1.5));
  for(let k=0;k<water;k++){
   const f=b.reduce?.55:((t/(520+60*k)+k*.23)%1);
   const x=224+(k-(water-1)/2)*f*12,y=82+f*51;oval(x,y,2.6,4.5,'#96dce5');
  }
  const cx=105,cy=83;oval(cx,cy,47,47,'#173c39',ink);oval(cx,cy,40,40,'#537368','#ebaa67');oval(cx,cy,29,29,'#283e37');
  let a=(b.job.variant*.18+Math.min(n,2))*Math.PI;
  if(active&&beat<2&&pointer)a=Math.atan2(pointer[1]-cy,pointer[0]-cx);
  for(let j=0;j<4;j++){const u=a+j*Math.PI/2;line([cx,cy],[cx+35*Math.cos(u),cy+35*Math.sin(u)],'#dc9962',6)}
  oval(cx,cy,10,10,'#c78754',ink);
  const tray=n===3?g.end:beat===2?cursor:[58,145];poly([[tray[0]-31,138],[tray[0]+31,138],[tray[0]+24,154],[tray[0]-24,154]],'#9fbcb4');line([tray[0]-31,138],[tray[0]+31,138],cream,3);
  aim(cream);if(active&&beat<2)oval(...cursor,10,10,gold,ink);
 }else{
  box(16,18,268,143,8,'#544538','#94734f');
  const paperX=103,curl=beat===0&&active?Math.max(0,Math.min(1,(g.end[1]-cursor[1])/55)):0;
  const edge=146-49*curl;
  box(paperX+3,37,140,edge-31,3,'#302d27');box(paperX,32,140,edge-32,3,cream);
  label('FINLIT CLAIMS',171,53,12,'#244239');for(let j=0;j<3;j++)line([116,62+j*8],[j===1?170:199,62+j*8],'#a59b80',2);
  if(curl>.02){box(paperX,edge-9,140,12,5,'#c9b88f');line([106,edge+2],[241,edge+2],'#9b835e',2)}
  const final=shiftGuide(5,2,b.job.variant).end;
  if(n>0){ctx.strokeStyle='#8d8e72';ctx.setLineDash([3,3]);ctx.strokeRect(final[0]-24,final[1]-12,48,24);ctx.setLineDash([])}
  box(36,100,64,31,5,'#192622','#939984');box(41,105,54,20,3,'#813a3f');
  if(active&&beat===0){aim('#796d4b');line([cursor[0]-18,cursor[1]],[cursor[0]+18,cursor[1]],gold,5);
   if(pointer&&hit(pointer,g.end)<=20){
    if(!b.holdSince)b.holdSince=t;
    ctx.beginPath();ctx.arc(...g.end,19,-Math.PI/2,-Math.PI/2+2*Math.PI*Math.min(1,(t-b.holdSince)/g.hold));ctx.strokeStyle=mint;ctx.lineWidth=4;ctx.stroke();
   }else b.holdSince=0;
  }else if(active)aim('#9caa96');
  const stamp=n===3?[55,53]:beat===0?[66,51]:cursor;
  box(stamp[0]-17,stamp[1]-4,34,11,3,'#bb934d',ink);box(stamp[0]-5,stamp[1]-19,10,17,3,'#703333');oval(stamp[0],stamp[1]-20,11,7,'#a94f42',ink);
  if(n===3){
   ctx.save();ctx.translate(...final);ctx.rotate(-.12);ctx.strokeStyle='#a34238';ctx.lineWidth=2;ctx.strokeRect(-24,-11,48,22);label('PAID',0,6,16,'#a34238');ctx.restore()}
 }
}

function renderStation(b){
 if(b.closed)return;
 const ctx=b.ctx,t=performance.now(),g=currentGuide(b),n=b.job.done.length,complete=n===3;
 const rect=b.canvas.getBoundingClientRect(),scale=Math.min(3,window.devicePixelRatio||1),width=Math.max(300,Math.round(rect.width*scale));
 if(b.canvas.width!==width){b.canvas.width=width;b.canvas.height=Math.round(width*.6)}
 ctx.setTransform(b.canvas.width/300,0,0,b.canvas.height/180,0,0);ctx.clearRect(0,0,300,180);ctx.save();
 const ink='#1d302e',mint='#79e4c0',gold='#ffd27b',cream='#f6ecd2';
 const box=(x,y,w,h,r,fill,stroke)=>{ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=2;ctx.stroke()}};
 const oval=(x,y,rx,ry,fill,stroke)=>{ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=2;ctx.stroke()}};
 const line=(a,z,color,w=2,dash=[])=>{ctx.beginPath();ctx.setLineDash(dash);ctx.moveTo(...a);ctx.lineTo(...z);ctx.strokeStyle=color;ctx.lineWidth=w;ctx.lineCap='round';ctx.stroke();ctx.setLineDash([])};
 const label=(text,x,y,size,color)=>{ctx.font='bold '+size+'px sans-serif';ctx.fillStyle=color;ctx.textAlign='center';ctx.fillText(text,x,y)};
 const poly=(points,fill)=>{ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle=fill;ctx.fill()};
 if(!b.reduce&&b.miss>t)ctx.translate(Math.sin(t/24)*2,0);
 box(0,0,300,180,9,'#203935');box(5,5,290,170,8,'#29433d','#56786b');
 [[13,13],[287,13],[13,167],[287,167]].forEach(([x,y])=>{oval(x,y,3,3,'#91a695');line([x-1,y+1],[x+1,y-1],ink,1)});
 const pointer=b.trace?b.cursor:null;
 let fraction=0;
 if(b.kind!==2&&pointer){const dx=g.end[0]-g.start[0],dy=g.end[1]-g.start[1];fraction=Math.min(1,Math.max(0,((pointer[0]-g.start[0])*dx+(pointer[1]-g.start[1])*dy)/(dx*dx+dy*dy)))}
 if(b.kind===0){
  oval(150,101,102,66,'#142d29');oval(150,91,103,68,'#aecab8');oval(150,86,101,66,cream,'#a7c8b8');oval(150,86,79,49,'#e1e4cd','#99baac');
  const stains=[[109,74,19],[161,97,21],[188,75,16]];
  if(!complete)stains.forEach(([x,y,r],i)=>{const f=Math.max(.01,1-(n+fraction)/3);ctx.save();ctx.globalAlpha=f;oval(x,y,r*(.35+.65*f),7*f+3,'#a56837');oval(x+8,y+6,r*.65*f,5*f,'#b27a45');ctx.restore()});
 }else if(b.kind===1){
  box(34,43,233,110,7,'#182922');box(29,32,242,112,5,'#c88c54','#67472e');box(35,38,230,99,3,'#d8a66b');
  box(41,47,47,17,2,'#ede1bd');for(let i=0;i<10;i++)line([46+3*i,51],[46+3*i,59],ink,i%3+1);
  for(let i=0;i<Math.min(3,n);i++){const old=shiftGuide(1,i,b.job.variant);line(old.start,old.end,'#b88653',12);line(old.start,old.end,'#edce8e',8)}
  if(!complete){line(g.start,g.end,'#61442f',3,[5,4]);if(pointer)line(g.start,pointer,'#ffe0a2',9)}
 }else if(b.kind===2){
  const level=complete?g.fill:pointer?Math.min(1,(t-b.startTime)/g.period):0;
  box(34,143,221,12,3,'#132a26');box(51,26,170,19,5,'#739488',ink);box(105,42,19,13,2,'#d2b87e',ink);
  box(76,65,81,82,9,'#abc8b5',ink);box(81,69,71,73,5,'#e0e7cf');
  ctx.save();ctx.beginPath();ctx.roundRect(81,69,71,73,5);ctx.clip();box(80,142-70*level,74,70*level+1,1,'#a2653b');box(80,141-70*level,74,5,1,'#eccc89');ctx.restore();
  if(pointer)line([114,55],[114,141-70*level],'#d7a05b',4);
  const mark=142-g.fill*70;box(76,mark-5,80,10,3,'#52b58d50');line([74,mark],[159,mark],'#206b53',2,[4,3]);poly([[161,mark],[169,mark-5],[169,mark+5]],mint);
  line([202,45],[226,pointer?91:81],cream,8);oval(226,pointer?91:81,21,18,pointer?mint:gold,ink);
  if(!pointer&&!complete){line([226,118],[226,105],cream,2);poly([[220,110],[226,101],[232,110]],cream)}
 }
 if(b.kind>=3)drawTradeBench(b,g,pointer,n,t,{ctx,box,oval,line,label,poly});
 if(!complete&&b.kind<2){
  const [x,y]=g.end,[sx,sy]=g.start;
  const pulse=b.reduce?0:Math.sin(t/230)*2;
  oval(x,y,17+pulse,17+pulse,'#284b3e44',mint);oval(x,y,4,4,mint);
  if(!pointer){
   const f=b.reduce?.5:((t%1500)/1500)*.52+.25,px=sx+(x-sx)*f,py=sy+(y-sy)*f;
   ctx.save();ctx.translate(px,py);ctx.rotate(Math.atan2(y-sy,x-sx));poly([[-6,-5],[3,0],[-6,5],[-2,0]],ink);ctx.restore();
  }
  const [tx,ty]=pointer||g.start;ctx.save();ctx.translate(tx,ty);ctx.rotate(b.kind===0?-.17:.12);
  if(b.kind===0){box(-19,-12,38,25,6,'#36765f',ink);box(-19,-14,38,19,6,gold,ink);[[-9,-8],[1,-1],[8,-9]].forEach(([a,z])=>oval(a,z,2,1.5,'#b68a38'))}
  else{box(-15,-10,31,20,5,'#ba563c',ink);oval(-5,-4,10,10,'#f7d38a',ink);oval(-5,-4,4,4,'#756e52');line([10,7],[17,10],ink,3)}
  ctx.restore();
 }
 if(complete){const top=b.kind>=3?145:63;box(68,top,164,b.kind>=3?30:51,8,'#143a2e','#97e0b5');label('✓  +'+dollars(b.job.pay),150,top+(b.kind>=3?22:34),b.kind>=3?19:28,cream)}
 else if(state.paused){box(91,68,118,38,6,ink);label('Paused',150,94,18,cream)}
 else if(b.flash>t){label('✓',272,31,22,mint)}
 ctx.restore();b.raf=requestAnimationFrame(()=>renderStation(b));
}
