// Uma sala é uma partida entre duas pessoas: um Durable Object com as duas conexões ao vivo. Ele é o
// árbitro: confere de quem é a vez e se o lance é legal antes de repassar, então um jogador não
// consegue mexer as peças do outro nem fazer lance ilegal mexendo no site.
//
// Na blitz o relógio também mora aqui: cada lance desconta o tempo de quem jogou (e soma o acréscimo), e um alarme
// acorda a sala na hora em que o tempo de quem está com a vez acaba. Regras da FIDE: quem zera perde, a não ser que o
// outro não tenha peças para dar mate (empate). O primeiro lance de cada um não gasta tempo, mas precisa sair em 1 minuto.
//
// As conexões usam a hibernação da Cloudflare: entre um lance e outro a sala dorme e não consome
// nada, e o estado fica no armazenamento dela, não na memória.

import { DurableObject } from 'cloudflare:workers'
import { Chess, type Square } from 'chess.js'
import { semMaterialParaMate, temposDoRitmo, type Ritmo } from '../../src/jogo/relogio'
import { LANCES_PARA_CONTAR, PARTIDAS_POR_DUPLA_POR_DIA, RATING_MINIMO, variacaoDoRating } from '../../src/jogo/rating'
import type { Ambiente } from './index'
import type { Usuario } from './conta'
import { avisar, type Acontecimento } from './push'
import { tituloValido } from './titulos'
import { lerPersonalizacao, type Escolhas } from './vestimentas'

const SEM_LANCE_LIMITE_MS = 7 * 24 * 60 * 60 * 1000
const CONVITE_VALE_MS = 3 * 24 * 60 * 60 * 1000
/** Na blitz, o primeiro lance de cada um não gasta tempo, mas precisa sair nesse prazo. */
const PRIMEIRO_LANCE_MS = 60 * 1000
const TAMANHO_MAXIMO_MENSAGEM = 512
const UM_DIA_MS = 24 * 60 * 60 * 1000

type Cor = 'w' | 'b'
type Status = 'aguardando' | 'andamento' | 'fim' | 'expirada' | 'recusada'
type Resultado = 'brancas' | 'pretas' | 'empate'
/** O rating de alguém: o valor e quantas ranqueadas já jogou (as primeiras aparecem como provisórias). */
type RatingDaSala = { valor: number; partidas: number }
/** O que a partida ranqueada fez com o rating: o de antes e o quanto mudou, de cada cor; ou por que não contou. */
type RatingNoFim = { contou: true; antes: Record<Cor, number>; variacao: Record<Cor, number> } | { contou: false; porque: 'poucos-lances' | 'mesma-dupla' }
type Motivo = 'xeque-mate' | 'afogamento' | 'repeticao' | 'material' | 'cinquenta-lances' | 'desistencia' | 'tempo' | 'acordo'

interface RelogioDaSala {
  /** O tempo que resta a cada um, em ms, no começo da vez de agora. */
  restante: Record<Cor, number>
  /** Quando começou a vez de agora; null nos primeiros lances (que não gastam tempo) e com a partida parada. */
  desde: number | null
  acrescimoMs: number
}

