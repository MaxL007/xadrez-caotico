import { Chess } from 'chess.js'
import { guardarProgresso, lerConquistas, lerRecompensas, receberConquistas, receberVitorias, sessaoAtual } from '../dados/servidor'
import { renovarReservas } from './bilhete'
import type { Dificuldade } from '../jogo/engine'
import { resultadoDaPartida, type PartidaXadrez } from '../dados/xadrezRepo'
import catalogo from '../catalogos/conquistas.json'
import { HABILIDADES } from './habilidades'

// Conquistas e óticoins. Só contam as partidas contra a máquina: as com amigos ficam de fora. Capturas, xeques, roques,
// ascensões (as promoções de quem joga), as jogadas especiais, as capturas com habilidade e as vitórias (todas, as do Difícil pra cima, as do Mestre e
// as sem ajuda) saem das partidas
// salvas na conta; os convites aceitos, o servidor conta. Cada conquista paga uma vez só,
// e quem guarda o que já foi pago é o servidor.

export type Medida =
  | 'peoes'
  | 'torres'
  | 'cavalos'
  | 'bispos'
  | 'rainhas'
  | 'roques'
  | 'xeques'
  | 'ascensoes'
  | 'vitorias'
  | 'vitoriasDificil'
  | 'vitoriasMestre'
  | 'vitoriasSemAjuda'
  | 'enPassant'
  | 'mateRelampago'
  | 'mateComCavalo'
  | 'mateComPeao'
  | 'ascensaoACavalo'
  | 'mateComAscensao'
  | 'mateComRoque'
  | 'capturasComHabilidade'
  | 'habilidadesDiferentes'
  | 'convites'
export type Nivel = 'basicas' | 'intermediarias' | 'avancadas'

export interface Conquista {
  id: string
  nivel: Nivel
  medida: Medida
  meta: number
  oticoins: number
}

export const NIVEIS = catalogo.niveis as Nivel[]
export const CONQUISTAS = catalogo.conquistas as Conquista[]

export type Contagem = Record<Medida, number>

/** O mate relâmpago: até este lance da partida (o 20º das brancas e o das pretas). */
const LANCE_DO_MATE_RELAMPAGO = 20

const CAPTURADA: Record<string, Medida> = { p: 'peoes', r: 'torres', n: 'cavalos', b: 'bispos', q: 'rainhas' }
const vazia = (): Contagem => ({
  peoes: 0,
  torres: 0,
  cavalos: 0,
  bispos: 0,
  rainhas: 0,
  roques: 0,
  xeques: 0,
  ascensoes: 0,
  vitorias: 0,
  vitoriasDificil: 0,
  vitoriasMestre: 0,
  vitoriasSemAjuda: 0,
  enPassant: 0,
  mateRelampago: 0,
  mateComCavalo: 0,
  mateComPeao: 0,
  ascensaoACavalo: 0,
  mateComAscensao: 0,
  mateComRoque: 0,
  capturasComHabilidade: 0,
  habilidadesDiferentes: 0,
  convites: 0,
})

/** O que uma partida soma, e as habilidades que quem joga usou nela (as diferentes não se somam: se juntam). */
interface ContadoNaPartida {
  contagem: Contagem
  habilidades: string[]
}

// refazer uma partida custa: cada uma é contada uma vez só, enquanto não muda
const contadas = new Map<string, ContadoNaPartida>()

