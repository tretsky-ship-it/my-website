import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {loadPeople,POSE} from './people.js';
import {SETS} from './sets.js';
import {LEVELS,PERKS,SAFE,begin,step,blame} from './rules.js';
import * as snd from './sound.js';
const $=i=>document.getElementById(i),R=Math.random,pick=a=>a[R()*a.length|0],V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),calm=matchMedia('(prefers-reduced-motion:reduce)').matches,small=Math.min(innerWidth,innerHeight)<560;
const store={get(k){try{return localStorage.getItem('scott-'+k)}catch{return null}},set(k,v){try{localStorage.setItem('scott-'+k,v)}catch{}}};

/* ---- words ---- */
const RATE={
  silent:['Silent. Deadly. Deniable.','A whisper of pinto.','Nobody heard that. Somebody will smell it.'],
  small:['A polite squeak. 4 out of 10.','Notes of kidney bean, light finish.','Shy, but promising.'],
  big:['Bold and full-bodied. 8 out of 10.','A tuba solo. Bravo.','Smoky chipotle with a long finish.','They felt that one downstairs.'],
  heard:['Everyone heard that.','That was not a chair.','Bad timing, great tone.','You looked at your shoe. Nobody bought it.'],
};
const NEWS={
  meeting:{blowout:['Office closed until further notice','Staff at a downtown firm were evacuated Monday after a colleague named Scott “gave everything he had” during a slide about gas output.'],busted:['Meeting ends early. Everyone knows why.','“We all turned and looked at Scott,” said one witness. “He pointed at the chair. The chair was fine.”']},
  elevator:{blowout:['Elevator to be replaced, says building','Seven people boarded. Seven people have asked not to be named. One of them is Scott.'],busted:['Six riders choose the stairs at floor 23','The remaining passenger, a man named Scott, rode to the top alone and in silence.']},
  date:{blowout:['Local date ends in insurance claim','The bean dip has been taken off the menu. The table has been taken outside.'],busted:['She did text her sister','“He said it was the cheese course,” she told reporters. “We hadn’t ordered cheese.”']},
  yoga:{blowout:['Hot yoga gets much, much hotter','The studio thanks students for their patience and is offering free replacement mats.'],busted:['Man asked to find inner peace elsewhere','“Release is part of the practice,” the instructor said. “Not that much release.”']},
  wedding:{blowout:['Best man steals the show','The couple describe the ceremony as “unforgettable, though we are trying.” The carpet did not survive.'],busted:['Organist cleared of all blame','A review of the recording confirms it was Scott, in the aisle, eleven separate times.']},
};
const PASS=['Nobody suspects a thing.','They think it was the air conditioning.','You are sweating, but you are free.','Somebody lit a candle. It means nothing.'];

/* ---- stage ---- */
let gl,env,cast,set,scene,cam,G=null,mode='load',lvl=0,perks=[],total=0,inp={clench:false,rip:false},T=0,shake=0,endT=0,res,scottT=0,dogT=0;
const look=V(),eye=V(),lookNow=V(),eyeNow=V();
function boot(){
  gl=new THREE.WebGLRenderer({canvas:$('c'),antialias:true,powerPreference:'high-performance'});gl.toneMapping=THREE.ACESFilmicToneMapping;gl.shadowMap.enabled=true;gl.shadowMap.type=THREE.PCFSoftShadowMap;
  res=Math.min(devicePixelRatio||1,small?1.75:2);const p=new THREE.PMREMGenerator(gl);env=p.fromScene(new RoomEnvironment(),.04).texture;p.dispose();cam=new THREE.PerspectiveCamera(30,1,.1,90);addEventListener('resize',size)}
function size(){const w=innerWidth,h=innerHeight;gl.setPixelRatio(res);gl.setSize(w,h,false);cam.aspect=w/h;const base=set?.fov||30,min=mode==='title'||mode==='load'?17:set?.min||24;
  cam.fov=Math.max(base,2*THREE.MathUtils.radToDeg(Math.atan(Math.tan(THREE.MathUtils.degToRad(min)/2)/cam.aspect)));
  // on the cards, slide the picture out from behind the words
  if(!$('card').hidden){if(w>700)cam.setViewOffset(w,h,-w*.2,0,w,h);else cam.setViewOffset(w,h,0,h*.23,w,h)}else cam.clearViewOffset();cam.updateProjectionMatrix()}
