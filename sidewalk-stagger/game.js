// Rules, sound, input and the heads-up display.

const $=i=>document.getElementById(i),R=Math.random,TAU=Math.PI*2;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),pick=a=>a[R()*a.length|0];
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
let best=0,muted=false,who='afro';try{if(localStorage.getItem('stagger-who')==='party')who='party'}catch{}
const feet=()=>who==='party'?'slipper':'shoe';
try{best=+localStorage.getItem('stagger-best')||0;muted=localStorage.getItem('stagger-mute')==='1'}catch{}

/* ---------- state ---------- */
const G={mode:'title',block:1,lives:3,score:0,booze:0,t:0};
const STATES=['Sober','Loosened up','Tipsy','Buzzed','Sloshed','Hammered','Plastered','Seeing double','Barely upright'];
const LEN=b=>95+b*15,SPEED=b=>2.35+Math.min(b,8)*.05;
let things=[],world=null;

function build(){
  const L=G.L=LEN(G.block);things=[];
  // dog mess, always leaving a clean way through that a sober person could follow
  let gap=0;const step=Math.max(2.65,3.25-G.block*.08),gw=Math.max(.4,.48-G.block*.012);
  for(let z=11;z<L-3;z+=step*(.85+R()*.3)){
    gap=clamp(gap+(R()*2-1)*.75,-.6,.55);
    const n=1+(R()<Math.min(.7,.3+G.block*.07))+(R()<Math.min(.3,G.block*.04)),row=[];
    for(let i=0;i<n*8&&row.length<n;i++){const x=R()*1.8-.92,r=.09+R()*.065;
      if(Math.abs(x-gap)<gw||row.some(o=>Math.abs(o.x-x)<o.r+r+.05))continue;
      row.push({k:'poop',x,r,z:z+R()*.5,steam:R()<.35,fly:R()*9})}
    things.push(...row);
    if(row.length<2&&R()<.16)things.push({k:pick(['hydrant','trash']),x:gap>0?-.82:.85,r:.13,z:z+.9});
  }
  things.push({k:'coffee',x:R()-.5,r:.2,z:L*(.42+R()*.1)});if(G.block>2)things.push({k:'coffee',x:R()-.5,r:.2,z:L*(.7+R()*.1)});
  // what else the block has in store. Each new block adds one
  const B=G.block,plan=[];
  if(B>1)for(const f of B>5?[.34,.72]:[.5]){const z=L*(f+R()*.06);things=things.filter(o=>o.k==='coffee'||Math.abs(o.z-z)>1.5);things.push({k:'spout',x:1.12,r:0,z,ph:R()*3,on:false})}
  if(B>2)for(const f of B>5?[.12,.42,.66]:B>3?[.12,.60]:[.3])plan.push({at:L*(f+R()*.05),k:'skate'});
  if(B>3)plan.push({at:L*(.26+R()*.05),k:'sweeper'});plan.sort((a,b)=>a.at-b.at);
  Object.assign(G,{plan,mob:[],d:0,x:0,v:0,thirst:.35,swig:0,safe:0,hic:5,hicWarn:0,rev:0,revWarn:0,revIn:6,step:0,lean:0,buf:[],dog:null,dogAt:G.block>1?L*.25:1e9,dirty:3-G.lives,folk:[],folkIn:3+R()*3});world?.build(L);
}

