// O replay (pedido do usuário, 12/12): a partida terminada, lance a lance, no tabuleiro. Pra frente, o lance anima como na
// partida (a luta inteira, com o golpe gravado na captura: dados/replay.ts); pra trás, ou direto num lance, a posição é
// montada de novo, sem animação. Sem partida aberta (partidaAtualRef vazia), nada é salvo, a máquina não joga, o relógio
// não anda, e o fim não paga nada nem mostra a taça. "Rápido" pula as lutas; "Só as capturas", os lances sem captura.
import type { Chess, Square } from 'chess.js'
import type * as THREE from 'three'
import { percorrer, type PartidaParaAssistir, type VestimentaDoReplay } from '../../dados/replay'
import { animarComemoracao } from '../animacoes/gestos'
import type { Andamento } from './andamento'

export interface EstadoDoReplay {
  partida: PartidaParaAssistir
  /** Os lances que valem (os de um PGN estragado ficam de fora). */
  lances: string[]
  /** Quais lances capturam. */
  capturas: boolean[]
  /** Quantos lances já estão no tabuleiro (o que está animando conta). */
  lance: number
  tocando: boolean
  /** Um lance animando: com captura, o "Pular luta" aparece. */
  animando: 'lance' | 'luta' | null
  rapido: boolean
  soCapturas: boolean
}

export interface DependenciasDoReplay {
  chessRef: { current: Chess }
  andamento: Andamento
  pieceMeshBySquare: Map<string, THREE.Group>
  /** Outra posição no tabuleiro: cancela o lance que estava animando (e a luta dele). */
  novoTabuleiro: () => void
  sincronizarPecas: (recriar?: boolean) => void
  limparDestaques: () => void
  /** A lista de lances e o xeque marcado (sem partida aberta, o texto de situação fica vazio). */
  atualizarStatusTexto: () => void
  executarLanceComAnimacao: (entrada: string | { from: Square; to: Square; promotion?: string; habilidade?: string }, aoTerminar: () => void, opcoes?: { daMaquina?: boolean }) => void
  /** O estado novo, pra tela. */
  mudar: (estado: EstadoDoReplay | null) => void
}

/** A pausa entre um lance e outro, tocando. */
const PAUSA_MS = 900
const PAUSA_RAPIDA_MS = 250
/** Antes do primeiro lance: a câmera chega e a pessoa vê a posição. */
const ANTES_DO_PRIMEIRO_MS = 900

