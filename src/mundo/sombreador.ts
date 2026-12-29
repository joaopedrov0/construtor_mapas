/** Sombreadores do papel. Cada estilo tem o seu corpo; posição, globo, grade e pincel são os mesmos para todos. */
import { LARG } from './modelo';
import { W } from './papel';

export const VERT = `#version 300 es
void main(){ vec2 p = vec2(gl_VertexID%2, gl_VertexID/2)*4.-1.; gl_Position = vec4(p, 0., 1.); }`;
/** Entradas, ruído, país de cada ponto e profundidade do mar. */
export const CABECA = `#version 300 es
precision highp float; out vec4 o; uniform sampler2D uT, uA, uB, uS, uP, uC, uD, uN; uniform vec2 uLim; uniform float uViva; uniform vec3 uV, uPapel, uMar, uTinta, uAreia, uMata; uniform float uH, uL, uCor, uLisa; uniform vec2 uGrade; uniform vec4 uPincel, uGlobo; uniform vec3 uPais[25];
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
/* ruído pronto em uma textura: calculado aqui, só o preparo do sombreador passava de 4 s */
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return textureLod(uN, (i+f+.5)/256., 0.).r; }
float fb(vec2 p){ float s = 0., a = .5; for(int i=0;i<4;i++){ s += vn(p)*a; a *= .5; p = mat2(1.62,1.18,-1.18,1.62)*p+7.3; } return s/.94; }
int pn(ivec2 q){ return int(texelFetch(uP, clamp(q, ivec2(0), ivec2(${String(W - 1)}, textureSize(uP, 0).y-1)), 0).r*255.+.5); }
int pais(vec2 p){ vec2 q = p*${String(W / LARG)}-.5, f = fract(q); ivec2 i = ivec2(floor(q)); int a = pn(i), b = pn(i+ivec2(1,0)), c = pn(i+ivec2(0,1)), d = pn(i+ivec2(1,1)); vec4 w = vec4((1.-f.x)*(1.-f.y), f.x*(1.-f.y), (1.-f.x)*f.y, f.x*f.y); float A = w.x+(a==b?w.y:0.)+(a==c?w.z:0.)+(a==d?w.w:0.), B = w.y+(b==c?w.z:0.)+(b==d?w.w:0.), C = w.z+(c==d?w.w:0.); return A >= B && A >= C && A >= w.w ? a : B >= C && B >= w.w ? b : C >= w.w ? c : d; }
/* fundo do mar: bancos de areia, canais e fossas que não seguem a costa */
float raso(vec2 p, vec2 lim, float s){ float m = s; for(int i=0;i<8;i++){ float z = float(i)*.7853982; m += texture(uS,(p+vec2(cos(z),sin(z))*(i%2==0?9.:20.))/lim).r; } m = min(m/9., 0.); vec2 w = p+(vec2(fb(p/60.+3.), fb(p/60.+70.))-.5)*50.; float banco = fb(w/115.+40.), fino = fb(w/30.+11.); return clamp(exp(m/mix(5.,46.,smoothstep(.28,.72,banco)))*mix(.55,1.15,fino)+(banco-.56)*.75*exp(m/90.)+(fino-.5)*.16, 0., 1.); }`;
/** Onde este ponto cai no papel ou no globo, e o que há nele. */
export const INICIO = `vec2 p = uV.xy+vec2(gl_FragCoord.x, uH-gl_FragCoord.y)*uV.z; float px = uV.z; vec2 lim = uLim; float gz = 1., capa = 0., beira = 1.; vec3 fundo = vec3(.114,.125,.141);
  if(uGlobo.x > .5){ float r = length(p); beira = 1.-smoothstep(1.-px*1.5, 1., r); if(r >= 1.){ o = uGlobo.w > .5 ? vec4(0.) : vec4(fundo+vec3(.10,.12,.14)*exp(-(r-1.)*9.), 1.); return; } gz = sqrt(1.-r*r); vec3 v = vec3(p.x,-p.y,gz); float c = cos(uGlobo.z), s = sin(uGlobo.z), Y = v.y*c+gz*s, Z = gz*c-v.y*s, la = asin(clamp(Y,-1.,1.)); capa = smoothstep(.9,.985,abs(la)/1.5707963); p = vec2(fract((atan(v.x,Z)+uGlobo.y)/6.2831853+.5)*lim.x, (.5-la/3.1415927)*lim.y); px *= lim.y/3.1415927/max(gz,.3); }
  if(p.x < 0. || p.y < 0. || p.x > lim.x || p.y > lim.y){ o = vec4(.114,.125,.141,1.); return; }
  vec2 uv = p/lim, e = vec2(1.2,0.); float t = textureLod(uT,uv,0.).r; vec2 g = vec2(textureLod(uT,(p+e.xy)/lim,0.).r-textureLod(uT,(p-e.xy)/lim,0.).r, textureLod(uT,(p+e.yx)/lim,0.).r-textureLod(uT,(p-e.yx)/lim,0.).r)/2.4; float dc = (t-.5)/max(length(g),.02), terra = smoothstep(-.6*px, .6*px, dc), s = textureLod(uS,uv,0.).r;
  float n1 = fb(p/150.), n2 = fb(p/34.+9.), n3 = vn(p*1.7)*.5+vn(p*.8)*.5; if(uGlobo.x > .5){ float w = smoothstep(lim.x-160., lim.x, p.x); vec2 r = p-vec2(lim.x,0.); n1 = mix(mix(n1, fb(r/150.), w), .5, capa); n2 = mix(mix(n2, fb(r/34.+9.), w), .5, capa); n3 = mix(n3, .5, capa); } vec2 uw = uv+(vec2(fb(p/9.+5.), fb(p/9.+80.))-.5)*mix(5.,17.,uViva)*smoothstep(2.,20.,s)/lim; vec4 a = textureLod(uA,uw,0.), b = textureLod(uB,uw,0.), ex = textureLod(uC,uw,0.), liv = textureLod(uD,uw,0.); vec3 c = uPapel;`;