/* ---------- sound ---------- */
let ac,out,amb;
const noise=(d,f)=>{const n=ac.sampleRate*d|0,b=ac.createBuffer(1,n,ac.sampleRate),q=b.getChannelData(0);let l=0;for(let i=0;i<n;i++)q[i]=f(i/n,l=l*.985+(R()*2-1)*.12);return b};
const burst=(d,type,f1,f2,v,env,pan=0,at=0)=>{const t=ac.currentTime+at,s=ac.createBufferSource(),f=ac.createBiquadFilter(),a=ac.createGain(),p=ac.createStereoPanner();s.buffer=noise(d,u=>(R()*2-1)*env(u));f.type=type;f.Q.value=.8;f.frequency.setValueAtTime(f1,t);f.frequency.exponentialRampToValueAtTime(f2,t+d);a.gain.value=v;p.pan.value=pan;s.connect(f).connect(a).connect(p).connect(out);s.start(t)};
function snd(k,x=0){if(muted||(!ac&&/step|flap|car/.test(k)))return;try{
  ac??=new AudioContext();if(ac.state==='suspended')ac.resume();
  if(!out){out=ac.createGain();out.connect(ac.destination);
    // the city, far off: a low rumble that never quite repeats
    const s=ac.createBufferSource(),f=ac.createBiquadFilter();amb=ac.createGain();s.buffer=noise(9,(u,l)=>l*Math.min(1,u*20,(1-u)*20));s.loop=true;f.type='lowpass';f.frequency.value=420;amb.gain.value=.16;s.connect(f).connect(amb).connect(out);s.start()}
  out.gain.value=muted?0:1;
  const t=ac.currentTime,tone=(f,f2,d,type='sine',v=.18,at=0)=>{const o=ac.createOscillator(),a=ac.createGain();o.type=type;o.frequency.setValueAtTime(f,t+at);o.frequency.exponentialRampToValueAtTime(f2,t+at+d);a.gain.setValueAtTime(v,t+at);a.gain.exponentialRampToValueAtTime(.001,t+at+d);o.connect(a).connect(out);o.start(t+at);o.stop(t+at+d)};
  if(k==='gulp')for(let i=0;i<3;i++)tone(170,340,.12,'sine',.3,i*.2);
  if(k==='hic')tone(330,720,.09,'triangle',.25);
  if(k==='bump')tone(150,55,.18,'square',.12);
  if(k==='good')[440,554,659].forEach((f,i)=>tone(f,f,.14,'triangle',.18,i*.09));
  if(k==='win')[392,494,587,784].forEach((f,i)=>tone(f,f,.22,'triangle',.2,i*.13));
  if(k==='lose')[330,277,220,165].forEach((f,i)=>tone(f,f*.94,.3,'sawtooth',.09,i*.24));
  if(k==='step')burst(.09,'bandpass',G.dirty>0?420:900,180,G.dirty>0?.16:.10,u=>(1-u)**3);
  if(k==='flap')for(let i=0;i<9;i++)burst(.06,'bandpass',1500,700,.13*(1-i/11),u=>Math.sin(u*Math.PI),R()*.8-.4,i*.055+R()*.012);
  if(k==='car'){const p=x>6?.7:.5;burst(2.6,'lowpass',900,260,.30,u=>Math.sin(Math.PI*Math.min(1,u*1.5+.0))**2*(u<.66?1:0),p);burst(2.2,'bandpass',2600,900,.05,u=>Math.sin(Math.PI*u)**3,p)}
  if(k==='bark')for(const at of[0,.24]){const o=ac.createOscillator(),a=ac.createGain(),f=ac.createBiquadFilter();o.type='sawtooth';o.frequency.setValueAtTime(420,t+at);o.frequency.exponentialRampToValueAtTime(170,t+at+.13);f.type='bandpass';f.frequency.value=850;f.Q.value=1.2;a.gain.setValueAtTime(.001,t+at);a.gain.exponentialRampToValueAtTime(.32,t+at+.015);a.gain.exponentialRampToValueAtTime(.001,t+at+.15);o.connect(f).connect(a).connect(out);o.start(t+at);o.stop(t+at+.17);burst(.1,'bandpass',1100,500,.12,u=>1-u,0,at)}
  if(k==='skate'){burst(4.6,'bandpass',420,1500,.34,u=>(u<.78?(u/.78)**2.2:((1-u)/.22)**1.5)*(.75+.25*Math.sin(u*420)))}
  if(k==='beep')tone(1180,1180,.16,'square',.05*Math.min(1,6/Math.max(4,x)));
  if(k==='splash')burst(1.5,'highpass',1300,2300,.13,u=>Math.min(1,u*9)*Math.min(1,(1-u)*4),.35);
  if(k==='squish'){const n=ac.sampleRate*.3,b=ac.createBuffer(1,n,ac.sampleRate),q=b.getChannelData(0);for(let i=0;i<n;i++)q[i]=(R()*2-1)*(1-i/n)*Math.abs(Math.sin(i/n*14));const s=ac.createBufferSource(),f=ac.createBiquadFilter(),a=ac.createGain();s.buffer=b;f.type='lowpass';f.frequency.setValueAtTime(1500,t);f.frequency.exponentialRampToValueAtTime(250,t+.3);a.gain.value=.6;s.connect(f).connect(a).connect(out);s.start()}
}catch{}}
// a little dance tune, built from nothing. It loops until he walks on
let band=null;function tune(on){if(band){const b=band;band=null;clearInterval(b.id);try{b.g.gain.setTargetAtTime(0,ac.currentTime,.05);setTimeout(()=>b.g.disconnect(),400)}catch{}}
  if(!on||muted||!ac||calm)return;try{const g=ac.createGain();g.gain.value=.5;g.connect(out);const B=60/118/2,t0=ac.currentTime+.55,afro=who!=='party';let i=0;
    const note=(f,t,d,ty,v)=>{const o=ac.createOscillator(),a=ac.createGain(),q=ac.createBiquadFilter();o.type=ty;o.frequency.value=f;q.type='lowpass';q.frequency.setValueAtTime(ty==='sawtooth'?1500:3500,t);q.frequency.exponentialRampToValueAtTime(300,t+d);a.gain.setValueAtTime(v,t);a.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(q).connect(a).connect(g);o.start(t);o.stop(t+d+.02)};
    const hit=(t,d,f,v)=>{const s=ac.createBufferSource(),q=ac.createBiquadFilter(),a=ac.createGain();s.buffer=noise(d,u=>(R()*2-1)*(1-u)**3);q.type='highpass';q.frequency.value=f;a.gain.value=v;s.connect(q).connect(a).connect(g);s.start(t)};
    const kick=t=>{const o=ac.createOscillator(),a=ac.createGain();o.frequency.setValueAtTime(130,t);o.frequency.exponentialRampToValueAtTime(42,t+.13);a.gain.setValueAtTime(.55,t);a.gain.exponentialRampToValueAtTime(.001,t+.2);o.connect(a).connect(g);o.start(t);o.stop(t+.22)};
    const root=afro?[55,55,65.4,73.4]:[65.4,87.3,98,65.4],oom=[0,2,4,7,4,2,0,4],mel=[12,16,19,16,12,16,19,24,17,21,24,21,19,16,14,12];
    const put=()=>{while(i<4096&&t0+i*B<ac.currentTime+.5){const t=t0+i*B,b=i%8,r=root[(i>>3)%4];if(b%2===0)kick(t);hit(t,.05,7500,b%2?.16:.07);if(b===2||b===6)hit(t,.14,1800,.20);
        if(afro){note(b%2?r*2:r,t,.2,'sawtooth',.30);if(b===3||b===6)for(const c of[1,1.2,1.5])note(r*4*c,t,.13,'square',.045)}
        else{if(b%2===0)note(b%4?r*1.5:r,t,.2,'triangle',.5);else for(const c of[1,1.26,1.5])note(r*4*c,t,.09,'square',.04);note(261.6*2**((mel[i%16]-12)/12)*(i%32>15&&i%4===3?1.122:1),t,.16,'triangle',.20)}i++}};
    put();band={g,id:setInterval(put,150)}}catch{}}
