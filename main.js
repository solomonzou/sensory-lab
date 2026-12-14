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
function burst(x,p){
 play('snap',x,1,.91);play('soft',x,.86,.84,.024);
 for(let i=0;i<6;i++)play(i%3?'snap':'crack',x+rand()*.6-.3,.42-i*.047,.82+rand()*.49,.008+i*i*.006);
 play('grain',x,.4,.77,.086)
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
 fingers.clear();rot.identity();flakes.length=0;seed=rand()*100;count=0;energy=0;
 for(let c of cells)Object.assign(c,{damage:0,when:Infinity,gone:false,weak:.91+rand()*.17,tilt:rand()*.6+.5});
 for(let p of vertices)p.set=p.height=p.vel=p.open=0;
 mode(false);wake()
}
function mode(value){
 turn=value;$('press').classList.toggle('active',!value);$('roll').classList.toggle('active',value);
 $('hint').textContent=turn?'拖动翻面，看看背后还有多少脆壳':count?'沿裂缝推开，揉压软馅和碎片':'轻按试脆，长按或双指夹紧捏破'
}
function wake(){dirty=1.1}
let width,height,scale,X,Y,N,half,S,buf,depth,nx,ny,mat,raster=document.createElement('canvas'),rc=raster.getContext('2d');
function resize(){
 width=innerWidth;height=innerHeight;let ratio=Math.min(2,devicePixelRatio||1);
 C.width=width*ratio;C.height=height*ratio;ctx.setTransform(ratio,0,0,ratio,0,0);
 X=width/2;Y=height*.502;scale=Math.min(width*.382,height*(height<510?.34:.282));
 N=Math.min(680,Math.floor(scale*2.96*ratio));half=N*.5;S=N/2.96;raster.width=raster.height=N;
 buf=rc.createImageData(N,N);depth=new Float32Array(N*N);nx=new Float32Array(N*N);ny=new Float32Array(N*N);mat=new Uint8Array(N*N);wake()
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
 if(turn)rot.premultiply(new Q().setFromEuler(new THREE.Euler(-d.y*1.6,d.x*1.6,0))).normalize();
 f.q=q;wake()
};
function end(e){let f=fingers.get(e.pointerId);if(!f)return;
 if(!turn&&f.a){play('soft',f.q.x,f.used?.29:.14,1.31);if(!f.used&&performance.now()-f.beg<130)for(let v of vertices)v.vel-=.88*Math.exp(-v.w.distanceToSquared(f.a)*16)}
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
 let front=[c],seen=new Set(front);
 for(let d of front){
 let delta=d.w.clone().sub(c.w),r=delta.length(),a=delta.normalize().dot(dir);
 if(r>(.49+.19*Math.abs(a)+.11*a)*d.weak){d.damage=Math.max(d.damage,.54);continue}
 d.damage=1;d.when=Math.min(d.when,T+r*.212);d.dir=dir;d.centerHit=c.w.clone();
 for(let n of d.near)if(!n.gone&&!seen.has(n)){front.push(n);seen.add(n)}
 }
}
function detach(c){
 if(!count++){mode(turn)}
 c.gone=true;
 let center=c.w.clone(),dir=center.clone().sub(c.centerHit).normalize().addScaledVector(c.dir,.42);
 let v=new V(dir.x,dir.y,0).multiplyScalar(.45+rand()*1.28);
 const p={x:center.x,y:center.y*.91,z:.03,vx:v.x,vy:v.y,vz:.35+rand()*1.36,spin:rand()*6-3,a:0,birth:T,
 size:1,poly:c.border.map(u=>[u.w.x-center.x,(u.w.y-center.y)*.91]),rest:false};
 flakes.push(p);play('snap',p.x,.29,.94+rand()*.36)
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
 f.speed=mix(f.speed,Math.min(5,d/dt),.35);f.last.copy(f.q);
 let pinch=0;
 for(let g of fs)if(g!==f)pinch=Math.max(pinch,Math.abs(g.start.distanceTo(f.start)-g.q.distanceTo(f.q)));
 let drag=f.q.clone().sub(f.start);
 f.drag=drag.clone().clampLength(0,.48);
 if(!f.a)continue;
 f.at=f.a.clone().lerp(pick(f.q.x,f.q.y)||f.a,.48).normalize();
 let h=fs.length>1?Math.min(.22,age):.24*(1-Math.exp(-16*age))+.86*clamp((age-.19)/1.07);
 if(f.used&&f.q.distanceTo(f.lastBurst)>.38&&T-f.release>.24){f.used=false;f.a.copy(f.at)}
 let target=clamp(h+pinch*.97+drag.length()*.83+f.speed*.035,0,1.23);
 f.load=mix(f.load,target,1-Math.exp(-dt*19));
 let best=2,c;
 for(let u of cells)if(!u.gone&&u.when===Infinity){let r=u.w.distanceToSquared(f.at);if(r<best){best=r;c=u}}
 f.open=best>.045;
 if(c&&best<.102&&!f.used){
 let pressure=f.load/(c.weak*(.89-.16*c.damage));
 for(let u of cells){
 let d=u.w.distanceTo(c.w);if(d>.59||u.gone)continue;
 let next=clamp((pressure-.27-d*.84)*1.65);
 if(next>u.damage){if(next>.13&&u.damage<=.13)play('crack',u.w.x,.16+.16*pressure,1.34);u.damage=next}
 }
 if(pressure>=1)crack(f,c)
 }
 if(f.speed>.13&&T>f.slip){
 f.slip=T+.112-rand()*.027;
 play(f.open?'soft':'grain',f.q.x,Math.min(.39,f.speed*.125),.72+f.speed*.093);
 if(f.open)play('grain',f.q.x,.15,.88,.024)
 }
 }
 moveFlakes(dt,fs);
 let vol=0;
 for(let p of vertices){
 let v=p.w.copy(p.v).applyQuaternion(rot),h=0,dx=0,dy=0;
 let open=p.owners.every(c=>c.gone);
 p.open=mix(p.open,+open,1-Math.exp(-dt*22));
 for(let f of fs)if(f.a){
 let d=v.distanceToSquared(f.at),w=Math.exp(-d*8),ring=Math.exp(-d*2.5);
 let k=f.load*(.39+.61*p.open)*(f.used?.29:1);
 h+=k*(.108*ring-.39*w);
 dx+=f.drag.x*(.34+.46*p.open)*ring;dy+=f.drag.y*(.34+.46*p.open)*ring;
 if(open)p.set=mix(p.set,-.14*w,.85*dt*w);
 }
 let avg=0;for(let n of p.neighbors)avg+=n.height;
 let goal=h+p.set+(.13+.039*Math.sin(p.v.x*23+seed)*Math.cos(p.v.y*21))*p.open+energy*p.open*1.6;
 p.vel+=(166*(goal-p.height)+129*(avg/p.neighbors.length-p.height)-18*p.vel)*dt;
 p.height=clamp(p.height+p.vel*dt,-.34,.26);vol+=(1+p.height)**3;
 p.dx=dx;p.dy=dy
 }
 let conserve=Math.pow(vertices.length/vol,1/3);
 for(let p of vertices){
 let a=p.v,w=p.w;
 let ripple=.009*Math.sin(7*a.x+seed)*Math.sin(8*a.y+2*a.z)+.006*Math.cos(a.z*11+5*a.x)+.013*Math.sin(3*a.x-2*a.y+seed);
 let k=(1+p.height+ripple)*conserve;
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
 depth[i]=q;nx[i]=a.nx+u*(b.nx-a.nx)+v*(c.nx-a.nx);ny[i]=a.ny+u*(b.ny-a.ny)+v*(c.ny-a.ny);mat[i]=m
 }
 }
}
function project(p,c,t){
 let v=p.pos,w=p.w,n=p.normal,g=c?c.damage:0,d=c?c.w:w;
 let factor=.075*g,lip=g*.027*(1+c?.tilt||1);
 let k=t?(.042+lip*(.6+3*(w.y-d.y))):-.019;
 return {x:half+S*(v.x+w.x*k+(d.x-w.x)*factor),y:half+S*(v.y+w.y*k+(d.y-w.y)*factor),z:v.z+w.z*k,nx:n.x+g*.055,ny:n.y-g*.1}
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
 if(m===2){
 let windowLight= Math.exp(-((x+.28+.22*y)**2*320+(y+.48)**2*22));
 let gloss=47*spec**19+60*windowLight+26*fres+grit*11;
 let tone=10*Math.sin(x*5+seed)*Math.sin(y*6+nz*3);
 data[a]=255*shade+gloss+11;data[a+1]=(139+tone)*shade+gloss+9;data[a+2]=(151+tone)*shade+gloss+8;
 }else if(m===1){
 let u=k/S*38,v=j/S*38,ii=Math.floor(u),jj=Math.floor(v),hash=Math.sin(ii*17.57+jj*9.71+seed);
 let dx=u-ii-.5-.21*hash,dy=v-jj-.5-.25*Math.cos(ii+jj*37);
 let bead=dx*dx+dy*dy<.064+.055*hash?1:0;
 let q=grit*36+(grit<-.44?-25:0)+bead*(13-98*dy-60*dx)+9*hash;
 data[a]=267*shade+q;data[a+1]=241*shade+q;data[a+2]=199*shade+q
 }else{data[a]=193*shade;data[a+1]=74*shade;data[a+2]=72*shade}
 data[a+3]=255
 }
 rc.putImageData(buf,0,0);
 ctx.clearRect(0,0,width,height);ctx.save();ctx.translate(X,Y);ctx.scale(scale,scale);
 ctx.save();ctx.translate(.11,.16);ctx.scale(1,.88);
 let sh=ctx.createRadialGradient(0,0,.65,0,0,1.33);sh.addColorStop(0,'#4f1e187d');sh.addColorStop(.4,'#52201a53');sh.addColorStop(.69,'#71352915');sh.addColorStop(1,'#6a383000');ctx.fillStyle=sh;ctx.fillRect(-1.5,-1.5,3,3);ctx.restore();
 ctx.drawImage(raster,-1.48,-1.48,2.96,2.96);
 for(let i=0;i<vertices.length;i+=3){
  let p=vertices[i],u=p.outer;
  if(p.w.z<.13||p.open>.01||mat[Math.floor(u.y)*N+Math.floor(u.x)]!==2)continue;
  let x=(u.x-half)/S,y=(u.y-half)/S,r=.0018+.004*(.5+.5*Math.cos(i*76+seed))**5;
  ctx.beginPath();ctx.arc(x,y,r,0,6.29);ctx.fillStyle=i%4?'#a5333c29':'#fffae9aa';ctx.fill()
 }
 for(let f of flakes){
 ctx.save();ctx.translate(f.x,f.y-f.z*.72);ctx.rotate(f.a);ctx.scale(f.size,f.size*(.79+.18*Math.cos(f.a)));
 ctx.beginPath();for(let [x,y] of f.poly)ctx.lineTo(x,y);ctx.closePath();
 ctx.shadowColor='#47191359';ctx.shadowBlur=scale*(.015+f.z*.15);ctx.shadowOffsetY=scale*(.018+.1*f.z);
 ctx.fillStyle='#bf575c';ctx.fill();ctx.shadowColor='transparent';ctx.translate(-.004,-.011);
 let g=ctx.createLinearGradient(0,-.09,.05,.11);g.addColorStop(0,'#ffd4c9');g.addColorStop(.28,'#ffa5a5');g.addColorStop(1,'#de6b7d');ctx.fillStyle=g;
 ctx.beginPath();for(let [x,y] of f.poly)ctx.lineTo(x,y);ctx.closePath();ctx.fill();ctx.lineWidth=.003;ctx.strokeStyle='#ffe8dc';ctx.stroke();ctx.restore()
 }
 ctx.restore()
}
function frame(ms){
 let dt=clamp((ms-now)/1000,.001,.075);now=ms;
 if(dirty>0||fingers.size||flakes.some(f=>!f.rest)){
 let n=Math.ceil(dt/.017);for(let i=0;i<n;i++)physics(dt/n,ms);
 render();dirty-=dt
 }
 requestAnimationFrame(frame)
}
window.onresize=resize;resize();reset();requestAnimationFrame(frame)