function contarPartida(partida: PartidaXadrez): ContadoNaPartida {
  const chave = `${partida.id}:${partida.pgn.length}:${partida.status}`
  const pronta = contadas.get(chave)
  if (pronta) return pronta
  const contagem = vazia()
  const habilidades = new Set<string>()
  try {
    const chess = new Chess()
    if (partida.pgn) chess.loadPgn(partida.pgn)
    for (const [indice, lance] of chess.history({ verbose: true }).entries()) {
      if (lance.color !== partida.corJogador) continue
      const capturada = lance.captured && CAPTURADA[lance.captured]
      if (capturada) contagem[capturada]++
      const roque = /[kq]/.test(lance.flags)
      if (roque) contagem.roques++
      if (/[+#]$/.test(lance.san)) contagem.xeques++
      // a ascensão: o peão que chega na última casa e vira outra peça
      if (lance.flags.includes('p')) contagem.ascensoes++
      // as jogadas especiais (pedido do usuário, 13/12): uma coleção, cada uma vale uma vez
      // a habilidade da captura: o golpe guardado pelo índice do lance (as partidas de antes do replay não têm)
      const golpe = partida.golpes?.[indice]
      if (lance.captured && golpe && Object.prototype.hasOwnProperty.call(HABILIDADES, golpe)) {
        contagem.capturasComHabilidade++
        habilidades.add(golpe)
      }
      if (lance.flags.includes('e')) contagem.enPassant++
      if (lance.promotion === 'n') contagem.ascensaoACavalo++
      if (lance.san.endsWith('#')) {
        // o número do lance, contando os dois lados (as partidas contra a máquina começam da posição inicial)
        if (Math.floor(indice / 2) + 1 <= LANCE_DO_MATE_RELAMPAGO) contagem.mateRelampago++
        // quem deu o mate é a peça que andou: no roque, o rei e a torre juntos; na ascensão, a peça nova
        if (roque) contagem.mateComRoque++
        else if (lance.promotion) contagem.mateComAscensao++
        else if (lance.piece === 'p') contagem.mateComPeao++
        else if (lance.piece === 'n') contagem.mateComCavalo++
      }
    }
  } catch {
    // partida com PGN estragado não conta
  }
  if (partida.status === 'FINALIZADA' && resultadoDaPartida(partida) === 'venceu') {
    contagem.vitorias++
    // o desafio por dificuldade (pedido do usuário, 13/12): a vitória no Mestre conta também pro Difícil, e a partida de
    // antes da escolha da dificuldade foi contra a máquina de sempre, que é a difícil
    const dificuldade = partida.dificuldade ?? 'dificil'
    if (dificuldade === 'dificil' || dificuldade === 'mestre') contagem.vitoriasDificil++
    if (dificuldade === 'mestre') contagem.vitoriasMestre++
    // por conta própria: do Intermediário pra cima, sem a Dica nem o Desfazer (no Difícil e no Mestre não há os dois)
    if (dificuldade !== 'facil' && !partida.usouAjuda) contagem.vitoriasSemAjuda++
  }
  const contado = { contagem, habilidades: [...habilidades] }
  contadas.set(chave, contado)
  return contado
}

/** Soma as partidas contra a máquina, dando uma folga ao navegador a cada punhado. */
export async function contarPartidas(partidas: PartidaXadrez[]): Promise<Contagem> {
  const total = vazia()
  const habilidades = new Set<string>()
  for (const [i, partida] of partidas.entries()) {
    const contado = contarPartida(partida)
    for (const medida of Object.keys(total) as Medida[]) total[medida] += contado.contagem[medida]
    for (const habilidade of contado.habilidades) habilidades.add(habilidade)
    if (i % 25 === 24) await new Promise((pronto) => setTimeout(pronto))
  }
  total.habilidadesDiferentes = habilidades.size
  return total
}

/** Óticoins por vitória contra a máquina, pela dificuldade (o servidor paga o mesmo). */
export const PREMIO_DA_VITORIA: Record<Dificuldade, number> = { facil: 1, intermediario: 2, dificil: 5, mestre: 7 }

const chaveDasVitoriasPagas = (usuario: string) => `xadrezCaotico:vitoriasPagas:${usuario}`

function vitoriasPagasNoAparelho(usuario: string): string[] {
  try {
    const lidas = JSON.parse(localStorage.getItem(chaveDasVitoriasPagas(usuario)) ?? '[]') as unknown
    return Array.isArray(lidas) ? lidas.filter((id): id is string => typeof id === 'string') : []
  } catch {
    return []
  }
}

/** No máximo 3 recompensas por vitória a cada 60 minutos, em qualquer modo (o servidor confere e é quem vale). */
export const RECOMPENSAS_POR_HORA = 3
const UMA_HORA = 60 * 60 * 1000

/** Vitória contra a máquina que paga óticoins, ganha e ainda não registrada no servidor. Sem o bilhete do começo da
 * partida (nem um de reserva, de quem começou sem internet), o servidor não paga: nem manda. */
const vitoriaAReceber = (p: PartidaXadrez, registradas: Set<string>) =>
  !!p.dificuldade && (!!p.bilhete || !!p.bilheteReserva) && !p.demonstracao && p.status === 'FINALIZADA' && resultadoDaPartida(p) === 'venceu' && !registradas.has(p.id)

/**
 * Manda as vitórias contra a máquina que ainda não foram pagas (só as jogadas com dificuldade escolhida). A que ainda
 * não subiu pra nuvem fica pra próxima vez. Devolve quanto entrou agora, quantas ficaram sem prêmio pelo limite da hora
 * e o saldo, se o servidor respondeu.
 */
async function receberAsVitorias(partidas: PartidaXadrez[]): Promise<{ premio: number; semPremio: number; oticoins: number } | null> {
  const usuario = sessaoAtual()?.usuario.id
  if (!usuario) return null
  const pagas = new Set(vitoriasPagasNoAparelho(usuario))
  // as mais antigas primeiro: elas chegaram antes e ficam com as vagas da hora
  const aPagar = partidas
    .filter((p) => vitoriaAReceber(p, pagas))
    .sort((a, b) => a.atualizadaEm - b.atualizadaEm)
    .slice(0, 20)
  if (aPagar.length === 0) return null
  const resposta = await receberVitorias(aPagar.map((p) => p.id))
  for (const id of resposta.jaPagas) pagas.add(id)
  try {
    localStorage.setItem(chaveDasVitoriasPagas(usuario), JSON.stringify([...pagas]))
  } catch {
    // sem localStorage: manda de novo da próxima vez, e o servidor não paga duas vezes
  }
  return { premio: resposta.pagas.reduce((soma, p) => soma + p.oticoins, 0), semPremio: resposta.semPremio?.length ?? 0, oticoins: resposta.oticoins }
}

/** A vitória que acabou de sair paga? Sem vaga na hora, diz a partir de quando (no relógio deste aparelho) volta a pagar.
 * `aReceber`: sem internet agora, paga quando ela voltar. */
export type RecompensaDaVitoria = { paga: true; aReceber?: boolean } | { paga: false; liberaEm: number } | { paga: false; semBilhete: true }

/**
 * Confere, na tela de vitória, se ela vai pagar: as recompensas que o servidor já pagou na última hora mais as vitórias
 * deste aparelho que ainda vão chegar lá antes dela. Sem conexão, conta que paga (quem decide é o servidor, depois).
 */
export async function recompensaDaVitoria(partidas: PartidaXadrez[], idDaVitoria: string): Promise<RecompensaDaVitoria> {
  const usuario = sessaoAtual()?.usuario.id
  if (!usuario) return { paga: true }
  // a partida começou sem o servidor saber (sem conexão no começo) e sem bilhete de reserva no aparelho: não paga
  const vitoria = partidas.find((p) => p.id === idDaVitoria)
  if (vitoria && !vitoria.bilhete && !vitoria.bilheteReserva) return { paga: false, semBilhete: true }
  let recompensas: Awaited<ReturnType<typeof lerRecompensas>>
  try {
    recompensas = await lerRecompensas()
  } catch {
    // sem internet: paga quando ela voltar (quem decide é o servidor)
    return { paga: true, aReceber: true }
  }
  const registradas = new Set(vitoriasPagasNoAparelho(usuario))
  // tudo no relógio do servidor; `diferenca` leva pro deste aparelho
  const { limite, agora } = recompensas
  const diferenca = Date.now() - agora
  const naHora = () => pagas.filter((quando) => quando > agora - UMA_HORA)
  const pagas = [...recompensas.recebidas]
  // as vitórias daqui que ainda não chegaram vão antes desta: as que acharem vaga, pagam agora
  for (const _ of partidas.filter((p) => p.id !== idDaVitoria && vitoriaAReceber(p, registradas))) {
    if (naHora().length < limite) pagas.push(agora)
  }
  const ocupadas = naHora().sort((a, b) => a - b)
  if (ocupadas.length < limite) return { paga: true }
  // libera quando sobrar menos de `limite` na última hora: quando a que ficou de fora da conta fizer uma hora
  return { paga: false, liberaEm: ocupadas[ocupadas.length - limite] + UMA_HORA + diferenca }
}

export interface SituacaoDasConquistas {
  contagem: Contagem
  /** null pra quem não entrou numa conta: as conquistas aparecem, mas não pagam. */
  oticoins: number | null
  recebidas: string[]
  /** Pagas agora, pra avisar na tela. */
  novas: Conquista[]
  /** Óticoins das vitórias contra a máquina pagas agora. */
  premioDasVitorias: number
  /** Vitórias que chegaram agora com as recompensas da hora já usadas: ficam sem prêmio. */
  vitoriasSemPremio: number
  /** Óticoins esperando o servidor: as vitórias com bilhete que ainda não chegaram lá (sujeitas ao limite da hora) e as
   * conquistas alcançadas ainda não pagas. Sem internet, é o que entra quando ela voltar. */
  aReceber: number
  /** Sem internet agora: o progresso é o contado neste aparelho, e o saldo e as conquistas recebidas, os da última vez. */
  semConexao: boolean
}

/** As conquistas que ainda não saíram, das mais perto do fim pras mais longe (as que já começaram primeiro): a Loja mostra
 * as três pra quem não tem as óticoins, e o Perfil, a primeira. */
export function maisPerto(situacao: Pick<SituacaoDasConquistas, 'contagem' | 'recebidas'>, quantas: number) {
  return CONQUISTAS.filter((c) => !situacao.recebidas.includes(c.id) && situacao.contagem[c.medida] < c.meta)
    .map((c) => ({ conquista: c, atual: situacao.contagem[c.medida] }))
    .sort((a, b) => b.atual / b.conquista.meta - a.atual / a.conquista.meta || a.conquista.meta - b.conquista.meta)
    .slice(0, quantas)
}

// o último progresso que o servidor guardou, por conta: só manda de novo quando muda
const progressoEnviado = new Map<string, string>()

/** Manda o progresso pros amigos verem no perfil. Os convites o servidor conta sozinho. */
function enviarProgresso(contagem: Contagem) {
  const usuario = sessaoAtual()?.usuario.id
  if (!usuario) return
  const { convites: _, ...doAparelho } = contagem
  const texto = JSON.stringify(doAparelho)
  if (progressoEnviado.get(usuario) === texto) return
  progressoEnviado.set(usuario, texto)
  void guardarProgresso(doAparelho).catch(() => progressoEnviado.delete(usuario))
}

/** O que este aparelho sabe da conta desde a última vez que falou com o servidor: o saldo, as conquistas recebidas e os
 * convites aceitos. Sem internet, o painel mostra isto (pedido do usuário, 4/12). */
interface ContaConhecida {
  oticoins: number
  recebidas: string[]
  convites: number
}

const chaveDaConta = (usuario: string) => `xadrezCaotico:contaConhecida:${usuario}`

function contaConhecida(usuario: string): ContaConhecida | null {
  try {
    const lida = JSON.parse(localStorage.getItem(chaveDaConta(usuario)) ?? 'null') as ContaConhecida | null
    return lida && typeof lida.oticoins === 'number' && Array.isArray(lida.recebidas) ? lida : null
  } catch {
    return null
  }
}

function guardarConta(usuario: string, conta: ContaConhecida) {
  try {
    localStorage.setItem(chaveDaConta(usuario), JSON.stringify(conta))
  } catch {
    // sem localStorage: sem conexão, o painel não mostra o saldo
  }
}

/** As óticoins que esperam o servidor: as vitórias com bilhete ainda não registradas e as conquistas alcançadas e não pagas. */
function aReceberDe(usuario: string, partidas: PartidaXadrez[], contagem: Contagem, recebidas: string[]): number {
  const registradas = new Set(vitoriasPagasNoAparelho(usuario))
  const vitorias = partidas.filter((p) => vitoriaAReceber(p, registradas)).reduce((soma, p) => soma + (p.dificuldade ? PREMIO_DA_VITORIA[p.dificuldade] : 0), 0)
  const conquistas = CONQUISTAS.filter((c) => contagem[c.medida] >= c.meta && !recebidas.includes(c.id)).reduce((soma, c) => soma + c.oticoins, 0)
  return vitorias + conquistas
}

/**
 * Confere o que foi alcançado e recebe as óticoins do que ainda não foi pago. Sem internet, não falha: devolve o
 * progresso contado neste aparelho, o saldo da última vez e o que vai entrar quando ela voltar (`semConexao`).
 */
export async function verificarConquistas(partidas: PartidaXadrez[]): Promise<SituacaoDasConquistas> {
  const contagem = await contarPartidas(partidas)
  const usuario = sessaoAtual()?.usuario.id
  if (!usuario) return { contagem, oticoins: null, recebidas: [], novas: [], premioDasVitorias: 0, vitoriasSemPremio: 0, aReceber: 0, semConexao: false }
  enviarProgresso(contagem)
  // as vitórias pagam antes: sem conexão, as conquistas seguem do mesmo jeito
  const vitorias = await receberAsVitorias(partidas).catch(() => null)
  const premioDasVitorias = vitorias?.premio ?? 0
  const vitoriasSemPremio = vitorias?.semPremio ?? 0
  // depois de receber as vitórias (que gastam os bilhetes de reserva delas), os do aparelho se renovam
  await renovarReservas(partidas).catch(() => undefined)
  let conta: Awaited<ReturnType<typeof lerConquistas>>
  try {
    conta = await lerConquistas()
  } catch {
    const conhecida = contaConhecida(usuario)
    contagem.convites = conhecida?.convites ?? 0
    const recebidas = conhecida?.recebidas ?? []
    return { contagem, oticoins: conhecida?.oticoins ?? 0, recebidas, novas: [], premioDasVitorias: 0, vitoriasSemPremio: 0, aReceber: aReceberDe(usuario, partidas, contagem, recebidas), semConexao: true }
  }
  contagem.convites = conta.convites
  const alcancadas = CONQUISTAS.filter((c) => contagem[c.medida] >= c.meta && !conta.recebidas.includes(c.id))
  const pagas = alcancadas.length ? await receberConquistas(alcancadas.map((c) => c.id)) : { oticoins: conta.oticoins, recebidas: conta.recebidas, novas: [] as string[] }
  guardarConta(usuario, { oticoins: pagas.oticoins, recebidas: pagas.recebidas, convites: conta.convites })
  return {
    contagem,
    oticoins: pagas.oticoins,
    recebidas: pagas.recebidas,
    novas: CONQUISTAS.filter((c) => pagas.novas.includes(c.id)),
    premioDasVitorias,
    vitoriasSemPremio,
    aReceber: aReceberDe(usuario, partidas, contagem, pagas.recebidas),
    semConexao: false,
  }
}
