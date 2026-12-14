const metal=program(`
out vec3 base;
out float glow,blur;
uniform sampler2D density;
uniform bool field;
void main(){
 float id=float(gl_VertexID),r1=hash(vec2(id,2.)),r2=hash(vec2(id,41.)),r3=hash(vec2(id,7.));
 float u=6.28318*r1+t*.105, v=6.28318*r2+t*.53+u*3.;
 float power=band(fract(r1+.5));
 float curl=sin(4.*u-1.56*t+v*.17);
 float radius=.26+.043*sin(3.*u+t*.64)+.018*cos(5.*u-t*.52)+metalLow*.013+metalPulse*.015*curl;
 float thick=(.041+.021*sin(6.*u+v+t*.42)+power*.027+metalPulse*.013)*(.68+.38*r3);
 if(r3>.946)thick+=(r3-.946)*2.38*(.48+.78*metalHigh+.80*metalPulse);
 vec3 p=vec3((radius+thick*cos(v))*cos(u),(radius+thick*cos(v))*sin(u),thick*sin(v)+.089*cos(3.*u+t*.7));
 float angle=.68+.25*sin(t*.24)+look.y*1.45;
 p.yz=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*p.yz;
 angle=.26*sin(t*.28)+look.x;
 p.xy=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*p.xy;
 p.x*=1.28;
 p*=.91;float depth=1.-p.z*.88;
 gl_Position=vec4(2.*p.x*res.y/res.x/depth,.132+2.*p.y/depth,-p.z,1.);
 vec2 uv=gl_Position.xy*.5+.5;
 if(field){gl_PointSize=4.;return;}
 vec2 h=1./vec2(textureSize(density,0));
 vec2 pressure=vec2(texture(density,uv+vec2(h.x,0.)).r-texture(density,uv-vec2(h.x,0.)).r,texture(density,uv+vec2(0.,h.y)).r-texture(density,uv-vec2(0.,h.y)).r);
 gl_Position.xy+=pressure*vec2(res.y/res.x,1.)*(.005-.014*metalPulse-.008*power);
 blur=smoothstep(.095,.33,abs(p.z-.045))*(quality>=2?1.:.56);
 gl_PointSize=clamp((.85+pow(r3,4.)*4.1+hi*.64)*res.y/740./depth,.88,17.)+blur*res.y*.007;
 base=mix(vec3(.58,.205,.054),vec3(1.,.74,.39),.5+.5*sin(5.*u-v+t*.4));
 if(r2<.23)base=vec3(.82,.84,.90);
 if(alloy==1)base=mix(vec3(.42,.53,.62),vec3(.985,.997,1.),r2);
 if(alloy==2)base=mix(vec3(.65,.207,.13),vec3(1.,.717,.655),r2);
 if(alloy==3)base=mix(vec3(.105,.137,.227),vec3(.51,.69,.98),r2);
 glow=(.55+.45*sin(u*9.+v*3.+t*2.))*.63+.19+power*.47;
 glow+=accent*(.17+.45*pow(.5+.5*cos(4.*u-2.1*t),3.))+.10*mid;
}`,`
in vec3 base;in float glow,blur;out vec4 color;uniform bool field;
void main(){
 vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p);if(r>1.)discard;
 vec3 n=vec3(p,sqrt(1.-r));float l=max(0.,dot(n,normalize(vec3(-.4,-.56,.78))));
 if(field){color=vec4((1.-r)*.018,0.,0.,1.);return;}
 vec3 ref=reflect(vec3(0.,0.,-1.),n);
 float softbox=pow(max(0.,1.-abs(ref.y+.34)),13.)+pow(max(0.,1.-abs(ref.x-.52)),24.)*.47;
 float specular=pow(l,15.);
 vec3 c=base*(.14+l*.82+.52*pow(r,5.)+.47*step(.23,p.y)+softbox)*glow+vec3(1.,.965,.9)*specular*1.58;
 color=vec4(mix(c,base*glow,blur),mix(1.,.145*(1.-r),blur));
}`);

