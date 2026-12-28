// All GLSL. World units throughout; z runs from 0 (the cut face you look at) to DEEP (the back wall).
// You look down a little, so a point z deep is seen K * z higher than it is.
export const DEEP = 9, K = .28, PERS = .0022, MID = 3;
const num = v => v.toFixed(5);
const NOISE = `
float h1(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
vec2 h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.3; a*=.5; } return s; }
`;
const HEAD = `#version 300 es
precision highp float; precision highp sampler2D;
const float DEEP=${num(DEEP)}, K=${num(K)}, PERS=${num(PERS)}, MID=${num(MID)};
const vec2 WMIN=vec2(0.,-10.), WSIZE=vec2(100.,122.);
vec2 slant(vec2 p){ return vec2((p.x-50.)*PERS, K); }
`;
export const FULL = `#version 300 es
void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,0.,1.); }`;

// ---- drawn once per tomb: rock, rooms, desert, sky ----
export const BAKE = HEAD + NOISE + `
uniform sampler2D uSdf,uBack,uFront; uniform vec3 uCam; uniform float uH; uniform vec4 uShaft[3]; uniform int uShafts;
uniform vec3 uZen,uHor,uSunC,uHaze,uDuneL,uDuneD; uniform vec3 uSunDir; uniform float uNight,uSeed,uDepth;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
float sdf(vec2 p){ vec2 t=(p-WMIN)/WSIZE; float d=texture(uSdf,(clamp(t,0.,1.)*vec2(200.,244.)+.5)/vec2(201.,245.)).r; return p.y<-9.5? -1.: d+(vn(p*1.3)-.5)*.22+(vn(p*4.)-.5)*.1; }
vec2 grad(vec2 p){ const float e=.35; return normalize(vec2(sdf(p+vec2(e,0))-sdf(p-vec2(e,0)),sdf(p+vec2(0,e))-sdf(p-vec2(0,e)))+1e-5); }
// ---- the desert above, a real height field ----
float ridge(float t){ t=fract(t); return t<.68? smoothstep(0.,1.,t/.68)*.5+t/.68*.5 : 1.-smoothstep(0.,1.,(t-.68)/.32); }
float dunes(vec2 p){
  vec2 q=p+uSeed*31.; float w=fbm(q*.012)*2.6;
  float a=ridge(q.y*.0085+w+q.x*.004)*(9.+17.*vn(q*.008+4.));
  float b=ridge(q.x*.02+q.y*.013+fbm(q*.02+9.)*2.2)*3.2*vn(q*.015);
  float h=a+b;
  for(int i=0;i<4;i++){ float f=float(i); vec2 c=vec2(-96.+f*25.+(f>1.?9.:0.),330.+mod(f,2.)*34.); float s=17.+5.*mod(f*2.,3.); vec2 d=abs(p-c); h=max(h,7.+s*1.7-max(d.x,d.y)*2.7); }
  return h;
}
float isPyr(vec2 p){ float m=0.; for(int i=0;i<4;i++){ float f=float(i); vec2 c=vec2(-96.+f*25.+(f>1.?9.:0.),330.+mod(f,2.)*34.); float s=17.+5.*mod(f*2.,3.); vec2 d=abs(p-c); m=max(m,step(4.,7.+s*1.7-max(d.x,d.y)*2.7)*step(max(d.x,d.y),s)); } return m; }
vec3 skyc(vec2 p){
  float t=clamp((-13.-p.y)/62.,0.,1.); vec3 c=mix(uHor,uZen,pow(t,.62));
  float sx=uShaft[0].x; vec2 d=p-vec2(sx,-19.); c+=uSunC*(.34*exp(-length(d*vec2(.55,1.))*.055)+.18*exp(-abs(p.y+13.)*.16));
  float cl=smoothstep(.5,.86,fbm(vec2(p.x*.022,p.y*.13)+uSeed*3.)); c=mix(c,mix(uHaze,uSunC,.5),cl*.3*(1.-t*.6));
  if(uNight>.5){ vec2 g=floor(p*1.6),f=fract(p*1.6)-.5; vec2 r=h2(g); c+=step(.965,r.x)*smoothstep(.16,.0,length(f-(r-.5)*.5))*(.3+r.y)*smoothstep(0.,.3,t); }
  return c;
}
void land(vec2 p,out vec3 col){
  col=skyc(p); vec3 ro=vec3(0.,40.,-20.),rd=normalize(vec3((p.x-50.)/105.,-(p.y+13.)/105.,1.));
  if(rd.y>.06) return;
  float t=8.; bool hit=false; vec3 q;
  for(int i=0;i<150;i++){ q=ro+rd*t; float h=q.y-dunes(q.xz); if(h<.02*t*.05){ hit=true; break; } if(t>900.) break; t+=max(.35,h*.42+t*.0016); }
  if(!hit) return;
  float e=.12+t*.0022; vec3 n=normalize(vec3(dunes(q.xz-vec2(e,0))-dunes(q.xz+vec2(e,0)),2.*e,dunes(q.xz-vec2(0,e))-dunes(q.xz+vec2(0,e))));
  float py=isPyr(q.xz);
  float rip=sin(q.x*2.2+q.z*3.4+fbm(q.xz*.12)*14.)*exp(-t*.016)*(1.-py); n=normalize(n+vec3(rip*.13,0.,rip*.1));
  float l=max(0.,dot(n,uSunDir)),sh=1.,s=1.6; for(int i=0;i<26;i++){ vec3 r=q+uSunDir*s; float h=r.y-dunes(r.xz); sh=min(sh,clamp(h*3.5/s*2.+.35,0.,1.)); s+=1.4+s*.12; }
  vec3 a=mix(uDuneD,uDuneL,l*sh); a+=uSunC*.10*pow(l*sh,3.); a*=mix(1.,.72+.18*step(.5,fract(q.y*.5)),py*.6); a*=.93+.14*h1(floor(q.xz*6.));
  col=mix(a,mix(uHaze,uHor,.4),1.-exp(-max(0.,t-60.)*.00135));
}
float ground(float x){ float g=(fbm(vec2(x*.05+uSeed,3.))-.42)*6.+(fbm(vec2(x*.4,1.))-.5)*.5; float k=1.; for(int i=0;i<uShafts;i++) k*=smoothstep(5.8,13.,abs(x-uShaft[i].x)); return -max(-1.2,g+.6)*k; }
// ---- sandstone laid down by wind, in tilted sets ----
float beds(vec2 p,out float set){
  float w=p.y+fbm(p*vec2(.018,.03)+uSeed)*17.; set=floor(w/13.); float tilt=(h1(vec2(set,uSeed))-.5)*.9; float f=fract(w/13.);
  float s=p.y+p.x*tilt*(.3+f)+fbm(p*vec2(.05,.11)+set*5.)*5.;
  return s;
}
vec3 stone(vec2 p,out float h){
  float set; float s=beds(p,set); float a=vn(vec2(s*.33,set)),b=vn(vec2(s*1.05,set+9.)),c=vn(vec2(s*3.1+fbm(p*.5)*.6,3.)),gr=vn(p*13.)*.5+vn(p*27.)*.5;
  vec3 col=mix(vec3(.60,.31,.225),vec3(.755,.455,.315),smoothstep(.22,.72,a)); col=mix(col,vec3(.90,.69,.51),smoothstep(.58,.95,b)*.7); col=mix(col,vec3(.47,.285,.31),smoothstep(.70,.95,vn(vec2(s*.5,set+20.)))*.7);
  float seam=smoothstep(.035,.0,abs(fract((p.y+fbm(p*vec2(.018,.03)+uSeed)*17.)/13.+.5)-.5)); float mott=fbm(p*.16+30.);
  col*=.95+.10*c; col*=.84+.30*mott; col*=.90+.20*gr; col*=1.-.30*seam; float iron=smoothstep(.5,.95,vn(p*.9+7.))*smoothstep(.5,.8,vn(p*.17)); col*=1.-iron*.16;
  h=b*.35+c*.22-seam*.5-iron*.25+gr*.42+fbm(p*2.)*.7; return col;
}
void main(){
  vec2 p=vec2(gl_FragCoord.x*uCam.z+uCam.x,(uH-gl_FragCoord.y)*uCam.z+uCam.y); float d=sdf(p); bool shaftTop=p.y<0.&&p.y>-9.6&&d>0.;
  float gy=ground(p.x); float hh;
  if(p.y<gy){ // open air
    vec3 c; land(p,c);
    for(int i=0;i<uShafts;i++){ // kerb stones round each opening
      vec2 q=p-vec2(uShaft[i].x,0.); q.x=abs(q.x)-7.4; if(uShaft[i].w>.5&&abs(q.x)<1.6&&q.y>-2.1){ float n=vn(p*3.)*.5+vn(p*9.)*.3; float top=step(q.y,-1.45); vec3 k=mix(vec3(.62,.40,.25),vec3(.86,.64,.42),top)*(.75+.4*n)*mix(vec3(1),uSunC*1.1+.25,.6); o0=vec4(k*mix(1.,.55,uNight),0.); o1=vec4(.5,.5,1.,0.); return; } }
    o0=vec4(c,0.); o1=vec4(.5,.5,1.,0.); return; }
  if(d<=0.||p.y<0.&&!shaftTop){
    vec3 c=stone(p,hh); float e=.16,hx,hy; stone(p+vec2(e,0),hx); stone(p+vec2(0,e),hy); vec2 n=vec2(hh-hx,hh-hy)*1.15;
    // sand lying on top, in the light
    float top=smoothstep(2.6,.3,p.y-gy+(fbm(p*.7)-.5)*3.); c=mix(c,uDuneL*(.86+.2*h1(floor(p*7.))),top); n*=1.-top*.7;
    // dressed edge along the openings
    float rim=smoothstep(1.05,.1,-d); if(p.y>.4&&p.y<uDepth+4.){ c=mix(c,c*1.25+vec3(.07,.04,.02),rim*.75); vec2 g=grad(p); n+=g*smoothstep(.55,.0,-d)*.9; n+=vec2(0.,(fract(dot(p,vec2(-g.y,g.x))*1.1+vn(p)*.6)-.5)*rim*.35); }
    vec2 u=(p-WMIN)/WSIZE; if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.){ float w=.13; vec4 f=texture(uFront,u); float ax=texture(uFront,u+vec2(w,0)/WSIZE).a-texture(uFront,u-vec2(w,0)/WSIZE).a, ay=texture(uFront,u+vec2(0,w)/WSIZE).a-texture(uFront,u-vec2(0,w)/WSIZE).a; n+=vec2(ax,ay)*.9; c=mix(c,f.rgb/max(f.a,.01)*(.8+.3*hh),f.a*.85); }
    float deepen=1.-.16*smoothstep(0.,uDepth*1.1,p.y); o0=vec4(c*deepen,0.); o1=vec4(clamp(n,-1.,1.)*.5+.5,1.,.25); return; }
  // look into the cut: walk back until something is there
  vec2 v=slant(p),q=p; float z=0.; bool wall=false;
  for(int i=0;i<44;i++){ z=DEEP*float(i+1)/44.; q=p+v*z; if(sdf(q)<=0.){ wall=true; float a=z-DEEP/44.,b=z; for(int j=0;j<5;j++){ float m=(a+b)*.5; if(sdf(p+v*m)<=0.) b=m; else a=m; } z=a; q=p+v*z; break; } }
  if(wall){ vec2 g=grad(q); vec2 uv=vec2(dot(q,vec2(-g.y,g.x)),z); float s; vec3 c=stone(vec2(uv.x*.8+q.y*.3,uv.y*.8+40.),s)*1.12+.03; float cut=fract(uv.x*.45); c*=.86+.2*smoothstep(0.,.07,cut)*smoothstep(1.,.93,cut); g+=(vec2(vn(uv*5.),vn(uv*5.+9.))-.5)*.6;
    float ao=mix(.55,1.,smoothstep(DEEP,DEEP*.55,z)); o0=vec4(c,z/DEEP); o1=vec4(g*.5+.5,ao,.5); return; }
  float s; vec3 c=stone(q*.7+60.,s)*vec3(.90,.88,.98); float near=sdf(q); vec4 m=texture(uBack,(q-WMIN)/WSIZE); vec2 n=(vec2(vn(q*3.),vn(q*3.+5.))-.5)*.7;
  float wear=smoothstep(.36,.6,fbm(q*.45+uSeed)); c=mix(c,m.rgb/max(m.a,.01),clamp(m.a*mix(1.,.28,wear*.85)*(.86+.2*vn(q*8.)),0.,1.));
  float ao=.42+.58*smoothstep(0.,3.6,near); o0=vec4(c,1.); o1=vec4(n*.5+.5,ao,.75);
}`;

