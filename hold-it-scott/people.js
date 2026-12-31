// The cast: loads the rigged people, gives them faces, and poses them by saying where hips, hands and feet go.
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {clone as cloneRig} from 'three/addons/utils/SkeletonUtils.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),S=THREE.MathUtils.smoothstep,clamp=THREE.MathUtils.clamp;
export const NAMES=['suit','dad','casual','lady','jogger','worker'];
const TONE={suit:0xeebfa6,lady:0xf0c4b0,jogger:0xe6b498,dad:0xe0c0b4},HAIR={jogger:0x6b4a32,casual:0x33251c},TOTAL=4350000;

/* ---- files ----
   Models are glTF JSON plus plain image files. The pieces are repacked in memory because pages on claude.ai can't fetch data: links. */
export async function loadPeople(progress){
  let got=0;const pics={},bytes=b=>Uint8Array.from(atob(b),c=>c.charCodeAt(0));
  const grab=async n=>{const r=await fetch('a/'+n);if(!r.ok)throw Error(n+' '+r.status);const b=await r.arrayBuffer();progress((got+=b.byteLength)/TOTAL);return b};
  const pic=u=>pics[u]??=grab(u).then(b=>URL.createObjectURL(new Blob([b],{type:'image/webp'})));
  const loader=new GLTFLoader().register(p=>{p.textureLoader=new THREE.TextureLoader(p.options.manager);return{name:'plain-images'}});
  const raw=async n=>{
    const g=JSON.parse(new TextDecoder().decode(await grab(n+'.json'))),bin=bytes(g.buffers[0].uri.split(',')[1]);delete g.buffers[0].uri;
    await Promise.all((g.images||[]).map(async m=>{m.uri=await pic(m.uri)}));
    const pad=(a,f)=>{const o=new Uint8Array(Math.ceil(a.length/4)*4).fill(f);o.set(a);return o},js=pad(new TextEncoder().encode(JSON.stringify(g)),32),bb=pad(bin,0),o=new Uint8Array(28+js.length+bb.length),d=new DataView(o.buffer);
    [0x46546C67,2,o.length,js.length,0x4E4F534A].forEach((v,i)=>d.setUint32(i*4,v,true));o.set(js,20);
    d.setUint32(20+js.length,bb.length,true);d.setUint32(24+js.length,0x004E4942,true);o.set(bb,28+js.length);
    return(await loader.parseAsync(o.buffer,'')).scene};
  const model=async n=>{const root=await raw(n);
    root.traverse(m=>{if(!m.isMesh)return;m.castShadow=m.receiveShadow=true;m.frustumCulled=false;const q=m.material;q.metalness=0;q.envMapIntensity=.9;
      if(q.name==='hair'){q.alphaTest=.38;q.transparent=false;q.side=THREE.DoubleSide;q.roughness=.7;if(HAIR[n])q.color.set(HAIR[n]).multiplyScalar(1.6)}
      if(q.name==='brow'){q.alphaTest=.4;q.transparent=false}
      if(q.name==='skin'){q.roughness=.58;q.color.set(TONE[n]||0xffffff)}if(q.name==='fit')q.roughness=.88;if(q.name==='eyes')q.roughness=.15});
    metres(root);face(root);return[n,root]};
  const[cast,dog]=await Promise.all([Promise.all(NAMES.map(model)),raw('dog').then(r=>{let d;for(const o of[...r.children])if(o.name==='dogrig')d=o;return d})]);
  return{...Object.fromEntries(cast),dog};
}

