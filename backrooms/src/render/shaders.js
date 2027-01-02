const COMMON = /* glsl */ `
precision highp float; precision highp sampler2D;
uniform sampler2D uNoise; uniform float uT;
float n1(vec2 p){return texture(uNoise,p/256.).r;}
float fbm(vec2 p){return texture(uNoise,p/32.).b;} // baked once, reused by every surface
float n3(vec3 p){float k=floor(p.y),f=p.y-k;f=f*f*(3.-2.*f);vec2 q=textureLod(uNoise,(p.xz+k*vec2(37.,17.))/256.,0.).ga;return mix(q.x,q.y,f);} // the layer above is packed in alongside, so one look does for both
uniform vec4 uFp; uniform vec3 uFd; uniform float uFb; // the flashlight: where, how bright, which way, and what comes back off the walls
uniform float uFc; uniform mat4 uFm; uniform sampler2D uFz; uniform float uFg; uniform vec4 uFh; uniform vec3 uFt; // what stands in its way (uFg: 1 shadows, 0 none, -1 it isn't a torch at all), and the bright patch it makes, which is a light too
float cone(float c){return smoothstep(.895,.968,c)*.62+smoothstep(.960,.992,c)*.55+smoothstep(.62,.94,c)*.085;}
float coneF(float c){return uFc>0.?smoothstep(.60,.84,c)*.95+smoothstep(.35,.7,c)*.12:cone(c);} // your own: the flashlight, or the floodlight
float fz(vec2 u){float z=textureLod(uFz,u,0.).r*2.-1.;return 4.8/(30.08-z*29.92);}
float shade(vec3 p,int n){if(uFg<.5)return 1.;vec4 q=uFm*vec4(p,1.);if(q.w<.1)return 1.;vec2 u=q.xy/q.w*.5+.5;vec2 m=min(u,1.-u);if(min(m.x,m.y)<.01)return 1.;float b=q.w-.012-.010*q.w,s=0.,a=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5)*6.2832;if(n<2)return step(b,fz(u));for(int i=0;i<n;i++){if(i==4&&n>4&&(s<.5||s>3.5))return s*.25;/* the first four agree: not on an edge */float t=a+float(i)*2.4;s+=step(b,fz(u+vec2(cos(t),sin(t))*sqrt((float(i)+.5)/float(n))*(.0014+.0035/q.w)));}return s/float(n);}
uniform vec4 uQp[3],uQd[3]; // other people's flashlights: no shadows, but they stop where the beam does
vec3 others(vec3 p,vec3 n,float wrap){vec3 o=vec3(0.);for(int i=0;i<3;i++){if(uQp[i].w<=0.)continue;vec3 l=uQp[i].xyz-p;float d=length(l);l/=max(d,.001);float c=dot(-l,uQd[i].xyz);float s=cone(c)*smoothstep(uQd[i].w+.9,uQd[i].w+.15,d*c);o+=vec3(1.,.95,.84)*s*uQp[i].w*mix(max(dot(n,l),0.),1.,wrap)*4.3/(1.9+.14*d*d);o+=vec3(1.,.95,.84)*.05*uQp[i].w/(.6+d*d);}return o;}
vec3 torch0(vec3 p,vec3 n,float wrap);
vec3 torch(vec3 p,vec3 n,float wrap){return torch0(p,n,wrap)+others(p,n,wrap);}
vec3 torch0(vec3 p,vec3 n,float wrap){if(uFp.w<=0.)return vec3(0.);vec3 l=uFp.xyz-p;float d=length(l);l/=d;float c=dot(-l,uFd);float s=coneF(c)*(1.-.035*smoothstep(.006,.0,abs(c-.9665)));float nl=dot(n,l),k=mix(max(nl,0.)*.80+.20*smoothstep(0.,.22,nl),1.,wrap);/* paint and carpet throw it back too, even at a slant */if(k*s>.0005){float g=1.-clamp(nl,0.,1.);k*=shade(p+n*(.012+(uFc>0.?.011:.006)*min(d,9.)*g*g),8);}/* the shallower the light, the further off the surface it has to ask, or the surface shadows itself in stripes */vec3 h=uFh.xyz-p;float e=dot(h,h);float w=.5+.5*dot(n,h)*inversesqrt(e+1e-4);
  return uFp.w*(vec3(1.,.95,.84)*(s*k*4.6/(uFc>0.?4.4+.06*d*d:1.9+.14*d*d)+uFb/(1.+.05*d*d))+uFt*(uFh.w*w*w/(.45+e)));}
float glint(vec3 p,vec3 r,float e){if(uFg<-.5)return 0.;vec3 l=normalize(uFp.xyz-p);return uFp.w*pow(max(dot(r,l),0.),e)*smoothstep(.88,.97,dot(-l,uFd));}
float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
`;
export const roomVS = /* glsl */ `
in vec4 aL; in vec4 aM; in vec2 aS;
out vec3 vP; out vec3 vN; out vec4 vL; flat out float vId; out vec3 vC; out vec2 vS; out float vD; invariant gl_Position;
void main(){vP=position;vN=normal;vL=aL;vId=aM.x;vC=aM.yzw;vS=aS;vec4 e=viewMatrix*vec4(position,1.);vD=-e.z;gl_Position=projectionMatrix*e;}`;
export const roomFS =
  COMMON +
  /* glsl */ `
in vec3 vP; in vec3 vN; in vec4 vL; flat in float vId; in vec3 vC; in vec2 vS; in float vD; out vec4 o;
uniform sampler2D uLM,uSign; uniform float uGain,uAvg,uDk,uIn; uniform vec3 uHz; // uIn: how far it has come out of the haze since it was loaded. uHz: the haze, the same for everything in view, or the joins show
uniform vec4 uCt,uCs; uniform vec4 uW[8],uW2[8],uWr[8],uFr,uCr,uBox,uCeil,uYr,uAx; uniform int uN,uNL; uniform vec3 uWall,uWallB,uFloorC,uCeilC;
uniform int uFk; uniform vec4 uLi[48]; uniform vec2 uLh; uniform vec3 uLc;
// How much of the baked light here is left when some lamps are failing: each lamp's share by distance and angle
float lamps(vec3 p){if(uFk<1)return 1.;float a=0.,b=0.;for(int i=0;i<uNL;i++){vec2 r=uLi[i].xy-p.xz;float h=uCeil.x+dot(uCeil.yz,uLi[i].xy)-p.y,m=h*h+.6,w=uLi[i].w*m/((m+dot(r,r))*(m+dot(r,r)));a+=w*uLi[i].z;b+=w;}return mix(.05,1.,a/max(b,1e-6));}
float LK=1.;
float lampAt(vec2 p){if(uFk<1)return 1.;float d=1e9,g=1.;for(int i=0;i<uNL;i++){vec2 r=uLi[i].xy-p;float k=dot(r,r);if(k<d){d=k;g=uLi[i].z;}}return g;}
uniform sampler2D uMt; uniform vec4 uFl[2],uLk,uMs; uniform vec3 uP2; uniform float uPud,uMk; uniform vec2 uOp[8]; uniform int uNX; uniform vec4 uSh[4];
const vec3 RED=vec3(.30,.010,.008);
vec3 lm(vec2 uv){return texture(uLM,uv).rgb;}
float fb3(vec3 p){return .5+(n3(p)*.5+n3(p*2.+7.)*.25+n3(p*4.+19.)*.25-.5)*1.25;} // stains: the same all round a corner, and from one piece of wall to the next
vec3 JE=vec3(0.),LP=vec3(0.);float JF=1.; // near a side that is not there the reflection gives way to plain light, which is the same on both sides of it. The lamps in it (LP) do not have to: both sides know them all
float joinF(vec3 p){float f=1.;for(int i=0;i<uN;i++)if(uOp[i].y>uOp[i].x){float s=dot(p.xz-uW2[i].xy,uW2[i].zw),a=max(0.,dot(p.xz,uW[i].xy)+uW[i].z),b=max(0.,max(uOp[i].x-s,s-uOp[i].y));f=min(f,smoothstep(0.,1.8,length(vec2(a,b))));}return f;}
vec3 env(vec3 p,vec3 d,float ro){ // reflections: solve the ray against this convex room and read its baked light
  LP=vec3(0.);float t=1e5;vec3 c=vec3(uAvg*.3);int w=-1;
  for(int i=0;i<uN;i++){float dn=dot(d.xz,uW[i].xy);if(dn<-1e-5){float k=-(dot(p.xz,uW[i].xy)+uW[i].z)/dn;if(k<t){t=k;w=i;}}}
  if(w>=0){float s=dot(p.xz+d.xz*t-uW2[w].xy,uW2[w].zw);if(s>uOp[w].x&&s<uOp[w].y){w=-1;t=1e5;}}
  float cd=d.y-dot(d.xz,uCeil.yz),tc=cd>1e-5?(uCeil.x+dot(uCeil.yz,p.xz)-p.y)/cd:1e6;
  if(tc<t){t=tc;vec3 q=p+d*t;c=lm(uCr.xy+uCr.zw*clamp((q.xz-uBox.xy)*uBox.zw,0.,1.))*uCeilC;
    float s=.03+ro*t*.95;for(int i=0;i<uNX;i++){vec2 r=q.xz-uLi[i].xy;r=abs(vec2(dot(r,uAx.xy),dot(r,vec2(-uAx.y,uAx.x))))-uLh;vec2 a=smoothstep(s,-s,r);LP+=uLc*uLi[i].w*uLi[i].z/max(.05,LK)*a.x*a.y*min(1.,uLh.y/s*1.4);}
    if(uLk.w>0.){float r=length(q.xz-uLk.xy);vec3 m=mix(vec3(1.),vec3(.20,.012,.010),smoothstep(uLk.z*1.4,uLk.z*.8,r)*step(.01,uLk.w));c*=m;LP*=m;}}
  else if(w>=0&&uWr[w].x<0.)c=uAvg*.45*uWall*mix(1.,.55,smoothstep(.0,-.5,d.y)); // no wall there: the hallway goes on, and is about as bright as here
  else if(w>=0){vec3 q=p+d*t;c=lm(uWr[w].xy+uWr[w].zw*vec2(clamp(dot(q.xz-uW2[w].xy,uW2[w].zw)/uW[w].w,0.,1.),clamp((q.y-uYr.x)*uYr.y,0.,1.)))*mix(uWall,uWallB,uWallB.r>0.&&q.y-uYr.x<1.25?1.:0.);}
  return mix(JE,c*uGain*LK,JF)+LP*uGain*LK;}
// Instrument displays: one readout per screen, laid out to that screen's size
float glyphs(vec2 p,float w,float k,float px){vec2 c=vec2(w,w*1.9),g=floor(p/c),q=floor(fract(p/c)*vec2(4.,7.));float in3=step(q.x,2.5)*step(q.y,4.5);return step(.17,h12(g+k*31.))*in3*mix(step(.42,h12(q+g*7.3+k*17.)),.5,smoothstep(w*.12,w*.35,px));}
float sig(float x,float k){float u=x*(34.+30.*k);return .5+.24*sin(u)*n1(vec2(x*13.,k*40.))+.30*(n1(vec2(u*1.7,k*9.))-.5)+.16*pow(n1(vec2(u*.8,k*23.)),6.);}
float trace1(vec2 p,vec2 z,float k,float px){float sp=.02+.03*k,x=p.x+uT*sp,e=.0012,y=sig(x,k)*z.y,d=(sig(x+e,k)*z.y-y)/e;return smoothstep(.0016+px,.0004,abs(p.y-y)/sqrt(1.+d*d));}
float display(vec2 s,vec2 z,float k,float px){
  vec2 a=s-.012,Z=z-.024;float base=.030;if(a.x<0.||a.y<0.||a.x>Z.x||a.y>Z.y)return base;float t=Z.y-a.y,hd=0.;
  if(Z.y>.13){hd=.024;if(t<hd){float n=floor(6.+fract(k*37.)*7.);float ti=t<.0114?(a.x<n*.006?glyphs(vec2(a.x,t),.006,k,px):a.x>Z.x-.030?glyphs(vec2(a.x-Z.x+.030,t),.006,k+floor(uT)*.137,px):0.):0.;return base+ti*.6+smoothstep(.0011+px,.0004,abs(t-.0165))*.22;}}
  vec2 B=vec2(Z.x,Z.y-hd),gr=abs(fract(a/.03+.5)-.5)*.03;float grid=smoothstep(.0008+px,.0002,min(gr.x,gr.y))*.05*smoothstep(.012,.003,px);t-=hd;
  int kind=B.x>B.y*1.9?(fract(k*7.)<.6?0:2):B.y>B.x*1.6?1:int(fract(k*7.)*4.);
  if(kind==0)return base+grid+trace1(a,B,k,px)*.95;
  if(kind==1){float r=floor(t/.0118),tk=floor(uT/(1.2+3.*k)),id=r+tk,n=.30+.62*h12(vec2(id,k*51.)),f=t-r*.0118;if((r+1.)*.0118>B.y||f>.0105||h12(vec2(id,k*13.))<.14)return base;if(a.x>.030&&a.x<.040)return base;return base+(a.x<.030?.34:a.x<B.x*n?.62:0.)*glyphs(vec2(a.x,f+id*.0114*13.-floor(id*13.)*.0114),.0058,k+fract(id*.0371),px);}
  if(kind==2){float w=.0125,b=floor(a.x/w),h=B.y*(.10+.75*pow(n1(vec2(b*.55+k*30.,uT*.7)),1.6)*exp(-b*w/B.x*.9)+.08*n1(vec2(b*3.+k*9.,uT*5.)));if((b+1.)*w>B.x)return base;return base+grid+smoothstep(.0012,.0004-px,abs(fract(a.x/w)-.5)*w-w*.33)*(a.y<h?.40:0.);}
  float n=3.,c=B.y/n,r=floor(a.y/c),y=a.y-r*c,kk=fract(k*3.7+r*.37);if(y>c-.004)return base;float L=B.x-.040;if(a.x>L+.008){vec2 q=vec2(a.x-L-.008,c*.5+.0055-y);return base+(q.y>0.&&q.y<.0114&&q.x<.030?glyphs(q,.006,kk+floor(uT*.6+kk*5.)*.219,px)*.65:0.);}if(a.x>L)return base;
  return base+smoothstep(.0009+px,.0003,y)*.10+trace1(vec2(a.x,y),vec2(L,c-.006),kk,px)*.85;}
void main(){
  vec3 N=normalize(vN),V=normalize(cameraPosition-vP),alb=vC,em=vec3(0.);float spec=0.,ro=.5,bump=0.;int id=int(vId+.5);
  vec2 ax=uAx.zw,q=vec2(dot(vP.xz,ax),dot(vP.xz,vec2(-ax.y,ax.x)));float px=max(vD*.0012,.0008);
  vec3 E=(vL.w<.5?lm(vL.xy):vL.rgb)*uGain*(LK=lamps(vP));
  if(N.y>.5)for(int i=0;i<4;i++)if(uSh[i].w>0.){float d=length(vP.xz-uSh[i].xy)/uSh[i].z;E*=1.-uSh[i].w*exp(-d*d*2.2);}
  float far=smoothstep(14.,3.,vD);
  // Too dark for you to make out what it is made of: below the film grain the pattern cannot show, so it is not worked out
  bool dk=uDk>0.&&(id<2||id==5||id==6||id==7||id==10||id==13||id==15||id==26||id==17||id==18||id==20||id==21)&&dot(E*vC,vec3(.3,.59,.11))<uDk;
  if(dk){}else if(id==0||id==16||id==17||id==15||id==26||id==18){ // walls
    vec2 s=vS;if(far>0.)alb*=1.+(n1(s*150.)-.5)*.05*far+(fbm(s*3.)-.5)*.045*far;
    if(id==16){float k=smoothstep(1.22-px,1.22+px,s.y);vec3 lo=uWallB*(1.+(fbm(s*5.)-.5)*.09);alb=mix(lo,alb,k);alb*=1.-.55*smoothstep(.013+px,.006,abs(s.y-1.225));spec=(1.-k)*.35;ro=.09;}
    if(id==17){float f=abs(fract(s.x/.052)-.5)*.052;float g=smoothstep(.017,.017+max(px,.002),f);float idx=floor(s.x/.052+.5),fw=fwidth(s.x);vec3 wd=vec3(.56,.42,.28)*(.8+.35*n1(vec2(idx*31.,s.y*9.))+.15*n1(vec2(s.x*400.,s.y*14.)));alb=mix(wd,vec3(.03),mix(g,.34,max(smoothstep(.008,.019,fw),smoothstep(.012,.03,px))));}
    if(id==15){vec2 c=vec2(s.x/2.4,vP.y/1.2),f=fract(c);vec2 e=min(f,1.-f)*vec2(2.4,1.2);float k=smoothstep(.004,.012+px,min(e.x,e.y));alb*=(.82+.3*fbm(s*2.3)+.12*(h12(floor(c))-.5))*mix(.55,1.,k);vec2 t=abs(abs(f-.5)-.3)*vec2(2.4,1.2);alb*=mix(.35,1.,smoothstep(.018,.026+px,length(t)));alb*=1.-.22*smoothstep(.55,.9,n1(vec2(s.x*7.,vP.y*.35)));}
    if(id==26){vec2 w=vec2(1.5,1.15),c=vec2(s.x/w.x+step(1.,mod(floor(s.y/w.y),2.))*.5,s.y/w.y),f=fract(c),e=min(f,1.-f)*w;float d=min(e.x,e.y),far2=smoothstep(.03,.008,px),plate=h12(floor(c)); // steel plates, riveted, and none too dry
      alb*=.80+.16*plate+.22*(fbm(s*1.7)-.4);alb*=mix(.38,1.,smoothstep(.003,.008+px,d));alb*=1.+.10*smoothstep(.055+px,.05,d);
      vec2 r=e.x<e.y?vec2(e.x-.045,(fract(s.y/.115)-.5)*.115):vec2(e.y-.045,(fract(s.x/.125)-.5)*.125);float rv=length(r);alb*=mix(1.,mix(.70,1.16,smoothstep(.010,.004,rv)),smoothstep(.014+px,.011,rv)*far2);
      float run=n1(vec2(s.x*9.,s.y*.5)),low=smoothstep(1.1,.0,s.y),ru=smoothstep(.60,.80,fbm(s*vec2(2.6,1.1)+plate*7.)+.16*run+.16*low+.10*smoothstep(.10,.0,d));alb=mix(alb,vec3(.235,.105,.048)*(.65+.8*fbm(s*11.)),ru*.85);spec=(1.-ru)*.22;ro=.16;}
    if(id==18){vec2 g=vec2(s.x/.16,s.y/.21);float st=abs(fract(g.x)-.5);float ch=abs(fract(g.y+st*1.3+step(.5,fract(g.x*.5))*.5)-.5);alb*=1.-.13*smoothstep(.10+px*4.,.05,abs(ch-.25))*smoothstep(.02,.07,st)*smoothstep(26.,8.,vD);alb*=mix(1.,.90,smoothstep(.485-px*3.,.5,st));alb*=1.-.05*smoothstep(.003+px,.0,abs(fract(s.x/.53)-.5)*.53);float dm=fb3(vP*vec3(1.1,.6,1.1)+20.);alb=mix(alb,alb*vec3(.80,.70,.52),smoothstep(.54,.66,dm)*.7);}
    else if(id==15||id==26){}
    if(id!=15&&id!=26&&s.y<.1&&s.y>-.5){alb=mix(vec3(.62,.62,.59),alb,smoothstep(.095-px,.095+px,s.y));alb*=mix(.5,1.,smoothstep(.0,.012,abs(s.y-.095)));}
    if(s.y<.4)alb*=1.-.13*smoothstep(.4,.0,s.y)*fbm(s*6.);
  }else if(id==1){vec2 c=q/.5,f=fract(c),g=floor(c);float par=mod(g.x+g.y,2.);vec2 w=par>.5?q:q.yx;float fib=far>0.?n1(w*vec2(420.,120.))-.5:0.;alb*=1.+(h12(g)-.5)*.10+(par-.5)*.07+fib*.55*far+(fbm(q*1.3)-.5)*.16;vec2 e=min(f,1.-f)*.5;alb*=mix(.8,1.,smoothstep(.0,.004+px,min(e.x,e.y)));}
  else if(id==21){float fib=far>0.?n1(q*vec2(330.,260.))-.5:0.;float dm=smoothstep(.52,.68,fbm(vP.xz*.55+40.));alb*=1.+fib*.6*far+(fbm(vP.xz*2.1)-.5)*.22+(fbm(vP.xz*.3+11.)-.5)*.25;alb*=mix(vec3(1.),vec3(.66,.61,.52),dm);spec=dm*.12;ro=.2;alb*=mix(.9,1.,smoothstep(.0,.004+px,abs(fract(q.x/3.66)-.5)*3.66));}
  else if(id==2){float a=fbm(q*1.1),b=fbm(q*5.+9.);alb*=.76+.36*a+.16*b;alb*=1.-.18*smoothstep(.55,.8,fbm(q*.5+70.));vec2 e=abs(fract(q/4.2)-.5)*4.2;alb*=mix(.62,1.,smoothstep(.0,.006+px,2.1-max(e.x,e.y)));spec=.85;ro=.05+.10*b;bump=.012;}
  else if(id==3){float fl=n1(q*90.);alb*=1.+(smoothstep(.66,.74,fl)*.16-smoothstep(.34,.26,fl)*.18)*far+(fbm(q*1.6)-.5)*.1;vec2 e=abs(fract(q.y/2.)-.5)*vec2(2.);alb*=mix(.8,1.,smoothstep(.0,.003+px,1.-e.x));spec=1.;ro=.025+.06*fbm(q*3.);bump=.012;}
  else if(id==4){float r=floor(q.y/.19),u=q.x/2.1+h12(vec2(r,3.))*7.,b=floor(u);float g=n1(vec2(q.x*7.+b*40.,q.y*170.+r*9.))*.6+n1(vec2(q.x*2.+b*13.,q.y*46.))*.4;alb*=.86+.16*h12(vec2(b,r))+.30*(g-.5);float e=min(min(fract(q.y/.19),1.-fract(q.y/.19))*.19,min(fract(u),1.-fract(u))*2.1);alb*=mix(.62,1.,smoothstep(.0,.0022+px,e));spec=.55;ro=.05+.05*g;bump=.006;}
  else if(id==5){vec2 c=q/.6,f=fract(c);vec2 e=min(f,1.-f)*.6;float k=min(e.x,e.y);alb*=.96+.06*h12(floor(c));float pit=smoothstep(.68,.76,n1(q*110.));alb*=1.-.32*pit*far;alb=mix(vec3(.66),alb,smoothstep(.010,.012+px,k));alb*=mix(.62,1.,smoothstep(.0,.004+px,abs(k-.012)));}
  else if(id==6){alb*=1.+(fbm(q*2.2)-.5)*.07+(n1(q*140.)-.5)*.05*far;}
  else if(id==7){float g=n1(vec2(vS.x*6.+vS.y*2.,vS.y*120.))*.6+n1(vec2(vS.x*3.,vS.y*31.+4.))*.4;alb*=.82+.36*g;spec=.12;ro=.16;}
  else if(id==8){spec=.16;ro=.12;}
  else if(id==9){spec=.24;ro=.12;alb*=.93+.14*fbm(vS*9.);}
  else if(id==20){float f=abs(fract(vS.y/.022)-.5);alb*=mix(.16,1.,smoothstep(.16,.3,mix(f,.3,smoothstep(.006,.02,px))));spec=.1;}
  else if(id==10){alb*=.8+.42*n1(vS*330.)*far+.42*.5*(1.-far)+.12*(fbm(vS*4.)-.5);}
  else if(id==11){spec=.75;ro=.015;if(vC.r>.5)em=vC*.9;}
  else if(id==22){E=vec3(uAvg*.3);alb=vec3(.012);spec=.4;ro=.02;em=vC*(vL.x>0.?display(vS,vL.xy,vL.z,px):0.)*(.96+.04*sin(uT*47.+vL.z*9.));}
  else if(id==12){em=vL.rgb*uGain*lampAt(vP.xz);alb=vec3(.5);E=vec3(.05);if(vL.g<.001){alb=vec3(.42);E=vec3(uAvg*.4);}}
  else if(id==24){vec2 wz=vec2(floor(vC.b+.001)/20.,fract(vC.b+.001)*4.),s=vS*wz,g=min(s,wz-s);if(wz.x>1.35)g.x=min(g.x,abs(s.x-wz.x*.5)+.02);float e=min(g.x,g.y),fr=smoothstep(.052+px,.052-px,e),on=vC.r*4.,h=vC.g*97.;float cx=abs(vS.x-.5)*2.,op=fract(h*1.7)<.22?1.1:fract(h)*.75,cur=smoothstep(op-.02,op+.02,cx),fold=.55+.45*sin(s.x*62.+sin(s.y*3.+h)*.8); // a window, its curtains, and whether anybody left the light on
    vec3 cc=mix(vec3(.17,.20,.18),vec3(.26,.235,.20),fract(h*3.1))*fold,room=on>.5?(on>1.5?vec3(.34,.50,.78):vec3(1.,.66,.33)):vec3(0.);float ins=.55+.45*smoothstep(.0,.9,vS.y)-.35*smoothstep(.12,.0,abs(vS.x-.35-.3*fract(h*5.))-.06)*step(vS.y,.42);
    alb=mix(mix(vec3(.012,.015,.016),cc,cur),vec3(.05),fr);em=room*uGain*(1.-fr)*mix(ins*.55,.16*fold,cur);spec=mix(.75,.1,fr);ro=.02;alb*=mix(1.,.6,smoothstep(.10,.05,e));}
  else if(id==25){vec2 a=vec2(dot(vP.xz-uCt.xy,ax),dot(vP.xz-uCt.xy,vec2(-ax.y,ax.x))),b=abs(a);float rim=max(b.x-uCt.z,b.y-uCt.w)+2.0,ce=length(a),st0=uCs.x,dg=99.;if(st0<.5)dg=min(abs(a.x*uCt.w-a.y*uCt.z),abs(a.x*uCt.w+a.y*uCt.z))/length(uCt.zw);else if(st0<1.5)dg=min(b.x,b.y);else if(st0<2.5)dg=abs(max(b.x/uCt.z,b.y/uCt.w)-.52)*min(uCt.z,uCt.w);else if(st0<3.5)dg=abs(mod(a.x+uCt.z,uCt.z*.667)-uCt.z*.3335);float pw=uCs.z,rc=uCs.y;float path=max(max(smoothstep(-px,px,rim),smoothstep(pw+px,pw-px,dg)),smoothstep(rc+px,rc-px,ce)*step(.1,rc));float edge=min(min(abs(rim),abs(dg-pw)),abs(ce-rc)); // grass that has never been rained on
    float bl=n1(q*vec2(210.,170.)),pt=fbm(q*1.3);vec3 gr=(uCs.x>8.?vec3(.075,.098,.050):vec3(.105,.165,.055))*(.62+.75*bl*far+.38*(1.-far))*(.78+.5*pt);gr=mix(gr,vec3(.20,.18,.085)*(.7+.5*bl),smoothstep(.60,.74,fbm(q*.45+30.))*.6);
    if(uCs.w>1.5)gr=vec3(.33,.32,.30)*(.55+.8*n1(q*38.)*far+.40*(1.-far));else if(uCs.w>.5)gr=mix(gr,vec3(.24,.205,.10)*(.6+.6*bl),.35+.6*smoothstep(.35,.6,pt));vec2 pv=ce<rc?vec2(ce/.34,(atan(a.y,a.x)+3.1416)*3.+floor(ce/.34)*.5):q/vec2(.6,.3)+vec2(step(1.,mod(floor(q.y/.3),2.))*.5,0.);vec2 f=abs(fract(pv)-.5);vec3 st=(ce<rc?vec3(.33,.22,.17):vec3(.40,.375,.34))*(.84+.3*h12(floor(pv)))*(.9+.25*fbm(q*4.));st*=mix(.6,1.,smoothstep(.49,.465-px,max(f.x,f.y)));
    alb=mix(gr,st,path);if(path<.5)alb*=smoothstep(-.05,.10,edge)*.35+.65;}
  else if(id==23){alb=vec3(.02);em=vC*1.5;}
  else if(id==19){em=vC*vC*7.*(.55+.45*smoothstep(.0,.2,vS.y))*uGain;}
  else if(id==13){alb*=.7+.6*n1(vS*vec2(60.,8.));spec=.06;}
  else if(id>=100){float row=float(id-100);float t=texture(uSign,vec2(vS.x,1.-((id>=148?row-16.:row)+1.-vS.y)/48.)).r;if(id>=148){float g=smoothstep(.4,.6,t);alb=mix(vC,vec3(.8),g);em=mix(vC*.9+.02,vec3(1.,.95,.84)*2.6,g);spec=.05;}else if(id>=124){alb=mix(vC,vec3(.80,.79,.74),smoothstep(.4,.6,t));spec=.12;}else if(id>=120){alb=mix(vec3(.62,.49,.05),vec3(.03),smoothstep(.4,.6,t));spec=.05;}else if(id>=116){if(t<.02)discard;em=vec3(1.,.83,.62)*(smoothstep(.55,.95,t)*5.+t*t*.35);alb=vec3(.7);}else{alb=mix(vec3(.13,.14,.14),vec3(.86),smoothstep(.4,.6,t));spec=.08;}}
  // relief: whatever the material draws dark is a little lower, so light from the side finds it
  if(vD<9.){float h=dot(alb,vec3(.33))/max(dot(vC,vec3(.33)),.03);vec3 X=dFdx(vP),Y=dFdy(vP),a=cross(Y,N),b=cross(N,X);float dt=dot(X,a);vec3 g=sign(dt)*(dFdx(h)*a+dFdy(h)*b)*((id==1||id==21)?.0045:id==22||id==12||id==19||id==24||id>=100?0.:id==25?.010:spec>.3?.0007:.0022)*smoothstep(9.,2.,vD);float m=length(g),A=abs(dt);if(m>1e-12&&A>1e-12){g*=min(1.,.75*A/m);vec3 n=normalize(A*N-g);E*=1.+clamp(n.y-N.y,-.5,.5)*.8;N=n;}}
  // the backrooms' idea of the rain: thick, silent, climbing
  if(uFl[0].w>0.){float n=n3(vP*3.2+vec3(0.,uT*.02,0.))*.55+n3(vP*8.)*.2;float d=length((vP-uFl[0].xyz)*vec3(1.,.55,1.))/uFl[0].w;if(uFl[1].w>0.)d=min(d,length((vP-uFl[1].xyz)*vec3(1.,.55,1.))/uFl[1].w);d+=n*1.0-.36;float k=smoothstep(1.,.985,d);float rim=smoothstep(.86,1.,d)*k;if(k>0.){alb=mix(alb,vec3(.20,.006,.007)*(1.-.5*rim),k);spec=mix(spec,.9,k);ro=mix(ro,.012,k);vec3 g=vec3(n3(vP*7.+vec3(uT*.05)),n3(vP*7.+31.),n3(vP*7.+71.))-.5;N=normalize(mix(N,N+g*(.35+rim*1.4),k));}}
  // the mass, coming: blood that runs ahead of it along the walls
  if(uMk>0.){float w=abs(N.y)<.6?1.:0.,S=textureLod(uMt,(vP.xz+normalize(vN).xz*.14*w)*4./512.+.5/512.,0.).r;float r1=1.-abs(n3(vP*1.5+3.)*2.-1.),r2=1.-abs(n3(vP*4.1+7.)*2.-1.);E*=mix(vec3(1.),vec3(.95,.60,.55),min(1.,S*1.3))*(1.-.38*S*S*S);float a=min(S*2.05-.30-max(0.,vP.y-uMs.y)*(w>.5?.30:.42),1.25);float h=a+r1*r1*.75+r2*r2*r2*.30+(n3(vP*13.)-.5)*.10-1.12;float k=smoothstep(0.,.05,h)*step(.02,a);alb=mix(alb,alb*vec3(.55,.20,.17),smoothstep(-.35,.02,h)*step(-.3,a)*.8);
    if(k>0.){float nr=smoothstep(.62,1.,S),th=smoothstep(.0,.5,h)*(.25+.75*nr);alb=mix(alb,mix(vec3(.46,.020,.016),vec3(.085,.005,.005),th),k);spec=mix(spec,.6,k);ro=mix(ro,.10,k);em*=mix(vec3(1.),mix(vec3(.75,.16,.12),vec3(.12,.03,.03),nr),k);vec3 q=vP*5.+vec3(0.,uT*.12*w,0.);vec3 g=vec3(n3(q),n3(q+31.),n3(q+71.))-.5;N=normalize(N+g*.30*k);}}
  float bl=0.,dd=min(uPud>.02?length(vP.xz-uLk.xy)-uPud:9.,uP2.z>.02?length(vP.xz-uP2.xy)-uP2.z:9.);if(uLk.w>0.||(dd<1.32&&N.y>.5)){vec2 r=vP.xz-uLk.xy;float d=uLk.w>0.?length(r):99.,w=uLk.w,R1=uLk.z;N=length(N)>.5?N:normalize(vN);
    E*=mix(vec3(1.),vec3(.62,.30,.26),min(1.,w)*exp(-d*d/(R1*R1*7.))); // the lamps have to shine through it
    E+=vec3(.42,.022,.015)*w*R1*R1*max(0.,N.y>-.5?.35+.65*N.y:.1)/(2.+d*d*.8);
    if(id==12)em*=mix(vec3(1.),vec3(.34,.022,.014)*(.75+.5*fbm(vP.xz*6.+uT*.03)),step(.01,w)*smoothstep(R1*1.5,R1*.9,d));
    vec3 clot=vec3(.030,.0020,.0022),thick=vec3(.105,.0045,.0045),thin=vec3(.17,.0085,.0065);
    if(N.y<-.7){ // the ceiling is not broken. It is open, like something under a dressing
      if(id!=12&&w>.005&&d<R1*2.96){float n=fbm(vP.xz*2.)-.5,e=d/R1+n*.9,k=smoothstep(1.06,.94,e)*smoothstep(0.,.12,w+.02);float v1=1.-abs(n1(vP.xz*2.6+n*2.)*2.-1.),v2=1.-abs(n1(vP.xz*6.3+9.+n*3.)*2.-1.);float vein=max(pow(v1,9.),pow(v2,8.)*.7),beat=.55+.45*sin(uT*1.15+d*1.6);
        float run=smoothstep(2.5,1.,e)*pow(v1,14.)*(1.-k);alb=mix(alb,alb*vec3(.42,.16,.13),smoothstep(1.9,1.,e)*.9);alb=mix(alb,thick,run*.95);
        float deep=smoothstep(1.,.35,e);alb=mix(alb,mix(vec3(.15,.012,.011),clot,deep)+vec3(.09,.006,.005)*vein,k);em+=k*w*vec3(.055,.0016,.001)*(vein*.9+.10)*beat;
        if(k>.004){vec3 q=vP*3.4+vec3(0.,uT*.05,0.);vec3 g=vec3(n3(q),n3(q+31.),n3(q+71.))-.5,g2=vec3(n3(q*3.1),n3(q*3.1+17.),n3(q*3.1+53.))-.5;N=normalize(N+(g*1.1+g2*.5)*k);}spec=mix(spec,.8,max(k,run));ro=mix(ro,.035,max(k,run));}}
    else if(N.y>.5){if(dd<1.32){float up=smoothstep(.22,.30,vP.y-(uYr.x+0.)),pt=fbm(vP.xz*4.3+7.),n=fbm(vP.xz*1.7)-.5,fine=n1(vP.xz*11.)-.5,e=dd+n*1.3+fine*.16;
      float film=smoothstep(.40,.52,pt+min(1.,-dd/max(max(uPud,uP2.z),.1))*.30),k=smoothstep(0.,-.05,e)*mix(1.,film,up);
      vec2 sc=vP.xz*7.,sb=floor(sc);float sh=h12(sb+5.),sr=length((sc-sb-.5-(vec2(h12(sb+1.),h12(sb+2.))-.5)*.5)*mix(vec2(1.),vec2(.55,1.5),sh*step(.5,h12(sb+4.))))+(n1(sc*2.9)-.5)*.16;float sz=.05+sh*sh*.27,spat=k>.99?0.:smoothstep(sz,sz-.05,sr)*step(.55,h12(sb+11.)+.5*smoothstep(1.1,0.,dd))*smoothstep(1.3,.2,dd);k=max(k,spat);
      if(k>0.){float dp=smoothstep(.0,.55,-e)*mix(1.,.35+.6*smoothstep(.45,.75,pt),up),cl=dp<.02?0.:smoothstep(.58,.70,fbm(vP.xz*3.1+vec2(uT*.012,-uT*.009))+fine*.10);vec3 b=mix(thin*mix(vec3(1.),min(alb*1.5,vec3(1.)),.5),thick,dp);b=mix(b,clot,cl*dp);alb=mix(alb,b,k*mix(.86,1.,dp));spec=mix(spec,.80,k);ro=mix(ro,.05+.05*cl,k);bl=k;bump*=1.-k;
        vec2 g=vec2(0.);if(w>.01&&vD<9.&&d<R1*1.6)for(int i=0;i<3;i++){vec2 c=vP.xz*(2.4+float(i));vec2 b2=floor(c);float h=h12(b2+float(i)*7.),t=fract(uT*1.1+h*9.);vec2 f=c-b2-.5-(vec2(h12(b2+3.),h12(b2+8.))-.5)*.5;float l=length(f);g+=f/max(l,.01)*sin((l-t*.5)*42.)*smoothstep(.11,.0,abs(l-t*.5))*(1.-t);}
        N=normalize(mix(N,vec3(0.,1.,0.),k*.8*(1.-up))+vec3(g.x,0.,g.y)*.20*k*dp*smoothstep(R1*1.6,R1*.5,d)*smoothstep(9.,3.,vD)+vec3(fine,0.,n1(vP.zx*11.+4.)-.5)*(.03+.25*cl)*k);}}}
    else if(id!=0&&(id<15||id>18)){if(d<R1*1.6){float a=smoothstep(.50,.62,n1(vec2(vP.x*13.+vP.z*11.,vP.y*1.3))+smoothstep(R1*1.5,R1*.6,d)*.28)*smoothstep(R1*1.6,R1*1.2,d)*step(.0001,w);alb=mix(alb,mix(thin,thick,a),a);spec=mix(spec,.5,a);ro=mix(ro,.08,a);}}
    else if(d<R1+1.6){float u=dot(vP.xz,normalize(vec2(-vN.z,vN.x)+1e-4)),top=uCeil.x+dot(uCeil.yz,vP.xz)-vP.y,near=smoothstep(1.6,.1,d-R1); // it runs down whatever it can reach, each line at its own pace
      float a=0.;for(int i=0;i<2;i++){float fq=i<1?9.:23.,c=floor(u*fq),h=h12(vec2(c,float(i)*3.+1.)),x=abs(fract(u*fq)-.5+(n1(vec2(vP.y*2.2,c))-.5)*.35),len=pow(h,1.7)*4.2*near,wd=(i<1?.30:.26)*(.55+.45*h12(vec2(c,9.)));float tip=smoothstep(len,len-.5,top);a=max(a,smoothstep(wd,wd-.12,x)*smoothstep(len+.02,len-.02,top)*step(.35,h)*mix(1.,.55,tip));}
      float foot=smoothstep(.0,.5,near)*smoothstep(.34+.3*n1(vec2(u*8.,2.)),.0,vP.y-uYr.x)*smoothstep(.45,.7,n1(vec2(u*21.,vP.y*17.))+.25);float sheet=smoothstep(.55,.68,n1(vec2(u*5.,vP.y*.5))+near*.35-.12)*near;a=max(max(a,foot),sheet*smoothstep(R1*1.25,R1*.8,d));a*=max(w,step(.0001,w)*.85);
      if(a>0.){alb=mix(alb,mix(thin,thick,smoothstep(.3,.9,a)),a);spec=mix(spec,.7,a);ro=mix(ro,.045,a);bump*=1.-a;}}}
  JE=E*.4;vec3 T=torch(vP,N,0.);E+=T;vec3 c=alb*E+em;
  if(uFp.w>0.&&uFg>-.5){vec3 l=normalize(uFp.xyz-vP),hv=normalize(l+V);float rg=id==1||id==21?.95-spec*2.:spec>0.?clamp(.24+ro*1.8,.24,.8):.62,a2=rg*rg;a2*=a2;float nh=max(dot(N,hv),0.),lh=max(dot(l,hv),.1),q=nh*nh*(a2-1.)+1.;c+=T*min(6.,a2/(q*q*4.*lh*lh*(rg+.5)))*(id==11?.5:.045+.10*spec);}
  if(spec>0.){vec3 nb=vec3(n1(vP.xz*2.3)-.5,0.,n1(vP.zx*2.3+9.)-.5)*bump;N=normalize(N+nb);float f=pow(1.-max(dot(N,V),0.),5.);float F=spec*(.085+.75*f);if(F>.004){JF=joinF(vP);vec3 R=reflect(-V,N);c=c*(1.-F)+F*min(env(vP,R,ro)*(1.-.55*bl),mix(vec3(99.),vec3(.42,.30,.29),bl))+F*(1.-bl*.6)*glint(vP,R,mix(600.,60.,min(1.,ro*4.)))*.7*shade(vP+N*.012,1);}}
  c=min(c,vec3(mix(14.,3.,smoothstep(5.,24.,vD)))); // a lamp far down a hallway is smaller than a dot: at full strength it sparkles as you walk
  float hz=1.-exp(-vD*.0045)*uIn;c=mix(c,uHz,hz);
  o=vec4(max(c,0.),1.);
}`;
// Rooms with nothing but their distance: laid down first so hidden surfaces are never coloured in, and again from the flashlight
export const depthVS = `in vec4 aM; in vec2 aS; flat out float vId; out vec2 vS; invariant gl_Position; void main(){vId=aM.x;vS=aS;vec4 e=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*e;}`;
export const depthFS =
  COMMON +
  `uniform sampler2D uSign; flat in float vId; in vec2 vS; out vec4 o; void main(){int id=int(vId+.5);if(id>=116&&id<120&&textureLod(uSign,vec2(vS.x,1.-(float(id-99)-vS.y)/48.),0.).r<.02)discard;o=vec4(1.);}`;
