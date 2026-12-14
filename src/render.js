'use strict';
const palettes=[
 ['深海月光','#6beaff','107,234,255','焰线与烟花'],
 ['鎏金引力','#ffbf72','255,191,114','火星'],
 ['北极之夜','#82f7cb','130,247,203','飞雪'],
 ['樱花幻境','#ffa4c4','255,164,196','花瓣']
];
const stage=document.getElementById('stage');
const gl=stage.getContext('webgl2',{alpha:false,antialias:false,depth:true,powerPreference:'high-performance'});
if(!gl)throw Error('无法启用 WebGL 2，请检查显卡驱动和 WebView2 硬件加速');
const shared=`#version 300 es
precision highp float; precision highp int;
uniform vec2 res,look;
uniform float t,lo,mid,hi,beat,gain;
uniform float flameLevel,fireTime;
uniform float activity,accent,surge,metalLow,metalHigh,metalPulse;
uniform int mode,quality,alloy;
uniform float sea,air,storm,skyTime,env,gust,kickAge,impact;
uniform vec4 ages,amplitudes;
uniform vec4 nearLevels,middleLevels,farLevels;
uniform sampler2D world,trees,forest,rings,mount;
float H(){return mode==0?.60:mode==2?.56:.55;}
vec2 lum(){return mode==3?vec2(.225,.385):vec2(-.237*res.x/res.y,.206);}
float sat(float n){return clamp(n,0.,1.);}
mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}

uniform highp sampler2D spec;
#define PI 3.14159265
float band(float x){return texture(spec,vec2(clamp(x,.005,.995),.5)).r*gain;}
float hash(vec2 p){
 vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);
}
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float fb(vec2 p){
 float f=0.,w=.52;
 for(int i=0;i<5;i++){f+=w*noise(p);p=mat2(1.68,1.17,-1.17,1.68)*p+3.14;w*=.49;}
 return f;
}
`;
function program(v,f){
 const p=gl.createProgram();
 for(const [type,source] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){
  const s=gl.createShader(type); gl.shaderSource(s,shared+source);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
  gl.attachShader(p,s);gl.deleteShader(s);
 }
 gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
 const u={}; for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){
  let n=gl.getActiveUniform(p,i).name;u[n]=gl.getUniformLocation(p,n);
 }
 return {p,u};
}
const quad=`
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,.99,1.);}
`;

