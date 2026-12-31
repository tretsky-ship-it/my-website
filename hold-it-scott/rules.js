// The rules of holding it in. No graphics here, so the balance can be tested on its own.
const clamp=(v,a=0,b=100)=>Math.max(a,Math.min(b,v));
// cover = a noise that hides a fart. surge = a cramp you have to clench through. pose = what the yoga class does meanwhile.
export const LEVELS=[
  {id:'meeting',name:'The Monday meeting',when:'9:00 am',time:45,rate:9.5,
    brief:'Breakfast was a three-bean burrito. The quarterly numbers will take a while, and the room is very, very quiet.',
    cover:[['Cough','cough'],['Truck','truck'],['Shredder','shred'],['Laughter','laugh']],surge:[['Gurgle'],['Cramp'],['Bean two']],
    say:['Did a chair just squeak?','Is that the printer?','Moving on. Quickly.','Did someone microwave fish?']},
  {id:'elevator',name:'Elevator to 40',when:'12:15 pm',time:48,rate:10,linger:1,
    brief:'Smells linger in here, and every bit of stink builds suspicion. It only clears when the doors open.',
    cover:[['Doors open','ding'],['Cable groan','truck'],['Doors open','ding'],['Sneeze','cough']],surge:[['Sudden stop'],['Cramp'],['Lurch']],
    say:['Which floor is this smell on?','I can taste it.','Can we take the stairs?','My eyes.']},
  {id:'date',name:'First date',when:'7:00 pm',time:50,rate:11.2,surgeK:1.25,
    brief:'She picked a place famous for its bean dip. She keeps ordering more. It would be rude not to.',
    cover:[['Blender','shred'],['Birthday song','laugh'],['Tray drops','crash'],['Mariachi','horn']],surge:[['More bean dip'],['Extra beans'],['Chili shot']],
    say:['Oh! Was that the chair?','Do you smell the cheese course?','Tell me about your... health.','I should text my sister.']},
  {id:'yoga',name:'Couples yoga',when:'8:30 pm',time:52,rate:11.8,grip:1.22,
    brief:'She gave you a second chance. It is hot yoga. Every squat and fold squeezes out more gas, and clenching tires you faster.',
    cover:[['Group om','om','tree'],['Gong','gong','warrior'],['Deep exhale','breath','chair'],['Group om','om','tree']],surge:[['Deep squat','','squat'],['Down dog','','dog'],['Deeper squat','','squat']],
    say:['Breathe through your mouth, everyone.','That was not an om.','Release... not like that.','My chakras are closed.']},
  {id:'wedding',name:'Best man, worst day',when:'Saturday, 2:00 pm',dist:200,time:170,rate:12.4,
    brief:'The toilet is 200 feet away, at the far end of the aisle. Clenching slows you to a shuffle. Letting one rip gives you a push.',
    cover:[['Organ','organ'],['Church bells','gong'],['Aunt sobbing','cough'],['Applause','laugh']],surge:[['Cramp'],['Bar chili'],['Gurgle']],
    say:['Is he leaving?','Was that the organ?','Not during the vows!','I knew it. I said so.']},
];
export const PERKS=[
  {id:'beano',name:'Gas tablets',text:'Gas builds 12% slower for the rest of the game.'},
  {id:'cork',name:'Buns of steel',text:'Your clench lasts 25% longer.'},
  {id:'dog',name:'Another dog',text:'Blame the dog one more time in every level.'},
  {id:'pants',name:'Emergency pants',text:'Survive one blowout. Nobody needs to know.'},
];
export const SAFE=1.5; // seconds you can let go before it stops being only gas
export function track(L,rnd=Math.random){
  const out=[];let t=3.2,c=rnd()*4|0,s=rnd()*3|0,first=true,run=0;
  while(t<L.time+6){
    const cover=first||run<0||(run<1&&rnd()<.45);first=false;run=cover?Math.max(1,run+1):-1;
    const a=cover?L.cover[c++%L.cover.length]:L.surge[s++%L.surge.length],d=cover?1.5+rnd()*.7:1.3+rnd()*.7;
    out.push({kind:cover?'cover':'surge',label:a[0],snd:a[1]||'',pose:a[2]||'',t,d});t+=d+.9+rnd()*1.1}
  return out}