export const glassFS =
  COMMON +
  /* glsl */ `
in vec3 vP; in vec3 vN; in vec4 vL; flat in float vId; in vec3 vC; in vec2 vS; in float vD; out vec4 o; uniform float uAvg,uGain;
void main(){vec3 V=normalize(cameraPosition-vP);float f=pow(1.-abs(dot(normalize(vN),V)),4.);float d=smoothstep(1.32,1.34,vS.y)*smoothstep(1.46,1.44,vS.y);float dots=d*step(.5,fract(vS.x/.09));o=vec4(vec3(uAvg*uGain*.30+.003),clamp(.035+f*.5+dots*.5+(fbm(vS*4.)-.5)*.03,0.,1.));float fl=glint(vP,reflect(-V,normalize(vN)),900.);o=vec4(mix(o.rgb,vec3(5.),min(1.,fl)),max(o.a,min(1.,fl)));}`;

const AMB = `uniform vec3 uAmb[6]; vec3 amb(vec3 n){vec3 q=n*n;return q.x*uAmb[n.x>0.?0:1]+q.y*uAmb[n.y>0.?2:3]+q.z*uAmb[n.z>0.?4:5];}`;
export const doorVS = `in vec2 aS; in vec4 aM; out vec3 vN,vP,vC; out vec2 vS; out float vT; void main(){vT=aM.x;vN=mat3(modelMatrix)*normal;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vC=aM.yzw;vS=aS;gl_Position=projectionMatrix*viewMatrix*w;}`;
export const doorFS =
  COMMON +
  AMB +
  `uniform sampler2D uSign; in vec3 vN,vP,vC; in vec2 vS; in float vT; out vec4 o; void main(){vec3 N=normalize(vN);if(vT<-.5){o=vec4(vC,1.);return;}vec3 vC=vT>.5?mix(vC,vec3(.03),smoothstep(.4,.6,texture(uSign,vec2(vS.x,1.-(21.-vS.y)/48.)).r)):vC;float g=n1(vec2(vS.x*5.,vS.y*90.))*.5+n1(vec2(vS.x*30.,vS.y*3.))*.5;vec3 V=normalize(cameraPosition-vP);float f=pow(1.-max(dot(N,V),0.),5.);o=vec4(vC*(.88+.2*g)*(amb(N)+torch(vP,N*sign(dot(N,V)),0.))+amb(reflect(-V,N))*(.02+f*.25),1.);}`;
