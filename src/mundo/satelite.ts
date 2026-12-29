/** Estilo Satélite: o mundo visto de cima. Serras viram relevo, matas viram manchas e cidades viram manchas urbanas. */
import type { Ponto } from '../regiao/modelo';
import type { Linha, Marco, Mundo, TipoMarco } from './modelo';
import { H, K, W } from './papel';
import { CABECA, FIM, INICIO } from './sombreador';
import type { Simbolo } from './soltos';

/** Raio da mancha urbana no papel. É exagerado: em escala, uma capital não encheria um ponto do mapa. */
const URBANO: Partial<Record<TipoMarco, number>> = {
  capital: 12,
  cidade: 8.5,
  porto: 8,
  vila: 5,
  fortaleza: 4,
  ruina: 3,
  maravilha: 3,
  torre: 2.6,
  templo: 3,
  acampamento: 3,
};
/** Raio que um lugar ocupa neste estilo. Enfeites não aparecem. */
export const raioUrbano = (q: Pick<Marco, 'tipo' | 'tamanho'>, m: Pick<Mundo, 'urbano'>) =>
  (URBANO[q.tipo] ?? 0) * Math.sqrt(q.tamanho ?? 1) * (m.urbano ?? 1);

/** Cone de 0 na beira a 255 no meio, somado aos vizinhos para duas cidades coladas virarem uma só. */
function cone(d: Uint8Array, q: Ponto, raio: number, canal: number) {
  const R = raio * K,
    x = q.x * K,
    y = q.y * K,
    x1 = Math.min(W - 1, x + R);
  for (let j = Math.max(0, Math.ceil(y - R)); j <= Math.min(H - 1, y + R); j++)
    for (let i = Math.max(0, Math.ceil(x - R)); i <= x1; i++) {
      const o = (j * W + i) * 4 + canal;
      d[o] = Math.min(255, d[o] + 255 * Math.max(0, 1 - Math.hypot(i - x, j - y) / R));
    }
}
const linha = new Float32Array(W * 2);
/** Média móvel de uma fila de `n` pontos, a partir de `o` e pulando de `salto` em `salto`. */
function media(d: Uint8Array, raio: number, n: number, o: number, salto: number) {
  const em = (i: number) => d[o + Math.max(0, Math.min(n - 1, i)) * salto];
  let soma = 0;
  for (let i = -raio; i <= raio; i++) soma += em(i);
  for (let i = 0; i < n; i++) {
    linha[i] = soma / (2 * raio + 1);
    soma += em(i + raio + 1) - em(i - raio);
  }
  for (let i = 0; i < n; i++) d[o + i * salto] = linha[i];
}
/** Média com os vizinhos, para a beira de uma pincelada virar encosta e não parede. Só nos canais pedidos. */
export function amaciar(d: Uint8Array, raio: number, canais: number[]) {
  for (const c of [...canais, ...canais]) {
    for (let y = 0; y < H; y++) media(d, raio, W, y * W * 4 + c, 4);
    for (let x = 0; x < W; x++) media(d, raio, H, x * 4 + c, W * 4);
  }
  return d;
}
/** O que o relevo não traz: R mancha urbana, G vulcões, B estradas perto das cidades. */
export function ocupacao(m: Mundo, soltos: Simbolo[], caminho: (l: Linha) => Ponto[]): Uint8Array {
  const d = new Uint8Array(W * H * 4);
  for (const q of m.marcos) {
    const r = raioUrbano(q, m);
    if (r) cone(d, q, r * 1.7, 0);
    if (q.tipo === 'vulcao') cone(d, q, 21 * (q.tamanho ?? 1), 1);
  }
  for (const s of soltos)
    if (s.n === 'vulcao') cone(d, { x: s.x, y: s.y - s.w * 0.25 }, s.w * 0.5, 1);
  for (const q of m.linhas.filter((l) => l.tipo === 'estrada').flatMap(caminho)) cone(d, q, 2, 2);
  return d;
}