let sayT=0;function say(s,t=1){$('say').textContent=s;$('say').classList.add('on');sayT=t}

/* ---------- rules ---------- */
const held={l:0,r:0};
function swig(chug){
  if(G.swig>0||(!chug&&G.thirst<.2))return;
  G.swig=chug?1.5:.9;G.booze=Math.min(8,G.booze+(chug?1.8:1));G.thirst=0;
  if(!chug)G.score+=50;say(chug?'Too thirsty! Chugging it':pick(['Glug','Ahh','Smooth','One for the road']),.9);snd('gulp')}
function hurt(msg,s){G.lives--;G.dirty++;G.safe=1.5;say(msg,1.2);snd(s);if(G.lives<=0)over()}
function over(){G.mode='over';snd('lose');const nb=G.score>best;save();
  card(who==='party'?'Slippers ruined':'Shoes ruined',`You made it ${Math.round(G.d/G.L*100)}% of the way down block ${G.block}, ${STATES[Math.round(G.booze)].toLowerCase()}.`,`Score ${G.score}. ${nb?'That is your best yet.':'Best '+best+'.'}`,'Try again')}
function save(){if(G.score>best){best=G.score;try{localStorage.setItem('stagger-best',best)}catch{}}}
const NEWS={2:'Next block: somebody burst a hydrant. Time it, or take a cold shower.',3:'Next block: skateboarders. Get out of their line.',4:"Next block: the street sweeper is out. Dodge it and it clears you a path."};
function win(){G.mode='won';const bonus=200+G.lives*100;G.score+=bonus;save();snd('win');tune(true);
  const heal=G.lives<3;card(`Block ${G.block} survived`,`You reached the corner with ${G.lives} clean ${feet()}${G.lives>1?'s':''} left. Bonus ${bonus}.`,`Score ${G.score}. ${heal?'You wipe one ${feet()} on the grass. ':''}${NEWS[G.block+1]||"The next block is longer, dirtier, and the bottle isn't empty."}`,'Next block')}
