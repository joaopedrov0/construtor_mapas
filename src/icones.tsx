/** Ícones de traço, em uma grade de 24. */
const T = {
  sel: 'M5 3l14 8-6 2-3 6z',
  sala: 'M4 4h16v16H4zM4 12h7M15 12h5',
  contorno: 'M4 19V8l8-4 8 6v9z',
  circulo: 'M12 4a8 8 0 1 0 0 16a8 8 0 1 0 0-16',
  parede: 'M3 6h18v12H3zM3 12h18M9 6v6M15 12v6',
  porta: 'M6 21V4h10v17M4 21h16M13 12v1',
  janela: 'M5 4h14v16H5zM12 4v16M5 12h14',
  escada: 'M4 20v-4h4v-4h4V8h4V4h4',
  movel: 'M3 9h18M5 9v10M19 9v10M5 13h14',
  arvore: 'M12 21v-7M12 3l6 11H6z',
  rio: 'M3 8c3-3 6 3 9 0s6 3 9 0M3 15c3-3 6 3 9 0s6 3 9 0',
  relevo: 'M2 19l7-12 4 6 3-4 6 10z',
  telhado: 'M3 13l9-8 9 8M6 11v9h12v-9',
  mapa: 'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4',
  luz: 'M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8M12 1.500v3M12 19.500v3M1.500 12h3M19.500 12h3M4.600 4.600l2.100 2.100M17.300 17.300l2.100 2.100M4.600 19.400l2.100-2.100M17.300 6.700l2.100-2.100',
  lua: 'M19 14A8 8 0 1 1 10 5a6 6 0 0 0 9 9',
  tarde: 'M3 18h18M6 18a6 6 0 0 1 12 0M12 5v3',
  desf: 'M9 7L4 12l5 5M4 12h11a5 5 0 0 1 0 10',
  refa: 'M15 7l5 5-5 5M20 12H9a5 5 0 0 0 0 10',
  gira: 'M20 12a8 8 0 1 1-3-6M20 3v5h-5',
  copia: 'M8 8h12v12H8zM16 8V4H4v12h4',
  lixo: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
  cor: 'M12 3l6 8a6 6 0 1 1-12 0z',
  busca: 'M10 4a6 6 0 1 0 0 12a6 6 0 1 0 0-12M15 15l5 5',
  mais: 'M12 5v14M5 12h14',
  menos: 'M5 12h14',
  ponte: 'M2 16c5-7 15-7 20 0M2 11v8M22 11v8M8 12v5M16 12v5',
  menu: 'M4 7h16M4 12h16M4 17h16',
  baixa: 'M3 10h18M5 10v9M10 10v9M15 10v9M20 10v9M3 15h18',
  chamine: 'M8 20V6h8v14M6 6h12M8 12h8',
  ver: 'M2 12c5-8 15-8 20 0c-5 8-15 8-20 0M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6',
  enq: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5M9 9h6v6H9z',
  dupla: 'M4 5h16v14H4zM12 5v14',
  giraE: 'M4 12a8 8 0 1 0 3-6M4 3v5h5',
  lapis: 'M4 20l1-5L16 4l4 4L9 19zM14 6l4 4',
  globo:
    'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3.5 9.5h17M3.5 14.5h17M12 3c-5 5-5 13 0 18M12 3c5 5 5 13 0 18',
  norte: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 6l3 7H9zM12 13v4',
  deCima: 'M4 8h16M7 13h10M12 21v-5M9 18l3 3 3-3',
  deLado: 'M4 18h16M4 9h11M12 6l3 3-3 3M19 6v6',
  ajustes: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4',
  fecha: 'M6 6l12 12M18 6L6 18',
  abre: 'M6 15l6-6 6 6',
  desce: 'M6 9l6 6 6-6',
  livre: 'M4 20L10 6l10 3M4 20h.01M10 6h.01M20 9h.01',
  pincel: 'M4 20c0-4 2-5 4-5s3 2 3 3c0 2-3 3-7 2M10 14L19 4l2 2-9 10',
  apagar: 'M8 20h12M5 14l9-9 6 6-8 8H9z',
  nivel: 'M3 18h7v-6h11M15 9V4M12.500 6.500L15 4l2.500 2.500',
  muralha: 'M2 20V7h3v3h3V7h3v3h2V7h3v3h3V7h3v13zM10 20v-4h4v4',
  caverna: 'M2 20l3-9 4-5 5-1 5 5 3 10zM8 20c0-5 1-8 4-8s4 3 4 8',
  coluna: 'M7 4h10M7 20h10M9 4v16M15 4v16',
  vao: 'M4 21V4h16v17M8 21V8h8v13',
  pequeno: 'M8 4h8l-1 7a3 3 0 0 1-6 0zM12 14v6M8 20h8',
  cidade: 'M3 20v-8l4-3 4 3v8M11 20V8l4-4 5 4v12M3 20h18M14 12h2M14 16h2M6 15h2',
  castelo: 'M4 20V7h3v2h3V7h4v2h3V7h3v13zM10 20v-5h4v5',
  regua: 'M3 15L15 3l6 6L9 21zM7 11l2 2M10 8l3 3M13 5l2 2',
  hex: 'M12 3l8 4.500v9L12 21l-8-4.500v-9z',
  texto: 'M5 6V4h14v2M12 4v16M9 20h6',
  estrada: 'M8 20L10 4M16 20L14 4M12 6v2M12 11v2M12 16v2',
  pico: 'M3 19l6-11 3 5 3-4 6 10zM7.500 11l1.500 1 1.500-1',
  onda: 'M3 9c3-3 6 3 9 0s6 3 9 0M3 14c3-3 6 3 9 0s6 3 9 0M3 19c3-3 6 3 9 0s6 3 9 0',
  fogo: 'M12 3c.6 4.2 6 6 6 11.2a6 6 0 0 1-12 0c0-2.6 1.5-4 2.2-6.4 1.6.8 2.4 2 2.7 3.5C12.2 9 12.7 6 12 3M12 21c-1.7 0-2.7-1.2-2.7-2.7 0-1.7 1.8-2.4 2.7-4.3.9 1.9 2.7 2.6 2.7 4.3 0 1.5-1 2.7-2.7 2.7',
  ficha: 'M12 3a4 4 0 1 0 0 8a4 4 0 1 0 0-8M5 21c0-5 3-7 7-7s7 2 7 7z',
  dado: 'M12 2l9 5v10l-9 5-9-5V7zM12 2l5 12H7zM7 14l5 8 5-8M3 7l4 7M21 7l-4 7',
  telaDupla: 'M3 4h12v9H3zM9 13v3M6 16h6M18 9h3v11h-9v-1',
  bandeira: 'M6 21V4h11l-3 4 3 4H6',
};
export type NomeIcone = keyof typeof T;
export const Icone = ({ n, t = 20 }: { n: NomeIcone; t?: number }) => (
  <svg
    width={t}
    height={t}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.7}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d={T[n]} />
  </svg>
);
