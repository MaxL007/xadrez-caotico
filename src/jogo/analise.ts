// A análise do replay (pedido do usuário, 12/12): o Stockfish (o Mestre, jogo/mestre.ts) avalia a posição antes e depois de
// cada lance, e o lance que joga fora a chance de ganhar fica marcado. A chance vem da avaliação em centipeões, pela
// mesma curva que o Lichess usa; a perda de 10 pontos é uma imprecisão (?!), de 20 um erro (?), de 30 um erro grave (??).
import { Chess } from 'chess.js'
import { avaliarNoMestre, type BuscaDoMestre } from './mestre'

export type MarcaDoLance = '?!' | '?' | '??'

export interface LanceAnalisado {
  marca: MarcaDoLance | null
  /** O lance que o Stockfish jogaria no lugar (SAN), quando o jogado ficou marcado. */
  melhor: string | null
}

/** O tempo de pensar em cada posição: uma partida de 60 lances fica pronta em uns 10 s. */
const MS_POR_POSICAO = 150
/** Um mate vale como uma vantagem enorme, um pouco menor quanto mais longe. */
const MATE_EM_CP = 10_000

/** A chance de ganhar (0 a 100) de quem tem a vez, pela avaliação em centipeões. */
export const chanceDeGanhar = (cp: number) => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1)

function emCentipeoes(busca: BuscaDoMestre): number {
  if (busca.mate !== null) return busca.mate > 0 ? MATE_EM_CP - busca.mate * 10 : -MATE_EM_CP - busca.mate * 10
  return busca.cp ?? 0
}

/** A marca do lance pela chance que quem jogou perdeu com ele. */
export function marcaDaPerda(perda: number): MarcaDoLance | null {
  if (perda >= 30) return '??'
  if (perda >= 20) return '?'
  if (perda >= 10) return '?!'
  return null
}

/**
 * Analisa os lances (SAN, do começo). `aoAndar` conta as posições já avaliadas; `cancelado` para no meio (quem assistia
 * saiu). Null se o motor não carregou ou se parou no meio.
 */
export async function analisarPartida(lances: string[], aoAndar: (feitas: number, total: number) => void, cancelado: () => boolean): Promise<LanceAnalisado[] | null> {
  const chess = new Chess()
  const posicoes = [chess.fen()]
  for (const san of lances) {
    try {
      chess.move(san)
    } catch {
      break
    }
    posicoes.push(chess.fen())
  }
  const total = posicoes.length
  /** A avaliação de cada posição pra quem tem a vez nela, e o melhor lance (UCI). */
  const notas: { cp: number; melhor: string | null }[] = []
  for (const [i, fen] of posicoes.entries()) {
    if (cancelado()) return null
    const posicao = new Chess(fen)
    // o fim da partida não precisa do motor: quem tem a vez levou mate, ou ninguém ganha
    if (posicao.isCheckmate()) notas.push({ cp: -MATE_EM_CP, melhor: null })
    else if (posicao.isDraw() || posicao.isStalemate()) notas.push({ cp: 0, melhor: null })
    else {
      const busca = await avaliarNoMestre(fen, MS_POR_POSICAO)
      if (!busca) return null
      notas.push({ cp: emCentipeoes(busca), melhor: busca.melhor })
    }
    aoAndar(i + 1, total)
  }
  if (cancelado()) return null
  return notas.slice(0, -1).map((antes, i) => {
    // a nota de depois é de quem joga em seguida: pra quem jogou, é o contrário
    const perda = chanceDeGanhar(antes.cp) - chanceDeGanhar(-notas[i + 1].cp)
    let marca = marcaDaPerda(perda)
    let melhor: string | null = null
    if (marca && antes.melhor) {
      try {
        const posicao = new Chess(posicoes[i])
        melhor = posicao.move({ from: antes.melhor.slice(0, 2), to: antes.melhor.slice(2, 4), promotion: antes.melhor[4] }).san
      } catch {
        melhor = null
      }
    }
    // o lance que o próprio Stockfish jogaria não é erro: a diferença é da busca curta
    if (melhor === lances[i]) {
      marca = null
      melhor = null
    }
    return { marca, melhor }
  })
}
