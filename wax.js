'use strict';
const $=id=>document.getElementById(id),C=$('canvas'),gl=C.getContext('webgl2',{alpha:true,premultipliedAlpha:false,antialias:true,powerPreference:'high-performance'}),V=THREE.Vector3,Q=THREE.Quaternion,vec=a=>new V(...a),rand=Math.random,clamp=(x,a=0,b=1)=>Math.max(a,Math.min(x,b)),mix=(x,y,t)=>x+(y-x)*t;
let ac,out,bank={},muted=false,times={};
function audio(){if(!window.AudioContext&&!window.webkitAudioContext)return;
 if(muted)return;
 if(!ac){
 ac=new (window.AudioContext||window.webkitAudioContext)({latencyHint:'interactive'});
 out=ac.createGain();out.gain.value=.78;let limit=ac.createDynamicsCompressor();limit.threshold.value=-13;limit.ratio.value=7;out.connect(limit).connect(ac.destination);
 for(let [key,list] of Object.entries(audioData))bank[key]=list.map(str=>{
 let raw=atob(str),b=ac.createBuffer(1,raw.length/2,24000),a=b.getChannelData(0);
 for(let i=0;i<a.length;i++)a[i]=((raw.charCodeAt(i*2)|raw.charCodeAt(i*2+1)<<8)<<16>>16)/32768;
 return b})
 }
 if(ac.state!=='running')ac.resume()
}
function play(key,x,gain,rate=1,delay=0){
 if(!ac||muted)return;
 let t=ac.currentTime;if(!delay&&t-(times[key]??-1)<.036)return;times[key]=t;
 let s=ac.createBufferSource(),g=ac.createGain(),p=ac.createStereoPanner();p.pan.value=clamp(x*.7,-1,1);
 s.buffer=bank[key][Math.floor(rand()*bank[key].length)];s.playbackRate.value=rate*(.945+.11*rand());g.gain.value=gain;
 s.connect(g).connect(p).connect(out);s.start(t+delay)
}
const profiles=[
 {name:'白莓爆浆',tip:'沿裂口向外拉，再松开手指',hard:.93,radius:.58,drag:.62,spring:145,damp:14,colors:['#98283c','#fff1df','#ffa497','#da5759']},
 {name:'冰橙脆裂',tip:'双指慢慢收紧，再沿裂口碾碎冰壳',hard:.75,radius:.34,drag:.32,spring:252,damp:23,colors:['#b94409','#fff1ce','#ffad46','#e45d12']},
 {name:'莓乳拉丝',tip:'捏破后，按住乳馅慢慢向外拉',hard:1.15,radius:.45,drag:1.05,spring:85,damp:15,colors:['#9d2941','#ffe3de','#f97875','#b72843']}
];
let kind=0,P=profiles[0],tails=[],vents=[];
function burst(x,p){
 window.webkit?.messageHandlers?.sensoryLab?.postMessage({event:'fracture',material:kind,intensity:clamp(p),x});
 play('snap',x,1.13+p*.19,kind===1?1.18:.91);play('soft',x,.56,.62,.018);
 play('crack',x,.8,.72,.006);play('snap',x+.13,.36,1.28,.056);play('crack',x-.15,.24,1.06,.112);
 if(kind===1){
 for(let i=0;i<5;i++)play(i%2?'snap':'crack',x+rand()*.5-.25,.37-i*.04,1+rand()*.4,.032+i*i*.012);
 play('grain',x,.54,.86,.077)
 }else{
 play(kind?'soft':'pop',x,.91,kind?.76:.94,.032);
 play(kind?'wet':'juice',x,.86,.86,.061);
 play('wet',x,.31,1.14,.224)
 }
}
const rot=new Q(),fingers=new Map(),flakes=[],mesh=[],skin=[],vertices=[],cells=[],cache=new Map();
const sphere=geo[1].map(vec),mid=(a,b)=>a.clone().add(b).normalize();
function vertex(v){
 const key=v.toArray().map(t=>Math.round(t*1e5)).join('/');
 if(cache.has(key))return cache.get(key);
 let p={v,w:new V(),pos:new V(),normal:new V(),height:0,vel:0,set:0,open:0,neighbors:[],owners:[]};
 cache.set(key,p);vertices.push(p);return p
}
function addFace(c,a,b,d){
 let tri=[a,b,d].map(vertex);
 for(let j=0;j<3;j++){
 let u=tri[j],v=tri[(j+1)%3];
 if(!u.owners.includes(c))u.owners.push(c);
 if(!u.neighbors.includes(v)){u.neighbors.push(v);v.neighbors.push(u)}
 }
 mesh.push(tri);c.faces.push(tri)
}
for(let [i,ids] of geo[2].entries()){
 const center=vec(geo[0][i]),c={center,faces:[],border:[],near:[],w:new V(),id:i};cells.push(c);
 for(let j=0;j<ids.length;j++){
 let a=sphere[ids[j]],b=sphere[ids[(j+1)%ids.length]],m=mid(a,b);
 m.addScaledVector(new V().crossVectors(a,b).normalize(),.010*Math.sin(40*m.y+23*m.x)*Math.sign(a.x-b.x)).normalize();
 c.border.push(vertex(a),vertex(m));
 let l=mid(center,a),r=mid(center,b);
 addFace(c,center,l,r);addFace(c,l,a,m);addFace(c,l,m,r);addFace(c,r,m,b)
 }
}
for(let c of cells)c.near=[...new Set(c.border.flatMap(p=>p.owners))].filter(n=>n!==c);
let T=0,turn=false,count=0,energy=0,seed=1,dirty=1,now=0;
function reset(){
 tails=[];vents=[];fingers.clear();rot.identity();flakes.length=0;seed=rand()*100;count=0;energy=0;
 for(let c of cells)Object.assign(c,{damage:0,when:Infinity,gone:false,cling:false,weak:.91+rand()*.17,tilt:rand()*.6+.5,peel:0,hinge:new V(),edge:0});
 for(let p of vertices)p.dx=p.dy=p.set=p.height=p.vel=p.open=0;
 profiles.forEach((p,i)=>$('p'+i).classList.toggle('selected',kind===i));
 mode(false);wake()
}
profiles.forEach((p,i)=>$('p'+i).onclick=()=>{kind=i;P=p;reset()});
function mode(value){
 turn=value;$('press').classList.toggle('active',!value);$('roll').classList.toggle('active',value);
 $('hint').textContent=turn?'拖动翻面，看看背后还有多少脆壳':count?P.tip:['按住一侧，或双指向内夹紧','双指向内夹，沿裂口来回揉碎','按住捏开厚壳，再拖动软馅'][kind]
}
function wake(){dirty=1.1}
let width,height,scale,X,Y;
function pos(e){return new V((e.clientX-X)/scale,(e.clientY-Y)/scale,0)}
// Intersect the actual displaced surface. Return the interpolated rest direction.
function pick(x,y){
 let best=-5,hit=null;
 for(let [a,b,c] of mesh){
 let u=a.pos,v=b.pos,w=c.pos;
 if((u.x<x&&v.x<x&&w.x<x)||(u.x>x&&v.x>x&&w.x>x)||(u.y<y&&v.y<y&&w.y<y)||(u.y>y&&v.y>y&&w.y>y))continue;
 let bx=v.x-u.x,by=v.y-u.y,cx=w.x-u.x,cy=w.y-u.y,d=bx*cy-by*cx;
 if(Math.abs(d)<1e-9)continue;
 let r=((x-u.x)*cy-(y-u.y)*cx)/d,t=(bx*(y-u.y)-by*(x-u.x))/d;
 if(r<0||t<0||r+t>1)continue;
 let z=u.z*(1-r-t)+v.z*r+w.z*t;
 if(z>best){best=z;hit=a.w.clone().multiplyScalar(1-r-t).addScaledVector(b.w,r).addScaledVector(c.w,t).normalize()}
 }
 if(!hit&&Math.hypot(x,y/.94)<1.08)hit=new V(x,y/.94,.11).normalize();
 return hit
}
C.onpointerdown=e=>{
 let q=pos(e),a=pick(q.x,q.y);audio();C.setPointerCapture(e.pointerId);
 let anchor=null;
 for(let b of vents.slice(-4))if(!turn&&b.at.z>0&&kind!==1&&b.cover){
 let [x,y,l,h]=b.cover;
 if(Math.hypot((q.x-x)/l,(q.y-y)/h)<1.05){anchor=b.at.clone();a=anchor.clone()}
 }
 let f={a,q,anchor,start:q.clone(),last:q.clone(),beg:performance.now(),load:0,used:false,speed:0,slip:0,angle:0};
 fingers.set(e.pointerId,f);if(!turn&&a)play(anchor?'wet':'soft',a.x,.25,.82);wake()
};
C.onpointermove=e=>{
 let f=fingers.get(e.pointerId);if(!f)return;let q=pos(e),d=q.clone().sub(f.q);
 if(turn)tails=[];
 if(turn)rot.premultiply(new Q().setFromEuler(new THREE.Euler(-d.y*1.6,d.x*1.6,0))).normalize();
 f.q=q;wake()
};
function end(e){let f=fingers.get(e.pointerId);if(!f)return;
 if(!turn&&f.a){play(f.open&&kind!==1?'wet':'soft',f.q.x,f.open?.46:.13,f.open?.94:1.28);if(!f.used&&performance.now()-f.beg<130)for(let v of vertices)v.vel-=.88*Math.exp(-v.w.distanceToSquared(f.a)*16)}
 if(f.anchor&&kind!==1&&!turn)tails.push({anchor:f.anchor.clone(),q:f.q.clone(),age:0});
 fingers.delete(e.pointerId);wake()
}
C.onpointerup=C.onpointercancel=C.onlostpointercapture=end;
window.onblur=()=>{fingers.clear();wake()};
$('roll').onclick=()=>mode(true);$('press').onclick=()=>mode(false);$('reset').onclick=reset;
$('sound').onclick=()=>{muted=!muted;$('mute').setAttribute('opacity',+muted);audio();if(out)out.gain.value=muted?0:.78};
function crack(f,c,fs){
 f.used=true;f.release=T;f.lastBurst=f.q.clone();energy=.11;
 burst(c.w.x,f.load);
 let dir=f.q.clone().sub(f.start);
 let other=fs.find(t=>t!==f&&t.a);
 if(other&&other.start.distanceTo(f.start)-other.q.distanceTo(f.q)>.09){
 let seam=f.q.clone().lerp(other.q,.5),at=pick(seam.x,seam.y);
 if(at){
 let best=.097;
 for(let u of cells)if(!u.gone&&u.when===Infinity&&u.w.distanceToSquared(at)<best){c=u;best=u.w.distanceToSquared(at)}
 other.used=true;other.release=T;other.lastBurst=other.q.clone();other.anchor=c.w.clone();
 }
 }
 if(other)dir=f.q.clone().sub(other.q);
 if(dir.length()<.09)dir.set(.93,.18+c.w.x*.62,0);
 let normal=c.w.clone();
 dir.addScaledVector(normal,-dir.dot(normal)).normalize();
 const axis=new V().crossVectors(normal,dir).normalize();
 f.anchor=normal.clone();
 let inv=rot.clone().invert();
 vents.push({local:normal.clone().applyQuaternion(inv),tangent:axis.clone().applyQuaternion(inv),axis,at:normal,age:0,sign:f.q.y<-.32?-1:1});
 if(vents.length>4)delete vents[vents.length-5].saved;if(vents.length>12)vents.shift();
 let front=[c],seen=new Set(front);
 for(let d of front){
 let delta=d.w.clone().sub(c.w),r=delta.length(),a=delta.dot(axis),cross=delta.dot(dir);
 let width=(kind===0?.337:kind===1?.28:.25)*d.weak*(other?1.1:1);
 let metric=Math.hypot(cross/width,a/(kind===1?.56:.79),r*.59);
 if(metric>1){
 if(r<1.04){
 let k=clamp((1.72-metric)*1.45);
 d.damage=Math.max(d.damage,.21+k*.51);
 if(k>d.edge){d.edge=k;d.hinge=dir.clone().multiplyScalar(Math.sign(cross)||1).applyQuaternion(inv)}
 }
 continue
 }
 d.damage=Math.max(.22,d.damage);d.when=Math.min(d.when,T+r*(kind===1?.12:.19));d.dir=dir;d.centerHit=normal;
 for(let n of d.near)if(!n.gone&&!seen.has(n)){front.push(n);seen.add(n)}
 }
}
function detach(c){
 if(!count++)mode(turn);
 c.damage=1;c.gone=true;
 let center=c.w.clone(),dir=center.clone().sub(c.centerHit);
 let distance=dir.length();
 dir.normalize().addScaledVector(c.dir,.17).normalize();
 // Large plates ride the filling. A minority of brittle splinters escape.
 let loose=rand()<(kind===1?.69:.33);
 if(!loose&&distance>.19){
 c.cling=true;c.hinge.copy(dir).applyQuaternion(rot.clone().invert());c.edge=.66+.44*rand();return
 }
 if(!loose)return;
 let v=dir.clone().multiplyScalar(2+rand()*2.8);
 const p={x:center.x,y:center.y*.91,z:Math.max(0,center.z*.8+.9),vx:v.x,vy:v.y,vz:.55+rand()*1.33,spin:rand()*10-5,a:0,birth:T,
 size:(.26+rand()*.68)*(kind===1?1:.87),c,rest:false,tilt:rand()*2.2-1,roll:rand()*12-6};
 flakes.push(p);play('snap',p.x,kind===1?.25:.13,.94+rand()*.36)
}
function moveFlakes(dt,fs){
 for(let i=flakes.length-1;i>=0;i--){
 let p=flakes[i];
 if(!p.rest){
 p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.vz-=14*dt;p.a+=p.spin*dt;
 p.tilt+=p.roll*dt;
 let r=Math.hypot(p.x,p.y/.92);
 let floor=r<1?1.04+.76*Math.sqrt(1-r*r):.025*p.size;
 if(p.vz<0&&p.z<floor){
 p.z=floor;p.vz=-p.vz*.21;p.vx*=.68;p.vy*=.68;p.spin*=.6;p.tilt*=.61;p.roll*=.28;
 if(p.vz<.2&&Math.abs(p.vx)+Math.abs(p.vy)<.06){p.rest=true;p.tilt=.12*Math.sin(p.x*47)}
 }
 let bound=Math.min(1.72,X/scale-.072);
 if(Math.abs(p.x)>bound){p.x=Math.sign(p.x)*bound;p.vx*=-.41}
 if(Math.abs(p.y)>1.23){p.y=Math.sign(p.y)*1.23;p.vy*=-.35}
 }
 if(T-p.birth<.24)continue;
 for(let f of fs)if(Math.hypot(p.x-f.q.x,p.y-f.q.y)<.173){
 flakes.splice(i,1);play('snap',p.x,.51*p.size,1.15);
 if(p.size>.3)for(let j=0;j<3;j++)flakes.push({...p,birth:T,vx:rand()-.5,vy:rand()-.5,vz:rand()*.85,rest:false,a:rand()*6,size:p.size*(.32+.27*rand())});
 break
 }
 }
 if(flakes.length>160)flakes.splice(0,flakes.length-160)
}
function physics(dt,ms){
 T+=dt;energy*=Math.exp(-10*dt);
 let fs=turn?[]:[...fingers.values()];
 for(let c of cells){c.w.copy(c.center).applyQuaternion(rot);if(!c.gone&&c.when<=T)detach(c)}
 for(let f of fs){
 let age=Math.max(0,ms-f.beg)/1000,d=f.q.distanceTo(f.last);
 f.vx=(f.q.x-f.last.x)/dt;f.vy=(f.q.y-f.last.y)/dt;f.speed=mix(f.speed,Math.min(5,d/dt),.35);f.last.copy(f.q);
 let pinch=0;
 for(let g of fs)if(g!==f)pinch=Math.max(pinch,Math.abs(g.start.distanceTo(f.start)-g.q.distanceTo(f.q)));
 let drag=f.q.clone().sub(f.start);
 f.drag=drag.clone().clampLength(0,P.drag);
 if(!f.a)continue;
 f.at=f.a.clone().lerp(pick(f.q.x,f.q.y)||f.a,f.anchor?.15:.34).normalize();
 let h=fs.length>1?Math.min(.14,age):.24*(1-Math.exp(-16*age))+.86*clamp((age-.14)/.86);
 
 let target=clamp(h+pinch*.83+drag.length()*.75+f.speed*.035,0,1.23);
 f.load=mix(f.load,target,1-Math.exp(-dt*19));
 let best=2,c;
 for(let u of cells)if(!u.gone&&u.when===Infinity){let r=u.w.distanceToSquared(f.at);if(r<best){best=r;c=u}}
 f.open=best>.045||!!f.anchor;
 if(f.open&&!f.anchor){f.anchor=f.at.clone();f.jetted=0}
 if(c&&best<.102&&!f.used&&!f.anchor){
 let pressure=f.load/(P.hard*c.weak*(.93-.15*c.damage));
 for(let u of cells){
 let d=u.w.distanceTo(c.w);if(d>.59||u.gone)continue;
 let axis=fs.find(t=>t!==f&&t.a)?.q||f.start;
 let ang=f.q.distanceTo(axis)>.05?Math.atan2(f.q.y-axis.y,f.q.x-axis.x):Math.atan2(.18+c.w.x*.62,.93);
 let next=clamp((pressure-.31-d*.84)*1.51)*(.092+.908*Math.exp(-Math.abs((u.w.x-c.w.x)*Math.cos(ang)+(u.w.y-c.w.y)*Math.sin(ang))*13));
 if(next>u.damage){if(next>.13&&u.damage<=.13)play('crack',u.w.x,.16+.16*pressure,1.34);u.damage=next}
 }
 if(pressure>=1)crack(f,c,fs)
 }
 if(f.speed>.26&&count){
 for(let u of cells)if(u.cling&&u.w.z>0&&T-u.when>.23&&Math.hypot(f.q.x-u.w.x,f.q.y-u.w.y*.91)<.174){
 u.cling=false;
 let p={x:u.w.x,y:u.w.y*.918,z:u.w.z*.77+1.13,vx:f.vx*.34,vy:f.vy*.34,vz:.75,spin:rand()*11-6,a:0,birth:T,size:.58,c:u,rest:false,tilt:.47,roll:rand()*10-5};
 flakes.push(p);play('snap',u.w.x,.35,.88+.28*rand())
 }
 }
 if(f.speed>.13&&T>f.slip){
 f.slip=T+(kind===1?.102:.167)-rand()*.026;
 play(f.open&&kind!==1?(kind?'soft':'wet'):'grain',f.q.x,Math.min(.53,f.speed*.2),.69+f.speed*.093);
 if(f.open&&kind===0)play('juice',f.q.x,.21,.88,.024)
 }
 }
 moveFlakes(dt,fs);
 
 for(let t of tails){t.age+=dt;t.q.lerp(new V(t.anchor.x,t.anchor.y*.91,0),dt*(kind===2?5:8))}
 tails=tails.filter(t=>t.age<.76);
 for(let b of vents){b.age+=dt;b.at.copy(b.local).applyQuaternion(rot);b.axis.copy(b.tangent).applyQuaternion(rot)}
 for(let c of cells)if(c.edge)c.peel+=(c.edge-c.peel)*(1-Math.exp(-dt*18));
 
 let squash=.112*energy*10;
 for(let f of fs)if(f.a)squash+=.087*f.load*(f.used?.54:1);
 squash=Math.min(squash,.24);
 let vol=0;
 for(let p of vertices){
 let v=p.w.copy(p.v).applyQuaternion(rot),h=0,dx=0,dy=0;
 let open=p.owners.every(c=>c.gone);
 p.open=mix(p.open,+open,1-Math.exp(-dt*22));
 for(let f of fs)if(f.a){
 let d=v.distanceToSquared(f.at),w=Math.exp(-d*6.5),ring=Math.exp(-d*2.4);
 let k=f.load*(f.used?.46:.99);
 h+=k*(.16*ring-.62*w);
 let lateral=(.47+.19*p.open)*ring;
 dx+=f.drag.x*lateral;dy+=f.drag.y*lateral;
 if(open)p.set=mix(p.set,-.14*w,.85*dt*w);
 }
 for(let b of vents){
 let d=v.distanceToSquared(b.at);if(d>1.55)continue;
 let t=v.dot(b.axis),w=Math.exp(-Math.max(0,d-t*t)*12-t*t*2.25);
 let collapse=clamp(b.age*21);
 let surge=Math.sin(Math.min(Math.PI,b.age*14));
 let rise=(1-Math.exp(-b.age*13));
 let ridge=(kind===0?.31:kind===1?.08:.2)+.066*Math.cos(t*12+seed)+.032*Math.sin((p.v.x+.73*p.v.y)*17);
 h+=w*(-.19*collapse+(ridge+.16)*rise+.24*surge);
 let fold=.24*collapse*Math.exp(-d*1.8);
 dx+=fold*(v.x-b.at.x-t*b.axis.x);
 dy+=fold*(v.y-b.at.y-t*b.axis.y)+w*rise*(kind===0?.15:.045);
 }
 let avg=0;for(let n of p.neighbors)avg+=n.height;
 let goal=h+p.set;
 p.vel+=(P.spring*(goal-p.height)+129*(avg/p.neighbors.length-p.height)-P.damp*p.vel)*dt;
 p.height=clamp(p.height+p.vel*dt,-.52,.53);vol+=(1+p.height)**3;
 p.dx=mix(p.dx||0,dx,1-Math.exp(-dt*(kind===2?9:24)));p.dy=mix(p.dy||0,dy,1-Math.exp(-dt*(kind===2?9:24)))
 }
 let conserve=Math.pow(vertices.length/vol,1/3);
 for(let p of vertices){
 let a=p.v,w=p.w;
 let ripple=.011*Math.sin(7*a.x+seed)*Math.sin(8*a.y+2*a.z)+.009*Math.cos(a.z*11+5*a.x)+.018*Math.sin(3*a.x-2*a.y+seed);
 let k=(1+p.height+ripple)*conserve;
 let pad=1+.135*w.z*w.z;
 p.pos.set(w.x*k*pad*(1+squash*.77)+p.dx,w.y*k*pad*.918*(1-squash*.52)+p.dy,w.z*k*(.88-.135*w.z*w.z)*(1-squash));
 p.normal.set(0,0,0)
 }
 let A=new V(),B=new V();
 for(let [a,b,c] of mesh){
 A.subVectors(b.pos,a.pos).cross(B.subVectors(c.pos,a.pos));if(A.dot(a.w)<0)A.negate();
 a.normal.add(A);b.normal.add(A);c.normal.add(A)
 }
 for(let p of vertices)p.normal.normalize()
}
// All simulation units use screen-down Y. Draw a single streaming mesh in two passes.
const vs=`#version 300 es
layout(location=0) in vec3 p;
layout(location=1) in vec3 normal;
layout(location=2) in vec3 rest;
layout(location=3) in float surface;
uniform vec2 view;
out vec3 n,r,q;
flat out float m;
void main(){
 gl_Position=vec4(p.xy*view+vec2(0.,-.012),-p.z*.34,1.);
 n=normal;r=rest;q=p;m=surface;
}`;
const pre=`#version 300 es
precision highp float;
in vec3 q;
out vec4 color;
void main(){
 float d=(q.z+3.)*40.;
 color=vec4(floor(d)/255.,fract(d),0.,1.);
}`;
const fs=`#version 300 es
precision highp float;
uniform vec2 view;
uniform float grain;
uniform int kind;
uniform sampler2D relief;
in vec3 n,r,q;
flat in float m;
out vec4 color;
float hash(vec3 p){
 p=fract(p*.1031);
 p+=dot(p,p.yzx+33.33);
 return fract((p.x+p.y)*p.z);
}
float noise(vec3 p){
 vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+1.),f.x),f.y),f.z);
}
float depth(vec2 uv){
 vec2 d=texture(relief,uv).rg;
 return (d.x*255.+d.y)*.025-3.;
}
void main(){
 vec2 uv=(q.xy*view+vec2(1.,.988))*.5;
 float grit=hash(vec3(gl_FragCoord.xy,.431))-.5;
 float ao=0.;
 vec2 spoke=vec2(.009,.003);
 vec3 N=normalize(n);
 for(int i=0;i<14;i++){
  vec2 a=spoke*(1.+.31*grit);
  float dz=depth(uv+a*view*.5)-q.z;
  float l=length(a);
  ao+=max(0.,(dot(N,vec3(a,dz))-.0025)/(l+abs(dz)))/(1.+abs(dz)*4.);
  spoke=mat2(-.848,.776,-.776,-.848)*spoke;
 }
 float shade=max(.38,1.-.107*ao);
 if(m>3.5){
  vec2 u=(q.xy-vec2(.107,.165))*vec2(.94,1.07);
  float sh=1.-smoothstep(.48,1.28,length(u));
  float tight=1.-smoothstep(.58,1.05,length(u+vec2(.03,.056)));
  float a=.255*sh+.24*tight+.52*(1.-shade);
  color=vec4(.23,.105,.079,a);return;
 }
 vec3 coord=r+vec3(grain,0.,0.);
 float wax=noise(coord*3.6+noise(coord*2.1)*.72);
 float mist=noise(coord*14.)*.68+noise(coord*27.)*.32;
 float fine=noise(coord*116.);
 float fleck=noise(coord*225.);
 bool gel=m<.5;
 vec3 base;
 float opacity=1.;
 if(gel){
  float veins=smoothstep(.19,.85,noise(coord*3.85+.56*mist)+.1*(mist-.5));
  if(kind==0)base=mix(vec3(.923,.135,.284),vec3(1.,.56,.541),veins);
  else if(kind==1)base=mix(vec3(1.,.53,.13),vec3(1.,.885,.485),veins);
  else base=mix(vec3(.985,.715,.805),vec3(1.,.955,.876),veins);
  base+=.053*(mist-.5);
 }else{
  float bloom=smoothstep(.255,.752,.52*wax+.36*noise(coord*1.48)+.039*mist+.021*fine);
  vec3 tint=kind==0?vec3(1.,.535,.583):kind==1?vec3(1.,.597,.193):vec3(.713,.539,.865);
  base=mix(vec3(1.,.965,.89),tint,bloom);
  if(m>1.5)base=mix(base,vec3(1.,.903,.807),.49);
  base+=.044*(mist-.5)+.03*(fine-.5)+.022*(fleck-.5)+.018*grit;
 }
 N=normalize(N+vec3(fine-.5,fleck-.5,0.)*(gel?.015:.047)+vec3(mist-.5,wax-.5,0.)*.038);
 vec3 L=normalize(vec3(-.46,-.65,.64));
 float key=dot(L,N);
 float wrap=clamp(.56+.48*key,0.,1.);
 float rim=pow(1.-max(0.,N.z),3.);
 float spec=max(0.,dot(N,normalize(L+vec3(0,0,1))));
 vec2 box=vec2(N.x+.308+.24*N.y,N.y+.421);
 float windowLight=exp(-dot(box*vec2(294.,29.),box));
 float glint=exp(-dot((N.xy-vec2(.63,-.32))*vec2(520.,15.),N.xy-vec2(.63,-.32)));
 vec3 light=mix(vec3(.566,.42,.409),vec3(1.038,1.018,1.),wrap);
 light+=vec3(.166,.132,.116)*max(0.,N.y)+rim*.085;
 vec3 rgb=base*light;
 if(gel){
  vec3 reflected=reflect(vec3(0,0,-1),N);
  float band=smoothstep(.91,.974,reflected.y);
  rgb+=.09*pow(spec,12.)+.62*pow(spec,186.)+.42*pow(windowLight,2.)+.43*glint+.21*rim+.129*band;
  rgb+=vec3(.063,.018,.003)*max(0.,N.y);
 }else{
  rgb+=.064*pow(spec,16.)+.064*windowLight+.046*glint;
  rgb+=vec3(.052,.025,.02)*pow(1.-wrap,2.);
 }
 color=vec4(rgb*shade,1.);
}`;
function program(shader){
 let prog=gl.createProgram();
 for(let [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,shader]]){
 let s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
 if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
 gl.attachShader(prog,s)
 }
 gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
 return prog
}
const depthPass=program(pre),mainPass=program(fs),buffer=gl.createBuffer(),target=gl.createFramebuffer(),depthBuffer=gl.createRenderbuffer(),relief=gl.createTexture();
gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
for(let i=0;i<4;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,i===3?1:3,gl.FLOAT,false,40,i*12)}
gl.enable(gl.DEPTH_TEST);
function resize(){
 width=innerWidth;height=innerHeight;let ratio=Math.min(3,Math.max(1.5,devicePixelRatio||1),Math.sqrt(4500000/(width*height)));
 C.width=Math.round(width*ratio);C.height=Math.round(height*ratio);
 X=width/2;Y=height*.506;scale=Math.min(width*.398,height*(height<510?.34:.282));
 gl.viewport(0,0,C.width,C.height);
 gl.bindTexture(gl.TEXTURE_2D,relief);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RG8,C.width,C.height,0,gl.RG,gl.UNSIGNED_BYTE,null);
 for(let p of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,p,gl.NEAREST);
 for(let p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE);
 gl.bindRenderbuffer(gl.RENDERBUFFER,depthBuffer);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,C.width,C.height);
 gl.bindFramebuffer(gl.FRAMEBUFFER,target);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,relief,0);
 gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depthBuffer);
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);wake()
}
let stream=new Float32Array(1400000),off=0;
function emit(p,n,r,m){
 if(off+10>stream.length){let a=new Float32Array(stream.length*2);a.set(stream);stream=a}
 stream[off++]=p.x;stream[off++]=p.y;stream[off++]=p.z;
 stream[off++]=n.x;stream[off++]=n.y;stream[off++]=n.z;
 stream[off++]=r.x;stream[off++]=r.y;stream[off++]=r.z;stream[off++]=m
}
const side=new V(),edge=new V();
function wall(a,b,c,d,r){
 side.subVectors(b,a).cross(edge.subVectors(c,a)).normalize();
 if(side.z<0)side.negate();
 emit(a,side,r,2);emit(b,side,r,2);emit(c,side,r,2);
 emit(c,side,r,2);emit(d,side,r,2);emit(a,side,r,2)
}
function plate(c){
 if(c.gone&&!c.cling)return;
 let g=c.damage,tilt=c.peel,mid=c.w,hinge=c.hinge.clone().applyQuaternion(rot);
 let h=c.cling?.62:.41;
 if(g){
 for(let p of c.points){
 let w=p.w,d=mid.dot(hinge)-w.dot(hinge);
 let lip=tilt*(.068+d*h)+g*.01*c.tilt;
 let spread=tilt*(c.cling?.084:.041);
 p.skin.copy(p.pos).addScaledVector(w,.036+lip).addScaledVector(hinge,spread);
 p.skin.addScaledVector(mid,g*.057).addScaledVector(w,-g*.057);
 p.shade.copy(p.normal).addScaledVector(hinge,h*tilt).lerp(mid,.29*g).normalize();
 }
 }
 for(let face of c.faces)for(let p of face)emit(p.skin,p.shade,p.v,1);
 if(!g)return;
 for(let p of c.border)p.back.copy(p.skin).addScaledVector(p.shade,-.044);
 let a=c.border.at(-1);
 for(let b of c.border){
 wall(a.skin,b.skin,b.back,a.back,a.v);
 if(tilt>.01){
 emit(a.back,a.shade,a.v,2);emit(b.back,b.shade,b.v,2);emit(c.points[0].skin,mid,c.center,2)
 }
 a=b
 }
}
function shard(f){
 let c=f.c,border=c.border;
 let spin=new Q().setFromEuler(new THREE.Euler(f.tilt,f.tilt*.6,f.a));
 let z=new V(0,0,1),align=new Q().setFromUnitVectors(c.center,z),orient=spin.clone().multiply(align);
 let center=new V(f.x,f.y,f.z-.89),normal=z.applyQuaternion(spin);
 let base=center.clone().addScaledVector(normal,-.038*f.size);
 for(let p of border){
 p.skin.subVectors(p.v,c.center).applyQuaternion(orient).multiplyScalar(f.size).add(center);
 p.shade.copy(p.v).applyQuaternion(orient);
 p.back.copy(p.skin).addScaledVector(normal,-.038*f.size)
 }
 let a=border.at(-1);
 for(let b of border){
 emit(a.skin,a.shade,a.v,1);emit(b.skin,b.shade,b.v,1);emit(center,normal,c.center,1);
 emit(a.back,normal,a.v,2);emit(b.back,normal,b.v,2);emit(base,normal,c.center,2);
 wall(a.skin,b.skin,b.back,a.back,a.v);a=b
 }
}
for(let p of vertices){p.skin=new V();p.shade=new V();p.back=new V();p.core=new V()}
for(let c of cells)c.points=[...new Set(c.faces.flat())];
// Loft an incompressible ribbon along a curved strand. Drag narrows the waist.
function ribbon(root,tip,weight,R,coord,arc,phase){
 let axis=tip.clone().sub(root),len=axis.length();if(len<.04||weight<.03)return;
 let lateral=new V(-axis.y,axis.x,0).normalize();
 let binormal=new V().crossVectors(axis,lateral).normalize();
 let prev=null;
 for(let i=0;i<=32;i++){
 let t=i/32,u=Math.sin(Math.PI*t),taper=Math.sqrt(Math.max(.0001,1-t**7));
 let belly=1.05-.21*t+.075*Math.sin(7*t+phase);
 let radius=R*weight*taper*(belly-.41*u*clamp(len*.78));
 let center=root.clone().lerp(tip,t).addScaledVector(lateral,u*arc);
 center.y+=.095*u*len;center.z+=.146*u;
 let ring=[];
 for(let j=0;j<28;j++){
 let a=j*Math.PI/14,x=Math.cos(a),y=Math.sin(a),fold=1+.092*Math.sin(3*a+4*t+phase)+.047*Math.cos(5*a-3*t);
 let v=center.clone().addScaledVector(lateral,x*radius*fold).addScaledVector(binormal,y*radius*fold*.83);
 let n=lateral.clone().multiplyScalar(x).addScaledVector(binormal,1.18*y).addScaledVector(axis,(.18+Math.pow(t,8)*2.9)/len).normalize();
 ring.push({v,n,r:coord.clone().addScaledVector(lateral,x*.18).addScaledVector(binormal,y*.15).addScaledVector(axis,t*.53)})
 }
 if(prev)for(let j=0;j<28;j++){
 let l=(j+1)%28;
 for(let p of [prev[j],ring[j],ring[l],prev[j],ring[l],prev[l]])emit(p.v,p.n,p.r,0)
 }
 prev=ring
 }
}
// Sample a cohesive pressure lobe. Each ellipsoid participates in a smooth
// union, then surface nets reconstruct a closed mesh, including the underside.
function pour(b,rise,pulse,sag){
 let a=b.at,t=b.axis.clone().multiplyScalar(b.axis.y<0?-1:1);
 let x=a.x*1.045,y=a.y*.96,z=a.z*.735;
 let blobs=[],low=[9,9,9],high=[-9,-9,-9];
 let step=.039;
 function lump(i,j,k,r,s,h){
 let v=[i,j,k,r,s,h];
 for(let d=0;d<3;d++){low[d]=Math.min(low[d],v[d]-v[d+3]-.14);high[d]=Math.max(high[d],v[d]+v[d+3]+.14)}
 blobs.push(v)
 }
 let u=rise*clamp((a.z-.08)*3);
 if(u<.04)return;
 let L=kind===2?.48:1;
 let p=pulse*L;
 let ex=t.x*.35,ey=.33*t.y+.31;
 let amount=.75+.25*Math.sin(b.local.x*55);
 let shift=.24*u+.16*p;
 lump(x,y,z-.105+shift*.64,.331*u,.38*u,.294*u);
 lump(x+.14*u,y+.075*u,z+shift*.83,.218*u,.23*u,.19*u);
 lump(x-.16*u,y-.057*u,z+shift*.79,.217*u,.234*u,.167*u);
 for(let j=0;j<3;j++){
 let s=j-1,arm=s===0?1:s===1?.66:.37;
 let ax=ex*L*(arm+.42)+s*.246,ay=ey*arm*L;
 let reach=u*(.54+.41*sag)+p*.35;
 for(let i=1;i<=5;i++){
 let f=i*.2,flow=f*reach;
 let h=(s===0?.14:.083)*u*(1-.32*Math.sin(f*Math.PI)+.18*Math.cos(f*6.28));
 let xx=x+ax*flow+s*.095*u+.045*Math.sin(f*4+s)*u;
 let yy=y+ay*flow+.18*sag*L*f*f*u+.074*u;
 let zz=z+(.26+.095*Math.sin(f*3.14))*u+.19*p-.34*flow*flow*arm;
 lump(xx,yy,zz,h*1.15,h*1.42,h)
 }
 }
 b.cover=[(low[0]+high[0])*.5,(low[1]+high[1])*.5,(high[0]-low[0])*.42,(high[1]-low[1])*.42];
 let dims=high.map((n,i)=>Math.ceil((n-low[i])/step)+1);
 let [nx,ny,nz]=dims,D=nx*ny,K=D*nz;
 let field=new Float32Array(K);field.fill(1);
 let [X,Y,Z]=low;
 for(let [cx,cy,cz,rx,ry,rz] of blobs){
 let min=Math.min(rx,ry,rz),pad=1+.1/min;
 let x0=Math.max(0,Math.floor((cx-rx*pad-X)/step)),x1=Math.min(nx-1,Math.ceil((cx+rx*pad-X)/step));
 let y0=Math.max(0,Math.floor((cy-ry*pad-Y)/step)),y1=Math.min(ny-1,Math.ceil((cy+ry*pad-Y)/step));
 let z0=Math.max(0,Math.floor((cz-rz*pad-Z)/step)),z1=Math.min(nz-1,Math.ceil((cz+rz*pad-Z)/step));
 for(let k=z0;k<=z1;k++)for(let j=y0;j<=y1;j++){
 let yz=((Z+step*k-cz)/rz)**2+((Y+step*j-cy)/ry)**2;
 for(let i=x0,v=k*D+j*nx+i;i<=x1;i++,v++){
 let d=(Math.sqrt(yz+((X+step*i-cx)/rx)**2)-1)*min;
 let old=field[v],h=Math.max(.078-Math.abs(old-d),0);
 field[v]=Math.min(d,old)-h*h/.312
 }
 }
 }
 let nodes=new Array(K),idx=[0,1,nx,nx+1,D,D+1,D+nx,D+nx+1],strides=[1,nx,D];
 let corners=[0,0,0],faces=[];
 for(let k=1;k<nz-2;k++)for(let j=1;j<ny-2;j++)for(let i=1,v=k*D+j*nx+i;i<nx-2;i++,v++){
 let inside=field[v]<0;
 if((field[v+1]<0)===inside&&(field[v+nx]<0)===inside&&(field[v+nx+1]<0)===inside&&(field[v+D]<0)===inside&&(field[v+D+1]<0)===inside&&(field[v+D+nx]<0)===inside&&(field[v+D+nx+1]<0)===inside)continue;
 let num=0,sx=0,sy=0,sz=0;
 for(let c=0;c<8;c++)for(let d=0;d<3;d++){
 let bit=1<<d;if(c&bit)continue;
 let u=v+idx[c],l=field[u],r=field[u+strides[d]];
 if((l<0)===(r<0))continue;
 let f=l/(l-r);num++;
 sx+=(c&1)+(d===0?f:0);sy+=((c>>1)&1)+(d===1?f:0);sz+=(c>>2)+(d===2?f:0)
 }
 let pos=new V(X+step*(i+sx/num),Y+step*(j+sy/num),Z+step*(k+sz/num));
 let n=new V();
 for(let o of idx){
 let l=v+o;n.x+=field[l+1]-field[l-1];n.y+=field[l+nx]-field[l-nx];n.z+=field[l+D]-field[l-D]
 }
 n.normalize();
 nodes[v]={pos,n,r:pos.clone().sub(a).applyQuaternion(rot.clone().invert()).add(b.local)};
 for(let d=0;d<3;d++)if((field[v+strides[d]]<0)!==inside){
 let l=strides[(d+1)%3],r=strides[(d+2)%3];
 if(nodes[v-l]&&nodes[v-r]&&nodes[v-l-r])faces.push(v,v-l,v-l-r,v,v-l-r,v-r)
 }
 }
 let start=off;
 for(let i of faces){let p=nodes[i];emit(p.pos,p.n,p.r,0)}
 b.saved=stream.slice(start,off);b.place=rot.clone();b.origin=b.at.clone();b.baseCover=b.cover.slice()
}
function fluid(){
 if(kind===1)return;
 for(let b of vents.slice(-4)){
 let a=b.at;if(a.z<.08){b.cover=null;continue}let offset=off;
 let rise=1-Math.exp(-Math.max(b.age-.034,0)*18),pulse=Math.sin(clamp((b.age-.034)*4.5)*Math.PI);
 if(!b.saved){
 if(rise<.025)continue;
 pour(b,1,0,1)
 }else{
 if(off+b.saved.length>=stream.length){let a=new Float32Array(stream.length*2);a.set(stream);stream=a}
 stream.set(b.saved,off);off+=b.saved.length
 }
 if(!b.saved)continue;
 let src=b.origin,Qd=rot.clone().multiply(b.place.clone().invert());
 let u=new V(),orient=!rot.equals(b.place);
 let flow=rise*(.60+.40*clamp(b.age*1.21))+.129*pulse;
 let size=rise+.1*pulse;
 let ox=a.x*1.045,oy=a.y*.96,oz=a.z*.735;
 for(let i=offset;i<off;i+=10){
 let x=stream[i]-src.x*1.045,y=stream[i+1]-src.y*.96,z=stream[i+2]-src.z*.735;
 let tail=clamp((y-.16)*2.2);
 u.set(x*size,y*mix(size,flow,tail),z*rise+.207*pulse-.144*(1-rise));
 if(orient)u.applyQuaternion(Qd);
 stream[i]=ox+u.x;stream[i+1]=oy+u.y;stream[i+2]=oz+u.z;
 if(orient){u.fromArray(stream,i+3).applyQuaternion(Qd);u.toArray(stream,i+3)}
 }
 u.set(b.baseCover[0]-src.x*1.045,b.baseCover[1]-src.y*.96,.22).applyQuaternion(Qd);
 b.cover=[ox+u.x,oy+u.y,b.baseCover[2],b.baseCover[3]];
 if(!turn)for(let f of [...fingers.values(),...tails])if(f.anchor&&f.anchor.distanceToSquared(a)<.36){
 let drag=f.q.clone().sub(f.lastBurst||f.start||new V(f.anchor.x,f.anchor.y*.91,0)).clampLength(0,1.2);
 let pressure=f.age?0:f.load*(f.used?.35:1);
 let stretch=kind===2?.64:.43;
 for(let i=offset;i<off;i+=10){
 let z=stream[i+2]-a.z*.68;
 let d=(stream[i]-a.x)**2+(stream[i+1]-a.y*.91)**2;
 let w=clamp((z+.04)*1.98)*clamp(1-d*.94);
 stream[i]+=drag.x*w*stretch+pressure*w*(stream[i]-a.x)*.38;
 stream[i+1]+=drag.y*w*stretch+pressure*w*(stream[i+1]-a.y*.91+.21)*.44;
 stream[i+2]-=pressure*w*.181;
 stream[i+3]-=drag.x*w*.42;stream[i+4]-=drag.y*w*.42
 }
 }
 }
 if(turn)return;
 for(let f of [...fingers.values(),...tails])if(f.anchor){
 let a=f.anchor,root=new V(a.x,a.y*.91,a.z*.66),q=f.q.clone();
 let d=Math.hypot(root.x-q.x,root.y-q.y);
 if(d<.16)continue;
 q.z=root.z+.45+.085*Math.sin(d*4);
 let k=clamp((d-.16)*4.6)*(1-clamp((f.age||0)*1.65));
 ribbon(root,q,k,kind===2?.245:.204,a,-.09,.36);
 if(kind===2&&d>.36)ribbon(root.clone().add(new V(.1,.09,0)),q,k*.6,.114,a,.11,.9)
 }
}
function render(){
 off=0;
 for(let p of vertices){
 p.core.copy(p.pos).addScaledVector(p.w,-.021);
 p.skin.copy(p.pos).addScaledVector(p.w,.036);p.shade.copy(p.normal)
 }
 for(let [a,b,c] of mesh){emit(a.core,a.normal,a.v,0);emit(b.core,b.normal,b.v,0);emit(c.core,c.normal,c.v,0)}
 for(let c of cells)if(!c.damage)plate(c);
 for(let c of cells)if(c.damage)plate(c);
 fluid();for(let f of flakes)shard(f);
 let end=off/10;
 for(let [x,y] of [[-2,-2],[2,-2],[-2,2],[2,-2],[2,2],[-2,2]]){
 let v=new V(x,y,-.93);emit(v,new V(0,0,1),v,4)
 }
 gl.bufferData(gl.ARRAY_BUFFER,stream.subarray(0,off),gl.STREAM_DRAW);
 for(let p of [depthPass,mainPass]){
 let first=p===depthPass;
 gl.bindFramebuffer(gl.FRAMEBUFFER,first?target:null);
 gl.bindTexture(gl.TEXTURE_2D,first?null:relief);
 gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(p);
 gl.uniform2f(gl.getUniformLocation(p,'view'),2*scale/width,-2*scale/height);
 gl.uniform1f(gl.getUniformLocation(p,'grain'),seed);
 gl.uniform1i(gl.getUniformLocation(p,'kind'),kind);
 gl.drawArrays(gl.TRIANGLES,0,first?end:off/10);
 }
}
function frame(ms){
 let dt=clamp((ms-now)/1000,.001,.075);now=ms;
 if(dirty>0||fingers.size||vents.some(b=>b.age<1.3)||flakes.some(f=>!f.rest)){
 let n=Math.ceil(dt/.021);for(let i=0;i<n;i++)physics(dt/n,ms-(n-i-1)*dt*1000/n);
 render();dirty-=dt;
 }
 requestAnimationFrame(frame)
}
window.onresize=resize;C.onwebglcontextlost=e=>e.preventDefault();C.onwebglcontextrestored=()=>location.reload();resize();reset();requestAnimationFrame(frame)