function card(t,p,s,b){paintG();intro=false;$('me').toggleAttribute('hidden',true);$('ct').textContent=t;$('cp').textContent=p;$('cs').textContent=s;$('go').textContent=b;$('card').hidden=false;$('go').focus({preventScroll:true})}
function go(){
  tune(false);  snd('good');$('card').hidden=true;$('go').blur();
  if(G.mode==='paused'){G.mode='play';return}
  if(G.mode==='won'){G.block++;G.lives=Math.min(3,G.lives+1);G.booze=G.booze*.4}
  else if(G.mode==='over'){Object.assign(G,{block:1,lives:3,score:0,booze:0})}
  build();G.mode='play';say('Block '+G.block,1.2)}
function pause(){if(G.mode==='play'){G.mode='paused';held.l=held.r=0;card('Hold on','Leaning on a wall for a second.','Score '+G.score+'. Best '+best+'.','Keep walking')}}

function step(dt){
  const b=G.booze;G.t+=dt;
  // drink-delayed steering
  G.buf.push([G.t,held.r-held.l]);const at=G.t-b*.038;let inp=0;
  while(G.buf.length>1&&G.buf[1][0]<=at)G.buf.shift();
  if(G.buf[0][0]<=at)inp=G.buf[0][1];
  if(G.rev>0){inp=-inp;G.rev-=dt;if(G.rev<=0)say('Left is left again',.8)}
  if(b>=5&&G.rev<=0){if(G.revWarn>0){if((G.revWarn-=dt)<=0){G.rev=2.6;G.revIn=8+R()*4}}
    else if((G.revIn-=dt)<=0){G.revWarn=.9;say('Left is right!',2.4)}}
  if(G.swig>0){G.swig-=dt;inp*=.45}
  const sway=b*.16*(Math.sin(G.t*1.25)+.7*Math.sin(G.t*2.13+1));
  G.v+=(inp*7.5/(1+b*.17)+sway-G.v*5.2/(1+b*.24))*dt;
  if(b>=2){if(G.hicWarn>0){if((G.hicWarn-=dt)<=0){G.v+=G.hicDir*(.45+b*.09);snd('hic')}}
    else if((G.hic-=dt)<=0){G.hic=4+R()*5;G.hicWarn=.35;G.hicDir=R()<.5?-1:1;if(G.revWarn<=0&&G.rev<=0)say('Hic!',.6)}}
  G.x+=G.v*dt;G.safe-=dt;
  const sp=SPEED(G.block)*(G.swig>0?.7:1)*(G.safe>.9?.45:1);
  G.d+=sp*dt;G.step+=sp*dt*3.4;
  G.lean+=(G.v*.16+Math.sin(G.t*1.6)*b*.018-G.lean)*dt*6;
  G.booze=Math.max(0,b-dt*.02);
  G.thirst+=dt/Math.max(9,11.5-G.block*.3);if(G.thirst>=1)swig(true);
  if(G.x<-1){G.x=-1;G.v=.75;say('Oof, wall',.6);snd('bump')}
  if(G.x>1.04){G.x=.6;G.v=-.2;hurt('Off the curb!','bump');if(G.mode!=='play')return}
  // the dog
  if(!G.dog&&!G.mob.length&&G.d>G.dogAt&&G.d<G.L-30){G.dog={k:'dog',x:-.3,z:G.d+9,left:9,drop:1.2};G.dogAt=G.d+45;say('Whose dog is that?',1.2);snd('bark')}
  if(G.dog){const o=G.dog;o.left-=dt;o.z+=(o.left>0?sp:sp*3)*dt;o.x=Math.sin(G.t*.9)*.65;
    if((o.drop-=dt)<0&&o.left>0){o.drop=1.5+R();things.push({k:'poop',x:o.x,z:o.z-.3,r:.1,steam:1,fly:0})}
    if(o.z>G.d+40)G.dog=null}
  // hazards on the move. They wait their turn so two never arrive together
  if(G.plan[0]&&G.d>G.plan[0].at){const p=G.plan[0];if(G.d>G.L-44)G.plan.shift();else if(!G.mob.length&&!G.dog&&!G.folk.some(m=>m.z>G.d)){
      if(p.k==='skate'){const n=pick((world?.crowd.folk||[]).map(f=>f.n).filter(n=>n==='jogger'||n==='casual'));if(n){G.plan.shift();const lane=R()*1.3-.65;G.mob.push({k:'skate',n,lane,x:lane,z:G.d+40,vx:0});snd('skate');say('Skateboard!',1.1)}}
      else{G.plan.shift();const side=G.x>0?-1:1,x=side*.5,z=G.d+44,meet=G.d+44*sp/(sp+1.15);G.mob.push({k:'sweeper',x,z});
        // leave room to squeeze past where the two of you will meet
        for(const o of things)if(!o.done&&o.k!=='coffee'&&o.k!=='spout'&&Math.abs(o.z-meet)<3.6&&Math.abs(o.x+side*.42)<.33)o.gone=o.done=1;
        say(side<0?'Sweeper! Keep right':'Sweeper! Keep left',1.5)}
      G.folkIn=Math.max(G.folkIn,9)}}
  for(const m of G.mob){const dz=m.z-G.d;
    if(m.k==='skate'){m.z-=4.4*dt;const x=m.lane+.15*Math.sin(m.z*.42);m.vx=(x-m.x)/dt;m.x=x;
      if(!m.hit&&Math.abs(dz)<.34){if(Math.abs(m.x-G.x)<.235&&G.safe<=0){m.hit=1;G.v+=(G.x<m.x?-1:1)*1.3;hurt('Wiped out','bump');if(G.mode!=='play')return}else if(Math.abs(m.x-G.x)<.5&&!m.near){m.near=1;G.score+=40;if(sayT<=0)say('Whoosh',.6)}}}
    else{m.z-=1.15*dt;for(const o of things)if(!o.done&&o.k==='poop'&&Math.abs(o.z-m.z+1)<.35&&Math.abs(o.x-m.x)<.37)o.gone=o.done=1;
      if(!m.hit&&dz>-1&&dz<1.35&&Math.abs(m.x-G.x)<.40){if(G.safe<=0){m.hit=1;G.v+=(G.x<m.x?-1:1)*2.1;hurt('Swept up','bump');if(G.mode!=='play')return}}
      else if(!m.past&&dz<-1.2){m.past=1;if(!m.hit){G.score+=60;if(sayT<=0)say('Ooh, clean',.8)}}}}
  G.mob=G.mob.filter(m=>m.z>G.d-9);
  for(const o of things)if(o.k==='spout'){const c=(G.t+o.ph)%3.2,on=c<1.5;if(on&&!o.on&&Math.abs(o.z-G.d)<15)snd('splash');o.on=on;
    if(on&&c>.15&&!o.wet&&Math.abs(o.z-G.d)<.42){o.wet=1;G.v-=1.75;G.booze=Math.max(0,G.booze-1);say('Cold shower!',1.1);snd('bump')}}
  // people coming the other way. They will step round you if you give them a chance
  if((G.folkIn-=dt)<0&&!G.mob.length&&world?.crowd.folk.length&&G.d<G.L-38&&G.folk.length<2){const free=world.crowd.folk.map(f=>f.n).filter(n=>!G.folk.some(m=>m.n===n)&&n!==G.lastFolk),n=pick(free);if(n){G.lastFolk=n;G.folk.push({n,x:R()*1.5-.7,z:G.d+42,v:-(n==='jogger'?3.7:1.35+R()*.35),vx:0})}G.folkIn=8+R()*7}
  for(const m of G.folk){const dz=m.z-G.d;let want=m.x;
    if(dz>0&&dz<9){const side=m.side??=(m.x>=G.x?1:-1)*(Math.abs(G.x)>.45&&Math.sign(G.x)===(m.x>=G.x?1:-1)?-1:1);want=clamp(G.x+side*.72,-.93,.98);if(Math.abs(want-G.x)<.45)want=G.x>0?-.7:.75}
    else for(const o of things)if(o.k!=='coffee'&&o.k!=='spout'&&!o.flat&&!o.gone&&Math.abs(o.z-m.z+.9)<1.3&&Math.abs(o.x-m.x)<.26)want=m.x+(m.x>o.x?.4:-.4);
    m.vx+=(clamp((clamp(want,-.93,.98)-m.x)*2.6,-.95,.95)-m.vx)*dt*5;m.x+=m.vx*dt;m.z+=m.v*dt;if(m.shove>0)m.shove=Math.max(0,m.shove-dt*1.6);
    if(!m.hit&&Math.abs(dz)<.32&&Math.abs(m.x-G.x)<.27){m.hit=1;m.shove=1;const s=G.x<m.x?-1:1;G.v+=s*1.15;m.vx-=s*.8;say(pick(['Watch it!','Hey! Personal space','Walk much?']),1);snd('bump')}
    else if(!m.hit&&!m.said&&dz<3.2){m.said=1;if(sayT<=0&&R()<.7)say(m.n==='jogger'?'On your left!':pick(G.dirty>0?['What is that smell?','Your shoes, pal','Oh. Oh no']:G.booze>4?['Rough night?','Go home, buddy','You alright there?']:['Morning','Nice hair','Love the vest']),1)}}
  G.folk=G.folk.filter(m=>m.z>G.d-7);
  for(const o of things){if(o.done||o.k==='spout'||o.z>G.d+.02)continue;o.done=1;const dx=Math.abs(o.x-G.x),reach=o.r*.85+.085;
    if(dx<reach){
      if(o.k==='coffee'){o.gone=1;G.booze=Math.max(0,G.booze-2);G.score+=50;say('Coffee! Much clearer',1);snd('good')}
      else if(G.safe>0)continue;
      else if(o.k==='poop'){o.flat=1;hurt(pick(['Squish!','Stepped in it','Oh no, warm','Not the good shoes']),'squish')}
      else hurt(o.k==='hydrant'?'Hydrant. Shin. Ow':'Into the trash','bump');
      if(G.mode!=='play')return}
    else if(o.k==='poop'){G.score+=10;if(dx<reach+.07&&G.safe<=0){G.score+=15;if(sayT<=0)say('Close one',.5)}}}
  if(G.d>=G.L)win();
}

