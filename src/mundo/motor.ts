/** Desenha o atlas: papel, costa, climas e fronteiras em WebGL; símbolos, linhas e nomes em uma tela 2D por cima. */
import { ate, tracado, type Ponto } from '../regiao/modelo';
import { fbm } from '../regiao/terreno';
import { ALTU, ENFEITE, LARG, MUDOS, TEXTO, type Linha, type Marco, type Mundo } from './modelo';
import { desenharEscala } from './escala';
import { assentarLinhas, ENTRE, escrever, fonte, type Escrita } from './letras';
import { serra, type Simbolo } from './soltos';
import { distancias, H, SH, SW, W, type Papel } from './papel';
import { quadro, pedaco } from './recorte';
import { doGlobo, noGlobo } from './globo';
import { Ritmo } from '../ritmo';
import { Tinta, type Caixa } from './tinta';
import {
  claridade,
  desenhar as desenho,
  TAM,
  TONS,
  tonsDo,
  VARIA,
  type Nome,
  type Tons,
} from './simbolos';
const VERT = `#version 300 es
void main(){ vec2 p = vec2(gl_VertexID%2, gl_VertexID/2)*4.-1.; gl_Position = vec4(p, 0., 1.); }`,
  FRAG = `#version 300 es
precision highp float; out vec4 o; uniform sampler2D uT, uA, uB, uS, uP, uC, uD; uniform vec2 uLim; uniform float uViva; uniform vec3 uV, uPapel, uMar, uTinta, uAreia, uMata; uniform float uH, uL, uCor, uLisa; uniform vec2 uGrade; uniform vec4 uPincel, uGlobo; uniform vec3 uPais[25];
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fb(vec2 p){ float s = 0., a = .5; for(int i=0;i<4;i++){ s += vn(p)*a; a *= .5; p = mat2(1.62,1.18,-1.18,1.62)*p+7.3; } return s/.94; }
int pn(ivec2 q){ return int(texelFetch(uP, clamp(q, ivec2(0), ivec2(${W - 1}, textureSize(uP, 0).y-1)), 0).r*255.+.5); }
int pais(vec2 p){ vec2 q = p*${W / LARG}-.5, f = fract(q); ivec2 i = ivec2(floor(q)); int a = pn(i), b = pn(i+ivec2(1,0)), c = pn(i+ivec2(0,1)), d = pn(i+ivec2(1,1)); vec4 w = vec4((1.-f.x)*(1.-f.y), f.x*(1.-f.y), (1.-f.x)*f.y, f.x*f.y); float A = w.x+(a==b?w.y:0.)+(a==c?w.z:0.)+(a==d?w.w:0.), B = w.y+(b==c?w.z:0.)+(b==d?w.w:0.), C = w.z+(c==d?w.w:0.); return A >= B && A >= C && A >= w.w ? a : B >= C && B >= w.w ? b : C >= w.w ? c : d; }
/* fundo do mar: bancos de areia, canais e fossas que não seguem a costa */
float raso(vec2 p, vec2 lim, float s){ float m = s; for(int i=0;i<8;i++){ float z = float(i)*.7853982; m += texture(uS,(p+vec2(cos(z),sin(z))*(i%2==0?9.:20.))/lim).r; } m = min(m/9., 0.); vec2 w = p+(vec2(fb(p/60.+3.), fb(p/60.+70.))-.5)*50.; float banco = fb(w/115.+40.), fino = fb(w/30.+11.); return clamp(exp(m/mix(5.,46.,smoothstep(.28,.72,banco)))*mix(.55,1.15,fino)+(banco-.56)*.75*exp(m/90.)+(fino-.5)*.16, 0., 1.); }
void main(){ vec2 p = uV.xy+vec2(gl_FragCoord.x, uH-gl_FragCoord.y)*uV.z; float px = uV.z; vec2 lim = uLim; float gz = 1., capa = 0., beira = 1.; vec3 fundo = vec3(.114,.125,.141);
  if(uGlobo.x > .5){ float r = length(p); beira = 1.-smoothstep(1.-px*1.5, 1., r); if(r >= 1.){ o = uGlobo.w > .5 ? vec4(0.) : vec4(fundo+vec3(.10,.12,.14)*exp(-(r-1.)*9.), 1.); return; } gz = sqrt(1.-r*r); vec3 v = vec3(p.x,-p.y,gz); float c = cos(uGlobo.z), s = sin(uGlobo.z), Y = v.y*c+gz*s, Z = gz*c-v.y*s, la = asin(clamp(Y,-1.,1.)); capa = smoothstep(.9,.985,abs(la)/1.5707963); p = vec2(fract((atan(v.x,Z)+uGlobo.y)/6.2831853+.5)*lim.x, (.5-la/3.1415927)*lim.y); px *= lim.y/3.1415927/max(gz,.3); }
  if(p.x < 0. || p.y < 0. || p.x > lim.x || p.y > lim.y){ o = vec4(.114,.125,.141,1.); return; }
  vec2 uv = p/lim, e = vec2(1.2,0.); float t = texture(uT,uv).r; vec2 g = vec2(texture(uT,(p+e.xy)/lim).r-texture(uT,(p-e.xy)/lim).r, texture(uT,(p+e.yx)/lim).r-texture(uT,(p-e.yx)/lim).r)/2.4; float dc = (t-.5)/max(length(g),.02), terra = smoothstep(-.6*px, .6*px, dc), s = texture(uS,uv).r;
  float n1 = fb(p/150.), n2 = fb(p/34.+9.), n3 = vn(p*1.7)*.5+vn(p*.8)*.5; if(uGlobo.x > .5){ float w = smoothstep(lim.x-160., lim.x, p.x); vec2 r = p-vec2(lim.x,0.); n1 = mix(mix(n1, fb(r/150.), w), .5, capa); n2 = mix(mix(n2, fb(r/34.+9.), w), .5, capa); n3 = mix(n3, .5, capa); } vec2 uw = uv+(vec2(fb(p/9.+5.), fb(p/9.+80.))-.5)*mix(5.,17.,uViva)*smoothstep(2.,20.,s)/lim; vec4 a = texture(uA,uw), b = texture(uB,uw), ex = texture(uC,uw), liv = texture(uD,uw);
  vec3 c = uPapel*(1.+(n2-.5)*mix(.07,.3,uViva)+(n1-.5)*.24*uViva);
  if(uCor > .8 && uLisa < .5) c = mix(c, vec3(.80,.85,.62), .55*smoothstep(.35,.65,n1));
  c = mix(c, uAreia, a.r*(.26+.2*uCor)*step(.01,uCor)); c = mix(c, mix(vec3(.985,.975,.945), vec3(.97,.985,1.), step(.8,uCor))*(1.-.07*(1.-n2)), a.g*.95*step(.01,uCor)); c = mix(c, mix(c, uMata, .55)*.93, a.b*.6*uCor); c = mix(c, vec3(.86,.80,.52), a.a*.3*uCor); c = mix(c, uMata, max(b.b,b.a)*.42*uCor); c = mix(c, uAreia*.9, b.r*.2*uCor);
  float cor = step(.01,uCor); if(ex.r > .01){ float f = smoothstep(.055,.0,abs(fb(p/19.+60.)-.5)); c = mix(c, mix(vec3(.55,.50,.45)*(.78+.45*n2), vec3(.27,.23,.21), f*.6), ex.r*.88*cor); }
  if(ex.g > .01){ float f = smoothstep(.034,.0,abs(fb(p/27.+20.)-.5))*smoothstep(.42,.62,n1+ex.g*.2); c = mix(c, mix(vec3(.31,.25,.23)*(.7+.6*n2), vec3(.96,.42,.12), f*.9), ex.g*.92*cor); }
  c = mix(c, uTinta, (ex.r+ex.g)*.13*(1.-cor)); if(liv.a > .004) c = mix(c, liv.rgb/liv.a*(.86+.28*n2), liv.a*mix(.3,.88,cor));
  if(uViva > .5 && terra > .0){ vec2 q = p/13.; float r0 = fb(q), rx = fb(q+vec2(.12,0.)), ry = fb(q+vec2(0.,.12)); float re = clamp(1.+((rx-r0)*1.5+(ry-r0)*.9)*1.5, .8, 1.16); c *= mix(vec3(re), mix(vec3(.80,.87,.95), vec3(1.03), smoothstep(.86,1.04,re)), a.g*.72); c *= .93+.14*vn(p*2.3); }
  float borda = smoothstep(26., 0., s); c *= 1.-borda*.13*min(1.,uCor*1.6);
  vec2 q = p+(vec2(vn(p*.16), vn(p*.16+50.))-.5)*5.; int k = pais(q); float perto = 0., linha = 0.;
  for(int i=0;i<8;i++){ float z = float(i)*.7853982; vec2 d = vec2(cos(z), sin(z)); if(pais(q+d*max(1.1*uL, px*.8)) != k) linha += .34; for(int r=1;r<4;r++) if(pn(ivec2((q+d*float(r)*3.6*uL)*${W / LARG})) != k) perto += 1./24.; }
  if(k > 0){ vec3 cp = uPais[min(k,24)]; float f = uCor > 0. ? .2 : 0.; c = mix(c, c*mix(vec3(1.), cp*1.25, .75), f+min(perto*1.5,.75)*(uCor > 0. ? 1. : 0.)); } float tr = step(.38, fract((p.x+p.y*.7+vn(p*.05)*30.)/(9.*uL))); c = mix(c, uTinta, min(linha,1.)*tr*.8*smoothstep(1.5,4.,dc)*smoothstep(1.,6.,s));
  vec3 m = uMar*(1.+(n1-.5)*.1+(n2-.5)*.04); m = mix(m, m*vec3(.86,.93,.97), smoothstep(10.,150.,-s)*.8*uCor); if(uViva > .5){ float ra = raso(p, lim, s), onda = fb(vec2(p.x/7.+n2*4., p.y/2.6)); vec3 fundo2 = uMar*mix(.5,.86,smoothstep(.25,.75,n1*.65+n2*.35)); m = mix(fundo2, uMar*1.18+vec3(.02,.05,.05), smoothstep(.05,.45,ra)); m = mix(m, mix(uMar, vec3(.56,.80,.74), .62), smoothstep(.42,1.,ra)*.8); m *= .95+.1*onda; m *= .97+.06*n3; m = mix(m, vec3(.86,.94,.90), smoothstep(4.2,1.2,-s+(vn(p*.35)-.5)*3.)*smoothstep(.35,.7,vn(p*.12+9.))*.5); } float rs = -s+(vn(p*.09)-.5)*2.5; for(int i=0;i<4;i++){ float d = 4.5+float(i)*5.+float(i*i)*.7; m = mix(m, uTinta, (1.-smoothstep(.35*uL, .35*uL+max(px,.5), abs(rs-d)))*(.5-.11*float(i))*smoothstep(-.2,.35,vn(p*.045+float(i)*7.)-.12)*(1.-uViva)); }
  c = mix(m, c, terra); c = mix(c, uTinta, (1.-smoothstep(.75*uL, .75*uL+px*1.2, abs(dc)))*mix(.92,.6,uViva));
  c *= .955+.09*n3; if(uGlobo.x < .5 && uCor > 0. && uCor < .8){ vec2 v = abs(uv-.5)*2.; c *= mix(1., .8, smoothstep(.75,1.08, max(v.x,v.y)+(n1-.5)*.25)); c *= 1.-.1*smoothstep(.62,.8,fb(p/210.+30.)); }
  float esp = px*max(1.,uL); if(uGrade.x > .5){ float d; vec2 w = p/uGrade.y; if(uGrade.x < 1.5){ vec2 z = vec2(1.,1.7320508), A = mod(w,z)-z*.5, B = mod(w-z*.5,z)-z*.5, G = abs(dot(A,A)<dot(B,B)?A:B); d = .5-max(G.x, dot(G,vec2(.5,.8660254))); } else { vec2 G = abs(fract(w)-.5); d = .5-max(G.x,G.y); } c = mix(c, uTinta, (1.-smoothstep(px*.5, px*1.4, d*uGrade.y))*.4); }
  if(uPincel.w > 0.){ float d = abs(length(p-uPincel.xy)-uPincel.z); c = mix(c, vec3(.1), (1.-smoothstep(px*1.5,px*3.,d))*.6); c = mix(c, vec3(1.), 1.-smoothstep(px*.7,px*1.6,d)); }
  if(uGlobo.x > .5){ vec2 g = abs(fract(vec2(p.x/125., p.y/(lim.y/6.))+.5)-.5)*vec2(125.,lim.y/6.); vec2 lg = vec2(px*.75/max(.08, cos((.5-p.y/lim.y)*3.1415927)), px); float lin = max((1.-smoothstep(lg.x*.4,lg.x*1.3,g.x))*(1.-capa), 1.-smoothstep(lg.y*.4,lg.y*1.3,g.y)); c = mix(c, uTinta, lin*.17); vec2 s = uV.xy+vec2(gl_FragCoord.x, uH-gl_FragCoord.y)*uV.z; float luz = dot(vec3(s.x,s.y,gz), normalize(vec3(-.45,-.5,.9))); c *= mix(.42, 1.06, smoothstep(-.25,.85,luz)); c = mix(c, c*vec3(.72,.78,.86), pow(1.-gz,3.)*.8); if(uGlobo.w > .5){ o = vec4(c, beira); return; } c = mix(fundo+vec3(.10,.12,.14), c, beira); }
  o = vec4(c, 1.); }`;
