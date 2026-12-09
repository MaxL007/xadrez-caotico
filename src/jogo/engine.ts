import { Chess, type Square } from 'chess.js'
import { buscarNoLivro, chavePosicao, type LivroDeAberturas } from './pgnBook'
import { buscarAprendizado, type LanceAprendido } from '../dados/xadrezAprendizadoRepo'
import { lanceDoMestre } from './mestre'

// valores em centésimos de peão (centipawns) — convenção padrão, casa com as tabelas de posição abaixo
const VALOR_PECA: Record<string, number> = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 }

// ---------------------------------------------------------------------------
// Tabelas de posição por peça (avaliação simplificada — valores clássicos de
// "piece-square tables") — recompensam casas tipicamente fortes pra cada peça
// (peões avançados e no centro, cavalos centralizados, rei protegido no início
// do jogo etc.), do ponto de vista das brancas. Pras pretas, a tabela é usada
// espelhada verticalmente.
// ---------------------------------------------------------------------------
const PST_PEAO = [
  0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5,
  0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0,
]
const PST_CAVALO = [
  -50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30, -30, 5, 15,
  20, 20, 15, 5, -30, -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20, -40,
  -50, -40, -30, -30, -30, -30, -40, -50,
]
const PST_BISPO = [
  -20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5, 5, 10, 10,
  5, 5, -10, -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10, -20, -10,
  -10, -10, -10, -10, -10, -20,
]
const PST_TORRE = [
  0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0,
  0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0,
]
const PST_DAMA = [
  -20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0,
  -5, 0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10,
  -10, -20,
]
const PST_REI_MEIO = [
  -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40,
  -30, -30, -40, -40, -50, -50, -40, -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20,
  -20, -10, 20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20,
]

const PST: Record<string, number[]> = { p: PST_PEAO, n: PST_CAVALO, b: PST_BISPO, r: PST_TORRE, q: PST_DAMA, k: PST_REI_MEIO }

function indiceCasa(square: string, cor: 'w' | 'b'): number {
  const coluna = square.charCodeAt(0) - 97
  const linha = 8 - parseInt(square[1], 10)
  const indice = linha * 8 + coluna
  return cor === 'w' ? indice : 63 - indice
}

/** Avalia a posição (material + tabelas de posição + mobilidade) do ponto de vista das brancas. */
function avaliarPosicao(chess: Chess): number {
  let pontos = 0
  for (const linha of chess.board()) {
    for (const casa of linha) {
      if (!casa) continue
      const valorBase = VALOR_PECA[casa.type] ?? 0
      const tabela = PST[casa.type]
      const bonus = tabela ? tabela[indiceCasa(casa.square, casa.color)] : 0
      const total = valorBase + bonus
      pontos += casa.color === 'w' ? total : -total
    }
  }
  // mobilidade — quem tem mais lances disponíveis tende a estar com a posição mais ativa
  const mobilidade = chess.moves().length
  pontos += chess.turn() === 'w' ? mobilidade * 2 : -mobilidade * 2
  return pontos
}

/** Ordena lances com capturas primeiro (as mais vantajosas antes) — melhora muito a poda alfa-beta. */
function ordenarLances(chess: Chess): string[] {
  return chess
    .moves({ verbose: true })
    .sort((a, b) => {
      const valorA = a.captured ? (VALOR_PECA[a.captured] ?? 0) - (VALOR_PECA[a.piece] ?? 0) / 10 : -1
      const valorB = b.captured ? (VALOR_PECA[b.captured] ?? 0) - (VALOR_PECA[b.piece] ?? 0) / 10 : -1
      return valorB - valorA
    })
    .map((m) => m.san)
}

interface OrcamentoBusca {
  fim: number
}

/** Busca negamax com poda alfa-beta, limitada por um orçamento de tempo (aprofundamento iterativo). */
function negamax(chess: Chess, profundidade: number, alfa: number, beta: number, sinal: 1 | -1, orcamento: OrcamentoBusca): number {
  // levou mate: péssimo pra quem tem a vez, seja de que cor for (e quanto mais cedo, pior). Multiplicar pelo sinal,
  // como a avaliação, fazia o mate nas pretas parecer bom pra elas, e a máquina de brancas fugia de dar mate
  if (chess.isCheckmate()) return -100000 - profundidade
  if (chess.isDraw() || chess.isStalemate()) return 0
  if (profundidade === 0 || performance.now() > orcamento.fim) return sinal * avaliarPosicao(chess)

  let melhor = -Infinity
  for (const san of ordenarLances(chess)) {
    chess.move(san)
    const valor = -negamax(chess, profundidade - 1, -beta, -alfa, (sinal * -1) as 1 | -1, orcamento)
    chess.undo()
    if (valor > melhor) melhor = valor
    if (melhor > alfa) alfa = melhor
    if (alfa >= beta) break
    if (performance.now() > orcamento.fim) break
  }
  return melhor
}