interface EstadoDaSala {
  codigo: string
  brancas: Usuario | null
  pretas: Usuario | null
  corDoCriador: Cor
  fen: string
  lances: string[]
  /** Quantas vezes cada posição apareceu: é assim que se vê a repetição sem recalcular a partida. */
  posicoes: Record<string, number>
  status: Status
  resultado?: Resultado
  motivo?: Motivo
  /** Pedido de empate esperando resposta: de quem é. Cai no próximo lance. */
  empate?: Cor
  /** Em que lance cada um pediu empate pela última vez: um pedido por lance, pra ninguém insistir sem parar. */
  empatesPedidos?: Partial<Record<Cor, number>>
  /** Blitz: o ritmo e o relógio. Sem ritmo, cada lance tem 7 dias. */
  ritmo?: Ritmo
  relogio?: RelogioDaSala
  /** Partida do adversário automático: as duas pessoas não precisam ser amigas e ela começa na hora. */
  automatica?: boolean
  /** Partida ranqueada: o rating de cada um no começo (o que aparece na partida) e, no fim, o que ela fez com ele. */
  ratings?: Record<Cor, RatingDaSala>
  rating?: RatingNoFim
  /** O título que cada um escolheu mostrar embaixo do nome (lido junto com a vestimenta). */
  titulos?: Partial<Record<Cor, string | null>>
  /** O que as peças de cada um vestem, lido do banco quando ele se conecta: o banco só guarda o que foi comprado, e cada
   * um veste o bloco da cor em que joga. Cada um recebe o do outro, pra ver as armas, armaduras e habilidades dele. */
  vestimentas?: Partial<Record<Cor, Vestimenta>>
  /** O golpe de cada captura (o índice do lance → a habilidade ou o golpe de sempre conferido), pro replay. */
  golpes?: Record<number, string>
}

type Vestimenta = Escolhas

const BLOCOS_DE_HABILIDADE = ['golpe', 'golpe2', 'golpe3']

/** Os golpes de sempre que quem joga pode escolher na captura, sem comprar nada (`GOLPES_DA_CAPTURA` em
 * src/conta/habilidades.ts): o da arma na mão, os socos e o chute; o cavalo, as patas no lugar das mãos. */
const GOLPES_DE_SEMPRE = ['normal', 'socos', 'chute', 'patas']

/** A habilidade que veio com o lance vale se a peça que capturou a tem equipada num dos blocos; um golpe de sempre vale
 * se é desta peça (a arma na mão o aparelho confere: sem ela, o golpe "normal" vira os socos lá); senão, nenhuma. */
function habilidadeConferida(vestimenta: Vestimenta | undefined, peca: string, captura: boolean, pedida: unknown): string | null {
  if (!captura || typeof pedida !== 'string' || pedida.length > 40) return null
  if (GOLPES_DE_SEMPRE.includes(pedida)) return pedida === 'normal' || (pedida === 'patas') === (peca === 'n') ? pedida : null
  const daPeca = vestimenta?.[peca]
  return daPeca && BLOCOS_DE_HABILIDADE.some((bloco) => daPeca[bloco] === pedida) ? pedida : null
}

function chaveDaPosicao(fen: string): string {
  return fen.split(' ').slice(0, 4).join(' ')
}

export class Sala extends DurableObject<Ambiente> {
  private async ler(): Promise<EstadoDaSala | undefined> {
    return this.ctx.storage.get<EstadoDaSala>('estado')
  }

  private async gravar(estado: EstadoDaSala) {
    await this.ctx.storage.put('estado', estado)
  }

  /** Só no simulador (.dev.vars): o relógio anda mais depressa, pros testes não esperarem minutos. */
  private escala(): number {
    const escala = Number(this.env.ACELERAR_RELOGIO)
    return escala > 0 ? escala : 1
  }

  async criar(codigo: string, brancas: Usuario, pretas: Usuario, corDoCriador: Cor, opcoes: { ritmo?: Ritmo | null; automatica?: boolean; ratings?: Record<Cor, RatingDaSala> } = {}) {
    const fen = new Chess().fen()
    const escala = this.escala()
    const tempos = opcoes.ritmo ? temposDoRitmo(opcoes.ritmo) : null
    const estado: EstadoDaSala = {
      codigo,
      brancas,
      pretas,
      corDoCriador,
      fen,
      lances: [],
      posicoes: { [chaveDaPosicao(fen)]: 1 },
      status: opcoes.automatica ? 'andamento' : 'aguardando',
      ...(opcoes.ritmo && tempos
        ? { ritmo: opcoes.ritmo, relogio: { restante: { w: tempos.baseMs / escala, b: tempos.baseMs / escala }, desde: null, acrescimoMs: tempos.acrescimoMs / escala } }
        : {}),
      ...(opcoes.automatica ? { automatica: true } : {}),
      ...(opcoes.ratings ? { ratings: opcoes.ratings } : {}),
    }
    await this.gravar(estado)
    await this.ctx.storage.setAlarm(opcoes.automatica ? this.proximoAlarme(estado) : Date.now() + CONVITE_VALE_MS)
  }