function enter(name){
  if(scene){scene.traverse(o=>{if(o.isMesh&&!o.isSkinnedMesh&&!o.userData.keep)o.geometry.dispose();if(o.isLight)o.shadow?.map?.dispose()})}
  scene=new THREE.Scene();set=SETS[name](cast);set.name=name;scene.background=new THREE.Color(set.bg);scene.environment=env;scene.environmentIntensity=set.env;if(set.fog)scene.fog=new THREE.Fog(...set.fog);scene.add(set.g);
  if(small&&set.key)set.key.shadow.mapSize.setScalar(1024);
  eye.set(...set.cam);look.set(...set.look);eyeNow.copy(eye);lookNow.copy(look);for(const c of clouds){c.life=0;c.s.visible=false;scene.add(c.s)}scene.add(goo,sweat,dogG);goo.count=0;blobs.length=0;dogG.visible=false;dogT=0;$('splat').innerHTML='';bubs.forEach(b=>{b.t=0;b.el.classList.remove('on')});
  for(const p of everyone()){p.snap();p.update(.016)}size()}
const everyone=()=>set?[set.scott,...set.people]:[];

/* ---- gas clouds, sweat and worse ---- */
const puffT=(()=>{const k=document.createElement('canvas');k.width=k.height=128;const g=k.getContext('2d');for(let i=0;i<26;i++){const a=R()*6.28,d=R()*30,r=16+R()*18,x=64+Math.cos(a)*d,y=64+Math.sin(a)*d,q=g.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,'rgba(255,255,255,.34)');q.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=q;g.fillRect(0,0,128,128)}return new THREE.CanvasTexture(k)})();
const clouds=Array.from({length:64},()=>({s:new THREE.Sprite(new THREE.SpriteMaterial({map:puffT,transparent:true,depthWrite:false,color:0xa8c832})),v:V(),life:0,max:1}));
const behind=(d=.2)=>{const s=set.scott,p=s.B.root.getWorldPosition(V()),f=V(0,0,1).applyQuaternion(s.g.quaternion);return p.addScaledVector(f,-d)};
function puff(loud,cover){const c=clouds.find(c=>c.life<=0);if(!c)return;const f=V(0,0,1).applyQuaternion(set.scott.g.quaternion);c.s.position.copy(behind(.16)).add(V((R()-.5)*.12,(R()-.5)*.08,0));{const a=V(f.z,0,-f.x),sd=(R()<.5?-1:1)*(.35+R()*.75)*(.5+loud);c.v.copy(f).multiplyScalar(-(.15+loud*.35)).addScaledVector(a,sd).add(V(0,.25+R()*.75,0))};c.life=c.max=1.6+R()*1.4+loud;c.size=.23+loud*.26;c.s.material.rotation=R()*6;c.s.visible=true;c.s.material.color.set(loud>.75?0x93a51f:0xa8c832)}
function drift(dt){for(const c of clouds){if(c.life<=0)continue;c.life-=dt;const u=1-c.life/c.max;c.v.multiplyScalar(Math.exp(-dt*2.2));c.s.position.addScaledVector(c.v,dt);c.s.position.y+=dt*.11;c.s.scale.setScalar(c.size*(1+u*4));c.s.material.opacity=Math.min(1,u*9)*(1-u)*1.0;c.s.material.rotation+=dt*.25;if(c.life<=0)c.s.visible=false}}
const gooM=new THREE.MeshPhysicalMaterial({color:0x5a3416,roughness:.25,clearcoat:.8}),goo=new THREE.InstancedMesh(new THREE.SphereGeometry(1,10,8),gooM,240),blobs=[],O=new THREE.Object3D();goo.frustumCulled=false;goo.castShadow=true;goo.userData.keep=1;
function erupt(){const p=behind(.05);for(let i=0;i<240;i++){const a=R()*6.28,s=1+R()*4.6;blobs.push({p:p.clone(),v:V(Math.cos(a)*s*.62,1.2+R()*4.8,Math.sin(a)*s*.62),r:.018+Math.pow(R(),3)*.10,flat:0,d:R()*.4})}}
function slop(dt){if(!blobs.length)return;goo.count=blobs.length;blobs.forEach((b,i)=>{if((b.d-=dt)>0)O.scale.setScalar(0);else{if(!b.flat){b.v.y-=9.8*dt;b.p.addScaledVector(b.v,dt);if(b.p.y<.012){b.p.y=.01;b.flat=1}}O.position.copy(b.p);const st=Math.min(2,b.v.length()*.16);if(b.flat)O.rotation.set(0,0,0),O.scale.set(b.r*2.1,b.r*.22,b.r*2.1);else{O.lookAt(b.p.clone().add(b.v));O.scale.set(b.r,b.r,b.r*(1+st))}}O.updateMatrix();goo.setMatrixAt(i,O.matrix)});goo.instanceMatrix.needsUpdate=true}
function splat(){const n=calm?5:15,w=innerWidth,h=innerHeight,a=w/h;let s='';for(let i=0;i<n;i++){const x=R()*100,y=R()*100,r=2+R()*6;const pt=Array.from({length:13},(_,k)=>{const t=k/13*6.283,q=r*(k%2?.6+R()*.2:.85+R()*.45);return[x+Math.cos(t)*q/a,y+Math.sin(t)*q]}),mid=(p,q)=>((p[0]+q[0])/2).toFixed(1)+' '+((p[1]+q[1])/2).toFixed(1);let d='M'+mid(pt[12],pt[0]);pt.forEach((p,k)=>d+=`Q${p[0].toFixed(1)} ${p[1].toFixed(1)} ${mid(p,pt[(k+1)%13])}`);s+=`<path d="${d}Z" fill="#5a3416" /><path d="M${x} ${y}v${(r*(1+R()*2.4)).toFixed(1)}" stroke="#5a3416" stroke-width="${(r*.28/a).toFixed(1)}" stroke-linecap="round"/><ellipse cx="${(x-r*.25/a).toFixed(1)}" cy="${(y-r*.3).toFixed(1)}" rx="${(r*.18/a).toFixed(1)}" ry="${(r*.12).toFixed(1)}" fill="#a87a4a"/>`}$('splat').innerHTML=s}
const sweat=new THREE.InstancedMesh(new THREE.SphereGeometry(.0085,8,6),new THREE.MeshPhysicalMaterial({color:0xdff2ff,roughness:.05,transparent:true,opacity:.85}),9),drops=Array.from({length:9},(_,i)=>({t:i/9,a:R()*2-1}));sweat.frustumCulled=false;sweat.userData.keep=1;
function drip(dt,amt){const B=set.scott.B.head,s=set.scott.g;drops.forEach((d,i)=>{d.t+=dt*(.45+i*.05);if(d.t>1){d.t=0;d.a=R()*2-1}O.position.set(d.a*.085,.145-d.t*.17,.085-Math.abs(d.a)*.05+d.t*.012);O.rotation.set(0,0,0);O.position.applyQuaternion(s.quaternion).add(B.getWorldPosition(V()));O.scale.setScalar(i/9<amt?1:0);O.scale.y*=1.6;O.updateMatrix();sweat.setMatrixAt(i,O.matrix)});sweat.instanceMatrix.needsUpdate=true}