interface Avaliado {
  san: string
  valor: number
}

/**
 * A nota de cada lance da raiz nessa profundidade; `completo` diz se deu tempo de ver todos. O melhor da profundidade
 * anterior vai primeiro: se o tempo acabar no meio, ele já foi visto de novo e só perde pra um lance melhor que ele.
 */
function avaliarNaProfundidade(chess: Chess, profundidade: number, orcamento: OrcamentoBusca, primeiro: string | null): { avaliados: Avaliado[]; completo: boolean } {
  const sinal: 1 | -1 = chess.turn() === 'w' ? 1 : -1
  const avaliados: Avaliado[] = []
  const lances = ordenarLances(chess).sort((a, b) => Number(b === primeiro) - Number(a === primeiro))
  for (const san of lances) {
    chess.move(san)
    const valor = -negamax(chess, profundidade - 1, -Infinity, Infinity, (sinal * -1) as 1 | -1, orcamento)
    chess.undo()
    avaliados.push({ san, valor })
    if (performance.now() > orcamento.fim) return { avaliados, completo: false }
  }
  return { avaliados, completo: true }
}

/** Tempo máximo (ms) que a máquina pode "pensar" por lance no difícil — aprofunda o quanto der dentro desse orçamento. */
const ORCAMENTO_BUSCA_MS = 900
const PROFUNDIDADE_MAXIMA = 6

export type Dificuldade = 'facil' | 'intermediario' | 'dificil' | 'mestre'
export const DIFICULDADES: Dificuldade[] = ['facil', 'intermediario', 'dificil', 'mestre']
/** O tempo de pensar do Mestre, fora da blitz. */
const TEMPO_DO_MESTRE_MS = 1200

/** Como a máquina joga em cada dificuldade. */
interface Nivel {
  /** Abre com o livro de partidas de referência. */
  livro: boolean
  /** Usa o que aprendeu jogando. */
  aprendizado: boolean
  profundidade: number
  tempoMs: number
  /** Chance de, num lance, não jogar o melhor: sorteia entre os `entre` melhores (Infinity: qualquer lance legal). */
  descuido: number
  entre: number
}

const NIVEIS: Record<Dificuldade, Nivel> = {
  // olha só um lance à frente e se distrai bastante: bom pra quem está aprendendo
  facil: { livro: false, aprendizado: false, profundidade: 1, tempoMs: 200, descuido: 0.4, entre: Infinity },
  // abre pelo livro, pensa até três lances à frente e de vez em quando joga um lance bom, mas não o melhor
  intermediario: { livro: true, aprendizado: false, profundidade: 3, tempoMs: 450, descuido: 0.2, entre: 3 },
  // tudo o que ela tem: o livro, o que aprendeu e a busca mais funda
  dificil: { livro: true, aprendizado: true, profundidade: PROFUNDIDADE_MAXIMA, tempoMs: ORCAMENTO_BUSCA_MS, descuido: 0, entre: 1 },
  // o Stockfish (mestre.ts); este nível é só o de reserva, quando o motor não carrega: a busca do difícil, sem o livro
  mestre: { livro: false, aprendizado: false, profundidade: PROFUNDIDADE_MAXIMA, tempoMs: ORCAMENTO_BUSCA_MS, descuido: 0, entre: 1 },
}

/** Quanto (em centésimos de peão) a busca desconta, na raiz, de um lance com que a máquina já perdeu mais do que ganhou
 * nessa posição: com outro quase tão bom, ela tenta o outro; se ele é bem melhor que os demais (salvar a dama, dar
 * mate), ela joga mesmo assim. */
const DESCONTO_DO_LANCE_QUE_PERDE = 80

/**
 * Aprofundamento iterativo: tenta profundidade 1, 2, 3... até a do nível ou o tempo acabar, ficando com o melhor lance
 * do nível mais fundo que chegou a ver. No descuido, sorteia entre os melhores da última profundidade vista inteira.
 * `evitar`: os lances que já perderam aqui (ver `lerAprendizado`), com a nota descontada.
 */
