import { BAY, FACADE, GATE, LAMP_Y, SIDE } from './build'

const COMMON = `
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return texture2D(grain,(i+f+.5)/128.).r; }
// The khatam: eight-fold strapwork, the geometry of Madinah and al-Aqsa.
float girih(vec2 p){
  p=abs(fract(p)-.5); vec2 r=vec2(p.x+p.y,abs(p.x-p.y))*.70711;
  float a=max(p.x,p.y)-.25, b=r.x-.25;
  float star=abs(min(a,b)); float link=abs(max(p.x,p.y)-.5);
  return min(star,min(link,abs(r.x-.60355)));
}
`

export const SKY_FRAGMENT = `
uniform vec2 res; uniform float time, alt, moon, scale; uniform vec2 orb, horizon;
uniform vec3 top, mid, low, light; uniform sampler2D grain;
${COMMON}

const mat2 M2=mat2(1.6,1.2,-1.2,1.6);
float fbm(vec2 p){ float v=.5*noise(p); p=M2*p; v+=.25*noise(p); p=M2*p; v+=.125*noise(p); p=M2*p; return v+.0625*noise(p); }

// Stars on a jittered grid; brightness follows a steep curve so only a few stand out.
vec3 stars(vec2 q, float cell, float keep){
  vec2 g=floor(q/cell), f=fract(q/cell)-.5; float h=hash(g+cell);
  vec2 o=(vec2(hash(g+3.1),hash(g+7.7))-.5)*.7; float d=length(f-o)*cell;
  float m=pow(max(0.,h-keep)/(1.-keep),3.);
  float tw=.75+.25*sin(time*(.6+2.*hash(g+1.3))+h*40.);
  float s=smoothstep(1.5*scale,0.,d)*(.25+.75*m)+m*m*exp(-d*d/(14.*scale*scale))*.5;
  return mix(vec3(.75,.85,1.),vec3(1.,.9,.78),hash(g+9.))*s*tw*step(keep,h);
}
float ridge(float x, float f, float s){ return fbm(vec2(x*f+s,s*1.7))*.72+noise(vec2(x*f*.35+s*2.,s))*.45; }

vec3 layer(vec3 c, float k, vec2 q, float h, float d, float px, float night, vec3 rock, vec3 air){
  float base=.185-.062*k; float amp=.115-.018*k;
  float crest=base+(ridge(q.x+k*7.3,2.1+k*.9,k*3.7+1.)-.55)*amp;
  vec3 col=mix(rock,air,.52-.22*k)+light*exp(-d*3.)*.10*(1.-night)*(1.-k*.3);
  col=mix(mix(col,air,.34-.1*k),col,clamp(1.-(crest-h)*9.,0.,1.));
  return mix(c,col,smoothstep(crest+px,crest-px,h));
}

void main(){
  vec2 uv=gl_FragCoord.xy/res; float asp=res.x/res.y; uv.y+=horizon.y;
  vec2 q=vec2(uv.x*asp,uv.y); vec2 o=vec2(orb.x*asp,1.-orb.y);
  float night=1.-smoothstep(-13.,-3.,alt);
  float day=smoothstep(-2.,14.,alt);

  float h=uv.y+.165-horizon.x;
  vec3 c=mix(low,mid,smoothstep(.16,.52,h)); c=mix(c,top,smoothstep(.42,1.,h));

  // Glow around the sun, wide near the horizon and tight at noon.
  float d=length((q-o)*vec2(1.,1.15));
  float near=1.-smoothstep(-2.,22.,abs(alt-2.));
  c+=light*exp(-d*mix(4.4,2.6,near))*mix(.24,.42,near)*(1.-night);
  c+=light*exp(-abs(h-.2)*7.)*near*.16;

  {
    vec2 px=uv*res; float clear=smoothstep(.16,.42,h);
    float band=exp(-pow((q.x*.55+q.y-.95*asp*.55-.42)*3.4,2.));
    float dust=fbm(q*4.5+3.);
    c+=vec3(.20,.24,.42)*band*dust*dust*night*.85;
    vec3 st=stars(px,26.*scale,.80)+stars(px+91.,58.*scale,.62)*1.25+stars(px+17.,13.*scale,.93)*band*1.2;
    c+=st*night*clear*step(.027,length(q-o));
    vec2 gp=(q-vec2(asp*.5,.80))*3.1; float gm=exp(-dot(gp,gp)*.30)*clear;
    float ln=girih(gp*2.7);
    c+=vec3(.62,.74,1.)*smoothstep(.016,.0,ln)*gm*.075*night;
  }

  // High thin cloud, lit from the sun's side.
  vec2 cp=vec2(q.x*1.5+time*.006,uv.y*3.6); float n=fbm(cp+fbm(cp*1.7)*.7);
  float cloud=smoothstep(.50,.86,n)*smoothstep(.18,.40,h)*(1.-smoothstep(.78,1.02,h));
  vec3 cc=mix(mix(mid,low,.5),light,clamp(.30+.55*exp(-d*2.2)+.25*day,0.,1.));
  c=mix(c,cc,cloud*mix(.36,.10,night)*mix(1.,.8,day));

  // The sun, or the moon in its true phase.
  float px=1.5/res.y;
  float R=mix(.0185,.024,near);
  float sun=smoothstep(R+px,R-px,length(q-o));
  c=mix(c,mix(light,vec3(1.),.72),sun*(1.-smoothstep(-1.,-5.,alt))*step(-6.,alt));
  {
    float M=.026; vec2 m=(q-o)/M; float r=length(m);
    float z=sqrt(max(0.,1.-r*r)); float a=moon*6.28318; vec3 L=vec3(sin(a),0.,-cos(a));
    float lit=smoothstep(-.06,.16,dot(vec3(m.x,m.y,z),L));
    float tex=1.02-.42*smoothstep(.36,.62,fbm(m*1.7+vec2(8.3,2.1)))-.10*noise(m*7.); float edge=smoothstep(1.,1.-px*2./M,r);
    c=mix(c,mix(c*1.05+vec3(.012,.016,.03),vec3(.95,.93,.87)*tex,lit),edge*night);
    float ph=.5-.5*cos(moon*6.28318);
    c+=vec3(.42,.52,.80)*exp(-max(0.,length(q-o)-M)*7.)*night*.24*ph*(1.-edge*.92);
  }

  // Sandstone ridges of Wadi Rum, each layer closer to the colour of the air behind it.
  vec3 air=mix(low,light,.18*(1.-night)); vec3 rock=mix(vec3(.012,.016,.04),mix(top,vec3(.16,.07,.06),.5)*.5,.35+.4*day);
  c=layer(c,0.,q,h,d,px,night,rock,air); c=layer(c,.6,q,h,d,px,night,rock,air);
  c+=(hash(gl_FragCoord.xy+fract(time))-.5)/170.;
  gl_FragColor=vec4(c,1.);
}`