/* ---- the dog, who did nothing ---- */
const dogG=new THREE.Group(),dogB={};
function kennel(d){if(!d)return;d.traverse(o=>{if(o.isBone)dogB[o.name]={b:o,q:o.quaternion.clone()};if(o.isMesh){o.castShadow=o.receiveShadow=true;o.frustumCulled=false;o.userData.keep=1;if(o.material.name==='fur')o.material.vertexColors=true}});dogG.add(d)}
function dog(dt){if(dogT<=0)return;dogT-=dt;dogG.visible=dogT>0;const u=Math.min(1,(4-dogT)*3),s=set.scott.g;dogG.scale.setScalar(1.05*u*Math.min(1,dogT*4)+.001);const side=V(set.name==='date'?.35:-.62,0,set.name==='date'?.95:.5);if(set.name!=='date')side.applyQuaternion(s.quaternion);dogG.position.copy(s.position).add(side);dogG.position.y=0;dogG.rotation.y=Math.PI+.5;const w=(n,ax,v)=>{const j=dogB[n];if(j){j.b.quaternion.copy(j.q).multiply(new THREE.Quaternion().setFromAxisAngle(ax,v))}};w('tail1',V(0,0,1),Math.sin(T*15)*.5);w('dhead',V(0,1,0),Math.sin(T*2.2)*.35)}