/** Grade, pincel e a luz do globo. */
export const FIM = `  float esp = px*max(1.,uL); if(uGrade.x > .5){ float d; vec2 w = p/uGrade.y; if(uGrade.x < 1.5){ vec2 z = vec2(1.,1.7320508), A = mod(w,z)-z*.5, B = mod(w-z*.5,z)-z*.5, G = abs(dot(A,A)<dot(B,B)?A:B); d = .5-max(G.x, dot(G,vec2(.5,.8660254))); } else { vec2 G = abs(fract(w)-.5); d = .5-max(G.x,G.y); } c = mix(c, uTinta, (1.-smoothstep(px*.5, px*1.4, d*uGrade.y))*.4); }
  if(uPincel.w > 0.){ float d = abs(length(p-uPincel.xy)-uPincel.z); c = mix(c, vec3(.1), (1.-smoothstep(px*1.5,px*3.,d))*.6); c = mix(c, vec3(1.), 1.-smoothstep(px*.7,px*1.6,d)); }
  if(uGlobo.x > .5){ vec2 g = abs(fract(vec2(p.x/125., p.y/(lim.y/6.))+.5)-.5)*vec2(125.,lim.y/6.); vec2 lg = vec2(px*.75/max(.08, cos((.5-p.y/lim.y)*3.1415927)), px); float lin = max((1.-smoothstep(lg.x*.4,lg.x*1.3,g.x))*(1.-capa), 1.-smoothstep(lg.y*.4,lg.y*1.3,g.y)); c = mix(c, uTinta, lin*.17); vec2 s = uV.xy+vec2(gl_FragCoord.x, uH-gl_FragCoord.y)*uV.z; float luz = dot(vec3(s.x,s.y,gz), normalize(vec3(-.45,-.5,.9))); c *= mix(.42, 1.06, smoothstep(-.25,.85,luz)); c = mix(c, c*vec3(.72,.78,.86), pow(1.-gz,3.)*.8); if(uGlobo.w > .5){ o = vec4(c, beira); return; } c = mix(fundo+vec3(.10,.12,.14), c, beira); }
  o = vec4(c, 1.); }`;
