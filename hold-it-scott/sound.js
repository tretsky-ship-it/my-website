// Every noise in the game is made here from scratch, farts most lovingly of all.
let ac,out,noise,rip;const R=Math.random;
export let muted=false;export const mute=v=>{muted=v;if(out)out.gain.value=v?0:.9};
export function wake(){if(ac){ac.resume?.();return}try{ac=new(window.AudioContext||window.webkitAudioContext)();out=ac.createGain();out.gain.value=muted?0:.9;const c=ac.createDynamicsCompressor();out.connect(c);c.connect(ac.destination);noise=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate);const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=R()*2-1}catch{ac=null}}
/* A fart is a flapping valve: each flap is a puff of air ringing a small soft cavity, and no two flaps are alike.
   So build it flap by flap. pitch in Hz, wet 0..1, rough 0..1 */
function fartBuffer(pitch,wet,rough,secs){const sr=ac.sampleRate,n=secs*sr|0,b=ac.createBuffer(1,n,sr),o=b.getChannelData(0);let i=0,wander=0;
  while(i<n){const u=i/n;wander+=(R()-.5)*.16*(1+rough*2);wander*=.93;const f=pitch*(1+wander+.14*Math.sin(u*23)+(u>.86?(u-.86)*3:0)),len=sr/f,skip=R()<wet*.13?1+R()*3:1,amp=(.6+.4*R())*(1-rough*.4*R()),r1=190+pitch*1.3+R()*70*rough,r2=620+R()*260,open=.35+.25*R();
    const L=Math.min(n-i,len*1.6|0);for(let k=0;k<L;k++){const t=k/sr,q=k/len,e=q<open?Math.sin(Math.PI*q/open):0;o[i+k]+=amp*(Math.sin(6.283*r1*t)*Math.exp(-t*95)*.75+Math.sin(6.283*r2*t)*Math.exp(-t*210)*.32+(R()*2-1)*e*(.13+wet*.2)+e*.28)}
    if(wet&&R()<wet*.1){const w=300+R()*500,l=Math.min(n-i,sr*.035|0);for(let k=0;k<l;k++)o[i+k]+=Math.sin(6.283*(w+k*.35)*k/sr)*.32*Math.sin(Math.PI*k/l)}
    i+=Math.max(8,len*skip)|0}
  let m=0,lp=0;for(let k=0;k<n;k++){lp+=(o[k]-lp)*.42;o[k]=lp;m=Math.max(m,Math.abs(lp))}for(let k=0;k<n;k++)o[k]=o[k]/m;return b}
// starts as air, then finds its voice
export function ripStart(p){if(!ac)return;ripStop(true);const t=ac.currentTime,k=R(),big=p>70,pitch=big?46+R()*34:k<.3?170+R()*150:72+R()*60,s=ac.createBufferSource(),g=ac.createGain(),h=ac.createBufferSource(),hg=ac.createGain(),hf=ac.createBiquadFilter();
  s.buffer=fartBuffer(pitch,.15+(p>85?.5:R()*.25),R(),4);g.gain.setValueAtTime(.0001,t);g.gain.setValueAtTime(.0001,t+.24);g.gain.linearRampToValueAtTime(.32+p/260,t+.36);g.gain.linearRampToValueAtTime(.55+p/200,t+1.5);
  h.buffer=noise;h.loop=true;hf.type='bandpass';hf.frequency.value=2600;hf.Q.value=.6;hg.gain.setValueAtTime(0,t);hg.gain.linearRampToValueAtTime(.05,t+.06);hg.gain.linearRampToValueAtTime(.012,t+.5);
  s.playbackRate.setValueAtTime(.9,t);s.playbackRate.linearRampToValueAtTime(1.12,t+1.6);s.playbackRate.linearRampToValueAtTime(.75,t+3.4);s.connect(g).connect(out);h.connect(hf).connect(hg).connect(out);s.start(t);h.start(t);rip={s,g,h,hg}}