/* ---- Scott's body language, laid over whatever he's meant to be doing ---- */
function act(dt){
  const s=set.scott;if(s.free)return;const g=G,home=s.home,sit=home==='sit'||home==='desk',yoga=set.name==='yoga'&&home!=='stand',st=s.walks,x={};
  if(mode==='title'){s.smile=.5;const u=(T%4.2)/4.2,b=u<.3?THREE.MathUtils.smoothstep(u,0,.3):u<.5?1:1-THREE.MathUtils.smoothstep(u,.5,.8);s.mouth=u>.18&&u<.42?1:u>.5&&u<.9?.35*Math.abs(Math.sin(T*9)):0;
    s.pose('desk',{hL:[.24,.84,.42],hR:[-.13+b*.05,.94+b*.24,.50-b*.17],bend:[.12+b*.05,0,0],neck:[.1+b*.1,0,0],belly:[.95]});const sp=set.g.getObjectByName('spoon');if(sp){const h=s.B.wristR.getWorldPosition(V());sp.position.copy(h).add(V(.10,.055,.06));sp.rotation.set(.5,0,-1.2)}return}
  if(!g){s.pose(home);return}
  const gas=g.gas/100,dg=g.danger/100,surge=g.now?.kind==='surge',over=g.over;
  x.belly=[.15+gas*.95+(surge?.12*Math.sin(T*17):0)];s.shake=0;s.lid=0;s.mouth=0;s.smile=.1;
  if(over==='blowout'){Object.assign(x,POSE.horror,sit?{hip:[0,.62+Math.max(0,.5-endT)*.8,-.02],...pickLegs('sit')}:{hip:[0,.93+Math.max(0,Math.sin(Math.min(1,endT*1.6)*Math.PI))*.35,0]});s.mouth=1.5;s.shake=Math.max(0,1.6-endT);x.belly=[0]}
  else if(over==='busted'){x.shrug=[1.1];x.neck=[.25,0,0];s.smile=1.1;s.mouth=.25}
  else if(over==='win'){s.smile=1.2;if(!yoga&&!st)Object.assign(x,{hR:sit?[-.34,1.12,.3]:[-.36,1.45,.25],eR:[-.8,.6,-.2]})}
  else if(g.rip){s.smile=.7;s.lid=.62;s.mouth=g.loud*.5;s.shake=g.loud*.45;
    if(sit)Object.assign(x,{hip:[-.03,.565+g.loud*.05,-.02],bend:[.16,0,.34],neck:[-.1,0,-.2]});
    else if(!yoga)Object.assign(x,{hip:[.05,.90,-.07],bend:[.30,0,.12],hR:[-.20,.92,-.20],eR:[-.8,1.1,-.6],neck:[-.25,.0,-.1]});else x.shrug=[.4]}
  else if(g.clench||surge){const k=g.clench?1:.5;x.shrug=[k];s.lid=g.clench?.45:0;s.mouth=g.clench?.15:.8;s.smile=g.clench?.9:-.2;s.shake=.35*k+dg*.6+(surge?.35:0);
    if(sit)Object.assign(x,{bend:[.2,0,0],hL:[.07,.80,.26],hR:[-.07,.76,.27],eL:[.7,.7,-.3],eR:[-.7,.7,-.3],fL:[.055,0,.36],fR:[-.055,0,.36],kL:[.0,1,1],kR:[0,1,1]});
    else if(!yoga)Object.assign(x,{hip:[0,.89,-.05],bend:[.24,0,0],hL:[.08,1.04,.24],hR:[-.08,.99,.25],eL:[.7,.9,-.3],eR:[-.7,.9,-.3],fL:[.05,0,0],fR:[-.05,0,0],kL:[-.05,.5,1],kR:[.05,.5,1],neck:[-.15,0,0]})}
  else{s.shake=Math.max(0,gas-.65)*.7+dg*.5;s.mouth=gas>.8?.55:0;s.smile=gas>.7?-.3:.15;if(gas>.62&&!yoga&&!st)Object.assign(x,sit?{hL:[.06,.80,.25],eL:[.7,.7,-.3],bend:[.08,0,0]}:{hL:[.06,1.02,.23],eL:[.7,.9,-.3]})}
  if(st&&!over&&mode==='play'){const v=g.rip?1.7:g.clench?.35:1;scottT+=dt*(g.clench?9:5.4*Math.max(.8,v));const w=Math.sin(scottT),c=Math.cos(scottT),a=g.clench?.05:.2*Math.min(1.35,v),k=g.clench?.05:.085;x.fL=[k,Math.max(0,c)*.11*(a*4),w*a];x.fR=[-k,Math.max(0,-c)*.11*(a*4),-w*a];x.hip=[c*.028,(x.hip?.[1]||.91)-.02,x.hip?.[2]||0];x.bend=[(x.bend?.[0]||.06),-w*.14,c*.06+(x.bend?.[2]||0)];if(!g.clench){x.hL??=[.3,.86,-w*.2+.05];x.hR??=[-.3,.86,w*.2+.05]}s.speed=16}
  s.pose(home,x);
  const q=s.mats.skin.color,k1=THREE.MathUtils.clamp((gas-.55)*2.2,0,1);q.set(0xeebfa6);if(g.clench||over==='blowout')tint.set(0xff6a4e),q.lerp(tint,.55);else tint.set(0xb4d06a),q.lerp(tint,k1*.6);if(g.rip)q.set(0xffc9a8);
  // eyes dart about when he's nervous
  s.look=over?0:g.clench?0:Math.sin(T*1.3)*(.15+gas*.5)*(Math.sin(T*.47)>0?1:.2);s.lookUp=g.rip?-.2:0;
}
const tint=new THREE.Color(),pickLegs=p=>({fL:POSE[p].fL,fR:POSE[p].fR,kL:POSE[p].kL,kR:POSE[p].kR});