  /** Quando a sala precisa acordar sozinha: o tempo de quem está com a vez acabando (blitz) ou os 7 dias sem lance. */
  private proximoAlarme(estado: EstadoDaSala): number {
    const relogio = estado.relogio
    if (!relogio) return Date.now() + SEM_LANCE_LIMITE_MS
    if (relogio.desde === null) return Date.now() + PRIMEIRO_LANCE_MS / this.escala()
    return relogio.desde + relogio.restante[new Chess(estado.fen).turn()]
  }

  /** Os dois lugares têm dono desde a criação: a partida começa quando o amigo chamado aceita. */
  async entrar(usuario: Usuario): Promise<{ ok: true; cor: Cor } | { ok: false; erro: 'sala-nao-existe' | 'sala-cheia' | 'sala-encerrada' }> {
    const estado = await this.ler()
    if (!estado) return { ok: false, erro: 'sala-nao-existe' }
    const cor = this.corDe(estado, usuario.id)
    if (!cor) return { ok: false, erro: 'sala-cheia' }
    if (cor === estado.corDoCriador || estado.status === 'andamento' || estado.status === 'fim') return { ok: true, cor }
    if (estado.status !== 'aguardando') return { ok: false, erro: 'sala-encerrada' }

    estado.status = 'andamento'
    await this.gravar(estado)
    await this.ctx.storage.setAlarm(this.proximoAlarme(estado))
    await this.env.DB.prepare('UPDATE salas SET status = ?1, atualizada_em = ?2 WHERE codigo = ?3').bind('andamento', Date.now(), estado.codigo).run()
    this.avisarTodos(estado)
    // quem chamou pode ter saído do jogo esperando: fica sabendo que o amigo aceitou e a partida começou
    this.avisarQuemSaiu(estado, estado.corDoCriador, (adversario) => ({ tipo: 'adversario-achado', codigo: estado.codigo, adversario }))
    return { ok: true, cor }
  }

  /** Quem continua com esta partida aberta na tela fica sabendo na hora do convite pra outra. */
  avisarRevanche(autorId: string, codigo: string) {
    const texto = JSON.stringify({ t: 'revanche', codigo })
    for (const conexao of this.ctx.getWebSockets()) {
      if (this.ctx.getTags(conexao)[0] === autorId) continue
      try {
        conexao.send(texto)
      } catch {
        // conexão já caiu: o convite aparece em Amigos
      }
    }
  }

  /** O amigo chamado recusou ou quem chamou desistiu de esperar. */
  async recusar(usuarioId: string) {
    const estado = await this.ler()
    if (!estado || estado.status !== 'aguardando' || !this.corDe(estado, usuarioId)) return
    estado.status = 'recusada'
    await this.gravar(estado)
    await this.ctx.storage.deleteAlarm()
    await this.env.DB.prepare('UPDATE salas SET status = ?1, atualizada_em = ?2 WHERE codigo = ?3').bind('recusada', Date.now(), estado.codigo).run()
    this.avisarTodos(estado)
  }

