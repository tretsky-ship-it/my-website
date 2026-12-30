// The picture: a real-time 3D street. Game rules live in game.js and know nothing about this file.
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {EXRLoader} from 'three/addons/loaders/EXRLoader.js';
import {mergeGeometries,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
const V=(x,y,z)=>new THREE.Vector3(x,y,z),R=Math.random,TAU=Math.PI*2,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),pick=a=>a[R()*a.length|0];
const GRIP=.02;
export const XS=1.65,ZS=.86;                       // game units to metres
const LEFT=-2.1,CURB=1.95,FAR=13.4,DROP=-.15;
const small=Math.min(innerWidth,innerHeight)<560;

{const k='shadowmap_pars_fragment',c=THREE.ShaderChunk;c.opaque_fragment='if(!(dot(outgoingLight,vec3(1.))<1e4))outgoingLight=vec3(0.);\n'+c.opaque_fragment;c[k]=c[k].replace('float getShadow(',`float softSun(sampler2D m,vec3 c,vec3 dx,vec3 dy){
    float det=dx.x*dy.y-dx.y*dy.x;vec2 g=abs(det)<1e-12?vec2(0.):vec2(dy.y*dx.z-dx.y*dy.z,dx.x*dy.z-dy.x*dx.z)/det;g=clamp(g,-6.,6.);
    float a=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832,n=0.,z=0.;
    for(int i=0;i<8;i++){float r=sqrt((float(i)+.5)/8.)*.009,t=a+float(i)*2.39996;vec2 o=vec2(cos(t),sin(t))*r;float d=unpackRGBAToDepth(texture2D(m,c.xy+o)),q=c.z+min(0.,dot(g,o))-.0006;if(d<q){n+=1.;z+=d;}}
    if(n<.5)return 1.;float p=clamp((c.z-z/n)*.16,.00035,.009),s=0.;
    for(int i=0;i<18;i++){float r=sqrt((float(i)+.5)/18.)*p,t=a+float(i)*2.39996;vec2 o=vec2(cos(t),sin(t))*r;s+=step(c.z+min(0.,dot(g,o))-.0003,unpackRGBAToDepth(texture2D(m,c.xy+o)));}
    return s/18.;}
  float getShadow(`).replace('shadowCoord.z += shadowBias;','shadowCoord.z += shadowBias;vec3 sdx=dFdx(shadowCoord.xyz),sdy=dFdy(shadowCoord.xyz);').replace('if ( frustumTest ) {','if(frustumTest&&shadowRadius>2.5){vec2 e=smoothstep(vec2(.5),vec2(.44),abs(shadowCoord.xy-.5));shadow=mix(1.,softSun(shadowMap,shadowCoord.xyz,sdx,sdy),e.x*e.y);}else if ( frustumTest ) {')}