/* ---- everybody else ---- */
let offended=0;
function others(){const g=G,sc=set.scott.B.head.getWorldPosition(V()),bad=g?g.sus/100:0,o=g?.over||'';
  set.people.forEach((p,i)=>{const mad=p.mad>T,know=o==='busted'||o==='blowout'||bad>.3+((i*37)%50)/100||mad;p.lookW=dogT>.3&&dogB.dhead?dogB.dhead.b.getWorldPosition(V()):know||(set.name==='date'&&i===0)?sc:null;
    const sit=p.home==='desk'||p.home==='sit',base=POSE[p.home]||{};let x={},legs=sit?{hip:base.hip,fL:base.fL,fR:base.fR,kL:base.kL,kR:base.kR}:{};p.smile=know?-.5:.2;p.mouth=0;
    if(o==='blowout'){const d=endT-.12*i%1;if(d>.1){x={...POSE.horror,...legs};p.mouth=1.4;p.shake=.7;if(!sit)x.hip=[0,.93,-.12]}}
    else if(mad||o==='busted'){x=sit?{...legs,hR:[-.02,1.17,.2],eR:[-.7,.7,.1],hL:base.hL}:{...POSE.nose,...legs};if(set.name==='yoga'&&!o&&p.home!=='stand')x={};p.smile=-.8}
    else if(g?.now?.snd==='laugh'&&mode==='play'){p.mouth=.5+.5*Math.sin(T*18+i);p.smile=1.2;x={bend:[.08*Math.sin(T*9+i),0,0]}}
    else if(g?.now?.snd==='cough'&&i===1&&mode==='play'){x=sit?{...legs,hR:[-.0,1.12,.24],eR:[-.7,.7,.1],hL:base.hL,bend:[.25+.1*Math.sin(T*15),0,0]}:{hR:[-.02,1.48,.2],eR:[-.7,1,.1],bend:[.25+.1*Math.sin(T*15),0,0]};p.mouth=1}
    else if(g?.now?.snd==='om')p.mouth=.6;else if(g?.now?.snd==='breath')p.mouth=.8;
    if(o!=='blowout')p.shake=0;p.pose(p.home,x)})}
const bubs=[0,1].map(()=>{const el=document.createElement('div');el.className='bub';$('bubs').append(el);return{el,t:0,p:null}});
function speak(text,who){const vis=set.people.filter(p=>p.g.visible&&!bubs.some(b=>b.p===p&&b.t>0)),p=who||pick(vis);if(!p)return;const b=bubs.find(b=>b.t<=0);if(!b)return;b.p=p;b.t=2.3;b.el.textContent=text;b.el.classList.add('on')}
function placeBubs(dt){const w=innerWidth;for(const b of bubs){if(b.t<=0)continue;b.t-=dt;if(b.t<=0){b.el.classList.remove('on');continue}const p=b.p.B.head.getWorldPosition(V());p.y+=.30;p.project(cam);const bw=b.el.offsetWidth,bh=b.el.offsetHeight,x=THREE.MathUtils.clamp((p.x+1)/2*w-bw/2,8,w-bw-8),y=Math.max($('hud').offsetHeight+16,(1-p.y)/2*innerHeight-bh);b.el.style.transform=`translate(${x|0}px,${y|0}px)`}}