function grid(w,h){
 const b=gl.createBuffer(),idx=new Uint32Array(w*h*6);
 let j=0;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=x+y*(w+1);
  idx[j++]=i;idx[j++]=i+1;idx[j++]=i+w+1;idx[j++]=i+1;idx[j++]=i+w+2;idx[j++]=i+w+1;
 }
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,b);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,idx,gl.STATIC_DRAW);
 return {b,w,h,n:idx.length};
}

const echo=program(quad,`
uniform sampler2D past;
out vec4 color;
void main(){
 vec2 uv=gl_FragCoord.xy/res;
 vec2 d=1./vec2(textureSize(past,0));vec3 c=texture(past,uv).rgb;
 vec3 glow=vec3(0.);
 for(int j=0;j<8;j++){
  vec2 off=vec2(cos(.7854*float(j)),sin(.7854*float(j)))*d;
  glow+=texture(past,uv+off*2.).rgb*.073+texture(past,uv+off*6.).rgb*.052;
 }
 color=vec4(max(vec3(0.),c*.45+glow*.37-.034),1.);
}`);
// A live particle buffer stores camera-space centres and Euler orientations.
// Curved petals are instanced meshes. Other particles use analytic soft sprites.
const specks=program(`
layout(location=0)in vec3 p;
layout(location=1)in vec3 ang;
layout(location=2)in vec3 data;
out vec2 uv;
out vec3 normal;
out vec3 params;
out float depth;
uniform bool ringPass;
void main(){
 int k=gl_VertexID;
 vec2 a;
 if(mode==3&&!ringPass){
   int j=k/6,i=k%6;
   a=vec2(j%4,j/4)+vec2(i==1||i==3||i==4?1.:0.,i==2||i==4||i==5?1.:0.);
   a=a*.5-1.;
 }else a=vec2(k==1||k==3||k==4?1.:-1.,k==2||k==4||k==5?1.:-1.);
 depth=p.z;params=data;uv=a;
 float size=data.x;
 float asp=res.x/res.y;
 vec3 q=p;
 if(ringPass){
  q.xz+=a*size;
 }else if(mode==3){
  vec3 v=vec3(a*vec2(.77,1.),.37*a.x*a.x+.18*a.y*a.y-.22*a.y);
  vec3 n=normalize(vec3(-.88*a.x,.22-.36*a.y,1.));
  v.xy=rot(ang.x)*v.xy;n.xy=rot(ang.x)*n.xy;
  v.yz=rot(ang.y)*v.yz;n.yz=rot(ang.y)*n.yz;
  v.xz=rot(ang.z)*v.xz;n.xz=rot(ang.z)*n.xz;
  normal=n;q+=v*size;
 }else{
  vec2 wh=mode==0&&data.y<.5?vec2(.055,1.):vec2(1.);
  q.xy+=rot(ang.x)*(a*wh)*size;
 }
 gl_Position=vec4(2.*(q.x/asp-.01*look.x*q.z),(1.-2.*H()-.028*look.y)*q.z+2.*(q.y-.38),q.z*.98-.27,q.z);
}`,`
in vec2 uv;in vec3 normal,params;in float depth;
out vec4 color;uniform bool ringPass;
void main(){
 float r=length(uv);float focus=1.-smoothstep(.42,1.54,depth);
 if(ringPass){
   float f=sin(r*24.-params.y*11.)*exp(-abs(r-.69)*7.)*.29*params.z;
   float glint=0.;
   if(mode==3){
    float crest=exp(-53.*abs(r-.7))+.53*exp(-58.*abs(r-.52));
    glint=crest*params.z*(.51+.39*uv.x)*smoothstep(0.,.14,params.y);
   }
   color=vec4(vec2(.5)+uv*f,glint,1.-smoothstep(.68,1.,r));return;
 }
 if(mode==3){
   float d=length(vec2(uv.x*(1.+uv.y*.16),uv.y+.23*exp(-abs(uv.x)*9.)*step(0.,uv.y)));
   float edge=1.-smoothstep(.79-.19*focus,.94,d);
   if(edge<.005)discard;
   float l=dot(normalize(normal),normalize(vec3(.6,1.,.38)));
   vec3 c=mix(vec3(.97,.413,.513),vec3(1.,.871,.835),clamp(.43+.43*uv.y+.24*params.y,0.,1.));
   c*=.73+.36*abs(l)+.11*max(0.,-l);
   c+=vec3(.14,.084,.043)*pow(abs(uv.x),2.);
   color=vec4(c,edge*params.z*(1.-focus*.31));return;
 }
 if(r>1.)discard;
 vec3 col=mode==0?vec3(.66,.858,.994):mode==2?vec3(.88,.963,1.):alloy==0?vec3(1.,.59,.175):alloy==2?vec3(1.,.55,.5):vec3(.56,.776,1.);
 float opacity=(1.-smoothstep(.43-.42*focus,1.,r))*(1.-focus*.37);
 if(mode==1)opacity=exp(-r*3.7);
 color=vec4(col,params.z*opacity);
}`);
const particles=[],ripples=[];
let elapsedFX=0,lakeClock=0;
const dropRand=randomSource(13753),bloomRand=randomSource(70103);
const sprayBudget=new Float32Array(12);
function blossom(k,a,force){
 const rnd=bloomRand,zone=k>>2,lane=k%4;
 const z=[1.03,1.78,3.34][zone]+rnd()*[.45,.83,2.24][zone];
 const side=.312+.184*lane+.054*Math.sin(t*1.6+k*2.42)+.17*(rnd()-.5);
 const x=(side-.5)*a*z;
 const seed=rnd(),phase=rnd()*6.283;
 const p={k,zone,x,y:.004,z,x0:x,z0:z,seed,phase,roll:phase,pitch:rnd()*4,yaw:rnd()*4,
  size:(.007+.008*rnd())*(1+zone*.22),life:0,fade:0,spin:rnd()>.5?1:-1,
  span:1.15+rnd()*1.47,reach:(.096+.16*rnd()+.13*force)*Math.pow(z,.59)};
 if(rnd()<.25)ripples.push({x,z,time:0,life:1.41});
 return p;
}
function stepBlossoms(dt,amount,a,initial){
 const real=dt>0?wallStep:0;
 const motion=real*speed*.01;
 // The pond keeps moving when the particle switch is off or input is silent.
 lakeClock-=motion;
 if(initial||lakeClock<=0){
  const count=initial?5:1;
  for(let i=0;i<count;i++){
   const z=1.21+bloomRand()*1.12;
   ripples.push({x:(bloomRand()*.60-.18)*a*z,z,time:initial?i*.32:0,life:2.15,quiet:true});
  }
  lakeClock=.37+.29*bloomRand();
 }
 if(!amount||!strength){particles.length=0;sprayBudget.fill(0);return;}
 if(!audioOpen){
  // Freeze on the last pose and fade on wall time. No continued fall in silence.
  sprayBudget.fill(0);
  for(let i=particles.length-1;i>=0;i--){
   const p=particles[i];p.fade-=real*6.7;
   if(p.fade<=0)particles.splice(i,1);
  }
  return;
 }
 if(!real)return;
 let mass=0;
 for(const v of zones)mass+=v*v;
 const density=amount*Math.min(1.6,a/1.68)*(.84+.08*quality);
 const budget=Math.ceil(355*density);
 for(let k=0;k<12;k++){
   const v=zones[k];
   if(v<.043)continue;
   const share=v*v/Math.max(.1,mass);
   // Sustain feeds a thin stream. A new note lifts a local cluster.
   sprayBudget[k]+=density*(motion*(6.8*v+share*(26+30*surge))+
     share*(kickAge===0?15*impact:0)+real*share*146*laneLift[k]);
   while(sprayBudget[k]>=1&&particles.length<budget){
    particles.push(blossom(k,a,clamp(v+.45*accent)));
    sprayBudget[k]--;
   }
   sprayBudget[k]%=1;
 }
 for(let i=particles.length-1;i>=0;i--){
  const p=particles[i],v=zones[p.k];
  p.life+=motion;
  const f=p.life/p.span;
  if(f>=1){
   if(p.seed<.39)ripples.push({x:p.x,z:p.z,time:0,life:1.67});
   particles.splice(i,1);continue;
  }
  const arch=Math.sin(Math.PI*f),spin=p.phase+p.spin*(6.7+3.*p.seed)*f;
  const r=arch*p.z0*(.034+.052*p.seed+.024*v);
  p.x=p.x0+r*Math.cos(spin)+p.z0*.076*f;
  p.z=p.z0-arch*p.z0*.093+r*.83*Math.sin(spin);
  p.y=.003+p.reach*arch*(.76+.37*v+.33*surge+.13*Math.sin(spin*1.7));
  p.pitch+=motion*(1.26+1.69*p.seed+.9*v);
  p.yaw+=motion*(p.seed-.47)*(3.1+2.2*hi);
  p.roll+=motion*p.spin*(1.7+1.21*p.seed+1.51*accent+v);
  p.fade=Math.min(1,p.fade+real*10,f*13,(1-f)*11);
 }
 particles.sort((p,q)=>q.z-p.z);
}
function spawn(m,a,first){
 const rnd=dropRand;
 const z=.6+Math.pow(rnd(),1.7)*6.2;
 const h=m===0?.47:m===2?.56:.55;
 let x=(rnd()-.5)*a*z,y=.38+z*(h+.11);
 const p={x,y,z,roll:rnd()*6,pitch:rnd()*5,yaw:rnd()*5,seed:rnd(),id:rnd()*6.28,life:0,vel:0,vx:0,kind:0,fade:.9};
 if(first)p.y=Math.max(.018,.38+z*(h-rnd()));
 if(m===1){
  p.y=first?p.y:-.04;p.vel=.08+.53*rnd();p.size=.002+rnd()*.008;
 }else if(m===2){
  p.vel=-.074-.134*rnd();p.size=.0012+rnd()*.0046;p.fade=.28+rnd()*.68;
 }
 return p;
}