export const FRAG = `${CABECA}
void main(){ ${INICIO}
  c = uPapel*(1.+(n2-.5)*mix(.07,.3,uViva)+(n1-.5)*.24*uViva);
  if(uCor > .8 && uLisa < .5) c = mix(c, vec3(.80,.85,.62), .55*smoothstep(.35,.65,n1));
  c = mix(c, uAreia, a.r*(.26+.2*uCor)*step(.01,uCor)); c = mix(c, mix(vec3(.985,.975,.945), vec3(.97,.985,1.), step(.8,uCor))*(1.-.07*(1.-n2)), a.g*.95*step(.01,uCor)); c = mix(c, mix(c, uMata, .55)*.93, a.b*.6*uCor); c = mix(c, vec3(.86,.80,.52), a.a*.3*uCor); c = mix(c, uMata, max(b.b,b.a)*.42*uCor); c = mix(c, uAreia*.9, b.r*.2*uCor);
  float cor = step(.01,uCor); if(ex.r > .01){ float f = smoothstep(.055,.0,abs(fb(p/19.+60.)-.5)); c = mix(c, mix(vec3(.55,.50,.45)*(.78+.45*n2), vec3(.27,.23,.21), f*.6), ex.r*.88*cor); }
  if(ex.g > .01){ float f = smoothstep(.034,.0,abs(fb(p/27.+20.)-.5))*smoothstep(.42,.62,n1+ex.g*.2); c = mix(c, mix(vec3(.31,.25,.23)*(.7+.6*n2), vec3(.96,.42,.12), f*.9), ex.g*.92*cor); }
  c = mix(c, uTinta, (ex.r+ex.g)*.13*(1.-cor)); if(liv.a > .004) c = mix(c, liv.rgb/liv.a*(.86+.28*n2), liv.a*mix(.3,.88,cor));
  if(uViva > .5 && terra > .0){ vec2 q = p/13.; float r0 = fb(q), rx = fb(q+vec2(.12,0.)), ry = fb(q+vec2(0.,.12)); float re = clamp(1.+((rx-r0)*1.5+(ry-r0)*.9)*1.5, .8, 1.16); c *= mix(vec3(re), mix(vec3(.80,.87,.95), vec3(1.03), smoothstep(.86,1.04,re)), a.g*.72); c *= .93+.14*vn(p*2.3); }
  float borda = smoothstep(26., 0., s); c *= 1.-borda*.13*min(1.,uCor*1.6);
  vec2 q = p+(vec2(vn(p*.16), vn(p*.16+50.))-.5)*5.; int k = pais(q); float perto = 0., linha = 0.;
  for(int i=0;i<8;i++){ float z = float(i)*.7853982; vec2 d = vec2(cos(z), sin(z)); if(pais(q+d*max(1.1*uL, px*.8)) != k) linha += .34; for(int r=1;r<4;r++) if(pn(ivec2((q+d*float(r)*3.6*uL)*${String(W / LARG)})) != k) perto += 1./24.; }
  if(k > 0){ vec3 cp = uPais[min(k,24)]; float f = uCor > 0. ? .2 : 0.; c = mix(c, c*mix(vec3(1.), cp*1.25, .75), f+min(perto*1.5,.75)*(uCor > 0. ? 1. : 0.)); } float tr = step(.38, fract((p.x+p.y*.7+vn(p*.05)*30.)/(9.*uL))); c = mix(c, uTinta, min(linha,1.)*tr*.8*smoothstep(1.5,4.,dc)*smoothstep(1.,6.,s));
  vec3 m = uMar*(1.+(n1-.5)*.1+(n2-.5)*.04); m = mix(m, m*vec3(.86,.93,.97), smoothstep(10.,150.,-s)*.8*uCor); if(uViva > .5){ float ra = raso(p, lim, s), onda = fb(vec2(p.x/7.+n2*4., p.y/2.6)); vec3 fundo2 = uMar*mix(.5,.86,smoothstep(.25,.75,n1*.65+n2*.35)); m = mix(fundo2, uMar*1.18+vec3(.02,.05,.05), smoothstep(.05,.45,ra)); m = mix(m, mix(uMar, vec3(.56,.80,.74), .62), smoothstep(.42,1.,ra)*.8); m *= .95+.1*onda; m *= .97+.06*n3; m = mix(m, vec3(.86,.94,.90), smoothstep(4.2,1.2,-s+(vn(p*.35)-.5)*3.)*smoothstep(.35,.7,vn(p*.12+9.))*.5); } float rs = -s+(vn(p*.09)-.5)*2.5; for(int i=0;i<4;i++){ float d = 4.5+float(i)*5.+float(i*i)*.7; m = mix(m, uTinta, (1.-smoothstep(.35*uL, .35*uL+max(px,.5), abs(rs-d)))*(.5-.11*float(i))*smoothstep(-.2,.35,vn(p*.045+float(i)*7.)-.12)*(1.-uViva)); }
  c = mix(m, c, terra); c = mix(c, uTinta, (1.-smoothstep(.75*uL, .75*uL+px*1.2, abs(dc)))*mix(.92,.6,uViva));
  c *= .955+.09*n3; if(uGlobo.x < .5 && uCor > 0. && uCor < .8){ vec2 v = abs(uv-.5)*2.; c *= mix(1., .8, smoothstep(.75,1.08, max(v.x,v.y)+(n1-.5)*.25)); c *= 1.-.1*smoothstep(.62,.8,fb(p/210.+30.)); }
${FIM}`;