/* ---- heads-up display ---- */
const bar=(id,v,bad)=>{const e=$(id);e.querySelector('b').style.transform=`scaleX(${Math.max(0,Math.min(1,v/100)).toFixed(3)})`;e.classList.toggle('bad',bad)};
let callT=0,rateT=0;const call=(t,c='',d=1.1)=>{$('call').textContent=t;$('call').className='on '+c;callT=d},rate=t=>{$('rate').textContent=t;$('rate').classList.add('on');rateT=2.4};
const VIEW=5;
function layTrack(){$('track').innerHTML='';for(const e of G.ev){const d=document.createElement('div');d.className='ev '+e.kind;d.textContent=e.label;$('track').append(d);e.el=d}}
function hud(){const w=$('track').clientWidth,px=w*.87/VIEW;for(const e of G.ev){const x=(e.t-G.t)*px,on=x<w&&x+e.d*px>-w*.14;e.el.style.display=on?'':'none';if(on){e.el.style.width=e.d*px+'px';e.el.style.transform=`translateX(${x.toFixed(1)}px)`}}
  bar('mg',G.gas,G.gas>85);bar('mc',G.grip,G.grip<25||G.tired>0);bar('md',G.danger,G.danger>45);bar('ms',G.sus,G.sus>60);
  $('left').textContent=G.L.dist?Math.max(0,Math.ceil(G.L.dist-G.dist))+' ft':Math.max(0,Math.ceil(G.L.time-G.t))+'s';
  const s=$('br').querySelector('s');s.style.transform=`scaleX(${Math.min(1,G.held/SAFE).toFixed(3)})`;s.classList.toggle('hot',G.held>SAFE*.72);
  $('bd').disabled=G.dogs<=0;$('dn').textContent=G.dogs>0?G.dogs+' left':'All used'}

/* ---- flow ---- */
let next=()=>{};
function card(o){mode=o.mode||'card';$('card').hidden=false;$('hud').hidden=$('pad').hidden=$('tools').hidden=true;$('call').className='';$('rate').classList.remove('on');
  $('ct').hidden=!!o.paper;const h=$('ct');h.textContent=o.title||'';h.style.fontSize=o.small?'clamp(38px,6vw,60px)':'';$('cp').textContent=o.text||'';$('cp').hidden=!o.text;$('how').hidden=!o.how;
  $('paper').hidden=!o.paper;if(o.paper){$('ph').textContent=o.paper[0];$('pp').textContent=o.paper[1]}
  $('sub').hidden=!o.sub;$('sub').textContent=o.sub||'';$('go').textContent=o.go;next=o.next;
  $('perks').hidden=!o.perks;if(o.perks){let ch=null;$('go').disabled=true;$('perks').replaceChildren(...PERKS.map(p=>{const b=document.createElement('button');b.id='perk-'+p.id;b.append(p.name);const s=document.createElement('small');s.textContent=p.text;b.append(s);b.ariaPressed='false';b.onclick=()=>{ch=p.id;$('go').disabled=false;snd.play('pick');for(const q of $('perks').children)q.ariaPressed=String(q===b);o.perks(ch)};return b}))}else $('go').disabled=false;
  size();$('card').scrollTop=0}