/** A full-screen triangle behind everything. */
export const SKY_VERTEX = 'void main(){ gl_Position=vec4(position.xy,1.,1.); }'

export const MOSQUE_VERTEX = `
attribute float kind; varying vec3 P; varying vec3 N; varying vec2 U; varying float K;
#ifdef USE_INSTANCING
varying float bob;
#endif
uniform float time;
void main(){
  vec4 w=vec4(position,1.);
  #ifdef USE_INSTANCING
  w=instanceMatrix*w; w.y+=.03*sin(time*1.1+w.z*1.7); w.x+=.12*sin(time*.23+instanceMatrix[3].z);
  #endif
  P=w.xyz; N=normal; U=uv; K=kind;
  gl_Position=projectionMatrix*viewMatrix*w;
}`

export const MOSQUE_FRAGMENT = `
varying vec3 P; varying vec3 N; varying vec2 U; varying float K;
uniform vec2 res; uniform float time, night, lamp, haze, high, alt; uniform vec2 orb;
uniform vec3 top, mid, low, light, sun; uniform sampler2D grain; uniform sampler2D shade; uniform mat4 shadeAt;
${COMMON}
float lit(vec3 n){
  vec4 s=shadeAt*vec4(P+n*.12,1.); vec3 c=s.xyz*.5+.5;
  if(any(lessThan(c.xy,vec2(0.)))||any(greaterThan(c.xy,vec2(1.)))) return 1.;
  float o=0.; float t=1./2048.;
  for(int i=0;i<4;i++){ vec2 d=vec2(i==0||i==3?-.7:.7,i<2?-.7:.7)*t*1.4; o+=step(c.z-.0012,textureLod(shade,c.xy+d,0.).r); }
  return o*.25;
}
float fade(float w){ return 1.-smoothstep(.25,.9,w); }
// Lamps hang at an even rhythm, so their light is worked out instead of being stored.
vec3 lamps(vec3 n){
  vec3 a=vec3(abs(P.x),P.yz);
  vec3 d=vec3(a.x-${(SIDE + 3).toFixed(1)},a.y-${LAMP_Y.toFixed(1)},mod(a.z-(${(FACADE + 3).toFixed(1)}),${BAY.toFixed(1)})-${(BAY / 2).toFixed(1)});
  float inside=step(${(FACADE + 3).toFixed(1)},P.z)*step(P.z,${GATE.toFixed(1)});
  float l2=dot(d,d); vec3 dn=-d/sqrt(l2+.01); dn.x*=sign(P.x);
  float s=inside*(.35+.65*max(0.,dot(n,dn)))*4.6/(1.1+l2)*step(P.y,7.7);
  // The iwan glows from within.
  vec3 e=P-vec3(0.,7.,${(FACADE - 1).toFixed(1)}); float e2=dot(e,e); s+=(.3+.7*max(0.,dot(n,-e/sqrt(e2+.1))))*15./(9.+e2)*step(-46.,P.z);
  // Bracket lamps along the front, and floodlight climbing the minarets and the drum.
  float front=abs(P.z-(${FACADE.toFixed(1)})-.6);
  vec2 f=vec2(mod(a.x-10.35,3.3)-1.65,P.y-3.4); s+=step(7.,a.x)*step(a.x,17.1)*1.5/(1.2+dot(f,f)+front*front*1.4);
  float shaft=smoothstep(3.4,2.4,length(vec2(a.x-18.2,P.z-(${(FACADE + 0.4).toFixed(1)}))));
  s+=shaft*(.62*exp(-max(0.,P.y-.5)*.13)+.8*exp(-max(0.,P.y-15.8)*.24)*step(15.7,P.y)+.95*exp(-max(0.,P.y-25.4)*.32)*step(25.3,P.y));
  s+=step(${(FACADE + 1.2).toFixed(1)},P.z)*step(P.z,${(FACADE + 2.6).toFixed(1)})*step(a.x,7.2)*(.50*exp(-P.y*.10)+.25*exp(-abs(P.y-19.)*.4));
  float drum=step(P.z,${(FACADE - 3).toFixed(1)})*step(15.,P.y)*step(a.x,11.);
  s+=drum*(.75*exp(-max(0.,P.y-16.4)*.16)+.62*exp(-max(0.,P.y-22.)*.13)*step(21.8,P.y));
  s+=step(P.z,${(FACADE - 3).toFixed(1)})*step(14.4,P.y)*step(9.4,a.x)*.5*exp(-(P.y-14.6)*.25);
  return vec3(1.,.66,.31)*s;
}
void main(){
  vec3 n=normalize(N); vec3 V=cameraPosition-P; float dist=length(V); V/=dist;
  if(n.y<-.9&&P.y<.05) discard;
  int k=int(K+.5);
  if(k==6&&dot(n,V)<0.) n=-n;
  vec2 uv=abs(n.y)>.7?P.xz:vec2(abs(n.x)>abs(n.z)?P.z:P.x,P.y);
  float w=fwidth(uv.x)+fwidth(uv.y);
  vec3 base; float gloss=0.; vec3 emit=vec3(0.);

  if(k==0||k==4){
    // Coursed limestone: every block a slightly different cut.
    float row=floor(uv.y/.62); vec2 b=vec2(uv.x/1.24+mod(row,2.)*.5,uv.y/.62); vec2 id=floor(b), g=fract(b);
    float tone=hash(id+.5); float far=fade(w*1.2);
    base=mix(vec3(.80,.69,.55),vec3(.90,.81,.68),mix(.5,tone,far));
    if(k==4) base=mix(base,vec3(.93,.87,.77),.65);
    else { vec2 e=min(g,1.-g)*vec2(1.24,.62); base*=1.-.30*far*(1.-smoothstep(.01,.035,min(e.x,e.y))); }
    base*=.93+.14*noise(uv*3.1);
    base*=1.-.14*noise(uv*vec2(.7,.16)+3.);
  } else if(k==1){
    // Glazed tile, cobalt and turquoise under white strapwork.
    vec2 t=U*1.05; float q=fwidth(t.x)+fwidth(t.y); float far=fade(q*1.3);
    float line=girih(t); vec2 c=abs(fract(t)-.5); float star=step(min(max(c.x,c.y),(c.x+c.y)*.70711),.25);
    base=mix(vec3(.05,.20,.44),vec3(.06,.45,.50),star);
    base=mix(base,vec3(.93,.71,.32),far*step(length(c),.085));
    base=mix(base,vec3(.90,.90,.84),far*(1.-smoothstep(.018,.034+q*.6,line)));
    base=mix(mix(vec3(.13,.36,.50),base,.55),base,far); gloss=.55;
  } else if(k==2){
    float rib=abs(sin(U.x*3.14159)); base=vec3(.90,.56,.16)*(.80+.24*pow(rib,.45));
    float ring=fract(U.y*1.1); base*=1.-.16*fade(fwidth(U.y)*3.)*(1.-smoothstep(.0,.06,ring)); gloss=1.;
  } else if(k==3){
    vec2 t=U*2.1; float q=fwidth(t.x)+fwidth(t.y); float ln=1.-smoothstep(.03,.05+q*.7,girih(t)); ln=mix(.42,ln,fade(q));
    base=mix(vec3(.10,.14,.19),vec3(.42,.32,.22),ln); gloss=.3*(1.-ln);
    vec3 pane=mix(vec3(1.,.72,.34),vec3(1.,.56,.22),noise(floor(t)*.37+P.zx));
    emit=pane*(1.-.86*ln)*(1.05-.045*U.y);
  } else if(k==5){
    vec2 t=P.xz*.5; float q=fwidth(t.x)+fwidth(t.y); float far=fade(q*1.5);
    float tone=hash(floor(t*2.)); base=mix(vec3(.80,.74,.65),vec3(.90,.85,.77),mix(.5,tone,far));
    float aisle=1.-smoothstep(1.1,1.16,abs(abs(P.x)-8.3)); float gl=girih(P.xz*.45);
    float gq=fwidth(P.x*.45)+fwidth(P.z*.45);
    base=mix(base,mix(vec3(.24,.40,.48),vec3(.88,.80,.66),1.-smoothstep(.02,.04+gq,gl)),aisle*.85*fade(gq*1.2));
    vec2 e=abs(fract(t*2.)-.5); base*=1.-.2*far*smoothstep(.485,.497,max(e.x,e.y)); gloss=.5;
  } else if(k==6){ base=mix(vec3(.16,.27,.10),vec3(.36,.46,.17),U.x)*(.75+.4*U.y); }
  else if(k==7) base=vec3(.30,.21,.14);
  else {
    // Glass panes between metal ribs, brightest around the wick.
    vec2 g=vec2(abs(fract(U.x*6.)-.5),U.y); float rib=smoothstep(.40,.45,g.x)+smoothstep(.44,.49,abs(g.y-.5)); rib=min(1.,rib)*fade(fwidth(U.x)*9.);
    float core=exp(-pow((g.y-.42)*2.6,2.)-g.x*g.x*5.);
    base=mix(vec3(.86,.72,.50),vec3(.22,.15,.10),rib);
    emit=mix(vec3(.95,.42,.10),vec3(1.9,1.35,.72),core)*(.94+.06*sin(time*7.+P.z*3.+P.x))*(1.-.93*rib);
  }

  float sunny=alt; float ndl=dot(n,sun); float sh=high>.5&&ndl>0.?lit(n):1.;
  float direct=max(0.,k==6?abs(ndl)*.6+.25:ndl)*sh;
  vec3 skyL=mix(low,mix(top,mid,.4),n.y*.5+.5);
  vec3 amb=mix(skyL*vec3(.60,.53,.47)+dot(low,vec3(.33))*vec3(.40,.34,.26),vec3(.050,.066,.135)*(1.+.6*n.y),night);
  // Under the arcades and in the corners less of the sky is seen.
  float roofed=smoothstep(${(SIDE - 1.2).toFixed(1)},${(SIDE + 0.6).toFixed(1)},abs(P.x))*step(P.y,7.5)*step(P.z,${GATE.toFixed(1)});
  amb*=1.-.55*roofed; amb*=.72+.28*smoothstep(0.,2.6,P.y+step(4.5,K)*3.);
  vec3 key=light*mix(vec3(1.10,.99,.82)*smoothstep(-.5,5.,sunny),vec3(.20),night);
  vec3 c=base*(amb+key*direct);
  c+=base*lamps(n)*lamp;
  // Sunlit paving throws warm light back up into the arcade.
  c+=base*key*vec3(1.,.88,.70)*roofed*(1.-night)*(.21-.13*n.y)*(1.-.35*smoothstep(3.,7.5,P.y));
  c+=emit*mix(k==8?.55:.05,1.,lamp);

  vec3 R=reflect(-V,n); vec3 env=mix(low,top,smoothstep(-.05,.7,R.y)); env=mix(env,vec3(.06,.08,.17)+low*.4,night);
  float F=pow(1.-max(0.,dot(n,V)),4.);
  float hot=pow(max(0.,dot(R,sun)),k==2?26.:60.)*sh;
  if(k==2) c+=vec3(1.,.70,.28)*(env*.34+light*hot*mix(1.5,.65,night))*(.6+F);
  else c+=gloss*(env*F*.55+light*hot*mix(.5,.25,night));
  // Light wraps the edges when the sun stands behind the mosque.
  c+=light*pow(1.-max(0.,dot(n,V)),3.)*max(0.,dot(-V,sun))*.55*(1.-night)*sh;

  vec3 air=mix(mix(low,mid,.35),light,.16*(1.-night));
  float f=1.-exp(-pow(dist*haze,1.6)); f*=mix(1.,.65,smoothstep(4.,30.,P.y));
  c=mix(c,air,f);
  vec2 s=gl_FragCoord.xy/res; float o=length((s-vec2(orb.x,1.-orb.y))*vec2(res.x/res.y,1.));
  c+=light*exp(-o*6.5)*.34*(1.-night);
  c=1.-exp(-c*1.55); c=mix(c,c*c*(3.-2.*c),.35);
  c+=(hash(gl_FragCoord.xy+fract(time))-.5)/200.;
  gl_FragColor=vec4(c,1.);
}`