const slipper=c=>`<svg viewBox="0 0 34 24"><g stroke="#2c1a26" stroke-width="1.5" stroke-linejoin="round"><path d="M2 19q-1-11 8-12 5 0 8 3 12-2 14 5 0 5-3 5H4q-2 0-2-1z" fill="${c?'#ff8a3d':'#854f28'}"/><path d="M16 10q-3-7 3-7 4 1 3 7z" fill="${c?'#ff6f9f':'#6b3d1e'}"/><path d="M24 12q8 0 8 4t-8 4q-4-4 0-8z" fill="${c?'#fffaf0':'#a06a3c'}"/></g><circle cx="22" cy="12.500" r="1.500" fill="#2c1a26"/><circle cx="31" cy="14" r="1.800" fill="#2c1a26"/><path d="M2 21h30" stroke="${c?'#5b4a52':'#5c3319'}" stroke-width="3" stroke-linecap="round"/></svg>`;
const shoe=c=>`<svg viewBox="0 0 34 24"><path d="M3 5q5 3 9 0l9 7q10 1 10 7v1H3z" fill="${c?'#fffaf0':'#854f28'}" stroke="#2c1a26" stroke-width="1.5" stroke-linejoin="round"/><path d="M2 20h30" stroke="${c?'#a8959f':'#5c3319'}" stroke-width="4" stroke-linecap="round"/></svg>`;
let shown=-1;
const text=(e,s)=>{if(e.textContent!==s)e.textContent=s};
function hud(){
  if(shown!==G.lives+who){shown=G.lives+who;$('shoes').innerHTML=[0,1,2].map(i=>(who==='party'?slipper:shoe)(i<G.lives)).join('');$('shoes').ariaLabel=G.lives+` clean ${feet()}s left`}
  $('state').classList.toggle('odd',G.rev>0||G.revWarn>0);text($('state'),G.rev>0?'Left is right!':STATES[Math.round(G.booze)]);text($('score'),''+G.score);
  $('prog').style.transform=`scaleX(${clamp(G.d/G.L,0,1)})`;$('thirst').style.transform=`scaleX(${clamp(G.thirst,0,1)})`;
  $('drink').disabled=G.mode==='play'&&(G.thirst<.2||G.swig>0);$('drink').classList.toggle('need',G.mode==='play'&&G.thirst>.7);
}
let prev=0,acc=0,rise=innerWidth<=700?.24:0;
function frame(t){
  requestAnimationFrame(frame);const dt=Math.min(.1,(t-prev)/1000||0);prev=t;
  if(G.mode==='play'){acc+=dt;while(acc>=1/60&&G.mode==='play'){step(1/60);acc-=1/60}}
  else if(G.mode!=='paused'&&!calm)G.t+=dt;
  if(G.mode==='title'&&!calm){G.d=(G.d+dt*.9)%60;G.step+=dt*3;G.lean=Math.sin(G.t*1.6)*.12;G.x=Math.sin(G.t*.7)*.3}
  if(sayT>0&&G.mode!=='paused'&&(sayT-=dt)<=0)$('say').classList.remove('on');
  {const w=innerWidth<=700&&!$('card').hidden?.24:0;rise+=(w-rise)*(calm?1:Math.min(1,dt*6));if(Math.abs(w-rise)<.002)rise=w;world.raise(rise)}
  world.render(G,things,G.mode==='paused'?0:dt,calm);hud()}