export function ripStop(now){if(!rip)return;const t=ac.currentTime,{s,g,h,hg}=rip;rip=null;const d=now?.02:.09;s.playbackRate.cancelScheduledValues(t);s.playbackRate.setTargetAtTime(1.7,t,.05);for(const x of[g,hg]){x.gain.cancelScheduledValues(t);x.gain.setTargetAtTime(0,t,d/2)}s.stop(t+.4);h.stop(t+.4)}
const tone=(f,t,d,v,type='sine',to)=>{const o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(to)o.frequency.exponentialRampToValueAtTime(to,t+d);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.015);g.gain.exponentialRampToValueAtTime(.0004,t+d);o.connect(g).connect(out);o.start(t);o.stop(t+d+.05)};
const pad=(f,t,d,v,type='sawtooth',cut=900)=>{const o=ac.createOscillator(),g=ac.createGain(),l=ac.createBiquadFilter();o.type=type;o.frequency.value=f;o.detune.value=(R()-.5)*14;l.type='lowpass';l.frequency.value=cut;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+Math.min(.25,d*.3));g.gain.setValueAtTime(v,t+d*.7);g.gain.linearRampToValueAtTime(0,t+d);o.connect(l).connect(g).connect(out);o.start(t);o.stop(t+d+.05)};
const hiss=(t,d,v,f,q=1,type='bandpass',to)=>{const s=ac.createBufferSource(),l=ac.createBiquadFilter(),g=ac.createGain();s.buffer=noise;s.loop=true;l.type=type;l.frequency.setValueAtTime(f,t);if(to)l.frequency.exponentialRampToValueAtTime(to,t+d);l.Q.value=q;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+Math.min(.05,d/4));g.gain.exponentialRampToValueAtTime(.0005,t+d);s.connect(l).connect(g).connect(out);s.start(t,R());s.stop(t+d+.05)};
const FX={
  cough(t,d){for(let k=t;k<t+d-.2;k+=.42){hiss(k,.2,.5,900,1.2);tone(210,k,.16,.22,'sawtooth',120)}},
  truck(t,d){for(const f of[48,51,73])pad(f,t,d,.17,'sawtooth',260);hiss(t,d,.2,180,.7,'lowpass')},
  shred(t,d){pad(118,t,d,.14,'square',1500);pad(236,t,d,.07,'sawtooth',2600);hiss(t,d,.22,2400,.7)},
  laugh(t,d){for(let v=0;v<5;v++){const f=170+R()*190;for(let k=t+R()*.2;k<t+d-.15;k+=.17+R()*.05)tone(f*(1.1-(k-t)*.08),k,.13,.075,'triangle',f*.82)}},
  ding(t){tone(988,t,1.3,.3);tone(784,t+.28,1.5,.3);hiss(t+.35,.8,.12,500,.6)},
  crash(t){for(let k=0;k<13;k++)tone(900+R()*3300,t+R()*.5,.3+R()*.7,.09,'triangle');hiss(t,.35,.5,3200,.6);hiss(t+.4,.5,.2,4200,.8)},
  horn(t,d){[[392,0],[523,.18],[659,.36],[784,.54],[659,.9],[784,1.08]].forEach(([f,k])=>{if(k<d){pad(f,t+k,.26,.13,'sawtooth',2300);pad(f*1.26,t+k,.26,.09,'sawtooth',2300)}})},
  om(t,d){for(const f of[98,98.8,147,196])pad(f,t,d,.13,'sawtooth',520)},
  gong(t){for(const[f,v]of[[92,.3],[151,.2],[223,.14],[311,.09],[437,.06]])tone(f,t,2.6,v);hiss(t,.6,.12,700,.5)},
  breath(t,d){hiss(t,d,.55,1400,.7,'bandpass',500)},
  organ(t,d){for(const f of[131,196,262,330,392,523])pad(f,t,d,.055,'square',1700)},
  '' (t){tone(70,t,.5,.4,'sine',42);tone(118,t+.12,.4,.22,'triangle',55);tone(90,t+.42,.35,.22,'triangle',140)},
  tired(t){tone(330,t,.35,.18,'triangle',150)},pick(t){tone(520,t,.12,.16,'triangle');tone(780,t+.07,.16,.14,'triangle')},
  win(t){[523,659,784,1047].forEach((f,i)=>pad(f,t+i*.11,.5,.12,'triangle',3000))},
  bark(t){for(const k of[0,.24]){tone(460,t+k,.13,.34,'sawtooth',210);hiss(t+k,.1,.28,1200,1)}},
  gasp(t){for(let k=0;k<4;k++)hiss(t+k*.03,.4,.2,700+k*300,2,'bandpass',2600)},
  choir(t){[[262,330,392,523],[349,440,523,698],[392,494,587,784],[523,659,784,1047]].forEach((c,i)=>c.forEach(f=>{pad(f,t+i*1.0,i===3?3.6:1.15,.05,'sawtooth',1500);pad(f*1.004,t+i*1.0,i===3?3.6:1.15,.045,'triangle',2400)}))},
  blow(t){tone(120,t,1.3,.9,'sine',24);hiss(t,1.6,.9,1400,.5,'lowpass',90);const s=ac.createBufferSource(),g=ac.createGain();s.buffer=fartBuffer(50,1,1,2.6);g.gain.setValueAtTime(1.1,t);g.gain.linearRampToValueAtTime(0,t+2.6);s.connect(g).connect(out);s.start(t+.05);for(let k=0;k<22;k++)tone(140+R()*260,t+.5+R()*1.7,.12,.16,'sine',60+R()*60)},
};
export const play=(n,d=1.5)=>{if(ac&&!muted)try{FX[n]?.(ac.currentTime+.01,d)}catch{}};