export interface Extras {
  selecao?: string | null;
  tracado?: { pontos: Ponto[]; rotulo?: string; regua?: boolean } | null;
  pincel?: { p: Ponto; raio: number } | null;
  nomes?: boolean;
  grade?: boolean;
  /** contorno dos pedaços marcados como região */ regioes?: boolean;
}
const LETRA: Partial<Record<Marco['tipo'], number>> = {
  capital: 15,
  cidade: 12.5,
  porto: 12.5,
  vila: 11,
  nome: 21,
  mar: 21,
  titulo: 40,
  regiao: 13,
};
type Solta = Simbolo & { giro?: number; tema?: Marco['tema'] };
/** Quanto o nome de um lugar desce, em tamanhos da letra, para a primeira linha não subir no desenho. */
const abaixo = (q: Marco) => 0.62 + ((q.nome.split('\n').length - 1) * ENTRE) / 2;
/** Cor e contorno do nome. Com cor escolhida, o contorno é o oposto dela. */
const contornoDe = (t: Tons) => (q: Marco) => {
  if (q.cor) return { cor: q.cor, halo: claridade(q.cor) < 0.5 ? '#f7efdc' : '#1f1a14' };
  return q.tipo === 'mar'
    ? { cor: t.nomeMar, halo: t.haloMar ?? t.mar }
    : { cor: t.letra ?? t.tinta, halo: t.halo ?? t.papel };
};
const rgb = (h: string): [number, number, number] =>
  [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as [number, number, number];
export class Motor {
  v = { x: 0, y: 0, z: 1 };
  /** visto como globo: longitude e latitude do meio, em radianos */ globo = false;
  g = { lon: 0, lat: 0.3, z: 1 };
  larg = 1;
  altu = 1;
  extras: Extras = {};
  quadros = 0;
  aoDesenhar: (() => void) | null = null;
  simbolos: Simbolo[] = [];
  private m: Mundo | null = null;
  tons: Tons = TONS.pergaminho;
  private gl: WebGL2RenderingContext;
  readonly ritmo: Ritmo;
  private prog: WebGLProgram;
  private tex: Record<string, WebGLTexture> = {};
  private pedido = 0;
  private fundo = new Image();
  private feitos = new Map<string, HTMLCanvasElement>();
  s = new Float32Array(SW * SH);
  private ultimo = 0;
  private altura = ALTU;
  private espera = 0;
  private linhas = new Map<Linha, Ponto[]>();
  private caixas: Caixa[] = [];
  private tinta = new Tinta(() => {
    this.pedir();
  });
  constructor(
    private tela: HTMLCanvasElement,
    private cima: HTMLCanvasElement,
    public p: Papel,
  ) {
    const gl = (this.gl = tela.getContext('webgl2', { antialias: false, alpha: false })!);
    if (!gl) throw new Error('Este navegador não tem WebGL 2, necessário para desenhar o mapa.');
    this.ritmo = new Ritmo(gl, () => {
      this.pedir();
    });
    const pr = (this.prog = gl.createProgram());
    for (const [t, c] of [
      [gl.VERTEX_SHADER, VERT],
      [gl.FRAGMENT_SHADER, FRAG],
    ] as const) {
      const s = gl.createShader(t)!;
      gl.shaderSource(s, c);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
        throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
      gl.attachShader(pr, s);
    }
    gl.linkProgram(pr);
    gl.useProgram(pr);
    gl.bindVertexArray(gl.createVertexArray());
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.getExtension('OES_texture_float_linear');
    ['uT', 'uA', 'uB', 'uS', 'uP', 'uC', 'uD'].forEach((n, i) => {
      const t = (this.tex[n] = gl.createTexture()),
        f = n === 'uP' ? gl.NEAREST : gl.LINEAR;
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.uniform1i(gl.getUniformLocation(pr, n), i);
    });
  }
  private u(n: string) {
    return this.gl.getUniformLocation(this.prog, n);
  }
  descartar() {
    cancelAnimationFrame(this.pedido);
    clearTimeout(this.espera);
    this.tinta.descartar();
    this.ritmo.descartar();
    Object.values(this.tex).forEach((t) => this.gl.deleteTexture(t));
    this.gl.deleteProgram(this.prog);
  }
  medir(w: number, h: number) {
    if (!w || !h) return;
    const k = Math.min(devicePixelRatio, 2);
    this.larg = w;
    this.altu = h;
    for (const c of [this.tela, this.cima]) {
      c.width = w * k;
      c.height = h * k;
    }
    this.pedir();
  }
  pedir() {
    if (!this.pedido)
      this.pedido = requestAnimationFrame(() => {
        this.pedido = 0;
        this.desenhar();
      });
  }
  private enviar() {
    const { gl, p } = this,
      manda = (i: number, a: number, f: number, d: Uint8Array) => {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.texImage2D(gl.TEXTURE_2D, 0, a, W, H, 0, f, gl.UNSIGNED_BYTE, d);
      };
    manda(0, gl.R8, gl.RED, p.t);
    manda(1, gl.RGBA8, gl.RGBA, p.a);
    manda(2, gl.RGBA8, gl.RGBA, p.b);
    manda(4, gl.R8, gl.RED, p.p);
    manda(5, gl.RGBA8, gl.RGBA, p.c);
    manda(6, gl.RGBA8, gl.RGBA, p.d);
  }
  /** Refaz o que depende da costa e dos climas: ondas do litoral e símbolos. */
  private refazer() {
    clearTimeout(this.espera);
    this.espera = 0;
    const { gl } = this;
    this.s = distancias(this.p.t);
    gl.activeTexture(gl.TEXTURE3);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, SW, SH, 0, gl.RED, gl.FLOAT, this.s);
    this.semear();
    this.ultimo = performance.now();
    this.pedir();
  }
  papelMudou(fim = true) {
    this.enviar();
    // desfazer também troca o formato do papel
    if (this.altura !== ALTU) this.enquadrar();
    this.altura = ALTU;
    if (fim || performance.now() - this.ultimo > 140) this.refazer();
    else if (!this.espera) this.espera = window.setTimeout(() => this.refazer(), 140);
    this.pedir();
  }
  mostrar(m: Mundo) {
    const a = this.m;
    this.m = m;
    if (a?.estilo !== m.estilo || a.cores !== m.cores) {
      this.feitos.clear();
      this.tons = tonsDo(m);
    }
    if (a?.fundo?.img !== m.fundo?.img) this.trocarFundo(m.fundo?.img);
    if (a?.linhas !== m.linhas)
      this.linhas = new Map(
        m.linhas.map((l) => [
          l,
          tracado({ tipo: l.tipo === 'rio' ? 'rio' : 'estrada', pontos: l.pontos }, 20),
        ]),
      );
    if (a && (a.linhas !== m.linhas || a.marcos !== m.marcos)) this.semear();
    this.pedir();
  }
  private trocarFundo(img?: string) {
    this.fundo = new Image();
    this.fundo.onload = () => {
      this.pedir();
    };
    if (img) this.fundo.src = img;
  }
  /** A imagem de decalque entra entre o papel e a tinta: dá para ver o que já foi desenhado. */
  private decalcar(c: CanvasRenderingContext2D, k: number) {
    const f = this.m?.fundo,
      { v } = this;
    if (!f?.ver || !this.fundo.naturalWidth) return;
    c.setTransform(k * v.z, 0, 0, k * v.z, -v.x * v.z * k, -v.y * v.z * k);
    c.globalAlpha = f.opac;
    c.drawImage(this.fundo, f.x, f.y, f.w, f.w * f.prop);
    c.globalAlpha = 1;
  }
  caminho(l: Linha) {
    return this.linhas.get(l) ?? [];
  }
  distancia(x: number, y: number) {
    return this.s[
      Math.max(0, Math.min(SH - 1, Math.floor((y / ALTU) * SH))) * SW +
        Math.max(0, Math.min(SW - 1, Math.floor((x / LARG) * SW)))
    ];
  }
  /** Espalha montanhas, árvores e dunas conforme a densidade pintada, longe de rios e cidades. */
  private semear() {
    const { p } = this,
      r: Simbolo[] = [],
      casas = (this.m?.marcos ?? [])
        .filter((q) => !TEXTO.includes(q.tipo))
        .map((q) => ({ x: q.x, y: q.y, r: TAM[q.tipo as Nome] * (q.tamanho ?? 1) * 0.5 })),
      LJ = Math.ceil(ALTU / 5),
      ocupa = new Uint8Array(300 * LJ);
    for (const l of this.m?.linhas ?? [])
      if (l.tipo !== 'rota' && l.tipo !== 'serra')
        for (const q of this.caminho(l))
          for (let a = -1; a <= 1; a++)
            for (let b = -1; b <= 1; b++) {
              const i = Math.floor((q.x + a * 2.5) / 5),
                j = Math.floor((q.y + b * 2.5) / 5);
              if (i >= 0 && j >= 0 && i < 300 && j < LJ) ocupa[j * 300 + i] = 1;
            }
    const montes: Simbolo[] = [],
      pode = (x: number, y: number, w: number) =>
        p.terra(x, y) &&
        p.terra(x - w * 0.4, y) &&
        p.terra(x + w * 0.4, y) &&
        casas.every(
          (c) =>
            Math.abs(c.x - x) > c.r + w * 0.42 ||
            y < c.y - c.r - w * 0.1 ||
            y > c.y + c.r * 0.7 + w * 0.8,
        );
    const malha = (
      passo: number,
      alt: number,
      f: (x: number, y: number, a: () => number) => void,
    ) => {
      let s = 1;
      const ac = () => {
        s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x6d2b79f5) | 0;
        return ((s ^ (s >>> 13)) >>> 0) / 4294967296;
      };
      for (let j = 0; j < ALTU / alt; j++)
        for (let i = 0; i < LARG / passo; i++) {
          s = (i * 73856093) ^ (j * 19349663) ^ (passo * 977);
          ac();
          f((i + (j % 2) * 0.5 + ac() * 0.5) * passo, (j + ac() * 0.6) * alt, ac);
        }
    };
    for (const l of this.m?.linhas ?? [])
      if (l.tipo === 'serra')
        montes.push(...serra(l, this.caminho(l), (x, y) => p.camada('neve', x, y) > 0.45));
    const pico = (x: number, y: number, a: () => number): Nome => {
      if (p.camada('neve', x, y) > 0.45) return 'nevada';
      if (p.camada('vulcanica', x, y) < 0.45) return 'montanha';
      return a() < 0.2 ? 'vulcao' : 'escura';
    };
    malha(24, 15, (x, y, a) => {
      const q = p.camada('montanhas', x, y);
      if (q < 0.3 || a() > q * 1.3) return;
      const w = TAM.montanha * (0.62 + q * 0.42 + a() * 0.2);
      if (!pode(x, y, w * 0.8)) return;
      const n = pico(x, y, a);
      montes.push({ n, v: Math.floor(a() * VARIA[n]), x, y, w });
    });
    r.push(...montes);
    const livre = (x: number, y: number, w: number) =>
      montes.every(
        (q) => Math.abs(q.x - x) > (q.w + w) * 0.4 || y < q.y - q.w * 0.75 || y > q.y + w * 0.9,
      );
    malha(26, 17, (x, y, a) => {
      const q = p.camada('colinas', x, y);
      if (q < 0.35 || a() > q * 0.8) return;
      const w = TAM.colina * (0.8 + a() * 0.4);
      if (pode(x, y, w) && livre(x, y, w)) r.push({ n: 'colina', v: Math.floor(a() * 3), x, y, w });
    });
    malha(8.4, 6, (x, y, a) => {
      const f = p.camada('floresta', x, y),
        s = p.camada('selva', x, y),
        q = Math.max(f, s);
      if (
        q < 0.3 ||
        a() > q * 1.2 ||
        ocupa[Math.min(LJ - 1, Math.floor(y / 5)) * 300 + Math.min(299, Math.floor(x / 5))]
      )
        return;
      const n: Nome =
          s > f
            ? 'selva'
            : p.camada('neve', x, y) > 0.3 ||
                fbm(x / 90, y / 90, 3) > 0.55 ||
                Math.abs(y / ALTU - 0.5) > 0.36
              ? 'pinho'
              : 'arvore',
        w = TAM[n] * (0.85 + a() * 0.35);
      if (pode(x, y, w) && livre(x, y, w)) r.push({ n, v: Math.floor(a() * VARIA[n]), x, y, w });
    });
    malha(34, 22, (x, y, a) => {
      for (const [c, n] of [
        ['deserto', 'duna'],
        ['pantano', 'junco'],
        ['devastada', 'galho'],
        ['vulcanica', 'galho'],
      ] as const)
        if (p.camada(c, x, y) > 0.5 && a() < 0.62) {
          const w = TAM[n];
          if (pode(x, y, w) && livre(x, y, w))
            r.push({ n, v: Math.floor(a() * VARIA[n]), x, y, w });
        }
    });
    this.simbolos = r.sort((a, b) => a.y - b.y);
  }
  private figura({ n, v, w, tema }: Solta) {
    const alto = w > TAM[n] * 1.7 && n !== 'rosa',
      k = `${n}${String(v)}${tema ?? ''}${alto ? '+' : ''}`;
    let c = this.feitos.get(k);
    if (!c) this.feitos.set(k, (c = desenho(n, v, this.tons, tema, alto)));
    return c;
  }

  // ---- vista
  private raio() {
    return Math.max(60, Math.min(this.larg / 2 - 60, this.altu / 2 - 118)) * this.g.z;
  }
  private meio() {
    return { x: this.larg / 2, y: this.altu / 2 - 26 };
  }
  /** Liga ou desliga o globo sem perder o lugar para onde se olhava. */
  verGlobo(v: boolean, p?: Ponto) {
    if (v === this.globo) return;
    if (v) {
      const c = p ?? {
        x: this.v.x + this.larg / 2 / this.v.z,
        y: this.v.y + this.altu / 2 / this.v.z,
      };
      this.g = {
        lon: (c.x / LARG - 0.5) * Math.PI * 2,
        lat: Math.max(-1.2, Math.min(1.2, (0.5 - c.y / ALTU) * Math.PI)),
        z: 1,
      };
    }
    this.globo = v;
    if (!v && p) {
      const z = Math.max(this.v.z, 1.6);
      this.v = { z, x: p.x - this.larg / 2 / z, y: p.y - this.altu / 2 / z };
    }
    this.caixas = [];
    this.pedir();
  }
  enquadrar() {
    if (this.globo) {
      this.g.z = 1;
      this.pedir();
      return;
    }
    const z = Math.min((this.larg - 60) / LARG, (this.altu - 190) / ALTU);
    this.v = { z, x: LARG / 2 - this.larg / 2 / z, y: ALTU / 2 - (this.altu / 2 - 8) / z };
    this.pedir();
  }
  tocar(px: number, py: number, fora = false): Ponto | null {
    if (this.globo)
      return doGlobo(
        this.g,
        (px - this.meio().x) / this.raio(),
        (py - this.meio().y) / this.raio(),
      );
    const p = { x: this.v.x + px / this.v.z, y: this.v.y + py / this.v.z };
    return fora || (p.x >= 0 && p.y >= 0 && p.x < LARG && p.y < ALTU) ? p : null;
  }
  naTela(p: Ponto): Ponto {
    return { x: (p.x - this.v.x) * this.v.z, y: (p.y - this.v.y) * this.v.z };
  }
  mover(dx: number, dy: number) {
    if (this.globo) {
      const r = this.raio();
      this.g.lon = (this.g.lon - dx / r) % (Math.PI * 2);
      this.g.lat = Math.max(-1.5, Math.min(1.5, this.g.lat + dy / r));
      this.pedir();
      return;
    }
    const { v } = this;
    v.x = Math.max(-this.larg / 2 / v.z, Math.min(LARG - this.larg / 2 / v.z, v.x - dx / v.z));
    v.y = Math.max(-this.altu / 2 / v.z, Math.min(ALTU - this.altu / 2 / v.z, v.y - dy / v.z));
    this.pedir();
  }
  zoom(f: number, px: number, py: number) {
    if (this.globo) {
      this.g.z = Math.max(0.5, Math.min(10, this.g.z / f));
      this.pedir();
      return;
    }
    const { v } = this,
      z = Math.max(0.25, Math.min(12, v.z / f));
    v.x += px / v.z - px / z;
    v.y += py / v.z - py / z;
    v.z = z;
    this.mover(0, 0);
  }
  achar(px: number, py: number): { tipo: 'marco' | 'linha'; id: string } | null {
    if (this.globo) return null;
    const m = this.m!,
      p = this.tocar(px, py, true)!;
    let d = Infinity,
      id = '';
    for (const b of this.caixas)
      if (px > b.x0 && px < b.x1 && py > b.y0 && py < b.y1) {
        const q = m.marcos.find((k) => k.id === b.id),
          k = q && ENFEITE.includes(q.tipo) ? 2 : 1;
        if (k < d) {
          d = k;
          id = b.id;
        }
      }
    for (const q of m.marcos)
      if (!TEXTO.includes(q.tipo)) {
        const w = TAM[q.tipo as Nome] * (q.tamanho ?? 1),
          z = Math.hypot(p.x - q.x, p.y - q.y) / w;
        if (z < 0.55 && z < d) {
          d = z;
          id = q.id;
        }
      }
    let v = Infinity,
      lin = '';
    for (const l of m.linhas) {
      const z = ate(p, this.caminho(l));
      if (z < v) {
        v = z;
        lin = l.id;
      }
    }
    // o nome de um país cobre muita coisa: a linha bem embaixo do cursor ganha dele
    if (id && !(TEXTO.includes(m.marcos.find((q) => q.id === id)!.tipo) && v < 5 / this.v.z))
      return { tipo: 'marco', id };
    id = lin;
    return v < Math.max(3, 8 / this.v.z) ? { tipo: 'linha', id } : null;
  }

  // ---- quadro
  private base(
    x: number,
    y: number,
    un: number,
    w: number,
    h: number,
    traco: number,
    e: Extras,
    vazado = false,
  ) {
    const { gl } = this,
      m = this.m!,
      t = this.tons,
      g = e.grade === false || this.globo ? 'nenhuma' : m.grade.tipo,
      p = e.pincel;
    gl.viewport(0, 0, w, h);
    gl.uniform3f(this.u('uV'), x, y, un);
    gl.uniform1f(this.u('uH'), h);
    gl.uniform4f(this.u('uGlobo'), +this.globo, this.g.lon, this.g.lat, +vazado);
    gl.uniform1f(this.u('uL'), traco);
    gl.uniform1f(this.u('uCor'), t.cor);
    gl.uniform1f(this.u('uLisa'), +!!t.lisa);
    gl.uniform1f(this.u('uViva'), +(m.estilo === 'pintado'));
    gl.uniform2f(this.u('uLim'), LARG, ALTU);
    for (const [n, c] of [
      ['uPapel', t.papel],
      ['uMar', t.mar],
      ['uTinta', t.tinta],
      ['uAreia', t.areia],
      ['uMata', t.mata],
    ])
      gl.uniform3fv(this.u(n), rgb(c));
    gl.uniform2f(
      this.u('uGrade'),
      { nenhuma: 0, hex: 1, quadrado: 2 }[g],
      (m.grade.km * LARG) / m.km,
    );
    gl.uniform4f(this.u('uPincel'), p?.p.x ?? 0, p?.p.y ?? 0, p?.raio ?? 0, p ? 1 : 0);
    const c = new Float32Array(75).fill(0.5);
    for (const q of m.paises) c.set(rgb(q.cor), q.n * 3);
    gl.uniform3fv(this.u('uPais'), c);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  desenhar() {
    if (!this.m) return;
    this.escalar(this.ritmo.comecar());
    this.compor();
    this.quadros++;
    this.aoDesenhar?.();
    this.ritmo.terminar();
  }
  /** Só o papel perde resolução em placas fracas; símbolos e nomes ficam sempre inteiros. */
  private escalar(parte: number) {
    const w = Math.round(this.cima.width * parte),
      h = Math.round(this.cima.height * parte);
    if (this.tela.width !== w) this.tela.width = w;
    if (this.tela.height !== h) this.tela.height = h;
  }
  private compor() {
    const k = this.cima.width / this.larg,
      kt = this.tela.width / this.larg,
      { v } = this;
    if (this.globo) {
      const R = this.raio(),
        o = this.meio(),
        c = this.cima.getContext('2d')!;
      this.base(
        -o.x / R,
        -o.y / R,
        1 / R / kt,
        this.tela.width,
        this.tela.height,
        Math.max(0.55, Math.min(1, 350 / R)),
        {},
      );
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, this.cima.width, this.cima.height);
      this.penaGlobo(c, o.x * k, o.y * k, R * k, true);
      return;
    }
    this.base(
      v.x,
      v.y,
      1 / v.z / kt,
      this.tela.width,
      this.tela.height,
      Math.max(0.55, Math.min(1, 1.1 / v.z)),
      this.extras,
    );
    const c = this.cima.getContext('2d')!;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, this.cima.width, this.cima.height);
    this.decalcar(c, k);
    const { nomes, regioes } = this.extras;
    this.caixas = this.tinta.passar(
      c,
      { ...v, larg: this.larg, altu: this.altu, k },
      [this.m, this.simbolos, this.tons, nomes, regioes],
      (c, z, area) => this.pena(c, z, { nomes, regioes }, area),
    );
    c.setTransform(k * v.z, 0, 0, k * v.z, -v.x * v.z * k, -v.y * v.z * k);
    this.marcar(c, v.z);
  }
  /** Tudo o que é desenhado à pena, já em unidades do papel. Devolve onde ficou cada nome, em pixels da tela. */
  private pena(
    c: CanvasRenderingContext2D,
    z: number,
    e: Extras,
    vis: { x0: number; y0: number; x1: number; y1: number },
  ) {
    const m = this.m!,
      t: Tons = this.tons,
      caixas: typeof this.caixas = [],
      dentro = (x: number, y: number, r: number) =>
        x + r > vis.x0 && x - r < vis.x1 && y + r > vis.y0 && y - r < vis.y1;
    c.save();
    c.beginPath();
    c.rect(0, 0, LARG, ALTU);
    c.clip();
    c.imageSmoothingQuality = 'high';
    c.lineJoin = c.lineCap = 'round';
    const via = (p: Ponto[], cor: string, l: number, tr: number[] = []) => {
        c.beginPath();
        p.forEach((q) => c.lineTo(q.x, q.y));
        c.strokeStyle = cor;
        c.lineWidth = l;
        c.setLineDash(tr);
        c.stroke();
        c.setLineDash([]);
      },
      agua = t.rio;
    for (const l of m.linhas)
      if (l.tipo === 'rio')
        for (const casca of [true, false]) {
          const p = this.caminho(l),
            n = p.length;
          for (let i = 1; i < n; i += 4) {
            c.beginPath();
            for (let j = i - 1; j < Math.min(n, i + 5); j++)
              if (this.distancia(p[j].x, p[j].y) > -4) c.lineTo(p[j].x, p[j].y);
            c.lineWidth = l.largura * (0.3 + (0.7 * i) / n) + (casca ? 1.1 : 0);
            c.strokeStyle = casca ? t.tinta : agua;
            c.stroke();
          }
        }
    for (const l of m.linhas) {
      const p = this.caminho(l);
      if (l.tipo === 'estrada') via(p, t.telha, l.largura, [6, 4]);
      else if (l.tipo === 'rota') via(p, t.nomeMar, l.largura, [2, 5]);
      else if (l.tipo === 'muralha') {
        via(p, t.tinta, l.largura + 1.4);
        via(p, t.parede, l.largura);
        via(p, t.tinta, l.largura + 2.4, [0.01, 9]);
      }
    }
    const icones = m.marcos
        .filter((q) => !TEXTO.includes(q.tipo))
        .map((q): Solta & { q?: Marco } => ({
          n: q.tipo as Nome,
          v: q.v ?? 0,
          x: q.x,
          y: q.y + (ENFEITE.includes(q.tipo) ? 0.5 : 0.32) * TAM[q.tipo as Nome] * (q.tamanho ?? 1),
          w: TAM[q.tipo as Nome] * (q.tamanho ?? 1),
          tema: q.tema,
          q,
        })),
      todos: (Solta & { q?: Marco })[] = [...this.simbolos, ...icones].sort((a, b) => a.y - b.y);
    for (const s of todos) {
      if (!dentro(s.x, s.y - s.w / 2, s.w)) continue;
      const f = this.figura(s);
      if (s.q?.giro) {
        c.save();
        c.translate(s.q.x, s.q.y);
        c.rotate((s.q.giro * Math.PI) / 180);
        c.drawImage(f, -s.w / 2, s.y - s.q.y - s.w, s.w, s.w);
        c.restore();
      } else c.drawImage(f, s.x - s.w / 2, s.y - s.w * 0.97, s.w, s.w);
    }
    if (e.nomes !== false) {
      const halo = t.halo ?? t.papel,
        doNome = contornoDe(t),
        texto = (
          q: { id: string; nome: string; x: number; y: number },
          tam: number,
          o: Partial<Escrita>,
        ) => {
          const { lx, ly } = escrever(c, q, tam, { cor: t.letra ?? t.tinta, halo, ...o });
          caixas.push({
            id: q.id,
            x0: (q.x - lx - vis.x0) * z,
            x1: (q.x + lx - vis.x0) * z,
            y0: (q.y - ly - vis.y0) * z,
            y1: (q.y + ly - vis.y0) * z,
          });
        };
      for (const l of m.linhas)
        if (l.nome) {
          const p = this.caminho(l),
            i = Math.floor(p.length / 2),
            n = Math.max(2, Math.floor(p.length * 0.12)),
            a = p[Math.max(0, i - n)],
            b = p[Math.min(p.length - 1, i + n)];
          let g = Math.atan2(b.y - a.y, b.x - a.x);
          if (Math.abs(g) > Math.PI / 2) g += Math.PI;
          texto(
            { id: '', nome: l.nome, x: p[i].x + Math.sin(g) * 8, y: p[i].y - Math.cos(g) * 8 },
            l.tipo === 'serra' ? 12 : 9.5,
            {
              italico: true,
              giro: (g * 180) / Math.PI,
              ...(l.tipo === 'rio' || l.tipo === 'rota'
                ? { cor: t.nomeMar, halo: t.letra && t.haloMar }
                : {}),
            },
          );
        }
      caixas.length = 0;
      for (const q of m.marcos) {
        if (!q.nome || MUDOS.includes(q.tipo)) continue;
        if (q.tipo === 'regiao') {
          if (e.regioes === false) continue;
          const w = quadro(m, q, q.lado ?? pedaco(m)),
            k = LETRA.regiao!;
          texto({ id: q.id, nome: q.nome, x: w.x + w.l / 2, y: w.y - k * 0.75 }, k, {
            italico: true,
          });
          continue;
        }
        const tx = TEXTO.includes(q.tipo),
          k = tx ? (q.tamanho ?? 1) : Math.sqrt(q.tamanho ?? 1),
          tam = (LETRA[q.tipo] ?? 11.5) * k;
        if (q.tipo === 'titulo') {
          c.font = fonte(tam, {});
          const w = c.measureText(q.nome).width / 2 + tam * 0.9,
            h = tam * 0.85;
          c.save();
          c.translate(q.x, q.y);
          for (const s of [-1, 1]) {
            c.beginPath();
            c.moveTo(s * (w - 8), -h * 0.55);
            c.lineTo(s * (w + tam * 0.75), -h * 0.55);
            c.lineTo(s * (w + tam * 0.45), h * 0.3);
            c.lineTo(s * (w + tam * 0.75), h * 1.2);
            c.lineTo(s * (w - 8), h * 1.2);
            c.closePath();
            c.fillStyle = t.sombra;
            c.fill();
            c.strokeStyle = t.tinta;
            c.lineWidth = 1.6;
            c.stroke();
          }
          c.beginPath();
          c.rect(-w, -h, w * 2, h * 2);
          c.fillStyle = t.parede;
          c.fill();
          c.lineWidth = 2;
          c.stroke();
          c.lineWidth = 0.8;
          c.strokeRect(-w + 4, -h + 4, w * 2 - 8, h * 2 - 8);
          c.restore();
          texto(q, tam, { cor: q.cor ?? t.tinta, halo: t.parede });
        } else
          texto(
            {
              ...q,
              y: tx ? q.y : q.y + TAM[q.tipo as Nome] * (q.tamanho ?? 1) * 0.36 + tam * abaixo(q),
            },
            tam,
            tx
              ? {
                  largo: q.tipo === 'nome' ? 0.22 : 0.14,
                  italico: q.tipo === 'mar',
                  arco: q.arco,
                  giro: q.giro,
                  opac: q.opac,
                  ...doNome(q),
                  peso: q.tipo === 'mar' ? 400 : 600,
                }
              : { opac: q.opac, ...doNome(q) },
          );
      }
    }
    if (e.regioes !== false)
      for (const q of m.marcos)
        if (q.tipo === 'regiao') {
          const k = quadro(m, q, q.lado ?? pedaco(m));
          c.strokeStyle = t.tinta;
          c.lineWidth = Math.max(1, 1.2 / z);
          c.setLineDash([5, 3.5]);
          c.strokeRect(k.x, k.y, k.l, k.l);
          c.setLineDash([]);
        }
    if (m.moldura) {
      const f = 13;
      c.strokeStyle = t.tinta;
      c.fillStyle = t.parede;
      c.beginPath();
      c.rect(0, 0, LARG, ALTU);
      c.rect(f + 6, f + 6, LARG - 2 * f - 12, ALTU - 2 * f - 12);
      c.fill('evenodd');
      c.lineWidth = 2;
      c.strokeRect(1, 1, LARG - 2, ALTU - 2);
      c.strokeRect(f + 6, f + 6, LARG - 2 * f - 12, ALTU - 2 * f - 12);
      c.lineWidth = 0.8;
      c.strokeRect(5, 5, LARG - 10, ALTU - 10);
      c.strokeRect(f + 2, f + 2, LARG - 2 * f - 4, ALTU - 2 * f - 4);
      c.fillStyle = t.tinta;
      const nx = 30,
        ny = 2 * Math.round(ALTU / 100),
        w = (LARG - 2 * f - 4) / nx,
        h = (ALTU - 2 * f - 4) / ny;
      for (let i = 0; i < nx; i += 2) {
        c.fillRect(f + 2 + i * w, 7, w, f - 7);
        c.fillRect(f + 2 + (i + 1) * w, ALTU - f, w, f - 7);
      }
      for (let i = 0; i < ny; i += 2) {
        c.fillRect(7, f + 2 + i * h, f - 7, h);
        c.fillRect(LARG - f, f + 2 + (i + 1) * h, f - 7, h);
      }
    }
    if (m.escala) desenharEscala(c, m, t);
    c.restore();
    return caixas;
  }
  private marcar(c: CanvasRenderingContext2D, z: number) {
    const { extras: e } = this,
      m = this.m!,
      u = 1 / z,
      fio = (p: Ponto[], tr: number[] = []) => {
        for (const [cor, l, t] of [
          ['rgb(20 16 12 / .75)', 5, []],
          ['#ffc247', 2.5, tr],
        ] as [string, number, number[]][]) {
          c.beginPath();
          p.forEach((q) => c.lineTo(q.x, q.y));
          c.lineJoin = c.lineCap = 'round';
          c.strokeStyle = cor;
          c.lineWidth = l * u;
          c.setLineDash(t.map((v) => v * u));
          c.stroke();
        }
        c.setLineDash([]);
      },
      pontos = (p: Ponto[]) => {
        for (const q of p) {
          c.beginPath();
          c.arc(q.x, q.y, 5 * u, 0, 7);
          c.fillStyle = '#ffc247';
          c.fill();
          c.lineWidth = 2 * u;
          c.strokeStyle = '#1f2426';
          c.stroke();
        }
      };
    const l = m.linhas.find((q) => q.id === e.selecao);
    if (l) {
      fio(this.caminho(l));
      pontos(l.pontos);
    }
    const t = e.tracado;
    if (t?.pontos.length) {
      fio(
        t.regua ? t.pontos : tracado({ tipo: 'estrada', pontos: t.pontos }),
        t.regua ? [9, 7] : [],
      );
      pontos(t.pontos);
      if (t.rotulo) {
        const f = t.pontos[t.pontos.length - 1];
        c.font = `600 ${15 * u}px "Segoe UI", system-ui, sans-serif`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        const w = c.measureText(t.rotulo).width / 2 + 9 * u;
        c.fillStyle = '#1f2426';
        c.beginPath();
        c.roundRect(f.x - w, f.y - 42 * u, w * 2, 26 * u, 7 * u);
        c.fill();
        c.fillStyle = '#fff';
        c.fillText(t.rotulo, f.x, f.y - 29 * u);
      }
    }
    const q = m.marcos.find((k) => k.id === e.selecao);
    if (
      q &&
      q.tipo !== 'titulo' &&
      !MUDOS.includes(q.tipo) &&
      ((q.tipo !== 'nome' && q.tipo !== 'mar') || q.lado)
    ) {
      const w = quadro(m, q, q.lado ?? pedaco(m)),
        a = [
          [w.x, w.y],
          [w.x + w.l, w.y],
          [w.x + w.l, w.y + w.l],
          [w.x, w.y + w.l],
          [w.x, w.y],
        ].map(([x, y]) => ({ x, y }));
      fio(a, [9, 7]);
    }
    if (q) {
      const b = this.caixas.find((k) => k.id === q.id),
        w = TEXTO.includes(q.tipo) ? 0 : TAM[q.tipo as Nome] * (q.tamanho ?? 1),
        a = this.v,
        x0 = Math.min(w ? q.x - w / 2 : Infinity, b ? a.x + b.x0 * u : Infinity) - 5 * u,
        x1 = Math.max(w ? q.x + w / 2 : -Infinity, b ? a.x + b.x1 * u : -Infinity) + 5 * u,
        y0 = Math.min(w ? q.y - w * 0.65 : Infinity, b ? a.y + b.y0 * u : Infinity) - 5 * u,
        y1 = Math.max(w ? q.y + w * 0.4 : -Infinity, b ? a.y + b.y1 * u : -Infinity) + 5 * u;
      if (x1 > x0)
        for (const [cor, s] of [
          ['rgb(20 16 12 / .7)', 5],
          ['#ffc247', 2.5],
        ] as const) {
          c.strokeStyle = cor;
          c.lineWidth = s * u;
          c.beginPath();
          c.roundRect(x0, y0, x1 - x0, y1 - y0, 7 * u);
          c.stroke();
        }
    }
  }
  /** O globo como está na tela, com fundo transparente. */
  fotografarGlobo(w: number) {
    const R = (w / 2) * 0.97,
      s = this.ladrilhar(w, w, (x, y, T) =>
        this.base((x - w / 2) / R, (y - w / 2) / R, 1 / R, T, T, 0.8, {}, true),
      );
    this.penaGlobo(s.getContext('2d')!, w / 2, w / 2, R, true);
    return s;
  }
  /** O mapa inteiro em um PNG. */
  fotografar(w: number, e: Extras) {
    const g = this.globo;
    this.globo = false;
    try {
      const z = w / LARG,
        s = this.ladrilhar(w, Math.round((w * ALTU) / LARG), (x, y, T) =>
          this.base(x / z, y / z, 1 / z, T, T, 0.8, { ...e, pincel: null }),
        ),
        c = s.getContext('2d')!;
      c.scale(z, z);
      this.pena(c, z, { ...e, selecao: null }, { x0: 0, y0: 0, x1: LARG, y1: ALTU });
      return s;
    } finally {
      this.globo = g;
    }
  }
  private ladrilhar(
    w: number,
    h: number,
    faz: (x: number, y: number, T: number) => void,
  ): HTMLCanvasElement {
    const T = 1024,
      { gl } = this,
      s = document.createElement('canvas');
    s.width = w;
    s.height = h;
    const c = s.getContext('2d')!,
      f = gl.createFramebuffer(),
      r = gl.createRenderbuffer(),
      d = new Uint8Array(T * T * 4),
      im = new ImageData(T, T);
    gl.bindRenderbuffer(gl.RENDERBUFFER, r);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, T, T);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, r);
    try {
      for (let y = 0; y < h; y += T)
        for (let x = 0; x < w; x += T) {
          faz(x, y, T);
          gl.readPixels(0, 0, T, T, gl.RGBA, gl.UNSIGNED_BYTE, d);
          for (let j = 0; j < T; j++)
            im.data.set(d.subarray((T - 1 - j) * T * 4, (T - j) * T * 4), j * T * 4);
          c.putImageData(im, x, y);
        }
    } finally {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.deleteFramebuffer(f);
      gl.deleteRenderbuffer(r);
    }
    this.pedir();
    return s;
  }
  /** Linhas, símbolos e nomes deitados sobre o globo. `R` é o raio em pixels; `U`, quantos pixels vale uma unidade do papel no meio dele. */
  private penaGlobo(
    c: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    R: number,
    nomes: boolean,
  ) {
    const m = this.m!,
      t = this.tons,
      U = (R * Math.PI) / ALTU,
      { g } = this,
      agua = t.rio;
    c.save();
    c.lineJoin = c.lineCap = 'round';
    c.imageSmoothingQuality = 'high';
    const via = (p: Ponto[], cor: string, l: number, tr: number[] = []) => {
      c.beginPath();
      let solto = true;
      for (const q of p) {
        const k = noGlobo(g, q.x, q.y);
        if (k.z < 0.06) {
          solto = true;
          continue;
        }
        if (solto) c.moveTo(cx + k.x * R, cy + k.y * R);
        else c.lineTo(cx + k.x * R, cy + k.y * R);
        solto = false;
      }
      c.strokeStyle = cor;
      c.lineWidth = l * U;
      c.setLineDash(tr.map((v) => v * U));
      c.stroke();
      c.setLineDash([]);
    };
    for (const l of m.linhas) {
      const p = this.caminho(l);
      if (l.tipo === 'rio') {
        const s = p.filter((q) => this.distancia(q.x, q.y) > -4);
        via(s, t.tinta, l.largura * 0.75 + 1.1);
        via(s, agua, l.largura * 0.75);
      } else if (l.tipo === 'estrada') via(p, t.telha, l.largura, [6, 4]);
      else if (l.tipo === 'rota') via(p, t.nomeMar, l.largura, [2, 5]);
      else {
        via(p, t.tinta, l.largura + 1.4);
        via(p, t.parede, l.largura);
        via(p, t.tinta, l.largura + 2.4, [0.01, 9]);
      }
    }
    const icones = m.marcos
        .filter((q) => !TEXTO.includes(q.tipo) && q.tipo !== 'rosa')
        .map((q): Solta => {
          const w = TAM[q.tipo as Nome] * (q.tamanho ?? 1);
          return {
            n: q.tipo as Nome,
            v: q.v ?? 0,
            tema: q.tema,
            x: q.x,
            y: q.y + (ENFEITE.includes(q.tipo) ? 0.5 : 0.32) * w,
            w,
            giro: q.giro,
          };
        }),
      todos: Solta[] = [...this.simbolos, ...icones].sort((a, b) => a.y - b.y);
    for (const s of todos) {
      const k = noGlobo(g, s.x, s.y);
      if (k.z < 0.05) continue;
      const w = s.w * Math.max(0.4, Math.min(1.15, k.c / 0.75));
      c.setTransform(k.ex * U, k.ey * U, k.sx * U, k.sy * U, cx + k.x * R, cy + k.y * R);
      if (s.giro) {
        c.translate(0, -w / 2);
        c.rotate((s.giro * Math.PI) / 180);
        c.translate(0, w / 2);
      }
      c.drawImage(this.figura(s), -w / 2, -w * 0.97, w, w);
    }
    if (nomes)
      for (const q of m.marcos) {
        if (!q.nome || MUDOS.includes(q.tipo) || q.tipo === 'titulo' || q.tipo === 'regiao')
          continue;
        const tx = TEXTO.includes(q.tipo),
          mar = q.tipo === 'mar',
          o = noGlobo(g, q.x, q.y);
        if (o.z < -0.3) continue;
        const tam = (LETRA[q.tipo] ?? 11.5) * (tx ? (q.tamanho ?? 1) : Math.sqrt(q.tamanho ?? 1)),
          y0 = tx ? 0 : TAM[q.tipo as Nome] * (q.tamanho ?? 1) * 0.36 + tam * abaixo(q),
          gi = ((q.giro ?? 0) * Math.PI) / 180,
          cs = Math.cos(gi),
          sn = Math.sin(gi);
        c.font = fonte(tam, { italico: mar, peso: mar ? 400 : 600 });
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        const { cor, halo } = contornoDe(t)(q);
        c.fillStyle = cor;
        c.strokeStyle = halo;
        c.lineWidth = tam * (tx ? 0.19 : 0.26);
        const esp = q.tipo === 'nome' ? 0.22 * tam : mar ? 0.14 * tam : 0,
          pos: [string, ReturnType<typeof noGlobo>, number][] = [];
        for (const l of assentarLinhas(c, q.nome, tam, esp, q.arco ?? 0).letras) {
          const a = l.x,
            b = l.y + y0,
            k = noGlobo(
              g,
              q.x + ((a * cs - b * sn) * 0.75) / Math.max(0.3, o.c),
              q.y + a * sn + b * cs,
            );
          if (k.z > 0.1) pos.push([l.l, k, l.g + gi]);
        }
        for (const f of ['strokeText', 'fillText'] as const)
          for (const [l, k, a] of pos) {
            c.globalAlpha = Math.min(1, (k.z - 0.1) * 5) * (q.opac ?? 1);
            c.setTransform(k.ex * U, k.ey * U, k.sx * U, k.sy * U, cx + k.x * R, cy + k.y * R);
            c.rotate(a);
            c[f](l, 0, 0);
          }
        c.globalAlpha = 1;
      }
    c.restore();
  }
}
