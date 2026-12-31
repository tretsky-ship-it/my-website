// The places Scott has to survive. Each one returns its people, its camera and anything that moves.
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {Person,POSE} from './people.js';
const R=Math.random,TAU=Math.PI*2,V=(x,y,z)=>new THREE.Vector3(x,y,z);
/* ---- materials painted on canvas ---- */
const cache={};
const tex=(key,w,h,draw,rx=1,ry=1)=>{const t=cache[key]??=(()=>{const k=document.createElement('canvas');k.width=w;k.height=h;draw(k.getContext('2d'),w,h);const t=new THREE.CanvasTexture(k);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;return t})();if(rx===1&&ry===1)return t;const c=t.clone();c.repeat.set(rx,ry);c.needsUpdate=true;return c};
const grainy=(g,w,h,n,a)=>{for(let i=0;i<n;i++){g.fillStyle=R()<.5?`rgba(0,0,0,${R()*a})`:`rgba(255,255,255,${R()*a})`;g.fillRect(R()*w,R()*h,1+R()*2,1+R()*2)}};
const planks=(c1,c2,line)=>(g,w,h)=>{const n=6;for(let i=0;i<n;i++){const y=i*h/n;let x=-R()*w*.5;while(x<w){const l=w*(.45+R()*.4),m=R();g.fillStyle=`color-mix(in srgb,${c1} ${m*100|0}%,${c2})`;g.fillRect(x,y,l,h/n);g.save();g.beginPath();g.rect(x,y,l,h/n);g.clip();for(let j=0;j<26;j++){g.strokeStyle=`rgba(30,12,0,${.04+R()*.09})`;g.lineWidth=.5+R()*1.6;const yy=y+R()*h/n;g.beginPath();g.moveTo(x,yy);g.bezierCurveTo(x+l*.3,yy+R()*8-4,x+l*.6,yy+R()*8-4,x+l,yy+R()*6-3);g.stroke()}g.restore();g.fillStyle=line;g.fillRect(x+l-1.5,y,1.5,h/n);x+=l}g.fillStyle=line;g.fillRect(0,y,w,1.5)}};
const brick=(g,w,h)=>{g.fillStyle='#5b4338';g.fillRect(0,0,w,h);const rh=h/12,bw=w/6;for(let r=0;r<12;r++)for(let c=-1;c<7;c++){const l=24+R()*13;g.fillStyle=`hsl(${10+R()*10},${38+R()*16}%,${l}%)`;g.beginPath();g.roundRect(c*bw+(r%2)*bw/2+2,r*rh+2,bw-4,rh-4,3);g.fill()}grainy(g,w,h,9000,.12)};
const carpet=(a,b)=>(g,w,h)=>{g.fillStyle=a;g.fillRect(0,0,w,h);g.fillStyle=b;g.fillRect(0,0,w/2,h/2);g.fillRect(w/2,h/2,w/2,h/2);grainy(g,w,h,26000,.13)};
const marble=(base,vein)=>(g,w,h)=>{g.fillStyle=base;g.fillRect(0,0,w,h);for(let i=0;i<26;i++){g.strokeStyle=vein;g.globalAlpha=.05+R()*.25;g.lineWidth=.6+R()*2.4;let x=R()*w,y=R()*h;g.beginPath();g.moveTo(x,y);for(let j=0;j<9;j++)g.lineTo(x+=R()*70-20,y+=R()*70-30);g.stroke()}g.globalAlpha=1;g.strokeStyle='rgba(0,0,0,.28)';g.lineWidth=2;g.strokeRect(0,0,w,h)};
const brushed=(g,w,h)=>{g.fillStyle='#b9b4ab';g.fillRect(0,0,w,h);for(let i=0;i<2600;i++){g.fillStyle=R()<.5?`rgba(255,255,255,${R()*.10})`:`rgba(40,30,20,${R()*.10})`;g.fillRect(R()*w,0,1,h)}};
const skyline=(sky,low,bld,lit)=>(g,w,h)=>{const s=g.createLinearGradient(0,0,0,h);s.addColorStop(0,sky);s.addColorStop(1,low);g.fillStyle=s;g.fillRect(0,0,w,h);for(let l=0;l<3;l++){let x=0;while(x<w){const bw=26+R()*60,bh=h*(.22+R()*.36)*(1-l*.18);g.fillStyle=`color-mix(in srgb,${bld} ${45+l*27}%,${low})`;g.fillRect(x,h-bh,bw,bh);g.fillStyle=lit;for(let yy=h-bh+8;yy<h;yy+=11)for(let xx=x+5;xx<x+bw-6;xx+=9)if(R()<.42){g.globalAlpha=.2+R()*.5;g.fillRect(xx,yy,4,6)}g.globalAlpha=1;x+=bw+R()*8}}};
const garden=(g,w,h)=>{const s=g.createLinearGradient(0,0,0,h);s.addColorStop(0,'#f8b98a');s.addColorStop(.5,'#fbe0b8');s.addColorStop(1,'#8fae7a');g.fillStyle=s;g.fillRect(0,0,w,h);for(let i=0;i<340;i++){const y=h*(.55+R()*.5);g.fillStyle=`hsla(${80+R()*50},${30+R()*20}%,${26+R()*26}%,.85)`;g.beginPath();g.ellipse(R()*w,y,14+R()*34,9+R()*24,R(),0,TAU);g.fill()}};
const stained=(g,w,h)=>{const C=['#b3202c','#1f4fa8','#e0a21b','#2d7d46','#6b2f86','#d9672b','#8fc3e8'];g.fillStyle='#1b1714';g.fillRect(0,0,w,h);for(let y=0;y<14;y++)for(let x=0;x<6;x++){g.fillStyle=C[(x*3+y*5+(x*y)%3)%7];g.globalAlpha=.75+R()*.25;g.beginPath();const X=x*w/6,Y=y*h/14,a=w/6,b=h/14;if((x+y)%2){g.moveTo(X+3,Y+3);g.lineTo(X+a-3,Y+3);g.lineTo(X+a/2,Y+b-3)}else g.roundRect(X+3,Y+3,a-6,b-6,(x%2)*14);g.fill()}g.globalAlpha=1;g.fillStyle='#fff3cf';g.beginPath();g.arc(w/2,h*.3,w*.2,0,TAU);g.fill();g.fillStyle='#b3202c';g.beginPath();g.arc(w/2,h*.3,w*.12,0,TAU);g.fill()};
const slide=(g,w,h)=>{g.fillStyle='#fbfaf6';g.fillRect(0,0,w,h);g.fillStyle='#3a0f14';g.font=`700 ${h*.1}px "Nunito Sans",sans-serif`;g.fillText('Q3 gas output',w*.07,h*.17);g.fillStyle='#d8d2c6';for(let i=0;i<5;i++)g.fillRect(w*.07,h*(.3+i*.14),w*.86,2);[.12,.2,.26,.4,.58].forEach((v,i)=>{g.fillStyle=i===4?'#7d9b1d':'#b9ac97';g.fillRect(w*(.12+i*.165),h*.86-h*v,w*.1,h*v)})};
const canLabel=(g,w,h)=>{g.fillStyle='#7a1c22';g.fillRect(0,0,w,h);g.fillStyle='#f2c14a';g.fillRect(0,h*.08,w,h*.05);g.fillRect(0,h*.87,w,h*.05);for(const x of[w*.25,w*.75]){g.fillStyle='#fff6e0';g.beginPath();g.ellipse(x,h*.42,w*.2,h*.2,0,0,TAU);g.fill();g.fillStyle='#7a1c22';g.font=`900 ${h*.2}px "Lilita One",Impact,sans-serif`;g.textAlign='center';g.fillText('BEANS',x,h*.49);g.fillStyle='#f2c14a';g.font=`700 ${h*.1}px "Nunito Sans",sans-serif`;g.fillText('Extra gassy',x,h*.77)}};
const std=o=>new THREE.MeshStandardMaterial({roughness:.7,...o}),phys=o=>new THREE.MeshPhysicalMaterial(o);

