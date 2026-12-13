import { enderecoDaSala } from './servidor'
import type { RatingNaConta, RatingNoFim } from '../jogo/rating'
import type { Ritmo } from '../jogo/relogio'

// A conexão ao vivo com uma partida entre duas pessoas. Se a internet cair ela volta sozinha, e ao
// voltar o servidor manda a partida inteira: nenhum lance se perde.

const BATIMENTO_MS = 30000
const ESPERA_MAXIMA_MS = 15000

export type StatusDaSala = 'aguardando' | 'andamento' | 'fim' | 'expirada' | 'recusada'
export type ResultadoDaSala = 'brancas' | 'pretas' | 'empate'

/** O relógio da blitz entre pessoas, como o servidor manda: o que resta a cada um no começo da vez de agora, desde
 * quando ela corre (null nos primeiros lances e com a partida parada) e a hora do servidor. `recebidoEm` é a hora deste
 * aparelho quando chegou: o que passou desde então se soma sem depender do relógio do aparelho estar certo. */
export interface RelogioDaSala {
  restante: { w: number; b: number }
  desde: number | null
  agora: number
  recebidoEm: number
}

export interface EstadoDaSala {
  codigo: string
  status: StatusDaSala
  brancas: string | null
  pretas: string | null
  minhaCor: 'w' | 'b'
  lances: string[]
  resultado?: ResultadoDaSala
  motivo?: string
  adversarioConectado: boolean
  /** Pedido de empate esperando resposta: de quem é. */
  empate?: 'w' | 'b' | null
  /** Blitz: o ritmo e o relógio, que mora no servidor. */
  ritmo?: Ritmo | null
  relogio?: RelogioDaSala | null
  /** Partida do adversário automático (as duas pessoas não precisam ser amigas). */
  automatica?: boolean
  /** O que as peças do adversário vestem (armas, armaduras, habilidades): o que ele comprou e equipou. */
  vestimentaDoAdversario?: Record<string, Record<string, string>> | null
  /** O título que cada um escolheu mostrar embaixo do nome. */
  titulos?: Partial<Record<'w' | 'b', string | null>>
  /** Partida ranqueada: o rating de cada um no começo e, no fim, o que ela fez com ele. */
  ranqueada?: boolean
  ratings?: Record<'w' | 'b', RatingNaConta> | null
  rating?: RatingNoFim | null
}

export interface LanceDaSala {
  n: number
  de: string
  para: string
  promocao?: string
  san: string
  /** A habilidade escolhida na captura, conferida pelo servidor: quem vê o lance vê o mesmo golpe. */
  habilidade?: string | null
  relogio?: RelogioDaSala | null
}

export interface AoReceberDaSala {
  estado: (estado: EstadoDaSala) => void
  lance: (lance: LanceDaSala) => void
  fim: (resultado: ResultadoDaSala, motivo: string, relogio: RelogioDaSala | null, rating: RatingNoFim | null) => void
  presenca: (conectado: boolean) => void
  conexao: (ligada: boolean) => void
  /** O servidor recusou a entrada (sessão vencida, sem lugar na sala). */
  recusada: () => void
  /** O adversário pediu outra partida: o código é o da sala nova. */
  revanche: (codigo: string) => void
  /** Alguém pediu empate (eu ou o adversário). */
  empate: (de: 'w' | 'b') => void
  /** O pedido de empate de `de` foi recusado. */
  empateRecusado: (de: 'w' | 'b') => void
}

export interface ConexaoDaSala {
  enviarLance: (n: number, de: string, para: string, promocao?: string, habilidade?: string) => void
  desistir: () => void
  pedirEmpate: () => void
  responderEmpate: (aceito: boolean) => void
  fechar: () => void
}

export function abrirConexaoDaSala(codigo: string, token: string, ao: AoReceberDaSala): ConexaoDaSala {
  let ws: WebSocket | null = null
  let fechada = false
  let abriuAlgumaVez = false
  let tentativas = 0
  let batimento: ReturnType<typeof setInterval> | null = null
  let aEnviar: string | null = null

  function conectar() {
    const conexao = new WebSocket(enderecoDaSala(codigo), ['xadrez', token])
    ws = conexao
    conexao.onopen = () => {
      abriuAlgumaVez = true
      tentativas = 0
      ao.conexao(true)
      if (aEnviar) conexao.send(aEnviar)
      aEnviar = null
      batimento = setInterval(() => conexao.send('{"t":"ping"}'), BATIMENTO_MS)
    }
    conexao.onmessage = (evento) => {
      const m = JSON.parse(String(evento.data))
      if (m.relogio) m.relogio.recebidoEm = Date.now()
      if (m.t === 'estado') ao.estado(m as EstadoDaSala)
      else if (m.t === 'lance') ao.lance(m as LanceDaSala)
      else if (m.t === 'fim') ao.fim(m.resultado, m.motivo, m.relogio ?? null, m.rating ?? null)
      else if (m.t === 'presenca') ao.presenca(m.adversarioConectado)
      else if (m.t === 'revanche') ao.revanche(m.codigo)
      else if (m.t === 'empate') ao.empate(m.de)
      else if (m.t === 'empateRecusado') ao.empateRecusado(m.de)
    }
    conexao.onclose = () => {
      if (batimento) clearInterval(batimento)
      batimento = null
      if (fechada) return
      // nem chegou a abrir: o servidor recusou. Tentar de novo não adianta
      if (!abriuAlgumaVez && tentativas >= 2) return ao.recusada()
      ao.conexao(false)
      setTimeout(() => {
        if (!fechada) conectar()
      }, Math.min(ESPERA_MAXIMA_MS, 1000 * 2 ** tentativas))
      tentativas += 1
    }
  }

  function enviar(mensagem: unknown) {
    const texto = JSON.stringify(mensagem)
    if (ws?.readyState === WebSocket.OPEN) ws.send(texto)
    else aEnviar = texto
  }

  conectar()
  return {
    enviarLance: (n, de, para, promocao, habilidade) => enviar({ t: 'lance', n, de, para, promocao, habilidade }),
    desistir: () => enviar({ t: 'desistir' }),
    pedirEmpate: () => enviar({ t: 'empate' }),
    responderEmpate: (aceito) => enviar({ t: 'responderEmpate', aceito }),
    fechar() {
      fechada = true
      ws?.close()
    },
  }
}
