// O detalhe das formas das armaduras (pedido do usuário, 26/12: no celular de 4 GB, o jogo travava na qualidade média).
// Vestida, uma peça passa de 200 mil vértices (o Jester, 245 mil; o peão sem nada, 28 mil), e no tabuleiro ela tem uns
// 100 pixels de altura: o detalhe some na tela, mas a placa de vídeo processa cada vértice em todo quadro, duas vezes
// com a sombra. As formas que mais pesam (a placa facetada, o tubo, as esferas dos rebites e das contas) perguntam
// aqui quantos pedaços usar. Fora do `comDetalhe`, o fator é 1: a Loja e a Personalização, que mostram a peça de perto,
// ficam com o detalhe inteiro. O tabuleiro pede menos no aparelho fraco (`detalheDoTabuleiro`, em configXadrez.ts).

let fator = 1

/** O fator de agora (1, o detalhe inteiro). Quem guarda formas prontas põe ele na chave. */
export const detalheDasFormas = () => fator

/** Monta com outro detalhe (0,5: metade dos pedaços em cada direção) e volta ao de antes. */
export function comDetalhe<T>(novo: number, montar: () => T): T {
  const antes = fator
  fator = novo
  try {
    return montar()
  } finally {
    fator = antes
  }
}

/** Quantos pedaços usar no detalhe de agora, nunca abaixo do mínimo (nem acima do pedido). */
export const quantosPedacos = (pedidos: number, minimo: number) => (fator === 1 ? pedidos : Math.min(pedidos, Math.max(minimo, Math.round(pedidos * fator))))
