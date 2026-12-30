/** Chão, água, casas e gente da cidade, pintados na placa de vídeo. Unidades em metros. */
import { TOM } from '../cores';
import { NUBLADO } from '../vida';
import { FOGO } from '../mapa/fogo';
import { DANIFICA } from './danos';
export const COMUM = /* glsl */ `
uniform highp sampler2D uAlt; uniform sampler2D uDados, uRuas, uLuzes, uMov, uGrama, uTerra, uCalca, uRocha; uniform sampler2D uB; uniform vec4 uPesos, uPincel; uniform vec3 uCores[41]; uniform float uLado, uNoite, uCalor, uAcesas, uTempo, uTraco, uMostra, uAlvo, uPessoa; uniform vec2 uGrade; uniform vec4 uTom[7]; uniform float uBrilho, uOnde; uniform sampler2D uIlha;
${DANIFICA}
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float fb(vec2 p){ float s = 0., a = .5; for(int i=0;i<4;i++){ s += vn(p)*a; a *= .5; p = mat2(1.62,1.18,-1.18,1.62)*p + 7.3; } return s/.94; }
vec3 C(float r, float g, float b){ return pow(vec3(r,g,b)/255., vec3(2.2)); }
/* troca a cor e guarda o claro-escuro: 0 grama, 1 árvores, 2 pedra, 3 terra, 4 água, 5 lavouras */
${TOM}
${NUBLADO}
/* no fundo do mar, a luz que passa pelas ondas desenha uma rede no chão */
float banho(vec2 p){ float s = nublado(p); if(uOnde > 1.5){ float a = 1.-abs(vn(p*.11+uTempo*.16)-vn(p*.13-uTempo*.13+7.)), b = 1.-abs(vn(p*.27-uTempo*.2+3.)-vn(p*.24+uTempo*.17)); s *= .82+1.1*pow(a, 14.)+.5*pow(b, 12.); } return s; }
void naIlha(vec2 p){ if(uOnde > .5 && uOnde < 1.5){ vec2 d = p/uLado-.5; if(length(d) > texture2D(uIlha, vec2(atan(d.y, d.x)/6.2831853+.5, .5)).r) discard; } }
float arde(vec2 p){ float f = dano(p).g; return f*(.55+.45*vn(p*.11+uTempo*vec2(.3,.7)))*(.8+.2*sin(uTempo*7.+p.x*.3)); }
#define NEVE C(204.,213.,226.)
float alturaEm(vec2 p){ vec2 q = clamp(p/uLado, 0., 1.)*512., f = fract(q); ivec2 i = ivec2(q), m = ivec2(512); return mix(mix(texelFetch(uAlt, i, 0).r, texelFetch(uAlt, min(i+ivec2(1,0), m), 0).r, f.x), mix(texelFetch(uAlt, min(i+ivec2(0,1), m), 0).r, texelFetch(uAlt, min(i+ivec2(1,1), m), 0).r, f.x), f.y); }
float movimento(vec2 p){ return dot(texture2D(uMov, p/uLado), uPesos); }
/* camada de movimento: azul quase vazio, verde, amarelo, vermelho lotado */
vec3 calor(vec3 c, vec2 p, float f){ if(uCalor < .5) return c; float v = movimento(p); vec3 k = v < .33 ? mix(C(40.,84.,170.), C(48.,160.,120.), v/.33) : v < .66 ? mix(C(48.,160.,120.), C(240.,200.,60.), (v-.33)/.33) : mix(C(240.,200.,60.), C(214.,48.,36.), (v-.66)/.34); return mix(c, k*(.35+dot(c, vec3(.9))), f*smoothstep(.015, .09, v)); }
vec3 lampiao(vec2 p){ vec2 l = texture2D(uLuzes, vec2(p.x, uLado-p.y)/uLado).rg; return vec3(1., .56, .22)*l.r*uNoite*(1.-dano(p).r)+vec3(1., .36, .07)*arde(p)*(.35+1.5*uNoite)+uTom[4].rgb*l.g*uBrilho*(.25+1.35*uNoite); }
${FOGO}`;
const SOVERT = COMUM.replace(/float h21[\s\S]*?(?=float alturaEm)/, '').replace(
  /\/\* camada[\s\S]*/,
  '',
);
export const VERT_CHAO = {
  cabeca: SOVERT + 'varying vec2 vP; varying float vH; varying vec3 vNm;\n',
  normal: /* glsl */ `
ivec2 nq = ivec2(position.xz*512.+.5), nm = ivec2(512), nz = ivec2(0); float ne = texelFetch(uAlt, max(nq-ivec2(1,0), nz), 0).r-texelFetch(uAlt, min(nq+ivec2(1,0), nm), 0).r, nn = texelFetch(uAlt, max(nq-ivec2(0,1), nz), 0).r-texelFetch(uAlt, min(nq+ivec2(0,1), nm), 0).r;
vec3 objectNormal = normalize(vec3(ne, 2.*uLado/512., nn)); vNm = objectNormal;`,
  corpo: `float hv = texelFetch(uAlt, ivec2(position.xz*512.+.5), 0).r; vec3 transformed = vec3(position.x*uLado, hv, position.z*uLado); vP = transformed.xz; vH = hv;`,
};
const MARCAS = /* glsl */ `
{ float px = max(length(dFdx(p)), length(dFdy(p)))*uTraco;
  if(uMostra > .5 || uAlvo > .5){ vec2 q = p/uLado*512.+.5+(vec2(vn(p*.3), vn(p*.3+9.))-.5)*1.4; int k = int(texelFetch(uB, ivec2(clamp(q, vec2(0.), vec2(512.))), 0).r*255.+.5); float beira = 0.; for(int i=0;i<4;i++){ vec2 d = i == 0 ? vec2(1,0) : i == 1 ? vec2(-1,0) : i == 2 ? vec2(0,1) : vec2(0,-1); if(int(texelFetch(uB, ivec2(clamp(q+d*max(.7, px*512./uLado*1.5), vec2(0.), vec2(512.))), 0).r*255.+.5) != k) beira = 1.; }
    if(k > 0){ vec3 ck = uCores[min(k, 40)]; bool meu = abs(float(k)-uAlvo) < .5; cor = mix(cor, ck*(.5+dot(cor, vec3(1.))), uMostra*.42+(meu ? .3 : 0.)); if(uMostra > .5 || meu) cor = mix(cor, meu ? vec3(1.,.55,.06) : ck*1.3, beira*.85); } }
  if(uGrade.x > .5){ float d; vec2 q = p/uGrade.y; if(uGrade.x < 1.5){ vec2 s = vec2(1., 1.7320508), a = mod(q, s)-s*.5, b = mod(q-s*.5, s)-s*.5, g = abs(dot(a,a) < dot(b,b) ? a : b); d = .5-max(g.x, dot(g, vec2(.5, .8660254))); } else { vec2 g = abs(fract(q)-.5); d = .5-max(g.x, g.y); } cor = mix(cor, cor*.2, (1.-smoothstep(px*.55, px*1.5, d*uGrade.y))*.6); }
  if(uPincel.w > 0.){ float d = abs(length(p-uPincel.xy)-uPincel.z); cor = mix(cor, vec3(1.), (1.-smoothstep(px, px*2.2, d))*.9); } }`;