// ---- grains ----
export const GRAIN_V = HEAD + `
layout(location=0) in vec2 aP; layout(location=1) in vec4 aD; // tag, radius, spin, speed
uniform vec4 uView; uniform float uPx,uBig; out vec2 vO; out float vT; out vec2 vR; out float vS;
void main(){ gl_Position=vec4((aP-uView.xy)*uView.zw*vec2(2.,-2.)+vec2(-1.,1.),0.,1.); float s=mix(1.95,1.25,clamp(aD.w,0.,1.)); gl_PointSize=max(2.,aD.y*2.*s*uBig*uPx); vO=fract(vec2(aD.y*91.7,aD.x*7.31+aD.y*13.)); vT=aD.x; vR=vec2(cos(aD.z),sin(aD.z)); vS=aD.y; }`;
export const SANDC = `
vec3 sandCol(float tag,float n){ float b=tag*.36+sin(tag*.21)*1.7; float k=fract(b),i=floor(b); float m=fract(sin(i*12.99)*437.5);
  vec3 a=m<.28?vec3(.92,.76,.52):m<.5?vec3(.83,.55,.33):m<.72?vec3(.96,.85,.64):m<.88?vec3(.74,.40,.27):vec3(.90,.66,.36);
  m=fract(sin((i+1.)*12.99)*437.5); vec3 c=m<.28?vec3(.92,.76,.52):m<.5?vec3(.83,.55,.33):m<.72?vec3(.96,.85,.64):m<.88?vec3(.74,.40,.27):vec3(.90,.66,.36);
  return mix(a,c,smoothstep(.72,1.,k)); }
`;
export const GRAIN_F = HEAD + SANDC + `
uniform sampler2D uGrain; uniform float uPx; in vec2 vO; in float vT; in vec2 vR; in float vS; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
void main(){ vec2 q=gl_PointCoord*2.-1.; float r=length(q); vec2 u=mat2(vR.x,vR.y,-vR.y,vR.x)*q*.055+vO; vec4 g=texture(uGrain,u);
  float h=g.r-r*r*.62; if(g.r<.05||h<.04) discard; gl_FragDepth=clamp(1.-h*.9-.02,0.,1.);
  vec3 c=sandCol(vT,0.); c*=.80+.30*g.g; c=mix(c,vec3(.98,.93,.82),step(.95,g.b)*.4); c=mix(c,vec3(.36,.18,.13),step(g.b,.05)*.5); c=mix(c,vec3(.10,.45,.50),step(.995,fract(vS*811.))*.85);
  o0=vec4(c*(.66+.36*g.r),1.); o1=vec4(.5+(g.a-.5)*.5,.5+(g.a-.5)*.9,1.,.35); }`;