/* ---- small building kit ---- */
export class Set3{
  constructor(){this.g=new THREE.Group();this.people=[];this.tick=[];this.fov=30;this.env=.5}
  add(geo,mat,x=0,y=0,z=0,o={}){const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);if(o.r)m.rotation.set(...o.r);if(o.s)m.scale.set(...[].concat(o.s,o.s,o.s).slice(0,3));m.castShadow=o.cast!==false;m.receiveShadow=true;(o.to||this.g).add(m);return m}
  box(w,h,d,mat,x,y,z,o={}){const r=Math.min(o.round??.015,w/2.1,h/2.1,d/2.1);return this.add(r>.004?new RoundedBoxGeometry(w,h,d,2,r):new THREE.BoxGeometry(w,h,d),mat,x,y,z,o)}
  cyl(a,b,h,mat,x,y,z,o={}){return this.add(new THREE.CylinderGeometry(a,b,h,o.n||28,1,!!o.open),mat,x,y,z,o)}
  ball(r,mat,x,y,z,o={}){return this.add(new THREE.SphereGeometry(r,o.n||24,o.n||18),mat,x,y,z,o)}
  spin(pts,mat,x,y,z,o={}){return this.add(new THREE.LatheGeometry(pts.map(p=>new THREE.Vector2(...p)),36),mat,x,y,z,o)}
  floor(w,d,mat,x=0,z=0){return this.add(new THREE.PlaneGeometry(w,d),mat,x,0,z,{r:[-Math.PI/2,0,0],cast:false})}
  wall(w,h,mat,x,y,z,ry=0){return this.add(new THREE.PlaneGeometry(w,h),mat,x,y,z,{r:[0,ry,0],cast:false})}
  sun(color,power,x,y,z,o={}){const l=new THREE.DirectionalLight(color,power);l.position.set(x,y,z);l.target.position.set(...(o.at||[0,.8,0]));l.castShadow=true;const s=o.size||4.5;Object.assign(l.shadow.camera,{left:-s,right:s,top:s,bottom:-s,near:.5,far:30});l.shadow.mapSize.setScalar(2048);l.shadow.bias=-.0004;l.shadow.normalBias=.02;l.shadow.radius=5;this.g.add(l,l.target);this.key=l;return l}
  lamp(color,power,x,y,z,far=8){const l=new THREE.PointLight(color,power,far,1.8);l.position.set(x,y,z);this.g.add(l);return l}
  hemi(a,b,p){this.g.add(new THREE.HemisphereLight(a,b,p))}
  who(src,name,o,x,y,z,ry){const p=new Person(src[name],{name,h:HEIGHT[name],...o});p.at(x,y,z,ry);p.home=o.pose||'stand';p.back=ry;this.g.add(p.g);this.people.push(p);return p}
  star(src,o,x,y,z,ry){const p=this.who(src,'suit',{...o},x,y,z,ry);this.people.pop();this.scott=p;return p}
  chair(x,z,ry,mat,legs){const c=new THREE.Group();c.position.set(x,0,z);c.rotation.y=ry;this.g.add(c);this.box(.48,.07,.46,mat,0,.445,0,{to:c,round:.03});this.box(.46,.5,.06,mat,0,.84,-.25,{to:c,round:.03,r:[-.1,0,0]});for(const[a,b]of[[-1,-1],[1,-1],[-1,1],[1,1]])this.cyl(.014,.012,.43,legs,a*.2,.215,b*.19,{to:c,n:10});for(const a of[-1,1])this.cyl(.013,.013,.4,legs,a*.2,.62,-.23,{to:c,n:10});return c}
  plant(x,z,s=1){const p=new THREE.Group();p.position.set(x,0,z);p.scale.setScalar(s);this.g.add(p);this.spin([[.0,0],[.15,0],[.2,.36],[.18,.36],[.15,.3],[0,.3]],std({color:0xd8cfc0,roughness:.5}),0,0,0,{to:p});const leaf=std({color:0x3f6b34,roughness:.55,side:THREE.DoubleSide}),geo=new THREE.PlaneGeometry(.17,.8,2,8),q=geo.attributes.position;for(let i=0;i<q.count;i++){const y=q.getY(i)+.4,u=y/.8;q.setXYZ(i,q.getX(i)*Math.sin(Math.PI*Math.min(1,u*.92+.05))*1.1,y-.32*u*u,.42*u*u+Math.abs(q.getX(i))*.35)}geo.computeVertexNormals();for(let i=0;i<13;i++)this.add(geo,leaf,0,.32,0,{to:p,r:[-.1+R()*.35-.1,i*2.4,0],s:.8+R()*.6})}
  can(x,y,z,ry=0,s=1){const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=ry;g.scale.setScalar(s);this.g.add(g);this.cyl(.043,.043,.112,std({map:tex('can',512,256,canLabel),roughness:.42}),0,.06,0,{to:g});const t=std({color:0xd8d8d4,metalness:.9,roughness:.28});this.cyl(.044,.044,.006,t,0,.118,0,{to:g});this.cyl(.044,.044,.006,t,0,.003,0,{to:g});return g}
  beans(x,y,z,r=.11){this.spin([[0,0],[r*.55,0],[r*.95,r*.45],[r,r*.6],[r*.94,r*.6],[r*.85,r*.42],[0,r*.36]],std({color:0xf4efe4,roughness:.3}),x,y,z);const m=new THREE.InstancedMesh(new THREE.CapsuleGeometry(r*.085,r*.11,4,8),std({color:0x8a3a22,roughness:.28}),90),q=new THREE.Object3D();for(let i=0;i<90;i++){const a=R()*TAU,d=Math.sqrt(R())*r*.84;q.position.set(x+Math.cos(a)*d,y+r*(.46+.28*(1-(d/r)**2))+R()*.006,z+Math.sin(a)*d);q.rotation.set(R()*3,R()*3,R()*3);q.updateMatrix();m.setMatrixAt(i,q.matrix)}m.castShadow=true;m.receiveShadow=true;this.g.add(m)}
  bulbs(a,b,sag,n){const wire=std({color:0x1c1512}),glow=new THREE.MeshBasicMaterial({color:new THREE.Color(1,.72,.36).multiplyScalar(3)}),c=new THREE.QuadraticBezierCurve3(a,a.clone().add(b).multiplyScalar(.5).add(V(0,-sag*2,0)),b);this.add(new THREE.TubeGeometry(c,30,.006,5),wire,0,0,0,{cast:false});for(let i=1;i<n;i++){const p=c.getPoint(i/n);this.ball(.032,glow,p.x,p.y-.05,p.z,{n:10,cast:false})}}
}
const HEIGHT={suit:1.04,dad:1.0,casual:.99,lady:1.0,jogger:1.0,worker:.95};

