// A tela de carregamento (pedido do usuário, 13/12: nada de carregar no escuro). Ela mora no index.html, com o desenho e
// a animação ali mesmo, pra aparecer antes de o código do jogo chegar, e fica por cima até a tela inicial estar pronta de
// verdade: o código, o tabuleiro, os modelos das seis peças e a preparação dos efeitos. Daqui o jogo só avisa as etapas;
// sem a tela (um index.html antigo guardado no aparelho), os avisos não fazem nada.

/** O que o index.html põe em `window.__carregamento`. */
interface TelaDeCarregamento {
  etapa(nome: 'tabuleiro' | 'pecas' | 'lutas'): void
  peca(): void
  pronto(): void
}

const tela = () => (window as unknown as { __carregamento?: TelaDeCarregamento }).__carregamento

let pecasProntas = false
let avisarQueFicouPronto: () => void = () => {}
/** A tela inicial pronta de verdade: os modelos e a preparação dos efeitos depois deles (o vídeo de propaganda espera
 * por isso pra começar). */
export const jogoPronto = new Promise<void>((pronto) => (avisarQueFicouPronto = pronto))

/** O código do jogo chegou e começou: falta o tabuleiro (o pedaço do 3D, que vem à parte). */
export function carregandoOTabuleiro() {
  tela()?.etapa('tabuleiro')
}

/** O tabuleiro está montado: agora chegam os modelos das peças. */
export function carregandoAsPecas() {
  tela()?.etapa('pecas')
}

/** Um modelo de peça chegou (ou falhou: a peça fica com o boneco de madeira). */
export function pecaCarregada() {
  tela()?.peca()
}

/** Os modelos chegaram: falta a preparação dos efeitos com as peças de verdade, já marcada. */
export function pecasCarregadas() {
  pecasProntas = true
  tela()?.etapa('lutas')
}

/**
 * Nenhuma preparação dos efeitos em andamento nem marcada. Só depois dos modelos é o fim: a preparação de antes deles
 * é refeita com as peças de verdade.
 */
export function efeitosPreparados() {
  if (!pecasProntas) return
  tela()?.pronto()
  avisarQueFicouPronto()
}
