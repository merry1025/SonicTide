'use strict';
const uniformUnits={spec:0,world:1,trees:2,forest:3,rings:4,mount:5,density:6,past:7};
const units=[];
function textureAt(unit){
 gl.activeTexture(gl.TEXTURE0+unit);
 if(!units[unit]){
  units[unit]=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,units[unit]);
  const T=gl.TEXTURE_2D;
  gl.texParameteri(T,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(T,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(T,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(T,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texImage2D(T,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
 }else gl.bindTexture(gl.TEXTURE_2D,units[unit]);
 return units[unit];
}
for(let i=0;i<=7;i++)textureAt(i);
const buffers=[];
function target(unit,w,h,depth=false){
 let f=buffers[unit];
 if(!f)f=buffers[unit]={fb:gl.createFramebuffer(),z:depth?gl.createRenderbuffer():null};
 gl.bindFramebuffer(gl.FRAMEBUFFER,f.fb);
 if(f.w!==w||f.h!==h){
  let texture=textureAt(unit);f.w=w;f.h=h;
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
  if(f.z){
   gl.bindRenderbuffer(gl.RENDERBUFFER,f.z);
   gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h);
   gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,f.z);
  }
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('无法分配渲染缓冲区');
 }
 gl.viewport(0,0,w,h);
}
const grids=[grid(216,124),grid(368,204),grid(542,304),grid(694,380)];
const tex=new Uint8Array(96);
let previous='';
function render(m,t,lo,mid,hi,beat,gain,bins,lookX=0,lookY=0,dt=0){
 const w=stage.width,h=stage.height,a=w/h;
 const budget=quality===0?.58:quality===1?.72:quality===2?.81:1;
 const bw=Math.ceil(w*budget),bh=Math.ceil(h*budget);
 const key=[w,h,m,quality].join(':'),reset=key!==previous;
 const amount=fx?ambience/68:0;
 const state={t,flameLevel,fireTime,lo,mid,hi,beat,gain,sea,air,storm,skyTime,env:amount,gust:gust*(.52+.48*amount),kickAge,impact,activity,accent,surge,metalLow,metalHigh,metalPulse};
 if(m===0)bins=embers;
 if(m===1){state.gain=1;state.beat=metalPulse;state.hi=metalHigh;state.lo=metalLow;bins=metalBins;}
 function use(obj,rw=w,rh=h,field=false){
  const u=obj.u;
  gl.useProgram(obj.p);
  if(u['gleams[0]'])gl.uniform4fv(u['gleams[0]'],waterLights);
  if(u.nearLevels)gl.uniform4fv(u.nearLevels,nearLevels);
  if(u.middleLevels)gl.uniform4fv(u.middleLevels,middleLevels);
  if(u.farLevels)gl.uniform4fv(u.farLevels,farLevels);
  if(u.ages)gl.uniform4fv(u.ages,shocks);
  if(u.amplitudes)gl.uniform4fv(u.amplitudes,powers);
  if(u.res)gl.uniform2f(u.res,rw,rh);
  if(u.look)gl.uniform2f(u.look,lookX,lookY);
  if(u.mode)gl.uniform1i(u.mode,m);
  if(u.quality)gl.uniform1i(u.quality,quality);
  if(u.alloy)gl.uniform1i(u.alloy,alloy);
  for(const k in state)if(u[k])gl.uniform1f(u[k],state[k]);
  for(const k in uniformUnits)if(u[k])gl.uniform1i(u[k],field&&k==='density'?0:uniformUnits[k]);
 }
 function screen(){gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h);}
 function quadDraw(prog,rw=w,rh=h){use(prog,rw,rh);gl.drawArrays(gl.TRIANGLES,0,3);}
 gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);
 textureAt(0);
 for(let i=0;i<96;i++)tex[i]=Math.min(255,255*bins[i]);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,96,1,0,gl.RED,gl.UNSIGNED_BYTE,tex);
 if(reset){
  previous=key;
  if(m!==1){
   const mw=Math.min(w,3840),mh=Math.round(mw/a);
   textureAt(3);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,shore(m,mw,mh));
   target(5,mw,mh);quadDraw(mountains,mw,mh);
  }
  if(m===3&&(!garden||Math.abs(garden.aspect-a)>.025)){
   if(garden)garden.free();garden=growTree(a);
  }
 }
 stepParticles(m,dt,amount,a,reset);
 if(m===3){
  target(2,w,h,true);gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  use(wood);gl.bindVertexArray(garden.trunk.vao);gl.drawArrays(gl.TRIANGLES,0,garden.trunk.n);
  use(flowers);gl.bindVertexArray(garden.crown.vao);gl.drawArrays(gl.POINTS,0,garden.crown.n);
  gl.bindVertexArray(null);gl.disable(gl.DEPTH_TEST);
 }
 if(m!==1){
  const rw=Math.ceil(w*.55),rh=Math.ceil(h*.55);
  target(4,rw,rh);gl.clearColor(.5,.5,0,1);gl.clear(gl.COLOR_BUFFER_BIT);
  if(ripples.length){
   gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);use(specks,rw,rh);drawFX(true,m);gl.disable(gl.BLEND);
  }
 }
 target(1,bw,bh);quadDraw(sky,bw,bh);
 if(m===0)drawShow(use,bw,bh);
 screen();quadDraw(backdrop);
 gl.clear(gl.DEPTH_BUFFER_BIT);
 if(m===1){
   let n=Math.min([49500,88000,112000,132000][quality],Math.max(21000,w*h*.074));
   const dw=Math.round(126*a);
   target(6,dw,126);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
   gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);
   use(metal,dw,126,true);gl.uniform1i(metal.u.field,1);gl.drawArrays(gl.POINTS,0,n);
   screen();
   if(!reset&&quality!==0)quadDraw(echo);
   gl.enable(gl.DEPTH_TEST);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
   use(metal);gl.uniform1i(metal.u.field,0);gl.drawArrays(gl.POINTS,0,n);
   gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);
   if(quality!==0){
    target(7,Math.ceil(w*.44),Math.ceil(h*.44));
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,null);
    gl.blitFramebuffer(0,0,w,h,0,0,buffers[7].w,buffers[7].h,gl.COLOR_BUFFER_BIT,gl.LINEAR);screen();
   }
 }else{
   if(m===3){
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);quadDraw(overTree);gl.disable(gl.BLEND);
   }
   gl.enable(gl.DEPTH_TEST);
   const g=grids[m===0?quality:Math.min(quality,1)];
   use(waves);gl.uniform2f(waves.u.mesh,g.w,g.h);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,g.b);
   gl.drawElements(gl.TRIANGLES,g.n,gl.UNSIGNED_INT,0);
   gl.disable(gl.DEPTH_TEST);
 }
 if(amount>0){
   gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
   use(specks);drawFX(false,m);gl.disable(gl.BLEND);
 }
}