export const DENS_F = HEAD + SANDC + `
in vec2 vO; in float vT; in vec2 vR; in float vS; out vec4 o;
void main(){ float r=length(gl_PointCoord*2.-1.); float a=max(0.,1.-r*r); a*=a; o=vec4(sandCol(vT,0.)*a,a)*.5; }`;

// ---- pillars, mirrors, seals, ropes, the falcon: flat pieces placed at a depth ----
export const BODY_V = HEAD + `
layout(location=0) in vec3 aP; layout(location=1) in vec2 aU; layout(location=2) in vec4 aM; // kind, a, b, c
uniform vec4 uView; out vec2 vU; flat out vec4 vM; out vec3 vP;
void main(){ vec2 p=aP.xy-vec2((aP.x-50.)*PERS,K)*aP.z; gl_Position=vec4((p-uView.xy)*uView.zw*vec2(2.,-2.)+vec2(-1.,1.),aP.z/DEEP*1.6-.8,1.); vU=aU; vM=aM; vP=aP; }`;
export const BODY_F = HEAD + NOISE + `
uniform sampler2D uAtlas,uAtlasN; uniform float uTime; in vec2 vU; flat in vec4 vM; in vec3 vP;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; // colour | normal, metal, depth | glow
void main(){ int k=int(vM.x+.5); vec3 c; vec2 n=vec2(0.); float metal=0.; vec3 glow=vec3(0.);
  if(k==0){ vec4 a=texture(uAtlas,vU); if(a.a<.5) discard; c=a.rgb; n=texture(uAtlasN,vU).xy*2.-1.; if(vM.y>0.){ metal=step(.62,c.r)*step(c.b,.45)*.8; float dz=length(vec2(vM.z,vM.w)); if(dz>.1){ float disc=step(length(vP.xy-vM.zw),3.05); glow=vec3(1.,.62,.2)*disc*(vM.y-1.); } } }
  else if(k==1){ float g=vn(vP.xz*2.)*.4+vn(vP.xz*7.)*.4; c=vec3(.80,.68,.49)*(.7+.5*g); n=vec2(0.,-.85); float e=min(vU.x,1.-vU.x)*11.; c*=.75+.25*smoothstep(0.,.8,e); }
  else if(k==2){ float r=length(vU); if(r>1.) discard; float rim=smoothstep(.86,.9,r); c=mix(vec3(.93,.66,.33),vec3(.50,.28,.13),rim); float br=vn(vec2(atan(vU.y,vU.x)*9.,r*3.)); c*=.86+.22*br; n=vec2(vM.y,vM.z)*(1.-rim*.5)+(vU*rim)*.4; metal=1.; glow=vec3(1.,.8,.5)*vM.w*exp(-r*r*2.4); }
  else if(k==3){ float s=fract(vU.x*1.3+vU.y*.5); c=mix(vec3(.38,.25,.14),vec3(.80,.62,.38),smoothstep(0.,.5,s)*smoothstep(1.,.6,s))*(1.-.5*vU.y*vU.y); if(vM.y>.5){ c=mix(vec3(.70,.54,.28),vec3(1.,.90,.62),smoothstep(0.,.5,s)*smoothstep(1.,.6,s))*(1.-.35*vU.y*vU.y); if(abs(vU.y)>.72+.28*h1(floor(vec2(vU.x*5.,vU.y*2.)))) discard; float q=vM.z*exp(-abs(vP.y-vM.w)*(.9-.55*vM.z)); c*=1.-.8*q; glow=vec3(1.,.36,.07)*q*(1.1+.6*vn(vec2(vP.y*3.,uTime*7.))); } n=vec2(vU.y*.6,(s-.5)*.6); if(abs(vU.y)>1.) discard; }
  else if(k==4){ c=vec3(.42,.25,.14)*(.65+.6*vn(vec2(vU.x*.8,vU.y*7.))); n=vec2(0.,vM.y); }
  else if(k==5){ float r=length(vU); if(r>1.) discard; float sp=step(.24,r)*step(r,.72)*step(.16,abs(fract(atan(vU.y,vU.x)/6.2832*5.+vM.y)-.5)); if(sp>.5) discard; c=vec3(.52,.33,.18)*(.7+.4*vn(vU*9.)); n=vU*.6*smoothstep(.7,1.,r); }
  else if(k==6){ c=vec3(.62,.36,.17); n=vec2(vU.x,-.2); metal=.7; if(vM.y>.5){ c=vec3(.13,.62,.64)*(.8+.35*vn(vP.xy*5.)); metal=.25; n=vec2(vU.x*.7,vM.y>1.5?-.8:.0); if(vM.y<1.5){ float f=fract(asin(clamp(vU.x,-1.,1.))*2.4+vM.z*.5); c=mix(c,vec3(.93,.70,.28),step(.80,f)); } } }
  else if(k==8){ c=vM.y>.5?vec3(.86,.62,.20):vec3(.13,.31,.55); c*=.75+.4*vn(vP.xy*vec2(3.,9.)); metal=vM.y*.5; n=vec2(0.,-.2); }
  else if(k==9){ float s=fract(vU.x*.55); float side=step(.5,fract(vU.x*.275)); float r=side>.5? abs(vU.y)*.9+abs(s-.5)*.9 : length(vec2(vU.y*.95,(s-.5)*1.7)); if(r>.98||side<.5&&r<.42) discard; if(side>.5&&abs(vU.y)>.4) discard; c=vec3(.50,.31,.15)*(.7+.5*vn(vU*vec2(4.,3.))); metal=.8; n=vec2(vU.y*.8,(s-.5)); }
  else if(k==10){ float r=length(vU); if(r>1.) discard; float a=atan(vU.y,vU.x); float f=floor(a/1.0472+.5)*1.0472; float e=cos(a-f)*r; float rim=step(.86,r); float fc=h1(vec2(f*3.,floor(e*2.2))); c=mix(vec3(.50,.70,.76),vec3(.93,.98,.97),fc); c*=.82+.3*smoothstep(.02,.0,abs(fract(e*2.2)-.5)-.46); c=mix(c,vec3(.80,.56,.20),rim); n=vec2(cos(f),sin(f))*.5*(1.-rim)+vec2(vM.y,-.3)*.4; metal=mix(.35,.9,rim); glow=vec3(.72,.95,1.)*vM.w*(.35+.65*fc)*exp(-r*r*1.4); }
  else { // wax that softens where the light rests on it
    vec4 a=texture(uAtlas,vU); c=a.rgb; n=texture(uAtlasN,vU).xy*2.-1.; float m=vM.y; float w=vn(vec2(vP.x*2.6,vP.y*.5-uTime*.6)); if(m>0.&&vM.z>1.-m*1.15+w*.4*m) discard; metal=.35; glow=vec3(1.,.28,.06)*m*(.7+.5*w); }
  o0=vec4(c,1.); o1=vec4(clamp(n,-1.,1.)*.5+.5,metal,vP.z/DEEP); o2=vec4(glow,1.); }`;