export function begin(i,perks=[],rnd){
  const L=LEVELS[i],n=k=>perks.filter(p=>p===k).length;
  return{i,L,t:0,gas:30,grip:100,danger:0,sus:0,stink:0,dist:0,held:0,out:0,tired:0,ev:track(L,rnd),slow:Math.pow(.88,n('beano')),strong:Math.pow(.8,n('cork')),dogs:1+n('dog'),pants:n('pants')?1:0,score:0,farts:0,over:'',now:null,clench:false,rip:false,loud:0}}
// advance dt seconds; `on` hears what happened
export function step(G,dt,inp,on=()=>{}){
  if(G.over)return;const L=G.L;G.t+=dt;
  const e=G.ev.find(e=>G.t>=e.t&&G.t<e.t+e.d)||null;if(e!==G.now){G.now=e;on('event',e)}
  const cover=e?.kind==='cover',surge=e?.kind==='surge',rip=inp.rip&&(G.gas>1||G.held>0);
  if(G.tired)G.tired=Math.max(0,G.tired-dt);
  G.clench=!!inp.clench&&!rip&&!G.tired&&G.grip>0;
  G.gas+=dt*L.rate*G.slow*(G.clench?.3:1);
  if(surge&&!rip)G.gas+=dt*(G.clench?3:30)*(L.surgeK||1);
  if(G.clench){G.grip-=dt*25*G.strong*(L.grip||1);if(G.grip<=0){G.grip=0;G.tired=1.1;on('tired')}}else G.grip=clamp(G.grip+dt*19);
  if(rip){
    if(!G.held){G.rip=true;G.out=0;G.peak=G.gas;G.heard=0;on('rip')}
    G.held+=dt;const p=G.gas,g=Math.min(G.gas,dt*31);G.gas-=g;G.out+=g;G.loud=G.held<.28?0:Math.min(1,.35+G.held*.3+p/260);
    if(L.linger)G.stink=clamp(G.stink+dt*30);
    if(!cover&&G.loud){G.sus+=dt*(24+36*G.loud);G.heard+=dt}
    if(cover)G.score+=dt*60;
    if(G.held>SAFE)G.danger+=dt*48;if(surge)G.danger+=dt*30;
    if(G.gas<=0&&G.held>.3)G.danger+=dt*26;
  }else if(G.held){const f={out:G.out,held:G.held,heard:G.heard,peak:G.peak,covered:G.heard<.12&&G.held>.28,silent:G.held<=.28};G.held=0;G.rip=false;G.loud=0;G.farts++;if(f.covered)G.score+=Math.round(f.out*4);else if(f.silent){G.score+=15;if(!cover)G.sus+=11}on('fart',f)}
  if(L.linger){G.sus+=dt*G.stink*.11;G.stink=clamp(G.stink-dt*(e?.snd==='ding'?75:2.2))}
  if(G.gas>=100){G.gas=100;G.danger+=dt*24}else if(!rip)G.danger-=dt*3;
  if(!rip)G.sus-=dt*4.2;
  G.danger=clamp(G.danger);G.sus=clamp(G.sus);G.score+=dt*(4+G.gas*.12);
  if(L.dist){G.dist+=dt*4.3*(rip?1.7:G.clench?.35:1);if(G.dist>=L.dist)G.over='win'}else if(G.t>=L.time)G.over='win';
  if(G.danger>=100){if(G.pants){G.pants=0;G.danger=0;G.gas=20;on('pants')}else G.over='blowout'}
  else if(G.sus>=100)G.over='busted';
  if(G.over)on('over',G.over);
}
export function blame(G){if(G.dogs<=0||G.over)return false;G.dogs--;G.sus=Math.max(0,G.sus-55);G.stink*=.3;return true}
