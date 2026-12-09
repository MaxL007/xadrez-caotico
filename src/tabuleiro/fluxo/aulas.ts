// As aulas de quem está começando (pedido do usuário, 9/12): no próprio tabuleiro 3D, com as peças de verdade (e as
// lutas de verdade nas capturas). Cada aula é uma posição pequena e um objetivo. As pretas não jogam: depois de cada
// lance, a vez volta pras brancas (`passarAVezDeVolta`). As cinco primeiras não têm rei (o chess.js aceita com
// `skipValidation`, e os lances valem do mesmo jeito): é só capturar os peões pretos.
import type { Chess, Move } from 'chess.js'
import type { ChaveTexto } from '../../textos/idiomas'

export type ObjetivoDaAula = 'capturarTudo' | 'xeque' | 'mate' | 'roque' | 'promover'

export interface Aula {
  id: string
  titulo: ChaveTexto
  texto: ChaveTexto
  fen: string
  objetivo: ObjetivoDaAula
  /** Quantos lances cabem; acabou sem o objetivo, a aula recomeça. */
  limite: number
}

const aula = (id: string, fen: string, objetivo: ObjetivoDaAula, limite: number): Aula => ({
  id,
  titulo: `aula.${id}.titulo` as ChaveTexto,
  texto: `aula.${id}.texto` as ChaveTexto,
  // só as peças: as brancas jogam, sem roque
  fen: fen.includes(' ') ? fen : `${fen} w - - 0 1`,
  objetivo,
  limite,
})

export const AULAS: Aula[] = [
  aula('peao', '8/8/8/8/3p4/8/4P3/8', 'capturarTudo', 2),
  aula('torre', '8/8/p4p2/8/8/8/5p2/R7', 'capturarTudo', 5),
  aula('bispo', '3p4/8/8/6p1/8/4p3/8/2B5', 'capturarTudo', 5),
  aula('dama', '4p3/8/8/3p3p/8/8/8/3Q4', 'capturarTudo', 5),
  aula('cavalo', '8/8/5p2/8/4p3/2p5/PPP5/1N6', 'capturarTudo', 5),
  aula('xeque', '4k3/8/8/8/8/8/7R/4K3', 'xeque', 1),
  aula('mate', '6k1/5ppp/8/8/8/8/8/R5K1', 'mate', 1),
  // o roque precisa do direito de rocar na posição
  aula('roque', '4k3/8/8/8/8/8/PPPPPPPP/RNBQK2R w K - 0 1', 'roque', 1),
  aula('promocao', '4k3/1P6/8/8/8/8/8/4K3', 'promover', 1),
  aula('desafio', 'k7/8/1K6/8/8/8/8/7Q', 'mate', 1),
]

export type ResultadoDaAula = 'continua' | 'concluida' | 'falhou'

/** Depois do lance `lance` (o `feitos`-ésimo da aula), com a posição ainda com a vez das pretas. */
export function conferirAula(aula: Aula, chess: Chess, lance: Move, feitos: number): ResultadoDaAula {
  const cumpriu =
    aula.objetivo === 'capturarTudo'
      ? !chess.board().some((linha) => linha.some((casa) => casa?.color === 'b'))
      : aula.objetivo === 'xeque'
        ? chess.isCheck()
        : aula.objetivo === 'mate'
          ? chess.isCheckmate()
          : aula.objetivo === 'roque'
            ? /[kq]/.test(lance.flags)
            : Boolean(lance.promotion)
  if (cumpriu) return 'concluida'
  return feitos >= aula.limite ? 'falhou' : 'continua'
}

/** As pretas não jogam nas aulas: a vez volta pras brancas (sem a casa do en passant, que seria das pretas). */
export function passarAVezDeVolta(chess: Chess) {
  const partes = chess.fen().split(' ')
  partes[1] = 'w'
  partes[3] = '-'
  chess.load(partes.join(' '), { skipValidation: true })
}