// ---- sunlight as ribbons, then light spreading through the open rooms ----
export const RAY_V = HEAD + `
layout(location=0) in vec2 aP; layout(location=1) in vec2 aU; uniform vec4 uView; uniform float uFlat; out vec2 vU; out vec2 vP;
void main(){ vec2 p=aP-uFlat*vec2((aP.x-50.)*PERS,K)*MID; vP=aP; gl_Position=vec4((p-uView.xy)*uView.zw*vec2(2.,-2.)+vec2(-1.,1.),0.,1.); vU=aU; }`;
export const RAY_F = HEAD + `
in vec2 vU; in vec2 vP; uniform vec3 uSun; out vec4 o; void main(){ float a=exp(-vU.x*vU.x*3.2)*vU.y*smoothstep(-9.,3.,vP.y); o=vec4(uSun*a,a); }`;
export const SPOT_F = HEAD + `
in vec2 vU; in vec2 vP; uniform vec3 uSun; out vec4 o; void main(){ float r=dot(vU,vU); o=vec4(uSun*exp(-r*4.)*step(r,1.)*1.,0.); }`;
export const SPREAD_F = HEAD + `
uniform sampler2D uL,uSrc,uSdf,uDens,uBlock; uniform vec3 uSkyL; out vec4 o; const vec2 N=vec2(150.,183.);
void main(){ vec2 u=gl_FragCoord.xy/N; vec2 p=u*WSIZE+WMIN,e=1./N; if(p.y<.0){ o=vec4(uSkyL,1.); return; }
  vec3 s=vec3(0.); s+=texture(uL,u+vec2(e.x,0)).rgb+texture(uL,u-vec2(e.x,0)).rgb+texture(uL,u+vec2(0,e.y)).rgb+texture(uL,u-vec2(0,e.y)).rgb;
  s+=(texture(uL,u+e).rgb+texture(uL,u-e).rgb+texture(uL,u+vec2(e.x,-e.y)).rgb+texture(uL,u+vec2(-e.x,e.y)).rgb)*.7071;
  s/=4.+4.*.7071; float d=texture(uSdf,(u*vec2(200.,244.)+.5)/vec2(201.,245.)).r; float open=smoothstep(-.35,.25,d); float sand=smoothstep(.35,.9,texture(uDens,u).a); float b=texture(uBlock,u).r;
  float pass=mix(.62,.988,open*(1.-sand)*(1.-b)); vec3 tint=mix(vec3(1.),vec3(1.,.93,.84),1.-pass); vec3 a=s*pass*tint+texture(uSrc,u).rgb; o=vec4(min(a,vec3(40.)),1.); }`;