  /** Só chega aqui depois de o Worker conferir a sessão: ele manda quem é em X-Usuario-Id. */
  async fetch(pedido: Request): Promise<Response> {
    const usuarioId = pedido.headers.get('X-Usuario-Id')
    let estado = await this.ler()
    if (!estado || !usuarioId || !this.corDe(estado, usuarioId)) return new Response('sem lugar nesta sala', { status: 403 })

    // o que os dois vestem agora (quem entra pode ter mexido na Personalização desde a última vez). Se mudou o de
    // alguém, o outro, já conectado, fica sabendo
    const mudouAVestimenta = await this.lerVestimentas(estado)
    estado = (await this.ler()) ?? estado

    const par = new WebSocketPair()
    const [cliente, servidor] = Object.values(par)
    this.ctx.acceptWebSocket(servidor, [usuarioId])
    this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('{"t":"ping"}', '{"t":"pong"}'))
    if (mudouAVestimenta) this.avisarTodos(estado)
    else servidor.send(JSON.stringify(this.fotografia(estado, usuarioId)))
    this.avisarPresenca(estado)
    return new Response(null, { status: 101, webSocket: cliente, headers: { 'Sec-WebSocket-Protocol': 'xadrez' } })
  }

  /** Lê do banco o que as peças dos dois vestem e grava na sala. Devolve se mudou alguma coisa. Sem o banco no
   * momento, fica o que já estava. */
  private async lerVestimentas(estado: EstadoDaSala): Promise<boolean> {
    const ids = [estado.brancas?.id, estado.pretas?.id].filter((id): id is string => !!id)
    if (!ids.length) return false
    let linhas: { id: string; personalizacao: string | null; titulo: string | null }[]
    try {
      const resposta = await this.env.DB.prepare(`SELECT id, personalizacao, titulo FROM usuarios WHERE id IN (${ids.map((_, i) => `?${i + 1}`).join(', ')})`)
        .bind(...ids)
        .all<{ id: string; personalizacao: string | null; titulo: string | null }>()
      linhas = resposta.results
    } catch {
      return false
    }
    const atual = (await this.ler()) ?? estado
    const vestimentas: Partial<Record<Cor, Vestimenta>> = {}
    const titulos: Partial<Record<Cor, string | null>> = {}
    for (const linha of linhas) {
      const cor = this.corDe(atual, linha.id)
      if (!cor) continue
      // o bloco da cor em que a pessoa joga nesta sala
      vestimentas[cor] = lerPersonalizacao(linha.personalizacao)[cor]
      titulos[cor] = tituloValido(linha.titulo)
    }
    if (JSON.stringify(vestimentas) === JSON.stringify(atual.vestimentas ?? {}) && JSON.stringify(titulos) === JSON.stringify(atual.titulos ?? {})) return false
    atual.vestimentas = vestimentas
    atual.titulos = titulos
    await this.gravar(atual)
    return true
  }

  async webSocketMessage(conexao: WebSocket, mensagem: string | ArrayBuffer) {
    if (typeof mensagem !== 'string' || mensagem.length > TAMANHO_MAXIMO_MENSAGEM) return
    let pedido: { t?: string; n?: number; de?: string; para?: string; promocao?: string; habilidade?: unknown; aceito?: unknown }
    try {
      pedido = JSON.parse(mensagem)
    } catch {
      return
    }
    const estado = await this.ler()
    const usuarioId = this.ctx.getTags(conexao)[0]
    if (!estado || !usuarioId) return
    const cor = this.corDe(estado, usuarioId)
    if (!cor) return

    if (pedido.t === 'lance') await this.receberLance(estado, cor, conexao, usuarioId, pedido)
    else if (pedido.t === 'desistir' && estado.status === 'andamento') await this.encerrar(estado, cor === 'w' ? 'pretas' : 'brancas', 'desistencia')
    else if (pedido.t === 'empate') await this.pedirEmpate(estado, cor)
    else if (pedido.t === 'responderEmpate') await this.responderEmpate(estado, cor, pedido.aceito === true)
  }

  /** Pede empate ao outro. Um pedido de cada vez, e no máximo um por lance de cada jogador. */
  private async pedirEmpate(estado: EstadoDaSala, cor: Cor) {
    if (estado.status !== 'andamento' || estado.empate || estado.empatesPedidos?.[cor] === estado.lances.length) return
    estado.empate = cor
    estado.empatesPedidos = { ...estado.empatesPedidos, [cor]: estado.lances.length }
    await this.gravar(estado)
    this.enviar({ t: 'empate', de: cor })
  }

  /** Só quem recebeu o pedido responde. Aceito, a partida acaba empatada por acordo. */
  private async responderEmpate(estado: EstadoDaSala, cor: Cor, aceito: boolean) {
    if (estado.status !== 'andamento' || !estado.empate || estado.empate === cor) return
    const de = estado.empate
    estado.empate = undefined
    if (aceito) return this.encerrar(estado, 'empate', 'acordo')
    await this.gravar(estado)
    this.enviar({ t: 'empateRecusado', de })
  }

  private async receberLance(estado: EstadoDaSala, cor: Cor, conexao: WebSocket, usuarioId: string, pedido: { n?: number; de?: string; para?: string; promocao?: string; habilidade?: unknown }) {
    const reenviar = () => conexao.send(JSON.stringify(this.fotografia(estado, usuarioId)))
    if (estado.status !== 'andamento' || pedido.n !== estado.lances.length) return reenviar()

    const chess = new Chess(estado.fen)
    if (chess.turn() !== cor) return reenviar()
    // o tempo acabou antes do lance chegar: o alarme ainda não tinha acordado a sala
    const agora = Date.now()
    const relogio = estado.relogio
    const gasto = relogio?.desde != null ? agora - relogio.desde : 0
    if (relogio && relogio.desde !== null && gasto >= relogio.restante[cor]) return this.acabouOTempo(estado, cor)
    let lance
    try {
      lance = chess.move({ from: pedido.de as Square, to: pedido.para as Square, promotion: pedido.promocao })
    } catch {
      return reenviar()
    }

    estado.fen = chess.fen()
    estado.lances.push(lance.san)
    // jogar em vez de responder recusa o empate pedido
    estado.empate = undefined
    const posicao = chaveDaPosicao(estado.fen)
    estado.posicoes[posicao] = (estado.posicoes[posicao] ?? 0) + 1
    if (relogio) {
      // o primeiro lance de cada um não gasta tempo nem ganha acréscimo; o relógio do próximo começa a partir do
      // segundo lance das brancas
      if (relogio.desde !== null) relogio.restante[cor] += relogio.acrescimoMs - gasto
      relogio.desde = estado.lances.length >= 2 ? agora : null
    }

    const fim = this.fimDePartida(chess, estado)
    if (!fim) await this.ctx.storage.setAlarm(this.proximoAlarme(estado))
    await this.gravar(estado)
    // a habilidade escolhida na captura vai junto, se a peça a tem equipada: o outro vê o mesmo golpe. Se não confere,
    // pode ser que quem jogou equipou depois de entrar: lê do banco de novo (e o outro recebe as peças vestidas)
    let habilidade = habilidadeConferida(estado.vestimentas?.[cor], lance.piece, !!lance.captured, pedido.habilidade)
    let releu = false
    if (!habilidade && lance.captured && typeof pedido.habilidade === 'string' && (await this.lerVestimentas(estado))) {
      releu = true
      estado.vestimentas = (await this.ler())?.vestimentas
      habilidade = habilidadeConferida(estado.vestimentas?.[cor], lance.piece, true, pedido.habilidade)
    }
    // o replay mostra a captura com o mesmo golpe (gravado no banco quando a partida acaba)
    if (habilidade && lance.captured) {
      estado.golpes = { ...estado.golpes, [estado.lances.length - 1]: habilidade }
      await this.gravar(estado)
    }
    this.enviar({ t: 'lance', n: estado.lances.length - 1, de: lance.from, para: lance.to, promocao: lance.promotion, san: lance.san, habilidade, relogio: this.relogioParaEnviar(estado) })
    // o estado inteiro só depois do lance: antes, o aparelho do outro poria o lance na fila sem a habilidade
    if (releu) this.avisarTodos(estado)
    // a vez é do outro: se ele não está com a partida na tela, o aviso chega no aparelho (o fim tem o aviso dele)
    if (!fim) this.avisarQuemSaiu(estado, cor === 'w' ? 'b' : 'w', (adversario) => ({ tipo: 'vez', codigo: estado.codigo, adversario, lance: lance.san }))
    if (fim) await this.encerrar(estado, fim.resultado, fim.motivo)
  }

  private fimDePartida(chess: Chess, estado: EstadoDaSala): { resultado: Resultado; motivo: Motivo } | null {
    if (chess.isCheckmate()) return { resultado: chess.turn() === 'w' ? 'pretas' : 'brancas', motivo: 'xeque-mate' }
    if (chess.isStalemate()) return { resultado: 'empate', motivo: 'afogamento' }
    if (chess.isInsufficientMaterial()) return { resultado: 'empate', motivo: 'material' }
    if (chess.isDrawByFiftyMoves()) return { resultado: 'empate', motivo: 'cinquenta-lances' }
    if (estado.posicoes[chaveDaPosicao(estado.fen)] >= 3) return { resultado: 'empate', motivo: 'repeticao' }
    return null
  }

  /** O tempo de `cor` zerou: perde, a não ser que o outro não tenha peças para dar mate de jeito nenhum (empate). */
  private async acabouOTempo(estado: EstadoDaSala, cor: Cor) {
    if (estado.relogio) {
      estado.relogio.restante[cor] = 0
      estado.relogio.desde = null
    }
    const outro: Cor = cor === 'w' ? 'b' : 'w'
    const empate = semMaterialParaMate(new Chess(estado.fen), outro)
    await this.encerrar(estado, empate ? 'empate' : outro === 'w' ? 'brancas' : 'pretas', 'tempo')
  }

  private async encerrar(estado: EstadoDaSala, resultado: Resultado, motivo: Motivo) {
    // o relógio para no tempo de agora
    const relogio = estado.relogio
    if (relogio && relogio.desde !== null) {
      const vez = new Chess(estado.fen).turn()
      relogio.restante[vez] = Math.max(0, relogio.restante[vez] - (Date.now() - relogio.desde))
      relogio.desde = null
    }
    estado.status = 'fim'
    estado.resultado = resultado
    estado.motivo = motivo
    const rating = await this.contarORating(estado, resultado)
    if (rating) estado.rating = rating.noFim
    await this.gravar(estado)
    await this.ctx.storage.deleteAlarm()
    // o replay: os lances, o golpe de cada captura e o que as peças vestiam; e, na ranqueada, o rating dos dois, no
    // mesmo lote (a partida não acaba sem o rating, nem o rating muda sem ela)
    const variacao = rating?.noFim.contou ? rating.noFim.variacao : null
    await this.env.DB.batch([
      this.env.DB.prepare(
        'UPDATE salas SET status = ?1, resultado = ?2, motivo = ?3, lances = ?4, golpes = ?5, vestimentas = ?6, atualizada_em = ?7, variacao_brancas = ?9, variacao_pretas = ?10 WHERE codigo = ?8',
      ).bind('fim', resultado, motivo, JSON.stringify(estado.lances), JSON.stringify(estado.golpes ?? {}), JSON.stringify(estado.vestimentas ?? {}), Date.now(), estado.codigo, variacao?.w ?? null, variacao?.b ?? null),
      ...(rating?.mudancas ?? []),
    ])
    this.enviar({ t: 'fim', resultado, motivo, relogio: this.relogioParaEnviar(estado), rating: estado.rating ?? null })
    for (const cor of ['w', 'b'] as const) {
      const venceu = resultado === (cor === 'w' ? 'brancas' : 'pretas')
      this.avisarQuemSaiu(estado, cor, (adversario) => ({ tipo: 'fim', codigo: estado.codigo, adversario, resultado: resultado === 'empate' ? 'empate' : venceu ? 'venceu' : 'perdeu', motivo }))
    }
  }

  /** A conta do rating da partida ranqueada que acabou (null nas outras): o Elo de cada um, com o rating de agora do
   * banco (alguém pode ter jogado outra ranqueada no meio tempo), e as mudanças pra gravar. Não conta a partida
   * abandonada antes de cada um jogar, nem a da mesma dupla que já mudou o rating `PARTIDAS_POR_DUPLA_POR_DIA` vezes nas
   * últimas 24 h. Sem o banco no momento, a partida acaba sem mexer no rating. */
  private async contarORating(estado: EstadoDaSala, resultado: Resultado): Promise<{ noFim: RatingNoFim; mudancas: D1PreparedStatement[] } | null> {
    const { brancas, pretas } = estado
    if (!estado.ratings || !brancas || !pretas) return null
    if (estado.lances.length < LANCES_PARA_CONTAR) return { noFim: { contou: false, porque: 'poucos-lances' }, mudancas: [] }
    let linhas: { id: string; rating: number; partidas_ranqueadas: number }[]
    let daDupla: number
    try {
      const [contas, dupla] = await Promise.all([
        this.env.DB.prepare('SELECT id, rating, partidas_ranqueadas FROM usuarios WHERE id IN (?1, ?2)').bind(brancas.id, pretas.id).all<{ id: string; rating: number; partidas_ranqueadas: number }>(),
        this.env.DB.prepare(
          `SELECT COUNT(*) AS n FROM salas WHERE ranqueada = 1 AND variacao_brancas IS NOT NULL AND atualizada_em > ?3
             AND ((brancas_id = ?1 AND pretas_id = ?2) OR (brancas_id = ?2 AND pretas_id = ?1))`,
        )
          .bind(brancas.id, pretas.id, Date.now() - UM_DIA_MS)
          .first<{ n: number }>(),
      ])
      linhas = contas.results
      daDupla = dupla?.n ?? 0
    } catch {
      return null
    }
    if (daDupla >= PARTIDAS_POR_DUPLA_POR_DIA) return { noFim: { contou: false, porque: 'mesma-dupla' }, mudancas: [] }
    const w = linhas.find((l) => l.id === brancas.id)
    const b = linhas.find((l) => l.id === pretas.id)
    // uma das contas foi apagada no meio da partida
    if (!w || !b) return null
    const pontos = resultado === 'brancas' ? 1 : resultado === 'empate' ? 0.5 : 0
    const variacao = { w: variacaoDoRating(w.rating, b.rating, pontos, w.partidas_ranqueadas), b: variacaoDoRating(b.rating, w.rating, 1 - pontos, b.partidas_ranqueadas) }
    const mudar = (id: string, quanto: number) =>
      this.env.DB.prepare('UPDATE usuarios SET rating = MAX(?3, rating + ?2), partidas_ranqueadas = partidas_ranqueadas + 1 WHERE id = ?1').bind(id, quanto, RATING_MINIMO)
    return { noFim: { contou: true, antes: { w: w.rating, b: b.rating }, variacao }, mudancas: [mudar(brancas.id, variacao.w), mudar(pretas.id, variacao.b)] }
  }

  /** Convite sem resposta expira; partida parada perde quem está com a vez (na blitz, quando o tempo dela acaba). */
  async alarm() {
    const estado = await this.ler()
    if (!estado) return
    if (estado.status === 'aguardando') {
      estado.status = 'expirada'
      await this.gravar(estado)
      await this.env.DB.prepare('UPDATE salas SET status = ?1, atualizada_em = ?2 WHERE codigo = ?3').bind('expirada', Date.now(), estado.codigo).run()
      this.avisarTodos(estado)
    } else if (estado.status === 'andamento') {
      const vez = new Chess(estado.fen).turn()
      const relogio = estado.relogio
      // o alarme pode acordar um pouco antes da hora: aí só marca de novo
      if (relogio && relogio.desde !== null && Date.now() < relogio.desde + relogio.restante[vez] - 20) {
        await this.ctx.storage.setAlarm(relogio.desde + relogio.restante[vez])
        return
      }
      if (relogio) await this.acabouOTempo(estado, vez)
      else await this.encerrar(estado, vez === 'w' ? 'pretas' : 'brancas', 'tempo')
    }
  }

  async webSocketClose(conexao: WebSocket) {
    const estado = await this.ler()
    if (estado) this.avisarPresenca(estado, conexao)
  }

  async webSocketError(conexao: WebSocket) {
    await this.webSocketClose(conexao)
  }

  /** O aviso com o jogo fechado (ver push.ts) pra quem é da cor e não está com esta partida aberta na tela. A sala não
   * espera o aviso sair (waitUntil). */
  private avisarQuemSaiu(estado: EstadoDaSala, cor: Cor, montar: (adversario: string) => Acontecimento) {
    const quem = cor === 'w' ? estado.brancas : estado.pretas
    const outro = cor === 'w' ? estado.pretas : estado.brancas
    if (!quem || !outro || this.conectados().has(quem.id)) return
    this.ctx.waitUntil(avisar(this.env, quem.id, montar(outro.nome)))
  }

  private corDe(estado: EstadoDaSala, usuarioId: string): Cor | null {
    if (estado.brancas?.id === usuarioId) return 'w'
    if (estado.pretas?.id === usuarioId) return 'b'
    return null
  }

  private conectados(saindo?: WebSocket): Set<string> {
    const ids = new Set<string>()
    for (const conexao of this.ctx.getWebSockets()) {
      if (conexao !== saindo) ids.add(this.ctx.getTags(conexao)[0])
    }
    return ids
  }

  /** O relógio como o aparelho precisa: o que resta, desde quando corre a vez de agora e a hora do servidor (o aparelho
   * calcula o que passou sem depender do relógio dele estar certo). */
  private relogioParaEnviar(estado: EstadoDaSala) {
    const relogio = estado.relogio
    return relogio ? { restante: relogio.restante, desde: relogio.desde, agora: Date.now() } : null
  }

  /** O que cada jogador vê. Só nomes: o id de quem joga não sai do servidor. */
  private fotografia(estado: EstadoDaSala, usuarioId: string, saindo?: WebSocket) {
    const cor = this.corDe(estado, usuarioId)
    const adversario = cor === 'w' ? estado.pretas : estado.brancas
    return {
      t: 'estado',
      codigo: estado.codigo,
      status: estado.status,
      brancas: estado.brancas?.nome ?? null,
      pretas: estado.pretas?.nome ?? null,
      minhaCor: cor,
      lances: estado.lances,
      resultado: estado.resultado,
      motivo: estado.motivo,
      empate: estado.status === 'andamento' ? (estado.empate ?? null) : null,
      adversarioConectado: !!adversario && this.conectados(saindo).has(adversario.id),
      ritmo: estado.ritmo ?? null,
      relogio: this.relogioParaEnviar(estado),
      automatica: !!estado.automatica,
      ranqueada: !!estado.ratings,
      ratings: estado.ratings ?? null,
      rating: estado.rating ?? null,
      vestimentaDoAdversario: (cor && estado.vestimentas?.[cor === 'w' ? 'b' : 'w']) ?? null,
      titulos: { w: estado.titulos?.w ?? null, b: estado.titulos?.b ?? null },
    }
  }

  private enviar(mensagem: unknown, saindo?: WebSocket) {
    const texto = JSON.stringify(mensagem)
    for (const conexao of this.ctx.getWebSockets()) {
      if (conexao === saindo) continue
      try {
        conexao.send(texto)
      } catch {
        // conexão já caiu: quem voltar recebe o estado inteiro
      }
    }
  }

  private avisarTodos(estado: EstadoDaSala) {
    for (const conexao of this.ctx.getWebSockets()) {
      try {
        conexao.send(JSON.stringify(this.fotografia(estado, this.ctx.getTags(conexao)[0])))
      } catch {
        // conexão já caiu: quem voltar recebe o estado inteiro
      }
    }
  }

  private avisarPresenca(estado: EstadoDaSala, saindo?: WebSocket) {
    for (const conexao of this.ctx.getWebSockets()) {
      if (conexao === saindo) continue
      const usuarioId = this.ctx.getTags(conexao)[0]
      const { adversarioConectado } = this.fotografia(estado, usuarioId, saindo)
      try {
        conexao.send(JSON.stringify({ t: 'presenca', adversarioConectado }))
      } catch {
        // conexão já caiu: quem voltar recebe o estado inteiro
      }
    }
  }
}
