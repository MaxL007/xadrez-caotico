// O replay (pedido do usuário, 12/12): uma partida terminada, lance a lance, no tabuleiro. Contra a máquina, vem do
// aparelho (o PGN, o golpe de cada captura e o que as peças vestiam); com um amigo, do servidor (GET /salas/:codigo/replay).
// As partidas de antes do replay não têm os golpes nem a vestimenta de quem joga: as capturas sorteiam o golpe como a
// máquina sorteia, e as peças de quem joga vestem o que vestem agora.
import { Chess } from 'chess.js'
import { type PartidaXadrez, resultadoDaPartida } from './xadrezRepo'
import type { ReplayDaSala } from './servidor'

export type VestimentaDoReplay = Record<string, Record<string, string>>

export interface PartidaParaAssistir {
  /** O id da partida contra a máquina, ou o código da sala. */
  id: string
  /** Os lances (SAN), do começo. */
  lances: string[]
  corJogador: 'w' | 'b'
  /** O nome do amigo; null contra a máquina. */
  adversario: string | null
  desfecho: 'venceu' | 'perdeu' | 'empate'
  /** O golpe de cada captura, pelo índice do lance. */
  golpes: Record<number, string>
  /** O que as peças de cada cor vestiam (a cor que falta veste o de agora, se é a de quem joga, ou nada). */
  vestimentas: Partial<Record<'w' | 'b', VestimentaDoReplay>>
}

/** Os lances de um PGN; um PGN que não lê fica sem lances. */
function lancesDoPgn(pgn: string): string[] {
  const chess = new Chess()
  try {
    chess.loadPgn(pgn)
  } catch {
    return []
  }
  return chess.history()
}

export function replayDaPartida(partida: PartidaXadrez): PartidaParaAssistir {
  const daMaquina = partida.corJogador === 'w' ? 'b' : 'w'
  const vestimentas: Partial<Record<'w' | 'b', VestimentaDoReplay>> = {}
  if (partida.vestimentaDoJogador) vestimentas[partida.corJogador] = partida.vestimentaDoJogador
  // as de antes do sorteio da máquina vinham sem vestimenta: as peças dela, sem nada
  vestimentas[daMaquina] = partida.vestimentaDaMaquina ?? {}
  return {
    id: partida.id,
    lances: lancesDoPgn(partida.pgn),
    corJogador: partida.corJogador,
    adversario: null,
    desfecho: resultadoDaPartida(partida),
    golpes: partida.golpes ?? {},
    vestimentas,
  }
}

export function replayDaSala(codigo: string, sala: ReplayDaSala): PartidaParaAssistir {
  const golpes: Record<number, string> = {}
  for (const [indice, golpe] of Object.entries(sala.golpes ?? {})) if (typeof golpe === 'string') golpes[Number(indice)] = golpe
  const outra = sala.minhaCor === 'w' ? 'b' : 'w'
  return {
    id: codigo,
    lances: Array.isArray(sala.lances) ? sala.lances.filter((lance) => typeof lance === 'string') : [],
    corJogador: sala.minhaCor,
    adversario: (outra === 'w' ? sala.brancas : sala.pretas) ?? '…',
    desfecho: sala.resultado === 'empate' || !sala.resultado ? 'empate' : (sala.resultado === 'brancas') === (sala.minhaCor === 'w') ? 'venceu' : 'perdeu',
    golpes,
    // as de antes ficavam sem: as peças do amigo, sem nada
    vestimentas: { [outra]: {}, ...(sala.vestimentas ?? {}) },
  }
}

/** As posições (FEN) antes de cada lance e a do fim, e quais lances capturam. Os lances que não valem ficam de fora. */
export function percorrer(lances: string[]): { fens: string[]; capturas: boolean[]; validos: string[] } {
  const chess = new Chess()
  const fens = [chess.fen()]
  const capturas: boolean[] = []
  const validos: string[] = []
  for (const san of lances) {
    let lance
    try {
      lance = chess.move(san)
    } catch {
      break
    }
    validos.push(lance.san)
    capturas.push(Boolean(lance.captured))
    fens.push(chess.fen())
  }
  return { fens, capturas, validos }
}
