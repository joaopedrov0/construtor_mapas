/** Desenho das fichas: uma base colorida e um disco em pé, que sempre olha para a câmera. */
import * as THREE from 'three';
import { QUADRADO as Q } from '../modelo';
import type { Motor } from '../motor';
import type { Ficha } from './estado';

const TAM = 256,
  imagens = new Map<string, HTMLImageElement>();
export const iniciais = (n: string) => {
  const l = n.trim().split(/\s+/).filter(Boolean);
  return (l.length > 1 ? l[0][0] + l.at(-1)![0] : (l[0]?.slice(0, 2) ?? '?')).toUpperCase();
};
function pintar(cv: HTMLCanvasElement, f: Ficha, pronta: () => void) {
  const g = cv.getContext('2d')!,
    m = TAM / 2;
  g.clearRect(0, 0, TAM, TAM);
  g.beginPath();
  g.arc(m, m, m - 3, 0, 7);
  g.fillStyle = f.cor;
  g.fill();
  g.save();
  g.beginPath();
  g.arc(m, m, m - 19, 0, 7);
  g.clip();
  g.fillStyle = '#1b2124';
  g.fillRect(0, 0, TAM, TAM);
  if (f.img) {
    let i = imagens.get(f.img);
    if (!i) {
      i = new Image();
      i.src = f.img;
      imagens.set(f.img, i);
    }
    if (i.complete && i.naturalWidth) {
      const k = TAM / Math.min(i.naturalWidth, i.naturalHeight),
        w = i.naturalWidth * k,
        h = i.naturalHeight * k;
      g.drawImage(i, (TAM - w) / 2, (TAM - h) / 2, w, h);
    } else i.addEventListener('load', pronta, { once: true });
  } else {
    g.fillStyle = '#f2f5f4';
    g.font = "600 104px 'Segoe UI', system-ui, sans-serif";
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(iniciais(f.nome), m, m + 6);
  }
  g.restore();
}
interface Peca {
  grupo: THREE.Group;
  disco: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  base: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  aro: THREE.Mesh;
  tex: THREE.CanvasTexture;
  cara: string;
}
const DISCO = new THREE.CircleGeometry(0.5, 48),
  BASE = new THREE.CylinderGeometry(0.44, 0.47, 1, 40).translate(0, 0.5, 0),
  ARO = new THREE.RingGeometry(0.5, 0.57, 48).rotateX(-Math.PI / 2),
  BRANCO = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }),
  OURO = new THREE.MeshBasicMaterial({ color: 0xffc23d, side: THREE.DoubleSide });
export class Fichas {
  pecas = new Map<string, Peca>();
  constructor(private m: Motor) {}
  private nova(): Peca {
    const cv = document.createElement('canvas');
    cv.width = cv.height = TAM;
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    const disco = new THREE.Mesh(
        DISCO,
        new THREE.MeshBasicMaterial({
          map: tex,
          alphaTest: 0.5,
          side: THREE.DoubleSide,
          transparent: true,
        }),
      ),
      base = new THREE.Mesh(BASE, new THREE.MeshBasicMaterial({ transparent: true })),
      aro = new THREE.Mesh(ARO, BRANCO),
      grupo = new THREE.Group();
    grupo.add(disco, base, aro);
    this.m.extra.add(grupo);
    return { grupo, disco, base, aro, tex, cara: '' };
  }
  /** `lugar` diz onde cada ficha está agora, em metros; sem lugar, ela não aparece. */
  por(fs: Ficha[], lugar: (f: Ficha) => THREE.Vector3 | null, sel: string | null, vez?: string) {
    const vivas = new Set(fs.map((f) => f.id));
    for (const [k, q] of this.pecas)
      if (!vivas.has(k)) {
        this.m.extra.remove(q.grupo);
        q.tex.dispose();
        q.disco.material.dispose();
        q.base.material.dispose();
        this.pecas.delete(k);
      }
    const de = this.m.v.inclinada,
      t = this.m.inc,
      az = this.m.az;
    for (const f of fs) {
      let q = this.pecas.get(f.id);
      if (!q) this.pecas.set(f.id, (q = this.nova()));
      const v = lugar(f);
      q.grupo.visible = !!v;
      if (!v) continue;
      const cara = [f.nome, f.cor, f.img?.length, f.img?.slice(-24)].join('|');
      if (q.cara !== cara) {
        q.cara = cara;
        const pinta = () => {
          pintar(q!.tex.image as HTMLCanvasElement, f, pinta);
          q!.tex.needsUpdate = true;
          this.m.desenhar();
        };
        pinta();
      }
      const d = f.tam * Q,
        alto = 0.07;
      q.grupo.position.copy(v);
      q.grupo.rotation.y = az;
      q.base.scale.set(d, alto, d);
      q.base.material.color.set(f.cor).multiplyScalar(0.45);
      const joga = f.id === vez,
        r = joga ? d * 1.14 : d;
      q.aro.material = joga ? OURO : BRANCO;
      q.aro.scale.set(r, 1, r);
      q.aro.position.y = 0.04;
      q.aro.visible = joga || f.id === sel;
      q.disco.material.opacity = q.base.material.opacity = f.oculta ? 0.5 : 1;
      // esticado na altura, ele parece redondo visto de cima na diagonal
      if (de) {
        const l = d * 0.82,
          h = l / Math.sin(Math.max(0.35, t));
        q.disco.rotation.set(0, 0, 0);
        q.disco.scale.set(l, h, 1);
        q.disco.position.set(0, alto + h / 2, 0);
      } else {
        q.disco.rotation.set(-Math.PI / 2, 0, 0);
        q.disco.scale.set(d * 0.92, d * 0.92, 1);
        q.disco.position.set(0, alto + 0.02 + 1.9, 0);
      }
    }
    this.m.desenhar();
  }
}