export const fleshVS = /* glsl */ `
in vec4 aW; in vec2 aC; uniform mat4 uB[24]; out vec3 vN,vP,vR; out vec2 vC;
void main(){mat4 m=uB[int(aW.x)]*aW.z+uB[int(aW.y)]*aW.w;vec4 w=m*vec4(position,1.);vN=mat3(m)*normal;vP=w.xyz;vR=position;vC=aC;gl_Position=projectionMatrix*viewMatrix*w;}`;
export const fleshFS =
  COMMON +
  AMB +
  /* glsl */ `
in vec3 vN,vP,vR; in vec2 vC; out vec4 o; uniform float uKind,uVar,uSoak,uSuit; uniform vec4 uEy[3];
void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vP);vec3 r=vR;bool cl=uKind==1.||uKind==4.||uKind==10.;
  bool hard=vC.x>1.5||uKind==12.;vec2 vD=hard?vec2(0.):vC;
  float pore=n3(r*150.),fold=n3(r*vec3(70.,26.,26.)),fold2=n3(r*vec3(24.,80.,24.)+9.),lump=n3(r*17.+3.);float near=smoothstep(7.,1.5,length(cameraPosition-vP));
  vec3 g=vec3(n3(r*58.),n3(r*58.+19.),n3(r*58.+43.))-.5;vec3 g2=vec3(fold,fold2,n3(r*vec3(30.,30.,85.)+5.))-.5;if(!hard)N=normalize(N+(g*.20+g2*.34)*(cl?.35:1.)*mix(.35,1.,near));
  float tight=clamp(-vD.y,0.,1.),crease=clamp(vD.y,0.,1.)*(uKind==1.&&r.y>1.54?.36:1.);float bl=n3(r*4.6),bl2=n3(r*9.+30.),vein=smoothstep(.045,.0,abs(n3(r*13.+lump*.6)-.5))*smoothstep(.35,.6,bl2);
  float fo=1.;vec3 a,glowing=vec3(0.);if(uKind==10.){float uv=mod(uVar,4.),lost=step(3.5,uVar)*uSoak*smoothstep(-.01,.045,r.z);float mt=floor(vC.x+.004),pa=vC.y;fo=mt>9.5?clamp((vC.x-mt)/.96,0.,1.):1.;r.y+=mt>15.5?.10:0.;float ax=abs(r.x);vec3 st=uv<.5?vec3(.56,.36,.035):uv<1.5?vec3(.55,.235,.065):uv<2.5?vec3(.40,.45,.115):vec3(.47,.46,.41);if(uSuit>3.5)st=uSuit<4.5?vec3(.42,.035,.032):uSuit<5.5?vec3(.035,.125,.38):uSuit<6.5?vec3(.18,.075,.30):uSuit<7.5?vec3(.52,.17,.27):vec3(.66,.66,.635);else if(uSuit>-.5)st=uSuit<.5?vec3(.56,.36,.035):uSuit<1.5?vec3(.55,.235,.065):uSuit<2.5?vec3(.40,.45,.115):vec3(.47,.46,.41);bool mil=uVar>7.5;if(mil){vec3 q=r*vec3(8.5,13.,8.5);float c1=n3(q+3.)+.35*(n3(q*3.1)-.5),c2=n3(q*1.35+41.)+.35*(n3(q*3.7+9.)-.5);st=vec3(.128,.134,.098);st=mix(st,vec3(.082,.090,.064),smoothstep(.52,.56,c1));st=mix(st,vec3(.160,.146,.110),smoothstep(.60,.65,c2));st=mix(st,vec3(.056,.053,.044),smoothstep(.69,.73,n3(q*1.7+80.)));} /* cloth printed to look like nothing in here */vec3 sk=uv<.5?vec3(.46,.33,.26):uv<1.5?vec3(.17,.10,.07):uv<2.5?vec3(.40,.27,.19):vec3(.27,.165,.11),hr=uv<.5?vec3(.05,.035,.025):uv<1.5?vec3(.018):uv<2.5?vec3(.13,.075,.035):vec3(.025,.02,.018);
    if(mt<9.5)a=mt<2.5?vec3(.046,.044,.041):mt<3.5?vec3(.060,.060,.058):mt<4.5?vec3(.075)*(.35+.65*step(.4,fract(length(vec2(ax-.052,r.y-1.633))*260.))):mt<5.5?vec3(.032,.031,.030):mt<6.5?vec3(.24,.235,.22):mt<7.5?vec3(.10):vec3(.01);
    else if(mt<12.5){a=st*(.84+.28*bl)*(1.-.30*smoothstep(.48,.85,bl2)*smoothstep(1.0,.30,r.y));float ink=0.,sm=0.;
      if(mt<10.5){if(r.z>0.&&r.y>.86&&r.y<1.50){float yy=r.y;sm=smoothstep(.0030,.0010,abs(r.x-.030));if(yy>.93){vec2 sn=vec2(r.x-.010,mod(yy,.085)-.0425);ink=smoothstep(.0062,.0050,length(sn));}
          vec2 q=vec2(r.x-.095,yy-1.335);float tri=max(abs(q.x)*.866+q.y*.5,-q.y)-.021;ink=max(ink,smoothstep(.0014,.0,abs(tri+.003)-.0024));ink=max(ink,smoothstep(.0010,.0,max(abs(q.x)-.0018,abs(q.y-.003)-.0072)));ink=max(ink,smoothstep(.0010,.0,length(q-vec2(0.,-.0095))-.0021));}
        sm=max(sm,smoothstep(.0028,.0010,abs(r.y-1.52+.02*r.z)));sm=max(sm,.7*smoothstep(.0024,.0010,abs(r.x))*step(r.z,0.));}
      else if(mt<11.5)ink=smoothstep(.0135,.0115,abs(pa-.165+.003*sin(r.z*50.)));
      else ink=smoothstep(.0145,.0125,abs(pa-.665+.004*sin(r.x*50.)));
      if(mil)ink=sm=0.;a*=1.-.5*sm;a=mix(a,vec3(.028,.028,.027),ink*.93);}
    else if(mt<13.5)a=vec3(.105,.098,.086)*(.82+.35*bl);else if(mt<14.5)a=vec3(.120,.110,.088)*(.80+.35*bl)*(1.-.45*smoothstep(.10,.02,r.y));else if(mt<15.5)a=vec3(.026);
    else{a=sk*(.9+.2*bl)*mix(vec3(1.),vec3(1.12,.90,.86),smoothstep(.6,.8,lump));vec2 e=vec2(ax-.0325,r.y-1.803);a*=1.-.34*smoothstep(.028,.010,length((e-vec2(-.003,.003))*vec2(.9,1.35)));
        float tp=.0056-e.x*e.x*22.,lo2=-.0048+e.x*e.x*16.,op=smoothstep(-.0004,.0006,tp-e.y)*smoothstep(-.0004,.0006,e.y-lo2)*step(abs(e.x),.0155);vec3 ey=mix(vec3(.28,.26,.24),vec3(.065,.048,.035),smoothstep(.0068,.0056,length(e)));ey=mix(ey,vec3(.004),smoothstep(.0034,.0024,length(e)));ey*=1.-.65*smoothstep(-.001,.005,e.y);a=mix(a,ey,op);a*=1.-.55*smoothstep(.0014,.0004,abs(e.y-tp))*step(abs(e.x),.016);
        float by=.0225-e.x*e.x*9.-e.x*.06,bw=.0036-.0016*smoothstep(-.012,.024,e.x);a=mix(a,hr*1.2,smoothstep(bw,bw*.35,abs(e.y-by))*smoothstep(-.021,-.014,e.x)*smoothstep(.026,.016,e.x)*(.42+.35*n1(vec2(r.x*900.,r.y*260.))));}
    if(lost>0.){float g=n3(r*7.+3.)+.35*n3(r*31.),soak=smoothstep(.62,.80,g+.10*smoothstep(1.0,1.45,r.y));vec3 raw=mix(vec3(.24,.040,.036),vec3(.055,.006,.008),n3(r*vec3(60.,16.,60.)));
      if(mt>15.5){vec2 q=vec2(ax-.0325,r.y-1.803);a=mix(a,raw*2.3+vec3(.03,.018,.014),.88);a*=mix(.03,1.,smoothstep(.008,.021,length(q*vec2(.85,1.))));a*=mix(.05,1.,smoothstep(.012,.026,length((vec2(r.x,r.y-1.722))*vec2(1.25,.55))));}
      else if(mt>9.5&&mt<12.5){a=mix(a,vec3(.050,.006,.006)*(.6+.8*n3(r*40.)),soak*lost*.94);float tear=smoothstep(.70,.74,n3(r*vec3(11.,5.,11.)+9.)+.10*soak);a=mix(a,raw*.75,tear*lost);a*=1.-.7*lost*smoothstep(.03,.0,abs(tear-.5));}
      else a=mix(a,vec3(.075,.007,.008),soak*.8*lost);}
    a*=.92+.14*n3(r*230.);
  }else if(uKind==12.){float ty=floor(vC.x+.001),vr=fract(vC.x+.001);a=ty<.5?mix(vec3(.010,.010,.011),vec3(.034,.032,.030),vr*vr):ty<1.5?vec3(.085,.080,.070)*(.6+vr*.6):mix(vec3(.13,.055,.022),vec3(.10,.016,.012),step(.5,vr));a*=.7+.5*n3(r*90.);a=mix(a,vec3(.16,.13,.085),smoothstep(.62,.85,n3(r*9.+4.))*.35*max(N.y,0.));
  }else if(uKind==4.){float aw=step(.235,abs(r.x))*step(r.y,1.2),sk=max(smoothstep(1.525,1.535,r.y),step(.25,abs(r.x))*smoothstep(.852,.844,r.y));float w=.5+.5*sin(r.x*900.)*sin(r.y*900.);
    vec3 shirt=vec3(.40,.47,.55)*(.88+.12*w)*(.86+.2*bl);a=mix(vec3(.13,.115,.095)*(.85+.3*bl),shirt,max(aw,smoothstep(1.0,1.010,r.y)));float vest=step(abs(r.x),.168+.02*step(r.y,1.36))*step(1.0,r.y)*step(r.y,1.50)*(1.-aw);a=mix(a,vec3(.03,.022,.016),(1.-aw)*step(abs(r.y-.998),.012));a=mix(a,vec3(.045,.052,.075)*(.8+.4*bl)*(1.-.35*smoothstep(.75,1.,abs(sin(r.y*62.)))),vest*step(.012+max(0.,(r.y-1.30)*.35),abs(r.x)+step(r.z,0.)));
    if(r.z>0.){float s=(1.52-r.y)*.32;float l=smoothstep(.009,.006,abs(abs(r.x)-max(0.,.075-s*.8)))*step(1.28,r.y)*step(r.y,1.52);a=mix(a,vec3(.05,.22,.42),l);float bd=step(abs(r.x),.034)*step(abs(r.y-1.235),.048);vec3 card=mix(vec3(.62),vec3(.30,.27,.25),step(length((r.xy-vec2(0.,1.245))*vec2(1.2,1.)),.02));card=mix(card,vec3(.05,.22,.42),step(1.27,r.y));a=mix(a,card,bd);}
    if(r.y<.095)a=vec3(.035,.028,.024);a=mix(a,vec3(.47,.375,.32)*(.88+.18*bl),sk);if(sk>.5&&r.y>1.56){float hr=smoothstep(.0,.010,r.y-1.668-r.z*.72+.02*fold);a=mix(a,vec3(.055,.038,.028)*(.6+.8*fold),hr);}
  }else if(uKind==1.){float hd=smoothstep(1.528,1.538,r.y),hn=step(.25,abs(r.x))*smoothstep(.782,.774,r.y),cf=step(.25,abs(r.x))*smoothstep(.800,.796,r.y);
    a=vec3(.040,.041,.047)*(.82+.4*bl)*(.90+.16*sin(r.x*700.+r.z*700.));float x=abs(r.x),op=(r.y-1.19)*.20;if(r.z>0.&&x<.25&&r.y<1.54){float in_=step(1.19,r.y)*smoothstep(op+.001,op-.001,x);a=mix(a,vec3(.40,.39,.36)*(.85+.25*bl),in_);float tie=smoothstep(.017,.015,x)*step(1.19,r.y);a=mix(a,vec3(.115,.020,.022)*(.75+.5*step(.5,fract((r.y+r.x)*42.))),tie);a*=1.-.6*smoothstep(.004,.0,abs(x-op-.002))*step(1.19,r.y);a*=1.-.7*smoothstep(.0016,.0006,abs(r.x-.006))*step(r.y,1.19)*step(.66,r.y);for(int i=0;i<3;i++)a=mix(a,vec3(.012),smoothstep(.0085,.0070,length(r.xy-vec2(.022,1.165-float(i)*.085))));}
    if(r.y<.095)a=vec3(.016);a=mix(a,vec3(.42,.41,.385),cf);a=mix(a,vec3(.43,.395,.36)*(.88+.2*bl),max(hd,hn));
  }else if(cl){float sk=max(smoothstep(1.525,1.535,r.y),step(.25,abs(r.x))*smoothstep(.905,.895,r.y));a=mix(vec3(.030,.031,.034)*(.8+.5*bl),vec3(.40,.375,.345)*(.85+.25*bl),sk);}
  else{vec3 base,deep,bone;if(uKind>6.5){float raw=smoothstep(.40,.56,n3(r*5.2+vec3(uKind*7.))+(fold-.5)*.25);base=mix(vec3(.30,.215,.185),vec3(.20,.026,.026),raw);deep=mix(vec3(.17,.075,.08),vec3(.055,.004,.007),raw);bone=mix(vec3(.38,.29,.24),vec3(.40,.20,.13),raw);}else if(uKind>5.5){base=vec3(.012,.012,.013);deep=vec3(.004);bone=vec3(.03,.03,.032);}else if(uKind>4.5){base=vec3(.055,.045,.04);deep=vec3(.018,.013,.013);bone=vec3(.15,.115,.095);float fc=smoothstep(.70,.80,r.z);base=mix(base,vec3(.30,.225,.19),fc);bone=mix(bone,vec3(.42,.33,.27),fc);}else if(uKind>2.5){base=vec3(.37,.30,.265);deep=vec3(.20,.125,.13);bone=vec3(.52,.45,.38);}else if(uKind>1.5){base=vec3(.150,.108,.098);deep=vec3(.040,.022,.026);bone=vec3(.36,.29,.235);float hand=smoothstep(1.7,2.3,length(r.xz));base=mix(base,vec3(.30,.235,.20),hand);}else{base=vec3(.105,.175,.215);deep=vec3(.050,.060,.105);bone=vec3(.21,.275,.29);base=mix(base,vec3(.25,.20,.235),smoothstep(.25,.75,uVar)*.45);}
    a=mix(base,deep,smoothstep(.42,.72,bl)*.85);a=mix(a,bone,tight*.75);a=mix(a,deep*vec3(.8,.6,.7),crease*.8);a=mix(a,mix(vec3(.11,.045,.065),deep,.4),vein*.6*(1.-tight*.5));a*=.80+.26*pore+.16*(fold-.5);a=mix(a,a*vec3(1.35,.72,.66),smoothstep(.62,.78,bl2)*.55);if(uKind>6.5){float fib=smoothstep(.35,.75,n3(r*vec3(150.,14.,150.)));a=mix(a,a*vec3(1.25,.55,.5),fib*.5);}
    if(uKind==0.){if(vC.x<1.5){float hd=smoothstep(1.24,1.32,r.y),lim=step(.20,abs(r.x))*(1.-hd);vec2 q=vec2(mix(atan(r.x,.22),r.x*4.,lim)*mix(21.,40.,hd),(r.y+r.z*mix(-.75,.55,step(r.y,.55))*(1.-lim)-r.z*hd*.4)*mix(30.,58.,hd))*mix(1.,1.35,lim);q+=(vec2(n3(r*9.),n3(r*9.+40.))-.5)*1.1;
      float bst=0.,ed=0.;vec2 fd=vec2(0.);for(int i=0;i<2;i++){float rw=floor(q.y)+float(i);vec2 f=vec2(fract(q.x+.5*mod(rw,2.))-.5,q.y-rw);float l=length(f*vec2(1.15,.80)),k=smoothstep(.80,.72,l);if(k>bst){bst=k;ed=l;fd=f;}} // overlapping, each one lying on the next
      float amt=mix(.35,1.,smoothstep(.30,.65,n3(r*6.+13.)))*mix(1.,.45,uVar);a*=mix(1.,.62+.55*smoothstep(.78,.35,ed),amt*mix(.45,1.,near));N=normalize(N+(cross(N,vec3(0.,1.,0.))*fd.x*.40-vec3(0.,(fd.y-.4)*.28,0.))*near*amt);a=mix(a,vec3(.075,.008,.010),smoothstep(.60,.74,n3(r*5.5+21.))*.55);}
      else if(vC.x<4.){a=mix(vec3(.50,.19,.235),vec3(.25,.06,.10),smoothstep(.3,.7,n3(r*21.)));a*=.78+.35*fold;}
      else if(vC.x<6.){a=mix(vec3(.50,.44,.32),vec3(.20,.10,.06),smoothstep(.45,.75,n3(r*26.)));}
      else if(vC.x<8.){float w=n3(r*vec3(34.));a=mix(vec3(.105,.125,.19),vec3(.31,.14,.225),smoothstep(.25,.7,w));a*=.75+.4*n3(r*120.);}
      else{float sl=vC.y,x=abs(sl);a=mix(vec3(.95,.72,.09),vec3(.55,.24,.02),smoothstep(.25,.85,x));a=mix(a,vec3(.006),smoothstep(.17,.11,x));a*=.8+.3*fold;glowing=a*.16;}}
    if(uKind==6.&&r.z>.25){vec2 q=vec2(r.x*1.42,r.y-1.650);float w=abs(q.x),arc=-.040+w*w*7.5+w*.10,gp=(.030+.004*sin(q.x*47.))*smoothstep(.098,.060,w),dy=q.y-arc;
      float cell=q.x*(118.-w*260.)+.18*sin(q.y*90.+q.x*31.),tooth=smoothstep(.02,.16,abs(fract(cell)-.5)*-1.+.5),up=smoothstep(.0012,.0045,abs(dy+.002*sin(cell*2.4)));float lip=smoothstep(gp,gp-.007,abs(dy));float stain=.55+.45*n3(vec3(floor(cell)*3.1,q.y*60.,1.));
      float e=0.;for(int i=0;i<2;i++){vec2 c=q-(i==0?vec2(.047,.076):vec2(-.050,.082));float d=length(c*vec2(1.,1.25));e+=smoothstep(.0125,.004,d)*1.1+.10*smoothstep(.034,.0,d);}
      glowing=vec3(.93,.92,.76)*tooth*up*lip*stain*.55+vec3(.95,.98,.92)*e*(.88+.12*sin(uT*2.3));}}
  a=mix(a,vec3(.10,.004,.006),clamp(vD.x*1.4,0.,1.));a*=mix(1.,.05,smoothstep(.45,1.,vD.x));
  float ey=0.;for(int i=0;i<3;i++)if(uEy[i].w>0.)ey=max(ey,smoothstep(uEy[i].w,uEy[i].w*.82,length(r-uEy[i].xyz)));if(ey>0.){N=normalize(mix(N,normalize(vN),ey));a=mix(a,vec3(.018,.014,.012),ey);} // wet, black, and only alive when a light finds it
  vec3 back=amb(-N);vec3 L=mix(amb(N),(amb(N)+back+amb(vec3(0.,1.,0.)))/3.,.22);float nv=max(dot(N,V),0.),f=pow(1.-nv,4.);float ao=(1.-.72*crease)*mix(.34,1.,smoothstep(.05,.72,fo));vec3 tl=torch(vP,N,.06);L+=tl;{vec3 q=uFp.xyz-vP;float d=length(q);L+=uFp.w*vec3(1.,.93,.80)*.20*smoothstep(1.0,.25,d)*(.45+.55*dot(N,q/max(d,.01)));} /* face to face, the edge of the lamp still catches it */
  vec3 c=a*L*ao;if(!cl)c+=a*(uKind==0.?vec3(1.,.55,.6)*(vC.x>6.&&vC.x<8.?5.:1.+2.5*uVar):vec3(1.,.28,.2))*back*(.10+.35*tight)*ao; // light carried through thin skin
  vec3 Rf=reflect(-V,N);float gl=glint(vP,Rf,ey>.5?260.:34.);float wet=uKind==12.?.34:hard?(vC.x>10.&&vC.x<13.?.26:vC.x>13.?.40:.55):cl?.0:(uKind>6.5?1.5:uKind>5.5?.25:uKind>4.5?.35:uKind>2.5?.45:uKind>1.5?1.:.75)*smoothstep(.28,.66,n3(r*7.+70.)+crease*.25);float rough=(uKind==10.&&uVar>3.5&&r.z>0.?.35:1.)*(.55+.45*pore);
  c+=amb(Rf)*((cl?.01:.035)+f*(cl?.08:.30))*(1.-vD.x)*ao+amb(vec3(0.,1.,0.))*wet*rough*(pow(max(Rf.y,0.),22.)*.95+pow(max(Rf.y,0.),5.)*.10)*ao+tl*gl*(wet*.42+ey*1.5)+glowing;float al=1.;if(uKind==10.&&vC.x>7.5&&vC.x<9.){float hi=smoothstep(.70,.98,Rf.y);al=clamp(.07+f*.9+.22*hi+dot(tl,vec3(.3))*gl*.6,0.,.85);c=amb(Rf)*.40+tl*gl*.8+amb(vec3(0.,1.,0.))*.22*hi;if(uVar>3.5){float sm=smoothstep(.52,.66,n3(r*31.)+.12*n3(r*120.))*uSoak,ck=uSoak*smoothstep(.030,.0,abs(n3(r*vec3(44.,44.,44.)+5.)-.5));c=mix(c,vec3(.10,.007,.009)*L,sm);al=max(al,sm*.95);c+=L*.10*ck;al=max(al,ck*.5);}}o=vec4(c,al);}`;
