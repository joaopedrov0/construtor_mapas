/** Cores do terreno, da água e da grade, calculadas na placa de vídeo. */
import { TOM } from '../cores';
import { NUBLADO } from '../vida';
import { FOGO } from '../mapa/fogo';
/** Recorte da ilha no céu e a luz que as ondas fazem no fundo do mar. Pede `vn`, `nublado` e `uLado`. */
export const LUGAR = /* glsl */ `uniform float uOnde, uTempo; uniform sampler2D uIlha;
void naIlha(vec2 p){ if(uOnde > .5 && uOnde < 1.5){ vec2 d = p/uLado-.5; if(length(d) > texture2D(uIlha, vec2(atan(d.y, d.x)/6.2831853+.5, .5)).r) discard; } }
float banho(vec2 p){ float s = nublado(p); if(uOnde > 1.5){ vec2 q = p/uLado*1200.; float a = 1.-abs(vn(q*.07+uTempo*.16)-vn(q*.083-uTempo*.13+7.)), b = 1.-abs(vn(q*.17-uTempo*.2+3.)-vn(q*.15+uTempo*.17)); s *= .9+.5*pow(a, 14.)+.22*pow(b, 12.); } return s; }
`;
export const COMUM = /* glsl */ `
uniform highp sampler2D uAlt; uniform sampler2D uCa, uCb, uTracos, uRocha, uGrama, uAreia; uniform float uLado, uY, uNeve; uniform vec2 uGrade; uniform vec4 uPincel; uniform float uTraco; uniform vec4 uTom[7]; uniform float uBrilho;
${TOM}
${NUBLADO}
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
${LUGAR}float fb(vec2 p){ float s = 0., a = .5; for(int i=0;i<5;i++){ s += vn(p)*a; a *= .5; p = mat2(1.62,1.18,-1.18,1.62)*p + 7.3; } return s/.97; }
vec3 C(float r, float g, float b){ return pow(vec3(r,g,b)/255., vec3(2.2)); }
float alturaEm(vec2 p){ vec2 q = clamp(p/uLado, 0., 1.)*512., f = fract(q); ivec2 i = ivec2(q), m = ivec2(512); return mix(mix(texelFetch(uAlt, i, 0).r, texelFetch(uAlt, min(i+ivec2(1,0), m), 0).r, f.x), mix(texelFetch(uAlt, min(i+ivec2(0,1), m), 0).r, texelFetch(uAlt, min(i+ivec2(1,1), m), 0).r, f.x), f.y); }
/* linhas da grade e o anel do pincel, por cima de qualquer cor */
vec3 marcas(vec3 c, vec2 p){
  float px = max(length(dFdx(p)), length(dFdy(p)))*uTraco;
  if(uGrade.x > .5){ float d; vec2 q = p/uGrade.y;
    if(uGrade.x < 1.5){ vec2 s = vec2(1., 1.7320508), a = mod(q, s)-s*.5, b = mod(q-s*.5, s)-s*.5, g = abs(dot(a,a) < dot(b,b) ? a : b); d = .5-max(g.x, dot(g, vec2(.5, .8660254))); }
    else { vec2 g = abs(fract(q)-.5); d = .5-max(g.x, g.y); }
    d *= uGrade.y; float gr = clamp(uGrade.y/px/120., 1., 2.4); c = mix(c, c*.25, (1.-smoothstep(px*.55*gr, px*1.5*gr, d))*.62); }
  if(uPincel.w > 0.){ float d = abs(length(p-uPincel.xy)-uPincel.z); c = mix(c, vec3(1.), (1.-smoothstep(px, px*2.2, d))*.9); }
  return c; }
${FOGO}`;
export const VERT_TERRENO = /* glsl */ `
ivec2 iq = ivec2(position.xz*512.+.5); float hv = texelFetch(uAlt, iq, 0).r; vec3 transformed = vec3(position.x*uLado, hv*uY, position.z*uLado);`;
export const NORMAL_TERRENO = /* glsl */ `
ivec2 nq = ivec2(position.xz*512.+.5), nm = ivec2(512), nz = ivec2(0);
float ne = texelFetch(uAlt, max(nq-ivec2(1,0), nz), 0).r-texelFetch(uAlt, min(nq+ivec2(1,0), nm), 0).r, nn = texelFetch(uAlt, max(nq-ivec2(0,1), nz), 0).r-texelFetch(uAlt, min(nq+ivec2(0,1), nm), 0).r;
vec3 objectNormal = normalize(vec3(ne*uY, 2.*uLado/512., nn*uY));`;
/** Preenche `cor`, `aspero` e `agua`, a partir de vP (km), vH (m) e vNm (normal). */
export const COR_TERRENO = /* glsl */ `
naIlha(vP); vec2 p = vP, u = p*60./uLado; vec4 ca = texture2D(uCa, p/uLado*(512./513.)+.5/513.), cb = texture2D(uCb, p/uLado*(512./513.)+.5/513.), tr = texture2D(uTracos, vec2(p.x, uLado-p.y)/uLado);
float g1 = fb(u*.35), g2 = fb(u*1.7+9.), g3 = fb(u*6.+3.), iny = 1.-vNm.y;
#define W(m) smoothstep(.34, .66, (m)+(g2-.5)*.5*step(.004, m))
vec3 tg = texture2D(uGrama, u*.55).rgb, tr1 = texture2D(uRocha, u*.42).rgb, tr2 = texture2D(uRocha, mat2(.8,.6,-.6,.8)*u*.13).rgb, ta = texture2D(uAreia, u*.5).rgb;
float dg = dot(tg, vec3(.333))/.075, dr = dot(tr1, vec3(.333))/.19*.55+dot(tr2, vec3(.333))/.19*.45, da = dot(ta, vec3(.333))/.29;
vec3 cor = mix(C(90.,104.,60.), C(122.,122.,76.), smoothstep(.15,.85,g1)); cor = mix(cor, C(72.,88.,50.), smoothstep(.3,.95,g2)*.55);
if(uOnde > 1.5) cor = mix(C(176.,164.,128.), C(58.,92.,70.), smoothstep(.35,.75,g1*.5+g2*.5))*(.8+.35*g3);
cor = tom(mix(cor, C(164.,142.,90.), W(ca.a)*(.8+.2*g3)), uTom[0], .2);
float wl = W(cb.g); if(wl > 0.){ vec2 lote = u*1.5+vec2(fb(u*.7), fb(u*.7+4.))*.5, li = floor(lote), lf = fract(lote); float lh = h21(li), rl = lh > .5 ? lf.x : lf.y; vec3 campo = lh < .3 ? C(178.,158.,96.) : lh < .55 ? C(116.,128.,68.) : lh < .8 ? C(140.,116.,80.) : C(92.,112.,60.); campo *= .9+.18*sin(rl*52.); campo = tom(campo, uTom[5], .3); campo = mix(uTom[5].a > .5 ? uTom[5].rgb*.45 : C(84.,96.,48.), campo, smoothstep(.0,.05,min(min(lf.x,1.-lf.x),min(lf.y,1.-lf.y)))); cor = mix(cor, campo, wl); }
float wp = W(ca.b); float poca = 0.; if(wp > 0.) poca = smoothstep(.52,.6,fb(u*2.6+20.))*wp; cor = mix(cor, tom(mix(C(84.,90.,54.), C(62.,72.,46.), g3), uTom[0], .2), wp);
cor *= mix(1., .55+.45*dg, .6);
float wd = W(ca.r); if(wd > 0.){ float duna = sin((u.x*.7+u.y)*7.+fb(u*.8)*9.); vec3 areia = mix(C(214.,184.,130.), C(196.,158.,104.), g1)*(1.+duna*.05)*(.75+.25*da); areia = tom(areia, uTom[6], .33); cor = mix(cor, areia, wd); }
cor = mix(cor, (uTom[1].a > .5 ? uTom[1].rgb*.6 : C(56.,70.,34.))*(.7+.5*g3), W(cb.a)*.85);
vec3 rocha = mix(C(132.,122.,108.), C(104.,98.,92.), g1)*(.35+.65*dr); rocha = mix(rocha, rocha*vec3(1.22,.98,.78), wd); rocha = tom(rocha, uTom[2], .3);
float alto = smoothstep(1300., 2100., vH+(g2-.5)*900.), wr = max(W(cb.r), max(alto, smoothstep(.10, .26, iny+(g3-.5)*.12))); cor = mix(cor, rocha, wr);
float praia = (1.-smoothstep(10., 26., vH+(g3-.5)*14.))*(1.-smoothstep(.02,.08,iny)); cor = mix(cor, tom(C(216.,198.,156.)*(.75+.25*da), uTom[6], .55), praia);
cor = mix(cor, tom(C(150.,138.,108.), uTom[3], .25), smoothstep(0., -60., vH));
vec2 fg = texture2D(uFogo, p/uLado*(512./513.)+.5/513.).rg; float wf = W(fg.r); if(wf > 0.) cor = mix(cor, basalto(u, g1, g3, dr), wf*.94);
float ws = W(ca.g)*(1.-smoothstep(.3,.5,iny+(g3-.5)*.1)); if(uNeve > 0.) ws = max(ws, smoothstep(-260., 320., vH-uNeve+(g2-.5)*700.)*(1.-smoothstep(.42,.72,iny+(g3-.5)*.2))*(1.-.9*wf)); cor = mix(cor, C(236.,240.,246.)*(.93+.1*g3), ws);
if(uNeva > 0.){ float nv = smoothstep(.75, .25, g2*.7+g3*.3-uNeva*.45+.12)*uNeva*(1.-smoothstep(.45,.75,iny)); cor = mix(cor, C(232.,237.,244.)*(.93+.1*g3), nv*.9); }
float aspero = mix(.95, .8, ws), lago = smoothstep(.42,.5, cb.b+(g2-.5)*.06), rio = smoothstep(.42,.58, tr.r), agua = max(max(lago, rio), poca*.8); if(uOnde > 1.5) agua *= .25+.75*uBrilho; /* debaixo da água, rios e lagos viram só sulcos mais escuros */
cor = mix(cor, cor*.55, smoothstep(.08,.4,tr.r)*(1.-rio)*.8);
vec3 via = tom(C(196.,170.,124.), uTom[3], .3); cor = mix(cor, via*(.85+.25*g3), smoothstep(.3,.7,tr.g)*(1.-rio)); cor = mix(cor, via*1.3, smoothstep(.45,.7,tr.b)*(1.-agua)*step(0.,vH)*.85);
float crosta = 0.; if(uBrilho > 0.) crosta = smoothstep(.4,.68, fb(u*2.2))*(.6+.4*vn(u*17.))*uBrilho; cor = mix(cor, tom(mix(C(66.,112.,122.), C(34.,78.,100.), lago*(.6+.3*g1)+rio*(1.-lago)*.3), uTom[4], .11)*(1.-crosta*.6), agua); aspero = mix(aspero, mix(.55, .25, lago), agua);
cor = mix(cor, via*.8, rio*smoothstep(.3,.7,tr.g));
float perto = max(smoothstep(.02,.42,cb.b), max(smoothstep(.02,.4,tr.r), (1.-smoothstep(0.,30.,vH))*.6)); vec3 brilho = uTom[4].rgb*uBrilho*(agua*(.85-crosta*.7)*(1.-smoothstep(.3,.7,tr.g)*rio)+perto*(1.-agua)*.22);
cor *= banho(p); brilho += acender(cor, fg.g*(1.-rio), g3, u*1.7); cor = marcas(cor, p);`;
export const COR_MAR = /* glsl */ `
naIlha(vP); vec2 p = vP, u = p*60./uLado; float fundo = -alturaEm(p), on = fb(u*1.3), raso = exp(-max(fundo,0.)/70.); if(fundo < -40.) discard;
vec3 cor = mix(C(22.,58.,86.), C(38.,92.,112.), exp(-max(fundo,0.)/260.)); cor = mix(cor, C(92.,160.,156.), raso); cor *= .92+.16*on; cor = tom(cor, uTom[4], .11); float crosta = 0.; if(uBrilho > 0.) crosta = smoothstep(.4,.68, fb(u*1.6))*(.6+.4*vn(u*13.))*uBrilho; cor *= 1.-crosta*.6; vec3 brilho = uTom[4].rgb*uBrilho*(.85-crosta*.7);
float esp = smoothstep(22., 4., fundo+(vn(u*9.)-.5)*22.)*smoothstep(-2., 2., fundo)*(1.-uBrilho); cor = mix(cor, vec3(.86,.92,.92), esp*.75);
float rota = smoothstep(.45,.7, texture2D(uTracos, vec2(p.x, uLado-p.y)/uLado).b); cor = mix(cor, vec3(.92), rota*.85);
float veu = max(max(smoothstep(0., 45., fundo)*.96, esp*.8), rota); cor *= nublado(p); cor = marcas(cor, p);`;
export const POS_V = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
/** Quadro final: tom, filtro e fundo. `uParte` diz que pedaço da imagem é este, para a exportação em ladrilhos. */
export const POS_F = /* glsl */ `
varying vec2 vUv; uniform sampler2D uImg; uniform vec2 uPx; uniform vec4 uParte; uniform float uFiltro, uFundo;
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
vec3 tom(vec3 c){ c = max(c, 0.)*1.18; c = (c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); return pow(clamp(c,0.,1.), vec3(1./2.2)); }
vec4 le(vec2 d){ vec4 c = texture2D(uImg, vUv+d*uPx); return vec4(tom(c.rgb/max(c.a,1e-3)), c.a); }
float lu(vec3 c){ return dot(c, vec3(.3,.59,.11)); }
void main(){ vec4 c = le(vec2(0.)); vec3 r = c.rgb; vec2 t = uParte.xy+vUv*uParte.zw;
  if(uFiltro > 1.5) r = vec3(smoothstep(-.02, .98, lu(r)));
  else if(uFiltro > .5){ float l = min(1., lu(r)+max(0., r.b-r.r)*1.15), b = abs(l-lu(le(vec2(1.2,0.)).rgb))+abs(l-lu(le(vec2(0.,1.2)).rgb)); float papel = vn(t*9.)*.5+vn(t*31.)*.3+vn(t*140.)*.2; vec3 tinta = mix(vec3(.27,.17,.09), vec3(.93,.83,.64), smoothstep(.04,.8,l)); r = mix(tinta, r*vec3(1.08,.96,.74), .2)*(.9+.17*papel); r = mix(r, vec3(.25,.15,.08), smoothstep(.07,.3,b)*.55); vec2 v = abs(t-.5)*2.; r *= mix(1., .74, smoothstep(.72,1.05, max(v.x,v.y)+(papel-.5)*.15)); }
  gl_FragColor = vec4(mix(vec3(.114,.125,.141), r, c.a), 1.); }`;
