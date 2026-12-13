// O rating das partidas ranqueadas (pedido do usuário, 13/12): o Elo da FIDE, um só pra todos os ritmos por enquanto. O
// servidor faz a conta no fim da partida (worker/src/sala.ts), que é o árbitro e viu cada lance; o aparelho só mostra.
// Contra a máquina e entre amigos não conta: só a partida ranqueada do adversário automático.

/** Todo mundo começa aqui. */
export const RATING_INICIAL = 1200
/** O rating não desce disso. */
export const RATING_MINIMO = 100
/** Nas primeiras partidas o rating muda mais depressa (K 40, como o da FIDE pra quem começa), pra chegar logo no nível
 * de verdade; e nas primeiras ele aparece como provisório ("1200?"). */
export const PARTIDAS_DE_ENTRADA = 30
export const PARTIDAS_PROVISORIAS = 10
/** Com menos lances que isso (cada um tem de ter jogado uma vez), a partida não muda o rating: foi abandonada antes de
 * começar. */
export const LANCES_PARA_CONTAR = 2
/** A mesma dupla muda o rating no máximo tantas vezes por dia: mais que isso, a partida vale, mas não conta. Sem isso,
 * duas contas da mesma pessoa inflariam uma delas. */
export const PARTIDAS_POR_DUPLA_POR_DIA = 3

/** O quanto o rating anda numa partida: 40 pra quem começa, 20 depois e 10 a partir de 2400. */
export function fatorK(rating: number, partidas: number): number {
  if (partidas < PARTIDAS_DE_ENTRADA) return 40
  return rating >= 2400 ? 10 : 20
}

/** A chance de vencer (de 0 a 1) de quem tem `rating` contra `adversario`. */
export const esperado = (rating: number, adversario: number) => 1 / (1 + 10 ** ((adversario - rating) / 400))

/** A mudança do rating de quem fez `pontos` (1 vitória, 0,5 empate, 0 derrota), arredondada, sem passar do mínimo. */
export function variacaoDoRating(rating: number, adversario: number, pontos: number, partidas: number): number {
  const variacao = Math.round(fatorK(rating, partidas) * (pontos - esperado(rating, adversario)))
  return Math.max(RATING_MINIMO, rating + variacao) - rating
}

/** O rating como aparece: com "?" enquanto é provisório. */
export const ratingNaTela = (rating: number, partidas: number) => `${rating}${partidas < PARTIDAS_PROVISORIAS ? '?' : ''}`

/** O rating de quem joga: o valor e quantas ranqueadas já contaram (o perfil e a sala ranqueada trazem os dois). */
export type RatingNaConta = { valor: number; partidas: number }

/** O que a partida ranqueada fez com o rating, no fim: quanto cada cor tinha e quanto mudou, ou por que não contou. */
export type RatingNoFim =
  | { contou: true; antes: Record<'w' | 'b', number>; variacao: Record<'w' | 'b', number> }
  | { contou: false; porque: 'poucos-lances' | 'mesma-dupla' }

/** O rating de uma cor na partida ranqueada (null nas outras): o do começo e, depois do fim que contou, o novo. */
export function ratingNaPartida(sala: { ratings?: Record<'w' | 'b', RatingNaConta> | null; rating?: RatingNoFim | null }, cor: 'w' | 'b'): string | null {
  const comeco = sala.ratings?.[cor]
  if (!comeco) return null
  const fim = sala.rating
  if (fim?.contou) return ratingNaTela(fim.antes[cor] + fim.variacao[cor], comeco.partidas + 1)
  return ratingNaTela(comeco.valor, comeco.partidas)
}

/** A variação com o sinal: "+20", "−20", "±0". */
export const variacaoNaTela = (variacao: number) => (variacao > 0 ? `+${variacao}` : variacao < 0 ? `−${-variacao}` : '±0')