export const rainVS = /* glsl */ `
in vec4 aR; uniform float uFt; uniform vec4 uLk,uFig; uniform vec2 uY; out float vA; flat out float vK; out vec2 vU; out float vH;
// most of it is thin. Some comes down in ropes, some in lumps, and all of it lands
// rain running down a person: head, body, two arms, two legs
vec3 body(vec4 h,out float hd){float u=h.x,k=1.-fract(uFt*(.16+.2*h.y)+h.z),a=h.w*6.2832;vec3 T,B;vec2 r;hd=0.;if(u<.17){T=vec3(0,1.80,.03);B=vec3(0,1.53,.05);r=vec2(.095,.115)*sqrt(max(0.,1.-pow(k*2.-1.,2.)*.85));}else if(u<.50){T=vec3(0,1.50,0);B=vec3(0,.88,0);r=mix(vec2(.155,.10),vec2(.215,.115),smoothstep(.1,.85,k))*(1.-.65*smoothstep(.88,1.,k));}else if(u<.76){float s=u<.63?1.:-1.;T=vec3(s*.225,1.42,0);B=vec3(s*.27,.70,.03);r=vec2(mix(.032,.052,k));}else{float s=u<.88?1.:-1.;T=vec3(s*.095,.90,0);B=vec3(s*.115,.0,0);r=vec2(mix(.048,.088,k));}vec3 p=mix(B,T,k);p.xz+=vec2(cos(a),sin(a))*r;float c=cos(uFig.z),s=sin(uFig.z);return vec3(uFig.x+p.x*c+p.z*s,p.y,uFig.y-p.x*s+p.z*c);}
void main(){float q=fract(aR.w*37.7),K=q<.60?0.:q<.74?1.:q<.82?2.:q<.992?3.:4.;float r=sqrt(aR.x)*uLk.z*.96,a=aR.y*6.2832,h=uY.y-uY.x;vec3 p=vec3(uLk.x+cos(a)*r,0.,uLk.y+sin(a)*r);vec3 s=normalize(cross(vec3(0,1,0),cameraPosition-vec3(p.x,cameraPosition.y,p.z)));float wd=.0036,ln=.30,sp=7.5+aR.w*2.5;
if(K==1.){wd=.0075;ln=.85+aR.x*.7;sp=4.6+aR.w*1.5;}else if(K==2.){wd=.006+.006*aR.z*aR.z;ln=.035+.05*aR.z;sp=5.5+aR.w*2.;}
if(K<3.){float t=uFt*sp+aR.z*h*7.;p.y=uY.y-mod(t,h+ln);if(K==1.)p+=s*sin(position.y*7.+aR.z*30.+uFt*3.)*.012;p+=s*position.x*wd+vec3(0.,(position.y+.5)*ln,0.);p.y=clamp(p.y,uY.x,uY.y);}
else if(K==3.){float n=uFt*(2.1+aR.z)+aR.x*17.,t=fract(n),c=floor(n);vec2 j=fract(sin(vec2(c*12.9+aR.y*78.,c*4.1+aR.z*37.))*437.5);float b=j.x*6.2832,rr=sqrt(j.y)*uLk.z*.95;p=vec3(uLk.x+cos(b)*rr,uY.x,uLk.y+sin(b)*rr);float d2=t*(.10+.22*aR.z);p.xz+=vec2(cos(a),sin(a))*d2;p.y+=(t*1.5-t*t*1.6)*(.12+.20*aR.w)+.004;p+=(s*position.x*.5+vec3(0,1,0)*position.y)*(.010+.012*aR.z);}
else{p.y=mix(uY.x,uY.y,aR.z);p+=s*position.x*.55+vec3(0.,position.y*1.7,0.);p.x+=sin(uFt*.21+a)*.15;}
if(uFig.w>0.&&K<4.&&fract(aR.x*53.7)<uFig.w*.55){float hd;vec3 b=body(fract(aR.yzxw*vec4(91.3,57.1,33.9,71.7)),hd);p=b+vec3(0,uY.x,0)+s*position.x*.0062+vec3(0.,(position.y+.5)*.085,0.);K=1.;}
vK=K;vU=position.xy;vH=(p.y-uY.x)/h;vA=step(aR.w*.999,uLk.w);gl_Position=vA<.5?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.);}`;
export const rainFS = `precision highp float; in float vA; flat in float vK; in vec2 vU; in float vH; out vec4 o; uniform float uLit; void main(){if(vA<.5)discard;float x=vU.x,y=vU.y*2.,e;if(vK>3.5){e=exp(-3.5*(x*x+y*y))-.03;if(e<.0)discard;o=vec4(vec3(.11,.006,.005)*(.25+uLit*1.6),e*.32);return;}
if(vK>1.5)e=smoothstep(1.,.75,length(vec2(x,y)));else if(vK>.5)e=smoothstep(1.,.7,abs(x)/(.45+.55*abs(sin(y*4.+1.))))*smoothstep(1.,.8,abs(y));else e=(1.-abs(x))*smoothstep(-1.,1.,y);if(e<.01)discard;float hi=smoothstep(.35,.0,abs(x+.35))*(vK>.5?1.:.4);o=vec4(vec3(.17,.006,.005)*(.22+uLit*1.7)+vec3(.55,.30,.27)*hi*uLit*.55,e*(vK>.5?.94:.70));}`;