export const COR_CHAO = /* glsl */ `
naIlha(vP); vec2 p = vP; vec4 dd = texture2D(uDados, p/uLado*(512./513.)+.5/513.), tr = texture2D(uRuas, vec2(p.x, uLado-p.y)/uLado); float g1 = fb(p*.012), g2 = fb(p*.06+9.), g3 = fb(p*.4+3.), iny = 1.-vNm.y;
float dg = dot(mix(texture2D(uGrama, p/9.).rgb, texture2D(uGrama, mat2(.8,.6,-.6,.8)*p/14.3+.37).rgb, smoothstep(.3,.7,fb(p*.09+21.))), vec3(.333))/.075, dt = dot(texture2D(uTerra, p/6.).rgb, vec3(.333))/.14, dr = dot(texture2D(uRocha, p/14.).rgb, vec3(.333))/.19; vec3 pedra = texture2D(uCalca, p/5.).rgb;
vec3 cor = mix(C(92.,106.,60.), C(122.,122.,74.), smoothstep(.2,.8,g1)); cor = mix(cor, C(74.,92.,50.), smoothstep(.35,.9,g2)*.55); cor *= .6+.4*min(dg, 2.); if(uOnde > 1.5) cor = mix(C(176.,164.,128.), C(58.,92.,70.), smoothstep(.35,.75,g1*.5+g2*.5))*(.7+.35*g3); cor = tom(cor, uTom[0], .115);
float wl = smoothstep(.35,.6,dd.g+(g3-.5)*.15); if(wl > 0.){ vec2 lote = p*.016+vec2(fb(p*.008), fb(p*.008+4.))*.7, li = floor(lote), lf = fract(lote); float lh = h21(li), rl = lh > .5 ? lf.x : lf.y; vec3 campo = lh < .3 ? C(186.,164.,98.) : lh < .55 ? C(116.,132.,66.) : lh < .8 ? C(138.,112.,78.) : C(96.,118.,60.); campo *= .86+.2*sin(rl*190.); campo = tom(campo, uTom[5], .24); campo = mix(uTom[5].a > .5 ? uTom[5].rgb*.45 : C(82.,96.,48.), campo, smoothstep(.0,.05,min(min(lf.x,1.-lf.x),min(lf.y,1.-lf.y)))); cor = mix(cor, campo, wl); }
cor = mix(cor, (uTom[0].a > .5 ? uTom[0].rgb*.6 : C(62.,74.,38.))*(.7+.5*g3), smoothstep(.3,.7,dd.r)*.7);
vec3 barro = mix(C(146.,124.,94.), C(122.,102.,76.), g2)*(.6+.4*min(dt, 2.)), calca = pedra*mix(vec3(1.15,1.08,.98), vec3(.9), g2); barro = tom(barro, uTom[3], .19); calca = tom(calca, uTom[2], .3);
float urb = smoothstep(.3,.7,dd.b+(g3-.5)*.35); cor = mix(cor, mix(barro, cor, smoothstep(.5,.75,g2)*.55), urb*.85); cor = mix(cor, calca*.95, urb*smoothstep(.55,.8,dd.a+(g3-.5)*.2));
float roc = smoothstep(.16,.3,iny+(g3-.5)*.1); cor = mix(cor, tom(mix(C(132.,122.,108.), C(104.,98.,92.), g1)*(.4+.6*dr), uTom[2], .17), roc);
float praia = (1.-smoothstep(.5, 1.5, vH+(g3-.5)*.9))*(1.-urb*.7); cor = mix(cor, tom(C(204.,186.,146.)*(.8+.2*dt), uTom[3], .36), praia); cor = mix(cor, tom(C(104.,96.,78.), uTom[3], .19), smoothstep(.1, -1.6, vH));
vec2 fg = texture2D(uFogo, p/uLado*(512./513.)+.5/513.).rg; float wf = smoothstep(.3,.65,fg.r+(g3-.5)*.4*step(.01,fg.r))*(1.-urb*.6); if(wf > 0.) cor = mix(cor, basalto(p*.05, g1, g3, dr), wf*.93); cor = mix(cor, barro*1.06, smoothstep(.3,.7,tr.g)); cor = mix(cor, calca*1.15, smoothstep(.3,.7,tr.r)); cor *= 1.-.3*smoothstep(.05,.5,tr.b)*(1.-smoothstep(.5,.95,tr.b));
if(uNeva > 0.) cor = mix(cor, NEVE*(.92+.12*g3), smoothstep(.8, .3, g2*.6+g3*.4-uNeva*.5+.12)*uNeva*(1.-smoothstep(.35,.7,iny))*smoothstep(.2,.9,vH)*(1.-.45*max(smoothstep(.3,.7,tr.g), smoothstep(.3,.7,tr.r)))); { vec2 dn = dano(p); cor = mix(cor, C(112.,102.,90.)*(.55+.6*vn(p*1.3)), smoothstep(.12,.7,dn.r+(g3-.5)*.5)*.62); cor = mix(cor, vec3(.012,.010,.009)*(.7+g3), smoothstep(.12,.75,dn.g+(g3-.5)*.55)*.86); } cor *= banho(p); vec3 lume = acender(cor, fg.g, g3, p*.055); cor = calor(cor, p, .62); vec3 brilho = lampiao(p)*(cor*1.7+.004)+lume; ${MARCAS}`;
export const COR_AGUA = /* glsl */ `
naIlha(vP); vec2 p = vP; float fundo = -alturaEm(p); if(fundo < -1.2) discard; float on = fb(p*.05+uTempo*.02), raso = exp(-max(fundo,0.)/1.4); vec3 cor = mix(C(26.,62.,84.), C(44.,92.,104.), exp(-max(fundo,0.)/4.)); cor = mix(cor, C(92.,140.,130.), raso*.7); cor *= .9+.2*on; cor = tom(cor, uTom[4], .1);
float esp = smoothstep(.55, .1, fundo+(vn(p*.6)-.5)*.5)*smoothstep(-.05,.05,fundo)*(1.-uBrilho); cor = mix(cor, vec3(.75,.8,.78), esp*.45); float veu = max(smoothstep(-.02, mix(.9, .25, uBrilho), fundo)*.95, esp*.5), crosta = 0.; if(uBrilho > 0.) crosta = smoothstep(.4, .68, fb(p*.07+vec2(uTempo*.012, 0.)))*(.6+.4*vn(p*.5)); cor *= (1.-crosta*.6*uBrilho)*banho(p); vec3 brilho = lampiao(p)*(.05+.12*vn(p*vec2(.5,2.)+uTempo*.3))+uTom[4].rgb*uBrilho*(1.35-1.15*crosta); ${MARCAS}`;