/* ---------- input ---------- */
const keys={ArrowLeft:'l',a:'l',A:'l',ArrowRight:'r',d:'r',D:'r'};
addEventListener('keydown',e=>{const k=keys[e.key];
  if(k){held[k]=1;e.preventDefault()}
  else if(e.key===' '&&G.mode==='play'){e.preventDefault();if(!e.repeat)swig()}
  else if(/^(p|P|Escape)$/.test(e.key)&&!e.repeat){if(G.mode==='paused')go();else pause()}});
addEventListener('keyup',e=>{const k=keys[e.key];if(k)held[k]=0;if(e.key===' '&&G.mode==='play')e.preventDefault()});
for(const[id,k]of[['left','l'],['right','r']]){const b=$(id);
  b.addEventListener('pointerdown',e=>{held[k]=1;b.classList.add('on');try{b.setPointerCapture(e.pointerId)}catch{}});
  for(const n of['pointerup','pointercancel','lostpointercapture'])b.addEventListener(n,()=>{held[k]=0;b.classList.remove('on')})}
$('drink').addEventListener('pointerdown',()=>{if(G.mode==='play')swig()});
$('drink').addEventListener('click',e=>{if(e.detail===0&&G.mode==='play')swig()});
$('go').addEventListener('click',go);$('pause').addEventListener('click',()=>{$('pause').blur();pause()});
const mu=()=>{$('mute').textContent=muted?'Sound off':'Sound on';$('mute').ariaPressed=muted};mu();
$('mute').addEventListener('click',()=>{muted=!muted;mu();if(out)out.gain.value=muted?0:1;if(G.mode==='won')tune(!muted);$('mute').blur();try{localStorage.setItem('stagger-mute',muted?'1':'0')}catch{}});
addEventListener('contextmenu',e=>e.preventDefault());
addEventListener('blur',pause);document.addEventListener('visibilitychange',()=>{if(document.hidden){pause();tune(false)}});