// Firework coordinates are in units of viewport height. Each star follows a
// projected 3-D path, shared by its luminous tip and its tapered trail.
const festival=program(`
layout(location=0) in vec3 launch;
layout(location=1) in vec3 tint;
layout(location=2) in vec4 params;
uniform vec4 origin; // centre x, centre height, radius, age
uniform vec4 style;  // gravity, decay, trail duration, brightness
out vec2 coord;
out vec3 glow;
out float seed,life;
flat out int part;
vec2 path(float age){
 float d=1.-exp(-style.y*age);
 vec3 delta=launch*origin.z*d;
 delta.x+=.009*age*age+.0016*sin(9.*age+37.*params.x)*age;
 delta.y-=style.x*age*age;
 return origin.xy+delta.xy/(1.+delta.z*1.13);
}
void main(){
 int k=gl_VertexID;
 int joint=k/6;
 int c=k%6;
 float side=c==1||c==3||c==4?1.:-1.;
 float end=c==2||c==4||c==5?1.:0.;
 seed=params.x;
 float age=origin.w-params.w;
 life=sat(age/params.y);
 float brightness=(1.-smoothstep(.52,1.,life))*step(0.,age)*style.w;
 vec2 pos;
 float pixel=max(.001,1./res.y);
 if(k<60){
  part=0;
  float along=(float(joint)+end)/10.;
  float sec=max(0.,age-min(age,style.z*(.78+.58*seed))*along);
  vec2 p=path(sec);
  vec2 v=path(sec+.007)-p;
  vec2 n=vec2(-v.y,v.x)/max(.00001,length(v));
  float w=max(1.25*pixel,.00315*params.z)*(1.-.48*along);
  pos=p+n*side*w;
  coord=vec2(side,along);
  glow=tint*brightness*(.38+.51*seed);
 }else{
  part=params.z>5.?2:1;
  coord=vec2(side,end*2.-1.);
  pos=path(max(0.,age))+coord*(part==2?params.z*.001:max(.012*params.z,6.*pixel));
  glow=tint*brightness*(part==2?1.:1.28);
 }
 if(age<0.||life>=1.||(part==0&&params.z>5.))pos=vec2(-30.);
 gl_Position=vec4(2.*pos.x*res.y/res.x,2.*pos.y-.2,0.,1.);
}`,`
in vec2 coord;
in vec3 glow;
in float seed,life;
flat in int part;
out vec4 color;
void main(){
 vec3 rgb;
 if(part==0){
  float x=abs(coord.x),u=coord.y;
  float grain=fract(sin(dot(floor(gl_FragCoord.xy),vec2(23.37,61.33))+seed*221.)*745.34);
  float sparkle=mix(1.,.21+1.85*grain*grain,smoothstep(.04,.55,u+life*.8));
  rgb=glow*pow(1.-u,1.24)*sparkle*(exp(-17.*x*x)+.17*exp(-3.6*x*x));
 }else{
  float r=length(coord);
  if(r>1.)discard;
  if(part==2){
   rgb=glow*(.175*exp(-5.1*r*r)+.34*exp(-21.*r));
  }else{
   float blink=.78+.22*sin(life*57.+seed*99.);
   float core=exp(-86.*r*r);
   rgb=(glow*(1.38*core+.39*exp(-5.6*r))+.38*core*glow.gbr)*blink;
  }
 }
 color=vec4(rgb*(1.-smoothstep(.437,.49,1.-gl_FragCoord.y/res.y-.11)),1.);
}`);
const waterLights=new Float32Array(32);
const shells=[],sparkRandom=randomSource(49261);
let sequence=0,lastBloom=-100,showIdle=9;
function clearShow(){
 for(const s of shells){gl.deleteVertexArray(s.vao);gl.deleteBuffer(s.buf);}
 waterLights.fill(0);shells.length=0;showIdle=9;lastBloom=-100;
}
const colors=[
 [[1,.52,.145],[1,.89,.56]],[[.99,.085,.25],[1,.56,.21]],
 [[.05,.78,1],[.54,.96,1]],[[.52,.23,1],[1,.31,.66]],
 [[1,.42,.073],[1,.82,.34]],[[.05,1,.63],[.76,.97,1]]
];
function bloom(x,y,r,kind,hue,power,delay,amount){
 const rand=sparkRandom,arr=[],tones=colors[hue],tilt=rand()*2.7;
 const span=[1.39,1.91,1.29,1.43,1.59][kind];
 const total=Math.ceil([186,127,98,155,168][kind]*(quality===0?.7:1)*(.48+.52*amount)*(.58+.42*power));
 const star=(x,y,z,rgb,life,width,d=0)=>arr.push(x,y,z,...rgb,rand(),life,width,d);
 for(let j=0;j<total;j++){
  const angle=j*2.399963+rand()*.17;
  let z=2*(j+.5)/total-1;
  let f=Math.sqrt(1-z*z);
  let u=f*Math.cos(angle),v=f*Math.sin(angle);
  let scale=.8+rand()*.24;
  let alt=rand()<.24;
  if(kind===1){ // willow
   scale=.56+rand()*.58;v=.68*v+.24;
  }else if(kind===2){ // two tilted rings
   const arc=j*Math.PI*2/total*2;
   const sy=j%2?.51:-.79;
   u=Math.cos(arc);v=Math.sin(arc)*sy;z=Math.sin(arc)*Math.sqrt(1.-sy*sy);
   scale=(j%2?.74:1.)+.024*rand();alt=!!(j%2);
  }else if(kind===3){ // paired star clusters
   const axis=2*Math.PI*(j%10)/10;
   u=Math.cos(axis)+.145*u;v=Math.sin(axis)+.145*v;z*=.55;
   scale=.52+.52*rand();alt=j%2===0;
  }else if(kind===4){ // peony with a contrasting inner sphere
   alt=j%3===0;scale=alt?.39+rand()*.13:.95+rand()*.09;
  }
  const X=(u*Math.cos(tilt)-v*Math.sin(tilt))*scale;
  const Y=(u*Math.sin(tilt)+v*Math.cos(tilt))*scale;
  const a=kind===1?u*scale:X,b=kind===1?v*scale:Y;
  const duration=span*(.73+rand()*.31),start=rand()*.041;
  star(a,b,z*scale,tones[+alt],duration,.62+rand()*.66,start);
  if(j%3===0&&kind!==2){
   for(let l=0;l<4;l++)star(a+rand()*.042-.021,b+rand()*.042-.021,z*scale,
    tones[1],duration*(.76+rand()*.28),.31+.19*rand(),start+.049*l);
  }
 }
 // A tinted haze and short pearl flash illuminate the centre.
 star(0,0,0,tones[0],1.09,Math.max(88,r*1440));
 star(0,0,0,[1,.91,.68],.22,52);
 const buf=gl.createBuffer(),mesh=meshData(buf,new Float32Array(arr),[3,3,4]);
 gl.bindVertexArray(mesh.vao);for(let i=0;i<3;i++)gl.vertexAttribDivisor(i,1);gl.bindVertexArray(null);
 shells.push({...mesh,buf,x,y,r,kind,tint:tones[0],age:-delay,span:span*1.06+.18,
   style:[kind===1?.068:.046,kind===1?2.34:3.27,kind===1?.91:kind===2?.37:.59,.57+.54*power]});
}

