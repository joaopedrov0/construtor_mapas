/** As duas telas do mapa: a cena e, por cima, nomes e marcas. */
import { useEffect, useRef } from 'react';

/** Liga o editor às telas e devolve como desligar. */
export type Ligar = (gl: HTMLCanvasElement, cima: HTMLCanvasElement) => () => void;
interface Medido {
  medir: (w: number, h: number) => void;
}
/** Avisa o motor do tamanho da tela, agora e quando mudar. */
export function acompanhar(c: HTMLCanvasElement, m: Medido) {
  const f = () => {
    m.medir(c.clientWidth, c.clientHeight);
  };
  const ro = new ResizeObserver(f);
  ro.observe(c);
  f();
  return () => {
    ro.disconnect();
  };
}
/** `ligar`: sempre a mesma função. */
export function Palco({ rotulo, ligar }: { rotulo: string; ligar: Ligar }) {
  const gl = useRef<HTMLCanvasElement>(null),
    cima = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (gl.current && cima.current) return ligar(gl.current, cima.current);
  }, [ligar]);
  return (
    <div className="palco">
      <canvas ref={gl} aria-label={rotulo} style={{ touchAction: 'none' }} />
      <canvas ref={cima} className="cima" aria-hidden="true" style={{ pointerEvents: 'none' }} />
    </div>
  );
}