export const WATER_VERTEX = 'varying vec3 P; void main(){ P=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }'
export const WATER_FRAGMENT = `
varying vec3 P; uniform vec2 res; uniform float time, night; uniform vec3 mid, low, light; uniform sampler2D grain, mirror;
${COMMON}
void main(){
  vec3 V=cameraPosition-P; float dist=length(V); V/=dist;
  vec2 a=P.xz*vec2(1.3,2.1); float t=time*.22;
  vec2 r=vec2(noise(a+t)+noise(a*2.3-t*1.4)*.5,noise(a+17.-t*.8)+noise(a*2.1+t+9.)*.5)-.75;
  float calm=1./(1.+dist*.045);
  vec2 s=gl_FragCoord.xy/res; s.y=1.-s.y; s+=r*vec2(.012,.034)*calm;
  vec3 m=texture2D(mirror,clamp(s,.002,.998)).rgb;
  float F=.30+.70*pow(1.-max(0.,V.y),3.2);
  vec2 g=P.xz*.62+r*.05; float q=fwidth(g.x)+fwidth(g.y); float ln=1.-smoothstep(.02,.05+q,girih(g));
  vec3 bed=mix(vec3(.03,.22,.29),vec3(.20,.50,.52),ln*.6*(1.-smoothstep(.3,.9,q)));
  bed*=mix(dot(mid+light,vec3(.24)),.16,night);
  vec3 c=mix(bed,m*vec3(.90,.95,.97),F);
  c+=light*pow(max(0.,noise(a*3.+t*3.)-.80)*5.,2.)*.10*(1.-night)*calm;
  gl_FragColor=vec4(c,1.);
}`

