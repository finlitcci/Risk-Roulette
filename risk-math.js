// Shared by the server settlement and the end-of-year replay.
function rrMoney(n){return Math.round(n*100)/100}
function rrBill(card,choice,outcome,start){
 const plan=card.plans[choice];
 if(!plan)return {choice:-1,outcome,start,price:0,due:0,paid:0,income:0,newDebt:0,cash:start,gap:0,score:0,recovery:'missed'};
 const pick=k=>plan[k]?.[outcome]??0;
 const due=pick('due'),income=pick('income'),price=plan.price,net=rrMoney(start-price+income-due);
 return {choice,outcome,start,price,due,paid:pick('paid'),income,newDebt:pick('debt'),cash:Math.max(0,net),gap:Math.max(0,-net),score:plan.need?.[outcome]??2,recovery:net<0?null:'settled'};
}
function rrRecover(receipt,mode){
 if(receipt.recovery!==null)return;
 receipt.recovery=mode;
 if(mode==='borrow')receipt.newDebt=rrMoney(receipt.newDebt+receipt.gap);
 else receipt.score=Math.min(receipt.score,mode==='temporary'?1:0);
}

// Coordinates use a common work surface on phones and touchpads.
function shiftGuide(kind,beat,variant=0){
 const lane=(beat+variant)%3;
 if(kind===3){
  const end=[253,56+lane*32],crest=[157,36+lane*6];
  return {start:[49,121],end,path:[[49,121],[100,117],[125,82],[136,crest[1]+8],crest,[180,crest[1]+7],[207,end[1]],end]};
 }
 if(kind===4&&beat<2){
  const angle=(variant*.18+beat)*Math.PI;
  const path=Array.from({length:13},(_,i)=>[Math.round(105+41*Math.cos(angle+i*Math.PI/12)),Math.round(83+41*Math.sin(angle+i*Math.PI/12))]);
  return {start:path[0],end:path.at(-1),path};
 }
 if(kind===4)return {start:[58,145],end:[224,145]};
 if(kind===5){
  const x=155+variant*9;
  if(beat===0)return {start:[x,89],end:[x,144],hold:280};
  if(beat===1)return {start:[66,51],end:[68,117]};
  return {start:[68,117],end:[200,94+variant*6]};
 }
 if(kind===2)return {fill:[.58,.76,.67][lane],period:1750};
 const tilt=kind===1?[-28,24,-8][lane]:[5,-7,1][lane];
 const y=kind===0?91:87;
 const start=[kind===0?83:53,y-tilt],end=[kind===0?217:247,y+tilt];
 return beat%2?{start:end,end:start}:{start,end};
}
function shiftGrade(job,trace){
 if(!Array.isArray(trace)||trace.length<2||trace.length>90)return null;
 let last=-1;
 for(const p of trace){
  if(!Array.isArray(p)||p.length!==3||!p.every(Number.isInteger)||p[0]<0||p[0]>300||p[1]<0||p[1]>180||p[2]<last||p[2]>20000)return null;
  last=p[2];
 }
 if(trace[0][2]!==0)return null;
 const first=trace[0],end=trace.at(-1),kind=job.kind,g=shiftGuide(kind,job.done.length,job.variant);
 if(kind===2){
  if(Math.hypot(first[0]-226,first[1]-81)>40||last<260)return null;
  const error=Math.abs(last/g.period-g.fill);
  return error>.20?null:Math.round(1000*Math.max(0,1-error/.20));
 }
 if(trace.length<3||last<170||Math.hypot(first[0]-g.start[0],first[1]-g.start[1])>34)return null;
 if(g.path){
  // Check the whole route in order. Sparse traces cannot jump across the peg or wheel.
  let previous=0;
  for(const waypoint of g.path.slice(1,-1)){
   const next=trace.findIndex((p,i)=>i>=previous&&Math.hypot(p[0]-waypoint[0],p[1]-waypoint[1])<=25);
   if(next<0)return null;
   previous=next;
  }
  const endError=Math.hypot(end[0]-g.end[0],end[1]-g.end[1]);
  if(endError>30)return null;
  let error=0,travel=0;
  for(let i=1;i<trace.length;i++){
   const a=trace[i-1],p=trace[i],dist=Math.hypot(p[0]-a[0],p[1]-a[1]);
   if(!dist)continue;
   const x=(a[0]+p[0])/2,y=(a[1]+p[1])/2;
   const nearest=Math.min(...g.path.slice(1).map((q,j)=>{
    const [sx,sy]=g.path[j],dx=q[0]-sx,dy=q[1]-sy;
    const f=Math.max(0,Math.min(1,((x-sx)*dx+(y-sy)*dy)/(dx*dx+dy*dy)));
    return Math.hypot(x-sx-f*dx,y-sy-f*dy);
   }));
   error+=dist*nearest;travel+=dist;
  }
  if(!travel||error/travel>26)return null;
  return Math.round(1000*Math.max(0,1-(error/travel*.65+endError*.35)/29));
 }
 if(g.hold){
  let i=trace.length-1;
  while(i>0&&Math.hypot(trace[i-1][0]-g.end[0],trace[i-1][1]-g.end[1])<=20)i--;
  if(last-trace[i][2]<g.hold)return null;
 }
 const [x,y]=g.start,dx=g.end[0]-x,dy=g.end[1]-y,length=Math.hypot(dx,dy);
 let covered=0,weightedError=0;
 for(const p of trace){
  const along=Math.min(length,Math.max(0,((p[0]-x)*dx+(p[1]-y)*dy)/length));
  const distance=Math.abs((p[0]-x)*dy-(p[1]-y)*dx)/length;
  const advance=Math.max(0,along-covered);
  weightedError+=advance*distance;covered=Math.max(covered,along);
 }
 const endError=Math.hypot(end[0]-g.end[0],end[1]-g.end[1]);
 if(covered<length*.8||endError>38||weightedError/covered>33)return null;
 return Math.round(Math.max(0,1-(weightedError/covered*.65+endError*.35)/35)*1000);
}
