import { useEffect, useRef, useState } from 'react';
import { Icone, type NomeIcone } from './icones';

export interface Achado {
  nome: string;
  onde: string;
  icone: NomeIcone;
  /** outras palavras que levam aqui */ tambem?: string;
  img?: string;
  fazer: () => void;
}
export const simples = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
/** Todas as palavras digitadas precisam aparecer; quem começa com o texto vem antes. */
export function procurar(l: Achado[], texto: string, max = 9): Achado[] {
  const t = simples(texto.trim()),
    ps = t.split(/\s+/).filter(Boolean);
  if (!ps.length) return [];
  const nota = (a: Achado) => {
    const n = simples(a.nome);
    return n === t ? 0 : n.startsWith(t) ? 1 : n.includes(t) ? 2 : 3;
  };
  return l
    .filter((a) => {
      const h = simples(`${a.nome} ${a.onde} ${a.tambem ?? ''}`);
      return ps.every((p) => h.includes(p));
    })
    .map((a, i) => [nota(a), i, a] as const)
    .sort((a, b) => a[0] - b[0] || a[1] - b[1])
    .slice(0, max)
    .map((q) => q[2]);
}
/** Busca de ferramentas, peças e ajustes, para quem sabe o que quer mas não onde fica. */
export function Achar({ itens, fechar }: { itens: Achado[]; fechar: () => void }) {
  const [t, setT] = useState(''),
    [i, setI] = useState(0),
    ref = useRef<HTMLDivElement>(null),
    l = procurar(itens, t),
    escolhe = (a?: Achado) => {
      if (a) {
        fechar();
        a.fazer();
      }
    };
  useEffect(() => {
    const f = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) fechar();
    };
    addEventListener('pointerdown', f);
    return () => removeEventListener('pointerdown', f);
  }, []);
  return (
    <div ref={ref} className="placa achar" role="dialog" aria-label="Buscar no editor">
      <label className="busca">
        <Icone n="busca" t={18} />
        <input
          autoFocus
          type="search"
          aria-label="O que você procura?"
          placeholder="Mureta, luz, cadeira, exportar…"
          value={t}
          onChange={(e) => {
            setT(e.target.value);
            setI(0);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.stopPropagation();
              fechar();
            } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault();
              setI(Math.max(0, Math.min(l.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1))));
            } else if (e.key === 'Enter') {
              e.preventDefault();
              escolhe(l[i]);
            }
          }}
        />
      </label>
      {l.map((a, j) => (
        <button
          key={a.onde + a.nome + j}
          className={j === i ? 'alvo' : ''}
          onPointerEnter={() => setI(j)}
          onClick={() => escolhe(a)}
        >
          {a.img ? <img src={a.img} alt="" /> : <Icone n={a.icone} t={22} />}
          <span>{a.nome}</span>
          <small>{a.onde}</small>
        </button>
      ))}
      {t.trim() ? (
        !l.length && <p className="nota">Nada com esse nome. Tente outra palavra.</p>
      ) : (
        <p className="nota">
          Digite o nome de uma ferramenta, peça ou ajuste. As setas escolhem e Enter abre.
        </p>
      )}
    </div>
  );
}