export const eyeVS = `in vec4 aE; in vec3 aC; uniform float uPx; out vec4 vE; out vec2 vK; void main(){vK.x=aE.z;vec4 e=viewMatrix*vec4(position,1.);float d=max(.1,-e.z);e.xyz*=1.-min(.05,d*.3)/d;gl_Position=projectionMatrix*e;gl_PointSize=clamp(aE.x*uPx*4.5/d,uPx*.0065,uPx*.12);vK.y=smoothstep(7.,16.,gl_PointSize);vE=vec4(aC,aE.y);if(aE.y<=.001)gl_Position=vec4(2.,2.,2.,1.);}`;
export const eyeFS = `precision highp float; in vec4 vE; in vec2 vK; out vec4 o; void main(){vec2 q=gl_PointCoord*2.-1.;float r=length(q),k=smoothstep(.40,.24,r),h=.22,w=1.;
  if(vK.x>2.5){k=smoothstep(.24,.10,r)*1.5;h=.34;} /* rain: a hot pinprick in a red haze */
  else if(vK.x>1.5){w=smoothstep(.10,.19,r);h=.16;} /* a wide pupil with light only round the edge of it */
  else if(vK.x>.5){k=smoothstep(.44,.28,length(q*vec2(1.,1.25)));w=smoothstep(.02,.09,abs(q.x)+max(0.,abs(q.y)-.26)*.6);} /* a slit */
  k=k*mix(1.,w,vK.y*.9)+pow(max(0.,1.-r),3.)*h;if(k<.004)discard;o=vec4(vE.rgb*k*vE.a,1.);}`; // eyeshine