export const SETS={
  title(src){const s=new Set3();
    const wood=std({map:tex('wood',1024,512,planks('#8a5630','#6d3f22','#2a1509'),2,1),roughness:.42});
    s.floor(14,10,std({map:tex('wood2',1024,512,planks('#6a4028','#4d2c1b','#1c0d06'),5,4),roughness:.5}));
    s.wall(14,6,std({color:0xc9a13b,roughness:.9}),0,3,-2.2);s.wall(14,1.1,std({color:0x5a1a20,roughness:.55}),0,.55,-2.18);s.box(14,.06,.05,std({color:0x43121a}),0,1.12,-2.16);
    s.box(2.5,.07,1.0,wood,0,.74,.62,{round:.02});for(const x of[-1.1,1.1])s.box(.09,.72,.8,wood,x,.36,.62);
    s.chair(0,0,0,std({color:0x5a1a20,roughness:.6}),std({color:0x2a1a12}));
    s.star(src,{pose:'desk'},0,0,0,0).pose('desk',{hL:[.24,.84,.42],hR:[-.12,1.02,.42],belly:[.9]}).snap();
    s.beans(0,.777,.58,.17);
    // a proud pyramid of empties
    for(const[px,pz,n]of[[.72,.52,4],[-.78,.60,3]])for(let l=0;l<n;l++)for(let i=0;i<n-l;i++)s.can(px+(i-(n-l-1)/2)*.094,.777+l*.121,pz+(l%2)*.004,1.55+(R()-.5)*.7);
    const spoon=s.add(new THREE.CapsuleGeometry(.006,.17,4,8),std({color:0xdedbd2,metalness:.95,roughness:.2}),-.10,1.06,.50,{r:[1.0,0,.4]});spoon.name='spoon';
    // shelf of ammunition
    s.box(3.4,.05,.26,wood,1.7,2.0,-2.04);for(let i=0;i<15;i++)if(R()<.9)s.can(.2+i*.215,2.026,-2.02,1.5+R(),1.5);s.box(2.2,.05,.26,wood,-2.0,1.72,-2.04);for(let i=0;i<9;i++)s.can(-2.9+i*.215,1.746,-2.02,1.5+R(),1.5);
    s.hemi(0xffe6c2,0x3a1510,.7);s.sun(0xffdcae,3.4,2.6,4.2,3.8,{size:3});s.lamp(0xffb35c,7,-2.4,2.4,1.2);s.env=.45;s.bg=0x3a0f14;
    s.cam=[.55,1.34,3.4];s.look=[0,1.02,0];s.fov=30;return s},

  meeting(src){const s=new Set3(),metal=std({color:0x9b9ea1,metalness:.9,roughness:.3}),dark=std({color:0x24272b,roughness:.6}),white=std({color:0xf1eee8,roughness:.9});
    s.floor(16,12,std({map:tex('carpet',256,256,carpet('#4c5a63','#46535b'),12,9),roughness:1}));
    s.wall(16,.75,white,0,.375,-3);s.wall(16,.8,white,0,3.3,-3);
    s.wall(12,2.2,new THREE.MeshBasicMaterial({map:tex('sky',2048,512,skyline('#6fa9d6','#e8efef','#5d7486','#fff3c4'))}),0,1.85,-3.05);for(let i=-3;i<=3;i++)s.box(.06,2.3,.09,metal,i*1.9,1.85,-2.96);s.box(14,.06,.12,metal,0,.76,-2.94);
    s.wall(12,4,std({color:0x2f6f73,roughness:.9}),-5,2,0,Math.PI/2);s.wall(12,4,white,5,2,0,-Math.PI/2);
    // the screen everybody is pretending to read
    s.box(2.3,1.36,.06,dark,-2.35,1.85,-2.6,{r:[0,.42,0]});const sc=s.add(new THREE.PlaneGeometry(2.2,1.26),new THREE.MeshBasicMaterial({map:tex('slide',1024,586,slide),color:0xe8e8e8}),-2.335,1.85,-2.565,{r:[0,.42,0],cast:false});
    s.add(new RoundedBoxGeometry(3.3,.035,1.15,3,.017),phys({color:0xbfe0dc,transmission:0,transparent:true,opacity:.4,roughness:.06,metalness:0,envMapIntensity:1.6}),0,.75,.86,{cast:false});for(const x of[-1.2,1.2]){s.cyl(.05,.05,.7,metal,x,.37,.86);s.cyl(.26,.28,.025,metal,x,.0125,.86)}
    const seat=std({color:0xc9502f,roughness:.75});
    s.chair(0,0,0,seat,metal);s.star(src,{pose:'sit'},0,0,0,0);
    const sit=(n,x,z,ry,o={})=>{s.chair(x,z,ry,dark,metal);return s.who(src,n,{pose:'desk',...o},x,0,z,ry)};
    sit('casual',-.98,.0,.12);sit('dad',.98,.0,-.12,{fit:0xd8e0e8});sit('jogger',2.08,.72,-1.35,{hair:0x2b1a10});sit('worker',-2.08,.72,1.35);
    s.who(src,'lady',{pose:'present'},-1.15,0,-1.75,.25);
    for(const[x,z]of[[-.98,.58],[.98,.58],[-1.4,.95],[1.38,.95]]){s.box(.32,.014,.22,dark,x,.775,z,{round:.006});s.box(.32,.2,.01,dark,x,.88,z+.15,{round:.005,r:[.28,0,0]});}
    for(const[x,z]of[[.34,.62],[-.6,.72],[1.0,1.18]])s.spin([[0,0],[.035,0],[.04,.09],[.035,.09],[.031,.012],[0,.012]],std({color:0xfdfaf2,roughness:.3}),x,.768,z);
    s.can(-.3,.768,.6,1.7);s.can(-.4,.768,.72,1.2);
    s.plant(3.4,-2.2,1.5);s.plant(-4.1,-1.6,1.4);
    for(const x of[-2,1.4])s.box(1.5,.03,.3,new THREE.MeshBasicMaterial({color:new THREE.Color(1,.98,.93).multiplyScalar(1.6)}),x,3.4,-1,{cast:false});
    s.hemi(0xeaf4ff,0x5a5a50,.9);s.sun(0xfff1dc,3.0,3.4,5.2,4.2);s.lamp(0xbfe0ff,5,-2,2.2,-2);s.env=.55;s.bg=0x7f9aa8;
    s.cam=[.75,1.62,4.6];s.look=[0,.98,0];s.fov=30;return s},

  elevator(src){const s=new Set3(),steel=std({map:tex('steel',512,256,brushed),metalness:.85,roughness:.32}),brass=std({color:0xd1a044,metalness:.95,roughness:.25}),red=std({color:0x7d1f26,roughness:.8});
    s.floor(3.2,2.6,std({map:tex('marb',512,512,marble('#e8dfd0','#6b5a48'),3,2.4),roughness:.18}),0,-.3);
    const back=s.wall(3,2.7,steel,0,1.35,-1.5),pan=(x,z,ry,w)=>{s.box(w,1.25,.03,red,x,1.55,z,{r:[0,ry,0],round:.012})};
    for(const x of[-.98,0,.98])pan(x,-1.48,0,.88);s.wall(2.6,2.7,steel,-1.5,1.35,-.2,Math.PI/2);s.wall(2.6,2.7,steel,1.5,1.35,-.2,-Math.PI/2);for(const z of[-.85,.15]){pan(-1.48,z,Math.PI/2,.86);pan(1.48,z,Math.PI/2,.86)}
    s.add(new THREE.CylinderGeometry(.022,.022,2.8,14),brass,0,.88,-1.4,{r:[0,0,Math.PI/2]});for(const x of[-1.4,1.4])s.add(new THREE.CylinderGeometry(.022,.022,2.3,14),brass,x,.88,-.25,{r:[Math.PI/2,0,0]});
    s.box(3,.05,2.6,std({color:0xe6e1d7}),0,2.72,-.2);for(const x of[-.75,.75])for(const z of[-.9,.2])s.cyl(.13,.13,.02,new THREE.MeshBasicMaterial({color:new THREE.Color(1,.93,.78).multiplyScalar(2.2)}),x,2.69,z,{cast:false});
    // cutaway doorway with sliding doors and a floor counter
    const wallM=std({map:tex('marb2',512,512,marble('#3c2a26','#c9a98a'),2,2),roughness:.25});for(const x of[-3.05,3.05])s.box(2.9,4,.3,wallM,x,2,1.12);s.box(9,1.4,.3,wallM,0,3.4,1.12);for(const x of[-1.56,1.56])s.box(.1,2.72,.36,brass,x,1.36,1.12);s.box(3.22,.1,.36,brass,0,2.74,1.12);
    s.floor(12,5,std({map:tex('marb',512,512,marble()),roughness:.2}),0,3.5);
    const dl=s.box(1.5,2.68,.04,steel,-2.2,1.35,.98),dr=s.box(1.5,2.68,.04,steel,2.2,1.35,.98);
    const k=document.createElement('canvas');k.width=256;k.height=96;const kt=new THREE.CanvasTexture(k);kt.colorSpace=THREE.SRGBColorSpace;let was=0;const num=n=>{if(n===was)return;was=n;const g=k.getContext('2d');g.fillStyle='#180807';g.fillRect(0,0,256,96);g.fillStyle='#ff8a3c';g.font='700 76px "Lilita One",Impact,sans-serif';g.textAlign='center';g.fillText('▲ '+n,128,76);kt.needsUpdate=true};num(1);
    s.box(.6,.26,.05,brass,0,2.98,1.3);s.add(new THREE.PlaneGeometry(.52,.2),new THREE.MeshBasicMaterial({map:kt}),0,2.98,1.33,{cast:false});
    const hall=new THREE.PointLight(0xffe0a8,0,9,1.6);hall.position.set(0,2.2,2.6);s.g.add(hall);
    s.star(src,{pose:'stand'},0,0,.12,0);
    s.who(src,'lady',{pose:'fold'},-.62,0,.18,.32);s.who(src,'dad',{pose:'phone'},.64,0,.1,-.3);s.who(src,'worker',{pose:'fold'},-.95,0,-.72,.25);s.who(src,'casual',{},.34,0,-.66,-.1);s.who(src,'jogger',{pose:'phone'},1.08,0,-.7,-.4);s.who(src,'suit',{hair:0x9a9a96,fit:0xa8b0a0,pose:'stand'},-.32,0,-.8,.1);
    s.hemi(0xfff2dc,0x5a4a40,.75);s.sun(0xffe9c8,2.6,1.2,4.4,5.5,{size:3});s.lamp(0xffd9a0,2.2,0,2.2,.5,5);s.env=.6;s.bg=0x1d1210;
    let open=0;s.tick.push((dt,G,t)=>{const o=G.now?.snd==='ding'?1:0;open+=(o-open)*Math.min(1,dt*5);dl.position.x=-1.98-.6*open;dr.position.x=1.98+.6*open;hall.intensity=open*26;num(Math.max(1,Math.min(40,Math.round(1+39*G.t/G.L.time))));s.g.position.y=o?0:Math.sin(t*23)*.0025*(G.now?.kind==='surge'?7:1)});
    s.cam=[.35,1.6,5.2];s.look=[0,1.22,0];s.fov=30;return s},

  date(src){const s=new Set3(),wood=std({map:tex('wood',1024,512,planks('#8a5630','#6d3f22','#2a1509')),roughness:.4}),dark=std({color:0x2a1712,roughness:.6}),seat=std({color:0x7a1f2b,roughness:.75}),cloth=std({color:0xfaf3e6,roughness:.95});
    s.floor(16,12,std({map:tex('wood2',1024,512,planks('#6a4028','#4d2c1b','#1c0d06'),6,5),roughness:.38}));s.wall(16,5,std({map:tex('brick',512,512,brick,12,4.4),roughness:.95}),0,2.5,-3);
    for(const x of[-2.5,2.3]){s.box(1.7,1.9,.08,dark,x,1.95,-2.97);s.add(new THREE.PlaneGeometry(1.55,1.75),new THREE.MeshBasicMaterial({map:tex('night',1024,512,skyline('#14183c','#a8506a','#120e22','#ffce6b'))}),x,1.95,-2.92,{cast:false})}
    const table=(x,z,r=.52)=>{s.cyl(r,r,.03,cloth,x,.745,z,{n:48});const sk=s.spin(Array.from({length:7},(_,i)=>[r+.004+i*.008,-.05*i]),std({color:0xfaf3e6,roughness:.95,side:THREE.DoubleSide}),x,.76,z);s.cyl(.05,.05,.72,dark,x,.36,z);s.cyl(.28,.3,.03,dark,x,.015,z);
      s.cyl(.035,.045,.05,std({color:0xc98a2b,metalness:.8,roughness:.3}),x,.785,z);s.cyl(.012,.014,.12,cloth,x,.87,z,{n:10});const f=s.ball(.014,new THREE.MeshBasicMaterial({color:new THREE.Color(1,.66,.25).multiplyScalar(4)}),x,.95,z,{n:8,cast:false,s:[1,1.9,1]});s.tick.push((dt,G,t)=>{f.scale.y=1.9+Math.sin(t*13+x)*.35})};
    table(0,.1,.5);s.lamp(0xffa64d,4.5,0,1.15,.15,4);
    s.chair(-.78,.1,Math.PI/2-.35,seat,dark);s.star(src,{pose:'sit'},-.78,0,.1,Math.PI/2-.42);
    s.chair(.80,.1,-Math.PI/2+.3,seat,dark);s.who(src,'casual',{pose:'desk'},.80,0,.1,-Math.PI/2+.38);
    s.beans(-.16,.762,.24,.11);s.beans(.2,.762,.02,.07);
    {const chip=new THREE.CylinderGeometry(.035,.035,.004,3),m=std({color:0xe0a437,roughness:.7});for(let i=0;i<16;i++)s.add(chip,m,.12+R()*.16-.08,.77+R()*.03,.3+R()*.12-.06,{r:[R()*.8,R()*3,R()*.8]})}
    for(const[x,z]of[[-.3,-.12],[.32,.24]]){s.spin([[0,0],[.032,0],[.004,.012],[.004,.09],[.03,.12],[.036,.17],[.028,.2]],phys({color:0xffffff,transparent:true,opacity:.3,roughness:.04,side:THREE.DoubleSide}),x,.762,z,{cast:false});s.spin([[0,.1],[.027,.122],[.032,.155],[0,.155]],std({color:0x5c0f1e,roughness:.15}),x,.762,z)}
    s.can(-.02,.762,-.2,1.6);s.can(.1,.762,-.24,1.2);
    // the other tables
    table(-2.25,-1.6);s.chair(-2.85,-1.6,1.4,seat,dark);s.who(src,'dad',{pose:'desk'},-2.85,0,-1.6,1.3);s.chair(-1.6,-1.7,-1.4,seat,dark);s.who(src,'lady',{pose:'desk'},-1.6,0,-1.7,-1.2);
    table(2.2,-1.7);s.chair(2.82,-1.7,-1.4,seat,dark);s.who(src,'jogger',{pose:'desk',fit:0xe8d8c8},2.82,0,-1.7,-1.2);
    s.who(src,'worker',{pose:'fold',fit:0x9a9aa0},.55,0,-2.0,.05);
    for(const z of[-2.4,-.6,1.2])s.bulbs(V(-4.5,3.2,z),V(4.5,3.3,z),.42,17);s.plant(3.9,-2.1,1.4);s.plant(-4.1,-2.2,1.5);
    s.hemi(0xffc890,0x2a100c,.55);s.sun(0xffc48a,2.3,2.2,4.6,4.2);s.lamp(0xff7a4d,8,3.4,2.4,-1.4,7);s.lamp(0x7a8cff,5,-3.6,2.6,-1,6);s.env=.32;s.bg=0x1c0c0c;
    s.min=32;s.cam=[-.1,1.45,4.3];s.look=[0,.95,0];s.fov=29;return s},

  yoga(src){const s=new Set3();
    s.floor(18,14,std({map:tex('wood3',1024,512,planks('#d3a878','#c08f5e','#8a5c36'),6,5),roughness:.3}));s.wall(18,5,std({color:0xe9c9b0,roughness:.95}),0,2.5,-3.6);
    for(const x of[-3.6,0,3.6]){s.box(2.7,2.9,.1,std({color:0x6e4a30,roughness:.5}),x,1.75,-3.58);s.add(new THREE.PlaneGeometry(2.5,2.7),new THREE.MeshBasicMaterial({map:tex('garden',1024,768,garden)}),x,1.75,-3.52,{cast:false});s.box(.05,2.7,.05,std({color:0x6e4a30}),x,1.75,-3.5);s.box(2.5,.05,.05,std({color:0x6e4a30}),x,1.9,-3.5)}
    const mat=(x,z,c)=>s.box(.82,.012,1.95,std({color:c,roughness:.95}),x,.006,z,{round:.005});
    mat(0,0,0x7a1f4a);s.star(src,{pose:'stand'},0,.012,-.05,.25);
    [['jogger',-1.35,-.5,0xe07a3f,{}],['casual',1.4,-.4,0x2f7f86,{}],['dad',-2.45,-1.7,0xd9b23a,{}],['worker',2.5,-1.75,0x8a5a8f,{}],['lady',.15,-2.1,0x4d7d56,{fit:0xc9a8b8}]].forEach(([n,x,z,c,o])=>{mat(x,z,c);s.who(src,n,{pose:'stand',...o},x,.012,z,x*-.1+.1).yogi=1});
    s.cyl(.42,.42,.04,std({color:0xc8933a,metalness:.9,roughness:.3}),-3.3,1.4,-2.5,{r:[Math.PI/2,0,.0],n:48});s.ball(.1,std({color:0xc8933a,metalness:.9,roughness:.25}),-3.3,1.4,-2.47,{s:[1,1,.4]});for(const x of[-3.85,-2.75])s.box(.07,2.1,.07,std({color:0x4a2a1a}),x,1.05,-2.5);s.box(1.3,.08,.08,std({color:0x4a2a1a}),-3.3,2.1,-2.5);
    s.plant(3.9,-2.7,1.7);s.plant(-4.6,-1.4,1.6);s.plant(1.8,-3.1,1.2);for(const[x,z]of[[3.0,-.2],[3.2,.05],[-3.1,.3]])s.cyl(.045,.05,.12,std({color:0xf6ead6,emissive:0xff9a40,emissiveIntensity:.35}),x,.06,z);
    s.hemi(0xffe6cc,0xa8703f,.9);s.sun(0xffcf96,3.6,-3.6,4.6,3.2,{size:5});s.lamp(0xffb27a,8,0,2.6,-3,8);s.env=.5;s.bg=0xe0b898;
    // everyone follows the class, including Scott
    let last=null;const flow=['stand','warrior','tree','chair'];s.tick.push((dt,G,t)=>{const p=G.now?.pose||(G.now?null:flow[Math.floor(t/6.5)%4]);if(p&&p!==last){last=p;s.scott.home=p;for(const q of s.people)q.home=p}});
    s.cam=[.8,1.35,5.2];s.look=[0,.95,-.2];s.fov=31;return s},

  wedding(src){const s=new Set3(),oak=std({map:tex('wood',1024,512,planks('#8a5630','#6d3f22','#2a1509')),roughness:.45}),stone=std({color:0xb8a68c,roughness:.95}),flower=[0xf7e9ea,0xe9a5b0,0xfaf6ee,0xc9495f].map(c=>std({color:c,roughness:.8,side:THREE.DoubleSide})),green=std({color:0x47683a,roughness:.8});
    const LEN=27;s.floor(12,46,std({map:tex('stone',512,512,marble('#a8987f','#6b5a45'),7,26),roughness:.45}),0,12);s.add(new THREE.PlaneGeometry(1.5,LEN+2),std({color:0x8e1f2c,roughness:1}),0,.008,LEN/2,{r:[-Math.PI/2,0,0],cast:false});
    for(const x of[-5.4,5.4])s.wall(46,9,stone,x,4.5,12,x<0?Math.PI/2:-Math.PI/2);s.wall(12,9,stone,0,4.5,-5.2);s.wall(12,9,stone,0,4.5,LEN+4.6,Math.PI);
    const glass=new THREE.MeshBasicMaterial({map:tex('stained',384,896,stained),color:new THREE.Color(1.25,1.2,1.1)});const arch=(w,h)=>{const q=new THREE.Shape();q.moveTo(-w/2,0);q.lineTo(w/2,0);q.lineTo(w/2,h-w/2);q.absarc(0,h-w/2,w/2,0,Math.PI);const g=new THREE.ShapeGeometry(q,20),p=g.attributes.position,u=g.attributes.uv;for(let i=0;i<p.count;i++)u.setXY(i,p.getX(i)/w+.5,p.getY(i)/h);return g},A=arch(1.2,3.6),F=arch(1.45,3.85);
    for(let z=-2;z<LEN+3;z+=4)for(const x of[-1,1]){s.add(F,oak,x*5.36,1.7,z,{r:[0,-x*Math.PI/2,0],cast:false});s.add(A,glass,x*5.33,1.82,z,{r:[0,-x*Math.PI/2,0],cast:false});s.cyl(.24,.24,7,stone,x*4.7,3.5,z+2,{n:20});s.cyl(.36,.36,.3,stone,x*4.7,.15,z+2,{n:20})}
    s.add(arch(3.0,4.4),glass,0,.9,-5.15,{cast:false});
    // flower arch at the altar
    const posy=(x,y,z,n,r,to)=>{const im=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.055,1),std({color:0xffffff,roughness:.85}),n),q=new THREE.Object3D(),c=new THREE.Color();for(let i=0;i<n;i++){const v=V(R()-.5,R()-.5,R()-.5).normalize().multiplyScalar(r*Math.cbrt(R()));q.position.set(x+v.x,y+v.y,z+v.z);q.scale.setScalar(.6+R());q.rotation.set(R()*3,R()*3,0);q.updateMatrix();im.setMatrixAt(i,q.matrix);im.setColorAt(i,R()<.3?green.color:c.copy(flower[R()*4|0].color))}im.castShadow=true;(to||s.g).add(im)};
    for(let i=0;i<=16;i++){const a=i/16*Math.PI;posy(Math.cos(a)*1.45,1.5+Math.sin(a)*1.25,-2.2,14,.2)}for(const x of[-1.45,1.45]){s.box(.08,1.5,.08,oak,x,.75,-2.2);posy(x,.35,-2.1,30,.32)}
    // the happy couple
    const bride=s.who(src,'lady',{pose:'pray',hair:0xffffff},-.52,0,-1.55,.35);const fit=bride.mats.fit;fit.map=null;fit.normalMap=null;fit.color.set(0xfffaf2);fit.needsUpdate=true;
    s.add(new THREE.LatheGeometry([[.15,1.0],[.2,.9],[.3,.6],[.44,.25],[.58,0]].map(p=>new THREE.Vector2(...p)),40),std({color:0xfffaf2,roughness:.7,side:THREE.DoubleSide}),0,0,0,{to:bride.g});posy(0,1.16,.33,34,.12,bride.g);
    s.who(src,'suit',{hair:0x6a4a30,fit:0x9a9a9a,pose:'stand'},.5,0,-1.6,-.3);s.who(src,'dad',{pose:'pray',fit:0x6a6a78},0,0,-2.5,0);
    // pews and guests, all turned to watch
    const cast=['worker','jogger','casual','dad','lady'],tint=[0xffffff,0xd8c0b0,0xb8c8e0,0xe8d0d8,0xc8d8b8];let n=0;
    for(let z=.9,r=0;z<LEN-1.5;z+=1.75,r++)for(const x of[-1,1]){s.box(2.9,.06,.42,oak,x*2.55,.46,z);s.box(2.9,.62,.05,oak,x*2.55,.78,z+.24);for(const k of[1.12,3.98])s.box(.06,1.0,.52,oak,x*k,.5,z);if(r%2===(x>0?1:0))posy(x*1.1,1.0,z+.05,16,.12);
      if(r<15){const c=cast[n++%5],p=s.who(src,c,{pose:R()<.3?'fold':'stand',fit:tint[(n*3)%5]},x*(1.5+(r%2)*.12),0,z-.42,-x*1.2);p.guest=z-.42}}
    // the promised land
    const D=LEN+1.6;s.box(1.5,2.6,.2,std({color:0xc8933a,metalness:.7,roughness:.35}),0,1.3,D);s.box(1.2,2.3,.22,std({color:0x7a1c22,roughness:.5}),0,1.17,D-.02);const k=document.createElement('canvas');k.width=512;k.height=128;{const g=k.getContext('2d');g.fillStyle='#fff8dc';g.fillRect(0,0,512,128);g.fillStyle='#3a0f14';g.font='92px "Lilita One",Impact,sans-serif';g.textAlign='center';g.fillText('TOILET',256,96)}const kt=new THREE.CanvasTexture(k);kt.colorSpace=THREE.SRGBColorSpace;s.add(new THREE.PlaneGeometry(1.0,.25),new THREE.MeshBasicMaterial({map:kt}),0,1.95,D-.15,{r:[0,Math.PI,0],cast:false});const halo=s.lamp(0xffe08a,9,0,2.2,D-1.4,9);
    s.star(src,{pose:'stand'},0,0,.6,0);s.scott.walks=1;
    s.hemi(0xffe8cc,0x5a3a2a,.6);const sun=s.sun(0xffdca8,2.7,3.5,6,5,{size:6});s.env=.45;s.bg=0xd9c4a0;s.fog=[0xe2cfae,12,34];
    s.walk=(G,cam,look)=>{const u=Math.min(1,G.dist/200),z=.6+u*(LEN-1);s.scott.g.position.z=z;const w=THREE.MathUtils.smoothstep(u,.80,.93),a=w*Math.PI*.95;cam.set(Math.sin(a)*4.4+.7*(1-w),1.6+w*.35,z+Math.cos(a)*4.7);look.set(0,1.05,z+w*1.2);sun.position.set(3.5,6,z+5-w*9);sun.target.position.set(0,.8,z);for(const p of s.people)if(p.guest!==undefined)p.g.visible=Math.abs(p.guest-z)<11&&(w>.02?p.guest>z+.3:p.guest<z+3)};
    s.cam=[.7,1.6,5.3];s.look=[0,1.05,.6];s.fov=31;return s},

  throne(src){const s=new Set3(),china=phys({color:0xfdfbf6,roughness:.12,clearcoat:1,clearcoatRoughness:.05}),gold=std({color:0xe0ac3f,metalness:.95,roughness:.22});
    s.floor(12,10,std({map:tex('marb3',512,512,marble('#f3ead8','#b8955a'),6,5),roughness:.15}));s.wall(12,6,std({color:0x7a1c22,roughness:.85}),0,3,-2.2);
    // rays of glory
    const k=document.createElement('canvas');k.width=k.height=1024;{const g=k.getContext('2d');g.translate(512,512);for(let i=0;i<24;i++){g.rotate(TAU/24);const q=g.createLinearGradient(0,0,0,512);q.addColorStop(0,'rgba(255,226,130,.95)');q.addColorStop(1,'rgba(255,190,70,0)');g.fillStyle=q;g.beginPath();g.moveTo(0,0);g.lineTo(-34,512);g.lineTo(34,512);g.fill()}}const kt=new THREE.CanvasTexture(k);const ray=s.add(new THREE.PlaneGeometry(7,7),new THREE.MeshBasicMaterial({map:kt,transparent:true,depthWrite:false}),0,1.35,-2.1,{cast:false});s.tick.push(dt=>{ray.rotation.z+=dt*.12});
    s.cyl(1.25,1.3,.12,gold,0,.06,-.1,{n:64});s.cyl(1.1,1.1,.14,std({color:0xfaf3e4,roughness:.3}),0,.08,-.1,{n:64});
    // the throne itself
    s.spin([[0,.0],[.19,.0],[.17,.06],[.13,.16],[.15,.24],[.23,.36],[.25,.4],[.17,.4],[.15,.33],[0,.24]],china,0,.15,-.02,{s:[1,1,1.2]});s.add(new THREE.TorusGeometry(.2,.045,16,40),china,0,.56,.0,{r:[Math.PI/2,0,0],s:[1,1.22,.6]});s.box(.52,.44,.2,china,0,.78,-.40,{round:.05});s.box(.56,.05,.24,china,0,1.02,-.40,{round:.022});s.cyl(.03,.03,.02,gold,0,1.055,-.4);
    for(const x of[-1.55,1.55]){s.cyl(.2,.24,2.6,std({color:0xf6ecd8,roughness:.3}),x,1.3,-1.4);s.cyl(.3,.26,.14,gold,x,2.66,-1.4);s.cyl(.3,.32,.16,gold,x,.08,-1.4)}
    const tp=std({color:0xffffff,roughness:1});for(const[x,y,z]of[[.72,.27,.1],[.72,.38,.1],[.94,.27,.16],[-.8,.27,.05],[-.8,.38,.05],[-.8,.49,.05]])s.cyl(.056,.056,.1,tp,x,y,z);
    s.star(src,{pose:'sit'},0,.15,-.02,.12).pose('sit',{hip:[0,.56,.0],hL:[.62,1.5,.3],hR:[-.62,1.5,.3],eL:[1,.8,.1],eR:[-1,.8,.1],bend:[-.1,0,0],neck:[-.2,0,0]}).snap();s.scott.smile=1.2;s.scott.lid=.9;s.scott.free=1;
    s.hemi(0xfff0d0,0x7a3a2a,.9);s.sun(0xffe6b0,3.2,2.2,5,4,{size:3});s.lamp(0xffd070,14,0,3.2,-1,8);s.env=.6;s.bg=0x5a1318;s.cam=[.5,1.35,4.4];s.look=[0,1.0,0];s.fov=30;return s},
};
export const poseOf=p=>POSE[p];