// The mountain relief is baked once per aspect ratio. Each sample advances
// toward the viewer through successive ridgelines, leaving the nearest surface.
const mountains=program(quad,`
out vec4 color;
float peaks(vec2 p){
 float f=0., w=.57;
 for(int i=0;i<7;i++){
  float a=1.-abs(noise(p)*2.-1.); f+=w*a*a;
  w*=.51;p=mat2(1.55,1.34,-1.34,1.55)*p+8.;
 }
 return f;
}
float ridge(float x,float z){
 float side=smoothstep(.04,.94,abs(x+.08));
 float bar=.64+.26*cos(x*7.+4.)+.19*sin(x*13.+.2);
 float k=peaks(vec2(x*3.9+z*1.4,2.7*z+7.9));
 return (.087+.19*side+.06*bar)*(.38+1.12*k)*(1.-.86*z)+.016;
}
void main(){
 vec2 uv=gl_FragCoord.xy/res;
 float x=(uv.x-.5)*res.x/res.y,y=H()-1.+uv.y;
 color=vec4(0.);if(y<-.035||y>.47)return;
 if(mode!=2){
  bool sun=mode==3;
  for(int i=0;i<4;i++){
   float layer=float(i);
   float h=(.054+.1*smoothstep(.13,1.05,abs(x-.12)))*(1.-.2*layer);
   float edge=h*(.32+fb(vec2(5.8*x+layer*17.,12.+layer)))+.004*noise(vec2(x*210.,layer));
   if(!sun)edge*=.56;
   vec3 base=sun?mix(vec3(.88,.52,.49),vec3(.19,.108,.217),.18+layer*.24):mix(vec3(.13,.236,.33),vec3(.015,.045,.08),.26+layer*.21);
   float mist=exp(-abs(y)*38.);
   base+=mist*(sun?vec3(.22,.128,.079):vec3(.04,.101,.13));
   if(y<edge)color=vec4(base,1.);
  }
  return;
 }
 float stepZ=1./84.;
 for(int i=0;i<84;i++){
  float z=1.-float(i)*stepZ;
  if(y<ridge(x,z)){
    float h=ridge(x,z);
    float dz=max(.002,stepZ*(h-y)/max(.0001,h-ridge(x,z+stepZ)));
    z+=min(stepZ,dz);
    float dx=(ridge(x+.001,z)-ridge(x-.001,z))*500.;
    float dh=(ridge(x,z+.002)-ridge(x,z-.002))*250.;
    vec3 n=normalize(vec3(-dx,1.,-dh*2.4));
    float sun=max(dot(n,normalize(vec3(-.82,.36,.27))),0.);
    float rock=fb(vec2(x*96.+y*83.,y*72.));
    float snow=smoothstep(.12,.51,n.y+y*.79+rock*.44-.22);
    vec3 c=mix(vec3(.022,.049,.083),vec3(.21,.302,.423),snow);
    c+=mix(vec3(.08,.14,.21),vec3(.46,.60,.63),snow)*pow(sun,1.65)*(.58+.66*rock);
    c=mix(c,vec3(.095,.202,.268),.48*(1.-z));
    c+=vec3(.08,.14,.15)*exp(-max(y,0.)*28.);
    c=mix(vec3(.119,.201,.272),c,smoothstep(.015,.087,y));color=vec4(c,1.);break;
  }
 }
}`);
const sky=program(quad,`
out vec4 color;
vec3 curtains(vec2 p){
 // Integrate emission along a ray through a folded sheet in a shallow volume.
 vec3 rd=normalize(vec3(p.x,.595-p.y,1.));
 vec3 light=vec3(0.);
 float phase=skyTime*.24+.38*air;
 float across=p.x*1.66/(res.x/res.y);
 int count=quality==3?42:quality==2?29:quality==1?21:14;
 float j=.5+.036*(hash(gl_FragCoord.xy)-.5);
 float pitch=band(.12+.78*fract(.5+p.x/(res.x/res.y)));
 float pulse=0.;
 for(int u=0;u<4;u++){
   float age=ages[u];
   pulse+=exp(-abs(abs(across)-age*1.54)*7.)*amplitudes[u]*smoothstep(0.,.065,age);
 }
 // The upper fringe expands with treble and the travelling pulse.
 float crimson=sat(.55*hi+.24*mid+.38*accent+.67*pulse+.18*pitch);
 // Mask in screen coordinates, after the camera pan. The centre stays cool.
 float side=smoothstep(.285,.428,abs(p.x/(res.x/res.y)-.01*look.x));
 float ribbon=.5+.5*cos(10.2*across-phase*1.7+.86*sin(5.*across));
 float edge=.235+.038*sin(5.8*across+phase)-.093*crimson*(.5+.5*ribbon);
 float sweep=(.045*accent+.048*pulse)*cos(across*8.+skyTime*.61);
 float bend=.027*pitch+.022*hi*cos(across*12.+t);
 rd.y+=sweep+bend;
 for(int i=0;i<42;i++){
   if(i>=count)break;
   float z=(float(i)+j)/float(count);
   vec3 q=rd*(.76+z*2.38);
   float x=q.x+sin(q.z*3.8+phase)*.17;
   float curl=sin(2.6*x+phase)+.44*sin(5.7*x-phase*1.3)+.21*sin(x*10.+phase*.7);
   float k=q.z-.42*curl+.09*noise(vec2(x*8.,phase));
   float sheet=exp(-abs(k-1.49)*16.)+(.46+.4*air)*exp(-abs(k-2.24)*23.);
   float h=q.y-(.41+.084*curl+.045*sin(x*7.+phase));
   float ray=noise(vec2(x*170.+phase*4.,q.z*30.))*.4+noise(vec2(x*28.+phase,q.z*4.))*.94;
   ray*=.89+.33*pitch;
   float energy=smoothstep(-.036,.012,h)*exp(-max(h,0.)*4.8)*sheet;
   vec3 c=mix(vec3(.02,.99,.56),vec3(.115,.52,.95),smoothstep(.01,.23,h));
   c=mix(c,vec3(.58,.58,1.),sat(.51*pulse+.29*accent));
   c=mix(c,mix(vec3(.135,.37,.96),vec3(.55,.14,.91),side),smoothstep(.055,edge+.051,h));
   float red=side*smoothstep(edge-.042,edge+.112,h)*(.72+.28*ribbon);
   c=mix(c,vec3(1.37,.055,.118)*(.98+.42*crimson),red);
   energy*=1.+red*(.56+.29*crimson);
   light+=c*energy*ray*(.32+.42*activity+.32*air+.18*hi+.74*pulse+.51*accent);
 }
 return light*15./float(count);
}
// Spectrum runs from bass on the left to treble on the right. The flame
// silhouette is continuous. Noise only curls its edge, never drives its level.
vec3 coastFire(float x,float y){
 float strength=sat(flameLevel)*min(1.36,env);
 if(strength<.005||y<-.004||y>.095)return vec3(0.);
 float width=smoothstep(.035,.14,x)*(1.-smoothstep(.86,.965,x));
 if(width<=0.)return vec3(0.);
 float h=y-.0033;
 float px=(x-.5)*res.x/res.y;
 float time=fireTime;
 float warp=noise(vec2(px*49.+time*.6,h*38.-time*1.8));
 float f=clamp((x-.09)/.82,0.,1.);
 float u=(6.+78.*f+.5)/96.;
 float heat=.46*band(u)+.215*(band(u-.011)+band(u+.011))+.055*(band(u-.024)+band(u+.024));
 float hot=sat(heat*1.24);
 float grain=noise(vec2(px*103.+(warp-.5)*2.8,h*52.-time*3.35));
 float fringe=noise(vec2(px*224.+warp*3.,h*74.-time*4.9));
 float curl=.29+.79*grain*grain+.28*warp+.17*fringe;
 float pulse=.71+.31*sat(accent)+.18*sat(beat);
 float amp=width*(.002+.0027*strength+.066*hot*pulse)*curl;
 float z=max(h,0.)/max(.0008,amp);
 float tip=(1.-smoothstep(.18,1.16,z))*(.48+.42*grain+.26*fringe);
 float core=exp(-abs(h)*670.);
 float foot=exp(-abs(h)*126.)*(.44+.5*hot);
 vec3 base=mix(vec3(.96,.245,.052),vec3(1.,.53,.205),f);
 vec3 colour=base*(.62*tip+.23*foot)+vec3(1.,.72,.38)*.54*core;
 colour+=vec3(1.,.44,.15)*.12*hot*exp(-abs(h)*42.);
 return colour*width*strength*(.54+.43*hot+.19*sat(accent))*smoothstep(-.002,.0015,h);
}
float star(vec2 p,float scale){
 vec2 a=p*scale;float k=hash(floor(a));
 return smoothstep(.972,1.,k)*exp(-dot(fract(a)-.5,fract(a)-.5)*124.)*(.61+.26*sin(91.*k+t*1.1)+.22*hi);
}
void main(){
 vec2 uv=gl_FragCoord.xy/res;
 vec2 p=vec2((uv.x-.5)*res.x/res.y,1.-uv.y);
 float x=p.x,y=p.y;
 vec3 col;
 if(mode==1){
   vec3 c=alloy==1?vec3(.58,.76,1.):alloy==2?vec3(1.,.39,.35):alloy==3?vec3(.21,.48,.86):vec3(1.,.49,.135);
   float r=length(p-vec2(0.,.434));
   col=vec3(.008,.009,.016)+c*(.021+.043*mid+.068*accent)*exp(-abs(r-.282)*12.);
   col+=c*.32*exp(-abs(r-.303)*480.)+c*(.105+.21*beat+.16*accent)*exp(-abs(y-.735)*76.-abs(x)*4.);
   col+=c*.065*fb(p*vec2(3.,9.)+skyTime*.013);
   color=vec4(col,1.);return;
 }
 if(y>H()+.016){color=vec4(0.);return;}
 bool pink=mode==3,snow=mode==2;
 vec2 delta=p-lum();float r=length(delta),h=H()-y;
 float haze=exp(-max(0.,h)*(pink?6.:8.));
 vec3 top=pink?vec3(.254,.21,.427):snow?vec3(.011,.018,.054):vec3(.008,.023,.069);
 vec3 bottom=pink?vec3(1.,.657,.459):snow?vec3(.126,.33,.423):vec3(.114,.232,.361);
 col=mix(top,bottom,haze);
 vec2 q=vec2(x*2.5+skyTime*.011,y*9.);
 float clouds=fb(q+fb(q*.65+skyTime*.003)*1.93);
 if(snow){
   col+=curtains(p)*smoothstep(.046,.15,h);
   col+=vec3(.57,.85,1.)*(star(p,147.)+.55*star(p,268.));
   col+=vec3(.035,.069,.15)*clouds*clouds;
 }else{
   float rad=pink?.041:.041;
   vec3 light=pink?vec3(1.,.557,.252):vec3(.48,.763,1.);
   if(!pink)col+=vec3(.74,.85,1.)*(star(p,129.)+.3*star(p,216.))*(1.-smoothstep(.27,.7,clouds));
   col+=light*(.68*exp(-4.*r)+.72*exp(-18.*r)+.44*exp(-62.*abs(r-rad)))*(pink?.9+.26*activity+.16*surge:.47+.045*activity);
   vec2 disc=delta/rad;
   float relief=fb(disc*4.+42.)*.66+fb(disc*15.)*.34;
   float m=clamp(.61+relief*.64-.13*length(disc),.52,1.);
   vec3 moon=pink?vec3(1.,.991,.855):vec3(.953,.979,1.)*(.21+.84*m);
   col=mix(col,moon,1.-smoothstep(rad-.0009,rad+.0009,r));
   float cloud=smoothstep(.382,.83,clouds+.055*fb(q*4.));
   vec3 cloudCol=pink?mix(vec3(.493,.269,.439),vec3(1.,.69,.495),sat(y*2.+.3*exp(-r*5.))):vec3(.013,.036,.075)+light*.42*exp(-5.*r);
   col=mix(col,cloudCol,cloud*(pink?.69:.74)*smoothstep(.012,.134,r));
   col+=light*pow(cloud,2.)*exp(-3.*r)*.31;
   if(pink){
    float rays=noise(vec2(atan(delta.y,delta.x)*29.,skyTime*.054));
    col+=light*(.035+.171*accent+.085*mid)*exp(-3.2*r)*rays*smoothstep(.035,.084,r);
    float gleam=exp(-abs(h-.079)*10.-abs(x-.225)*2.);
    col+=vec3(.122,.072,.041)*gleam*(surge+mid*.54);
   }
 }
 vec4 mountain=texture(mount,uv);
 col=mix(col,mountain.rgb,mountain.a);
 if(snow)col+=mountain.a*vec3(.01,.029,.03)*air;
 vec4 pine=texture(forest,vec2(uv.x,1.-uv.y));
 col=mix(col,pine.rgb,pine.a);
 float fog=fb(vec2(x*4.-skyTime*.027,y*46.))*.63+.25;
 col+=bottom*exp(-abs(h)*51.)*fog*(pink?.39:.31);
 if(mode==0)col+=coastFire(uv.x,h);
 col+=vec3(hash(gl_FragCoord.xy)-.5)*.009;
 color=vec4(col,1.);
}`);


