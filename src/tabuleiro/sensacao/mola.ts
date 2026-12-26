// A mola amortecida, andando o tempo de um quadro. A conta de um passo só por quadro (a velocidade e depois a posição)
// fica instável com o quadro longo: a mola do tronco (inercia.ts) passa a virar pra frente e pra trás a cada quadro,
// cada vez mais, abaixo de uns 7 quadros por segundo, e a da cabeça no Oito Encadeado abaixo de uns 11. Foi o que
// aconteceu no celular fraco com a qualidade alta (bug visto pelo usuário, 9/12: depois de andar, a peça ficava se
// inclinando pra frente e pra trás do tronco pra cima). Aqui o quadro é dividido em passos curtos, e a mola anda igual
// em qualquer aparelho.

/** O passo da conta: com ele as molas do jogo (dureza até 200) ficam estáveis e perto da mola de verdade. */
const PASSO_S = 1 / 120
/** Um quadro mais longo que isso (a página travada) anda só isso: a mola não tem o que mostrar no meio. */
const QUADRO_MAXIMO_S = 0.25

/**
 * Anda a mola `dt` segundos: `posicao` puxada pro `alvo` com a `dureza`, freada pelo `amortecimento`. Devolve a posição
 * e a velocidade novas.
 */
export function andarMola(posicao: number, velocidade: number, alvo: number, dureza: number, amortecimento: number, dt: number): [number, number] {
  const tempo = Math.min(Math.max(0, dt), QUADRO_MAXIMO_S)
  const passos = Math.ceil(tempo / PASSO_S)
  if (passos === 0) return [posicao, velocidade]
  const h = tempo / passos
  for (let i = 0; i < passos; i++) {
    velocidade += (dureza * (alvo - posicao) - amortecimento * velocidade) * h
    posicao += velocidade * h
  }
  return [posicao, velocidade]
}