// ---- casas: uma caixa e um telhado repetidos; janelas, vigas e telhas são desenhadas aqui
export const CASA_V = {
  cabeca:
    'uniform sampler2D uDano; uniform float uLado; attribute vec4 iTam, iSor; attribute vec3 iPar; attribute float aTopo; varying vec3 vL, vNl, vPar; varying vec4 vTam, vSor; varying vec2 vQ, vDn;\n',
  corpo: /* glsl */ `
vec3 transformed = position;
#ifdef ORIENTAL
float ot = position.y; vec2 oa = vec2(.5+.95/iTam.x, .5+.95/iTam.z); transformed = vec3(position.x*mix(oa.x, max(.03, .5-.42*iTam.z/iTam.x), ot), ot*(.4+.6*ot)+aTopo*.85/iTam.y+.02, position.z*mix(oa.y, 0., ot));
#else
if(abs(aTopo) > .5) transformed.x = aTopo*max(.02, .5-iSor.w*.5*iTam.z/iTam.x);
#endif
vDn = vec2(0.); { vec2 dc = texture2D(uDano, vec2(instanceMatrix[3][0], instanceMatrix[3][2])/uLado).rg; vDn = vec2(clamp(dc.r*1.3-iSor.x*.3, 0., 1.), dc.g); } vL = transformed; vNl = normal; vTam = iTam; vSor = iSor; vPar = iPar; vQ = (instanceMatrix*vec4(transformed, 1.)).xz;`,
};
const CASA_F = 'varying vec3 vL, vNl, vPar; varying vec4 vTam, vSor; varying vec2 vQ, vDn;\n';
export const FRAG_CASA = COMUM + CASA_F;
export const COR_PAREDE = /* glsl */ `
naIlha(vQ); bool lado = abs(vNl.x) > .5; float L = lado ? vTam.z : vTam.x, a = (lado ? vL.z : vL.x)*L, y = vL.y*vTam.y-vTam.w, px = max(length(dFdx(vL*vTam.xyz)), length(dFdy(vL*vTam.xyz))), nit = 1.-smoothstep(.16, .5, px), tipo = vSor.y, an = floor(y/2.9), yy = y-an*2.9, n = max(1., floor(L/2.3)), u = (a/L+.5)*n, ci = floor(u), cx = (u-ci-.5)*L/n;
vec3 cor = vPar*(.86+.2*vn(vec2(a, y)*1.3+vSor.x*50.)); cor *= mix(.72, 1., smoothstep(-.6, 1.4, y)); if(y < 0.) cor = C(116.,108.,98.)*(.8+.3*vn(vec2(a,y)*2.));
bool vig = tipo < 1.5 || tipo > 2.5 && tipo < 3.5; float e = .11, viga = 0.; if(vig && vSor.x < .72 && y > 0.){ viga = max(viga, step(abs(abs(a)-L*.5), e*1.3)); viga = max(viga, step(min(yy, 2.9-yy), e*.8)*step(.5, y)); viga = max(viga, step(abs(abs(cx)-L/n*.5), e*.55)*step(2.9, y)); viga = max(viga, step(abs(abs(cx)-(yy-.2)*.42), e*.5)*step(yy, 1.)*step(2.9, y)); } cor = mix(cor, C(72.,50.,34.), viga*nit);
bool porta = !lado && vNl.z > .5 && abs(ci-floor(n*.5)) < .5 && an < .5; float jl = porta ? .55 : .42, ja = porta ? 0. : .95, jt = porta ? 2.05 : 2.05; float jan = step(abs(cx), jl)*step(ja, yy)*step(yy, jt)*step(0., y)*step(an, vSor.z-.5)*(porta ? 1. : step(.16, h21(vec2(ci, an)+vSor.x*31.+(lado ? 7. : 0.)+vNl.x*3.+vNl.z))), mold = step(abs(cx), jl+.12)*step(ja-.12, yy)*step(yy, jt+.12)*step(0., y)*step(an, vSor.z-.5);
cor = mix(cor, C(84.,62.,44.), mold*(jan > .5 ? 1. : 0.)*nit); cor = mix(cor, porta ? C(74.,48.,30.) : C(44.,52.,58.), jan*max(nit, .35));
float acesa = jan*(porta ? 0. : 1.)*step(h21(vec2(ci+an*7., vSor.x*97.+(lado ? 3. : 0.)+vNl.x+vNl.z*2.)), uAcesas)*uNoite; if(vDn.x > .06 || vDn.y > .1) acesa = 0.; if(vDn.y > .05) cor *= mix(1., .16, smoothstep(.1,.8,vDn.y+(vn(vec2(a,y)*.8+vSor.x*7.)-.5)*.7)); if(!gl_FrontFacing) cor *= .45; float cruz = max(step(abs(cx), .035), step(abs(yy-1.5), .035))*nit;
cor = calor(cor, vQ, .3); if(uOnde > 1.5) cor *= banho(vQ+y*.5); vec3 brilho = vec3(1.9,.5,.07)*jan*step(vSor.x, vDn.y*1.25)*vDn.y*(.7+.3*sin(uTempo*9.+a*3.))+vec3(1., .58, .22)*acesa*(1.-cruz)*mix(4.5, 1.05, nit)+lampiao(vQ+vec2(0.))*cor*1.5*exp(-max(y, 0.)*.22);`;
export const COR_TELHADO = /* glsl */ `
naIlha(vQ); float px = max(length(dFdx(vL*vTam.xyz)), length(dFdy(vL*vTam.xyz))), nit = 1.-smoothstep(.12, .4, px); vec3 nt = vNl; bool oit = abs(nt.x) > .9 && vSor.w < .1; float desce = (1.-vL.y)*length(vec2(vTam.y, vTam.z*.5)), a = abs(nt.x) > .9 ? vL.z*vTam.z : vL.x*vTam.x, palha = step(2.5, vSor.y)*step(vSor.y, 3.5)*step(vSor.x, .45);
vec3 cor = diffuse*vColor.rgb; float fil = fract(desce/.42), col = fract(a/.34+floor(desce/.42)*.5); float tom = h21(floor(vec2(a/.34+floor(desce/.42)*.5, desce/.42))+vSor.x*13.); cor *= mix(1., (.78+.34*tom)*(1.-.42*smoothstep(.72,1.,fil))*(1.-.2*step(.9,col)), nit*(1.-palha)); cor *= .84+.3*vn(vec2(a, desce)*.7+vSor.x*40.); if(palha > .5) cor *= .8+.35*vn(vec2(a*7., desce*.8));
if(oit) cor = vPar*(.8+.2*vn(vec2(a, desce)*2.)); cor = mix(cor, cor*.6, step(.965, vL.y)*nit*.7); cor = mix(vec3(dot(cor, vec3(.33))), cor, .72)*.88; if(uNeva > 0. && !oit) cor = mix(cor, NEVE*(.9+.12*vn(vQ*1.3)), uNeva*mix(.35, .88, smoothstep(.75, .3, vn(vQ*.5+vSor.x*9.)*.7+vn(vQ*2.1)*.3-uNeva*.18))*(1.-.75*step(.95, vL.y)*nit)*smoothstep(-.05, .16, vL.y+.05*vn(vQ*2.3))); if(vDn.y > .05) cor *= mix(1., .14, smoothstep(.1,.7,vDn.y+(vn(vec2(a,desce)*.6+vSor.x*9.)-.5)*.6)); cor *= banho(vQ); cor = calor(cor, vQ, .3); vec3 brilho = lampiao(vQ)*cor*.12;`;