/* Each mesh arrives squashed into its own -1..1 box. Put them all back into one space, in metres, so they can be measured together. */
function metres(root){
  root.updateMatrixWorld(true);
  root.traverse(m=>{if(!m.isSkinnedMesh)return;const g=m.geometry,M=m.skeleton.bones[0].matrixWorld.clone().multiply(m.skeleton.boneInverses[0]).multiply(m.bindMatrix),p=g.attributes.position,v=V(),a=new Float32Array(p.count*3);
    for(let i=0;i<p.count;i++)v.fromBufferAttribute(p,i).applyMatrix4(M).toArray(a,i*3);g.setAttribute('position',new THREE.BufferAttribute(a,3));
    const nm=g.attributes.normal,N=new THREE.Matrix3().getNormalMatrix(M);if(nm){const b=new Float32Array(p.count*3);for(let i=0;i<p.count;i++)v.fromBufferAttribute(nm,i).applyMatrix3(N).normalize().toArray(b,i*3);g.setAttribute('normal',new THREE.BufferAttribute(b,3))}
    const I=M.clone().invert();m.skeleton.boneInverses=m.skeleton.boneInverses.map(x=>x.clone().multiply(m.bindMatrix).multiply(I));m.bind(m.skeleton,new THREE.Matrix4());g.boundingBox=g.boundingSphere=null;
  });
}

/* ---- eyelids, mouth corners and jaw, worked out from where the eyes sit ---- */
function face(root){
  let skin,eyes;root.traverse(m=>{if(m.isMesh){if(m.material.name==='skin')skin??=m;if(m.material.name==='eyes')eyes??=m}});if(!skin||!eyes)return;
  const ep=eyes.geometry.attributes.position,v=V();
  const C=[-1,1].map(sg=>{const b=new THREE.Box3();for(let i=0;i<ep.count;i++){v.fromBufferAttribute(ep,i);if(v.x*sg>0)b.expandByPoint(v)}const z=b.getSize(V());return{c:b.getCenter(V()),r:Math.max(z.x,z.y)/2}});
  const W=Math.abs(C[1].c.x-C[0].c.x),ey=(C[0].c.y+C[1].c.y)/2,mz=C[0].c.z,my=ey-W*1.06,p=skin.geometry.attributes.position,n=p.count,lid=new Float32Array(n*3),smile=new Float32Array(n*3),jaw=new Float32Array(n*3);
  let edge=9;for(const e of C)for(let i=0;i<n;i++){v.fromBufferAttribute(p,i).sub(e.c);const a=Math.atan2(v.y,v.z);if(Math.abs(v.x)<e.r*.35&&v.z>e.r*.6&&v.y>e.r*.12&&v.length()<e.r*1.35)edge=Math.min(edge,a)}if(edge>2)edge=.35;
  for(let i=0;i<n;i++){
    for(const e of C){v.fromBufferAttribute(p,i).sub(e.c);const ax=Math.abs(v.x),l=Math.hypot(v.y,v.z),a=Math.atan2(v.y,v.z);
      if(v.z>0&&ax<e.r*1.5&&l<e.r*2&&a>.02){const w=(1-S(a,edge+.05,1.15))*(1-S(ax,e.r*.75,e.r*1.35)),t=a-w*(edge+.22),ll=Math.max(l,e.r*1.03*w);lid[i*3+1]=Math.sin(t)*ll-v.y;lid[i*3+2]=Math.cos(t)*ll-v.z}}
    v.fromBufferAttribute(p,i);const y=v.y-my,ax=Math.abs(v.x),sg=Math.sign(v.x);
    if(v.z>mz-W*.35&&y<W*.7){const g=Math.exp(-(((ax-W*.40)/(W*.20))**2+(y/(W*.22))**2)),ck=Math.exp(-(((ax-W*.55)/(W*.22))**2+((y-W*.33)/(W*.22))**2));smile[i*3]=sg*g*.09*W;smile[i*3+1]=g*.13*W+ck*.05*W;smile[i*3+2]=-g*.03*W+ck*.05*W}
    if(v.z>mz-W*1.2&&y<0&&y>-W*1.1){const w=S(-y,0,W*.05)*(1-S(-y,W*.62,W*1.05))*(1-S(ax,W*.34,W*.85))*S(v.z,mz-W*1.1,mz-W*.2);jaw[i*3+1]=-w*.24*W;jaw[i*3+2]=-w*.06*W}}
  skin.geometry.morphAttributes.position=[lid,smile,jaw].map(a=>new THREE.BufferAttribute(a,3));skin.geometry.morphTargetsRelative=true;skin.updateMorphTargets();
}