/* ---------- who's walking ---------- */
const PICK={afro:$('who-afro'),party:$('who-party')};let intro=true;
const paint=()=>{for(const k in PICK)PICK[k].ariaPressed=k===who;
  if(intro){$('cp').textContent=`Get down the block and keep your ${who==='party'?'fuzzy dog slippers clean':'white dancing shoes white'}. When you get thirsty, take a swig. Wait too long and you'll chug, which is worse.`;$('cs').textContent=`You have three clean ${feet()}s to lose. Stay off the curb. Coffee sobers you up.`}};
async function choose(k){if(k===who||!world)return;const b=PICK[k],t=b.textContent;for(const q of[...Object.values(PICK),$('go')])q.disabled=true;b.textContent='Getting dressed';
  try{await world.wear(k);who=k;try{localStorage.setItem('stagger-who',k)}catch{}snd('good')}catch(e){console.error(e);b.textContent="Couldn't load";await new Promise(r=>setTimeout(r,1400))}
  b.textContent=t;for(const q of[...Object.values(PICK),$('go')])q.disabled=false;paint()}
for(const k in PICK)PICK[k].addEventListener('click',()=>choose(k));

// graphics: starts high on computers, standard on phones; the choice sticks
let gfx=null;try{gfx={high:2,standard:1}[localStorage.getItem('stagger-gfx')]??null}catch{}
const paintG=()=>{const h=world?world.quality>1:gfx===2;$('gfx').textContent='Graphics: '+(h?'high':'standard');$('gfx').ariaPressed=h};
$('gfx').addEventListener('click',()=>{if(!world)return;gfx=world.quality>1?1:2;world.setQuality(gfx);try{localStorage.setItem('stagger-gfx',gfx>1?'high':'standard')}catch{}paintG()});