// ---- everything together ----
export const COMP = HEAD + NOISE + SANDC + `
uniform sampler2D uB0,uB1,uS0,uS1,uG0,uG1,uG2,uDens,uL,uRay; uniform vec3 uCam; uniform float uH,uTime,uAwake,uNight,uDepth; uniform vec2 uRes; uniform vec3 uKey,uAmb,uSun; uniform vec4 uHot; uniform vec4 uFade;
out vec4 o;
vec4 dens(vec2 q){ return texture(uDens,(q-WMIN)/WSIZE); }
vec3 L(vec2 q){ return texture(uL,(q-WMIN)/WSIZE).rgb; }
void main(){ ivec2 px=ivec2(gl_FragCoord.xy); vec2 sc=gl_FragCoord.xy/uRes; vec2 p=vec2(gl_FragCoord.x*uCam.z+uCam.x,(uH-gl_FragCoord.y)*uCam.z+uCam.y);
  vec4 b0=texelFetch(uB0,px,0),b1=texelFetch(uB1,px,0); vec4 g0=texelFetch(uG0,px,0),g1=texelFetch(uG1,px,0); vec3 glow=texelFetch(uG2,px,0).rgb;
  float kind=b1.a; vec3 a=b0.rgb; vec2 n=b1.xy*2.-1.; float z=b0.a*DEEP,ao=b1.z,metal=0.; bool sky=kind<.1; vec3 key=vec3(0.); bool isSand=false; vec2 v=slant(p);
  bool front=kind>.2&&kind<.3;
  if(g0.a>.5&&!front){ float gz=g1.a*DEEP; a=g0.rgb; n=g1.xy*2.-1.; metal=g1.z; z=gz; ao=1.; sky=false; kind=2.; } else glow=vec3(0.);
  if(!sky&&!front||g0.a>.5&&!front){ vec4 s0=texelFetch(uS0,px,0);
    if(s0.a>.5){ a=s0.rgb; vec4 s1=texelFetch(uS1,px,0); n=s1.xy*2.-1.; float m=dens(p-vec2(0.,.7)).a-dens(p+vec2(0.,.2)).a; n.y+=min(0.,m)*.9; z=0.; ao=1.; metal=0.; glow=vec3(0.); isSand=true; kind=3.; }
    else { float pz=0.; for(int i=1;i<=9;i++){ float zi=DEEP*float(i)/9.; if(zi>z) break; vec4 d=dens(p+v*zi); if(d.a>.58){ float lo=pz,hi=zi; for(int j=0;j<3;j++){ float m=(lo+hi)*.5; if(dens(p+v*m).a>.58) hi=m; else lo=m; } z=hi; vec2 q=p+v*z; d=dens(q); a=d.rgb/max(d.a,.01); float gr=h1(floor(vec2(q.x,z*1.3+q.y*2.)*8.)); a*=.72+.5*gr; vec2 e=vec2(.5,0.); float dx=dens(q-e).a-dens(q+e).a; n=vec2(-dx*1.1+(gr-.5)*.5,-.8); ao=mix(.6,1.,1.-z/DEEP*.7); metal=0.; glow=vec3(0.); isSand=true; kind=4.; break; } pz=zi; } } }
  vec3 col;
  if(sky) col=a*a*.80;
  else {
    a*=a; vec2 q=p+v*z; vec3 l=L(q); vec2 e=vec2(1.6,0.); vec3 lx=L(q+e)-L(q-e),ly=L(q+e.yx)-L(q-e.yx); const vec3 Y=vec3(.3,.6,.1); vec2 gd=vec2(dot(lx,Y),dot(ly,Y)); float lum=dot(l,Y)+.02; gd=gd/(length(gd)+lum*.35);
    float nl=max(0.,.62+dot(n,gd)*.75); float cut=smoothstep(2.6,.2,z);
    // the cut face is lit from the upper left, as in a museum case; behind it only what light finds its way in
    float kd=max(0.,.55-dot(n,vec2(.52,.80))*.95); float fall=mix(1.,.80,smoothstep(0.,uDepth,p.y)); key=uKey*kd*(kind==2.?max(cut,.55):cut)*fall*(kind>1.5?1.05:.66); if(front) key*=1.-.45*smoothstep(0.,26.,max(-p.x,p.x-100.))-.35*smoothstep(uDepth,uDepth+30.,p.y);
    vec3 amb=uAmb*ao*(front?.6:kind==2.?3.2:1.9); col=a*(key+amb+min(l,vec3(5.))*nl*ao*(front?.5:1.3));
    if(metal>.0){ float sp=pow(max(0.,.5+dot(n,normalize(gd+1e-4))*.5),6.); col+=a*metal*(l*1.7*sp+uKey*.35*pow(max(0.,-dot(n,vec2(.6,.6))),3.)); }
    if(isSand){ float tw=h1(floor(p*11.)+floor(uTime*.7)); col+=step(.9985,tw)*(l*.9+uKey*.5); }
  }
  col+=glow*(.55+.05*sin(uTime*3.));
  // the seal under the finger, breathing
  if(uHot.w>0.&&!sky&&g0.a>.5){ float r=length(p-uHot.xy); col+=a*vec3(1.,.8,.5)*smoothstep(uHot.z,uHot.z*.3,r)*uHot.w; }
  // dust in the beam
  float ds=fbm(p*vec2(.5,.35)+vec2(uTime*.05,-uTime*.12)); float mote=smoothstep(.80,.9,vn(p*3.4+vec2(sin(uTime*.2)*1.5,-uTime*.45)))*smoothstep(.5,.8,vn(p*1.1+uTime*.1)); vec4 r=texture(uRay,sc);
  float see=front?0.:(sky?1.:smoothstep(MID-1.6,MID-.6,z)); if(kind==2.&&metal>.9) see=.6; col+=r.rgb*see*(.30+.55*ds+mote*1.3);
  if(!sky&&!front) col+=L(p+v*MID)*.045*smoothstep(1.,DEEP,z)*(.6+.8*ds);
  // wind over the surface
  if(p.y<4.){ float w=fbm(vec2(p.x*.045-uTime*.34,p.y*.55+sin(p.x*.05+uTime*.1))); col+=uSun*.10*smoothstep(.5,.82,w)*smoothstep(-11.,-1.,p.y)*smoothstep(3.,-.5,p.y); }
  col*=uFade.x; o=vec4(col,1.); }`;