/* ---- poses ---- numbers are metres in the person's own space: x to their left, y up, z the way they face */
const STAND={hip:[0,.93,0],bend:[0,0,0],neck:[0,0,0],hL:[.27,.80,.06],hR:[-.27,.80,.06],fL:[.11,0,0],fR:[-.11,0,0],kL:[.12,.5,1],kR:[-.12,.5,1],eL:[.5,1,-1],eR:[-.5,1,-1],shrug:[0],belly:[0],toe:[0]};
export const POSE={
  stand:{},
  sit:{hip:[0,.53,-.02],hL:[.17,.62,.40],hR:[-.17,.62,.40],fL:[.13,0,.42],fR:[-.13,0,.42],kL:[.14,1,1],kR:[-.14,1,1],eL:[.7,.6,-.6],eR:[-.7,.6,-.6]},
  desk:{hip:[0,.53,-.02],bend:[.10,0,0],hL:[.17,.80,.46],hR:[-.17,.80,.46],fL:[.13,0,.38],fR:[-.13,0,.38],kL:[.14,1,1],kR:[-.14,1,1],eL:[.8,.6,-.4],eR:[-.8,.6,-.4]},
  present:{hR:[-.62,1.38,.22],eR:[-.6,.7,-.6],hL:[.24,1.02,.26],eL:[.8,.8,-.5]},
  fold:{hL:[-.04,1.16,.25],hR:[.04,1.10,.27],eL:[.7,.7,0],eR:[-.7,.7,0]},
  pray:{hL:[.03,1.22,.26],hR:[-.03,1.22,.26],eL:[.8,.8,-.1],eR:[-.8,.8,-.1]},
  phone:{hR:[-.10,1.22,.32],eR:[-.6,.6,-.1],neck:[.35,0,0]},
  chair:{hip:[0,.62,-.22],bend:[.5,0,0],hL:[.17,1.62,.55],hR:[-.17,1.62,.55],eL:[.9,1.2,.2],eR:[-.9,1.2,.2],kL:[.12,.8,1],kR:[-.12,.8,1],neck:[-.35,0,0]},
  tree:{hL:[.04,1.93,.04],hR:[-.04,1.93,.04],eL:[1,1.6,0],eR:[-1,1.6,0],fR:[.03,.44,.05],kR:[-1.2,.6,.3],fL:[.02,0,0]},
  dog:{hip:[0,.86,-.42],bend:[2.15,0,0],hL:[.20,.06,.62],hR:[-.20,.06,.62],eL:[.8,.5,.3],eR:[-.8,.5,.3],fL:[.13,.02,-.86],fR:[-.13,.02,-.86],neck:[.2,0,0],toe:[.5]},
  squat:{hip:[0,.36,-.16],bend:[.45,0,0],hL:[.03,.80,.32],hR:[-.03,.80,.32],eL:[.8,.5,.2],eR:[-.8,.5,.2],fL:[.27,0,.02],fR:[-.27,0,.02],kL:[.9,.8,1],kR:[-.9,.8,1],neck:[-.3,0,0]},
  warrior:{hip:[0,.70,0],hL:[.82,1.24,0],hR:[-.82,1.24,0],eL:[.5,1.2,-1],eR:[-.5,1.2,-1],fL:[.62,0,0],fR:[-.62,0,0],kL:[1.4,.7,.6],kR:[-1,.4,1],neck:[0,.7,0]},
  horror:{hL:[.34,1.72,.18],hR:[-.34,1.72,.18],eL:[1,1.1,-.1],eR:[-1,1.1,-.1],bend:[-.16,0,0],neck:[-.12,0,0]},
  nose:{hR:[-.03,1.42,.19],eR:[-.7,1,.1],bend:[-.12,0,0]},
};
const q1=new THREE.Quaternion(),q2=new THREE.Quaternion(),q3=new THREE.Quaternion(),e1=new THREE.Euler(),a1=V(),a2=V(),a3=V(),a4=V(),a5=V();
export class Person{
  constructor(src,o={}){
    this.name=o.name;this.g=new THREE.Group();this.root=cloneRig(src);this.g.add(this.root);this.B={};this.R={};this.mats={};
    this.root.updateMatrixWorld(true);
    this.root.traverse(m=>{if(m.isBone)this.B[m.name]=m;
      if(m.isMesh){const q=m.material=m.material.clone();this.mats[q.name]=q;if(q.name==='skin')this.skin=m;if(q.name==='fit'&&o.fit)q.color.set(o.fit);if(q.name==='hair'&&o.hair)q.color.set(o.hair);if(m.morphTargetInfluences)m.morphTargetInfluences=[0,0,0]}});
    for(const n in this.B){const b=this.B[n];this.R[n]={q:b.quaternion.clone(),s:b.scale.clone(),pos:b.position.clone(),p:b.parent.getWorldQuaternion(new THREE.Quaternion()),w:b.getWorldQuaternion(new THREE.Quaternion())}}
    this.hipY=this.B.root.getWorldPosition(V()).y;this.ankle=this.B.footL.getWorldPosition(V()).y;
    this.t=Math.random()*9;this.next=2;this.cur={};for(const k in STAND)this.cur[k]=[...STAND[k]];this.want=STAND;this.speed=7;this.look=0;this.lookUp=0;this.lookW=null;this.mouth=0;this.smile=.2;this.lid=0;this.shake=0;this.lean=0;this.fx=null;
    this.pose(o.pose||'stand');this.snap();this.g.scale.setScalar(o.h||1.04);this.B.head.scale.multiplyScalar(o.name==='suit'?1.13:1.08);
  }
  pose(p,extra){this.base=p;this.want={...STAND,...(typeof p==='string'?POSE[p]:p),...extra};return this}
  snap(){for(const k in STAND)this.cur[k]=[...this.want[k]];return this}
  at(x,y,z,ry=0){this.g.position.set(x,y,z);this.g.rotation.y=ry;return this}
  turn(n,x,y,z){const r=this.R[n],b=this.B[n];q1.setFromEuler(e1.set(x,y,z,'YXZ'));b.quaternion.copy(r.p).invert().multiply(q1).multiply(r.p).multiply(r.q)}
  // point one bone so its child lands along a world direction
  aim(b,child,dir){b.updateWorldMatrix(true,true);b.getWorldPosition(a4);child.getWorldPosition(a5).sub(a4).normalize();q1.setFromUnitVectors(a5,dir);b.getWorldQuaternion(q2);q1.multiply(q2);b.parent.getWorldQuaternion(q3).invert();b.quaternion.copy(q3.multiply(q1))}
  reach(up,lo,end,to,pole){
    const U=this.B[up],L=this.B[lo],E=this.B[end];U.updateWorldMatrix(true,true);
    const s=U.getWorldPosition(a1),A=L.getWorldPosition(a2).distanceTo(s),l2=E.getWorldPosition(a3).distanceTo(a2);
    const T=this.g.localToWorld(V(...to)),P=this.g.localToWorld(V(...pole)),d=T.clone().sub(s),D=clamp(d.length(),Math.abs(A-l2)+.01,(A+l2)*.999);d.normalize();
    const side=P.sub(s);side.addScaledVector(d,-side.dot(d)).normalize();const x=(A*A-l2*l2+D*D)/(2*D),y=Math.sqrt(Math.max(0,A*A-x*x));
    const knee=s.clone().addScaledVector(d,x).addScaledVector(side,y),tip=s.clone().addScaledVector(d,D);
    this.aim(U,L,knee.clone().sub(s).normalize());L.getWorldPosition(a2);this.aim(L,E,tip.sub(a2).normalize());
  }
  update(dt){
    this.t+=dt;const t=this.t,c=this.cur,k=1-Math.exp(-dt*this.speed);
    for(const n in STAND){const w=this.want[n],q=c[n];for(let i=0;i<q.length;i++)q[i]+=(w[i]-q[i])*k}
    this.fx?.(c,t,dt);
    const B=this.B,j=this.shake,wob=f=>Math.sin(t*f+f)*j,br=Math.sin(t*1.7)*.012;
    B.root.position.copy(this.R.root.pos);const hip=c.hip;
    // hips: the rig's root bone sits in rotated space, so move the whole body under it and bend from the hips
    const by=hip[1]/.93*this.hipY;this.root.position.set(hip[0]+wob(31)*.012,by-this.hipY,hip[2]);
    const b=c.bend,fold=clamp(b[0],-.4,.9),tilt=b[0]-fold;
    this.turn('root',tilt+fold*.35,b[1]*.3,b[2]*.5);
    this.turn('spine04',fold*.22,b[1]*.2,b[2]*.15);this.turn('spine03',fold*.2+br*.5,b[1]*.25,b[2]*.15);this.turn('spine01',fold*.23+br,b[1]*.25,b[2]*.2);
    let ly=this.look,lx=this.lookUp;
    if(this.lookW){const h=B.head.getWorldPosition(a1),l=this.g.worldToLocal(a2.copy(this.lookW)),m=this.g.worldToLocal(h);l.sub(m);ly=clamp(Math.atan2(l.x,l.z)-b[1],-1.15,1.15);lx=clamp(-Math.atan2(l.y,Math.hypot(l.x,l.z))-fold*.7,-.6,.6)}
    this.ly=(this.ly||0)+(ly-(this.ly||0))*Math.min(1,dt*6);this.lx=(this.lx||0)+(lx-(this.lx||0))*Math.min(1,dt*6);
    this.turn('neck01',c.neck[0]*.5+this.lx*.4,(c.neck[1]+this.ly)*.45,c.neck[2]*.5);this.turn('head',c.neck[0]*.5+this.lx*.6+wob(23)*.03,(c.neck[1]+this.ly)*.55+wob(29)*.03,c.neck[2]*.5+wob(37)*.02);
    const sh=c.shrug[0];this.turn('clavicleL',0,0,sh*.38);this.turn('clavicleR',0,0,-sh*.38);
    this.bulge(c.belly[0]);
    this.root.updateMatrixWorld(true);
    const an=this.ankle;
    for(const s of['L','R']){const f=c['f'+s],h=c['h'+s];
      this.reach('upperleg01'+s,'lowerleg01'+s,'foot'+s,[f[0],f[1]+an,f[2]],c['k'+s]);
      this.reach('upperarm01'+s,'lowerarm01'+s,'wrist'+s,[h[0]+wob(27)*.012,h[1]+wob(33)*.012,h[2]],c['e'+s]);
      // feet stay flat
      const F=B['foot'+s];F.parent.getWorldQuaternion(q3).invert();this.g.getWorldQuaternion(q2);q1.setFromEuler(e1.set(c.toe[0]+Math.max(0,f[1]-.02)*(f[1]<.3?1.6:0),s==='L'?.16:-.16,0,'YXZ'));F.quaternion.copy(q3).multiply(q2).multiply(q1).multiply(this.R['foot'+s].w)}
    // face
    if(t>this.next+.17)this.next=t+1.2+Math.random()*3.6;const bl=t>this.next?Math.sin(Math.PI*(t-this.next)/.17):0,f=this.skin?.morphTargetInfluences;
    if(f){const m=Math.min(1,dt*12);f[0]=Math.max(bl,this.lid);f[1]+=(this.smile-f[1])*m;f[2]+=(this.mouth-f[2])*m}
  }
  // swell the shirt over the stomach, in the shader so it stays smooth
  bulge(v){if(!this.belly){if(!v)return;const q=this.mats.fit;this.belly={value:0};const c={value:new THREE.Vector4(0,this.hipY+.13,.05,.16)};
      q.onBeforeCompile=s=>{s.uniforms.uB=this.belly;s.uniforms.uC=c;s.vertexShader='uniform float uB;uniform vec4 uC;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n{vec3 d=position-uC.xyz;float w=exp(-dot(d,d)/(uC.w*uC.w));transformed+=normalize(d+vec3(0.,0.,.10))*w*uB*.23;}')};
      q.customProgramCacheKey=()=>'belly';q.needsUpdate=true}
    this.belly.value=v}
}