function jogadaPorBusca(chess: Chess, nivel: Nivel, evitar: ReadonlySet<string> = new Set()): string | null {
  const nota = (a: Avaliado) => a.valor - (evitar.has(a.san) ? DESCONTO_DO_LANCE_QUE_PERDE : 0)
  const orcamento: OrcamentoBusca = { fim: performance.now() + nivel.tempoMs }
  let melhor: string | null = null
  let ultimaInteira: Avaliado[] = []
  for (let profundidade = 1; profundidade <= nivel.profundidade; profundidade++) {
    const { avaliados, completo } = avaliarNaProfundidade(chess, profundidade, orcamento, melhor)
    // o primeiro de nota mais alta, mesmo se o tempo acabou no meio da profundidade (o melhor de antes foi visto primeiro)
    const doNivel = avaliados.reduce<Avaliado | null>((atual, a) => (!atual || nota(a) > nota(atual) ? a : atual), null)
    if (doNivel) melhor = doNivel.san
    if (completo) ultimaInteira = avaliados
    if (performance.now() > orcamento.fim) break
  }
  if (nivel.descuido > 0 && Math.random() < nivel.descuido && ultimaInteira.length > 0) {
    const opcoes = [...ultimaInteira].sort((a, b) => nota(b) - nota(a)).slice(0, nivel.entre)
    return opcoes[Math.floor(Math.random() * opcoes.length)].san
  }
  return melhor
}

function escolherPeso<T extends { count: number }>(entradas: T[]): T {
  const total = entradas.reduce((s, e) => s + e.count, 0)
  let r = Math.random() * total
  for (const e of entradas) {
    r -= e.count
    if (r <= 0) return e
  }
  return entradas[entradas.length - 1]
}

/** Só considera um lance "aprendido" se já apareceu em pelo menos essas partidas — evita decidir em cima de 1 amostra. */
const AMOSTRAS_MINIMAS_APRENDIZADO = 3

/** Pontuação de sucesso de um lance aprendido — vitória vale 2, empate 1, derrota -2. */
function pontuacaoLance(l: LanceAprendido): number {
  return l.vitorias * 2 + l.empates - l.derrotas * 2
}

/**
 * O que o aprendizado diz nessa posição, entre os lances com amostra suficiente. Os de saldo negativo (perderam mais do
 * que ganharam) não são escolhidos: vão pra `evitar`, e a busca desconta a nota deles. Antes eles eram escolhidos
 * mesmo assim, e quem vencesse a máquina 3 vezes do mesmo jeito repetia a receita pra sempre (visto em 8/12). Entre os
 * outros, sorteia entre os perto do melhor desempenho (mantém alguma exploração, não trava sempre no mesmo).
 */
function lerAprendizado(lances: LanceAprendido[] | undefined): { lance: string | null; evitar: Set<string> } {
  const candidatos = (lances ?? [])
    .map((l) => ({ san: l.san, total: l.vitorias + l.derrotas + l.empates, pontos: pontuacaoLance(l) }))
    .filter((c) => c.total >= AMOSTRAS_MINIMAS_APRENDIZADO)
  const evitar = new Set(candidatos.filter((c) => c.pontos < 0).map((c) => c.san))
  const bons = candidatos.filter((c) => c.pontos >= 0).map((c) => ({ san: c.san, taxa: c.pontos / c.total }))
  if (bons.length === 0) return { lance: null, evitar }
  const melhorTaxa = Math.max(...bons.map((c) => c.taxa))
  const melhores = bons.filter((c) => c.taxa >= melhorTaxa - 0.5)
  return { lance: melhores[Math.floor(Math.random() * melhores.length)].san, evitar }
}

/**
 * Escolhe o lance da máquina, em três camadas (cada dificuldade usa as dela, ver NIVEIS):
 * 1. Livro de partidas de referência (livro.json), se a posição aparecer nele — resposta na hora;
 * 2. O que a própria máquina já aprendeu jogando (vitórias/derrotas/empates registrados a partir
 *    dessa posição, tanto em partidas reais quanto no modo demonstração) — quanto mais partidas
 *    concluídas, mais essa camada tem pra oferecer. O lance que mais perdeu do que ganhou não volta
 *    por aqui: a busca desconta a nota dele;
 * 3. Busca própria com aprofundamento iterativo (material + tabelas de posição + mobilidade,
 *    ~900ms de orçamento por lance) quando nenhuma das anteriores tem uma resposta.
 * `limiteMs`: o tempo máximo da busca, quando o relógio da blitz pede menos que o do nível.
 */