export async function createWorld(canvas,progress,hear=()=>{},wish=null){
  // 2 = everything, 1 = no mirrored street and cheaper shadows, 0 = bare minimum. It steps down by itself if the machine struggles
  let qual=wish??(small?1:2);const U={mir:{value:null},tm:{value:new THREE.Matrix4()},hi:{value:0},sw:{value:V(0,0,0)},af:{value:V(0,0,0)}};
  let booting=true;
  const gl=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'});
  gl.shadowMap.enabled=true;gl.shadowMap.type=THREE.PCFSoftShadowMap;gl.toneMapping=THREE.NoToneMapping;
  const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(50,1,.1,400);
  const HAZE=new THREE.Color(1.0,.70,.47).multiplyScalar(.80);scene.fog=new THREE.FogExp2(HAZE,.0125);

  /* ---- files, with real byte progress ---- */
  {const p=progress;progress=v=>{if(booting)p(v)}}
  const files=['man.json','props.json','sunrise.json','motion.json','car_sedan.json','car_suv.json','car_van.json','animals.json','car_sedan_lo.json','car_suv_lo.json','car_van_lo.json','hazards.json'],ROOMS=['liquor','food','laundry','tavern','barber','records'],tex=['walk.webp','walk_r.webp','walk_n.webp','road.webp','road_n.webp','shutter.jpg','shutter_n.jpg',...ROOMS.map(k=>`room_${k}.webp`),'leather_n.jpg','brick-red.webp','brick-red_n.webp','brick-white.webp','brick-white_n.webp','concrete.webp','concrete_n.webp'];
  const TOTAL=10523150;let got=0;
  const grab=async n=>{const r=await fetch('a/'+n);if(!r.ok)throw Error(n+' '+r.status);if(!r.body){const b=await r.arrayBuffer();progress((got+=b.byteLength)/TOTAL);return b}
    const rd=r.body.getReader(),c=[];let s=0;for(;;){const{done,value}=await rd.read();if(done)break;c.push(value);s+=value.length;progress((got+=value.length)/TOTAL)}
    const o=new Uint8Array(s);let k=0;for(const x of c){o.set(x,k);k+=x.length}return o.buffer};
  // models travel as glTF JSON plus ordinary image files, so every visitor's browser can load them
  const bytes=b=>{const t=atob(b),o=new Uint8Array(t.length);for(let i=0;i<t.length;i++)o[i]=t.charCodeAt(i);return o},pics={};
  const pic=u=>pics[u]??=(async()=>{const b=await grab(u);return URL.createObjectURL(new Blob([b],{type:'image/'+u.split('.').pop().replace('jpg','jpeg')}))})();
  const model=async buf=>{const g=JSON.parse(new TextDecoder().decode(buf)),bin=bytes(g.buffers[0].uri.split(',')[1]);delete g.buffers[0].uri;
    await Promise.all((g.images||[]).map(async m=>{m.uri=await pic(m.uri)}));
    const pad=(a,f)=>{const o=new Uint8Array(Math.ceil(a.length/4)*4).fill(f);o.set(a);return o},js=pad(new TextEncoder().encode(JSON.stringify(g)),32),bb=pad(bin,0),o=new Uint8Array(28+js.length+bb.length),d=new DataView(o.buffer);
    [0x46546C67,2,o.length,js.length,0x4E4F534A].forEach((v,i)=>d.setUint32(i*4,v,true));o.set(js,20);d.setUint32(20+js.length,bb.length,true);d.setUint32(24+js.length,0x004E4942,true);o.set(bb,28+js.length);return gltf.parseAsync(o.buffer,'')};
  const aniso=Math.min(8,gl.capabilities.getMaxAnisotropy()),T={};
  const loadTex=async n=>{const b=await createImageBitmap(new Blob([await grab(n)]),{imageOrientation:'flipY',colorSpaceConversion:'none'}),t=new THREE.Texture(b);t.flipY=false;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=aniso;if(!/_[nr]\./.test(n))t.colorSpace=THREE.SRGBColorSpace;t.needsUpdate=true;T[n.split('.')[0]]=t};
  const [bufs]=await Promise.all([Promise.all(files.map(grab)),...tex.map(loadTex)]);
  const gltf=new GLTFLoader().register(p=>{p.textureLoader=new THREE.TextureLoader(p.options.manager);return{name:'plain-images'}}),man=await model(bufs[0]),props=await model(bufs[1]),carsG={},animals=await model(bufs[7]),HZ=(await model(bufs[11])).scene;for(const[i,k]of['sedan','suv','van'].entries()){carsG[k]=(await model(bufs[4+i])).scene;carsG[k+'_lo']=(await model(bufs[8+i])).scene}
  let stock;{ const d=new EXRLoader().parse(bytes(JSON.parse(new TextDecoder().decode(bufs[2])).base64).buffer);{const a=d.data,h=a instanceof Uint16Array,F=THREE.DataUtils;for(let i=0;i<a.length;i+=4){const v=[0,1,2].map(k=>h?F.fromHalfFloat(a[i+k]):a[i+k]),l=v[0]*.3+v[1]*.59+v[2]*.11;for(let k=0;k<3;k++){const x=l+(v[k]-l)*.45;a[i+k]=h?F.toHalfFloat(Math.min(x,6e4)):x}}}const t=new THREE.DataTexture(d.data,d.width,d.height,d.format,d.type);t.mapping=THREE.EquirectangularReflectionMapping;t.minFilter=t.magFilter=THREE.LinearFilter;t.needsUpdate=true;
    const pm=new THREE.PMREMGenerator(gl);scene.environment=stock=pm.fromEquirectangular(t).texture;scene.environmentIntensity=.8;pm.dispose();t.dispose(); }

  /* ---- light: low sun at the far end of the street ---- */
  const SUN=V(.30,.235,-1).normalize();
  const sun=new THREE.DirectionalLight(new THREE.Color(1,.70,.42),5.6);sun.castShadow=true;const sm=qual>1?3072:small?1536:2048;sun.shadow.mapSize.set(sm,sm);Object.assign(sun.shadow.camera,{left:-9,right:9,top:9,bottom:-9,near:1,far:60});sun.shadow.bias=-.0012;sun.shadow.normalBias=.05;sun.shadow.radius=3;scene.add(sun,sun.target);
  scene.add(new THREE.HemisphereLight(new THREE.Color(.74,.84,.95),new THREE.Color(.50,.42,.34),.42));
  const sky=new THREE.Mesh(new THREE.SphereGeometry(300,32,16),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:{s:{value:SUN},h:{value:HAZE}},
    vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 d;uniform vec3 s,h;
      float H(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}float N(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(H(i),H(i+vec2(1,0)),f.x),mix(H(i+vec2(0,1)),H(i+1.),f.x),f.y);}
      float F(vec2 p){float a=.5,r=0.;for(int i=0;i<5;i++){r+=a*N(p);p=p*2.03+7.;a*=.5;}return r;}
      void main(){vec3 n=normalize(d);float y=max(n.y,0.),k=max(dot(n,s),0.);
      vec3 c=mix(h,vec3(.56,.52,.56),smoothstep(.0,.28,y));c=mix(c,vec3(.16,.25,.46),smoothstep(.18,.75,y));
      vec2 q=n.xz/(n.y+.12);float cl=smoothstep(.5,.78,F(q*vec2(.8,2.2)));vec3 cc=mix(vec3(.42,.32,.40),vec3(1.7,.72,.36),pow(k,5.));c=mix(c,cc,cl*.75*smoothstep(.02,.2,y));
      c+=vec3(1.5,.75,.3)*pow(k,14.)*.55+vec3(9.,6.2,3.4)*smoothstep(.99935,.9997,k)+vec3(2.2,1.2,.5)*pow(k,220.);gl_FragColor=vec4(c,1.);}`}));sky.frustumCulled=false;scene.add(sky);

  /* ---- materials ---- */
  let keyN=0;const also=(q,f)=>{const o=q.onBeforeCompile,k='x'+keyN++;q.onBeforeCompile=(c,g)=>{o.call(q,c,g);f(c)};q.customProgramCacheKey=()=>k;return q};
  const objPos=c=>{if(!/varying vec3 vO;/.test(c.vertexShader)){c.vertexShader=c.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>','#include <begin_vertex>\nvO=position;');c.fragmentShader=c.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vO;')}if(!/float n3\(/.test(c.fragmentShader))c.fragmentShader=c.fragmentShader.replace('varying vec3 vO;','varying vec3 vO;'+NOISE)};
  // fine relief from a height formula in metres, faded out where pixels are too coarse to hold it
  const relief=(q,h,fine=.004,extra='')=>also(q,c=>{objPos(c);c.fragmentShader=c.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      {float px=length(fwidth(vO)),kf=1.-smoothstep(${(fine*.5).toFixed(5)},${(fine*1.6).toFixed(5)},px);if(kf>0.){float h=(${h})*kf;vec3 vp=-vViewPosition,sx=dFdx(vp),sy=dFdy(vp),r1=cross(sy,normal),r2=cross(normal,sx);float dt=dot(sx,r1);vec3 gg=sign(dt)*(dFdx(h)*r1+dFdy(h)*r2);normal=normalize((abs(dt)+1e-12)*normal-gg);}}`);if(extra)c.fragmentShader=c.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+extra)});
  // cloth and hair that lag behind the body
  const sway=(q,expr)=>also(q,c=>{c.uniforms.sw=U.sw;c.vertexShader=c.vertexShader.replace('#include <common>','#include <common>\nuniform vec3 sw;').replace('#include <morphtarget_vertex>',`#include <morphtarget_vertex>\n{${expr}}`)});
  const std=o=>new THREE.MeshStandardMaterial(o),nv=k=>new THREE.Vector2(k,k);
  const M={
    walk:std({map:T.walk,roughnessMap:T.walk_r,normalMap:T.walk_n,normalScale:nv(.9),color:0xf4ece2,envMapIntensity:1.5}),
    road:std({map:T.road,normalMap:T.road_n,normalScale:nv(.45),roughness:.78,color:0xffffff,envMapIntensity:1.2}),
    curb:std({map:T.concrete,normalMap:T.concrete_n,roughness:.8,color:0xcfc8bf}),stone:std({map:T.concrete,normalMap:T.concrete_n,roughness:.85,color:0xd8c9b4}),
    red:std({map:T['brick-red'],normalMap:T['brick-red_n'],roughness:.9,color:0xffffff}),dark:std({map:T['brick-red'],normalMap:T['brick-red_n'],roughness:.9,color:0xa08c84}),
    pale:std({map:T['brick-white'],normalMap:T['brick-white_n'],roughness:.88,color:0xffffff}),tan:std({map:T['brick-white'],normalMap:T['brick-white_n'],roughness:.88,color:0xd9a878}),
    frame:std({color:0x2a2623,roughness:.55}),white:std({color:0xb9b1a4,roughness:.6}),iron:std({color:0x15161a,roughness:.5,metalness:.55}),
    glass:std({color:0x0c1015,roughness:.06,metalness:.0,envMapIntensity:2.2}),lit:std({color:0x2a1608,emissive:0xffa24d,emissiveIntensity:.85,roughness:.3}),
    shutter:std({map:T.shutter,normalMap:T.shutter_n,normalScale:nv(1.4),roughness:.5,metalness:.35}),
    paint:std({color:0xe9e2d0,roughness:.75,transparent:true,opacity:.72,polygonOffset:true,polygonOffsetFactor:-2}),yellow:std({color:0xd9a32a,roughness:.75,transparent:true,opacity:.7,polygonOffset:true,polygonOffsetFactor:-2}),
    bag:std({color:0x0d0d10,roughness:.3})};
  T.concrete.repeat.set(1,1);
  // grime: walls darken towards the pavement, and slow noise breaks up every repeat
  const world=(q,frag,rough='')=>{q.onBeforeCompile=c=>{c.vertexShader=c.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>','#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');c.fragmentShader=c.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vW;'+NOISE).replace('#include <color_fragment>','#include <color_fragment>\n'+frag).replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n'+rough)};q.customProgramCacheKey=()=>'w'+frag.length+rough.length;return q};
  // rain that hasn't dried: damp patches, then standing water that mirrors the street
  const wet=(q,mask)=>also(q,c=>{Object.assign(c.uniforms,{mir:U.mir,tm:U.tm,hi:U.hi});c.fragmentShader=c.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D mir;uniform mat4 tm;uniform float hi;float pud,dmp;')
    .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>\n{${mask}}diffuseColor.rgb*=mix(1.,.50,dmp);roughnessFactor=mix(mix(roughnessFactor,.36,dmp*.8),.035,pud);`)
    .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=normalize(mix(normal,nonPerturbedNormal,max(pud*.985,dmp*.35)));')
    .replace('#include <opaque_fragment>',`{float w=max(pud,dmp*.42)*hi;if(w>.004){vec3 v=normalize(cameraPosition-vW);float F=.035+.965*pow(1.-clamp(v.y,0.,1.),4.2);vec4 u=tm*vec4(vW,1.);vec3 nw=inverseTransformDirection(normal,viewMatrix);vec2 p=u.xy/u.w+nw.xz*mix(.05,.02,pud)*1.;
      vec3 m=vec3(0.);float l=mix(4.6,.6,pud),jt=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));for(int i=0;i<4;i++)m+=min(textureLod(mir,p+vec2(0.,(float(i)-2.+jt)*.016*(1.-pud)),l).rgb,vec3(3.));m*=.25;outgoingLight=mix(outgoingLight-reflectedLight.indirectSpecular*w,m,F*w)+m*.02*pud*hi;}}
      #include <opaque_fragment>`)});
  for(const k of['red','dark','pale','tan','stone','shutter'])world(M[k],`{float a=n3(vW*vec3(.7,.35,.7)),b=n3(vW*vec3(2.6,.5,2.6)+9.);diffuseColor.rgb*=mix(.78,1.12,a)*mix(1.,.80,smoothstep(.45,.85,b));diffuseColor.rgb*=mix(vec3(.50,.46,.43),vec3(1.),smoothstep(-.1,1.1,vW.y+b*.7-.25));}`);
  world(M.walk,`{float a=n3(vW*vec3(.45,1.,.45)),b=n3(vW*1.7+4.),g=n3(floor(vW*7.)*1.31+2.);vec2 gc=fract(vW.xz*7.)-.5;diffuseColor.rgb*=mix(.74,1.14,a)*mix(1.06,.84,b);diffuseColor.rgb*=1.-.5*step(.83,g)*smoothstep(.22,.17,length(gc+vec2(n3(vW*31.),n3(vW*27.+3.))*.2-.1));diffuseColor.rgb*=mix(.62,1.,smoothstep(-2.12,-1.55,vW.x+b*.25));}`,'roughnessFactor=clamp(roughnessFactor*mix(.62,1.12,smoothstep(.30,.62,n3(vW*vec3(.45,1.,.45)))),.08,1.);');
  world(M.road,`{float a=n3(vW*vec3(.35,1.,.12)),o=exp(-pow((vW.x-5.)*1.5,2.))+exp(-pow((vW.x-7.4)*1.5,2.));diffuseColor.rgb*=mix(.72,1.15,a)*(1.-.24*o)*mix(1.,.86,n3(vW*2.));}`,'roughnessFactor*=mix(.62,1.05,n3(vW*vec3(.5,1.,.2)));');
  wet(M.walk,`float a=n3(vW*vec3(.62,1.,.40)+3.)*.68+n3(vW*vec3(2.3,1.,1.7)+8.)*.32;float e=smoothstep(1.2,1.75,vW.x)*.05;pud=smoothstep(.615,.645,a+e);dmp=smoothstep(.50,.625,a+e);`);
  wet(M.road,`float a=n3(vW*vec3(.42,1.,.24)+11.)*.7+n3(vW*vec3(1.9,1.,1.2))*.3;float g=smoothstep(3.0,1.95,vW.x)*.20+smoothstep(9.2,10.3,vW.x)*.2;pud=smoothstep(.62,.66,a+g);dmp=smoothstep(.44,.62,a+g);`);
  also(M.stone,c=>{c.fragmentShader=c.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n{float st=n3(vW*vec3(3.1,.22,3.1)+2.);diffuseColor.rgb*=mix(1.,.66,smoothstep(.58,.80,st)*smoothstep(3.6,.2,vW.y));}')});
  relief(M.bag,'.010*abs(n3(vO*vec3(7.,3.,7.))-.5)+.0035*abs(n3(vO*vec3(21.,8.,21.)+3.)-.5)',.03);
  // shop windows look into a real box of a room, so it shifts as you walk past
  const shops={};for(const k of ROOMS){const t=T['room_'+k];t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping;const q=std({color:0x050506,roughness:.05,emissive:0xffffff,emissiveIntensity:1,envMapIntensity:.32});shops[k]=q;M['shop_'+k]=q;
    q.onBeforeCompile=c=>{c.uniforms.rm={value:t};c.vertexShader=c.vertexShader.replace('#include <common>','#include <common>\nattribute float wide;varying vec3 vW;varying vec2 vR;varying float vD,vS;').replace('#include <begin_vertex>','#include <begin_vertex>\nvW=position;vR=uv;vD=wide;vS=sign(normal.x);');
      c.fragmentShader=c.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D rm;varying vec3 vW;varying vec2 vR;varying float vD,vS;').replace('#include <emissivemap_fragment>',`{vec3 e=vW-cameraPosition;vec3 d=normalize(vec3(-e.z*vS*5.2/vD,max(1e-3,-e.x*vS)*3.2,e.y));vec3 p=vec3(fract(vR.x)*5.2-2.6,0.,.32+vR.y*2.2);
        float a=3.4/d.y,b=((d.x>0.?2.6:-2.6)-p.x)/(abs(d.x)<1e-4?(d.x>0.?1e-4:-1e-4):d.x),g=((d.z>0.?2.88:.01)-p.z)/(abs(d.z)<1e-4?(d.z>0.?1e-4:-1e-4):d.z);vec3 h=p+d*min(a,min(b,g));float k=4.2/(h.y+4.2);vec2 u=vec2(h.x*k/5.122+.5,(1.5+(h.z-1.5)*k-1.36)/2.701+.5);
        vec3 i=textureLod(rm,clamp(u,.004,.996),clamp(log2(length(e)*.16),0.,4.)).rgb;totalEmissiveRadiance=pow(i,vec3(1.2))*mix(.95,1.35,h.y/3.4)*mix(.35,1.,smoothstep(0.,.10,vR.y))*.78;}`)}}
  for(const[k,c]of Object.entries({aw0:0x7c1a18,aw1:0x16463c,aw2:0x23324f,aw3:0x8a6a3a}))M[k]=std({color:c,roughness:.92,side:THREE.DoubleSide});

  /* ---- props out of Blender ---- */
  const P={};for(const o of[...props.scene.children])P[o.name]=o;
  const each=(o,f)=>o.traverse(m=>{if(m.isMesh)f(m)});
  each(props.scene,m=>{m.castShadow=m.receiveShadow=true;const q=m.material;if(q.name==='poop'){q.normalMap=T.leather_n;q.color.setRGB(.125,.056,.021);q.roughness=.55;q.envMapIntensity=1.;q.normalMap=null;lump(m.geometry);relief(q,'(.0050*n3(vO*5.)+.0022*n3(vO*vec3(9.,17.,9.)+4.))',.05,'{float a=n3(vO*5.),b=n3(vO*47.+9.);diffuseColor.rgb*=mix(.70,1.25,a);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.27,.11),smoothstep(.80,.88,b)*.12);}')}if(q.name==='lampglass')q.emissiveIntensity=3;});
  const shiny=[M.glass,M.lit,...Object.values(shops)];
  // cars: one set of materials, dust baked in low down
  const CM={},dusty=q=>{q.onBeforeCompile=c=>{c.vertexShader=c.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>','#include <begin_vertex>\nvO=position;');c.fragmentShader=c.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vO;float du;'+NOISE).replace('#include <color_fragment>','#include <color_fragment>\ndu=clamp((1.-smoothstep(.18,.85,vO.y+.25*n3(vO*3.)))*.62+.16*n3(vO*vec3(2.,5.,2.)+7.),0.,.8);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.165,.13),du);').replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.85,du);').replace('#include <clearcoat_normal_fragment_begin>','#include <clearcoat_normal_fragment_begin>')};return q};
  {const c=(o,d)=>{const q=new THREE.MeshPhysicalMaterial(o);return d?dusty(q):q};
   CM.paint=c({color:0xffffff,roughness:.34,metalness:.25,clearcoat:.75,clearcoatRoughness:.08,envMapIntensity:1.05},1);CM.carglass=c({color:0x06080a,roughness:.04,envMapIntensity:1.5});CM.trim=c({color:0x0c0c0d,roughness:.55},1);CM.chrome=c({color:0xc4c6c8,roughness:.22,metalness:1,envMapIntensity:1.15},1);CM.tyre=c({color:0x101010,roughness:.9},1);
   CM.tail=c({color:0x5a0604,roughness:.12,emissive:0xff1408,emissiveIntensity:.30,envMapIntensity:1.2});CM.head=c({color:0xb9bec2,roughness:.08,emissive:0xffffff,emissiveIntensity:.05,envMapIntensity:1.4});CM.plate=c({color:0xc9c6b8,roughness:.5});CM.gap=c({color:0x010101,roughness:1});CM.tailOn=c({color:0x7a0804,roughness:.12,emissive:0xff1a0a,emissiveIntensity:2.1});
   shiny.push(CM.paint,CM.carglass,CM.chrome,CM.tail,CM.head,CM.tailOn)}
  const CAR={};for(const[k,g]of Object.entries(carsG)){g.updateMatrixWorld(true);CAR[k]=[];each(g,m=>{const q=m.geometry.clone().applyMatrix4(m.matrixWorld);for(const a of Object.keys(q.attributes))if(!/position|normal/.test(a))q.deleteAttribute(a);q.translate(0,0,2.3);CAR[k].push([m.material.name,q])})}
  const COL=[0x5c1012,0x16283c,0x8f9296,0x17181b,0x2e3d33,0xb4b2ac,0x1c3d68,0x54575c,0x0f1012,0xc9c7c1];
  const blobT=(()=>{const k=document.createElement('canvas');k.width=k.height=64;const g=k.getContext('2d'),q=g.createImageData(64,64);for(let y=0;y<64;y++)for(let x=0;x<64;x++){const a=Math.max(0,1-Math.max(0,(Math.abs(x-31.5)-14)/17.5)),b=Math.max(0,1-Math.max(0,(Math.abs(y-31.5)-14)/17.5)),i=(y*64+x)*4;q.data[i+3]=255*Math.min(1,a*a*(3-2*a)*b*b*(3-2*b))}g.putImageData(q,0,0);return new THREE.CanvasTexture(k)})();
  const blobM=new THREE.MeshBasicMaterial({map:blobT,color:0,transparent:true,opacity:.72,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3}),blobG=new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2);
  const blob=(w,d,o=.6)=>{const m=new THREE.Mesh(blobG,o===.72?blobM:Object.assign(blobM.clone(),{opacity:o}));m.scale.set(w,1,d);m.position.y=.006;m.renderOrder=1;return m};
  // knock the swirl out of true: nothing on a sidewalk is that neat
  function lump(g){const p=g.attributes.position,f=new Float32Array(p.count*3);g.computeBoundingBox();const h=g.boundingBox.max.y||1;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=y/h,n=1+.055*Math.sin(x*3.3+y*2.6)*Math.cos(z*2.9-y*2.2)+.02*Math.sin(x*7+z*6+y*8);f[i*3]=x*n+.16*k*k*h*Math.sin(h*9);f[i*3+1]=y*(.88+.05*Math.sin(x*3+z*2))*(k>.8?1-(k-.8)*.6:1);f[i*3+2]=z*n+.12*k*k*h}g.setAttribute('position',new THREE.BufferAttribute(f,3));g.computeVertexNormals()}
  function bumpUV(g){const p=g.attributes.position,u=new Float32Array(p.count*2);for(let i=0;i<p.count;i++){u[i*2]=(p.getX(i)+p.getY(i)*.6)*.9;u[i*2+1]=(p.getZ(i)+p.getY(i)*.7)*.9}g.setAttribute('uv',new THREE.BufferAttribute(u,2))}

  /* ---- the block ---- */
  let block=null,blockLen=100;const box=(w,h,d,x,y,z,s)=>{const g=new THREE.BoxGeometry(w,h,d);if(s)uvBox(g,w,h,d,s);return g.translate(x,y,z)};
  function uvBox(g,w,h,d,s){const u=g.attributes.uv,n=g.attributes.normal;for(let i=0;i<u.count;i++){const ax=Math.abs(n.getX(i))>.5,ay=Math.abs(n.getY(i))>.5;u.setXY(i,u.getX(i)*(ax?d:w)*s,u.getY(i)*(ay?d:h)*s)}}
  const plane=(w,d,x,y,z,su,sv)=>{const g=new THREE.PlaneGeometry(w,d).rotateX(-Math.PI/2).translate(x,y,z),u=g.attributes.uv;if(su)for(let i=0;i<u.count;i++)u.setXY(i,u.getX(i)*su,u.getY(i)*sv);return g};
  function sign(txt,c){const k=document.createElement('canvas');k.width=512;k.height=96;const g=k.getContext('2d');g.fillStyle=c;g.fillRect(0,0,512,96);g.strokeStyle='#e8d9b855';g.lineWidth=3;g.strokeRect(8,8,496,80);g.fillStyle='#f0e2c0';g.font='600 56px "Barlow Condensed","Arial Narrow",sans-serif';g.textAlign='center';g.textBaseline='middle';try{g.letterSpacing='6px'}catch{}g.fillText(txt,256,52);for(let i=0;i<900;i++){g.fillStyle=`rgba(0,0,0,${R()*.16})`;g.fillRect(R()*512,R()*96,R()*7,1+R()*2)}const t=new THREE.CanvasTexture(k);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=aniso;return t}
  function build(L){
    if(block){scene.remove(block);block.traverse(o=>{if(o.userData.inst)o.dispose();if(o.userData.own){o.geometry.dispose();if(o.userData.mat){o.material.map?.dispose();o.material.dispose()}}})}
    block=new THREE.Group();scene.add(block);const B={},add=(k,g)=>(B[k]??=[]).push(g),E=L*ZS,GAP=8,TO=E+75;
    // ground
    const decoL={};function deco(k,i,w,h,x,y,z,s,rz=0){const g=new THREE.PlaneGeometry(w,h),u=g.attributes.uv,n=k==='tag'?6:8;for(let j=0;j<4;j++)u.setX(j,(u.getX(j)+i)/n);g.rotateZ(rz||(R()-.5)*.12);g.rotateY(s<0?Math.PI/2:-Math.PI/2).translate(x,y,z);add(k,g)}
    const strip=(a,b)=>{const n=b-a,z=-(a+b)/2;add('walk',plane(CURB-LEFT-.18,n,(LEFT+CURB-.18)/2,0,z,1,n/7.4));add('curb',box(.18,.32,n,CURB-.09,-.16+.005,z,.7));add('walk',plane(3.1,n,FAR-1.55,0,z,1,n/7.4));add('curb',box(.18,.32,n,FAR-3.1-.09,-.155,z,.7))};
    strip(-12,E);strip(E+GAP,TO);add('road',plane(FAR-CURB+3,TO+12,(FAR+CURB)/2,DROP,-(TO-12)/2,3.4,(TO+12)/4));add('road',plane(120,GAP+.4,-30,DROP+.004,-(E+GAP/2),30,2));
    for(let i=0;i<8;i++)add('paint',plane(.34,GAP-3.2,LEFT+.3+i*.56,DROP+.012,-(E+GAP/2)));
    for(let z=0;z<TO;z+=6)if(z<E-3||z>E+GAP)if(z%12===0)add('paint',plane(.12,3,6.15,DROP+.012,-z-1.5));
    // buildings
    const names={LIQUOR:'liquor','WINE & SPIRITS':'liquor',PIZZA:'food',DONUTS:'food',BAGELS:'food',DELI:'food',LAUNDROMAT:'laundry','WASH & FOLD':'laundry',TAVERN:'tavern','THE RAIL':'tavern',BARBER:'barber','HAIR':'barber',RECORDS:'records','VINYL':'records'};let lastN='';const parked=[];let last='';
    for(const s of[-1,1]){let z=-9;const F=s<0?LEFT:FAR;while(z<TO){
      if(z>E-.4&&z<E+GAP){z=E+GAP;continue}
      let w=5.4+R()*4.6;if(z<E&&z+w>E-2.5)w=E-z;const fl=2+(R()*4|0)+(s>0?1:0),G=3.6,fh=3.05,h=G+fl*fh+.7;let k;do k=pick(['red','dark','pale','tan']);while(k===last);last=k;
      const c=-(z+w/2),X=d=>F+s*d,put=(m,bw,bh,bd,out,y,zz,sc)=>add(m,box(bw,bh,bd,X(-out),y,zz,sc));   // out: towards the street
      add(k,box(9,h-G,w,X(4.5),G+(h-G)/2,c,/red|dark/.test(k)?.9:.55));add('stone',box(9,G,w-.02,X(4.52),G/2,c,.6));
      put('stone',.34,.30,w,.05,h-.1,c,.6);put('stone',.20,.22,w,.02,h-.42,c,.6);for(let a=z+.3;a<z+w-.1;a+=.55)put('stone',.24,.2,.16,.07,h-.62,-a);
      put('stone',.16,.26,w,.04,G+.08,c,.6);
      // windows above
      const n=Math.max(2,Math.round(w/1.75)),q=w/n;for(let f=0;f<fl;f++)for(let i=0;i<n;i++){const zz=-(z+q*(i+.5)),y=G+.75+f*fh+.85,ww=.98,hh=1.7,lit=R()<.16;
        put(lit?'lit':'glass',.04,hh,ww,-.005,y,zz);if(!lit){const v=R();if(v<.38){const d=hh*(.18+R()*.55);put('blind',.05,d,ww-.06,-.004,y+hh/2-d/2,zz)}else if(v<.58)for(const e of[-1,1]){const d=ww*(.16+R()*.16);put(R()<.5?'blind':'drape',.05,hh,d,-.004,y,zz+e*(ww/2-d/2))}}
        if(R()<.17){put('ac',.52,.42,.62,.20,y-hh/2+.24,zz);put('iron',.02,.32,.52,.465,y-hh/2+.24,zz);put('iron',.4,.03,.05,.2,y-hh/2-.02,zz-.2);put('iron',.4,.03,.05,.2,y-hh/2-.02,zz+.2)}const fr=k==='red'||k==='dark'?'white':'frame';
        for(const e of[-1,1]){put(fr,.12,hh+.1,.075,.02,y,zz+e*ww/2);put(fr,.12,.075,ww,.02,y+e*hh/2,zz)}put(fr,.09,.06,ww,.015,y+.02,zz);put('stone',.26,.12,ww+.3,.06,y-hh/2-.1,zz,.6);put('stone',.14,.24,ww+.24,.02,y+hh/2+.15,zz,.6)}
      // shopfront
      const m=.35,sw=w-2*m-1.15,sz=-(z+m+sw/2),shut=R()<.26;let nm;do nm=pick(Object.keys(names));while(names[nm]===lastN);lastN=names[nm];
      if(shut){put('shutter',.08,2.35,sw,-.02,1.42,sz);put('iron',.22,.26,sw+.1,.03,2.68,sz)}
      else{const sh='shop_'+names[nm],k=sw>6.6?2:1,g=mergeGeometries(Array.from({length:k},(_,i)=>new THREE.PlaneGeometry(sw/k,2.05).translate((i-(k-1)/2)*sw/k,0,0)));{const u=g.attributes.uv;for(let i=0;i<u.count;i++)u.setX(i,.0005+u.getX(i)*.999);g.setAttribute('wide',new THREE.BufferAttribute(new Float32Array(u.count).fill(sw/k),1))}g.rotateY(s<0?Math.PI/2:-Math.PI/2).translate(X(-.03),1.62,sz);add(sh,g);put('frame',.14,.09,sw,.04,.58,sz);put('frame',.14,.09,sw,.04,2.66,sz);for(let a=0,m=Math.max(1,Math.round(sw/1.6));a<=m;a++)put('frame',.12,2.1,.07,.04,1.62,sz+sw/2-a*sw/m);put('stone',.14,.55,sw,.02,.27,sz,.6)}
      if(shut)deco('tag',R()*6|0,Math.min(sw*.8,2.6),1.15,X(-.075),1.35+R()*.3,sz+(R()-.5)*.4,s);
      {const pz=-(z+w-.13);add('pipe',new THREE.CylinderGeometry(.045,.045,h-.6,8,1,true).translate(X(-.09),(h-.6)/2+.12,pz));for(let y=1.2;y<h-1;y+=2.4)add('pipe',new THREE.CylinderGeometry(.058,.058,.07,8).translate(X(-.09),y,pz))}
      if(R()<.75)for(let i=0,n=1+R()*3|0,y=1.45+R()*.3;i<n;i++)deco('bill',R()*8|0,.17,.24,X(-.018),y+(R()-.5)*.1,-(z+.17)+(i-(n-1)/2)*.02,s);
      const dz=-(z+w-m-.52);put('frame',.1,2.5,.96,-.03,1.27,dz);put('glass',.12,1.5,.62,-.01,1.55,dz);put('iron',.16,.5,.05,.05,1.2,dz-.36);put('stone',.3,.1,1.1,.12,.05,dz,.6);
      const aw=!shut&&R()<.7;
      if(aw){const g=new THREE.PlaneGeometry(sw+.2,1.25,Math.round(sw*4),1),p=g.attributes.position;for(let i=0;i<p.count;i++)p.setZ(i,p.getY(i)<0?.02*Math.sin(p.getX(i)*9):0);g.computeVertexNormals();g.rotateX(-.98);g.translate(0,2.86,.5);g.rotateY(s<0?Math.PI/2:-Math.PI/2).translate(X(0),0,sz);const mt='aw'+(R()*4|0);add(mt,g);const v=new THREE.PlaneGeometry(sw+.2,.22).translate(0,2.40,1.03).rotateY(s<0?Math.PI/2:-Math.PI/2).translate(X(0),0,sz);add(mt,v)}
      {const t=new THREE.MeshStandardMaterial({map:sign(nm,pick(['#2a0f0e','#0f2a24','#141c30','#2c2415','#1a1a1c'])),roughness:.6}),o=new THREE.Mesh(new THREE.PlaneGeometry(Math.min(sw,3.7),.62),t);o.rotation.y=s<0?Math.PI/2:-Math.PI/2;o.position.set(X(-.1),3.16,sz);o.userData.own=o.userData.mat=true;block.add(o)}
      // fire escape
      if((k==='red'||k==='dark')&&fl>=2&&R()<.75){const fw=Math.min(3.1,w-2);for(let f=0;f<fl;f++){const y=G+.35+f*fh,d=.95;put('iron',d,.05,fw,d/2,y,c);for(const[o,e]of[[d,0]]){put('iron',.035,.035,fw,o,y+.95,c);put('iron',.03,.03,fw,o,y+.5,c)}for(let a=0;a<=Math.round(fw/.17);a++)put('iron',.018,.95,.018,d,y+.47,c-fw/2+a*.17);for(const e of[-1,1]){put('iron',d,.035,.035,d/2,y+.95,c+e*fw/2);for(let a=0;a<5;a++)put('iron',.018,.95,.018,a*.2+.05,y+.47,c+e*fw/2)}
        if(f<fl-1)for(const o of[.32,.72]){const g=box(.04,.07,3.6,0,0,0);g.rotateX(f%2?1.02:-1.02).translate(X(-o),y+fh/2,c);add('iron',g)}}}
      z+=w}}
    // far skyline in the haze
    for(let i=0;i<16;i++)add('stone',box(9+R()*9,18+R()*34,10,-60+i*8.5,16,-TO-16-R()*16));
    // street furniture
    const clone=(n,x,y,z,s=1,ry=0)=>{const o=P[n].clone();o.position.set(x,y,z);o.scale.setScalar(s);o.rotation.y=ry;block.add(o);return o};
    const car=(x,z,ry)=>{const k=R()<.13?'van':R()<.45?'suv':'sedan',taxi=k==='sedan'&&R()<.16;parked.push({k,taxi,x,z:z-2.3,ry,c:taxi?0xd99a08:k==='van'?pick([0xd6d4cd,0xd6d4cd,0x4a3322,0x20262e]):pick(COL)})};
    for(let z=1;z<TO-12;z+=5.9+R()*2.2){if(z+5>E-2&&z<E+GAP+1)continue;if(R()<.86)car(CURB+1.16+R()*.12,-z,R()*.03-.015);if(R()<(small?.4:.62))car(FAR-4.35,-z,R()*.03-.015)}
    {const m4=new THREE.Matrix4(),q=new THREE.Quaternion(),up=V(0,1,0),one=V(1,1,1),inst=(g,mt,list,f,col)=>{if(!list.length)return;const o=new THREE.InstancedMesh(g,mt,list.length);list.forEach((c,i)=>{o.setMatrixAt(i,f(c));if(col)o.setColorAt(i,new THREE.Color(c.c))});o.userData.inst=true;o.receiveShadow=true;block.add(o);return o};
     const put=c=>m4.compose(V(c.x,DROP,c.z),q.setFromAxisAngle(up,c.ry),one);
     // near kerb in short runs so what is behind you costs nothing; the far kerb gets the light models
     for(const k of['sedan','suv','van']){const near=parked.filter(c=>c.k===k&&c.x<6),runs={};for(const c of near)(runs[Math.floor(-c.z/28)]??=[]).push(c);for(const l of Object.values(runs))for(const[n,g]of CAR[k]){const o=inst(g,CM[n],l,put,n==='paint');if(o)o.castShadow=/paint|tyre/.test(n)}
      const fl=parked.filter(c=>c.k===k&&c.x>6);for(const[n,g]of CAR[k+'_lo'])inst(g,CM[n],fl,put,n==='paint')}
     inst(taxiG,taxiM,parked.filter(c=>c.taxi),put);const b=inst(blobG,blobM,parked,c=>m4.compose(V(c.x,DROP+.012,c.z),q.setFromAxisAngle(up,c.ry),V(2.5,1,5.4)));if(b)b.receiveShadow=false}
    // street trees in their pits
    {const at=[];for(let z=12;z<TO;z+=17)if(z<E-2||z>E+GAP+2){at.push([CURB-.36,-z+R()-.5]);at.push([FAR-2.72,-z-6+R()*2])}
     for(let v=0;v<TREES.length;v++){const l=at.filter((_,i)=>i%TREES.length===v);if(!l.length)continue;const m4=new THREE.Matrix4(),q=new THREE.Quaternion();for(const[g,mt]of[[TREES[v].wood,barkM],[TREES[v].leaf,leafM]]){const o=new THREE.InstancedMesh(g,mt,l.length);l.forEach(([x,z],i)=>o.setMatrixAt(i,m4.compose(V(x,0,z),q.setFromAxisAngle(V(0,1,0),z*3.3),V(1,1,1).multiplyScalar(.92+((z*7.1)%1+1)%1*.2))));o.castShadow=o.receiveShadow=true;o.userData.inst=true;block.add(o)}}
     for(const[x,z]of at){add('soil',plane(.62,.9,x,.008,z));for(const e of[-1,1]){add('iron',box(.03,.05,.94,x+e*.32,.02,z));add('iron',box(.66,.05,.03,x,.02,z+e*.46))}}}
    // manholes, one of them breathing steam
    steam.length=0;for(let z=9;z<TO;z+=21+R()*8){add('iron',new THREE.CylinderGeometry(.36,.36,.02,24).translate(z%2>1?5.2:7.3,DROP+.006,-z));if(R()<.55)steam.push([z%2>1?5.2:7.3,-z])}
    for(let z=5;z<TO;z+=17)if(z<E-1||z>E+GAP+1)clone('lamp',CURB-.32,0,-z,1,Math.PI);
    for(let z=3;z<E-6;z+=9+R()*9)if(R()<.6)for(let i=0;i<2+R()*3;i++){const o=new THREE.Mesh(bagGeo,M.bag);o.position.set(LEFT+.2+R()*.12,.2,-z-i*.42);o.scale.set(.30,.30+R()*.1,.30);o.rotation.y=R()*6;o.castShadow=o.receiveShadow=true;block.add(o)}
    // trash that blew in: cans, cups, butts, bottle caps, newspaper
    {const m4=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),c=new THREE.Color();for(const j of JUNK){const n=Math.round(j.n*E/100*(small?.6:1)),o=new THREE.InstancedMesh(j.g,j.m,n);for(let i=0;i<n;i++){const side=R(),x=side<.42?LEFT+.10+R()*.32:side<.85?CURB+.10+R()*.35:LEFT+R()*3.9;const y=x>CURB?DROP:0;if(j.big&&x>LEFT+.5&&x<CURB)continue;q.setFromEuler(e.set(0,R()*TAU,0));m4.compose(V(x,y+j.y,-R()*E),q,V(1,1,1).multiplyScalar(j.s*(.9+R()*.2)));o.setMatrixAt(i,m4);o.setColorAt(i,c.set(pick(j.c)))}o.castShadow=!!j.big;o.receiveShadow=true;o.userData.inst=true;block.add(o)}}
    for(let z=5;z<TO;z+=17)if((z<E-1||z>E+GAP+1)&&R()<.8)for(let i=0;i<2;i++)deco('bill',R()*8|0,.17,.24,CURB-.32-.085,1.35+i*.27+R()*.05,-z,1);
    for(const[k,gs]of Object.entries(B)){const g=mergeGeometries(gs.map(x=>x.index?x.toNonIndexed():x));gs.forEach(x=>x.dispose());const o=new THREE.Mesh(g,M[k]);if(/^(walk|road|paint|soil)$/.test(k))o.userData.floor=true;o.receiveShadow=true;o.castShadow=/^aw|curb/.test(k);o.userData.own=true;block.add(o)}
    // leaves and paper scraps
    const NL=small?320:620,lit=new THREE.InstancedMesh(litGeo,litMat,NL),m=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler();for(let i=0;i<NL;i++){const near=R()<.62;q.setFromEuler(e.set(R()*.5-.25,R()*6,R()*.5-.25));const s=.5+R()*.8;m.compose(V(near?(R()<.5?LEFT+R()*.5:CURB+.1+R()*.5):LEFT+R()*4,near&&m.elements[12]>CURB?DROP+.02:.014,-R()*E),q,V(s,s,s));if(m.elements[12]>CURB)m.elements[13]=DROP+.02;lit.setMatrixAt(i,m);lit.setColorAt(i,new THREE.Color(pick([0xc06a24,0xe0952e,0x94501e,0xb0702c,0xa84420])))}lit.receiveShadow=true;lit.userData.inst=true;block.add(lit);blockLen=L;crowd.reset();if(lite)block.traverse(o=>{if(o.isInstancedMesh)o.castShadow=false});reflect(E)}
  M.soil=std({color:0x2a1d13,roughness:1});const steam=[];
  M.blind=std({color:0x8f8675,roughness:.22,envMapIntensity:1.1});M.drape=std({color:0x4d3a34,roughness:.25});M.ac=std({color:0x9b988e,roughness:.6});M.pipe=std({color:0x3a342e,roughness:.6,metalness:.35});
  // spray paint and fly-posters, drawn once and dealt out from a sheet
  {const mk=(n,w,h,f)=>{const k=document.createElement('canvas');k.width=n*w;k.height=h;const g=k.getContext('2d');for(let i=0;i<n;i++){g.save();g.translate(i*w,0);g.beginPath();g.rect(0,0,w,h);g.clip();f(g,i,w,h);g.restore()}const t=new THREE.CanvasTexture(k);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=aniso;return t};
   const tags=mk(6,256,112,(g,i,w,h)=>{const t=['KEX','RUE 9','SOLO','MOTH','ZEE','OK OK'][i],c=['#d8d4cc','#15151a','#b3202a','#2b57a8','#e0b52c','#d8d4cc'][i];g.translate(w/2,h/2);g.rotate(-.06);g.transform(1,0,-.22,1,0,0);g.font='italic 900 66px "Arial Black",Impact,sans-serif';g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';if(i%2){g.lineWidth=13;g.strokeStyle='#e8e4da';g.strokeText(t,0,0,w*.86)}g.fillStyle=c;g.fillText(t,0,0,w*.86);g.lineWidth=4;g.strokeStyle=c;g.beginPath();g.moveTo(-90,40);g.quadraticCurveTo(0,28,95,42);g.stroke();for(let d=0;d<6;d++){g.fillStyle=c;g.fillRect(-80+R()*160,18,2.4,14+R()*26)}for(let d=0;d<120;d++){g.globalAlpha=R()*.4;g.fillRect((R()-.5)*w*.9,(R()-.5)*h*.8,1.4,1.4)}});
   const bills=mk(8,128,180,(g,i,w,h)=>{const bg=['#d9cfb6','#c9412d','#e3dccb','#20304a','#d8a52a','#cfd6d2','#e3dccb','#6a2a58'][i],fg=/#(d9|e3|cf|d8)/.test(bg)?'#1c1a18':'#efe6d2';g.fillStyle=bg;g.fillRect(0,0,w,h);g.fillStyle=fg;g.textAlign='center';g.font='900 30px "Arial Narrow",Impact,sans-serif';const t=[['LOST','CAT'],['LIVE','TONIGHT'],['ROOM','FOR RENT'],['JAZZ','FRIDAY'],['YARD','SALE'],['GUITAR','LESSONS'],['MOVING','CHEAP'],['OPEN','MIC']][i];g.fillText(t[0],w/2,38,w-16);g.fillText(t[1],w/2,68,w-16);g.globalAlpha=.6;if(i%2)g.fillRect(24,82,80,50);for(let y=i%2?142:84;y<h-14;y+=8)g.fillRect(16,y,60+R()*36,2.6);g.globalAlpha=1;for(let k=0;k<260;k++){g.fillStyle=`rgba(${R()<.5?'20,14,8':'235,225,205'},${R()*.16})`;g.fillRect(R()*w,R()*h,1+R()*9,1+R()*3)}});
   M.tag=std({map:tags,transparent:true,depthWrite:false,roughness:.6,polygonOffset:true,polygonOffsetFactor:-2});M.bill=std({map:bills,roughness:.9,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2})}
  const taxiG=new THREE.BoxGeometry(.62,.13,.2).translate(0,1.55,.25),taxiM=std({color:0xfff0c0,emissive:0xffd070,emissiveIntensity:.9});
  // trees: a few forks of tapered limbs, then sprays of leaves
  const barkM=std({color:0x4a3b30,roughness:.95,normalMap:T.concrete_n,normalScale:nv(2)});
  const leafT=(()=>{const k=document.createElement('canvas');k.width=k.height=256;const g=k.getContext('2d');for(let i=0;i<46;i++){const a=R()*TAU,d=Math.sqrt(R())*104,x=128+Math.cos(a)*d,y=128+Math.sin(a)*d;g.save();g.translate(x,y);g.rotate(R()*TAU);const h=26+R()*26,l=30+R()*24;g.fillStyle=`hsl(${h},${58+R()*22}%,${l}%)`;g.beginPath();g.moveTo(0,-21);g.bezierCurveTo(15,-9,12,9,0,20);g.bezierCurveTo(-12,9,-15,-9,0,-21);g.fill();g.strokeStyle=`hsla(${h},50%,${l*.6}%,.7)`;g.lineWidth=1.2;g.beginPath();g.moveTo(0,-19);g.lineTo(0,24);g.stroke();g.restore()}const t=new THREE.CanvasTexture(k);t.colorSpace=THREE.SRGBColorSpace;return t})();
  relief(barkM,'.030*abs(n3(vO*vec3(26.,3.2,26.))-.5)+.010*n3(vO*vec3(60.,14.,60.))',.02,'diffuseColor.rgb*=mix(.55,1.35,n3(vO*vec3(20.,2.6,20.)));');
  const leafM=std({map:leafT,alphaTest:.42,side:THREE.DoubleSide,roughness:.75,emissive:0xff9a40,emissiveMap:leafT,emissiveIntensity:.30});
  const TREES=[1,2,3].map(()=>{const wood=[],leaf=[],q=new THREE.Quaternion(),limb=(a,b,r0,r1)=>{const d=b.clone().sub(a),g=new THREE.CylinderGeometry(r1,r0,d.length(),7,1,true);g.applyQuaternion(q.setFromUnitVectors(V(0,1,0),d.clone().normalize()));g.translate(...a.clone().add(b).multiplyScalar(.5).toArray());wood.push(g)};
    const spray=c=>{for(let i=0;i<(small?3:5);i++){const s=.62+R()*.5,g=new THREE.PlaneGeometry(s,s);g.applyQuaternion(q.setFromEuler(new THREE.Euler(R()*3,R()*6,R()*3)));const o=V(R()-.5,R()-.5,R()-.5).multiplyScalar(.75).add(c);g.translate(o.x,o.y,o.z);const n=o.clone().sub(V(0,4.3,0)).normalize(),N=g.attributes.normal;for(let k=0;k<4;k++)N.setXYZ(k,n.x,n.y*.6+.4,n.z);leaf.push(g)}};
    const grow=(p,d,l,r,n)=>{const e=p.clone().addScaledVector(d,l);limb(p,e,r,r*.68);if(n===0||n===1)spray(e);if(n===0)return;for(let i=0,k=n===3?4:3;i<k;i++){const a=(i+R()*.6)/k*TAU,t=n===3?.62:.85;grow(e,d.clone().multiplyScalar(1).add(V(Math.cos(a)*t,.16+R()*.25,Math.sin(a)*t)).normalize(),l*(n===3?.42:.72)*(.85+R()*.3),r*.6,n-1)}};
    limb(V(0,-.02,0),V(0,.35,0),.135,.10);grow(V(0,.3,0),V((R()-.5)*.08,1,(R()-.5)*.08).normalize(),2.75,.098,3);return{wood:mergeGeometries(wood),leaf:mergeGeometries(leaf)}});
  // glass and paint mirror this very street, not a stock photograph
  let envRT=null;const cubeT=new THREE.WebGLCubeRenderTarget(small?128:256,{type:THREE.HalfFloatType}),pmr=new THREE.PMREMGenerator(gl);
  let bounce=null;function reflect(E){const cc=new THREE.CubeCamera(.4,340,cubeT);him.visible=false;gl.shadowMap.autoUpdate=false;const zz=-Math.min(24,E*.3),hi=U.hi.value;U.hi.value=0;
    // first the sky lights the street, then the lit street lights everything standing in it
    scene.environment=bounce?.texture??stock;for(let n=0;n<(small?1:2);n++){cc.position.set(.35,1.35,zz);sky.position.copy(cc.position);cc.update(gl,scene);const old=bounce;bounce=pmr.fromCubemap(cubeT.texture);scene.environment=bounce.texture;old?.dispose()}scene.environmentIntensity=2.45;
    cc.position.set(3.4,1.25,zz);sky.position.copy(cc.position);cc.update(gl,scene);gl.shadowMap.autoUpdate=true;him.visible=true;U.hi.value=hi;const old=envRT;envRT=pmr.fromCubemap(cubeT.texture);for(const m of shiny){if(!m.envMap)m.needsUpdate=true;m.envMap=envRT.texture}old?.dispose()}
  let bagGeo=new THREE.IcosahedronGeometry(1,7);bagGeo.deleteAttribute('uv');bagGeo.deleteAttribute('normal');bagGeo=mergeVertices(bagGeo,1e-4);{const p=bagGeo.attributes.position;for(let i=0;i<p.count;i++){const v=V().fromBufferAttribute(p,i),a=Math.atan2(v.z,v.x),k=1+.09*Math.sin(a*7+v.y*4)*(.4+Math.max(0,v.y))+.05*Math.sin(v.x*11)*Math.cos(v.z*9);v.multiplyScalar(k);if(v.y>.6)v.multiply(V(1-(v.y-.6)*1.3,1.25,1-(v.y-.6)*1.3));if(v.y<-.62)v.y=-.62;p.setXYZ(i,v.x,v.y,v.z)}bagGeo.computeVertexNormals()}
  const oneLeaf=(()=>{const k=document.createElement('canvas');k.width=k.height=128;const g=k.getContext('2d');g.translate(64,60);g.fillStyle='#fff';g.beginPath();for(let i=0;i<=60;i++){const a=i/60*TAU-Math.PI/2,l=(.56+.44*Math.pow(Math.abs(Math.cos(a*2.5+Math.PI*.25)),1.5))*(1+.05*Math.sin(a*31))*52;g.lineTo(Math.cos(a)*l,Math.sin(a)*l)}g.fill();g.strokeStyle='#8a7a6a';g.lineWidth=2.5;for(let i=0;i<5;i++){const a=i/5*TAU-Math.PI/2;g.beginPath();g.moveTo(0,8);g.lineTo(Math.cos(a)*44,Math.sin(a)*44);g.stroke()}g.strokeStyle='#fff';g.lineWidth=5;g.beginPath();g.moveTo(0,10);g.lineTo(5,62);g.stroke();const t=new THREE.CanvasTexture(k);t.colorSpace=THREE.SRGBColorSpace;return t})();
  const litGeo=(()=>{const g=new THREE.PlaneGeometry(.12,.12,3,3),p=g.attributes.position;for(let i=0;i<p.count;i++)p.setZ(i,.9*p.getX(i)**2*3+.010*Math.sin(p.getY(i)*50));g.rotateX(-Math.PI/2);g.computeVertexNormals();return g})(),litMat=std({map:oneLeaf,alphaTest:.5,roughness:.8,side:THREE.DoubleSide});
  // things people drop
  const JUNK=(()=>{const paper=(()=>{const k=document.createElement('canvas');k.width=k.height=256;const g=k.getContext('2d');g.fillStyle='#cfc8b8';g.fillRect(0,0,256,256);g.fillStyle='#2a2826';g.fillRect(14,14,228,26);for(let c=0;c<4;c++)for(let y=54;y<244;y+=6)if(!(c<2&&y<140)){g.globalAlpha=.55;g.fillRect(14+c*58,y,46+R()*6,2.4)}g.globalAlpha=1;g.fillStyle='#77736b';g.fillRect(14,54,104,80);const t=new THREE.CanvasTexture(k);t.colorSpace=THREE.SRGBColorSpace;return t})();
    const can=new THREE.CylinderGeometry(.031,.031,.115,18,5);{const p=can.attributes.position;for(let i=0;i<p.count;i++){const y=p.getY(i),d=1-.32*Math.exp(-((y*30)**2))*(p.getX(i)>0?1:.25);p.setX(i,p.getX(i)*d);if(Math.abs(y)>.05)p.setZ(i,p.getZ(i)*.93)}}can.rotateZ(Math.PI/2);can.computeVertexNormals();
    const cup=new THREE.CylinderGeometry(.042,.030,.105,20,1,true).rotateZ(Math.PI/2+.12),sheet=new THREE.PlaneGeometry(.36,.44,9,9);{const p=sheet.attributes.position;for(let i=0;i<p.count;i++)p.setZ(i,.014*Math.abs(Math.sin(p.getX(i)*17+p.getY(i)*6))+.02*Math.max(0,Math.sin(p.getY(i)*8+1)));sheet.rotateX(-Math.PI/2);sheet.computeVertexNormals()}
    return[{g:can,m:std({metalness:.75,roughness:.32}),y:.030,s:1,n:16,big:1,c:[0xb01818,0x1d5a2c,0xb8bcc0,0x1b3f86]},{g:cup,m:std({roughness:.75,side:THREE.DoubleSide}),y:.040,s:1,n:11,big:1,c:[0xe8e2d4,0xd9cdb4,0x9c3a22]},{g:new THREE.CylinderGeometry(.004,.004,.030,8).rotateZ(Math.PI/2),m:std({roughness:.9}),y:.004,s:1,n:150,c:[0xd9a35c,0xe6dfd2,0xcf9850]},{g:new THREE.CylinderGeometry(.013,.015,.006,14),m:std({metalness:.8,roughness:.35}),y:.003,s:1,n:42,c:[0xc8a13a,0xb5b8bb,0x8e1d1d]},{g:sheet,m:std({map:paper,roughness:.95,side:THREE.DoubleSide}),y:.004,s:1,n:9,big:1,c:[0xffffff,0xd8cfbd]}]})();

  /* ---- him ---- */
  // eyelids, mouth corners and jaw, found from where the eyes sit
  const face=root=>{const M3={};each(root,m=>{const n=m.material.name;if(/^(skin|lash|eyes)$/.test(n))M3[n]??=m});if(!M3.skin||!M3.eyes)return null;
    const ep=M3.eyes.geometry.attributes.position,C=[-1,1].map(sg=>{const b=new THREE.Box3(),v=V();for(let i=0;i<ep.count;i++){v.fromBufferAttribute(ep,i);if(v.x*sg>0)b.expandByPoint(v)}const c=b.getCenter(V()),z=b.getSize(V());return{c,r:Math.max(z.x,z.y)/2,z:b.max.z}}),S=Math.abs(C[1].c.x-C[0].c.x),ey=(C[0].c.y+C[1].c.y)/2,mz=C[0].c.z,my=ey-S*1.06;
    for(const m of[M3.skin,M3.lash])if(m){const p=m.geometry.attributes.position,B=new Float32Array(p.count*3),W=new Float32Array(p.count*3),J=new Float32Array(p.count*3),v=V();let edge=9;
      for(const e of C)for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).sub(e.c);const a=Math.atan2(v.y,v.z+e.r*.0);if(m===M3.skin&&Math.abs(v.x)<e.r*.35&&v.z>e.r*.6&&v.y>e.r*.12&&v.length()<e.r*1.35)edge=Math.min(edge,a)}if(edge>2)edge=.35;m.userData.edge=edge;
      for(let i=0;i<p.count;i++){for(const e of C){v.fromBufferAttribute(p,i).sub(e.c);const ax=Math.abs(v.x),l=Math.hypot(v.y,v.z),a=Math.atan2(v.y,v.z);if(v.z>0&&ax<e.r*1.5&&l<e.r*2.0&&a>.02){const w=(1-THREE.MathUtils.smoothstep(a,edge+.05,1.15))*(1-THREE.MathUtils.smoothstep(ax,e.r*.75,e.r*1.35)),t=a-w*(edge+.22),ll=Math.max(l,e.r*1.03*w);B[i*3+1]=Math.sin(t)*ll-v.y;B[i*3+2]=Math.cos(t)*ll-v.z}}
        v.fromBufferAttribute(p,i);const y=v.y-my,ax=Math.abs(v.x),sg=Math.sign(v.x);if(v.z>mz-S*.35&&y<S*.7){const g=Math.exp(-(((ax-S*.40)/(S*.20))**2+(y/(S*.22))**2)),ck=Math.exp(-(((ax-S*.55)/(S*.22))**2+((y-S*.33)/(S*.22))**2));W[i*3]=sg*(g*.09*S);W[i*3+1]=g*.13*S+ck*.05*S;W[i*3+2]=-g*.03*S+ck*.05*S}
        if(v.z>mz-S*1.2&&y<0&&y>-S*1.1){const w=THREE.MathUtils.smoothstep(-y,0,S*.05)*(1-THREE.MathUtils.smoothstep(-y,S*.62,S*1.05))*(1-THREE.MathUtils.smoothstep(ax,S*.34,S*.85))*THREE.MathUtils.smoothstep(v.z,mz-S*1.1,mz-S*.2);J[i*3+1]=-w*.24*S;J[i*3+2]=-w*.06*S}}
      m.geometry.morphAttributes.position=[B,W,J].map(a=>new THREE.BufferAttribute(a,3));m.geometry.morphTargetsRelative=true;m.updateMorphTargets()}
    const on=[M3.skin,M3.lash].filter(Boolean);let next=1+R()*3,t=0;return{on,tick(dt,o={}){t+=dt;if(t>next+.17){t=0;next=1.2+R()*3.6}const b=t>next?Math.sin(Math.PI*(t-next)/.17):0;for(const m of on){const f=m.morphTargetInfluences;f[0]=clamp(Math.max(b,o.lid||0),0,1);f[1]=o.smile||0;f[2]=o.open||0}}}};
  const him=new THREE.Group(),body=man.scene;him.add(blob(.75,.62,.42));him.add(body);scene.add(him);body.rotation.y=Math.PI;
  const bones={},rest={};body.updateMatrixWorld(true);
  body.traverse(o=>{if(o.isBone){bones[o.name]=o}});
  {const inv=body.getWorldQuaternion(new THREE.Quaternion()).invert();for(const[n,b]of Object.entries(bones))rest[n]={q:b.quaternion.clone(),p:inv.clone().multiply(b.parent.getWorldQuaternion(new THREE.Quaternion()))}}
  const tq=new THREE.Quaternion(),te=new THREE.Euler();
  // turn a bone about the body's own axes: x to his left, y up, z the way he faces
  const pose=(n,x,y,z)=>{const b=bones[n],r=rest[n];if(!b)return;tq.setFromEuler(te.set(x,y,z,'YXZ'));b.quaternion.copy(r.p).invert().multiply(tq).multiply(r.p).multiply(r.q)};
  const dirt={l:{value:0},r:{value:0}};let afro;
  const tailor=m=>{m.castShadow=m.receiveShadow=true;m.frustumCulled=false;const q=m.material;
    if(q.name==='skin'){q.roughness=.52;q.envMapIntensity=.85;q.color.setRGB(.80,.93,1.10);
      q.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>','#include <begin_vertex>\nvO=position;');
        s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vO;'+NOISE).replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor*=.82+.36*n3(vO*260.)*.6+.22*n3(vO*22.);')
        // light bleeding through skin where the sun rolls off
        .replace('#include <opaque_fragment>',`
        #if NUM_DIR_LIGHTS>0
        {float nl=dot(normal,directionalLights[0].direction);outgoingLight+=diffuseColor.rgb*directionalLights[0].color*vec3(.05,.014,.006)*smoothstep(-.4,.02,nl)*smoothstep(.5,.05,nl);}
        #endif
        #include <opaque_fragment>`)}}
    if(q.name==='pants'){q.envMapIntensity=1.15;q.roughness=.37;q.color.setScalar(1.5)}
    if(q.name==='vest'){q.normalMap=T.leather_n;q.normalMap.repeat.set(1,1);q.envMapIntensity=1.3;q.roughness=.5;q.color.setScalar(1.7);q.side=THREE.DoubleSide}
    if(q.name==='brow'||q.name==='lash'||q.name==='hair'){q.alphaTest=.38;q.transparent=false;q.depthWrite=true;q.side=THREE.DoubleSide}
    if(q.name==='hair'){q.color.set(0x8a6a50);q.envMapIntensity=.6}
    if(/^sequin/.test(q.name)){q.metalness=.55;q.roughness=.30;q.envMapIntensity=1.5;q.side=THREE.DoubleSide;q.color.multiplyScalar(1.25);
      // every sequin is a little dished mirror hung at its own angle
      q.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vS;').replace('#include <begin_vertex>','#include <begin_vertex>\nvS=uv;');
        s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
          varying vec2 vS;float h2(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
          vec4 seq(float z){vec2 g=vS/z;g.x+=.5*mod(floor(g.y),2.);vec2 i=floor(g),f=fract(g)-.5;float k=clamp(1.6-length(fwidth(vS))/z*1.7,0.,1.);return vec4(vec2(h2(i),h2(i+7.7))-.5+f*.55,mix(1.,(.45+.9*h2(i+3.1))*(1.-.6*smoothstep(.40,.52,length(f))),k),k);}`)
        .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nvec4 q1=seq(.0085),q2=seq(.026);normal=normalize(normal+vec3(q1.xy*.62*q1.w+q2.xy*.34*q2.w,0.));diffuseColor.rgb*=q1.z*mix(1.,q2.z,.35);')}}
    if(q.name==='gold'){q.metalness=.75;q.roughness=.42}
    if(q.name==='tulle'){q.transparent=true;q.opacity=.46;q.side=THREE.DoubleSide;q.depthWrite=false;q.envMapIntensity=.7;m.renderOrder=2}
    if(/^(lining|ruffle|toy|prop|shirt|plaid)$/.test(q.name))q.side=THREE.DoubleSide;
    if(/^(shirt|ruffle|plaid|sock)$/.test(q.name))q.envMapIntensity=.7;
    if(q.name==='shoes'||q.name==='toy'){if(q.name==='shoes'){q.envMapIntensity=1.2;q.color.setScalar(1.12)}
      q.onBeforeCompile=s=>{Object.assign(s.uniforms,{dL:dirt.l,dR:dirt.r});s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>','#include <begin_vertex>\nvO=position;');
        s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vO;uniform float dL,dR;float mk;'+NOISE).replace('#include <color_fragment>','#include <color_fragment>\nmk=(vO.x>0.?dL:dR)*smoothstep(.02,-.015,vO.y-.062-.05*n3(vO*34.)+.02);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085,.036,.012)*(.7+.6*n3(vO*90.)),mk);')}}
    if(q.name==='skin')relief(q,'.00045*n3(vO*620.)+.00028*n3(vO*1500.)',.0016);
    if(q.name==='pants')relief(q,'.0042*abs(n3(vO*vec3(15.,34.,15.))-.5)*(.35+smoothstep(.30,.12,abs(vO.y-.50))+smoothstep(.16,.05,abs(vO.y-.12)))',.006);
    if(q.name==='vest'||q.name==='piping')sway(q,'float k=smoothstep(1.34,1.04,position.y);transformed+=vec3(sw.x*.012,0.,(abs(sw.z)*.030+abs(sw.x)*.012)*sign(position.z))*k;');
    if(/^(sequin|lining|sequin2)$/.test(q.name))sway(q,'float k=smoothstep(1.06,.62,position.y)*step(position.z,.06);transformed+=vec3(sw.x*.20*k,0.,(sw.z*.16-abs(sw.y)*.09)*k);');
    if(q.name==='tulle')sway(q,'float k=smoothstep(.10,.30,length(position.xz));transformed+=vec3(sw.x*.07*k,sw.y*.085*k*(1.+.4*sin(position.x*31.+position.z*27.)),sw.z*.05*k);');
    if(q.name==='afro')afro=m};each(body,tailor);let hisFace=face(body),partyFace=null;
  const floaty=g=>{for(const n of['position','normal','color']){const a=g.attributes[n];if(a&&!(a.array instanceof Float32Array)){const f=new Float32Array(a.count*3);for(let i=0;i<a.count;i++){f[i*3]=a.getX(i);f[i*3+1]=a.getY(i);f[i*3+2]=a.getZ(i)}g.setAttribute(n,new THREE.BufferAttribute(f,3))}}return g};
  // close his right hand round the bag: seat it in the palm, then lay each finger bone along the paper
  let bagR=0;const gq=new THREE.Quaternion(),gw=new THREE.Quaternion();
  const grip=u=>{
    if(!bagR){const a=[];bottle.traverse(o=>{if(!o.isMesh)return;const p=o.geometry.attributes.position;for(let i=0;i<p.count;i++){const v=V(0,0,0).fromBufferAttribute(p,i).applyMatrix4(o.matrix);if(Math.abs(v.y-GRIP)<.06)a.push(Math.hypot(v.x,v.z))}});a.sort((x,y)=>x-y);bagR=a[a.length*.6|0]*bottle.scale.x}
    const w=wp('wristR'),k2=wp('finger2-1R'),k5=wp('finger5-1R'),mid=k2.clone().lerp(k5,.45),n=k2.clone().sub(w).cross(k5.clone().sub(w));n.addScaledVector(u,-n.dot(u)).normalize();
    const c=mid.clone().lerp(w,.16).addScaledVector(n,bagR+.013),inv=him.getWorldQuaternion(new THREE.Quaternion()).invert();
    bottle.position.copy(c).addScaledVector(u,-GRIP*bottle.scale.x);bottle.quaternion.setFromUnitVectors(V(0,1,0),u);
    const flat=v=>v.addScaledVector(u,-v.dot(u)),sg=Math.sign(u.clone().cross(flat(mid.clone().sub(c))).dot(mid.clone().sub(w)))||1;
    for(let f=1;f<6;f++)for(let j=1;j<4;j++){const b=bones[`finger${f}-${j}R`];if(!b)continue;b.updateWorldMatrix(true,true);const p=wp(`finger${f}-${j}R`),l=j<3?wp(`finger${f}-${j+1}R`).distanceTo(p):.022,q=flat(p.clone().sub(c)),d=q.length()||1e-4,Rr=bagR+(f===1?.012:.009);
      const a=clamp((d*d+l*l-Rr*Rr)/(2*d*l),-.3,.9),t=u.clone().cross(q).normalize().multiplyScalar(f===1?-sg:sg),e=q.multiplyScalar(-a/d).addScaledVector(t,Math.sqrt(1-a*a)).addScaledVector(u,f===1?.55:-.10).normalize();
      b.getWorldQuaternion(gw).premultiply(inv);const now=V(0,1,0).applyQuaternion(gw);gq.setFromUnitVectors(now,e);gw.premultiply(gq);b.parent.getWorldQuaternion(gq).premultiply(inv);b.quaternion.copy(gq.invert().multiply(gw))}
    him.updateMatrixWorld(true)};
  // the afro: a solid core plus shells of curls
  const curls=[],HAIR=.075,SH=small?20:30;
  {const g=floaty(afro.geometry.clone());
    // curls stay short where they would fall over his face
    {const p=g.attributes.position;g.computeBoundingSphere();const c=g.boundingSphere.center,f=new Float32Array(p.count),d=V(0,0,0);for(let i=0;i<p.count;i++){d.fromBufferAttribute(p,i).sub(c).normalize();f[i]=1-.88*THREE.MathUtils.smoothstep(d.z+.35*THREE.MathUtils.smoothstep(-d.y,.15,.6),.30,.62)*(1-THREE.MathUtils.smoothstep(d.y,.12,.50))}g.setAttribute('aF',new THREE.BufferAttribute(f,1))}['skinIndex','skinWeight','uv'].forEach(a=>g.deleteAttribute(a));body.updateMatrixWorld(true);const hd=bones.head,mt=hd.matrixWorld.clone().invert().multiply(body.matrixWorld);g.applyMatrix4(mt);afro.visible=false;
    const ax=V(0,1,0).transformDirection(mt),lift=std({color:0x050404,roughness:1,envMapIntensity:.3});also(lift,s=>{s.uniforms.af=U.af;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform vec3 af;').replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed+=af*.35;')});const core=new THREE.Mesh(g,lift);core.castShadow=true;core.scale.setScalar(1);hd.add(core);curls.push(core);
    const hm=std({roughness:.85,side:THREE.DoubleSide,envMapIntensity:.38});hm.onBeforeCompile=s=>{s.uniforms.af=U.af;
      s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform vec3 af;attribute float aH,aF;varying float vH;varying vec3 vO;').replace('#include <begin_vertex>',`vH=aH;vO=position;vec3 transformed=position+normal*aH*aF*${HAIR};transformed+=af*(.35+.30*aH);`);
      s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying float vH;varying vec3 vO;'+NOISE).replace('#include <color_fragment>',`
        vec3 p=vO*46.;vec3 w=vec3(n3(p*.9),n3(p*.9+17.),n3(p*.9+41.))-.5;p+=w*2.6+vH*2.2;
        float a=n3(p*1.0),b=n3(p*1.0+31.7);float curl=1.-min(1.,length(vec2(a-.5,b-.5))*3.6);curl+=.22*(n3(vO*170.)-.5);
        float puff=.75+.5*n3(vO*17.);if(curl<mix(.12,.80,pow(vH/puff,1.15)))discard;
        diffuseColor.rgb=mix(vec3(.0022,.0016,.0015),vec3(.0125,.0088,.0078),pow(vH,1.4))*(.55+.9*curl)*mix(.30,1.55,n3(p*vec3(3.1,3.1,3.1)+vH*3.))*mix(.6,1.2,n3(vO*24.));`)
       .replace('#include <opaque_fragment>',`float rim=pow(1.-abs(dot(normalize(vViewPosition),normal)),2.);outgoingLight+=vec3(.80,.45,.24)*rim*pow(vH,2.)*.085*smoothstep(-.2,.9,n3(vO*30.));\n#include <opaque_fragment>`)};
    const im=new THREE.InstancedMesh(g,hm,SH),h=new Float32Array(SH);for(let i=0;i<SH;i++){h[i]=(i+1)/SH;im.setMatrixAt(i,new THREE.Matrix4())}g.setAttribute('aH',new THREE.InstancedBufferAttribute(h,1));im.frustumCulled=false;im.receiveShadow=false;hd.add(im);curls.push(im)}
  /* ---- the other outfit: same skeleton, different clothes ---- */
  const wardrobe={afro:null,party:null};let worn='afro',spin=null,twirl=0,fetching=null;
  {const o=[];body.traverse(m=>{if(m.isMesh&&m!==afro&&!curls.includes(m))o.push(m)});wardrobe.afro=[...o,...curls]}
  const party=async()=>{const src=(await model(await grab('dandy.json'))).scene,ms=[],home=wardrobe.afro[0].parent;src.updateMatrixWorld(true);src.traverse(m=>{if(m.isSkinnedMesh)ms.push(m)});const out=[];
    partyFace=face(src);for(const m of ms){tailor(m);const names=m.skeleton.bones.map(b=>b.name),inv=m.skeleton.boneInverses,rigid=(n,g)=>g.applyMatrix4(inv[names.indexOf(n)].clone().multiply(m.bindMatrix));
      if(m.name==='prop'){ // blades turn about their own pin
        const g=floaty(m.geometry.clone());g.computeBoundingBox();const c=g.boundingBox.getCenter(V(0,0,0));g.translate(-c.x,-c.y,-c.z);['skinIndex','skinWeight'].forEach(a=>g.deleteAttribute(a));
        const h=new THREE.Group();inv[names.indexOf('head')].clone().multiply(m.bindMatrix).multiply(new THREE.Matrix4().makeTranslation(c)).decompose(h.position,h.quaternion,h.scale);spin=new THREE.Mesh(g,m.material);spin.castShadow=true;h.add(spin);bones.head.add(h);h.visible=false;out.push(h);continue}
      if(m.name==='slipper'){ // plush: shells of short fur on each foot
        const full=floaty(m.geometry.clone()),p=full.attributes.position,ix=full.index.array,FS=small?9:15;
        for(const[n,sg,d]of[['footL',1,dirt.l],['footR',-1,dirt.r]]){const g=new THREE.BufferGeometry(),y=new Float32Array(p.count);for(let i=0;i<p.count;i++)y[i]=p.getY(i);for(const a of['position','normal','color'])g.setAttribute(a,full.attributes[a].clone());g.setAttribute('aY',new THREE.BufferAttribute(y,1));
          const id=[];for(let i=0;i<ix.length;i+=3)if(p.getX(ix[i])*sg>0)id.push(ix[i],ix[i+1],ix[i+2]);g.setIndex(id);rigid(n,g);
          const fm=std({vertexColors:true,roughness:.95,envMapIntensity:.7});fm.onBeforeCompile=s=>{s.uniforms.dA=d;
            s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float aH,aY;varying float vH,vY;varying vec3 vO;').replace('#include <begin_vertex>','vH=aH;vY=aY;vO=position;vec3 transformed=position+normal*aH*.017;transformed.xz+=vec2(sin(position.z*90.),cos(position.x*80.))*.004*aH*aH;');
            s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying float vH,vY;varying vec3 vO;uniform float dA;'+NOISE).replace('#include <color_fragment>',`#include <color_fragment>
              float tuft=n3(vO*330.)*.7+n3(vO*120.)*.45;if(vH>.01&&tuft<mix(.18,.95,vH))discard;diffuseColor.rgb*=.50+.75*vH;
              float mk=dA*smoothstep(.02,-.015,vY-.062-.05*n3(vO*34.)+.02);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085,.036,.012)*(.5+.7*n3(vO*90.)),mk);`)};
          const im=new THREE.InstancedMesh(g,fm,FS),h=new Float32Array(FS);for(let i=0;i<FS;i++){h[i]=i/(FS-1);im.setMatrixAt(i,new THREE.Matrix4())}g.setAttribute('aH',new THREE.InstancedBufferAttribute(h,1));im.frustumCulled=false;im.castShadow=im.receiveShadow=true;im.visible=false;bones[n].add(im);out.push(im)}continue}
      m.visible=false;home.add(m);m.bind(new THREE.Skeleton(names.map(n=>bones[n]),inv),m.bindMatrix);out.push(m)}
    wardrobe.party=out;for(const o of out)o.visible=true;await gl.compileAsync?.(scene,cam);for(const o of out)o.visible=worn==='party'};
  const wear=async(k,quiet)=>{if(!wardrobe[k])await(fetching??=party().catch(e=>{fetching=null;throw e}));worn=k;for(const n in wardrobe)for(const o of wardrobe[n]||[])o.visible=n===k;if(!quiet)twirl=1};
  const bottle=P.bottle;him.add(bottle);bottle.scale.setScalar(1.12);
  const wp=n=>him.worldToLocal(bones[n].getWorldPosition(V()));

  /* ---- motion capture: recorded turns of each limb, re-aimed at this skeleton ---- */
  const Q=THREE.Quaternion,ID=new Q(),MAP={Hips:'root',Spine:'spine04',Spine1:'spine03',Spine2:'spine01',Neck:'neck01',Head:'head'};
  for(const[s,l]of[['Left','L'],['Right','R']])for(const[m,n]of Object.entries({Shoulder:'clavicle',Arm:'upperarm01',ForeArm:'lowerarm01',Hand:'wrist',UpLeg:'upperleg01',Leg:'lowerleg01',Foot:'foot'}))MAP[s+m]=n+l;
  const NEXT={UpLeg:'lowerleg01',Leg:'foot',Arm:'lowerarm01',ForeArm:'wrist',Hand:'finger3-1'},ORDER=Object.keys(MAP).map(k=>MAP[k]);
  const up4=n=>{for(let p=bones[n].parent;p&&p.isBone;p=p.parent)if(ORDER.includes(p.name))return p.name;return null},DAD=Object.fromEntries(ORDER.map(n=>[n,up4(n)]));
  const at=n=>body.worldToLocal(bones[n].getWorldPosition(V())),hipY=at('root').y;
  const CL={};for(const[id,c]of Object.entries(JSON.parse(new TextDecoder().decode(bufs[3])).clips)){
    const aim={};for(const m of c.bones){const e=/^(Left|Right)(.*)/.exec(m),q=new Q();if(c.dir[m]&&e){const l=e[1][0],d=at(NEXT[e[2]]+l).sub(at(MAP[m])).normalize();q.setFromUnitVectors(d,V(...c.dir[m]).normalize())}if(c.bias[m]&&e?.[2]!=='Foot')q.premultiply(new Q(...c.bias[m]).normalize());aim[MAP[m]]=q}
    CL[id]={...c,aim,get(p,o){const f=(((p%1)+1)%1)*(c.frames-1),i=Math.floor(f),u=f-i,n=c.bones.length*4;c.bones.forEach((m,k)=>{const a=i*n+k*4,b=Math.min(c.frames-1,i+1)*n+k*4,R4=c.rot;q1.set(R4[a],R4[a+1],R4[a+2],R4[a+3]).normalize();q2.set(R4[b],R4[b+1],R4[b+2],R4[b+3]).normalize();const t=o[MAP[m]]??=new Q();t.copy(q1).slerp(q2,u).multiply(aim[MAP[m]])});
      const h=k=>(c.hips[i*3+k]+(c.hips[Math.min(c.frames-1,i+1)*3+k]-c.hips[i*3+k])*u)/1e4;o.y=h(1);o.x=h(0);return o}}}
  const q1=new Q(),q2=new Q(),q3=new Q(),A={},B={},E1=new THREE.Euler();
  const turn=(x,y,z)=>new Q().setFromEuler(E1.set(x,y,z,'YXZ'));
  const setT=(n,t)=>{const r=rest[n];bones[n].quaternion.copy(r.p).invert().multiply(t).multiply(r.p).multiply(r.q)};
  const applyAll=(D,extra)=>{for(const n of ORDER){const p=DAD[n];q3.copy(p?D[p]:ID).invert().multiply(D[n]);if(extra?.[n])q3.premultiply(extra[n]);setT(n,q3)}};
  const toes=['footL','footR'],low=()=>Math.min(...toes.map(n=>body.worldToLocal(bones[n].localToWorld(V(0,.12,0))).y-.012),...toes.map(n=>at(n).y-.085));
  // line the two walks up step for step, and find where each clip's floor is
  {const thigh=(c,p)=>{const o=CL[c].get(p,{});return V(0,-1,0).applyQuaternion(q1.copy(o.upperleg01L)).z-V(0,-1,0).applyQuaternion(q1.copy(o.upperleg01R)).z};let b=1e9;CL.walk_slouch.off=0;for(let o=0;o<1;o+=.02){let e=0;for(let p=0;p<1;p+=.05)e+=(thigh('walk',p)-thigh('walk_slouch',p+o))**2;if(e<b)b=e,CL.walk_slouch.off=o}CL.walk.off=CL.laugh_hard.off=CL.cry.off=0;
   for(const c of Object.values(CL)){let m=1e9;for(let p=0;p<1;p+=.04){const o=c.get(p,{});applyAll(o);body.position.y=0;him.updateMatrixWorld(true);m=Math.min(m,low()+(o.y-1)*hipY)}c.lift=-m}}
  let foot=0,walk=0,drinkAmt=0,cyc=0,lastD=0,lastV=0,trip=0,side=0,emoW=0,emo='cry',emoT=0,lift=0;const X={};
  /* ---- victory dances, beat by beat. Each fills in how far every limb turns from a plain standing pose ---- */
  const BPM=118,DT=new Set(['root','spine03','spine01','neck01','head','clavicleL','clavicleR','upperarm01L','upperarm01R','lowerarm01L','lowerarm01R','wristL','wristR','upperleg01L','upperleg01R','lowerleg01L','lowerleg01R','footL','footR']);
  const ez=(x,a=0,b=1)=>THREE.MathUtils.smoothstep(x,a,b),bend=(s,k)=>new Q().setFromAxisAngle(V(-.707,-s*.707,0),k);
  function dance(beat,style,Y){const c=((beat%16)+16)%16,b=beat*Math.PI,hit=.5-.5*Math.cos(b),bob=Math.abs(Math.sin(b)),o={hop:0,shift:0,spin:0};
    const legs=(kl,kr,sway,rz=0)=>{ // knees fold over planted feet while the hips slide across
      Y.root=turn(0,0,rz);for(const[l,k]of[['L',kl],['R',kr]]){Y['upperleg01'+l]=turn(-k,0,sway-rz+(l==='L'?.07:-.07));Y['lowerleg01'+l]=turn(k*1.9,0,0);Y['foot'+l]=turn(-k*.9,0,-sway+(l==='L'?-.07:.07))}o.shift=-.86*Math.sin(sway)};
    const spin=t=>o.spin=TAU*ez(t);
    if(style==='afro'){
      if(c<8){const up=ez(.5-.5*Math.cos(b),.12,.88),sw=Math.cos(b)*.10;legs(.16+.30*up+.06*bob,.16+.30*(1-up)+.06*bob,sw,-sw*.7);
        Y.spine03=turn(.04,(.5-up)*.7,sw*.8);Y.spine01=turn(0,(.5-up)*.4,0);Y.head=turn(-.22*up+.10,(up-.5)*.9,-sw);
        Y.upperarm01L=turn(-.55*(1-up),-.55*(1-up),-1.0+2.25*up);Y.lowerarm01L=bend(1,.75*(1-up));Y.upperarm01R=turn(-.15,0,.42+.12*bob);Y.lowerarm01R=bend(-1,.95)}
      else if(c<12){const p=b*2,sw=Math.sin(b)*.10;legs(.34+.12*bob,.34+.12*bob,sw,-sw*.8);Y.spine03=turn(.16,Math.sin(b)*.22,0);Y.spine01=turn(.06,0,0);Y.head=turn(-.12+.1*bob,Math.sin(b*.5)*.4,0);
        for(const[l,q,h]of[['L',1,0],['R',-1,Math.PI]]){Y['upperarm01'+l]=turn(-.55+.22*Math.sin(p+h),0,-q*.32);Y['lowerarm01'+l]=bend(q,1.35+.30*Math.cos(p+h))}}
      else{const t=(c-12)/2,h=ez(c,13.7,14.2);spin(t);legs(.12+.35*h,.12,.10*h,-.08*h);Y.spine03=turn(0,-.3*h,.05*h);Y.head=turn(-.25*h,.35*h,0);Y.upperarm01L=turn(-.3*(1-h),0,-.35+1.65*h);Y.lowerarm01L=bend(1,1.2*(1-h));Y.upperarm01R=turn(-.2,0,.35-.55*h);Y.lowerarm01R=bend(-1,1.1+.35*h)}}
    else{
      if(c<8){const k=c/2,L=Math.floor(k)%2===0,t=k%1,kick=Math.sin(Math.PI*ez(t,.05,.95)),pre=Math.sin(Math.PI*clamp(t*2.4,0,1))*.5;legs(.14+.10*bob,.14+.10*bob,0);const l=L?'L':'R',q=L?1:-1;
        Y['upperleg01'+l]=turn(-1.42*kick,0,q*.10);Y['lowerleg01'+l]=turn(.10+pre,0,0);Y['foot'+l]=turn(.35*kick,0,0);Y.root=turn(-.10*kick,q*.12*kick,0);o.hop=.07*Math.sin(Math.PI*clamp(t*2,0,1));
        Y.spine03=turn(-.12*kick,-q*.18*kick,q*.08*kick);Y.head=turn(.10,q*.12,-q*.12*kick);for(const[a,s]of[['L',1],['R',-1]]){Y['upperarm01'+a]=turn(-.10,0,s*(.62+.26*kick));Y['lowerarm01'+a]=bend(s,.30-.2*kick)}}
      else if(c<12){const f=Math.abs(Math.sin(b*2)),tw=Math.sin(b)*.35;legs(.42+.22*hit,.42+.22*hit,0);Y.root=turn(.16,tw,0);Y.spine03=turn(.12,-tw*.4,0);Y.head=turn(-.22+.25*f,-tw*.6,0);for(const[a,s]of[['L',1],['R',-1]]){Y['upperarm01'+a]=turn(.18,0,s*(.10+.70*f));Y['lowerarm01'+a]=bend(s,2.05)}}
      else{const t=(c-12)/2,h=ez(c,13.7,14.3)*(1-ez(c,15.6,16));spin(t);legs(.12,.14,0);if(h>0){Y.upperleg01L=turn(-.12-1.15*h,0,.12);Y.lowerleg01L=turn(.2,0,0);Y.footL=turn(-.45*h,0,0);Y.root=turn(-.10*h,0,-.06*h)}Y.head=turn(-.10*h,0,.12*h);
        Y.upperarm01L=turn(0,0,.70+.55*h);Y.upperarm01R=turn(0,0,-.70-.10*h);Y.lowerarm01L=bend(1,.12);Y.lowerarm01R=bend(-1,.15)}}
    return o}
  const D0={},SP={v:0};
  // paper confetti for the corner
  const CF=small?90:170,conf=new THREE.InstancedMesh(new THREE.PlaneGeometry(.035,.05),std({side:THREE.DoubleSide,roughness:.6,color:0xffffff}),CF),cfS=Array.from({length:CF},()=>({x:(R()-.5)*4.4,z:(R()-.5)*4.2,o:R(),v:.55+R()*.5,r:R()*9,w:2+R()*5}));
  {const c=new THREE.Color();for(let i=0;i<CF;i++)conf.setColorAt(i,c.set([0xff3f8e,0xffc41f,0x26b9c9,0x7ccf3b,0xf4f0e6,0xff6a2b][i%6]))}conf.frustumCulled=false;conf.visible=false;scene.add(conf);
  const cM=new THREE.Matrix4(),cQ=new Q(),cE=new THREE.Euler(),cV=V(),c1=V(1,1,1);
  function confetti(t,on){conf.visible=on;if(!on)return;for(let i=0;i<CF;i++){const p=cfS[i],h=4.2-((t*p.v+p.o*4.2)%4.2),fall=t*p.v+p.o*4.2>4.2||p.o*4.2<t*3;cV.set(him.position.x+p.x+Math.sin(t*p.w*.5+p.r)*.12,fall?Math.max(.012,h):-9,him.position.z+p.z);cQ.setFromEuler(cE.set(t*p.w+p.r,t*p.w*.7,p.r));conf.setMatrixAt(i,cM.compose(cV,cQ,c1))}conf.instanceMatrix.needsUpdate=true}
  let still=false;
  function animate(G,dt){
    const b=G.booze,t=G.t,k=clamp(b/8,0,1),show=G.mode==='won'||G.mode==='over',ease=r=>1-Math.exp(-dt*r);
    if(show&&emoW<.02){emo=G.mode==='won'?(still?'laugh_hard':'dance'):'cry';emoT=0}emoW+=((show?1:0)-emoW)*ease(3.5);emoT+=dt;
    const up=drinkAmt+=(clamp(G.swig*5,0,1)-drinkAmt)*ease(7),wS=clamp(k*1.25,0,1);
    // footfalls follow the ground covered, so shoes don't skate
    let dd=G.d-lastD;if(dd<0||dd>1)dd=0;lastD=G.d;const len=THREE.MathUtils.lerp(CL.walk.speed*CL.walk.duration,CL.walk_slouch.speed*CL.walk_slouch.duration,wS*.6);cyc+=dd*ZS/len*(1+.16*k*Math.sin(t*1.9));{const f=Math.floor(cyc*2+.1);if(f!==foot){foot=f;if(G.mode==='play')hear('step')}}
    // hiccups, bumps and squishes throw him off balance
    const jerk=G.v-lastV;lastV=G.v;if(Math.abs(jerk)>.3&&G.mode==='play'){trip=Math.max(trip,Math.min(1,.35+Math.abs(jerk)*.7));side=Math.sign(jerk)}if(G.safe>1.4&&G.mode==='play'){trip=1;side||=1}trip*=Math.exp(-dt*2.1);const tr=trip*trip*(3-2*trip);
    CL.walk.get(cyc,A);CL.walk_slouch.get(cyc+CL.walk_slouch.off,B);let y=THREE.MathUtils.lerp((A.y-1)*hipY+CL.walk.lift,(B.y-1)*hipY+CL.walk_slouch.lift,wS);for(const n of ORDER)A[n].slerp(B[n],wS);
    if(emoW>.01&&emo!=='dance'){const c=CL[emo],e=emoW*emoW*(3-2*emoW);c.get(emoT/c.duration,B);for(const n of ORDER)A[n].slerp(B[n],e);y=THREE.MathUtils.lerp(y,(B.y-1)*hipY+c.lift,e)}
    const live=1-emoW,S=Math.sin(cyc*TAU),wob=Math.pow(k,.8)*1.75*live,sL=clamp(G.v*.5,-.5,.5)*live,n1=Math.sin(t*1.7),n2=Math.sin(t*1.13+1),n3=Math.sin(t*2.3+2);
    X.root=turn(0,-sL*.2+n2*.10*wob,-sL*.10-n1*.035*wob);X.spine04=turn(.05*wob+tr*.24,n2*.06*wob,(n1*.10*wob)+sL*.12+side*tr*.12);X.spine03=turn(.04*wob+tr*.20-up*.05,n2*.07*wob,n1*.07*wob+side*tr*.10);X.spine01=turn(tr*.10-up*.12,0,-n1*.06*wob);
    X.neck01=turn(-tr*.12-up*.16,0,-n1*.06*wob);X.head=turn(-tr*.18-up*.32+n3*.09*wob,n2*.24*wob*(1-up),-n1*.10*wob+n3*.13*wob);
    // he widens his stance and catches himself sideways
    const cross=Math.max(0,n1)*.10*wob,w=.045*wob+tr*.05;X.upperleg01L=turn(-tr*.14,0,w-cross*Math.max(0,S)+Math.max(0,-sL)*.22);X.upperleg01R=turn(-tr*.14,0,-w+cross*Math.max(0,-S)-Math.max(0,sL)*.22);X.lowerleg01L=X.lowerleg01R=turn(tr*.30,0,0);X.footL=turn(-tr*.14,0,-w);X.footR=turn(-tr*.14,0,w);
    X.upperarm01L=turn(-tr*.55,0,(.16+.10*n3)*wob+tr*.85+Math.max(0,sL)*.3);X.lowerarm01L=turn(-.18*wob-tr*.35,0,0);
    applyAll(A,X);
    // right arm nurses the bag, then tips it back
    const hold=turn(-.12-S*.10*live-tr*.35,0,.50-k*.12-tr*.45),fore=turn(-.62-tr*.2,0,.12),dA=turn(-.188,1.128,-.832),dF=turn(-1.049,0,.062),mix=(n,a,d,m)=>{const r=rest[n];q1.copy(r.p).multiply(bones[n].quaternion).multiply(q2.copy(r.q).invert()).multiply(q2.copy(r.p).invert());q1.slerp(a,m).slerp(d,up);setT(n,q1)};
    const g=1-emoW*(emo==='cry'?.75:emo==='dance'?0:.45);mix('clavicleR',ID,ID,.5);mix('upperarm01R',hold,dA,.72*g);mix('lowerarm01R',fore,dF,.8*g);if(up>.01||g>.5)mix('wristR',ID,ID,.8);
    for(let i=2;i<6;i++)for(let j=1;j<4;j++){pose(`finger${i}-${j}R`,0,0,j===1?.75:.95);pose(`finger${i}-${j}L`,0,0,-(j===1?.18:.28)-tr*-.1)}pose('finger1-1R',-.35,.3,.2);
    let hop=0,shift=0,dSpin=0,dE=0;if(emo==='dance'&&emoW>.01){dE=emoW*emoW*(3-2*emoW);const Y={},o=dance((emoT-.55)*BPM/60,worn,Y);hop=o.hop;shift=o.shift;dSpin=o.spin;
      for(const n of ORDER){const r=rest[n];q3.copy(r.p).invert().multiply(Y[n]||ID).multiply(r.p).multiply(r.q);bones[n].quaternion.slerp(q3,dE)}
      body.position.y=0;him.updateMatrixWorld(true);y=THREE.MathUtils.lerp(y,hop-low(),dE);lift*=1-dE}
    body.position.y=y;body.position.x=-shift*dE;him.updateMatrixWorld(true);const lo=dE>.5?0.01:low()+body.position.y;lift+=((lo<0?-lo:lo>.02&&tr>.05?-lo+.01:0)-lift)*ease(22);body.position.y+=lift;him.updateMatrixWorld(true);
    const S1=S,h=wp('finger3-1R').lerp(wp('finger3-2R'),.55),head=wp('head'),mouth=head.clone().add(V(0,.055,-.11)),dir=mouth.sub(h).normalize(),upv=V(.10+.06*S,1,-.05).normalize().lerp(dir,up).normalize();
    grip(upv);
    him.position.set(G.x*XS,G.x>1.05?DROP:0,-G.d*ZS);him.rotation.set(0,0,-G.lean*.62*live,'YXZ');twirl=Math.max(0,twirl-dt/1.5);him.rotation.y=-clamp(G.v*.32,-.4,.4)+TAU*twirl*twirl*(3-2*twirl)+dE*(Math.PI*.90)+(dE>.5?dSpin:0);confetti(emoT,emo==='dance'&&emoW>.05&&G.mode==='won');if(spin)spin.rotation.y+=dt*(3+G.booze*2+up*26+tr*20);
    dirt.l.value+=((G.dirty>0?1:0)-dirt.l.value)*Math.min(1,dt*9);dirt.r.value+=((G.dirty>1?1:0)-dirt.r.value)*Math.min(1,dt*9)}

  /* ---- things on the pavement ---- */
  const live=new Map(),puff=(()=>{const k=document.createElement('canvas');k.width=k.height=64;const g=k.getContext('2d'),r=g.createRadialGradient(32,32,0,32,32,32);r.addColorStop(0,'rgba(255,240,220,.5)');r.addColorStop(1,'rgba(255,240,220,0)');g.fillStyle=r;g.fillRect(0,0,64,64);return new THREE.CanvasTexture(k)})();
  const flyM=new THREE.MeshBasicMaterial({color:0x080606}),flyG=new THREE.SphereGeometry(.0055,5,4);
  /* ---- everyone else: people, a dog, pigeons, passing cars ---- */
  const poser=root=>{const B={},Z={};root.updateMatrixWorld(true);root.traverse(o=>{if(o.isBone)B[o.name]=o});const inv=root.getWorldQuaternion(new THREE.Quaternion()).invert();for(const n in B)Z[n]={q:B[n].quaternion.clone(),p:inv.clone().multiply(B[n].parent.getWorldQuaternion(new THREE.Quaternion()))};
    const t=new THREE.Quaternion(),e=new THREE.Euler();return{B,Z,set(n,k){const r=Z[n];B[n].quaternion.copy(r.p).invert().multiply(k).multiply(r.p).multiply(r.q)},turn(n,x,y,z){this.set(n,t.setFromEuler(e.set(x,y,z,'YXZ')))}}};
  const crowd=(()=>{
    const AN={};for(const o of[...animals.scene.children])AN[o.name]=o;
    // -- dog: skin plus shells of fur
    const dogG=new THREE.Group(),dg=AN.dogrig;dogG.add(dg,blob(.5,.95,.5));dogG.visible=false;scene.add(dogG);const D=poser(dg);
    {let sk;each(dg,m=>{m.frustumCulled=false;m.castShadow=true;if(m.material.name==='fur')sk=m;else{m.material=std({color:0x080606,roughness:.2});}});
      const N=small?7:12,fur=i=>{const k=i/N,q=std({vertexColors:true,roughness:.95,envMapIntensity:.5});q.onBeforeCompile=c=>{c.vertexShader=c.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>',`vO=position;float ln=.020*smoothstep(.02,.16,position.y)*(1.-.75*smoothstep(-.42,-.54,position.z))*(1.+.7*smoothstep(.30,.40,position.z));vec3 transformed=position+normalize(normal+vec3(0.,-.55,.75)*${k.toFixed(3)})*ln*${k.toFixed(3)};`);
          c.fragmentShader=c.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vO;'+NOISE).replace('#include <color_fragment>',`#include <color_fragment>\nfloat f=n3(vO*vec3(330.,330.,170.))*.62+n3(vO*vec3(120.,120.,60.))*.38;${i?`if(f<${(.30+k*.36).toFixed(3)})discard;`:''}diffuseColor.rgb*=mix(.45,1.25,${k.toFixed(3)})*mix(.8,1.2,n3(vO*22.));`)};q.customProgramCacheKey=()=>'fur'+i;return q};
      sk.material=fur(0);for(let i=1;i<=N;i++){const o=new THREE.SkinnedMesh(sk.geometry,fur(i));o.bind(sk.skeleton,sk.bindMatrix);o.frustumCulled=false;o.receiveShadow=true;sk.parent.add(o)}}
    let dYaw=0,dx0=0;
    function dog(G,dt){const d=G.dog;dogG.visible=!!d;if(!d)return;const far=d.left<=0,t=G.t*(far?15:10.5),a=far?.62:.42,x=d.x*XS,vx=dt>0?(x-dx0)/dt:0;dx0=x;dYaw+=(clamp(-vx*.32,-.5,.5)-dYaw)*Math.min(1,dt*6);
      dogG.position.set(x,Math.abs(Math.sin(t))*.018,-d.z*ZS);dogG.rotation.y=dYaw;
      const leg=(s,f,o)=>{const p=t+o,w=Math.sin(p),l=Math.max(0,Math.cos(p));if(f){D.turn('fu'+s,w*a,0,0);D.turn('fl'+s,-l*.85,0,0);D.turn('fp'+s,-l*.5+Math.max(0,-w)*.3,0,0)}else{D.turn('bu'+s,w*a*.9+l*.18,0,0);D.turn('bl'+s,-l*.65-Math.max(0,-w)*.12,0,0);D.turn('bp'+s,l*.35-Math.max(0,-w)*.35,0,0)}};
      leg('L',1,0);leg('R',0,0);leg('R',1,Math.PI);leg('L',0,Math.PI);
      D.turn('hips',Math.sin(t*2)*.03,Math.sin(t)*.05,0);D.turn('neck',-.05+Math.sin(t*2)*.05,Math.sin(G.t*.8)*.22,0);D.turn('dhead',.10,Math.sin(G.t*.8)*.25,Math.sin(G.t*1.3)*.08);
      const ear=.35*Math.abs(Math.sin(t));D.turn('earL',0,0,ear);D.turn('earR',0,0,-ear);const wag=Math.sin(G.t*13);D.turn('tail1',0,wag*.35,wag*.12);D.turn('tail2',0,wag*.45,0)}
    // -- pigeons
    const birdM=std({color:new THREE.Color(1.05,.92,.80),vertexColors:true,roughness:.5,side:THREE.DoubleSide,envMapIntensity:.8}),strip=n=>{const m=AN[n];let g;each(m,q=>g=q.geometry.clone());for(const a of Object.keys(g.attributes))if(!/position|normal|color/.test(a))g.deleteAttribute(a);const c=g.attributes.color,f=new Float32Array(c.count*3);for(let i=0;i<c.count;i++)f.set([c.getX(i),c.getY(i),c.getZ(i)],i*3);g.setAttribute('color',new THREE.BufferAttribute(f,3));return g.index?g.toNonIndexed():g};
    const sit=mergeGeometries(['pigeon','pigeonlegs','pfoldL','pfoldR'].map(strip)),fly=strip('pigeon'),wL=strip('pwingL'),wR=strip('pwingR'),birds=[];
    function flock(E){for(const b of birds)scene.remove(b.g);birds.length=0;for(let z=16+R()*10;z<E-4;z+=20+R()*16){const cx=(R()-.5)*2,n=3+R()*(small?3:5);for(let i=0;i<n;i++){const g=new THREE.Group(),a=new THREE.Mesh(sit,birdM),f=new THREE.Group(),l=new THREE.Mesh(wL,birdM),r=new THREE.Mesh(wR,birdM);f.add(new THREE.Mesh(fly,birdM),l,r);l.position.set(.03,.17,0);r.position.set(-.03,.17,0);f.visible=false;a.castShadow=l.castShadow=r.castShadow=true;g.add(a,f);g.scale.setScalar(1.12+R()*.15);g.position.set(clamp(cx+(R()-.5)*1.5,-1.9,1.6),0,-(z+(R()-.5)*2.2)*ZS);g.rotation.y=R()*TAU;scene.add(g);birds.push({g,a,f,l,r,p:R()*9,w:2.3+R()*1.5,v:null,t:0})}}}
    function peck(G,dt,pz,px){let up=0;for(const b of birds){const g=b.g,dz=pz-g.position.z;g.visible=dz>-5&&dz<45&&b.t<4.5;if(!g.visible||dt<=0)continue;
        if(!b.v){const d=Math.hypot(dz,px-g.position.x);if(d<b.w&&G.mode==='play'){b.v=V((g.position.x-px)*1.1+(R()-.5)*1.6+(R()<.5?1.6:-.4),2.2+R()*1.3,-3.6-R()*2);b.a.visible=false;b.f.visible=true;up++;continue}
          const q=(G.t*.55+b.p)%3;b.a.rotation.x=q<1?-.62*Math.abs(Math.sin(q*Math.PI*3)):0;if(q>1.4&&q<2.2){g.translateZ(-dt*.16);b.a.position.y=.004*Math.abs(Math.sin(G.t*18))}if(q>2.7)g.rotation.y+=dt*(b.p%1-.5)*4;if(g.position.x<-1.95||g.position.x>1.7)g.rotation.y=g.position.x>0?Math.PI/2:-Math.PI/2}
        else{b.t+=dt;b.v.y+=dt*(b.t<.8?1.4:-.2);g.position.addScaledVector(b.v,dt);if(g.position.x<-1.9){g.position.x=-1.9;b.v.x=Math.abs(b.v.x)}g.rotation.y=Math.atan2(-b.v.x,-b.v.z);const w=Math.sin(G.t*46+b.p);b.l.rotation.z=.25+w*.95;b.r.rotation.z=-.25-w*.95;b.f.rotation.x=.35}}if(up)hear('flap',up)}
    // -- passing cars, one way, like the parked ones
    const cars=[];for(const[k,c,tx]of[['sedan',0xd99a08,1],['suv',0x1b1d21,0],['van',0xd6d4cd,0],['sedan',0x7c8086,0]]){const g=new THREE.Group();for(const[n,geo]of CAR[k]){const m=new THREE.Mesh(geo,n==='paint'?(()=>{const q=dusty(CM.paint.clone());q.color.set(c);shiny.push(q);return q})():n==='tail'?CM.tailOn:CM[n]);m.castShadow=/paint|tyre/.test(n);g.add(m)}if(tx)g.add(new THREE.Mesh(taxiG,taxiM));const b=blob(2.5,5.4,.72);b.position.y=.012;g.add(b);g.visible=false;scene.add(g);cars.push({g,on:0,v:0,wait:R()*3+cars.length*3.2})}
    function traffic(G,dt,pz){if(dt<=0)return;for(const c of cars){if(!c.on){if((c.wait-=dt)<0){const lane=R()<.5?4.95:7.35,z=pz+16;if(cars.some(o=>o.on&&o.x===lane&&Math.abs(o.g.position.z-z)<11))c.wait=1;else{c.on=1;c.x=lane;c.v=6.5+R()*3;c.g.position.set(lane,DROP,z);c.g.visible=true;c.h=0}}continue}
        const near=cars.find(o=>o!==c&&o.on&&o.x===c.x&&o.g.position.z<c.g.position.z&&c.g.position.z-o.g.position.z<9);const v=near?Math.min(c.v,near.v):c.v;c.g.position.z-=v*dt;c.g.position.y=DROP+Math.sin(G.t*9+c.x)*.004;if(!c.h&&c.g.position.z<pz+9){c.h=1;hear('car',c.x)}if(c.g.position.z<pz-95){c.on=0;c.g.visible=false;c.wait=1+R()*6}}}
    // -- people
    const folk=[],SPEC={suit:{h:1.08},worker:{h:1.0},jogger:{h:1.13,run:1,hair:0x6b4a32},casual:{h:1.0,hair:0x33251c},dad:{h:1.05},lady:{h:1.07}};
    async function load(gltf){for(const n of Object.keys(SPEC)){try{const root=(await model(await grab(n+'.json'))).scene;add(n,root)}catch(e){console.warn('person',n,e.message)}}}
    function add(n,root){const g=new THREE.Group(),p=poser(root),sp=SPEC[n],pat=k=>root.worldToLocal(p.B[k].getWorldPosition(V()));g.add(root,blob(.72,.62,.5));
      each(root,m=>{m.castShadow=true;m.receiveShadow=true;m.frustumCulled=false;const q=m.material;q.metalness=0;q.envMapIntensity=.7;if(q.name==='hair'){q.alphaTest=.38;q.transparent=false;q.side=THREE.DoubleSide;q.roughness=.7;if(sp.hair)q.color.set(sp.hair).multiplyScalar(1.6)}if(q.name==='brow'){q.alphaTest=.4;q.transparent=false}if(q.name==='skin')q.roughness=.62;if(q.name==='fit')q.roughness=.9;q.needsUpdate=true});
      const hipY=pat('root').y,clip=(id,o,ph)=>{const c=CL[id];c.get(ph,o);return c};
      // same recordings, re-aimed for this person's build
      const aims={};for(const id of['walk','walk_slouch','run']){const c=CL[id],A={};for(const m of c.bones){const e=/^(Left|Right)(.*)/.exec(m),q=new Q();if(c.dir[m]&&e){const l=e[1][0],k=e[2]==='Hand'?'ForeArm':e[2],d=pat(NEXT[k]+l).sub(pat(MAP[e[1]+k])).normalize();q.setFromUnitVectors(d,V(...c.dir[m]).normalize())}if(c.bias[m]&&e?.[2]!=='Foot')q.premultiply(new Q(...c.bias[m]).normalize());A[MAP[m]]=c.aim[MAP[m]].clone().invert().multiply(q)}aims[id]=A}
      const o={},pose=(id,ph,look=0)=>{const c=clip(id,o,ph),A=aims[id];for(const b of ORDER)o[b].multiply(A[b]);if(look)o.head.premultiply(q3.setFromAxisAngle(Yax,look));for(const b of ORDER){const d=DAD[b];q3.copy(d?o[d]:ID).invert().multiply(o[b]);p.set(b,q3)}return(o.y-1)*hipY};
      const lift={};for(const id of Object.keys(aims)){let m=1e9;for(let k=0;k<1;k+=.05){const y=pose(id,k);root.position.y=0;g.updateMatrixWorld(true);for(const f of['footL','footR'])m=Math.min(m,y+Math.min(g.worldToLocal(p.B[f].localToWorld(V(0,.12,0))).y-.012,pat(f).y-.082))}lift[id]=-m}const fc=face(root);
      g.scale.setScalar(sp.h);g.visible=false;scene.add(g);folk.push({n,g,root,face:fc,B:p.B,set:p.set.bind(p),pose,lift,sp,ph:R(),on:0,look:0,step:0})}
    const Yax=V(0,1,0);
    function people(G,dt,pz,px){
      // the rules own whoever shares our pavement; the rest stroll across the street
      const mine=G.folk||[];for(const f of folk){f.used=0;if(G.mob?.some(q=>q.k==='skate'&&q.n===f.n)){f.used=1;f.far=0}}
      for(const m of mine){let f=folk.find(f=>f.n===m.n);if(!f)continue;f.used=1;f.far=0;const id=m.v>3.5?'run':f.n==='dad'?'walk_slouch':'walk',c=CL[id],d=Math.hypot(m.x*XS-px,-m.z*ZS-pz);f.g.visible=(m.z-G.d)*ZS>-7&&(m.z-G.d)*ZS<48;if(!f.g.visible)continue;
        f.ph+=(dt*Math.abs(m.v)*ZS)/(c.speed*c.duration*f.sp.h);const want=d<5&&m.z>G.d?clamp(Math.atan2(px-m.x*XS,pz+m.z*ZS),-1,1):0;f.look+=(want-f.look)*Math.min(1,dt*5);f.root.position.y=f.pose(id,f.ph,f.look)+f.lift[id];f.g.position.set(m.x*XS,0,-m.z*ZS);f.g.rotation.set(0,clamp((m.vx||0)*.5,-.6,.6),m.shove?Math.sin(m.shove*6)*.12*m.shove:0)}
      let k=0;for(const f of folk){if(f.used)continue;if(k++>=(small?1:3)){f.g.visible=false;f.far=0;continue}
        if(!f.far||f.g.position.z>pz+6||f.g.position.z<pz-46){const back=R()<.5;f.far=back?-1:1;f.g.position.set(FAR-.7-R()*1.3,0,pz-(f.seen?(back?1:42)+R()*4:8+R()*30));f.g.rotation.set(0,back?Math.PI:0,0);f.seen=1}
        const id=f.sp.run?'run':'walk',c=CL[id],v=c.speed*f.sp.h*(id==='run'?.85:.9);f.g.visible=true;f.ph+=dt*v/(c.speed*c.duration*f.sp.h);f.g.position.z+=dt*v*f.far;f.root.position.y=f.pose(id,f.ph)+f.lift[id]}}
    // -- steam off the manholes
    const puffs=Array.from({length:small?8:14},()=>{const q=new THREE.Sprite(new THREE.SpriteMaterial({map:puff,transparent:true,depthWrite:false,opacity:0,color:0xffe2c4}));scene.add(q);return q});
    function vent(G,pz){const l=steam.filter(s=>s[1]<pz+3&&s[1]>pz-45).slice(0,2);puffs.forEach((q,i)=>{const s=l[i%2];q.visible=!!s;if(!s)return;const a=(G.t*.16+i/puffs.length)%1;q.position.set(s[0]+Math.sin(G.t*.7+i*2.1)*.25*a-.5*a,DROP+.1+a*2.6,s[1]+Math.cos(i*5.3+G.t*.5)*.3*a);q.scale.setScalar(.5+a*2.3);q.material.opacity=.36*Math.sin(Math.PI*Math.min(1,a*1.25))**1.0*(a>.8?(1-a)*5:1);q.material.rotation=i+G.t*.1})}
    return{load,folk,birds,cars,dogG,reset(){flock(blockLen);for(const c of cars){c.on=0;c.g.visible=false;c.wait=R()*7}for(const f of folk){f.far=0;f.seen=0}},update(G,dt){const pz=-G.d*ZS,px=G.x*XS;dog(G,dt);peck(G,dt,pz,px);traffic(G,dt,pz);people(G,dt,pz,px);vent(G,pz)}}})();
  /* ---- hazards: a burst hydrant, a skateboarder, a pavement sweeper ---- */
  const hazard=(()=>{
    const N={};for(const o of[...HZ.children])N[o.name]=o;each(HZ,m=>{m.castShadow=m.receiveShadow=true;const q=m.material;if(q.name==='swpaint'){q.envMapIntensity=1.2;q.roughness=.38}if(q.name==='swbristle')q.side=THREE.DoubleSide;if(q.name==='swlamp')q.emissiveIntensity=2.2;if(q.name==='swglass'){q.envMapIntensity=1.6}});
    const sw=new THREE.Group();sw.add(N.sweeper,N.beacon,N.brushL,N.brushR,blob(1.5,2.6,.75));sw.scale.setScalar(.86);sw.visible=false;scene.add(sw);let lamp;each(N.beacon,m=>lamp=m.material);
    const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:puff,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,color:0xff8a1e}));glow.position.copy(N.beacon.position);{const b=new THREE.Box3().setFromObject(N.beacon);b.getCenter(glow.position);sw.worldToLocal(glow.position)}sw.add(glow);
    const dust=Array.from({length:small?5:9},()=>{const q=new THREE.Sprite(new THREE.SpriteMaterial({map:puff,transparent:true,depthWrite:false,color:0xd9bd9a}));sw.add(q);return q});
    const bd=N.board;bd.visible=false;scene.add(bd);
    // water: droplets on arcs from the nozzle across to the wall
    const W1=small?420:900,wg=new THREE.BufferGeometry(),wa=new Float32Array(W1*4);for(let i=0;i<W1;i++)wa.set([R(),R(),R(),R()],i*4);wg.setAttribute('position',new THREE.BufferAttribute(new Float32Array(W1*3),3));wg.setAttribute('s',new THREE.BufferAttribute(wa,4));
    const wm=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{t:{value:0},on:{value:0},h:{value:600},m:{value:puff}},vertexShader:`attribute vec4 s;uniform float t,on,h;varying float a;void main(){float u=fract(t*(.95+s.y*.25)+s.x),k=u*.82;vec3 v=vec3(-5.4-s.z*1.3,1.9+s.w*1.5,(s.y-.5)*1.5);vec3 p=vec3(-.12,.47,0.)+v*k;p.y-=4.9*k*k;p.xz+=(vec2(s.z,s.w)-.5)*.10*(1.+u*3.);if(p.x<-3.25)p.x=-3.25-(p.x+3.25)*.25;p.y=max(p.y,.02);a=on*smoothstep(0.,.04,u)*(1.-u*.55);vec4 q=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*q;gl_PointSize=h*(.030+.075*u+.03*s.z)/-q.z;}`,fragmentShader:`uniform sampler2D m;varying float a;void main(){float k=texture2D(m,gl_PointCoord).a;gl_FragColor=vec4(vec3(.86,.93,1.)*1.05,k*a*.95);if(gl_FragColor.a<.01)discard;}`});
    const water=new THREE.Points(wg,wm);water.frustumCulled=false;const spray=new THREE.Group();spray.add(water);spray.visible=false;scene.add(spray);
    const wet=new THREE.Mesh(new THREE.CircleGeometry(1,40).rotateX(-Math.PI/2),std({color:0x0b0d10,roughness:.045,transparent:true,opacity:.62,envMapIntensity:1.5,depthWrite:false}));wet.scale.set(1.75,1,.95);wet.position.set(-1.65,.007,0);wet.receiveShadow=true;spray.add(wet);
    {const p=wet.geometry.attributes.position;for(let i=1;i<p.count;i++){const a=(i-1)/40*TAU,k=.86+.09*Math.sin(a*3+1)+.07*Math.sin(a*7);p.setX(i,p.getX(i)*k);p.setZ(i,p.getZ(i)*k)}}
    const mist=Array.from({length:5},()=>{const q=new THREE.Sprite(new THREE.SpriteMaterial({map:puff,transparent:true,depthWrite:false,color:0xdfe9f2}));spray.add(q);return q});
    let beep=0;const q=new Q(),rider=(f,G,m)=>{ // side-on, knees soft, arms out for balance
      const w=Math.sin(G.t*2.6),k=.62+.10*Math.sin(G.t*3.7),T2={spine04:turn(.12,.12,0),spine03:turn(.14,.25,w*.06),spine01:turn(0,.2,0),neck01:turn(-.1,.35,0),head:turn(-.1,.5,0),upperarm01L:turn(-.2,0,.45+w*.16),upperarm01R:turn(-.1,0,-.35+w*.16),lowerarm01L:bend(1,.4),lowerarm01R:bend(-1,.5),upperleg01L:turn(-k,0,.24),lowerleg01L:turn(k*1.9,0,0),footL:turn(-k*.9,0,-.24),upperleg01R:turn(-k,0,-.24),lowerleg01R:turn(k*1.9,0,0),footR:turn(-k*.9,0,.24)};
      for(const n of ORDER)f.set(n,T2[n]||ID);f.root.position.y=0;f.g.rotation.set(0,-Math.PI/2+.25+(m.vx||0)*.2,0,'YXZ');f.g.updateMatrixWorld(true);let y=1e9;for(const n of['footL','footR'])y=Math.min(y,f.g.worldToLocal(f.B[n].getWorldPosition(V())).y);f.root.position.y=.075-y+.125/f.sp.h};
    return{update(G,things,dt,pz){
      const s=G.mob?.find(m=>m.k==='sweeper'),dz=s?(s.z-G.d)*ZS:99;sw.visible=!!s&&dz<52&&dz>-9;if(sw.visible){sw.position.set(s.x*XS,Math.sin(G.t*31)*.0025,-s.z*ZS);sw.rotation.z=Math.sin(G.t*17)*.002;N.brushL.rotation.y=G.t*9;N.brushR.rotation.y=-G.t*9;const f=Math.pow(Math.max(0,Math.sin(G.t*7)),3);lamp.emissiveIntensity=.4+7*f;glow.scale.setScalar(.35+.9*f);glow.material.opacity=.15+.8*f;
        dust.forEach((p,i)=>{const a=(G.t*.9+i/dust.length)%1,l=i%2?1:-1;p.position.set(l*(.45+a*.45),.06+a*.32,1.05+Math.sin(i*4)*.25-a*.5);p.scale.setScalar(.18+a*.6);p.material.opacity=.30*Math.sin(Math.PI*a)});
        if(dt>0&&G.mode==='play'&&dz<26&&(beep-=dt)<0){beep=.85;hear('beep',dz)}}
      const k=G.mob?.find(m=>m.k==='skate'),f=k&&crowd.folk.find(f=>f.n===k.n);bd.visible=!!f;if(f){f.used=2;const z=-k.z*ZS;f.g.visible=true;f.g.position.set(k.x*XS,0,z);rider(f,G,k);bd.position.set(k.x*XS,0,z);bd.rotation.set(0,clamp((k.vx||0)*.35,-.3,.3),clamp(-(k.vx||0)*.12,-.12,.12))}
      let n=null;for(const o of things)if(o.k==='spout'&&(o.z-G.d)*ZS>-5&&(!n||o.z<n.z))n=o;spray.visible=!!n&&(n.z-G.d)*ZS<50;if(spray.visible){spray.position.set(n.x*XS,0,-n.z*ZS);wm.uniforms.t.value=G.t%1000;wm.uniforms.on.value+=((n.on?1:.0)-wm.uniforms.on.value)*Math.min(1,dt*9);wm.uniforms.h.value=rt.height*1.15;const o=wm.uniforms.on.value;mist.forEach((p,i)=>{const a=(G.t*.7+i/5)%1;p.position.set(-1.2-i*.42,.15+a*.7,Math.sin(i*3+G.t)*.3);p.scale.setScalar(.6+a*1.2);p.material.opacity=.20*o*Math.sin(Math.PI*a)})}}}})();
  function make(o){const g=new THREE.Group();
    if(o.k==='poop'){const m=P[pick(['poop0','poop0','poop1','poop2'])].clone(),s=o.r*XS*1.12;m.position.set(0,0,0);m.scale.set(s,s*(.95+R()*.25),s);m.rotation.y=R()*6;g.add(m);g.userData.m=m;g.add(blob(s*2.7,s*2.7,.5));
      if(o.steam){g.userData.st=[0,1,2].map(i=>{const q=new THREE.Sprite(new THREE.SpriteMaterial({map:puff,transparent:true,depthWrite:false,opacity:.3}));g.add(q);return q})}
      g.userData.fl=[0,1,2].map(()=>{const f=new THREE.Mesh(flyG,flyM);g.add(f);return f})}
    else{const m=P[o.k==='spout'?'hydrant':o.k].clone();m.position.set(0,0,0);m.scale.setScalar(o.k==='coffee'?2.1:1);m.rotation.y=o.k==='coffee'?.4:o.k==='hydrant'||o.k==='spout'?Math.PI:R()*6;g.add(m);if(o.k!=='coffee')g.add(blob(.75,.75,.6));if(o.k==='coffee'){const l=new THREE.Sprite(new THREE.SpriteMaterial({map:puff,transparent:true,depthWrite:false,opacity:.55,blending:THREE.AdditiveBlending,color:0xffd9a0}));l.scale.setScalar(1.1);l.position.y=.18;g.add(l)}}
    g.position.set(o.x*XS,.0,-o.z*ZS);scene.add(g);return g}
  function sync(G,things,dt){
    const now=new Set();
    for(const o of things){const dz=(o.z-G.d)*ZS;if(o.gone||dz<-6||dz>62)continue;now.add(o);let g=live.get(o);if(!g)live.set(o,g=make(o));const u=g.userData;
      if(o.flat&&!u.flat){u.flat=1;u.m.visible=false;const s=P.splat.clone();s.position.set(0,.004,0);s.scale.set(o.r*XS*1.5,o.r*XS*1.2,o.r*XS*1.9);s.rotation.y=R()*6;g.add(s)}
      if(u.st)u.st.forEach((q,i)=>{const a=(G.t*.42+i/3+o.x)%1;q.position.set(Math.sin(G.t*1.3+i*2)*.03,.16+a*.42,0);q.scale.setScalar(.10+a*.26);q.material.opacity=.34*Math.sin(a*Math.PI)});
      if(u.fl){const n=dz<11;u.fl.forEach((f,i)=>{f.visible=n;const t=G.t*(3.1+i*.7)+o.x*40+i*2.1;f.position.set(Math.cos(t)*.17,.22+Math.sin(t*1.63)*.09,Math.sin(t*.87)*.17)})}
      if(o.k==='coffee')g.position.y=.05+Math.sin(G.t*2.6)*.025,g.rotation.y=G.t*.9}
    for(const[o,g]of live)if(!now.has(o)){scene.remove(g);g.traverse(m=>{if(m.isSprite)m.material.dispose()});live.delete(o)}
    crowd.update(G,dt);hazard.update(G,things,dt,-G.d*ZS)}

  /* ---- lens: glow, grade, and what the drink does to his eyes ---- */
  const rt=new THREE.WebGLRenderTarget(4,4,{type:THREE.HalfFloatType,samples:small?2:4,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter});rt.depthTexture=new THREE.DepthTexture(4,4,THREE.UnsignedIntType);
  const mir=new THREE.WebGLRenderTarget(4,4,{type:THREE.HalfFloatType,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter});U.mir.value=mir.texture;const mc=new THREE.PerspectiveCamera(),pl=new THREE.Plane(),pv=new THREE.Vector4(),pq=new THREE.Vector4();mc.matrixAutoUpdate=true;
  function mirror(){ // the street upside down, seen from under the pavement, kept only where it stands above ground
    cam.updateMatrixWorld();const e=cam.matrixWorld,p=V().setFromMatrixPosition(e),f=V(0,0,-1).transformDirection(e),u=V(0,1,0).transformDirection(e);p.y*=-1;f.y*=-1;u.y*=-1;mc.position.copy(p);mc.up.copy(u);mc.lookAt(p.clone().add(f));mc.updateMatrixWorld();mc.matrixWorldInverse.copy(mc.matrixWorld).invert();mc.projectionMatrix.copy(cam.projectionMatrix);
    U.tm.value.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(mc.projectionMatrix).multiply(mc.matrixWorldInverse);
    pl.set(V(0,1,0),.02).applyMatrix4(mc.matrixWorldInverse);pv.set(pl.normal.x,pl.normal.y,pl.normal.z,pl.constant);const m=mc.projectionMatrix.elements;pq.set((Math.sign(pv.x)+m[8])/m[0],(Math.sign(pv.y)+m[9])/m[5],-1,(1+m[10])/m[14]);pv.multiplyScalar(2/pv.dot(pq));m[2]=pv.x;m[6]=pv.y;m[10]=pv.z+1;m[14]=pv.w;mc.projectionMatrixInverse.copy(mc.projectionMatrix).invert();
    const hid=[];const h=o=>{if(o&&o.visible){o.visible=false;hid.push(o)}};for(const o of block.children)if(o.userData.floor)h(o);h(curls[1]);scene.traverse(o=>{if(o.isSprite||o.material===blobM)h(o)});
    gl.shadowMap.autoUpdate=false;gl.setRenderTarget(mir);gl.clear();gl.render(scene,mc);gl.shadowMap.autoUpdate=true;for(const o of hid)o.visible=true}
  // where surfaces meet, light can't get in: found from the depth picture, plus a short feeler towards the sun
  const aoU={d:{value:rt.depthTexture},P:{value:new THREE.Matrix4()},I:{value:new THREE.Matrix4()},s:{value:V()},N:{value:14}},full='out vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
  const ao0=new THREE.WebGLRenderTarget(4,4,{depthBuffer:false}),ao1=new THREE.WebGLRenderTarget(4,4,{depthBuffer:false});
  const aoM=new THREE.ShaderMaterial({depthTest:false,depthWrite:false,glslVersion:THREE.GLSL3,uniforms:aoU,vertexShader:full,fragmentShader:`precision highp float;in vec2 v;out vec4 o;uniform highp sampler2D d;uniform mat4 P,I;uniform vec3 s;uniform int N;
    vec3 at(vec2 u){vec2 S=vec2(textureSize(d,0));u=(floor(u*S)+.5)/S;vec4 q=I*vec4(vec3(u,textureLod(d,u,0.).r)*2.-1.,1.);return q.xyz/q.w;}
    void main(){vec2 v0=(floor(gl_FragCoord.xy)*2.+.5)/vec2(textureSize(d,0));float z=textureLod(d,v0,0.).r;if(z>.99999){o=vec4(1.);return;}vec3 p=at(v0);float far=-p.z;if(far>55.){o=vec4(1.);return;}vec2 t=1./vec2(textureSize(d,0));
      vec3 l=p-at(v0-vec2(t.x,0.)),r=at(v0+vec2(t.x,0.))-p,b=p-at(v0-vec2(0.,t.y)),u=at(v0+vec2(0.,t.y))-p;vec3 n=normalize(cross(abs(l.z)<abs(r.z)?l:r,abs(b.z)<abs(u.z)?b:u));
      float a=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),occ=0.;float k=P[1][1]*.5/far,as=float(textureSize(d,0).y)/float(textureSize(d,0).x);
      for(int i=0;i<N;i++){float f=(float(i)+a)/float(N),R=(i%2==0?.38:1.5),h=(a+float(i)*.381966)*6.2832;vec2 q=v0+vec2(cos(h)*as,sin(h))*min(k*R*mix(.08,1.,f),.22);vec3 w=at(q)-p;float m=dot(w,w);occ+=max(0.,dot(w,n)-.012-far*.0016)/(m+.02)*R*smoothstep(R*R*1.7,0.,m);}
      float A=clamp(1.-occ*2.05/float(N),0.,1.);
      float c=1.;if(far<22.&&dot(n,s)>.02){float j=a;for(int i=0;i<9;i++){vec3 q=p+n*.008+s*(.012+(float(i)+j)*.026);vec4 e=P*vec4(q,1.);vec2 w=e.xy/e.w*.5+.5;if(w.x<0.||w.x>1.||w.y<0.||w.y>1.)break;float dz=at(w).z-q.z;if(dz>.006+far*.0012&&dz<.11){c=float(i)/9.*.5;break;}}}
      o=vec4(A,c,0.,1.);}`});
  const blM=new THREE.ShaderMaterial({depthTest:false,depthWrite:false,glslVersion:THREE.GLSL3,uniforms:{a:{value:ao0.texture},d:aoU.d,I:aoU.I},vertexShader:full,fragmentShader:`precision highp float;in vec2 v;out vec4 o;uniform sampler2D a;uniform highp sampler2D d;uniform mat4 I;float Z(vec2 u){vec2 S=vec2(textureSize(d,0));u=(floor(u*S)+.5)/S;vec4 q=I*vec4(vec3(u,textureLod(d,u,0.).r)*2.-1.,1.);return q.z/q.w;}
    void main(){vec2 S=vec2(textureSize(d,0)),g=floor(gl_FragCoord.xy);float z=Z((g*2.+.5)/S),W=0.;vec2 t=1./vec2(textureSize(a,0)),c=vec2(0.);for(int x=-2;x<=2;x++)for(int y=-2;y<=2;y++){vec2 u=v+vec2(x,y)*t;float w=1./(.0015*-z+.02+abs(Z(((g+vec2(x,y))*2.+.5)/S)-z));c+=textureLod(a,u,0.).rg*w;W+=w;}o=vec4(c/W,0.,1.);}`});
  const post=new THREE.ShaderMaterial({depthTest:false,depthWrite:false,glslVersion:THREE.GLSL3,uniforms:{t:{value:rt.texture},b:{value:0},T:{value:0},s:{value:new THREE.Vector2(.5,.6)},q:{value:1},L:{value:new THREE.Vector3(.5,.7,1)},A:{value:ao1.texture},aK:{value:1},D:{value:rt.depthTexture},I:aoU.I,foc:{value:new THREE.Vector2(3,0)},asp:{value:1.6}},
    vertexShader:'out vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`in vec2 v;out vec4 o;uniform sampler2D t;uniform float b,T,q;uniform vec2 s;uniform vec3 L;uniform sampler2D A;uniform highp sampler2D D;uniform mat4 I;uniform vec2 foc;uniform float aK,asp;
     float Z(vec2 u){vec4 k=I*vec4(vec3(u,textureLod(D,u,0.).r)*2.-1.,1.);return -k.z/k.w;}float co(float z){return clamp(abs(1./z-1./foc.x)*foc.y,0.,1.);}
     vec3 lens(vec2 p,vec3 c){float z=Z(p),r=co(z);if(r<.04)return c;float j=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))*6.283,W=1.;for(int i=0;i<26;i++){float f=sqrt((float(i)+.5)/26.),th=j+float(i)*2.39996;vec2 u=p+vec2(cos(th)/asp,sin(th))*f*r*.016;float q=Z(u),k=q<z-.25?co(q):1.;vec3 e=min(textureLod(t,u,r*1.4).rgb,vec3(5.));k*=1.+dot(e,vec3(.25));c+=e*k;W+=k;}return c/W;}
     vec3 aces(vec3 x){x*=.62;return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
     vec3 S(vec2 p){vec2 e=p-.5;float r=dot(e,e);vec2 c=e*r*(.005+b*.022);return min(vec3(textureLod(t,p+c,b*r*3.).r,textureLod(t,p,b*r*3.).g,textureLod(t,p-c,b*r*3.).b),4.5);}
     void main(){vec2 p=v;p+=b*vec2(sin(p.y*7.+T*1.3),cos(p.x*6.+T*1.1))*.0065;
      vec3 c=S(p);if(foc.y>0.)c=lens(p,c);
      if(aK>0.){vec2 a=textureLod(A,p,0.).rg;float z=Z(p),m=dot(c,vec3(.3,.59,.11)),fd=aK*exp(-z*.035);float q=mix(1.,a.r,fd*mix(1.,.45,smoothstep(.5,2.2,m)));vec3 al=clamp(c*.6,0.,.75);c*=max(vec3(q),((q*(2.04*al-.332)-(4.795*al-.6417))*q+(2.755*al+.69))*q);c*=mix(1.,mix(.50,1.,a.g),fd*smoothstep(.10,.45,m));}
      float g=smoothstep(.28,1.,b);if(g>0.){vec2 d=vec2(sin(T*1.15)*.034,cos(T*.83)*.010)*g;c=mix(c,S(p+d),.35);c=mix(c,S(p-d*.6),.12*g);}
      vec3 l=vec3(0.);for(int i=3;i<8;i++)l+=min(max(textureLod(t,p,float(i)).rgb-1.,0.),2.5)*.075;c+=l;
      if(L.z>0.){vec3 y=vec3(0.);float j=fract(sin(dot(v*611.,vec2(12.9,78.2)))*43758.5);for(int i=0;i<14;i++){float k=(float(i)+j*.6)/14.;y+=min(max(textureLod(t,mix(p,L.xy,k*.82),5.2).rgb-.95,0.),2.2)*(1.-k*.55);}c+=y*vec3(1.,.80,.55)*.034*L.z*smoothstep(1.15,.1,distance(p,L.xy));}
      vec2 e=v-.5;c*=1.-dot(e,e)*(.62+b*.9);c=aces(c*1.12);c=pow(c,vec3(1./2.2));c=mix(c,c*c*(3.-2.*c),.34);c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,.94);
      c+=(fract(sin(dot(v*913.+fract(T),vec2(12.9898,78.233)))*43758.5453)-.5)*.022;o=vec4(c,1.);}`});
  const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),post),qs=new THREE.Scene(),qc=new THREE.Camera();quad.frustumCulled=false;qs.add(quad);
  let W,H,res=Math.min(devicePixelRatio||1,small?1.6:1.75);
  function size(){W=innerWidth;H=innerHeight;gl.setPixelRatio(res);gl.setSize(W,H,false);{const w=Math.max(2,W*res|0),h=Math.max(2,H*res|0);rt.setSize(w,h);mir.setSize(Math.max(2,w>>1),Math.max(2,h>>1));for(const a of[ao0,ao1])a.setSize(Math.max(2,w>>1),Math.max(2,h>>1));post.uniforms.asp.value=W/H}cam.aspect=W/H;cam.fov=W/H<.8?60:W/H<1.2?54:47;cam.updateProjectionMatrix()}
  addEventListener('resize',size);size();
  // springs for anything soft: hair, hems, the tutu
  const sp={p:V(),v:V(),l:V(),lv:V(),hx:V(),hv:V(),on:0},hq=new THREE.Quaternion();
  function loose(G,dt){if(dt<=0){if(api.pull)for(const f of[hisFace,partyFace])f?.tick(0,api.pull);return}const hd=bones.head.getWorldPosition(V());if(!sp.on||hd.distanceTo(sp.l)>1){sp.l.copy(hd);sp.lv.set(0,0,0);sp.on=1}const v=hd.clone().sub(sp.l).divideScalar(dt),a=v.clone().sub(sp.lv).divideScalar(dt).clampLength(0,30);sp.l.copy(hd);sp.lv.copy(v);
    for(const[p,q,K,C]of[[sp.hx,sp.hv,170,11],[sp.p,sp.v,120,8]]){q.addScaledVector(p,-K*dt).multiplyScalar(Math.exp(-C*dt)).addScaledVector(a,-dt);p.addScaledVector(q,dt);p.clampLength(0,.16)}
    bones.head.getWorldQuaternion(hq).invert();U.af.value.copy(sp.hx).clampLength(0,.045).multiplyScalar(.6).applyQuaternion(hq);const yaw=him.rotation.y+Math.PI;U.sw.value.copy(sp.p).applyAxisAngle(V(0,1,0),-yaw).multiplyScalar(9).clampLength(0,1);
    const k=clamp(G.booze/8,0,1),won=G.mode==='won',cry=G.mode==='over',drink=G.swig>0;for(const f of[hisFace,partyFace])f?.tick(dt,{lid:cry?.55:drink?.3:.08+k*.40,smile:won?1:cry?-.75:k*.35,open:won?.55+.3*Math.sin(G.t*7):cry?.5+.2*Math.sin(G.t*9):drink?.35:G.safe>1?.8:0,...api.pull});
    for(const f of crowd.folk)if(f.g.visible&&f.face)f.face.tick(dt,{smile:f.look?.15:0})}
  let glow=0,slow=0,n=0,lite=false,locked=wish===2;const cp=V(),ct=V();let first=true;
  function render(G,things,dt,calm){
    still=calm;animate(G,dt);sync(G,things,dt);loose(G,Math.min(dt,.05));
    const z=-G.d*ZS,x=G.x*XS,b=calm?0:G.booze/8,tall=W/H<.8;
    const show=G.mode==='title'||G.mode==='over'||G.mode==='won'||G.mode==='paused';
    const a=show?(tall?G.mode==='won'?V(x+.8,1.6,z+5.0):V(x+.75,1.55,z+3.1):V(x+.95,1.45,z+2.95)):V(x*.55,2.75,z+(tall?4.7:4.25));
    const l=show?(tall?V(x+.05,G.mode==='won'?.62:.62,z-.4):V(x-(W>700?.95:.1),1.12,z-.2)):V(x*.62,.80,z-(tall?1.9:2.3));
    const e=first||dt<=0?1:1-Math.exp(-dt*(show?2.2:5));if(first)cp.copy(a),ct.copy(l);
    // the camera rides along at walking pace, so only ease the offset
    cp.z+=z-(render.z??z);ct.z+=z-(render.z??z);render.z=z;if(cp.distanceTo(a)>12)cp.copy(a),ct.copy(l);cp.lerp(a,e);ct.lerp(l,e);first=false;cam.position.copy(cp);cam.lookAt(ct);
    cam.rotateZ(Math.sin(G.t*.9)*b*.085);cam.rotateX(Math.sin(G.t*.7)*b*.012);if(!calm)cam.position.y+=Math.sin(G.step*2.3)*.012;
    sky.position.copy(cam.position);sun.target.position.set(1*.3,0,z-2);sun.position.copy(sun.target.position).addScaledVector(SUN,26);
    post.uniforms.b.value=b;post.uniforms.T.value=G.t%600;{const l=V().copy(cam.position).addScaledVector(SUN,100);cam.updateMatrixWorld();l.project(cam);post.uniforms.L.value.set(l.x*.5+.5,l.y*.5+.5,l.z<1&&Math.abs(l.x)<1.6&&Math.abs(l.y)<1.8?1:0)}
    glow+=((show?1:0)-glow)*e;scene.environmentIntensity=2.45+1.5*glow;
    api.hook?.(cam);sun.shadow.radius=qual>1?3:2;U.hi.value=0;if(qual>1){mirror();U.hi.value=1}
    gl.setRenderTarget(rt);gl.render(scene,cam);aoU.I.value.copy(cam.projectionMatrixInverse);post.uniforms.aK.value=qual>0?1:0;
    if(qual>0){aoU.P.value.copy(cam.projectionMatrix);aoU.s.value.copy(SUN).transformDirection(cam.matrixWorldInverse);aoU.N.value=qual>1?18:10;gl.shadowMap.autoUpdate=false;quad.material=aoM;gl.setRenderTarget(ao0);gl.render(qs,qc);quad.material=blM;gl.setRenderTarget(ao1);gl.render(qs,qc);quad.material=post;gl.shadowMap.autoUpdate=true}
    {const f=post.uniforms.foc.value;f.x=Math.max(.5,cam.position.distanceTo(V(him.position.x,1.1,him.position.z)));f.y+=((qual>1&&show?3.2:0)-f.y)*e;if(f.y<.02)f.y=0}
    gl.setRenderTarget(null);gl.render(qs,qc);
    if(dt>0&&document.visibilityState==='visible'){slow+=dt>.026?1:0;if(++n>=50){if(slow>28){if(qual>1&&!locked&&res<=1.05){qual=1}else if(res>.7){res=Math.max(.7,res*.82);size()}else if(qual>0&&!locked){qual--}else if(!lite){lite=true;scene.traverse(o=>{if(o.isInstancedMesh)o.castShadow=false})}}n=slow=0}}}
  if(document.fonts)await document.fonts.load('600 56px "Barlow Condensed"').catch(()=>{});
  booting=false;
  // slide the picture up so the menu doesn't cover him on a phone
  const raise=k=>{if(k)cam.setViewOffset(1000*cam.aspect,1000,0,1000*k,1000*cam.aspect,1000);else if(cam.view?.enabled)cam.clearViewOffset()};
  const api={get quality(){return qual},setQuality(q){qual=q;locked=q===2;slow=n=0;if(q>1)res=Math.min(devicePixelRatio||1,small?1.6:1.75);size()},raise,wear,animate,sky,wp,pose,V,build(L){first=true;build(L)},render,cam,scene,him,bones,gl,compile:()=>gl.compileAsync?.(scene,cam),people:()=>crowd.load(gltf),crowd};
  return api;
}
const NOISE=`
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
`;
