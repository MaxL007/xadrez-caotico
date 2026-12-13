// O nível contra a máquina (pedido do usuário, 13/12): uma conta como a do rating (o Elo de `rating.ts`), em que cada
// dificuldade é um adversário de força fixa. É do aparelho: sai das partidas contra a máquina salvas na conta (ou no
// convidado), refeito a cada vez, sem nada guardado à parte. Não entra em ranking: a partida roda no aparelho, o
// servidor só vê a posição final. Fica separado do rating das ranqueadas, que o servidor conta.
import type { PartidaXadrez } from '../dados/xadrezRepo'
import { DIFICULDADES, type Dificuldade } from './engine'
import { esperado, LANCES_PARA_CONTAR, variacaoDoRating } from './rating'

/**
 * A força de cada dificuldade na escala do rating. São estimativas pelo que cada uma faz (não medidas em partidas): o
 * Fácil joga qualquer lance em 40% das vezes e pensa um lance; o Intermediário pensa três e às vezes escorrega; o Difícil
 * pensa até seis em 0,9 s, com o livro e o que aprendeu; o Mestre é o Stockfish. Mudar aqui muda o nível de todo mundo
 * (ele é refeito das partidas).
 */
export const FORCA_DA_MAQUINA: Record<Dificuldade, number> = { facil: 400, intermediario: 1000, dificil: 1450, mestre: 2700 }
/** Todo mundo começa aqui: entre o Fácil e o Intermediário. */
export const NIVEL_INICIAL = 800
/** Com menos partidas que isso o nível ainda não sugere a dificuldade. */
export const PARTIDAS_PARA_SUGERIR = 5
/** A sugestão é a dificuldade mais forte em que a chance de vencer (ou empatar) passa disso. */
const CHANCE_DA_SUGESTAO = 0.3

export interface NivelContraMaquina {
  valor: number
  /** Quantas partidas contaram. */
  partidas: number
}

/** O que a partida que acabou fez com o nível: de quanto a quanto, ou por que não contou. */
export type NivelNoFim = { antes: number; depois: number; partidas: number } | { naoConta: 'ajuda' }

/** Quantos lances tem o PGN (os dois lados), sem montar o tabuleiro: os cabeçalhos, os comentários, os números (e o
 * "1. ..." da partida que começa com as pretas) e o resultado saem, e o que sobra são os lances. */
export function lancesNoPgn(pgn: string): number {
  const corpo = pgn
    .replace(/^\[.*\]$/gm, ' ')
    .replace(/\{[^}]*\}/g, ' ')
    .replace(/\d+\.+/g, ' ')
    .replace(/\.\.\./g, ' ')
    .replace(/(1-0|0-1|1\/2-1\/2|\*)\s*$/, ' ')
  return corpo.split(/\s+/).filter(Boolean).length
}

/** A partida conta no nível: terminada, sem a Dica nem o Desfazer, e com um lance de cada lado pelo menos (a
 * abandonada antes disso não conta, como na ranqueada). */
export function contaNoNivel(partida: PartidaXadrez): boolean {
  return partida.status === 'FINALIZADA' && !partida.demonstracao && !partida.usouAjuda && lancesNoPgn(partida.pgn) >= LANCES_PARA_CONTAR
}

/** Os pontos de quem joga: 1 a vitória, meio o empate, 0 a derrota (e a desistência). */
function pontos(partida: PartidaXadrez): number {
  if (partida.resultado?.startsWith('Você venceu')) return 1
  if (partida.resultado?.startsWith('A máquina venceu')) return 0
  return 0.5
}

/** A partida aplicada ao nível: a força é a da dificuldade dela (as de antes da escolha jogavam como o difícil). */
function aplicar(nivel: NivelContraMaquina, partida: PartidaXadrez): NivelContraMaquina {
  const forca = FORCA_DA_MAQUINA[partida.dificuldade ?? 'dificil']
  return { valor: nivel.valor + variacaoDoRating(nivel.valor, forca, pontos(partida), nivel.partidas), partidas: nivel.partidas + 1 }
}

/** O nível de agora: as partidas que contam, da mais antiga pra mais nova (pela hora em que terminaram). `menos` fica de
 * fora (a partida que acabou de terminar, pra saber o nível de antes dela). */
export function nivelContraMaquina(partidas: PartidaXadrez[], menos?: string): NivelContraMaquina {
  const vistas = new Set<string>()
  const contam = partidas
    .filter((p) => {
      if (p.id === menos || vistas.has(p.id) || !contaNoNivel(p)) return false
      vistas.add(p.id)
      return true
    })
    .sort((a, b) => a.atualizadaEm - b.atualizadaEm)
  let nivel: NivelContraMaquina = { valor: NIVEL_INICIAL, partidas: 0 }
  for (const partida of contam) nivel = aplicar(nivel, partida)
  return nivel
}

/** Na taça: o nível antes e depois da partida que acabou de terminar (null se ela não conta por ter sido abandonada). */
export function nivelNoFimDaPartida(partidas: PartidaXadrez[], partida: PartidaXadrez): NivelNoFim | null {
  if (partida.status !== 'FINALIZADA' || partida.demonstracao) return null
  if (partida.usouAjuda) return { naoConta: 'ajuda' }
  if (!contaNoNivel(partida)) return null
  const antes = nivelContraMaquina(partidas, partida.id)
  const depois = aplicar(antes, partida)
  return { antes: antes.valor, depois: depois.valor, partidas: depois.partidas }
}

/** A dificuldade sugerida: a mais forte em que a chance de quem joga ainda é boa (30%); com menos de
 * `PARTIDAS_PARA_SUGERIR` partidas, nenhuma. */
export function dificuldadeSugerida(nivel: NivelContraMaquina): Dificuldade | null {
  if (nivel.partidas < PARTIDAS_PARA_SUGERIR) return null
  let sugerida: Dificuldade = 'facil'
  for (const dificuldade of DIFICULDADES) if (esperado(nivel.valor, FORCA_DA_MAQUINA[dificuldade]) >= CHANCE_DA_SUGESTAO) sugerida = dificuldade
  return sugerida
}