// ---- gente
export const GENTE_V = {
  cabeca:
    SOVERT +
    `uniform highp sampler2D uPonte; attribute vec4 iAnda; attribute vec2 iQuem; attribute float aLuz; varying float vLuz, vY; varying vec2 vQ;\n`,
  corpo: /* glsl */ `
float va = length(iAnda.zw), fase = uTempo*(.9+iQuem.y*.5)/max(va, 1.)+iQuem.y*7., tri = abs(fract(fase*.5)*2.-1.)*2.-1., sent = fract(fase*.5) < .5 ? -1. : 1.; vec2 lugar = iAnda.xy+iAnda.zw*tri*.5, dir = iAnda.zw/max(va, .01)*sent; float chao = alturaEm(lugar); vec2 pts = texture2D(uPonte, lugar/uLado).rg; bool alto = iQuem.x > 5.; float ordem = iQuem.x-(alto ? 10. : 0.), pnt = pts.r; if(alto) chao = pts.g; else chao = pnt > -50. ? max(chao, pnt) : chao < 1.1 ? 1.75 : chao;
float some = alto && pts.g < -50. ? 0. : step(ordem, movimento(iAnda.xy)*1.04), leva = step(iQuem.y, .3)*step(.3, uNoite), tam = uPessoa*(.9+.2*fract(iQuem.y*17.))*some; if(aLuz > .5) tam *= leva; vec3 v = position*tam; float pula = abs(sin(uTempo*7.+iQuem.y*40.))*.035*tam;
vec3 transformed = vec3(lugar.x+dir.y*v.x+dir.x*v.z, chao+v.y+pula, lugar.y-dir.x*v.x+dir.y*v.z); vLuz = aLuz; vY = position.y; vQ = lugar;`,
};
export const COR_GENTE = /* glsl */ `
naIlha(vQ); vec3 cor = vY > .8 ? C(198.,150.,118.) : vColor.rgb*(.75+.3*vY); vec3 brilho = vLuz > .5 ? vec3(1.6,.9,.35) : lampiao(vQ)*cor*2.;`;
export const FRAG_GENTE = COMUM + 'varying float vLuz, vY; varying vec2 vQ;\n';
export const LADO_F =
  COMUM +
  `varying vec3 vQ; varying float vT; uniform vec3 uLuzLado; void main(){ float s = vQ.x+vQ.z, y = vQ.y, f = fb(vec2(s*.025, y*.15)); vec3 c = mix(C(92.,72.,54.), C(58.,50.,45.), smoothstep(-2., -22., y-vT+f*9.)); c *= .75+.45*fb(vec2(s*.08, y*.7+f*3.)); c = tom(c, uTom[3], .07); if(vQ.y > vT) c = tom(mix(C(24.,58.,80.), C(60.,120.,134.), smoothstep(-8., 0., y)), uTom[4], .1); gl_FragColor = vec4(c*uLuzLado, 1.); }`;