function stepShow(dt,amount,aspect){
 if(!amount||!strength){clearShow();return;}
 if(!dt)return;
 showIdle=audioOpen?0:showIdle+dt;
 for(let i=shells.length-1;i>=0;i--){
  const s=shells[i];s.age+=dt*(.57+.43*speed*.01);
  if(s.age>s.span||showIdle>1.28){
   gl.deleteBuffer(s.buf);gl.deleteVertexArray(s.vao);shells.splice(i,1);
  }
 }
 // No periodic fallback. Even after a long rest an accent must qualify.
 if(!audioOpen||!flare||flare.time-lastBloom<flare.gap||
    shells.length>=(frequency===0?1:frequency===1?3:4))return;
 const {score,low,body,top,focus,center}=flare;
 const pitch=clamp((.62*center+.38*focus-6)/78);
 const power=clamp((.21+1.03*(score-.28)+.19*flare.climax+
   .14*flare.standout+.17*flare.lift)*strength/68);
 const kind=flare.entrance?4:low>body*1.32&&low>top*1.2?(top>.19?4:1):
            top>body*1.09?2:body>low*1.6?3:0;
 const hue=flare.entrance?0:top>.17&&body>.29?(body>.45?3:2):
           pitch<.19?4:pitch<.31?0:pitch<.43?1:pitch<.56?3:pitch<.71?2:5;
 const radius=Math.min(aspect*.19,.091+.108*power+.026*(1-pitch));
 // Follow the same left-to-right spectrum as the horizon, reserving a
 // clear margin around the lunar disc, even at portrait-like aspect ratios.
 const limit=Math.max(.01,aspect*.5-radius*1.13);
 const y=.189+.141*pitch+.052*power+.048*flare.climax+.032*flare.entrance;
 const moon=-.237*aspect;
 let x=clamp((pitch-.5)*aspect*.82,-limit,limit);
 const space=Math.sqrt(Math.max(0,(radius+.085)**2-(y-.394)**2));
 if(Math.abs(x-moon)<space){
   const left=moon-space,right=moon+space;
   x=left>=-limit&&x<moon?left:Math.min(limit,right);
 }
 // A fading trail need not block the next downbeat. Reserve the moon and
 // prefer a new patch of sky close to the active part of the spectrum.
 if(shells.length){
   const anchor=x;
   let best=-Infinity;
   for(let i=0;i<=40;i++){
     const u=limit*(i/20-1);
     const moonGap=Math.hypot(u-moon,y-.394)-radius-.073;
     let separation=1;
     for(const s of shells){
       const remaining=clamp(1-s.age/s.span);
       separation=Math.min(separation,Math.hypot(u-s.x,y-s.y)-radius-s.r*(.55+.45*remaining));
     }
     const rank=3*Math.min(0,moonGap)+1.4*Math.min(.048,separation)-Math.abs(u-anchor)*.36;
     if(rank>best){best=rank;x=u;}
   }
 }
 bloom(x,y,radius,kind,hue,power,0,amount);
 sequence++;lastBloom=flare.time;
}
function drawShow(use,w,h){
 waterLights.fill(0);
 if(!shells.length)return;
 let cursor=0;
 gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);
 use(festival,w,h);
 for(const s of shells){
  if(s.age<0)continue;
  const e=.52*s.style[3]*Math.min(1,s.age*14)*clamp(1-s.age/s.span)*clamp(1.2-showIdle);
  waterLights.set([s.x,s.tint[0]*e,s.tint[1]*e,s.tint[2]*e],cursor);cursor+=4;
  gl.uniform4f(festival.u.origin,s.x,s.y,s.r,s.age);
  gl.uniform4f(festival.u.style,s.style[0],s.style[1],s.style[2],s.style[3]*(1-clamp((showIdle-.22)/1.06)));
  gl.bindVertexArray(s.vao);
  gl.drawArraysInstanced(gl.TRIANGLES,0,66,s.n);
 }
 gl.bindVertexArray(null);gl.disable(gl.BLEND);
}
function stepParticles(m,dt,amount,a,initial){
 if(initial)clearShow();
 if(initial){particles.length=ripples.length=0;sprayBudget.fill(0);lakeClock=0;}
 if(m===0){stepShow(dt>0?wallStep:0,amount,a);return;}
 const delta=m===3?(dt>0?wallStep*speed*.01:0):dt;
 for(let i=ripples.length-1;i>=0;i--){
  const r=ripples[i];r.time+=delta;if(r.time>=r.life)ripples.splice(i,1);
 }
 if(m===3){stepBlossoms(dt,amount,a,initial);return;}
 let n=Math.floor([0,346,860][m]*amount*Math.min(1.68,a/1.66)*(.78+quality*.12));
 if(n===0){particles.length=0;if(!amount)ripples.length=0;return;}
 elapsedFX+=dt;
 if(initial||particles.length<n){
  while(particles.length<n)particles.push(spawn(m,a,true));
 }
 if(particles.length>n+110)particles.length=n+110;
 for(let i=particles.length-1;i>=0;i--){
  const p=particles[i],s=p.seed,u=elapsedFX+p.id;
  p.life+=dt;
  if(m===1){
   p.y+=dt*p.vel*(.57+hi*.63);p.x+=.09*Math.cos(2.*u)*dt;
   p.fade=clamp(.72+.25*Math.sin(u*4.)+.18*beat);
  }else if(m===2){
   p.y+=p.vel*dt;
   p.x+=(.048+.21*Math.sin(u*.5)+.23*gust+.29*surge+.058*Math.sin(u*2.1))*dt;
   p.z+=dt*.054*Math.sin(u);
   p.fade=(.37+.57*s)*(.69+.18*hi+.12*Math.cos(u*2.));
  }
  if(p.z<.43||p.y<0||p.x>p.z*a*.62||p.life>23||(m===1&&p.y>.44+p.z*.7)){
   if(particles.length>n)particles.splice(i,1);
   else particles[i]=spawn(m,a,false);
  }
 }
}
const fxBuf=gl.createBuffer(),fxData=new Float32Array(5500*9);
const fxVAO=meshData(fxBuf,fxData,[3,3,3],gl.DYNAMIC_DRAW);
gl.bindVertexArray(fxVAO.vao);for(let i=0;i<3;i++)gl.vertexAttribDivisor(i,1);gl.bindVertexArray(null);
function drawFX(isRing,m){
 let j=0;
 if(isRing){
  for(const r of ripples){
   const f=r.time/r.life;
   fxData.set([r.x,0,r.z,0,0,0,.01+f*(m===3?(r.quiet?.365:.228):.067),f,(1-f)*(r.quiet?.91:1)],j);j+=9;
  }
 }else{
  for(const p of particles){
   if(p.z<=.42)continue;
   let defocus=p.z<1.54&&m!==0?1+1.12*(1.54-p.z):1;
   fxData.set([p.x,p.y,p.z,p.roll,p.pitch,p.yaw,p.size*defocus,m===0?p.kind:p.seed,p.fade],j);j+=9;
  }
 }
 if(!j)return;
 gl.bindBuffer(gl.ARRAY_BUFFER,fxBuf);gl.bufferSubData(gl.ARRAY_BUFFER,0,fxData,0,j);
 gl.bindVertexArray(fxVAO.vao);gl.uniform1i(specks.u.ringPass,isRing);
 gl.drawArraysInstanced(gl.TRIANGLES,0,m===3&&!isRing?96:6,j/9);gl.bindVertexArray(null);
}

