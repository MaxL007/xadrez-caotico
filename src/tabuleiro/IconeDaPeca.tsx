// O desenho de cada peça, pequeno, pro registro de lances e o que mais precisar dele. Desenhado aqui (não os símbolos
// ♔♘ do Unicode): a fonte de cada aparelho desenha esses símbolos do jeito dela (finos, como emoji, ou nem desenha), e o
// peão do Unicode virou emoji em muitos celulares. As duas cores com contorno, pra aparecer no fundo escuro e no dourado.

export type TipoDePeca = 'p' | 'n' | 'b' | 'r' | 'q' | 'k'

/** A forma (viewBox 24×24): o que é cheio e os traços de detalhe, na cor do contorno. */
interface Forma {
  cheios: (
    | { d: string }
    | { cx: number; cy: number; r: number }
    | { x: number; y: number; w: number; h: number; rx: number }
  )[]
  tracos?: string[]
  /** Pontos cheios na cor do contorno (o olho do cavalo). */
  pontos?: { cx: number; cy: number; r: number }[]
}

const BASE = { x: 5.6, y: 18.6, w: 12.8, h: 2.8, rx: 1.2 }
const BASE_LARGA = { x: 5.2, y: 18.6, w: 13.6, h: 2.8, rx: 1.2 }

export const FORMAS: Record<TipoDePeca, Forma> = {
  p: {
    cheios: [{ cx: 12, cy: 6.6, r: 3.2 }, { x: 8.9, y: 10.1, w: 6.2, h: 1.9, rx: 0.9 }, { d: 'M9.9 12C9.9 14.8 8.8 16.9 7.6 18.6H16.4C15.2 16.9 14.1 14.8 14.1 12Z' }, BASE],
  },
  r: {
    cheios: [{ d: 'M6.6 3.6H9.1V5.6H10.9V3.6H13.1V5.6H14.9V3.6H17.4V8.4L15.9 9.9V15.8L17.6 18.6H6.4L8.1 15.8V9.9L6.6 8.4Z' }, BASE_LARGA],
    tracos: ['M8.1 9.9H15.9'],
  },
  b: {
    cheios: [
      { cx: 12, cy: 3.5, r: 1.4 },
      { d: 'M12 5.1C8.7 7.5 7.9 10.6 9.3 13.1H14.7C16.1 10.6 15.3 7.5 12 5.1Z' },
      { x: 8.6, y: 13.1, w: 6.8, h: 1.8, rx: 0.8 },
      { d: 'M9.9 14.9C9.9 16.4 9 17.6 7.9 18.6H16.1C15 17.6 14.1 16.4 14.1 14.9Z' },
      BASE,
    ],
    tracos: ['M13.3 7.3L11.2 10.2'],
  },
  q: {
    cheios: [
      { cx: 4.4, cy: 6.6, r: 1.35 },
      { cx: 8.2, cy: 4.5, r: 1.35 },
      { cx: 12, cy: 3.8, r: 1.35 },
      { cx: 15.8, cy: 4.5, r: 1.35 },
      { cx: 19.6, cy: 6.6, r: 1.35 },
      { d: 'M4.9 7.8L7.6 11.6L8.2 5.8L10.2 11L12 5.1L13.8 11L15.8 5.8L16.4 11.6L19.1 7.8L16.9 15.6H7.1Z' },
      { x: 6.8, y: 15.6, w: 10.4, h: 3, rx: 0.9 },
      BASE_LARGA,
    ],
  },
  k: {
    cheios: [
      { d: 'M11.1 1.6H12.9V3.4H14.7V5.2H12.9V7.2H11.1V5.2H9.3V3.4H11.1Z' },
      { d: 'M12 7.6C6.6 7.6 4.6 10.6 6 13.6L7.4 16.3H16.6L18 13.6C19.4 10.6 17.4 7.6 12 7.6Z' },
      { x: 7, y: 16.3, w: 10, h: 2.3, rx: 0.9 },
      BASE_LARGA,
    ],
  },
  n: {
    cheios: [
      { d: 'M7.4 18.6C7.6 16.4 8.3 14.8 9.8 13.4L6.4 14.4C5.4 14.7 4.6 13.9 4.7 12.9C4.8 12.1 5.2 11.5 5.8 10.9L9 6.4L9.7 3.2L11.3 5C15 5.2 18.4 8 18.8 12.6C19 15.2 18.3 17 17.8 18.6Z' },
      BASE,
    ],
    pontos: [{ cx: 9.9, cy: 8.4, r: 0.75 }],
  },
}

/** As cores: a peça branca clara com o contorno escuro; a preta escura com o contorno dourado. */
export const CORES_DA_PECA = { w: { cheio: '#f7f1e4', contorno: '#5c5044' }, b: { cheio: '#1a1410', contorno: '#d4b26a' } } as const

/** O desenho da peça, do tamanho da letra (1em). Com `nome`, é uma imagem com nome (o leitor de tela lê); sem, enfeite. */
export function IconeDaPeca({ tipo, cor, nome, className = 'h-[1.15em] w-[1.15em]' }: { tipo: TipoDePeca; cor: 'w' | 'b'; nome?: string; className?: string }) {
  const forma = FORMAS[tipo]
  const { cheio, contorno } = CORES_DA_PECA[cor]
  return (
    <svg
      viewBox="0 0 24 24"
      className={`inline-block shrink-0 align-[-0.2em] ${className}`}
      {...(nome ? { role: 'img', 'aria-label': nome } : { 'aria-hidden': true })}
      data-peca={tipo}
    >
      <g fill={cheio} stroke={contorno} strokeWidth="1.2" strokeLinejoin="round">
        {forma.cheios.map((parte, i) =>
          'd' in parte ? <path key={i} d={parte.d} /> : 'r' in parte ? <circle key={i} cx={parte.cx} cy={parte.cy} r={parte.r} /> : <rect key={i} x={parte.x} y={parte.y} width={parte.w} height={parte.h} rx={parte.rx} />,
        )}
      </g>
      {forma.tracos?.map((d) => <path key={d} d={d} fill="none" stroke={contorno} strokeWidth="1.1" strokeLinecap="round" />)}
      {forma.pontos?.map((p) => <circle key={`${p.cx}-${p.cy}`} cx={p.cx} cy={p.cy} r={p.r} fill={contorno} />)}
    </svg>
  )
}
