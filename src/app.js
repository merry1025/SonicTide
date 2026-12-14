'use strict';
const $=id=>document.getElementById(id), bridge=window.chrome.webview;
const paths={
 system:'<rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8m-4-4v4M7 10v2m3-5v7m4-6v5m3-3v1"/>',
 mic:'<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 11a7 7 0 0 0 14 0m-7 7v4m-4 0h8"/>',
 file:'<path d="M9 17V5l12-2v12M9 9l12-2"/><ellipse cx="6" cy="18" rx="3" ry="2.6"/><ellipse cx="18" cy="16" rx="3" ry="2.6"/>',
 demo:'<path d="M2 12h3l3-8 4 16 4-13 3 5h3"/>',
 down:'<path d="m5 9 7 7 7-7"/>',
 fx:'<path d="m10 2 2.3 7L19 11l-6.7 2.3L10 20l-2.3-6.7L1 11l6.7-2zM19 2v5m-2.5-2.5h5M19 16v6m-3-3h6"/>',
 full:'<path d="M3 9V3h6m6 0h6v6m0 6v6h-6M9 21H3v-6"/>',
 exit:'<path d="M9 3v6H3m18 0h-6V3m0 18v-6h6M3 15h6v6"/>',
 pause:'<path d="M5 3h5v18H5zM14 3h5v18h-5z"/>',play:'<path d="M6 3v18l15-9z"/>'
};
const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+paths[k]+'</svg>';
const sources={system:'系统声音',mic:'麦克风',file:'本地音频',demo:'律动演示'};
const clamp=(v,min=0,max=1)=>Math.min(max,Math.max(min,v));
const raw=new Float32Array(96),bins=new Float32Array(96);
let mode=0,strength=68,source='',paused=false,full=false,fx=true,rate=0,fail='',muted=true;
let t=2,last=0,lo=0,mid=0,hi=0,beat=0,viewX=0,viewY=0;
let sea=0,air=0,storm=0,skyTime=0,gust=0,kickAge=9,impact=0,ambience=65,speed=100,quality=2,alloy=0,frequency=1;
let elapsed=0,slowBass=0,cloudDrive=0,windTarget=0,surge=0,refractory=0,fluxAvg=.01;
// Fast musical accents, slow environmental energy, independent metal inertia.
let activity=0,accent=0,accentTarget=0,visualStep=0,lastPeak=0,levelRef=0;
let metalLow=0,metalHigh=0,metalPulse=0,metalTurn=0;
const smoothBins=new Float32Array(96),metalBins=new Float32Array(96);
const means=new Float32Array(3),deviations=new Float32Array(3);
let frames=0,statStart=0,fps=0,showStats=false,clockNext=0;
const shocks=new Float32Array([9,9,9,9]),powers=new Float32Array(4);
let shockIndex=0;
// Each depth has four overlapping visual regions, fed by disjoint FFT ranges.
const bandEdges=[0,8,15,23,30,39,48,57,66,74,81,89,96];
const zones=new Float32Array(12),laneLift=new Float32Array(12);
const nearLevels=zones.subarray(0,4),middleLevels=zones.subarray(4,8),farLevels=zones.subarray(8);
let audioOpen=false,wallStep=0;
let timer,hideTimer,saveTimer,mediaUrl='',ctx,analyser,samples,filename='',fileBands;
const audio=new Audio(),eq=$('eq').getContext('2d');
function remember(){
 clearTimeout(saveTimer);
 saveTimer=setTimeout(()=>bridge.postMessage('prefs:'+[mode,strength,+fx,ambience,speed,quality,alloy,frequency].join(',')),240);
}
function notify(text,delay=3100){
 clearTimeout(timer);$('notice').textContent=text;$('notice').hidden=!text;
 if(delay)timer=setTimeout(()=>$('notice').hidden=true,delay);
}
function immersive(){
 clearTimeout(hideTimer);document.body.classList.remove('immersive');
 if(full&&$('menu').hidden)hideTimer=setTimeout(()=>{
  if(document.querySelector('select:open')){immersive();return;}
  if(document.activeElement.tagName==='SELECT')stage.focus({preventScroll:true});
  document.body.classList.add('immersive');
 },2400);
}
function toggleMenu(open){
 $('menu').hidden=!open;$('pick').setAttribute('aria-expanded',String(open));immersive();
}
$('pick').onclick=()=>toggleMenu($('menu').hidden);
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.tools'))toggleMenu(false)});
document.addEventListener('pointermove',immersive);
$('full').innerHTML=icon('full');$('full').onclick=()=>bridge.postMessage('toggle');
$('fx').innerHTML=icon('fx');$('fx').onclick=()=>{
 fx=!fx;remember();$('fx').setAttribute('aria-pressed',fx);if(paused)draw();notify(palettes[mode][3]+(fx?'已开启':'已关闭'),1250);
};
const metals=[['#ffbf72','255,191,114'],['#cdeaff','205,234,255'],['#ffa19a','255,161,154'],['#86adff','134,173,255']];
function finishTone(){
 [palettes[1][1],palettes[1][2]]=metals[alloy];
 $('alloy').selectedIndex=alloy;
 if(mode===1){
  document.documentElement.style.setProperty('--a',metals[alloy][0]);
  document.documentElement.style.setProperty('--rgb',metals[alloy][1]);
 }
}
function changeQuality(q){
 quality=q;$('quality').selectedIndex=q;remember();resize();
 notify(['节能','标准','高画质','电影级'][q]+'  ·  '+stage.width+' × '+stage.height,1800);
}
function changeMetal(n){alloy=n;remember();finishTone();previous='';draw();}
$('quality').onchange=e=>{changeQuality(e.target.selectedIndex);e.target.blur();};
function changeFrequency(n){
 frequency=n;$('frequency').selectedIndex=n;remember();
 notify(['克制 · 只点亮突出的重音','均衡 · 随段落强弱调整','热烈 · 强拍更密集'][n],1550);
}
$('frequency').onchange=e=>{changeFrequency(e.target.selectedIndex);e.target.blur();};
$('alloy').onchange=e=>{changeMetal(e.target.selectedIndex);e.target.blur();};
for(const s of document.querySelectorAll('select'))s.onblur=immersive;
function selectScene(i){
 mode=i;remember();$('finish').hidden=i!==1;$('pyro').hidden=i!==0;const p=palettes[i];viewX=viewY=0;
 document.documentElement.style.setProperty('--a',p[1]);document.documentElement.style.setProperty('--rgb',p[2]);
 Array.from($('scenes').children).forEach((b,n)=>b.setAttribute('aria-pressed',n===i));
 $('fx').title=p[3]+'开关 · W';draw();
}
function preview(){
 stage.width=360;stage.height=220;
 palettes.forEach((p,i)=>{
  const btn=document.createElement('button');btn.className='card';btn.title=p[0]+' · '+(i+1);
  btn.innerHTML='<canvas width="360" height="220"></canvas><span>'+p[0]+'</span>';
  render(i,2,.38,.32,.22,.1,1,new Float32Array(96).fill(.28));
  btn.firstChild.getContext('2d').drawImage(stage,0,0);
  btn.onclick=()=>selectScene(i);$('scenes').append(btn);
 });
}
function resize(){
 const maxPixels=[2560*720,3840*1080,5120*1440,5120*1440][quality];
 if(!innerWidth||!innerHeight)return;
 const scale=Math.min(devicePixelRatio,Math.sqrt(maxPixels/(innerWidth*innerHeight)));
 stage.width=Math.round(innerWidth*scale);stage.height=Math.round(innerHeight*scale);draw();
}
function setStrength(n){
 strength=clamp(Math.round(n),0,100);remember();$('rail').style.setProperty('--value',strength+'%');
 $('value').innerHTML=String(strength).padStart(2,'0')+'<small>%</small>';$('rail').setAttribute('aria-valuenow',strength);
}
function pointer(el,start,drag){
 let active=null;
 el.onpointerdown=e=>{
  if(e.button!==0)return;
  active=e.pointerId;el.setPointerCapture(active);start(e);
 };
 el.onpointermove=e=>{if(active===e.pointerId)drag(e);};
 el.onlostpointercapture=()=>{active=null;};
}
function knob(id,low,high,startValue,step){
 const el=$(id);
 const value=()=>id==='speed'?speed:ambience;
 const set=v=>{
  v=clamp(Math.round(v),low,high);
  if(id==='speed'){speed=v;$('speedText').textContent=(speed/100).toFixed(2)+'×';}
  else{ambience=v;$('ambientText').textContent=ambience+'%';}
  el.setAttribute('aria-valuenow',v);el.style.setProperty('--arc',270*(v-low)/(high-low)+'deg');
  remember();if(paused)draw();
 };
 let x,y,old;
 pointer(el,e=>{x=e.clientX;y=e.clientY;old=value();},e=>set(old+(y-e.clientY+.6*(e.clientX-x))*(high-low)/145));
 el.onwheel=e=>{e.preventDefault();set(value()-step*Math.sign(e.deltaY));};
 el.ondblclick=()=>set(startValue);
 el.onkeydown=e=>{
  const d={ArrowLeft:-step,ArrowRight:step,ArrowDown:-step,ArrowUp:step,Home:-high,End:high}[e.key];
  if(d){e.stopPropagation();e.preventDefault();set(value()+d);}
 };
 set(value());
}
function fader(e){let b=$('rail').getBoundingClientRect();setStrength((e.clientX-b.left)*100/b.width);}
pointer($('rail'),fader,fader);
$('rail').onwheel=e=>{e.preventDefault();setStrength(strength-2*Math.sign(e.deltaY));};
$('rail').onkeydown=e=>{
 let n={ArrowUp:1,ArrowDown:-1,ArrowRight:1,ArrowLeft:-1,Home:-100,End:100,PageUp:10,PageDown:-10}[e.key];
 if(n){setStrength(strength+n);e.stopPropagation();e.preventDefault();}
};
let from;
pointer(stage,e=>from=[e.clientX,e.clientY,viewX,viewY],e=>{
 viewX=clamp(from[2]+(e.clientX-from[0])/innerWidth*2,-1,1);
 viewY=clamp(from[3]+(e.clientY-from[1])/innerHeight*2,-1,1);if(paused)draw();
});
stage.ondblclick=()=>bridge.postMessage('toggle');
stage.oncontextmenu=e=>{e.preventDefault();viewX=viewY=0;draw();};
function status(){
 const local=source==='file';$('pause').parentNode.classList.toggle('playing',local);
 $('seek').hidden=$('time').hidden=!local;
 $('detail').hidden=local&&!showStats;
 $('state').textContent=paused?'已暂停':fail?'设备不可用 · 正在重试':local?filename:source==='demo'?'演示中 · 无声':muted?(source==='mic'?'等待麦克风输入':'等待系统播放声音'):'实时接收中';
 $('state').title=local?filename:'';
 $('detail').textContent=local?'':source==='demo'?'SIMULATION':rate?Number((rate/1000).toFixed(1))+' kHz   /   FFT 4096':'';
 $('pause').innerHTML=icon(paused?'play':'pause');$('pause').title=(paused?'继续':'暂停')+' · 空格';
}
function listen(){
 bridge.postMessage(!paused&&(source==='system'||source==='mic')?source:'off');
}
function setPaused(v){
 paused=v;
 if(source==='file'){
  if(v)audio.pause();else audio.play().catch(playError);
 }else listen();
 status();
}
function playError(e){
 if(source!=='file'||(e&&e.name==='AbortError'))return;
 paused=true;status();notify('无法播放此文件，请尝试 MP3、WAV、FLAC 或 M4A。',5500);
}
function setSource(name){
 toggleMenu(false);notify('');raw.fill(0);bins.fill(0);fail='';rate=0;muted=true;
 lo=mid=hi=beat=sea=air=storm=slowBass=impact=gust=windTarget=cloudDrive=surge=0;
 shocks.fill(9);powers.fill(0);
 clearShow();resetShore();activity=0;zones.fill(0);laneLift.fill(0);audioOpen=false;wallStep=0;kickAge=9;accent=accentTarget=lastPeak=levelRef=0;
 means.fill(0);deviations.fill(.035);fluxAvg=.01;refractory=0;
 if(name!=='file'){
  if(ctx)ctx.suspend();
  audio.pause();
  if(mediaUrl){audio.removeAttribute('src');audio.load();URL.revokeObjectURL(mediaUrl);mediaUrl='';}
 }
 source=name;paused=false;listen();
 $('pick').innerHTML=icon(name)+sources[name]+icon('down');
 for(let b of $('menu').children)b.setAttribute('aria-checked',b.dataset.src===name);
 status();
}
for(const [k,name] of Object.entries(sources)){
 const b=document.createElement('button');b.dataset.src=k;b.setAttribute('role','menuitemradio');
 b.innerHTML=icon(k)+name;b.onclick=()=>{if(k==='file'){toggleMenu(false);$('file').click();}else setSource(k);};
 $('menu').append(b);
}
function loadTrack(file){
 if(!file)return;
 if(!file.type.startsWith('audio/')&&!/\.(mp3|flac|wav|ogg|m4a|opus|aac|weba|wma)$/i.test(file.name)){
  notify('请选择本地音频文件。');return;
 }
 if(!ctx){
  ctx=new AudioContext();analyser=ctx.createAnalyser();analyser.fftSize=4096;analyser.smoothingTimeConstant=.22;
  ctx.createMediaElementSource(audio).connect(analyser);analyser.connect(ctx.destination);
  samples=new Float32Array(analyser.frequencyBinCount);
  fileBands=Array.from(samples,(_,i)=>Math.floor(96*Math.log(i*ctx.sampleRate/4096/20)/Math.log(900)));
 }
 ctx.resume();audio.pause();if(mediaUrl)URL.revokeObjectURL(mediaUrl);
 mediaUrl=URL.createObjectURL(file);filename=file.name;audio.src=mediaUrl;
 setSource('file');audio.play().catch(playError);
}
$('file').onchange=e=>{loadTrack(e.target.files[0]);e.target.value='';};
window.ondragover=e=>e.preventDefault();
window.ondrop=e=>{e.preventDefault();loadTrack(e.dataTransfer.files[0]);};
const stamp=n=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0');
audio.ontimeupdate=()=>{
 if(!Number.isFinite(audio.duration))return;
 $('seek').max=audio.duration;$('seek').value=audio.currentTime;$('time').textContent=stamp(audio.currentTime)+' / '+stamp(audio.duration);
};
$('seek').oninput=e=>audio.currentTime=+e.target.value;
audio.onended=()=>{if(source==='file'){raw.fill(0);paused=true;status();}};
audio.onerror=playError;
$('pause').onclick=()=>setPaused(!paused);
bridge.addEventListener('message',e=>{
 const [tag,a,b]=e.data.split(':');
 if(tag==='full'||tag==='normal'){stage.focus({preventScroll:true});full=tag==='full';$('full').innerHTML=icon(full?'exit':'full');immersive();return;}
 if(paused||!(source==='mic'||source==='system'))return;
 if(tag==='error'){
  if(!fail){fail=a;raw.fill(0);status();notify((source==='mic'?'请检查默认麦克风及 Windows 麦克风隐私设置':'请检查 Windows 默认播放设备')+' · '+a,6000);}
 }else if(tag==='fft'){
  const bytes=atob(b);let peak=0;
  for(let i=0;i<96;i++)peak=Math.max(peak,raw[i]=bytes.charCodeAt(i)/255);
  if(fail||rate!==+a||muted!==(peak<.055)){if(fail)notify('');fail='';rate=+a;muted=peak<.055;status();}
 }
});
window.addEventListener('keydown',e=>{
 immersive();
 if(e.target.tagName==='SELECT'&&(!['KeyF','KeyQ','KeyI','KeyM','KeyW','F11','Escape','Digit1','Digit2','Digit3','Digit4'].includes(e.code)||e.target.matches(':open')))return;
 if(e.key==='Escape'){if(!$('menu').hidden)toggleMenu(false);else bridge.postMessage('escape');return;}
 if(e.key===' '&&e.target.tagName==='BUTTON'){e.target.blur();}
 if(e.key===' '||e.code==='Space'){e.preventDefault();if(!e.repeat)setPaused(!paused);}
 if(e.key==='f'||e.key==='F'||e.key==='F11'){e.preventDefault();if(!e.repeat)bridge.postMessage('toggle');}
 if(e.code==='KeyQ'&&!e.repeat)changeQuality((quality+1)%4);
 if(e.code==='KeyM'&&!e.repeat&&mode===0)changeFrequency((frequency+1)%3);
 if(e.code==='KeyM'&&!e.repeat&&mode===1)changeMetal((alloy+1)%4);
 if(e.code==='KeyI'&&!e.repeat){showStats=!showStats;status();notify(showStats?stage.width+' × '+stage.height+'   /   '+fps+' FPS':'已关闭帧率显示',1600);}
 if(e.key==='w'||e.key==='W')$('fx').click();
 if(/^[1-4]$/.test(e.key))selectScene(+e.key-1);
 if(e.target.id!=='seek'&&e.key.startsWith('Arrow')){
  e.preventDefault();
  if(e.key==='ArrowLeft'||e.key==='ArrowRight')selectScene((mode+(e.key==='ArrowLeft'?3:1))%4);
  else setStrength(strength+(e.key==='ArrowUp'?3:-3));
 }
});
function energy(a,b){
 let max=0,sum=0;
 for(let i=a;i<b;i++){sum+=bins[i]*bins[i];max=Math.max(max,bins[i]);}
 return .53*max+.47*Math.sqrt(sum/(b-a));
}
// Use the absolute incoming spectrum for accent decisions, before the
// strength fader or the saturating display envelope. All clocks are in seconds.
const embers=new Float32Array(96),floorBins=new Float32Array(96);
const recentStrikes=[];
let crescendoUntil=0;
let flameLevel=0,firePeak=.48,fireTime=0,flare=null,candidate=null;
function resetShore(){
 embers.fill(0);floorBins.fill(0);recentStrikes.length=0;crescendoUntil=0;
 flameLevel=0;firePeak=.48;candidate=flare=null;
}
function trackShore(dt,follow,gate,g,peak){
 flare=null;
 fireTime+=dt*speed*.01;
 // Normalize the flame alone. Quiet playback must not lower the accent threshold.
 firePeak=follow(firePeak,Math.max(.42,peak),.04,1.7);
 const scale=1/Math.max(.41,firePeak-.072);
 flameLevel=follow(flameLevel,clamp((peak-.082)*scale)*gate*g,.041,.15);
 let strongest=0,low=0,body=0,top=0,focus=0,weight=0,center=0,breadth=0;
 for(let i=0;i<96;i++){
   const v=raw[i],rise=Math.max(0,v-floorBins[i]);
   floorBins[i]=follow(floorBins[i],v,.145,.225);
   // A soft, sustained note is still visible. An attack lifts its own tip.
   const light=clamp((v-.085)*scale)*gate;
   embers[i]=follow(embers[i],clamp(light*light+.38*rise*gate),.024,.132);
   breadth+=v*v;
   const hit=rise*v;
   if(i<30)low=Math.max(low,hit);
   else if(i<66)body=Math.max(body,hit);
   else top=Math.max(top,hit);
   if(hit>strongest){strongest=hit;focus=i;}
   const w=hit*hit;
   weight+=w;center+=i*w;
 }
 if(!audioOpen||g===0){candidate=null;return;}
 if(kickAge===0)candidate={time:elapsed,score:0};
 if(!candidate)return;
 // Let the attack develop for ~45 ms. A lone sustained tone doesn't
 // qualify as a multi-band strike, even when its level is very high.
 const support=low+body+top-strongest;
 const score=.52*peak+.36*strongest+.18*low+.22*Math.min(.7,support);
 if(score>candidate.score){
   Object.assign(candidate,{score,low,body,top,support,peak,focus,fullness:Math.sqrt(breadth/96),
    center:weight>0?center/weight:focus});
 }
 if(elapsed-candidate.time<.044)return;
 const note=candidate;candidate=null;
 phraseAccent(note);
}
// Estimate spacing from recent attacks. Ignore long rests and very fast
// subdivisions. Tempo is only a spacing guide: no timer can create a burst.
function phraseAccent(note){
 const history=recentStrikes;
 while(history.length&&note.time-history[0].time>12)history.shift();
 if(history.length&&note.time-history[history.length-1].time>2.35){
   history.length=0;crescendoUntil=0;
 }
 const n=history.length,steps=[];
 for(let i=Math.max(1,n-8);i<=n;i++){
  const delta=(i===n?note:history[i]).time-history[i-1].time;
  if(delta>=.26&&delta<1.04)steps.push(delta);
 }
 steps.sort((a,b)=>a-b);
 const beatLength=clamp(steps.length?steps[steps.length>>1]:.5,.31,.81);
 const prior=history.slice(-8);
 const avg=prior.reduce((sum,b)=>sum+b.score,0)/Math.max(1,prior.length);
 const max=prior.reduce((v,b)=>Math.max(v,b.score),0);
 // Compare section loudness, spectral spread and bass impact to the
 // preceding phrase. A strong lift can take the next beat immediately.
 note.drive=.44*note.peak+.28*note.fullness+.18*note.low+.10*Math.min(1,note.support*2);
 const baseline=history.reduce((v,b)=>v+b.drive,0)/Math.max(1,n);
 const recent=history.slice(-3);
 const local=(note.drive+recent.reduce((sum,b)=>sum+b.drive,0))/(recent.length+1);
 const contrast=n>=3?note.drive-baseline:0;
 const punch=note.low>.07||(note.body>.09&&note.top>.038);
 const valid=note.peak>.365&&note.support>.026&&punch;
 const priorPeak=prior.reduce((v,b)=>Math.max(v,b.drive),0);
 const lift=valid&&n>=3&&contrast>.118&&note.score>avg+.078;
 const rising=valid&&n>=4&&local>baseline+.056&&note.score>=avg*.90;
 // A decisive downbeat after a build may outrank a preliminary accent.
 const entrance=lift&&(note.time>crescendoUntil||note.drive>priorPeak+.072);
 if(lift||rising)crescendoUntil=note.time+beatLength*5;
 const climax=note.time<=crescendoUntil&&note.drive>=baseline-.018&&valid;
 const prominence=n?note.score/Math.max(.20,avg):1;
 const restrained=frequency===0;
 const vivid=frequency===2;
 const quiet=note.peak<.51||note.score<.374;
 const standout=n>=2&&prominence>1.14&&note.score>max*.89;
 const opening=n===0&&note.score>.274;
 const strong=note.score>Math.max(.30,avg*(vivid?.77:climax?.84:.916));
 // Reserve enough space for the next phrase. With even, medium-strength
 // pulses, balanced mode allows about one attack in three.
 const spacing=entrance?.94:climax?1.58:standout?1.77:quiet?5.42:2.56;
 const gap=clamp(beatLength*spacing*(vivid?.61:1),vivid?.34:.45,quiet?3.85:2.5);
 history.push(note);
 if(!valid)return;
 if(restrained){
   if(note.score<Math.max(.665,.72*avg+.28*max+.028)||note.peak<.665)return;
 }else if(!(opening||strong||standout||entrance))return;
 flare={...note,gap:restrained?1.84:gap,entrance,climax,standout,
        lift:clamp(contrast*3.35),beatLength};
}
function update(dt){
 if(source==='demo'){
  const bar=elapsed*1.65,ocean=mode===0;
  const kick=(ocean&&Math.floor(bar)%4!==0?.34:1)*Math.exp(-(ocean?8:7)*(bar%1));
  const note=30+Math.floor(bar*2)%8*4;
  for(let i=0;i<96;i++){
    const melody=ocean?.54*Math.exp(-Math.abs(i-note)*.95):0;
    const pulse=kick*(i<30?(ocean?.72:.65):(ocean?.35:.27));
    raw[i]=clamp(.17+.15*Math.sin(i*.33-t*3)+.13*Math.sin(i*.13+t*2)+pulse+melody+.12*Math.sin(i*.89-t*5));
  }
 }else if(source==='file'&&audio.ended){raw.fill(0);}
 else if(source==='file'&&analyser){
  analyser.getFloatFrequencyData(samples);raw.fill(0);
  for(let i=1;i<samples.length;i++){const b=fileBands[i];if(b>=0&&b<96)raw[b]=Math.max(raw[b],clamp((samples[i]+79)/69));}
 }
 // Work on the spectrum's changes relative to its recent floor. The incoming
 // magnitudes are already log-scaled, so soft music needs its own reference.
 elapsed+=dt;
 const follow=(old,val,attack,decay=attack)=>old+(val-old)*(-Math.expm1(-dt/(old<val?attack:decay)));
 let flux=0,peak=0;
 for(let i=0;i<96;i++){
  peak=Math.max(peak,raw[i]);
  flux+=Math.max(0,raw[i]-bins[i])*(i<30?1.5:1)/96;
  bins[i]=follow(bins[i],raw[i],.022,.113);
 }
 const g=strength/68, gate=clamp((peak-.066)/.102);
 wallStep=dt;
 audioOpen=g>0&&peak>(audioOpen?.071:.099);
 for(let k=0;k<12;k++){
   const local=energy(bandEdges[k],bandEdges[k+1]);
   const target=clamp((local-.058)*1.52)*gate*g;
   laneLift[k]=Math.max(0,target-zones[k]);
   zones[k]=follow(zones[k],target,.045,.16);
 }
 const bands=[energy(0,30),energy(30,66),energy(66,96)];
 const signal=clamp((Math.max(...bands)-.055)*2.38)*gate;
 let change=0;
 for(let j=0;j<3;j++){
  const difference=bands[j]-means[j];
  change=Math.max(change,(difference-.012)/(.074+1.9*deviations[j]) * [1,.88,.70][j]);
  means[j]=follow(means[j],bands[j],.29,.44);
  deviations[j]=follow(deviations[j],Math.abs(difference),.58,1.16);
 }
 const lift=clamp((flux-fluxAvg*1.16-.002)/(.039+fluxAvg*1.5));
 // A hard stop spreads energy into adjacent FFT bins even as the loudest
 // component falls. Don't count that spectral leakage as a fresh beat.
 const rising=clamp(1+(peak-levelRef)*115);
 levelRef=follow(levelRef,peak,.013,.083);
 const transient=clamp(.84*change+.69*lift)*gate*rising;
 fluxAvg=follow(fluxAvg,flux,.34,.69);
 refractory-=dt;kickAge+=dt;
 for(let j=0;j<4;j++)shocks[j]+=dt;
 // Audio time stays independent of the visual speed dial.
 if(g&&rising>.79&&refractory<=0&&transient>.22&&(lift>.055||transient>lastPeak+.04)){
  kickAge=0;impact=Math.min(1.36,(.26+.84*transient)*g);refractory=.172;
  powers[shockIndex]=impact;shocks[shockIndex]=0;shockIndex=(shockIndex+1)%4;
 }
 trackShore(dt,follow,gate,g,peak);
 lastPeak=transient;
 const hit=impact*Math.exp(-kickAge*7.9);
 accentTarget=Math.min(1.4,Math.max(hit,transient*g));
 accent=follow(accent,accentTarget,.026,.147);
 beat=follow(beat,hit,.028,.17);
 const drive=bands.map(x=>clamp((x-.034)*1.61)*gate*g);
 lo=follow(lo,drive[0],.052,.177);mid=follow(mid,drive[1],.066,.21);hi=follow(hi,drive[2],.04,.129);
 activity=follow(activity,Math.min(1.28,signal*g),.12,.46);
 slowBass=follow(slowBass,energy(0,19)*g*gate,.54,1.1);
 sea=follow(sea,lo*.72+mid*.29+slowBass*.28,.32,.82);
 air=follow(air,.69*mid+.3*lo+.45*hi,.29,.79);
 storm=follow(storm,accent*.82+lo*.38+hi*.45,.071,.31);
 surge=follow(surge,accent,.052,.179);
 windTarget=follow(windTarget,Math.min(1.36,surge*.93+.29*mid+.28*lo),.14,.44);
 gust=follow(gust,windTarget,.14,.38);
 cloudDrive=follow(cloudDrive,lo*.42+mid*.39,2.8,5.4);
 if(!g){
  lo=mid=hi=air=storm=gust=beat=impact=slowBass=sea=cloudDrive=windTarget=surge=activity=accent=accentTarget=0;
  powers.fill(0);
 }
 // Two cascaded, frame-rate independent filters for each metal frequency.
 // Even a single-frame peak cannot instantly change the ring geometry.
 for(let i=0;i<96;i++){
  const local=(bins[Math.max(0,i-1)]+2*bins[i]+bins[Math.min(95,i+1)])*.25;
  smoothBins[i]=follow(smoothBins[i],local*gate*Math.min(1.45,g),.087,.246);
  metalBins[i]=follow(metalBins[i],smoothBins[i],.107,.19);
 }
 metalLow=follow(metalLow,lo*.72+mid*.28,.155,.346);
 metalHigh=follow(metalHigh,hi,.126,.285);
 metalPulse=follow(metalPulse,surge,.099,.223);
 metalTurn=follow(metalTurn,activity+.68*metalPulse,.135,.32);
 const drift=mode===1?.13+.82*metalTurn:mode===0?.28+.25*air+.09*sea:.096+.87*activity+.27*surge;
 visualStep=dt*speed*.01*drift;
 t+=visualStep;
 skyTime+=dt*speed*.01*(.105+.46*activity+.74*cloudDrive);
}
function draw(dt=0){
 render(mode,t,lo,mid,hi,beat,strength*.017,bins,viewX,viewY,dt);
 eq.clearRect(0,0,200,64);eq.fillStyle=palettes[mode][1];
 for(let i=0;i<25;i++){
  let h=4+energy(i*3+8,i*3+12)*59;
  eq.fillRect(i*8,32-h/2,4,h);
 }
}
function frame(now){
 const interval=1000/(quality===0?30:60);
 if(now+.8<clockNext)return requestAnimationFrame(frame);
 clockNext=now-clockNext>interval?now+interval:clockNext+interval;
 if(!statStart)statStart=now;
 if(now-statStart>=1000){
   fps=+(frames*1000/(now-statStart)).toFixed(1);frames=0;statStart=now;
   if(showStats)$('detail').textContent=stage.width+' × '+stage.height+'   /   '+fps+' FPS';
 }
 const dt=Math.min(.09,(now-last)/1000);last=now;
 // A finished track can be replayed with Space. Keep rendering the calm
 // scene after its last sample. An explicit pause still freezes the picture.
 if((!paused||(source==='file'&&audio.ended))&&!document.hidden){update(dt);draw(visualStep);frames++;}
 requestAnimationFrame(frame);
}
const prefs='__PREFS__'.split(',').map(Number);
[ambience,speed,quality,alloy,frequency]=prefs.slice(3);$('frequency').selectedIndex=frequency;fx=!!prefs[2];$('quality').selectedIndex=quality;finishTone();
knob('ambience',0,100,65,2);knob('speed',20,200,100,5);preview();resize();selectScene(prefs[0]);setStrength(prefs[1]);setSource('system');
if(!prefs[2]){fx=false;$('fx').setAttribute('aria-pressed',false);}
let resizeID;
stage.focus({preventScroll:true});bridge.postMessage("ready");
window.onresize=()=>{clearTimeout(resizeID);resizeID=setTimeout(resize,105);};
stage.addEventListener('webglcontextlost',e=>{e.preventDefault();setPaused(true);notify('显卡连接中断，请重新启动声潮。',0);});
requestAnimationFrame(frame);