function title(){enter('title');const b=+store.get('best')||0;card({mode:'title',title:'Hold it, Scott!',text:'Scott ate nineteen cans of beans. Now he has to get through the day without anyone finding out.',how:1,sub:b?'Best score '+b.toLocaleString():'',go:'Start the day',next:()=>{lvl=0;perks=[];total=0;intro()}})}
function intro(){G=null;enter(LEVELS[lvl].id);const L=LEVELS[lvl];card({title:L.name,small:1,text:L.when+'. '+L.brief,go:'Go in',next:play})}
function play(){G=begin(lvl,perks);inp.clench=inp.rip=false;$('bc').classList.remove('on');$('br').classList.remove('on');$('card').hidden=true;$('hud').hidden=$('pad').hidden=$('tools').hidden=false;mode='play';offended=2;layTrack();size();hud()}
function hear(k,v){
  if(k==='event'){if(!v)return;if(v.kind==='cover'){snd.play(v.snd,v.d);call(v.label+'! Let it out','cover',v.d*.8)}else{snd.play('');call(v.label+'! Clench','surge',v.d*.8)}}
  if(k==='rip')snd.ripStart(G.gas);
  if(k==='tired'){snd.play('tired');rate('Your cheeks are exhausted.')}
  if(k==='pants'){snd.play('blow');shake=.6;call('Emergency pants!','',1.6);for(let i=0;i<9;i++)puff(1)}
  if(k==='fart'){snd.ripStop();rate(v.silent?pick(RATE.silent):v.covered?(v.out>26?pick(RATE.big):pick(RATE.small))+' Covered!':v.heard>.25?pick(RATE.heard):pick(RATE.small));
    if(v.heard>.2){const near=[...set.people].filter(p=>p.g.visible).sort((a,b)=>a.g.position.distanceTo(set.scott.g.position)-b.g.position.distanceTo(set.scott.g.position)).slice(0,3);near.forEach((p,i)=>p.mad=T+1.6+i*.4);speak(pick(G.L.say),near[R()*near.length|0])}}
  if(k==='over'){snd.ripStop();mode='over';endT=0;total+=Math.round(G.score);inp.clench=inp.rip=false;$('call').className='';$('pad').hidden=$('tools').hidden=true;
    if(v==='blowout'){snd.play('blow');setTimeout(()=>snd.play('gasp'),500);shake=calm?0:1.5;erupt();setTimeout(splat,420);for(let i=0;i<26;i++)puff(1)}
    if(v==='busted'){snd.play('gasp');call('Everybody knows','surge',2)}
    if(v==='win'){snd.play('win');call(G.L.dist?'The toilet!':'You held it!','cover',1.6)}}}
function finish(){const L=G.L,s=G.over,best=+store.get('best')||0;if(total>best)store.set('best',total);
  if(s==='win'){if(lvl===LEVELS.length-1){G=null;enter('throne');snd.play('choir');return card({title:'Sweet relief',small:1,text:'Scott made it. He held in a full day of beans, ruined nobody’s wedding and will not be coming out for some time.',sub:`Final score ${total.toLocaleString()}${total>=best?', a new best':'. Best '+best.toLocaleString()}`,go:'Eat more beans',next:title})}
    const base=[...perks];lvl++;return card({title:'You held it',small:1,text:pick(PASS)+' Pick something for the road.',sub:'Score '+total.toLocaleString(),perks:c=>{perks=[...base,c]},go:'Next up: '+LEVELS[lvl].name,next:intro})}
  total-=Math.round(G.score);card({paper:NEWS[L.id][s],sub:s==='blowout'?'The blowout meter filled up. It climbs when gas is full, when you let go for too long, or when you let go during a cramp.':'Suspicion filled up. It climbs when people hear you, so save the long ones for the green noises.',go:'Try that again',next:intro})}
$('go').onclick=()=>{snd.wake();snd.play('pick');next()};
function pause(){if(mode!=='play')return;snd.ripStop();const keep=G;keep.held=0;keep.rip=false;keep.loud=0;inp.clench=inp.rip=false;card({mode:'paused',title:'Paused',small:1,text:'Scott is holding it. Take your time.',go:'Keep holding',next:()=>{$('card').hidden=true;$('hud').hidden=$('pad').hidden=$('tools').hidden=false;mode='play';size()}})}
$('pause').onclick=()=>{$('pause').blur();pause()};
const muteUI=()=>{$('mute').textContent=snd.muted?'Sound off':'Sound on'};snd.mute(store.get('mute')==='1');muteUI();$('mute').onclick=()=>{snd.mute(!snd.muted);store.set('mute',snd.muted?1:0);muteUI();$('mute').blur()};
addEventListener('blur',pause);document.addEventListener('visibilitychange',()=>document.hidden&&pause());

/* ---- controls ---- */
const hold=(k,id,v)=>{inp[k]=v;$(id).classList.toggle('on',v)};
for(const[id,k]of[['bc','clench'],['br','rip']]){const b=$(id);b.addEventListener('pointerdown',e=>{e.preventDefault();snd.wake();try{b.setPointerCapture(e.pointerId)}catch{}if(mode==='play')hold(k,id,true)});for(const n of['pointerup','pointercancel','lostpointercapture'])b.addEventListener(n,()=>hold(k,id,false))}
function scapegoat(){if(mode!=='play'||!blame(G))return;snd.play('bark');dogT=4;call('Bad dog!','',1.2);speak(pick(['Who let him in?','Bad boy!','Oh, it was the dog.','What are they feeding him?']))}
$('bd').onclick=()=>{scapegoat();$('bd').blur()};
const KEY={' ':['clench','bc'],f:['rip','br'],F:['rip','br'],ArrowLeft:['clench','bc'],ArrowRight:['rip','br']};
addEventListener('keydown',e=>{if(mode!=='play')return;const k=KEY[e.key];if(k){e.preventDefault();if(!e.repeat){snd.wake();hold(...k,true)}}else if(/^[bd]$/i.test(e.key)&&!e.repeat)scapegoat();else if(e.key==='Escape'||/^p$/i.test(e.key))pause()});
addEventListener('keyup',e=>{const k=KEY[e.key];if(k){if(mode==='play')e.preventDefault();hold(...k,false)}});
addEventListener('contextmenu',e=>e.preventDefault());