export const trailVS = /* glsl */ `
in vec4 aT; in vec4 aU; in vec2 aG; uniform float uT; out vec2 vU; out vec3 vI,vP; void main(){float c=cos(aT.w),s=sin(aT.w);vec2 q=position.xy*(aU.w>2.5?vec2(aU.x*(.22+.78*smoothstep(0.,11.,uT-aU.y))):aU.w>1.5?vec2(aU.x*.6,aU.x):aU.w>.5?vec2(.022):vec2(.03+.025*fract(aU.y*7.),aU.x));vec3 p=aT.xyz+vec3(q.x*c+q.y*s,.0,-q.x*s+q.y*c);p.y+=dot(p.xz-aT.xz,aG);vP=p;vU=position.xy;vI=vec3(aU.z,smoothstep(0.,.4,uT-aU.y)*aU.x,aU.w);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
export const trailFS =
  COMMON +
  `in vec2 vU; in vec3 vI,vP; out vec4 o; void main(){float lt=vI.x+torch(vP,vec3(0.,1.,0.),.1).g;if(vI.z>1.5){bool gr=vI.z>3.5;float kd=gr?vI.z-2.:vI.z;float q=kd>2.5?1.:.35,e=length(vU)+((n1(vP.xz*7.)-.5)*.62+(n1(vP.xz*23.)-.5)*.22)*q,a=smoothstep(.70,.64,e);if(a<.01)discard;vec3 V=normalize(cameraPosition-vP),c=gr?mix(vec3(.20,.25,.075),vec3(.115,.155,.045),smoothstep(.66,.30,e)*q)*(.8+.5*n1(vP.xz*31.)):mix(vec3(.17,.010,.009),vec3(.075,.004,.005),smoothstep(.66,.30,e)*q);float f=pow(1.-max(V.y,0.),4.);o=vec4((c+vec3(.02+.30*f)*smoothstep(.70,.5,e))*lt,a*.97);return;}float e=length(vU*vec2(1.,vI.z>.5?1.:.55))+(n1(vU*3.+vI.x*90.)-.5)*.7;float a=smoothstep(1.,.75,e)*step(.001,vI.y);if(a<.01)discard;o=vec4(vec3(.055,.006,.007)*lt+vec3(.03)*smoothstep(.45,.2,length(vU-vec2(.3,.2)))*lt,a*.93);}`;

export const quadVS = `out vec2 v; void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`;
export const downFS = `precision highp float; in vec2 v; out vec4 o; uniform sampler2D t; uniform vec2 px; uniform float th; void main(){vec3 c=vec3(0.);float w=0.;for(int i=0;i<4;i++){vec2 d=vec2(i&1,i>>1)*2.-1.;vec3 q=min(texture(t,v+d*px).rgb,vec3(14.));float k=th>0.?1./(1.+.35*max(q.r,max(q.g,q.b))):1.;c+=q*k;w+=k;}c/=w;float l=max(c.r,max(c.g,c.b));o=vec4(c*(th>0.?max(0.,l-th)/max(l,1e-4):1.),1.);}`;
export const upFS = `precision highp float; in vec2 v; out vec4 o; uniform sampler2D t,b; uniform vec2 px; void main(){vec3 c=texture(t,v).rgb*4.;for(int i=0;i<4;i++){vec2 d=vec2(i&1,i>>1)*2.-1.;c+=texture(t,v+d*px).rgb*2.;}c+=texture(t,v+vec2(px.x*2.,0)).rgb+texture(t,v-vec2(px.x*2.,0)).rgb+texture(t,v+vec2(0,px.y*2.)).rgb+texture(t,v-vec2(0,px.y*2.)).rgb;o=vec4(c/16.*.8+texture(b,v).rgb,1.);}`;
export const aoFS =
  COMMON +
  /* glsl */ `
in vec2 v; out vec4 o; uniform sampler2D d; uniform vec4 uPr; uniform vec2 px; uniform mat4 uCw;
vec3 P(vec2 u){vec2 S=vec2(textureSize(d,0));u=(clamp(floor(u*S),vec2(0.),S-1.)+.5)/S;float z=texture(d,u).r*2.-1.;float e=uPr.w/(z+uPr.z);return vec3((u*2.-1.)*uPr.xy*e,-e);}
void main(){vec3 p=P(v);vec3 a=P(v+vec2(px.x,0.))-p,a2=p-P(v-vec2(px.x,0.)),b=P(v+vec2(0.,px.y))-p,b2=p-P(v-vec2(0.,px.y));if(v.x+px.x>1.||(v.x-px.x>0.&&abs(a2.z)<abs(a.z)))a=a2;if(v.y+px.y>1.||(v.y-px.y>0.&&abs(b2.z)<abs(b.z)))b=b2;vec3 n=normalize(cross(a,b));
 float R=.55,r=min(R/(-p.z*uPr.y),.22),s=0.,ph=mod(mod(gl_FragCoord.x,4.)*4.+mod(gl_FragCoord.y,4.)*9.+.5,16.)*.3927;for(int i=0;i<10;i++){float k=(float(i)+.6)/10.,t=float(i)*2.4+ph;vec2 w=v+vec2(cos(t)*uPr.y/uPr.x,sin(t))*r*k*.5;if(w!=clamp(w,0.,1.))continue;vec3 q=P(w)-p;float l=dot(q,q);s+=max(0.,dot(q,n)-.012-.004*-p.z)/(l+.012)*smoothstep(R*R,0.,l);}
 float hz=0.;if(uFp.w>0.){vec3 C=uCw[3].xyz,w=(uCw*vec4(p,1.)).xyz-C;float L=length(w);w/=L;L=min(L,13.);const int M=16;float j=fract(ph*.1592+.5/16.);for(int i=0;i<M;i++){float a=(float(i)+j)/float(M),t=L*a*a,dt=2.*a*L/float(M);vec3 q=C+w*t,l=q-uFp.xyz;float e=length(l),c=dot(l/e,uFd);if(c<.88)continue;float m=.35+1.3*n3(q*1.7+vec3(uT*.05,-uT*.03,uT*.02));hz+=coneF(c)*shade(q,1)*m*dt/(1.6+.22*e*e)*smoothstep(.15,1.2,e)*(uFg<-.5?.6:1.);}hz*=uFp.w;}
 o=vec4(clamp(1.-s*.105,.4,1.),-p.z,min(hz,4.),1.);}`;
// the corner shading and the beam come out speckled: this smooths them at the size they were made, so the finish has only to enlarge them
export const calmFS = `precision highp float; in vec2 v; out vec4 o; uniform sampler2D t; uniform vec2 px; void main(){vec2 c=textureLod(t,v,0.).rg;float w=.001,q=c.r*.001,b=0.;for(int i=0;i<16;i++){vec3 g=textureLod(t,v+vec2(float(i&3)-1.5,float(i>>2)-1.5)*px,0.).rgb;b+=g.b;float k=smoothstep(.12*(1.+c.g*.06),.0,abs(g.g-c.g));q+=g.r*k;w+=k;}o=vec4(q/w,c.g,b/16.,1.);}`;
export const finalFS =
  COMMON +
  /* glsl */ `