const landscape=`
vec3 skyAt(vec2 uv){
 vec3 c=texture(world,uv).rgb;
 if(mode==3){vec4 tr=texture(trees,uv);c=c*(1.-tr.a)+tr.rgb;}
 return c;
}
`;
const backdrop=program(quad,landscape+`
out vec4 color;
void main(){
 vec2 uv=gl_FragCoord.xy/res;
 uv+=vec2(.01*look.x,.014*look.y);
 color=vec4(mode==3?texture(world,uv).rgb:skyAt(uv),1.);
}`);
const waves=program(`
uniform vec2 mesh;
out vec3 pt,norm;
out float squeeze;
void swell(inout vec3 q,inout vec3 a,inout vec3 b,vec2 dir,float lengthW,float amp,float time,float offset){
 float k=6.283185/lengthW;
 vec2 d=normalize(dir);
 float ph=k*dot(d,q.xz)-sqrt(1.62*k)*time+offset;
 float s=sin(ph),c=cos(ph);
 float ch=.87;
 vec3 dv=vec3(-ch*d.x*s,c,-ch*d.y*s)*amp*k;
 a+=dv*d.x;b+=dv*d.y;
 q+=amp*vec3(ch*d.x*c,s,ch*d.y*c);
 squeeze+=amp*k*s;
}
void main(){
 int w=int(mesh.x)+1;
 vec2 uv=vec2(gl_VertexID%w,gl_VertexID/w)/mesh;
 float asp=res.x/res.y;
 float z=.38/(.00025+.792*pow(uv.y,1.67));
 vec3 q=vec3((uv.x-.5)*(asp+.52)*z,0.,z);
 vec3 a=vec3(1,0,0),b=vec3(0,0,1);
 squeeze=0.;
 if(mode==0){
   // Broad swells follow the slow envelope. Short attacks belong to the sky.
   float breath=min(1.,.61*sea+.27*air+.12*surge);
   float tm=t*.58;
   swell(q,a,b,vec2(.18,-1.),2.56,.0037+.010*breath,tm,.51);
   swell(q,a,b,vec2(-.62,-1.),1.27,.0014+.0041*breath,tm,2.7);
   swell(q,a,b,vec2(.24,-1.),.59,.0007+.0012*breath,tm,2.1);
   swell(q,a,b,vec2(-.51,-1.),.266,.00028+.00045*breath,tm,1.9);
 }else{
   float amp=mode==3?.0038:.0018;
   swell(q,a,b,vec2(.21,-1.),.72,amp*(.43+sea*.65),.39*t,1.);
   swell(q,a,b,vec2(-.5,-1.),.34,amp*.36,.4*t,.4);
   if(mode==3){
    // Expanding wave fronts break up the sunset reflection with each onset.
    vec2 off=vec2(q.x-.59,(q.z-2.65)*.58);
    float r=max(.001,length(off));
    float slope=0.;
    for(int i=0;i<4;i++){
      float age=ages[i],dr=r-.08-1.86*age;
      slope+=amplitudes[i]*exp(-abs(dr)*5.4)*cos(dr*24.)*smoothstep(.0,.075,age)*(1.-smoothstep(.39,1.25,age));
    }
    a.y+=.089*slope*off.x/r;b.y+=.063*slope*off.y/r;
   }
 }
 norm=cross(b,a);pt=q;
 float X=q.x/asp-.01*look.x*q.z;
 gl_Position=vec4(2.*X,((1.-2.*H())-.028*look.y)*q.z-2.*(.38-q.y),q.z*.98-.27,q.z);
}`,landscape+`
uniform vec4 gleams[8];
in vec3 pt,norm;
in float squeeze;
out vec4 color;
float capillary(vec2 q){
 vec2 p=q*vec2(1.5,3.1);
 float f=0.;
 for(int i=0;i<5;i++){
   float s=float(i);
   if(i==4&&quality<2)break;
   float a=dot(p,vec2(.86,1.))+t*(1.47+s*.52);
   f+=sin(a+1.38*sin(p.x-t*.79)+.81*cos(p.y+t*.8))*(1.-smoothstep(.9,3.,fwidth(a)))/(s+1.);
   p=rot(1.14)*p*1.86;
 }
 return f;
}
void main(){
 vec2 screen=gl_FragCoord.xy/res;
 vec3 v=normalize(vec3(0.,.38,0.)-pt);
 float asp=res.x/res.y;
 float d=pt.z;
 bool ocean=mode==0,pink=mode==3;
 vec2 uv=screen+look*vec2(.01,.014);
 vec2 q=pt.xz*(ocean?24.:16.);
 vec2 micro=vec2(capillary(q),capillary(q*1.08+45.));
 vec3 ringSample=texture(rings,screen).rgb;
 vec2 rip=ringSample.rg*2.-1.;
 float breeze=ocean?.0045+.003*air+.0012*hi:pink?.003+.005*mid+.004*accent:.0016+.002*mid;
 vec3 n=normalize(norm+vec3(micro.x,0.,micro.y)*breeze+vec3(rip.x,0.,rip.y)*.205);
 vec3 refl=reflect(-v,n);
 vec2 mapUV=vec2(.5+refl.x/max(.18,refl.z)/asp,1.-H()+refl.y/max(.18,refl.z));
 float slope=length(micro);
 float fres=.023+.977*pow(1.-sat(dot(n,v)),5.);
 vec2 mirror=vec2(uv.x,2.*(1.-H())-uv.y);
 vec3 skyColor=skyAt(clamp(mix(mirror,mapUV,ocean?.74:pink?.67:.55),vec2(.001,1.-H()+.002),vec2(.999)));
 vec3 base=ocean?vec3(.003,.041,.068):pink?vec3(.124,.056,.122):vec3(.008,.053,.102);
 float peak=smoothstep(.006,.087,pt.y);
 float scatter=pow(sat(.46-.48*n.z+.31*peak),3.);
 vec3 c=mix(base,skyColor,ocean?.125+.82*fres:.39+.5*fres);
 if(ocean){
   // Compress the reflected sky vertically into the water. Vary the
   // reflected ray with the surface normal, retaining the vertical colour paths.
   float dist=uv.y-.4;
   vec2 ray=vec2(uv.x+(.31*n.x+.002*micro.y)/asp,.4-dist*1.63+.94*n.z+.022*micro.y);
   ray=clamp(ray,vec2(.002,.403),vec2(.998));
   vec3 lights=.44*skyAt(ray)+.28*skyAt(ray+vec2(.001,.012))+.28*skyAt(ray-vec2(.001,.012));
   c=mix(vec3(.004,.026,.054),lights,.45+.36*fres)+vec3(.003,.041,.062)*(.44+1.9*abs(n.z));
   c+=vec3(.007,.069,.089)*smoothstep(.014,.115,-n.z);
   // Narrow streaks of reflected light break up over the small cross-ripples.
   float front=sat(-dist*2.75);
   float jitter=.017*micro.y+.012*micro.x+1.21*n.x;
   float glints=smoothstep(-.13,1.72,micro.y+.52*micro.x+12.*n.z);
   float X=(uv.x-.5)*asp+jitter*(.38+front);
   float dx=(X-lum().x)/(.019+.079*front);
   vec3 path=vec3(.37,.60,.84)*exp(-dx*dx)*(.16+.95*glints);
   for(int i=0;i<8;i++){
    if(gleams[i].a<=0.)break;
    float offset=(X-gleams[i].x)/(.044+.13*front);
    path+=gleams[i].yzw*exp(-offset*offset)*(.24+1.45*glints);
   }
   c+=path*(.23+.77*glints)*smoothstep(.0,.19,front)*(1.-.47*front);
 }
 if(mode!=2){
  vec3 sun=normalize(vec3(lum().x,H()-lum().y,1.));
  float spec=clamp(dot(refl,sun),0.,1.);
  vec3 shine=pink?vec3(1.,.655,.268):vec3(.65,.865,1.);
  float light=pow(spec,650.)*1.21+pow(spec,53.)*.19+pow(spec,11.)*.039;
  c+=shine*light*(ocean?.51+.058*air:.49+.34*activity+.28*hi+.46*accent);
  if(pink){
   float path=exp(-abs(uv.x-.5-.225/asp)*asp*5.);
   c+=vec3(.15,.085,.043)*path*surge*(.5+.5*n.y);
  }
 }else{
  float crack=noise(pt.xz*vec2(5.,78.));
  c+=vec3(.052,.105,.14)*smoothstep(.5,.98,crack)*(.5+.5*n.y);
 }
 c+=length(rip)*vec3(.18,.19,.24);
 if(pink)c+=vec3(.66,.42,.31)*ringSample.b;
 if(!ocean)c=mix(c,skyAt(mirror)*.68,smoothstep(3.,24.,d)*.48);
 c=mix(c,skyAt(vec2(uv.x,1.-H()+.002)),smoothstep(ocean?5.:6.,ocean?29.:32.,d)*.92);
 if(mode==2){
   float rim=smoothstep(.285,.428,abs(screen.x-.5));
   c.r=mix(min(c.r,max(c.g,c.b)),c.r,rim);
 }
 if(ocean&&uv.y>.31&&env>0.&&flameLevel>.005){
   float gap=max(0.,.4-uv.y);
   vec2 tap=vec2(uv.x+.0018*micro.x,.406+.003*micro.y);
   vec3 ember=texture(world,tap).rgb;
   float warmth=max(0.,ember.r-ember.b*.73);
   c+=vec3(1.,.44,.144)*warmth*exp(-gap*49.)*(.30+.47*smoothstep(-.51,1.52,micro.x));
 }
 if(pink){vec4 tr=texture(trees,uv);c=c*(1.-tr.a)+tr.rgb;}
 color=vec4(c,1.);
}`);
const overTree=program(quad,`
out vec4 color;
void main(){color=texture(trees,gl_FragCoord.xy/res+look*vec2(.01,.014));}`);