/* ---- the loop ---- */
let last=0,slow=0,pf=0;
function tick(dt){T+=dt;
  if(mode==='play'){step(G,dt,inp,hear);if(mode==='play'){if(G.rip){pf-=dt;if(pf<=0){pf=.045;puff(Math.max(.12,G.loud))}if(!calm)shake=Math.max(shake,G.loud*.16)}
      if((offended-=dt)<0&&G.sus>38){offended=3.5+R()*2;speak(pick(G.L.say))}if(G.gas>88&&R()<dt*1.4)puff(.05);}hud()}
  if(mode==='over'){endT+=dt;if(endT>(G.over==='blowout'?2.7:1.9))finish()}
  if(callT>0&&(callT-=dt)<=0)$('call').classList.remove('on');if(rateT>0&&(rateT-=dt)<=0)$('rate').classList.remove('on');
  act(dt);others();
  for(const p of everyone())if(p.g.visible)p.update(dt);
  const view=G||{t:T,L:{time:40},now:null,dist:0};for(const f of set.tick)f(dt,view,T);
  set.walk?.(view,eye,look);const k=set.walk?1:1-Math.exp(-dt*3);eyeNow.lerp(eye,k);
  // lean in as things get tense
  const zoom=G&&(mode==='play')&&!set.walk?1-.10*Math.max(G.gas-50,0)/50-(G.now?.kind==='surge'?.05:0):1;want.copy(look).lerp(eye,zoom);cam.position.lerp(want,mode==='play'&&!set.walk?Math.min(1,dt*3):1);if(!calm&&!set.walk)cam.position.x+=Math.sin(T*.4)*.0006;lookNow.copy(look);
  if(shake>0){shake=Math.max(0,shake-dt*1.1);lookNow.x+=(R()-.5)*shake*.09;lookNow.y+=(R()-.5)*shake*.09}cam.lookAt(lookNow);
  drift(dt);slop(dt);dog(dt);drip(dt,G&&!set.scott.free?Math.max((G.gas-45)/50,G.danger/60):0);placeBubs(dt)}
const want=V();
function frame(t){const raw=(t-last)/1000;last=t;tick(Math.min(.05,Math.max(0,raw||0)));gl.render(scene,cam);
  // drop resolution if the machine can't keep up
  if(raw>.027&&raw<.4)slow++;else slow=Math.max(0,slow-1);if(slow>50&&res>.8){slow=0;res=Math.max(.8,res*.8);size()}
  requestAnimationFrame(frame)}
const hot=window.claude?.hot;
hot?.snapshot?.(()=>mode==='title'||mode==='load'?{}:{lvl,perks,total});
async function start(s){
  try{boot();cast=await loadPeople(p=>{$('go').textContent='Opening cans '+Math.min(99,Math.round(p*100))+'%'});kennel(cast.dog);await document.fonts?.ready}
  catch(e){console.error(e);$('ct').textContent='This one needs 3D';$('cp').textContent='Your browser couldn’t start the 3D view. Try another browser, or turn on hardware acceleration and reload.';$('how').hidden=true;$('go').hidden=true;return}
  if(s?.lvl>0&&LEVELS[s.lvl]){lvl=s.lvl;perks=s.perks||[];total=s.total||0;intro()}else title();
  requestAnimationFrame(t=>{last=t;frame(t)})}
hot?.ready?hot.ready(start):start(hot?.data);
window.scott={get G(){return G},get mode(){return mode},inp,tick,go(i){lvl=i;intro();play()},title,finish:()=>finish(),end(o){G.over=o;hear('over',o)},draw(){gl.render(scene,cam)},info:()=>gl.info.render};