export const DOWN = HEAD + `uniform sampler2D uT; uniform vec2 uRes; uniform float uCutoff; out vec4 o; void main(){ vec2 u=gl_FragCoord.xy/uRes,e=.5/uRes; vec3 c=(texture(uT,u+e).rgb+texture(uT,u-e).rgb+texture(uT,u+vec2(e.x,-e.y)).rgb+texture(uT,u+vec2(-e.x,e.y)).rgb)*.25; c=min(c,vec3(12.)); if(uCutoff>0.){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(uCutoff,uCutoff*2.2,l); } o=vec4(c,1.); }`;
export const UP = HEAD + `uniform sampler2D uT; uniform vec2 uRes; out vec4 o; void main(){ vec2 u=gl_FragCoord.xy/uRes,e=1.2/uRes; vec3 c=texture(uT,u).rgb*4.; c+=(texture(uT,u+vec2(e.x,0)).rgb+texture(uT,u-vec2(e.x,0)).rgb+texture(uT,u+vec2(0,e.y)).rgb+texture(uT,u-vec2(0,e.y)).rgb)*2.; c+=texture(uT,u+e).rgb+texture(uT,u-e).rgb+texture(uT,u+vec2(e.x,-e.y)).rgb+texture(uT,u+vec2(-e.x,e.y)).rgb; o=vec4(c/16.,1.); }`;
export const FINAL = HEAD + NOISE + `uniform sampler2D uT,uBloom; uniform vec2 uRes; uniform float uTime,uNight; out vec4 o;
vec3 film(vec3 x){ x*=.92; return clamp((x*(2.43*x+.03))/(x*(2.36*x+.62)+.13),0.,1.); }
void main(){ vec2 u=gl_FragCoord.xy/uRes; vec3 c=texture(uT,u).rgb+texture(uBloom,u).rgb*.42; vec2 d=(u-.5)*vec2(1.,.9); c*=1.-dot(d,d)*.55; c=film(c); float l=dot(c,vec3(.3,.6,.1)); c=mix(vec3(l),c,1.07); c=mix(c,c*vec3(.94,.98,1.1),(1.-l)*.35);
  c=pow(c,vec3(1./2.1)); c+=(h1(gl_FragCoord.xy+fract(uTime)*91.)-.5)*.022; o=vec4(c,1.); }`;
export const HEADBLOCK = HEAD + `in vec2 vU; in vec2 vP; out vec4 o; void main(){ o=vec4(1.); }`;