export function criarReplay(dependencias: DependenciasDoReplay) {
  const { chessRef, andamento, pieceMeshBySquare, novoTabuleiro, sincronizarPecas, limparDestaques, atualizarStatusTexto, executarLanceComAnimacao, mudar } = dependencias
  let estado: EstadoDoReplay | null = null
  let espera: number | null = null

  const publicar = () => mudar(estado ? { ...estado } : null)

  function cancelarEspera() {
    if (espera !== null) window.clearTimeout(espera)
    espera = null
  }

  /** A posição depois de `n` lances, sem animação. */
  function montar(n: number) {
    if (!estado) return
    const chess = chessRef.current
    chess.reset()
    for (const san of estado.lances.slice(0, n)) chess.move(san)
    novoTabuleiro()
    sincronizarPecas(true)
    limparDestaques()
    atualizarStatusTexto()
    estado.lance = n
    estado.animando = null
  }

  /** O fim da partida: no mate, as peças de quem ganhou comemoram (sem a taça e sem pagar nada). */
  function chegarAoFim() {
    if (!estado) return
    estado.tocando = false
    const chess = chessRef.current
    if (!chess.isCheckmate()) return
    const vencedora = chess.turn() === 'w' ? 'b' : 'w'
    let atraso = 0
    for (const linha of chess.board()) {
      for (const casa of linha) {
        const mesh = casa?.color === vencedora ? pieceMeshBySquare.get(casa.square) : undefined
        if (!mesh) continue
        animarComemoracao(mesh, atraso)
        atraso += 60
      }
    }
  }

  /** Tocando: o próximo lance depois de `ms`. */
  function seguirDepois(ms: number) {
    cancelarEspera()
    if (!estado?.tocando) return
    espera = window.setTimeout(() => {
      espera = null
      passo()
    }, ms)
  }

  /** Tocando: o próximo lance (em "Só as capturas", a posição pula até a próxima captura, e ela anima). */
  function passo() {
    if (!estado?.tocando) return
    if (estado.lance >= estado.lances.length) {
      chegarAoFim()
      publicar()
      return
    }
    if (estado.soCapturas && !estado.capturas[estado.lance]) {
      const proxima = estado.capturas.indexOf(true, estado.lance)
      montar(proxima < 0 ? estado.lances.length : proxima)
      publicar()
      if (proxima < 0) {
        chegarAoFim()
        publicar()
        return
      }
      seguirDepois(PAUSA_RAPIDA_MS * 2)
      return
    }
    animarProximo()
  }

  /** Anima o lance seguinte; ao terminar, segue se está tocando. */
  function animarProximo() {
    if (!estado || estado.animando || estado.lance >= estado.lances.length) return
    cancelarEspera()
    const i = estado.lance
    const san = estado.lances[i]
    const captura = estado.capturas[i]
    // rápido: a captura vai direto pra posição de depois, sem a luta
    if (estado.rapido && captura) {
      montar(i + 1)
      publicar()
      if (estado.lance >= estado.lances.length) chegarAoFim()
      publicar()
      seguirDepois(PAUSA_RAPIDA_MS)
      return
    }
    const jogada = chessRef.current.moves({ verbose: true }).find((m) => m.san === san)
    if (!jogada) {
      montar(i + 1)
      publicar()
      return
    }
    estado.lance = i + 1
    estado.animando = captura ? 'luta' : 'lance'
    publicar()
    const geracao = andamento.geracao
    const golpe = estado.partida.golpes[i]
    // com o golpe gravado, a captura sai com ele; sem (as partidas de antes), sorteado como o da máquina
    const entrada = golpe ? { from: jogada.from, to: jogada.to, promotion: jogada.promotion, habilidade: golpe } : san
    executarLanceComAnimacao(
      entrada,
      () => {
        if (!estado || geracao !== andamento.geracao) return
        estado.animando = null
        atualizarStatusTexto()
        if (estado.lance >= estado.lances.length) chegarAoFim()
        publicar()
        seguirDepois(estado.rapido ? PAUSA_RAPIDA_MS : PAUSA_MS)
      },
      { daMaquina: !golpe },
    )
  }

  return {
    /** A partida que está passando, ou null. */
    get ativo() {
      return estado !== null
    },
    /** O que as peças vestiam, pra sincronizarPecas; null fora do replay. */
    vestimentas(): Partial<Record<'w' | 'b', VestimentaDoReplay>> | null {
      return estado?.partida.vestimentas ?? null
    },
    /** Começa do início, já tocando. */
    comecar(partida: PartidaParaAssistir) {
      cancelarEspera()
      const { capturas, validos } = percorrer(partida.lances)
      estado = { partida, lances: validos, capturas, lance: 0, tocando: true, animando: null, rapido: false, soCapturas: false }
      montar(0)
      publicar()
      seguirDepois(ANTES_DO_PRIMEIRO_MS)
    },
    tocar() {
      if (!estado) return
      // do fim, recomeça
      if (estado.lance >= estado.lances.length && !estado.animando) montar(0)
      estado.tocando = true
      publicar()
      if (!estado.animando) seguirDepois(150)
    },
    pausar() {
      if (!estado) return
      estado.tocando = false
      cancelarEspera()
      publicar()
    },
    /** O próximo lance, animado. Com um animando, ele termina na hora (pula a luta). */
    proximo() {
      if (!estado) return
      estado.tocando = false
      cancelarEspera()
      if (estado.animando) montar(estado.lance)
      else animarProximo()
      publicar()
    },
    /** O lance de antes, sem animação. Com um animando, volta pra antes dele. */
    anterior() {
      if (!estado) return
      estado.tocando = false
      cancelarEspera()
      montar(Math.max(0, estado.lance - 1))
      publicar()
    },
    /** A posição depois de `n` lances (0: o começo), sem animação. */
    irPara(n: number) {
      if (!estado) return
      estado.tocando = false
      cancelarEspera()
      montar(Math.max(0, Math.min(estado.lances.length, n)))
      if (estado.lance >= estado.lances.length) chegarAoFim()
      publicar()
    },
    /** A luta que está passando termina na hora; tocando, segue pro próximo. */
    pularLuta() {
      if (!estado?.animando) return
      montar(estado.lance)
      if (estado.lance >= estado.lances.length) chegarAoFim()
      publicar()
      seguirDepois(PAUSA_RAPIDA_MS)
    },
    mudarRapido(rapido: boolean) {
      if (!estado) return
      estado.rapido = rapido
      publicar()
    },
    mudarSoCapturas(soCapturas: boolean) {
      if (!estado) return
      estado.soCapturas = soCapturas
      publicar()
    },
    /** Sai do replay (o tabuleiro fica com quem chamou). */
    encerrar() {
      cancelarEspera()
      if (!estado) return
      estado = null
      publicar()
    },
  }
}

export type Replay = ReturnType<typeof criarReplay>
