'use strict';
function randomSource(seed){
 return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
}
// Generate a transparent shoreline, conifers and distant stands at display scale.
function shore(m,w,h){
 const cv=document.createElement('canvas');cv.width=w;cv.height=h;
 const c=cv.getContext('2d'),rand=randomSource(129);
 if(m===0||m===1)return cv;
 const line=h*(m===2?.56:.55),s=h/950;
 function pine(x,y,l,layer){
  c.beginPath();c.moveTo(x,y-l);
  for(const side of [-1,1]){
   c.moveTo(x,y-l);
   for(let j=1;j<14;j++){
    let t=j/14,r=(.043+.182*t)*l*(.71+rand()*.44)*side;
    c.lineTo(x+r*.38,y-l*(1-t+.039));c.lineTo(x+r,y-l*(1-t-.041));
    c.lineTo(x+r*.65,y-l*(1-t-.02));
   }
   c.lineTo(x+side*.018*l,y);c.lineTo(x,y);
  }
  c.fill();
  if(l>14*s){
   c.strokeStyle='rgba(150,205,222,.38)';c.lineWidth=Math.max(.45,s*.69);c.beginPath();
   for(let j=1;j<10;j++){let t=j*.093;c.moveTo(x-.02*l,y-l*(1-t+.02));c.lineTo(x-l*(.02+t*.15),y-l*(1-t-.056));}
   c.stroke();
  }
 }
 for(let k=0;k<3;k++){
  c.fillStyle=m===2?['#28415b','#132e43','#091c30'][k]:['#845066','#643851','#462941'][k];
  for(let x=0;x<w;x+=Math.max(.6,rand()*3.1*s)){
   let a=x/w,side=Math.pow(Math.abs(a*2-1),2);
   let factor=.05+.95*side, y=line-s*(3-k)*(2+factor*(9+4*Math.sin(a*23+k*4)+5*Math.sin(a*47)));
   let len=(4+rand()**3*(31+k*28))*factor*s;
   c.fillRect(x,y,Math.max(3,4*s),line-y);
   if(m===2)pine(x,y+2*s,len,k);
   else{c.beginPath();c.arc(x,y,Math.max(.7,len*.23),0,7);c.fill();}
  }
 }
 return cv;
}
function meshData(buffer,values,layout,usage=gl.STATIC_DRAW){
 const vao=gl.createVertexArray();gl.bindVertexArray(vao);
 gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,values,usage);
 let stride=layout.reduce((a,b)=>a+b,0),offset=0;
 layout.forEach((n,i)=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,stride*4,offset*4);offset+=n;});
 gl.bindVertexArray(null);return {vao,n:values.length/stride};
}
const sway=`
vec3 bend(vec3 p,float f){
 float tip=smoothstep(.04,1.65,p.y);
 float push=.022*sin(1.8*t+p.x*2.5)+.007*sin(4.1*t+p.z*3.5)+gust*(.122+.033*sin(t*2.5-p.x*4.))+.038*surge;
 p.x+=tip*push*(.68+.32*tip);
 p.y+=tip*(.013*sin(p.x*3.+t*1.7)-.054*gust+.024*surge)*tip;
 p.z+=tip*.016*sin(t*1.3+p.x*3.);
 return p;
}
vec4 project(vec3 p){
 float a=res.x/res.y;
 return vec4(2.*p.x/a,(1.-2.*H())*p.z+2.*(p.y-.38),p.z*.95-.6,p.z);
}
`;
const wood=program(sway+`
layout(location=0)in vec3 position;
layout(location=1)in vec3 normal;
layout(location=2)in float flex;
out vec3 n,pt;
void main(){pt=bend(position,flex);n=normal;gl_Position=project(pt);}
`,`
in vec3 n,pt;
out vec4 color;
void main(){
 vec3 c;
 if(pt.y<.045){
  float cl=fb(pt.xz*149.);
  c=mix(vec3(.058,.034,.064),vec3(.269,.146,.126),cl);
 }else{
  vec3 N=normalize(n);
  float l=max(0.,dot(N,normalize(vec3(.94,.43,.4))));
  float bark=fb(pt.xy*vec2(105.,23.)+pt.zz*68.);
  c=mix(vec3(.045,.018,.046),vec3(.306,.154,.125),l*.9+.32*bark);
  c+=vec3(.51,.28,.125)*pow(l,8.)*bark;
 }
 color=vec4(c,1.);
}`);
const flowers=program(sway+`
layout(location=0)in vec3 pos;
layout(location=1)in vec3 prop;
out vec3 tint;
out float yaw,kind;
void main(){
 vec3 p=prop.z>-.5?bend(pos,1.):pos;
 gl_Position=project(p);gl_PointSize=max(1.,prop.x*res.y/p.z);
 float lit=clamp(.15+.6*prop.z+.25*prop.y,.08,1.);
 tint=mix(vec3(.414,.095,.174),vec3(1.,.737,.793),lit)+vec3(.22,.094,.057)*prop.y;
 tint+=vec3(.074,.056,.036)*hi*prop.y;
 tint*=.9+.10*activity+.078*surge;
 if(prop.z<-.5)tint=prop.z< -1.5?vec3(.135,.114,.055)*(.52+prop.y):vec3(.976,.566,.601)*(.36+.6*prop.y);
 yaw=prop.y*33.;kind=prop.z;
}`,`
in vec3 tint;in float yaw,kind;out vec4 color;
void main(){
 vec2 q=gl_PointCoord*2.-1.;
 if(kind< -1.5){
  float a=q.x+.42*q.y*sin(yaw);
  if(abs(a)>.12+.1*q.y)discard;
  color=vec4(tint,1.);return;
 }
 float r=length(q),s=cos(5.*atan(q.y,q.x)+yaw);
 if(r>.79+.2*s)discard;
 vec3 c=tint*(.89+.11*s)+vec3(.12,.145,.097)*r;
 c=mix(c,vec3(.88,.38,.153),1.-smoothstep(.07,.2,r));
 color=vec4(c,1.);
}`);
let garden=null;
function growTree(aspect){
 const rand=randomSource(5325),woodData=[],bloom=[],buds=[];
 const add=(a,b)=>a.map((x,i)=>x+b[i]), mul=(a,n)=>a.map(x=>x*n);
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const unit=a=>mul(a,1/Math.hypot(...a));
 function limb(a,b,r,s,f){
  const axis=unit(add(b,mul(a,-1))),u=unit(cross(axis,[0,0,1])),v=cross(axis,u);
  let last;
  let sides=r>.03?10:5;
  for(let i=0;i<=sides;i++){
   const n=add(mul(u,Math.cos(i*2*Math.PI/sides)),mul(v,Math.sin(i*2*Math.PI/sides)));
   const va=[...add(add(a,mul(axis,-r*.37)),mul(n,r)),...n,f],vb=[...add(add(b,mul(axis,s*.43)),mul(n,s)),...n,f];
   if(i)woodData.push(...last[0],...last[1],...va,...va,...last[1],...vb,...last[1],...vb,...add(b,mul(axis,s*.43)),...axis,f);
   last=[va,vb];
  }
 }
 function bouquet(p,width){
  buds.push(p);
  for(let i=0;i<65;i++){
   const z=rand()*2-1,a=rand()*6.283,r=width*Math.pow(rand(),.43),k=Math.sqrt(1-z*z);
   const off=[r*k*Math.cos(a)*1.27,r*z*.75,r*k*Math.sin(a)];
   const b=add(p,off);
   bloom.push(...b,.009+rand()*.022,rand(),.5+.44*z+.21*Math.cos(a)+.17*Math.sin(p[0]*18+p[1]*21));
  }
 }
 function branch(start,angle,az,len,r,depth){
  let p=start;
  const steps=depth>2?5:3;
  for(let i=0;i<steps;i++){
   angle+=.31*(rand()-.5)+(depth<2?-.101:.036);
   const dir=[Math.cos(angle)*Math.cos(az),Math.sin(angle),Math.cos(angle)*Math.sin(az)];
   let next=add(p,mul(dir,len/steps));
   limb(p,next,r*(1-.53*i/steps),r*(1-.53*(i+1)/steps),Math.min(1,1-depth*.15));
   p=next;
   if(depth<=1&&rand()<.62)bouquet(p,.042+.066*rand());
   if(i===2&&depth>=2)branch(p,angle+(rand()-.42)*1.94,az+rand()*2.7-1.35,len*.51,r*.48,depth-1);
  }
  if(depth===0){bouquet(p,.077);return;}
  for(let sign of [-1,1])branch(p,angle+sign*(.32+rand()*.57),az+(rand()-.5)*2.3,len*(.56+.19*rand()),r*.56,depth-1);
 }
 const root=[-aspect*.827,.006,2.42];
 const p1=add(root,[.162,.37,-.036]),p2=add(root,[.096,.648,-.115]);
 limb(root,p1,.138,.091,.08);limb(p1,p2,.101,.081,.15);
 branch(p2,.46,.07,.555,.069,4);branch(p2,1.29,-.11,.403,.055,4);
 branch(p1,2.41,-.22,.49,.062,4);branch(p2,2.05,-.32,.395,.05,3);
 branch(add(p1,[0,.04,0]),.25,.56,.395,.046,3);
 // Grass, fallen blossoms and an irregular low bank under the trunk.
 function bank(a){
  const r=1+.047*Math.sin(a*7.)+.032*Math.cos(a*19.);
  return [root[0]+Math.cos(a)*.84*r,-.013,root[2]+Math.sin(a)*.6*r];
 }
 for(let i=0;i<128;i++){
  let v=bank(i*6.283/128),u=bank((i+1)*6.283/128);
  for(let q of [[root[0],.087,root[2]],v,u])woodData.push(...q,0,1,0,0);
  for(let j=0;j<27;j++){
   let r=rand(),p=[root[0]+(v[0]-root[0])*r,.088-.101*r,root[2]+(v[2]-root[2])*r];
   if(rand()<.45)bloom.push(...p,.008+.016*rand(),rand(),-1);
   else{p[1]+=.02;bloom.push(...p,.024+.047*rand(),rand(),-2);}
  }
 }
 const buffers=[gl.createBuffer(),gl.createBuffer()];
 const trunk=meshData(buffers[0],new Float32Array(woodData),[3,3,1]);
 const crown=meshData(buffers[1],new Float32Array(bloom),[3,3]);
 return {aspect,trunk,crown,buds,free(){for(const b of buffers)gl.deleteBuffer(b);gl.deleteVertexArray(trunk.vao);gl.deleteVertexArray(crown.vao);}};
}