export async function escolherJogadaDaMaquina(chess: Chess, livro: LivroDeAberturas, dificuldade: Dificuldade = 'dificil', limiteMs?: number): Promise<string | null> {
  if (dificuldade === 'mestre') {
    const lance = await lanceDoMestreEmSan(chess, limiteMs ?? TEMPO_DO_MESTRE_MS)
    if (lance) return lance
  }
  // na blitz, com o relógio apertado, pensa menos
  const nivel = limiteMs === undefined ? NIVEIS[dificuldade] : { ...NIVEIS[dificuldade], tempoMs: Math.min(NIVEIS[dificuldade].tempoMs, limiteMs) }
  const entradasLivro = nivel.livro ? buscarNoLivro(chess, livro) : null
  if (entradasLivro && entradasLivro.length > 0) {
    return escolherPeso(entradasLivro).move
  }

  let evitar = new Set<string>()
  if (nivel.aprendizado) {
    const aprendizado = lerAprendizado(await buscarAprendizado(chavePosicao(chess.fen())).catch(() => undefined))
    if (aprendizado.lance) return aprendizado.lance
    evitar = aprendizado.evitar
  }

  return jogadaPorBusca(chess, nivel, evitar)
}

/** O lance do Stockfish, na notação do resto do jogo; null se ele não respondeu ou deu um lance que não vale aqui. */
async function lanceDoMestreEmSan(chess: Chess, ms: number): Promise<string | null> {
  const uci = await lanceDoMestre(chess.fen(), ms)
  if (!uci) return null
  try {
    return new Chess(chess.fen()).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }).san
  } catch {
    return null
  }
}

/** Até quantos centésimos de peão de vantagem a máquina aceita empatar: quanto mais fácil, mais boazinha. */
const VANTAGEM_PRA_EMPATAR: Record<Dificuldade, number> = { facil: 300, intermediario: 150, dificil: 50, mestre: 0 }
/** Partida longa: depois de 50 lances de cada lado, a máquina aceita o empate com mais folga. */
const LANCES_DE_PARTIDA_LONGA = 100

/**
 * A máquina aceita o empate quando não está claramente na frente, olhando dois lances adiante. Se está perdendo,
 * aceita na hora; numa partida longa, aceita mesmo um pouco na frente.
 */
export function maquinaAceitaEmpate(chess: Chess, corDaMaquina: 'w' | 'b', dificuldade: Dificuldade): boolean {
  const sinal: 1 | -1 = chess.turn() === 'w' ? 1 : -1
  // a nota sai do lado de quem tem a vez
  const nota = negamax(chess, 2, -Infinity, Infinity, sinal, { fim: performance.now() + 400 })
  const daMaquina = chess.turn() === corDaMaquina ? nota : -nota
  const folga = chess.history().length >= LANCES_DE_PARTIDA_LONGA ? 250 : 0
  return daMaquina <= VANTAGEM_PRA_EMPATAR[dificuldade] + folga
}

/** A máquina dessa dificuldade abre pelo livro (e responde mais rápido enquanto está nele). */
export const usaLivro = (dificuldade: Dificuldade) => NIVEIS[dificuldade].livro

// --- as ajudas de quem está aprendendo (pedido do usuário, 9/12) ------------------------------------------------------

/** O lance da Dica: a busca do intermediário, sem livro nem descuido. Com menos de um segundo, no celular a busca
 * parava na primeira profundidade e sugeria lances ruins (g4 na abertura). */
export function lanceDaDica(chess: Chess): string | null {
  return jogadaPorBusca(new Chess(chess.fen()), { livro: false, aprendizado: false, profundidade: 3, tempoMs: 900, descuido: 0, entre: 1 })
}

/**
 * As peças de `cor` que o adversário pode capturar com lucro agora: atacadas e sem defesa, ou atacadas por uma peça
 * mais barata. O rei fica de fora (o xeque tem o aviso dele).
 */
export function pecasEmPerigo(chess: Chess, cor: 'w' | 'b'): Square[] {
  const adversario = cor === 'w' ? 'b' : 'w'
  const emPerigo: Square[] = []
  for (const linha of chess.board()) {
    for (const casa of linha) {
      if (!casa || casa.color !== cor || casa.type === 'k') continue
      const atacantes = chess.attackers(casa.square, adversario)
      if (atacantes.length === 0) continue
      const maisBarato = Math.min(...atacantes.map((de) => VALOR_PECA[chess.get(de)?.type ?? 'k'] || 10_000))
      if (chess.attackers(casa.square, cor).length === 0 || maisBarato < VALOR_PECA[casa.type]) emPerigo.push(casa.square)
    }
  }
  return emPerigo
}