in vec2 v; out vec4 o; uniform sampler2D t,b,b0; uniform sampler2D ao; uniform vec2 aopx; uniform float uTear,uExp,uHurt,uStain,uFade,uAsp,uGrab; uniform vec4 uSk,uSkA; uniform vec3 uDz; uniform vec4 uCv;
vec3 tm(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
uniform vec2 uAA; // one dot
float lu(vec3 c){float y=dot(c,vec3(.3,.59,.11))*uExp;return sqrt(y/(1.+y));}
vec3 tx(vec2 u){return texture(t,u).rgb;}
vec3 soft(vec2 u){vec3 m=tx(u);float M=lu(m),a=lu(tx(u+vec2(-1.,-1.)*uAA*.5)),b=lu(tx(u+vec2(1.,-1.)*uAA*.5)),c=lu(tx(u+vec2(-1.,1.)*uAA*.5)),d=lu(tx(u+uAA*.5)),lo=min(M,min(min(a,b),min(c,d))),hi=max(M,max(max(a,b),max(c,d)));
  if(hi-lo<max(.02,hi*.09))return m;vec2 g=vec2(-((a+b)-(c+d)),(a+c)-(b+d));g=clamp(g/(min(abs(g.x),abs(g.y))+max((a+b+c+d)*.03,.008)),-8.,8.)*uAA;
  vec3 p=.5*(tx(u-g/6.)+tx(u+g/6.)),q=p*.5+.25*(tx(u-g*.5)+tx(u+g*.5));float y=lu(q);return y<lo||y>hi?p:q;}
vec3 grade(vec3 c){float l=dot(c,vec3(.3,.59,.11));c=mix(c,c*vec3(.90,1.02,.97),1.-smoothstep(.0,.55,l));return mix(c,c*vec3(1.02,1.,.94),smoothstep(.4,1.,l));}
void main(){vec2 c=v-.5;float r=length(c*vec2(uAsp,1.)/max(uAsp,1.)*1.5);vec2 u=v;
  // through the camera: its lens bends the edges, your hands are not still, and now and then the tape slips
  float ck=uCv.x,slip=0.;if(ck>0.){vec2 q=c*(1.-.045*ck+.07*ck*dot(c,c));q+=(vec2(n1(vec2(uT*1.3,2.)),n1(vec2(uT*1.1,8.)))-.5)*.011*ck+(vec2(n1(vec2(uT*6.1,4.)),n1(vec2(uT*5.3,6.)))-.5)*.0022*ck*sqrt(uCv.z);u=q+.5;
    float ep=floor(uT*.4),y0=fract(h12(vec2(ep,3.))+uT*.23);slip=step(.90,h12(vec2(ep,7.)))*exp(-pow((v.y-y0)*60.,2.))*ck;u.x+=(n1(vec2(v.y*210.,floor(uT*30.)))-.5)*(.0011*ck+.009*slip);u=clamp(u,.001,.999);}
  if(uTear>.01){float ln=floor(v.y*34.),tt=floor(uT*17.);if(h12(vec2(ln,tt))<uTear*.34)u.x+=(h12(vec2(ln*3.,tt+9.))-.5)*.11*uTear;if(h12(vec2(tt,4.))<uTear*.35)u.y+=.02*uTear;u=clamp(u,0.,1.);}
  float h=max(uHurt,uGrab);if(h>.001)u+=c*h*.05*sin(uT*31.+r*18.)*r+vec2(n1(vec2(uT*90.,v.y*30.))-.5,0.)*h*.006;
  if(uDz.x>.001){float d=uDz.x;u+=vec2(sin(uT*2.3)+.5*sin(uT*3.9+1.),cos(uT*1.9)*.8)*.016*d+c*.05*d*sin(uT*1.6);u=clamp(u,0.,1.);} // too close to it: the room will not hold still
  // a scream you can see: shells of squeezed air, one to a beat, and everything behind them bent
  float sl=0.,sd=0.;if(uSk.w>0.){vec2 q=(v-uSk.xy)*vec2(uAsp,1.);float R=length(q)/uSk.z,T=uSkA.y,push=0.;vec2 dr=q/max(length(q),1e-4);float dep=texture(ao,v).g,n0=n1(dr*3.1+7.),P=floor(T/uSkA.w);
    for(int i=0;i<6;i++){float b=(P-float(i))*uSkA.w;if(b<0.||b>uSkA.z-.05)continue;float a=T-b,rr=.30+a*5.6,w=.17+a*.42,lf=exp(-a*1.55)*smoothstep(0.,.05,a),x=(R-rr)/w,g=exp(-x*x),st=n1(vec2(R*(26.-min(a*9.,16.))-T*13.,n1(dr*1.7+b*3.)*5.+b*7.)),k=(.30+.95*n1(dr*(2.6+float(i))+b*9.+T*3.))*(.35+1.1*st);push+=x*g*lf*2.;sl+=(g*1.05+.5*exp(-x*x*9.))*k*lf;float y=(R-rr+w*1.05)/(w*.55);sd+=exp(-y*y)*lf*1.25*smoothstep(.42,.72,n1(dr*1.5+b*5.+T*2.));}
    if(T<uSkA.z){float be=exp(-fract(T/uSkA.w)*2.2),x=(R-.98-.10*be)/.20,st=n1(vec2(R*31.-T*17.,dot(dr,vec2(2.,3.))*1.6+T*2.));sl+=exp(-x*x)*(.35+.9*be)*(.3+1.1*st);float y=(R-.80-.08*be)/.075;sd+=exp(-y*y)*1.3*smoothstep(.40,.62,n1(dr*1.4+vec2(T*2.3,-T*1.7)));} // held round the body the whole time, with holes in it
    float m=smoothstep(uSkA.x-R*.7-1.6,uSkA.x-R*.7-.7,dep);push*=m;sl*=m;sd*=m;u=clamp(u-dr*vec2(1./uAsp,1.)*push*min(.055,.16*uSk.z),0.,1.);}
  vec3 s;if(h>.01){s=vec3(texture(t,u+c*h*.022).r,texture(t,u).g,texture(t,u-c*h*.022).b);}else s=uAA.x>0.?soft(u):texture(t,u).rgb;if(uDz.x>.001){float d=uDz.x;vec2 q=vec2(.055*sin(uT*1.3+.6),.020*cos(uT*1.7))*d;vec3 m=vec3(0.);for(int i=0;i<5;i++){float k=(float(i)-2.)*.0055*d;m+=texture(t,clamp(u+q+vec2(k,k*.4),0.,1.)).rgb+texture(t,clamp(u-q+vec2(-k*.4,k),0.,1.)).rgb;}s=mix(s,m*.1,min(1.,d*1.4));}
  if(ck>0.){
    if(uCv.y>.01){vec3 m=s;float R=uCv.y*.017*ck,w=1.;for(int i=0;i<14;i++){float f=sqrt((float(i)+.5)/14.),a=float(i)*2.39996+h12(gl_FragCoord.xy)*.9;vec3 q=texture(t,clamp(u+vec2(cos(a)/uAsp,sin(a))*f*R,0.,1.)).rgb;m+=q;w+=1.;}s=m/w;}
    // the tape keeps far less of the colour than of the light and dark, and puts a hard edge round things to make up for it
    vec3 m=vec3(0.);for(int i=0;i<4;i++)m+=texture(t,clamp(u+vec2((float(i)-2.2)*.0021,0.),0.,1.)).rgb*.25;vec3 W=vec3(.3,.59,.11);float a=dot(s,W),b1=dot(m,W);vec3 q=m*min(a/max(b1,1e-4),3.)*(1.+.55*(1.-uCv.y)*clamp((a-b1)/(a+b1+.01),-.5,.6));s=mix(s,q,ck*.85);}
  {vec3 c0=texture(ao,u).rgb;vec2 a0=u/aopx-.5,af=fract(a0);ivec2 A=ivec2(floor(a0)),Z=textureSize(ao,0)-1;vec2 g0=texelFetch(ao,clamp(A,ivec2(0),Z),0).rg,g1=texelFetch(ao,clamp(A+ivec2(1,0),ivec2(0),Z),0).rg,g2=texelFetch(ao,clamp(A+ivec2(0,1),ivec2(0),Z),0).rg,g3=texelFetch(ao,clamp(A+1,ivec2(0),Z),0).rg;vec4 K=smoothstep(.12*(1.+c0.g*.06),.0,abs(vec4(g0.y,g1.y,g2.y,g3.y)-c0.g))*vec4((1.-af.x)*(1.-af.y),af.x*(1.-af.y),(1.-af.x)*af.y,af.x*af.y);float w=.001+dot(K,vec4(1.)),q=c0.r*.001+dot(K,vec4(g0.x,g1.x,g2.x,g3.x));q/=w;q*=mix(q,1.,smoothstep(.02,.5,max(s.r,max(s.g,s.b))*uExp));float lm=max(s.r,max(s.g,s.b));s*=mix(q,1.,smoothstep(1.4,3.,lm));s+=vec3(1.,.95,.86)*c0.b*.060;}
  s+=(texture(b,u).rgb*.8+texture(b0,u).rgb)*.13; /* the last step up in size is done here, by the card */s*=uExp;s*=1.-.30*smoothstep(.35,1.05,r);
  {float y=dot(s,vec3(.3,.59,.11));s*=1.+.6*smoothstep(.006,.045,y)*(1.-smoothstep(.07,.34,y));} // dim is not dark: a hallway with a little light in it has to show it. Real darkness is left alone
  {float y=dot(s,vec3(.3,.59,.11)),k=(y+.012)/(y+.046);s*=mix(k,1.,smoothstep(.05,.45,y));s=mix(mix(vec3(y*k),s,.72)*vec3(.88,.98,1.10),s,smoothstep(.0,.16,y));}s=tm(s*.80);s=mix(s,s*s*(3.-2.*s),.22);s=grade(s);s=pow(s,vec3(1./2.2));float l=dot(s,vec3(.3,.59,.11));s=mix(vec3(l),s,.93);
  float e=max(h,uStain*.42),vn=e>0.?fbm(v*vec2(uAsp,1.)*26.+3.):0.;float k=smoothstep(1.15-e*.95,1.5-e*.7,r+vn*.55);s=mix(s,vec3(.11,.0,.004)*(1.-uGrab*.6),k*min(1.,e*2.2)*.93);
  s*=1.-min(.96,sd);s=mix(s,vec3(.86,.77,.72),min(.80,sl*.62));
  if(uDz.x>.001){float gy=dot(s,vec3(.3,.59,.11));s=mix(s,vec3(gy)*vec3(1.05,1.02,.95),uDz.x*.55);s=mix(s,vec3(.97,.95,.90),clamp(uDz.y*1.15,0.,1.));}
  if(ck>0.){float y=dot(s,vec3(.3,.59,.11));vec3 q=mix(vec3(y),s,.80)*vec3(1.,1.015,.955);q=(q-.5)*1.10+.5;q=mix(q,vec3(.93,.95,.92),smoothstep(.72,1.,y)*.6);q=q*.945+vec3(.030,.034,.038);
    float dk=1.-smoothstep(.0,.55,y),gz=.72+.14*log2(max(1.,uCv.z));vec2 fr=fract(uT*vec2(7.3,3.1))*vec2(371.,193.);q+=(h12(floor(gl_FragCoord.xy*.5)+fr)-.5)*(.045+.075*dk)*gz;vec2 cg=floor(gl_FragCoord.xy*vec2(.16,.34));q+=(vec3(h12(cg+fr),h12(cg+fr+17.),h12(cg+fr+43.))-.5)*(.020+.045*dk)*gz;
    q*=1.-.05*sin(v.y*1696.);q+=slip*(step(.95,h12(vec2(floor(gl_FragCoord.x*.07),floor(gl_FragCoord.y*.5))+fr))*.13+.015);q*=1.-.30*smoothstep(.35,1.,r);s=mix(s,q,ck);}
  s+=(h12(gl_FragCoord.xy+fract(uT)*vec2(91.,57.))-.5)*(.018+.022*(1.-l));o=vec4(s*uFade,1.);}`;

export const gateVS = `out vec2 v; out vec3 vP; void main(){v=uv;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
// the way through, from either side: nothing in it but light. uO: how far open. It parts from the middle, and it closes like an eye
export const gateFS =
  COMMON +
  /* glsl */ `in vec2 v; in vec3 vP; out vec4 o; uniform float uO; uniform vec4 uGt;
void main(){vec2 q=(v-.5)*2.;vec3 d=normalize(vP-cameraPosition);float az=dot(d.xz,uGt.zw);float wob=(n1(vec2(v.y*46.,uT*14.))-.5)*.16+(n1(vec2(v.y*150.,uT*40.))-.5)*.06;float hw=uO*(1.+.25*(1.-uO)),tall=smoothstep(0.,.16,uO);float e=hw*sqrt(max(0.,1.-pow(abs(q.y)/max(.02,tall),6.)))+wob*(1.-uO*.75)-abs(q.x);
  if(e<0.||abs(q.y)>tall)discard;float w=.50+.42*exp(-dot(q,q)*.7)+.12*fbm(vec2(az*3.+uT*.05,v.y*3.-uT*.11)*2.)+.06*(n1(vec2(v.y*90.,uT*11.))-.5);vec3 c=mix(vec3(.62,.80,.90),vec3(1.,1.02,1.),w)*w;
  float rim=smoothstep(.10+.1*(1.-uO),.0,e);c+=vec3(.75,.95,1.)*rim*(1.1+1.6*(1.-uO));o=vec4(c*1.7,1.);}`;
export const flashFS =
  COMMON +
  `in vec2 v; in vec3 vP; out vec4 o; void main(){vec2 q=(v-.5)*2.;float r=length(q),a=atan(q.y,q.x);float k=smoothstep(1.,0.,r/(.35+.65*pow(abs(cos(a*2.5)),6.)));o=vec4(mix(vec3(5.,2.4,.7),vec3(9.,8.,6.),k)*k*k,k);}`;
export const fanVS = `in vec2 aS; in vec3 aL; out vec2 v; out vec3 vP,vN,vL; flat out vec2 vS; void main(){v=position.xy/.21;vL=aL;vS=aS;vec4 w=instanceMatrix*vec4(position,1.);vP=w.xyz;vN=mat3(instanceMatrix)*vec3(0.,0.,1.);gl_Position=projectionMatrix*viewMatrix*w;}`;
export const fanFS =
  COMMON +
  `in vec2 v; in vec3 vP,vN,vL; flat in vec2 vS; out vec4 o; void main(){float r=length(v);if(r>.99)discard;float b=atan(v.y,v.x)+vS.x+r*.55,w=fract(b*.63662)-.5; // four of them
  float s=smoothstep(.12,.75,vS.y),e=fwidth(r)*2.+.02,k=smoothstep(.36+e,.36-e,abs(w)*(1.+.25*r)),sm=.42+.10*cos(b*4.);float a=mix(k*.96,sm,s)*smoothstep(.99,.95,r);float hub=smoothstep(.25,.22,r);a=max(a,hub);
  vec3 N=normalize(vN),V=normalize(cameraPosition-vP);if(dot(N,V)<0.)N=-N;vec3 c=mix(vec3(.40,.44,.45)*(1.-.35*(1.-s)*(w+.5)),vec3(.55),hub);o=vec4(c*(vL+torch(vP,N,.25)),a);}`;
export const dotFS =
  COMMON +
  `in vec2 v; in vec3 vP; out vec4 o; uniform float uOn; void main(){o=vec4(mix(vec3(.012,.006,.006),vec3(2.2,.34,.10),uOn),1.);}`; // a small square light
export const tagFS =
  COMMON +
  `in vec2 v; in vec3 vP; out vec4 o; uniform sampler2D t; void main(){vec3 c=texture(t,v).rgb;o=vec4(c*c*.62,1.);}`; // painted, not lit from behind
export const boardFS =
  COMMON +
  `in vec2 v; in vec3 vP; out vec4 o; uniform sampler2D t; void main(){vec3 c=texture(t,v).rgb;c*=c;c*=.90+.10*sin(v.y*900.);o=vec4(c*1.25+vec3(.010,.013,.012),1.);}`;

export const castVS = `void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
export const castFS = `precision mediump float; out vec4 o; void main(){o=vec4(1.);}`;
// dust. It is everywhere; you only ever see it in the beam
export const moteVS =
  COMMON.replace('precision highp sampler2D;', 'precision highp sampler2D;').replace(/float shade[^\n]*\n/, m =>
    m.replace('gl_FragCoord.xy', 'p.xz'),
  ) +
  `uniform float uPx; out float vB; void main(){vec3 dr=vec3(sin(uT*.21+position.y*40.),-.35+.5*sin(uT*.13+position.x*50.),cos(uT*.17+position.z*45.))*.09;vec3 p=cameraPosition+mod(position*5.+dr+vec3(uT*.012,-uT*.010,0.)-cameraPosition,5.)-2.5;vec4 e=viewMatrix*vec4(p,1.);vec3 l=p-uFp.xyz;float d=length(l),k=0.;if(uFp.w>0.&&uFg>-.5&&e.z<-.15)k=cone(dot(l/d,uFd))*shade(p,1)/(.35+.5*d*d);float z=max(.15,-e.z);vB=k*smoothstep(.15,.5,z)*(.4+.6*fract(position.x*91.));gl_PointSize=clamp(uPx*.0022/z*(.6+fract(position.z*77.)),1.,uPx*.006);gl_Position=vB>.004?projectionMatrix*e:vec4(2.,2.,2.,1.);}`;
export const moteFS = `precision highp float; in float vB; out vec4 o; void main(){float r=length(gl_PointCoord*2.-1.);o=vec4(vec3(1.,.95,.85)*vB*.55*smoothstep(1.,.2,r),1.);}`;

// ---- the mass. iX: the middle of a square, and which of its sides are walls; iE how deep in it each corner is; iY, iT the floor and the height there
export const massVS =
  COMMON.slice(0, COMMON.indexOf('uniform vec4 uFp')) +
  /* glsl */ `
in vec4 iX,iE,iY,iT; uniform vec4 uPc;
out vec3 vP; out vec3 vN; out vec4 vL; flat out float vId; out vec3 vC; out vec2 vS; out float vD;
float ns(vec3 p){vec2 i=floor(p.xz-.5),f=fract(p.xz-.5);p.xz=i+.5+f*f*f*(f*(f*6.-15.)+10.);return n3(p);}
float cn(vec4 v,vec2 q){return mix(mix(v.x,v.y,q.x),mix(v.z,v.w,q.x),q.y);}
vec3 flesh(vec2 p){vec2 q=clamp((p-iX.xy)*4.+.5,0.,1.);float e=cn(iE,q),y=cn(iY,q),t=cn(iT,q);
  float n=ns(vec3(p.x*.62,uT*.09,p.y*.62)),m=ns(vec3(p.x*1.7+9.,uT*.15,p.y*1.7)),b=ns(vec3(p.x*1.15+31.,uT*.05,p.y*1.15));
  e=max(0.,e-.03-.09*m);e*=.62+.76*n+.30*(m-.5);float k=1.-min(1.,e/1.7),h=t*sqrt(max(0.,1.-k*k))*(.12+.88*smoothstep(0.,.42,e));
  h*=1.-smoothstep(.35,1.,h/max(t,.1))*(.03+.34*(1.-n)*(1.-n)+.16*b*b*b+.10*(m-.5)); // hanging, heaving, never flat under a ceiling
  float u=smoothstep(.0,.7,h);vec3 w=vec3(p.x*.9,h*1.15-uT*.05,p.y*.9);vec2 o=(vec2(ns(w+vec3(3.,0.,11.)),ns(w+vec3(41.,0.,7.)))-.5)*.75*u;
  p+=o;return vec3(p.x,min(y+h,uPc.x+dot(uPc.yz,p)-.02)-.015,p.y);}
void main(){int w=int(iX.z+.5);vec2 lo=vec2((w&4)>0?.425:.125,(w&8)>0?.425:.125),hi=vec2((w&1)>0?.425:.125,(w&2)>0?.425:.125),p=iX.xy+mix(-lo,hi,position.xy);
  vec2 s=vec2(position.x<.5?.05:-.05,position.y<.5?.05:-.05);vP=flesh(p);vec3 a=(flesh(p+vec2(s.x,0.))-vP)*sign(s.x),b=(flesh(p+vec2(0.,s.y))-vP)*sign(s.y);vN=normalize(cross(b,a)+vec3(0.,1e-6,0.));
  vL=vec4(0.);vId=0.;vC=vec3(0.);vS=vec2(0.);vec4 v=viewMatrix*vec4(vP,1.);vD=-v.z;gl_Position=projectionMatrix*v;}`;
export const massFS =
  roomFS.slice(0, roomFS.indexOf('// Instrument displays')) +
  /* glsl */ `
uniform vec4 uPl[8]; uniform int uPn; uniform float uPd;
void main(){for(int i=0;i<uPn;i++)if(dot(vP.xz,uPl[i].xy)+uPl[i].z<-uPd)discard; // the walls
  vec3 V=normalize(cameraPosition-vP),Ng=normalize(cross(dFdx(vP),dFdy(vP))+1e-9),N=normalize(vN);Ng*=dot(Ng,V)<0.?-1.:1.;N=normalize(mix(N*(dot(N,Ng)<0.?-1.:1.),Ng,.3)); // it folds over itself, and then only the picture knows which way is out
  float far=smoothstep(16.,3.,vD);LK=lamps(vP);
  vec3 q=vP*2.6+vec3(0.,-uT*.10,0.);float w=1.-abs(n3(q)*2.-1.),v=1.-abs(n3(vP*7.+vec3(uT*.05,0.,2.))*2.-1.);vec3 g=vec3(n3(q*1.9),n3(q*1.9+31.),n3(q*1.9+71.))-.5,g2=vec3(n3(vP*17.),n3(vP*17.+31.),n3(vP*17.+71.))-.5;N=normalize(N+g*.85+g2*.30*far);{float q=dot(N,V);if(q<.16)N=normalize(N+V*(.16-q));}
  vec3 L=lm(uFr.xy+uFr.zw*clamp((vP.xz-uBox.xy)*uBox.zw,0.,1.))*uGain*LK;float up=.32+.5*max(N.y,0.)+.18*N.y;
  float vein=pow(w,7.)*.8+pow(v,9.)*.5;vec3 alb=mix(vec3(.030,.0018,.0018),vec3(.085,.0045,.0042),smoothstep(.3,.8,n3(vP*1.1+5.)));alb=mix(alb,vec3(.007,.0005,.001),clamp(vein,0.,.8));
  float f=pow(1.-max(dot(N,V),0.),4.);vec3 To=torch(vP,N,0.),Th=torch(vP,N,.75);
  vec3 c=alb*(L*(up*1.9+.35)+To)+vec3(.030,.0014,.0011)*(Th*.6+L*.6)*(1.-vein)*(.35+.65*(1.-abs(dot(N,V)))); // light goes in a little way and comes back red
  vec3 R=reflect(-V,N);float F=.05+.38*f;c=c*(1.-F)+F*env(vP,R,.03)+(.06+.5*f)*glint(vP,R,90.)*vec3(1.,.9,.85);
  o=vec4(c,1.);}`;
// The centipede: the same few pieces drawn many times. iA is the light where each piece is
export const centiVS = `in vec4 aM; in vec3 iA; in float iS; out vec3 vN,vP,vC,vA,vR; out float vS; flat out float vK; void main(){mat4 m=instanceMatrix;vec3 s=vec3(dot(m[0].xyz,m[0].xyz),dot(m[1].xyz,m[1].xyz),dot(m[2].xyz,m[2].xyz));vN=mat3(m)*(normal/max(s,vec3(1e-8)));vec4 w=m*vec4(position,1.);vP=w.xyz;bool hd=aM.x>9.5;float fk=fract(aM.x);vR=hd?aM.yzw:position*(fk<.1?vec3(1.):fk<.3?vec3(9.):vec3(11.,1.4,11.));vC=hd?vec3(.0165,.0150,.0155):aM.yzw;vK=floor(aM.x+.05);vA=iA;vS=iS;gl_Position=projectionMatrix*viewMatrix*w;}`;
export const centiFS =
  COMMON +
  `in vec3 vN,vP,vC,vA,vR; in float vS; flat in float vK; out vec4 o; uniform float uPain;
  float fb(vec3 p){return n3(p)*.55+n3(p*2.3+7.)*.30+n3(p*5.1+3.)*.15;}
  void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vP);if(dot(N,V)<0.)N=-N;int k=int(vK+.5);vec3 q3=vR+vS*3.7;float D=length(cameraPosition-vP),fine=smoothstep(7.,2.,D);vec3 c=vC;float h=0.,sh=40.,sp=.4,rim=.3;
  if(k==1){float a=fb(q3*vec3(9.,9.,14.)),pit=n3(q3*vec3(34.,30.,40.)),gr=n1(vec2(vR.x*90.+a*16.,vR.z*9.+vS*50.));float cut=smoothstep(.66,.69,n3(q3*vec3(4.2,3.,3.)))*step(.45,n3(q3*1.3));h=a*.010-smoothstep(.55,.85,pit)*.0035+gr*.0012-cut*.012;
    c*=.55+.95*a;c=mix(c,c*vec3(1.9,1.2,.7),smoothstep(.52,.72,gr)*.35);c=mix(c,vec3(.15,.125,.085),smoothstep(.58,.80,fb(q3*vec3(6.,5.,8.)+11.))*.45);c=mix(c,vec3(.13,.013,.012)*(.6+.8*pit),cut);sh=mix(34.,90.,cut);sp=mix(.42,.8,cut)*(.5+.8*a);rim=.55;}
  else if(k==2){float a=fb(q3*vec3(12.,12.,12.)),v=abs(n3(q3*15.)-.5);h=a*.012;c*=.30+.60*a;c=mix(c,vec3(.12,.010,.030),smoothstep(.07,.0,v)*.6);sh=70.;sp=.75;rim=.6;}
  else if(k==3||k==8){float a=fb(q3*vec3(7.,7.,7.)),cr=smoothstep(.030,.0,abs(n3(vR*9.+7.)-.5))*step(.4,n3(vR*3.));h=a*.006-cr*.006;c*=.58+.62*a;c=mix(c,c*vec3(.42,.27,.15),smoothstep(.48,.74,n3(vR*6.+2.))*.8);c*=1.-.6*cr;c=mix(c,vec3(.17,.030,.020),smoothstep(.62,.78,n3(vR*4.5+19.))*.55);sh=30.;sp=.22;rim=.22;}
  else if(k==4){float a=fb(q3*vec3(26.,9.,26.)),r=n1(vec2(vR.x*150.,vR.y*14.+vS*40.));h=a*.004+r*.001;c*=.55+.85*a;c=mix(c,c*.35,smoothstep(.62,.80,n3(q3*vec3(16.,7.,16.)+5.)));sh=48.;sp=.42;rim=.5;}
  else if(k==6){sh=90.;sp=1.;rim=.6;}else if(k>8){ // the Reach: hide pulled tight over too much bone, splitting where it is tightest. All of it drawn, none of it built
    bool bk=k>9;fine=smoothstep(20.,7.,D);vec3 g=bk?vec3(15.,15.,3.2):vec3(17.,5.5,17.);float a=fb(q3*(bk?vec3(3.2,3.2,2.2):vec3(5.,4.,5.))),st=n3(q3*g+a*2.5),cr=smoothstep(.045,.0,abs(n3(q3*g*.42+3.)-.5))*smoothstep(.50,.66,n3(q3*2.3+9.)),wt=smoothstep(.52,.70,n3(q3*vec3(2.7,2.1,2.7)+21.)),rb=0.;
    if(bk){float s=abs(vR.x);rb=pow(.5+.5*sin(vR.z*21.-s*3.),2.)*smoothstep(.10,.34,s)*smoothstep(1.0,2.2,vR.z)*smoothstep(4.7,4.0,vR.z);rb+=.8*pow(.5+.5*sin(vR.z*30.),2.)*smoothstep(.17,.03,s)*step(0.,vR.y);}
    h=a*.030+st*.010+rb*.024-cr*.016;c*=.35+1.5*a*a+.9*st*st+1.5*rb;c=mix(c,vec3(.085,.074,.068)*(.4+st),smoothstep(.60,.80,a)*.45);c*=1.-.8*cr;sh=mix(18.,60.,max(wt,cr));sp=mix(.10,.42,wt)*(.4+st)*(1.-.6*cr);rim=.22;}else if(k==7){sh=60.;sp=.5;rim=.05;}
  if(k<5||k>8){vec3 sx=dFdx(vP),sy=dFdy(vP),r1=cross(sy,N),r2=cross(N,sx);float dt=dot(sx,r1);vec3 g=sign(dt)*(dFdx(h)*r1+dFdy(h)*r2);vec3 B=abs(dt)*N-g*fine*1.6;N=normalize(mix(N,normalize(B+N*1e-9),.85));if(dot(N,V)<.02)N=normalize(N+V*(.04-dot(N,V)));}
  c=mix(c,vec3(.22,.02,.015),uPain*.3*step(vK,4.5));vec3 am=vA*(.60-.32*N.y+.12*N.z);vec3 t=torch(vP,N,.06);vec3 R=reflect(-V,N);float f=pow(1.-max(dot(N,V),0.),4.);float gl=glint(vP+N*.01,R,sh);
  vec3 q=c*(am+t)+vA*(.025+rim*f)*sp+vec3(1.,.95,.86)*gl*sp;
  if(k==5){vec3 l=normalize(uFp.xyz-vP);q=c*(am+t*.6)+vec3(1.,.42,.06)*uFp.w*max(0.,smoothstep(.90,.97,dot(-l,uFd)))*pow(max(dot(normalize(vN),l),0.),.6)*1.8;}if(k==8)q=q*.6+c*.30*(.35+.65*max(dot(N,V),0.));o=vec4(q,1.);}`;
export const castIVS = `void main(){gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);}`;
