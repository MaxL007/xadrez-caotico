import type { Square } from 'chess.js'

/** O que as peças de uma cor vestem: peça → parte → opção, como na Personalização. */
export type Vestimenta = Record<string, Record<string, string>>

/** Uma cena do vídeo, no tabuleiro de verdade. Com `lance`, a peça joga (a captura com a arma ou a habilidade dela);
 * com `foco`, a câmera fecha nas peças que comemoram (no meio delas; sem elas, na da casa); sem os dois, a tela inicial com a volta lenta. */
export interface CenaDaPropaganda {
  /** A posição antes da cena, com as brancas na vez: os lances desde o início ('' é a de início) ou, com `fen`, a
   * posição montada. */
  pgn: string
  fen?: string
  lance?: { de: Square; para: Square; habilidade?: string }
  foco?: { casa: Square; comemoram?: Square[] }
  /** De que lado a câmera olha (graus; 0 é do lado das brancas), como na prévia da Loja. */
  lado: number
  vestir: { w: Vestimenta; b: Vestimenta }
}

/** O que o tabuleiro acabou de desenhar, pra o vídeo juntar: o 3D, as linhas de foco por cima dele, o filtro do quadro
 * de impacto e a vinheta da luta (de 0 a 1; null fora dela). */
export interface QuadroDaPropaganda {
  tela: HTMLCanvasElement
  foco: HTMLCanvasElement
  filtro: string
  vinheta: number | null
}

/** O que o painel do vídeo manda no tabuleiro (acoesRef.propaganda, no ChessBoard3D). */
export interface ControleDaPropaganda {
  /** O desenho no tamanho do vídeo, em pixels; null volta ao da tela. */
  tamanho(tamanho: { largura: number; altura: number } | null): void
  /** Chamado a cada quadro desenhado, logo depois do desenho (é quando o 3D ainda pode ser copiado). */
  aoDesenhar(desenhar: ((quadro: QuadroDaPropaganda) => void) | null): void
  /** Monta a cena e começa: `aoComecar` quando o lance (ou o foco) começa, `aoTerminar` quando o lance acaba. */
  cena(cena: CenaDaPropaganda, aoComecar: () => void, aoTerminar: () => void): void
  /** Corta a cena no meio: as animações dela param (a próxima cena monta o tabuleiro de novo). Com `voltarAoMenu`, o
   * tabuleiro volta à posição de início, na tela inicial. */
  encerrar(voltarAoMenu: boolean): void
}