export const FRAG_SATELITE = `${CABECA}
uniform sampler2D uE; uniform vec3 uPedra, uSelva;
/* crista em várias oitavas; as menores que um ponto da tela somem, para não virar chuvisco */
float crista(vec2 p, float px){ float s = 0., a = .5, t = 0., o = 15., k = 1.; for(int i=0;i<6;i++){ float w = a*smoothstep(px*1.2, px*3.5, o); float r = 1.-abs(vn(p)*2.-1.); r *= r; s += r*w*k; t += a; k = min(1., r*1.7); p = mat2(1.62,1.18,-1.18,1.62)*p+4.7; a *= .5; o *= .5; } return s/t; }
float alt(vec2 p, vec2 w, float px){ vec2 uv = p/uLim; vec4 b = textureLod(uB,uv,0.); float ar = textureLod(uA,uv,0.).r, v = textureLod(uE,uv,0.).g; float cr = crista((p+w)/15., px);
  float h = b.r*(.30+1.05*cr*(.35+.65*b.r))+b.g*(.06+.26*cr)+.05*cr+ar*.03*vn(vec2(p.x*.22+p.y*.10+w.x*.5, p.y*.62-p.x*.2+w.y*.5))*smoothstep(2.,.5,px);
  float cova = smoothstep(.80,.9,v); return mix(h, h*.35+v*1.05+cr*.32*v*(1.-v), smoothstep(0.,.3,v))-cova*.38; }
void main(){ ${INICIO}
  vec2 w = (vec2(fb(p/26.+3.), fb(p/26.+40.))-.5)*16.; vec4 oc = textureLod(uE,uv,0.); float ep = max(.45, px*.8);
  float h = alt(p,w,px), hx = alt(p+vec2(ep,0.),w,px), hy = alt(p+vec2(0.,ep),w,px); vec3 n = normalize(vec3((h-hx)/ep*8., (h-hy)/ep*8., 1.)); float luz = dot(n, normalize(vec3(-.55,-.6,.75)))/.68;
  /* terra firme: do capim úmido ao seco, sem seguir nenhuma linha */
  float seco = smoothstep(.34,.68,n1*.7+n2*.3); c = mix(uPapel*vec3(.80,.90,.74), uPapel*vec3(1.22,1.10,.98), seco); c *= .9+.2*n2; c *= .94+.12*vn(p*1.3);
  c = mix(c, vec3(.60,.55,.33)*(.85+.3*n2), a.a*.6);
  float ar = smoothstep(.15,.75,a.r+(n2-.5)*.5); c = mix(c, uAreia*(.82+.36*n2), ar*.95);
  c = mix(c, mix(uMata, vec3(.20,.25,.20), .5)*(.8+.5*n2), a.b*.7);
  if(ex.r > .01) c = mix(c, vec3(.36,.32,.28)*(.7+.6*n2), smoothstep(.1,.7,ex.r+(n2-.5)*.4)*.92);
  if(ex.g > .01){ float f = smoothstep(.02,.0,abs(fb(p/21.+20.)-.5))*smoothstep(.5,.66,n1+ex.g*.12); c = mix(c, mix(vec3(.17,.15,.15)*(.7+.6*n2), vec3(.95,.38,.10), f*.75), smoothstep(.1,.7,ex.g+(n2-.5)*.4)*.95); }
  if(liv.a > .004) c = mix(c, liv.rgb/liv.a*(.8+.4*n2), liv.a*.85);
  /* matas: copas miúdas de perto, manchas de longe */
  float mata = max(b.b,b.a), grao = mix(.5, fb(p*1.15+w), smoothstep(1.6,.4,px)); float f = smoothstep(.2,.62, mata+(fb(p/5.+30.)-.5)*.75); vec3 cm = mix(uMata, uSelva, step(b.b,b.a)); c = mix(c, cm*(.56+.34*n2+.68*grao), f*.94*(1.-a.g*.45));
  /* rocha nas encostas e no alto; a mata sobe só até certa altura */
  float inc = 1.-n.z, ro = max(smoothstep(.36,.72,h+(n2-.5)*.25), smoothstep(.12,.42,inc)*smoothstep(.16,.42,h)); vec3 pe = mix(uPedra, uAreia*vec3(.86,.72,.60), ar*.7)*(.74+.42*n2); pe = mix(vec3(dot(pe, vec3(.3,.59,.11))), pe, .62); pe = mix(pe, vec3(.2,.17,.17), max(ex.g*.9, smoothstep(.1,.45,oc.g))); c = mix(c, pe, ro*.9);
  float pico = smoothstep(.98,1.16,h+(n2-.5)*.2)*(1.-ar)*(1.-smoothstep(.05,.3,max(oc.g,ex.g))); c = mix(c, vec3(.93,.95,.98), pico*.85);
  float gelo = smoothstep(.22,.55,a.g+(n2-.5)*.45); c = mix(c, vec3(.93,.955,.985)*(.93+.09*n2), gelo*.95*(1.-ro*.35*smoothstep(.2,.4,inc))*(1.-f*.4));
  float lu = clamp(mix(1., luz, .88), .36, 1.32); c = mix(vec3(dot(c, vec3(.3,.59,.11))), c, .8); c *= mix(vec3(lu), vec3(.62,.72,.88)+lu*vec3(.40,.30,.16), gelo*.7);
  float br = smoothstep(.90,.97,oc.g); c = mix(c, mix(vec3(.75,.16,.04), vec3(1.,.62,.18), smoothstep(.96,1.,oc.g)), br);
  /* cidades: bairros irregulares, com quadras quando se chega perto */
  if(oc.r > .004){ float u = oc.r*1.2+(fb(p/4.2+9.)-.5)*.8+(fb(p/1.3+9.)-.5)*.35+oc.b*.22, mu = smoothstep(.42,.60,u), nu = smoothstep(.72,1.15,u), perto = smoothstep(.17,.05,px); vec2 q = mat2(.92,.39,-.39,.92)*(p+w*.3)*1.7, z = abs(fract(q)-.5), a1 = abs(fract(q*.28+vec2(.2,.6))-.5); float rua = smoothstep(.41,.46,max(z.x,z.y)), via = smoothstep(.45,.49,max(a1.x,a1.y))*smoothstep(.5,.15,px); vec3 cu = mix(vec3(.43,.40,.36), vec3(.66,.64,.61), nu)*(.72+.56*fb(p*.9+3.)); cu *= mix(1., .78+.44*h21(floor(q)), perto); cu = mix(cu, vec3(.34,.33,.31), rua*perto*.75); cu = mix(cu, vec3(.74,.70,.62), via*.45); c = mix(c, vec3(.45,.43,.30), smoothstep(.12,.42,u)*.45); c = mix(c, cu, mu*.97); }
  c = mix(c, vec3(.80,.73,.56), smoothstep(2.2,.2,dc)*.4*(1.-gelo)*step(.45,fb(p/12.)));
  /* fronteiras claras e discretas */
  vec2 q = p+(vec2(vn(p*.16), vn(p*.16+50.))-.5)*5.; int k = pais(q); float linha = 0.; for(int i=0;i<8;i++){ float z = float(i)*.7853982; if(pais(q+vec2(cos(z),sin(z))*max(.8*uL, px*.7)) != k) linha += .34; } c = mix(c, vec3(.97,.94,.80), min(linha,1.)*.6*smoothstep(1.,3.,dc));
  /* mar: plataforma clara, talude e fundo escuro com relevo apagado */
  float ra = raso(p, lim, s), chao = fb(p/42.+w*.05), dx = fb((p+vec2(1.4,1.4))/42.+w*.05); vec3 m = mix(uMar*.62, uMar*1.15, smoothstep(.02,.5,ra)); m *= 1.+(chao-dx)*4.; m = mix(m, mix(uMar, vec3(.20,.55,.58), .6), smoothstep(.45,1.,ra)*.75); m = mix(m, vec3(.45,.72,.68), smoothstep(5.,.5,-s)*smoothstep(.4,.75,n2)*.45); m = mix(m, vec3(.86,.92,.94), smoothstep(1.4,.3,-dc)*.35*vn(p*.8));
  c = mix(m, c, terra); c = mix(c, vec3(.62,.72,.80), .035);
${FIM}`;