/** Buracos nas casas destruídas; vai no desenho e na sombra. `parede`: some de cima para baixo. */
export const FURO_CASA = (parede: boolean) =>
  parede
    ? /* glsl */ `if(vDn.x > .05){ bool ld = abs(vNl.x) > .5; float fa = (ld ? vL.z*vTam.z : vL.x*vTam.x), fy = vL.y*vTam.y-vTam.w, fh = vTam.y-vTam.w; if(abs(vNl.y) > .5 || fy > fh*(1.05-vDn.x*(.25+.85*vn(vec2(fa*.45+vSor.x*60., vNl.x*3.+vNl.z*5.+9.))+.18*vn(vec2(fa*2.3, fy*2.3))))) discard; }`
    : /* glsl */ `if(vDn.x > .1){ vec2 ft = vL.xz*vTam.xz; if(vn(ft*.42+vSor.x*70.)*.75+vn(ft*1.7)*.25 < vDn.x*1.25-.08) discard; }`;
/** O mesmo para castelos, muralhas e outros lugares: quanto mais alto, mais cai. */
export const FURO_PECA = /* glsl */ `{ float fq = dano(vQ).r; if(fq > .06 && vAlto > 1.1){ float fs = vQ.x+vQ.y; if(vn(vec2(fs*.16, vAlto*.13))*.7+vn(vec2(fs*.7, vAlto*.6))*.3 < fq*(.22+min(1., vAlto/15.)*.75)) discard; } }`;
