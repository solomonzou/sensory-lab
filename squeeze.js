'use strict';
const $=id=>document.getElementById(id),C=$('canvas'),ctx=C.getContext('2d'),V=THREE.Vector3,Q=THREE.Quaternion,vec=a=>new V(...a),rand=Math.random,clamp=(x,a=0,b=1)=>Math.max(a,Math.min(x,b)),mix=(x,y,t)=>x+(y-x)*t;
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
 {name:'白莓爆浆',tip:'按住一侧，破壳后向外挤出莓酱',hard:.93,radius:.58,drag:.62,spring:145,damp:14,colors:['#98283c','#fff1df','#ffa497','#da5759']},
 {name:'冰橙脆裂',tip:'双指慢慢收紧，再沿裂口碾碎冰壳',hard:.75,radius:.34,drag:.32,spring:252,damp:23,colors:['#b94409','#fff1ce','#ffad46','#e45d12']},
 {name:'莓乳拉丝',tip:'捏破后，按住乳馅慢慢向外拉',hard:1.15,radius:.45,drag:1.05,spring:85,damp:15,colors:['#9d2941','#ffe3de','#f97875','#b72843']}
];
let kind=0,P=profiles[0],tails=[],drops=[],maps=[],U,W;
photos.forEach((src,i)=>{
 const im=new Image();im.onload=()=>{
 let c=document.createElement('canvas');c.width=c.height=512;
 let g=c.getContext('2d');g.drawImage(im,0,0);maps[i]=g.getImageData(0,0,512,512).data;wake()
 };im.src='data:image/jpeg;base64,'+src
});
function burst(x,p){
 play('snap',x,.88+p*.16,kind===1?1.16:.86);
 play('crack',x,.54,.83,.012);
 if(kind===1){
 for(let i=0;i<5;i++)play(i%2?'snap':'crack',x+rand()*.5-.25,.37-i*.04,1+rand()*.4,.032+i*i*.012);
 play('grain',x,.54,.86,.077)
 }else{
 play(kind?'soft':'pop',x,.91,kind?.76:.94,.032);
 play(kind?'wet':'juice',x,.75,.86,.081);
 play('wet',x,.31,1.14,.224)
 }
}
function spray(q,dir,n){
 for(let i=0;i<n;i++){
 let angle=Math.atan2(dir.y,dir.x)+(rand()-.5)*(n>6?5.7:1.2),r=.012+.066*rand()**2,vel=(1.6+rand()*2.7)*(1.14-4*r);
 drops.push({x:q.x,y:q.y,vx:Math.cos(angle)*vel,vy:Math.sin(angle)*vel,r,life:0});
 }
 if(drops.length>76)drops.splice(0,drops.length-76)
}
function liquid(dt,fs){
 for(let t of tails){
 t.age+=dt;t.q.x=mix(t.q.x,t.anchor.x,dt*9);t.q.y=mix(t.q.y,t.anchor.y*.91,dt*9)
 }
 tails=tails.filter(t=>t.age<.36);
 for(let d of drops){
 d.life+=dt;
 for(let f of fs)if(d.life>.13&&f.q.distanceToSquared(new V(d.x,d.y,0))<.039){
 d.vx=.6*f.vx;d.vy=.6*f.vy;d.r*=Math.exp(-dt*1.45)
 }
 d.x+=d.vx*dt;d.y+=d.vy*dt;d.vy+=dt*(d.life<.28?1.9:0);
 let decay=Math.exp(-dt*(d.life<.29?2.6:12));d.vx*=decay;d.vy*=decay
 }
 drops=drops.filter(d=>d.r>.008&&Math.abs(d.x)<1.43&&Math.abs(d.y)<1.39);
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
 tails=[];drops=[];fingers.clear();rot.identity();flakes.length=0;seed=rand()*100;count=0;energy=0;
 for(let c of cells)Object.assign(c,{damage:0,when:Infinity,gone:false,weak:.91+rand()*.17,tilt:rand()*.6+.5});
 for(let p of vertices)p.dx=p.dy=p.set=p.height=p.vel=p.open=0;
 profiles.forEach((p,i)=>$('p'+i).classList.toggle('selected',kind===i));
 mode(false);wake()
}
profiles.forEach((p,i)=>$('p'+i).onclick=()=>{kind=i;P=p;reset()});
function mode(value){
 turn=value;$('press').classList.toggle('active',!value);$('roll').classList.toggle('active',value);
 $('hint').textContent=turn?'拖动翻面，看看背后还有多少脆壳':count?P.tip:['按住白莓，或双指慢慢夹紧','沿橙瓣轻压，换个位置再捏一次','按住捏开厚壳，再拖动软馅'][kind]
}
function wake(){dirty=1.1}
let width,height,scale,X,Y,N,half,S,buf,depth,nx,ny,mat,raster=document.createElement('canvas'),rc=raster.getContext('2d');
let quality=620,slow=0;
function resize(){
 width=innerWidth;height=innerHeight;let ratio=Math.min(2,devicePixelRatio||1);
 C.width=width*ratio;C.height=height*ratio;ctx.setTransform(ratio,0,0,ratio,0,0);
 X=width/2;Y=height*.506;scale=Math.min(width*.382,height*(height<510?.34:.282));
 N=Math.min(quality,Math.floor(scale*2.96*ratio));half=N*.5;S=N/2.96;raster.width=raster.height=N;
 U=new Float32Array(N*N);W=new Float32Array(N*N);buf=rc.createImageData(N,N);depth=new Float32Array(N*N);nx=new Float32Array(N*N);ny=new Float32Array(N*N);mat=new Uint8Array(N*N);wake()
}
function pos(e){return new V((e.clientX-X)/scale,(e.clientY-Y)/scale,0)}
function pick(x,y){
 let i=Math.round(half+y*S)*N+Math.round(half+x*S),z=depth[i];
 if(Math.abs(x)>1.38||Math.abs(y)>1.38||!(z>-.95))return null;
 let a=new V(x,y/.911,z/.88).normalize();return a
}
C.onpointerdown=e=>{
 let q=pos(e),a=pick(q.x,q.y);audio();C.setPointerCapture(e.pointerId);
 let f={a,q,start:q.clone(),last:q.clone(),beg:performance.now(),load:0,used:false,speed:0,slip:0,angle:0};
 fingers.set(e.pointerId,f);if(!turn&&a)play('soft',a.x,.21,.82);wake()
};
C.onpointermove=e=>{
 let f=fingers.get(e.pointerId);if(!f)return;let q=pos(e),d=q.clone().sub(f.q);
 if(turn){drops=drops.filter(d=>d.x*d.x+d.y*d.y>1.06);tails=[]}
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
function crack(f,c){
 f.used=true;f.release=T;f.lastBurst=f.q.clone();energy=.086;
 burst(c.w.x,f.load);
 let dir=f.q.clone().sub(f.start);if(dir.length()<.09)dir.set(.13-c.w.y,.43+c.w.x,0);dir.normalize();
 if(kind===0)spray(f.at,dir,13);
 f.anchor=f.at.clone();f.jetted=0;
 let front=[c],seen=new Set(front);
 for(let d of front){
 let delta=d.w.clone().sub(c.w),r=delta.length(),a=delta.normalize().dot(dir);
 if(r>(P.radius+.17*Math.abs(a)+.12*a)*d.weak){d.damage=Math.max(d.damage,.54);continue}
 d.damage=1;d.when=Math.min(d.when,T+r*(kind===1?.128:.205));d.dir=dir;d.centerHit=c.w.clone();
 for(let n of d.near)if(!n.gone&&!seen.has(n)){front.push(n);seen.add(n)}
 }
}
function detach(c){
 if(!count++){mode(turn)}
 c.gone=true;
 let center=c.w.clone(),dir=center.clone().sub(c.centerHit).normalize().addScaledVector(c.dir,.42);
 let v=new V(dir.x,dir.y,0).multiplyScalar(.45+rand()*1.28);
 const p={x:center.x,y:center.y*.91,z:.03,vx:v.x,vy:v.y,vz:.35+rand()*1.36,spin:rand()*6-3,a:0,birth:T,
 size:kind===0?.72:1,poly:c.border.map(u=>[u.w.x-center.x,(u.w.y-center.y)*.91]),rest:false};
 flakes.push(p);play('snap',p.x,kind===1?.26:.12,.94+rand()*.36)
}
function moveFlakes(dt,fs){
 for(let i=flakes.length-1;i>=0;i--){
 let p=flakes[i];
 if(!p.rest){
 p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.vz-=7*dt;p.a+=p.spin*dt;
 if(p.z<0){p.z=0;p.vz=0;p.vx*=.68;p.vy*=.68;p.spin*=.62;if(Math.abs(p.vx)+Math.abs(p.vy)<.04)p.rest=true}
 let bound=Math.min(1.72,X/scale-.08);
 if(Math.abs(p.x)>bound){p.x=Math.sign(p.x)*bound;p.vx*=-.44}
 if(Math.abs(p.y)>1.11){p.y=Math.sign(p.y)*1.11;p.vy*=-.36}
 }
 if(T-p.birth<.24)continue;
 for(let f of fs)if(Math.hypot(p.x-f.q.x,p.y-f.q.y)<.195){
 flakes.splice(i,1);play('snap',p.x,.32*p.size,1.15);
 if(p.size>.32)for(let j=0;j<3;j++)flakes.push({...p,birth:T,vx:rand()-.5,vy:rand()-.5,vz:rand()*.66,rest:false,a:rand()*6,size:p.size*.5});
 break
 }
 }
 if(flakes.length>260)flakes.splice(0,flakes.length-260)
}
function physics(dt,ms){
 T+=dt;energy*=Math.exp(-10*dt);
 let fs=turn?[]:[...fingers.values()];
 for(let c of cells){c.w.copy(c.center).applyQuaternion(rot);if(!c.gone&&c.when<=T)detach(c)}
 for(let f of fs){
 let age=(ms-f.beg)/1000,d=f.q.distanceTo(f.last);
 f.vx=(f.q.x-f.last.x)/dt;f.vy=(f.q.y-f.last.y)/dt;f.speed=mix(f.speed,Math.min(5,d/dt),.35);f.last.copy(f.q);
 let pinch=0;
 for(let g of fs)if(g!==f)pinch=Math.max(pinch,Math.abs(g.start.distanceTo(f.start)-g.q.distanceTo(f.q)));
 let drag=f.q.clone().sub(f.start);
 f.drag=drag.clone().clampLength(0,P.drag);
 if(!f.a)continue;
 f.at=f.a.clone().lerp(pick(f.q.x,f.q.y)||f.a,.48).normalize();
 let h=fs.length>1?Math.min(.22,age):.24*(1-Math.exp(-16*age))+.86*clamp((age-.19)/1.07);
 if(f.used&&kind!==2&&f.q.distanceTo(f.lastBurst)>.44&&T-f.release>.24){f.used=false;f.a.copy(f.at)}
 let target=clamp(h+pinch*.97+drag.length()*.83+f.speed*.035,0,1.23);
 f.load=mix(f.load,target,1-Math.exp(-dt*19));
 let best=2,c;
 for(let u of cells)if(!u.gone&&u.when===Infinity){let r=u.w.distanceToSquared(f.at);if(r<best){best=r;c=u}}
 f.open=best>.045||!!f.anchor;
 if(f.open&&!f.anchor){f.anchor=f.at.clone();f.jetted=0}
 if(kind===0&&f.open&&f.speed>.6&&T>f.jetted&&f.q.length()<1.12){
 spray(f.q,drag,2);f.jetted=T+.085
 }
 if(c&&best<.102&&!f.used&&!(kind===2&&f.anchor)){
 let pressure=f.load/(P.hard*c.weak*(.93-.15*c.damage));
 for(let u of cells){
 let d=u.w.distanceTo(c.w);if(d>.59||u.gone)continue;
 let next=clamp((pressure-.27-d*.84)*1.65);
 if(next>u.damage){if(next>.13&&u.damage<=.13)play('crack',u.w.x,.16+.16*pressure,1.34);u.damage=next}
 }
 if(pressure>=1)crack(f,c)
 }
 if(f.speed>.13&&T>f.slip){
 f.slip=T+(kind===1?.102:.167)-rand()*.026;
 play(f.open&&kind!==1?(kind?'soft':'wet'):'grain',f.q.x,Math.min(.53,f.speed*.2),.69+f.speed*.093);
 if(f.open&&kind===0)play('juice',f.q.x,.21,.88,.024)
 }
 }
 moveFlakes(dt,fs);liquid(dt,fs);
 let vol=0;
 for(let p of vertices){
 let v=p.w.copy(p.v).applyQuaternion(rot),h=0,dx=0,dy=0;
 let open=p.owners.every(c=>c.gone);
 p.open=mix(p.open,+open,1-Math.exp(-dt*22));
 for(let f of fs)if(f.a){
 let d=v.distanceToSquared(f.at),w=Math.exp(-d*8),ring=Math.exp(-d*2.5);
 let k=f.load*(.55+.45*p.open)*(f.used?.58:1);
 h+=k*(.20*ring-.55*w);
 dx+=f.drag.x*(.32+.44*p.open)*ring;dy+=f.drag.y*(.32+.44*p.open)*ring;
 if(open)p.set=mix(p.set,-.14*w,.85*dt*w);
 }
 let avg=0;for(let n of p.neighbors)avg+=n.height;
 let goal=h+p.set+((kind===0?.22:.125)+.057*Math.sin(p.v.x*23+seed)*Math.cos(p.v.y*21))*p.open+energy*p.open*3.8;
 p.vel+=(P.spring*(goal-p.height)+129*(avg/p.neighbors.length-p.height)-P.damp*p.vel)*dt;
 p.height=clamp(p.height+p.vel*dt,-.38,.42);vol+=(1+p.height)**3;
 p.dx=mix(p.dx||0,dx,1-Math.exp(-dt*(kind===2?9:24)));p.dy=mix(p.dy||0,dy,1-Math.exp(-dt*(kind===2?9:24)))
 }
 let conserve=Math.pow(vertices.length/vol,1/3);
 for(let p of vertices){
 let a=p.v,w=p.w;
 let ripple=.009*Math.sin(7*a.x+seed)*Math.sin(8*a.y+2*a.z)+.006*Math.cos(a.z*11+5*a.x)+.013*Math.sin(3*a.x-2*a.y+seed);
 let k=(1+p.height+ripple)*conserve*(kind===0?1-.106*a.y:1);
 p.pos.set(w.x*k+p.dx,w.y*k*.911+p.dy,w.z*k*.88);
 p.normal.set(0,0,0)
 }
 let A=new V(),B=new V();
 for(let [a,b,c] of mesh){
 A.subVectors(b.pos,a.pos).cross(B.subVectors(c.pos,a.pos));if(A.dot(a.w)<0)A.negate();
 a.normal.add(A);b.normal.add(A);c.normal.add(A)
 }
 for(let p of vertices)p.normal.normalize()
}
function tri(a,b,c,m){
 let x=a.x,y=a.y,z=a.z,bx=b.x-x,by=b.y-y,cx=c.x-x,cy=c.y-y,det=bx*cy-by*cx;if(Math.abs(det)<.001)return;
 let x0=Math.max(0,Math.ceil(Math.min(x,b.x,c.x))),x1=Math.min(N-1,Math.floor(Math.max(x,b.x,c.x))),y0=Math.max(0,Math.ceil(Math.min(y,b.y,c.y))),y1=Math.min(N-1,Math.floor(Math.max(y,b.y,c.y)));
 let rx=cy/det,ry=-cx/det,tx=-by/det,ty=bx/det;
 for(let j=y0;j<=y1;j++){
 let u=(x0-x)*rx+(j-y)*ry,v=(x0-x)*tx+(j-y)*ty;
 for(let k=x0,i=j*N+x0;k<=x1;k++,i++,u+=rx,v+=tx){
 if(u<-.00001||v<-.00001||u+v>1.00001)continue;
 let q=z+u*(b.z-z)+v*(c.z-z);if(q<=depth[i])continue;
 depth[i]=q;nx[i]=a.nx+u*(b.nx-a.nx)+v*(c.nx-a.nx);ny[i]=a.ny+u*(b.ny-a.ny)+v*(c.ny-a.ny);mat[i]=m;U[i]=a.u+u*(b.u-a.u)+v*(c.u-a.u);W[i]=a.v+u*(b.v-a.v)+v*(c.v-a.v)
 }
 }
}
function project(p,c,t){
 let v=p.pos,w=p.w,n=p.normal,g=c?c.damage:0,d=c?c.w:w;
 let factor=.075*g,lip=g*.027*(1+c?.tilt||1);
 let k=t?(.042+lip*(.6+3*(w.y-d.y))):-.019;
 return {u:255+246*p.v.x,v:255+246*p.v.y,x:half+S*(v.x+w.x*k+(d.x-w.x)*factor),y:half+S*(v.y+w.y*k+(d.y-w.y)*factor),z:v.z+w.z*k,nx:n.x+g*.055,ny:n.y-g*.1}
}
// Smooth union of the free surface with the exposed filling.
function blob(x,y,r,z,h){
 let x0=half+S*x,y0=half+S*y,R=S*r;
 for(let j=Math.max(1,Math.floor(y0-R));j<=Math.min(N-2,y0+R);j++)
 for(let k=Math.max(1,Math.floor(x0-R));k<=Math.min(N-2,x0+R);k++){
 let a=(k-x0)/R,b=(j-y0)/R,d=1-a*a-b*b;if(d<=0)continue;
 let i=j*N+k,q=Math.sqrt(d),v=z+h*q,old=depth[i];
 let t=clamp(.5+(v-old)/(.95*r));
 if(!t)continue; if(h<r*.8)t*=clamp(d*3);
 depth[i]=mix(old,v,t)+.475*r*t*(1-t);
 nx[i]=mix(nx[i],a*h/r,t);ny[i]=mix(ny[i],b*h/r,t);
 if(t>.5&&(old<0||mat[i]!==1))mat[i]=4
 }
}
function fluid(){
 for(let d of drops)blob(d.x,d.y,d.r*(1+.18*clamp(d.life*3)),1.31,d.r);
 if(turn||kind===1)return;
 if(kind===0)for(let c of cells)if(c.gone&&c.w.z>.65&&c.id%6===1){
 let rise=clamp((T-c.when)*6);
 let r=(.13+.09*c.tilt)*rise;
 if(r>.01)blob(c.w.x,c.w.y*.91+r*.42,r,c.w.z*.91,r*(.29+.35*Math.sin(rise*3.14)))
 }
 for(let f of [...fingers.values(),...tails])if(f.anchor){
 let a=f.anchor,x=a.x,y=a.y*.91,dist=Math.hypot(x-f.q.x,y-f.q.y),n=Math.ceil(dist*38)+2;
 if(dist>1.76||dist<.05)continue;
 let lift=clamp((dist-.05)*3.7)*(1-(f.age||0)*2.6);
 for(let i=0;i<=n;i++){
 let t=i/n,w=Math.sin(Math.PI*t),r=(kind?.165:.21)*(1-.8*w*clamp(dist*1.23))*(1-.42*t);
 blob(mix(x,f.q.x,t),mix(y,f.q.y,t)+w*dist*.08,r*lift,.93+lift*.27,r*lift)
 }
 }
}
function render(){
 depth.fill(-4);
 for(let p of vertices){p.inner=project(p,null,false);p.outer=project(p,null,true)}
 for(let [a,b,c] of mesh)if(a.w.z>-.44)tri(a.inner,b.inner,c.inner,1);
 for(let c of cells){
 if(c.gone||c.w.z<-.43)continue;
 if(!c.damage){for(let [a,b,d] of c.faces)tri(a.outer,b.outer,d.outer,2);continue}
 for(let [a,b,d] of c.faces)tri(project(a,c,true),project(b,c,true),project(d,c,true),2);
 for(let j=0;j<c.border.length;j++){
 let a=c.border[j],b=c.border[(j+1)%c.border.length],u=project(a,c,true),v=project(b,c,true);
 tri(u,v,a.inner,3);tri(a.inner,b.inner,v,3)
 }
 }
 fluid();
 let photo=maps[kind],fruit=maps[2];
 let data=buf.data;data.fill(0);
 for(let j=1;j<N-1;j++)for(let k=1,i=j*N+1;k<N-1;k++,i++){
 let z=depth[i];if(z< -1.4)continue;
 let m=mat[i],x=nx[i],y=ny[i],nz=Math.sqrt(Math.max(.001,1-x*x-y*y));
 let grit=((Math.imul((i*7919)^(i>>>4),1376312589)>>>13)%1024)/1024-.5;
 let lam=Math.max(0,-.5*x-.59*y+.6*nz),spec=Math.max(0,-.29*x-.34*y+.895*nz);
 let shade=.678+.365*lam-.062*y-.037*x,ao=0;
 for(let d of [-4,-4*N,5,5*N])ao+=clamp((depth[i+d]-z-.016)*4);
 shade*=1-.105*ao;
 let fres=(1-nz)**3;
 let a=4*i;
 let uv=((W[i]|0)*512+(U[i]|0))*4;
 if(m===2){
 let R=photo?photo[uv]:235,G=photo?photo[uv+1]:144,B=photo?photo[uv+2]:128;
 let light=Math.exp(-((x+.28+.22*y)**2*270+(y+.48)**2*18));
 let gloss=32*spec**20+66*light+29*fres+grit*9;
 let film=.17+.12*fres;
 let red=kind===0?R*.94+47:R*.96+17;
 let green=kind===0?G*1.05+7:kind===1?G*.97+31:G*.93+9;
 let blue=kind===0?B*1.2+31:kind===1?B*.76+11:B*.91+21;
 data[a]=mix(red,255,film)*shade+gloss;data[a+1]=mix(green,kind===1?141:176,film)*shade+gloss;data[a+2]=mix(blue,kind===1?45:159,film)*shade+gloss
 }else if(m===1||m===4){
 let g=fruit&&m===1?fruit[uv+1]-106:0;
 let gl=165*spec**68+63*spec**14+46*fres+grit*4;
 if(kind===1){
 let q=grit*62+g*.39;
 data[a]=255*shade+q+gl;data[a+1]=218*shade+q+gl;data[a+2]=140*shade+q+gl
 }else if(kind===2){
 data[a]=(255+g*.15)*shade+gl;data[a+1]=(226+g*.29)*shade+gl;data[a+2]=(207+g*.29)*shade+gl
 }else{
 data[a]=(178+g*.67)*shade+gl+22;data[a+1]=(9+g*.32)*shade+gl;data[a+2]=(36+g*.29)*shade+gl
 }
 }else{data[a]=173*shade;data[a+1]=(kind===1?84:39)*shade;data[a+2]=36*shade}
 data[a+3]=255
 }
 rc.putImageData(buf,0,0);
 ctx.clearRect(0,0,width,height);ctx.save();ctx.translate(X,Y);ctx.scale(scale,scale);
 ctx.save();ctx.translate(.11,.16);ctx.scale(1,.88);
 let sh=ctx.createRadialGradient(0,0,.65,0,0,1.33);sh.addColorStop(0,'#4f1e187d');sh.addColorStop(.4,'#52201a53');sh.addColorStop(.69,'#71352915');sh.addColorStop(1,'#6a383000');ctx.fillStyle=sh;ctx.fillRect(-1.5,-1.5,3,3);ctx.restore();
 ctx.drawImage(raster,-1.48,-1.48,2.96,2.96);
 for(let f of flakes){
 ctx.save();ctx.translate(f.x,f.y-f.z*.72);ctx.rotate(f.a);ctx.scale(f.size,f.size*(.79+.18*Math.cos(f.a)));
 ctx.beginPath();for(let [x,y] of f.poly)ctx.lineTo(x,y);ctx.closePath();
 ctx.shadowColor='#47191359';ctx.shadowBlur=scale*(.015+f.z*.15);ctx.shadowOffsetY=scale*(.018+.1*f.z);
 ctx.fillStyle=P.colors[0];ctx.fill();ctx.shadowColor='transparent';ctx.translate(-.004,-.011);
 let g=ctx.createLinearGradient(0,-.09,.05,.11);g.addColorStop(0,P.colors[1]);g.addColorStop(.28,P.colors[2]);g.addColorStop(1,P.colors[3]);ctx.fillStyle=g;
 ctx.beginPath();for(let [x,y] of f.poly)ctx.lineTo(x,y);ctx.closePath();ctx.fill();ctx.lineWidth=.003;ctx.strokeStyle='#ffe8dc';ctx.stroke();ctx.restore()
 }
 ctx.restore()
}
function frame(ms){
 let dt=clamp((ms-now)/1000,.001,.075);now=ms;
 if(dirty>0||fingers.size||drops.some(d=>d.life<.86)||flakes.some(f=>!f.rest)){
 let n=Math.ceil(dt/.021);for(let i=0;i<n;i++)physics(dt/n,ms);
 render();dirty-=dt;
 if(fingers.size&&dt>.033)slow++;else slow=Math.max(0,slow-1);
 if(slow>=3&&quality>360){quality-=90;slow=0;resize();render();dirty=.45}
 if(!fingers.size&&dirty<=0&&quality!==620){quality=620;slow=0;resize();render();dirty=0}
 }
 requestAnimationFrame(frame)
}
window.onresize=resize;resize();reset();requestAnimationFrame(frame)