/** Halos of the lamps. */
export const GLOW_VERTEX = `
attribute float size; varying float A; uniform vec2 res; uniform float time, lens;
void main(){ vec4 v=viewMatrix*vec4(position,1.); gl_Position=projectionMatrix*v; float d=max(1.,-v.z);
  gl_PointSize=min(size*res.y*lens*2.3/d,res.y*.42); A=(.93+.07*sin(time*5.+position.z*2.))*smoothstep(1.5,5.,d); }`
export const GLOW_FRAGMENT = `
varying float A; uniform float lamp;
void main(){ float d=length(gl_PointCoord-.5)*2.; float g=pow(max(0.,1.-d),2.4)*.42+pow(max(0.,1.-d*3.4),2.)*.5;
  gl_FragColor=vec4(vec3(1.,.64,.28)*g*A*lamp,1.); }`

/** Doves over the courtyard, wings and all in the vertex shader. */
export const BIRD_VERTEX = `
attribute vec4 path; uniform float time; varying float D;
void main(){ float t=time*(.16+.05*path.w)+path.x; float r=path.y;
  vec3 c=vec3(cos(t)*r,path.z+sin(t*2.3+path.x)*1.6,-26.+sin(t)*r*.62); vec2 f=normalize(vec2(-sin(t)*r,cos(t)*r*.62));
  float glide=smoothstep(-.2,.5,sin(t*3.+path.x*5.)); float flap=sin(time*11.+path.x*20.)*.85*glide+.12;
  vec3 p=position; float wing=abs(p.x); p.y+=wing*flap; p*=.62; vec3 w=c+vec3(f.x*p.z+f.y*p.x,p.y,f.y*p.z-f.x*p.x);
  vec4 v=viewMatrix*vec4(w,1.); D=.7+.3*flap; gl_Position=projectionMatrix*v; }`
export const BIRD_FRAGMENT = 'varying float D; uniform vec3 light, top; uniform float night; void main(){ gl_FragColor=vec4(mix(top*.5,light,.72)*D,1.-night); }'