async function start(s){
  if(s?.block)Object.assign(G,s);
  try{const{createWorld}=await import('./world.js');const pct=$('go');
    world=await createWorld($('c'),p=>{pct.textContent='Loading the street '+Math.min(99,Math.round(p*100))+'%'},snd,gfx);paintG();$('gfx').disabled=false;
    build();if(who==='party')try{await world.wear('party',true)}catch(e){console.error(e);who='afro'}
    paint();await world.compile();world.people()}
  catch(e){console.error(e);$('ct').textContent='This one needs 3D';$('cp').textContent="Your browser couldn't start the 3D view.";$('cs').textContent='Try another browser, or turn on hardware acceleration and reload.';$('go').hidden=true;return}
  $('go').disabled=false;for(const k in PICK)PICK[k].disabled=false;$('go').textContent='Start walking';document.body.classList.remove('wait');
  if(s?.block){G.mode='paused';card('Hold on','Picking up at the start of block '+G.block+'.','Score '+G.score+'.','Keep walking')}
  requestAnimationFrame(frame)}
const hot=window.claude?.hot;
hot?.snapshot?.(()=>/play|paused/.test(G.mode)?{block:G.block,lives:G.lives,score:G.score,booze:G.booze}:{});
hot?.ready?hot.ready(start):start(hot?.data);
window.stagger={G,held,step,swig,build,things:()=>things,world:()=>world};
