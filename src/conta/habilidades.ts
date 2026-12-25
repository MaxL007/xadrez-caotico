import catalogo from '../catalogos/personalizacao.json'
import type { ChaveTexto } from '../textos/idiomas'
import type { Peca } from './personalizacao'

// O cadastro das habilidades especiais, o que o aparelho precisa saber de cada uma (as telas e o tabuleiro). O catálogo
// (src/catalogos/personalizacao.json, `habilidades` e `loja`) diz em que peça cada uma existe e quanto custa, e o
// servidor confere por ele. A animação de cada uma mora em src/tabuleiro/combate/habilidades.ts, e o símbolo em
// src/tabuleiro/pecas/emblemas.ts. Pra criar uma habilidade nova, ver "Como adicionar uma habilidade" no CLAUDE.md:
// o teste das armas acusa o que faltar (`habilidadesIncompletas`).

export interface DadosDaHabilidade {
  /** De que peça é; 'todas', a de qualquer peça (uma compra só vale pras seis, `habilidadesDeTodas` no catálogo). */
  peca: Peca | 'todas'
  /** Como a captura começa: 'corpoACorpo' vai até a vítima (com a arma na mão, se tiver), como o golpe de sempre;
   * 'aDistancia' só vira pra ela e a habilidade cuida do resto. */
  alcance: 'corpoACorpo' | 'aDistancia'
  /** A arma que tem de estar na mão pra habilidade sair (sem ela, vale com qualquer arma ou nenhuma): o nome da opção
   * da arma, o aviso da Personalização quando ela não está na mão e o complemento na Loja ("com a katana"). */
  arma?: { opcao: string; aviso: ChaveTexto; naLoja: ChaveTexto }
  /** Luta com as mãos: vai até a vítima sem sacar a arma (a katana fica na bainha), e vale com qualquer arma. */
  maosLivres?: boolean
  /** Pede um campo maior que o tabuleiro: a luta é na arena da habilidade (`cena/arenaDaHabilidade.ts`), que abre antes
   * dela e fecha depois, com as duas peças onde estavam e o resto do tabuleiro escondido. */
  arena?: boolean
}

export const HABILIDADES: Record<string, DadosDaHabilidade> = {
  // o peão dá vários cortes rápidos e a peça se desfaz em pedaços; com ou sem arma (pedido do usuário, 30/11: deixou de
  // ser da katana): com a katana, a espada ou as kunais na mão, corta com elas; sem nenhuma, com uma lâmina de energia
  retalhamento: { peca: 'p', alcance: 'corpoACorpo' },
  // a rainha puxa a peça pela gravidade até a mão e esmaga no chão; vale com ou sem arma
  puxao: { peca: 'q', alcance: 'aDistancia' },
  // o peão boxeador: o oito da Dempsey Roll, ganchos dos dois lados e o gancho final que arremessa; com os punhos
  dempsey: { peca: 'p', alcance: 'corpoACorpo', maosLivres: true },
  // a rainha vai até a peça, carrega a bolha de vento entre as palmas e a repele pra fora do tabuleiro; com as mãos
  empurrao: { peca: 'q', alcance: 'corpoACorpo', maosLivres: true },
  // o peão chuta a peça pro alto pelo queixo, pula, agarra e os dois caem girando numa espiral até ela bater no chão;
  // luta com o corpo, então vale com ou sem arma (ideia do usuário)
  espiral: { peca: 'p', alcance: 'corpoACorpo', maosLivres: true },
  // o bispo junta a areia num cristal em volta da peça, ergue um pouco e compacta, esmagando; de longe, com ou sem a
  // arma (ideia do usuário, 29/11)
  caixao: { peca: 'b', alcance: 'aDistancia' },
  // o cavalo e o cavaleiro sobem aos céus num relâmpago, uma nuvem escura se forma em cima da peça e eles descem num
  // relâmpago no peito dela, esmagando no chão; de longe (ele não galopa até ela), com ou sem a arma (ideia do usuário, 30/11)
  trovao: { peca: 'n', alcance: 'aDistancia' },
  // o rei aumenta a gravidade no lugar da peça aos poucos: ela se curva pra ele, tenta reagir, se ajoelha até a cabeça
  // encostar no chão, e a gravidade aumenta de uma vez e a esmaga; de longe, com ou sem o cetro (ideia do usuário, 1/12)
  presenca: { peca: 'k', alcance: 'aDistancia' },
  // a torre corre até a peça sacando o martelo enquanto a muralha e duas colunas antigas sobem do chão do tabuleiro, num
  // pulo a acerta no peito e a joga longe, entre as colunas, e puxa as correntes delas até tombarem em cima da peça. A
  // corrida é da habilidade (ela só vira pra peça), com a arma da torre ou, sem nenhuma, uma marreta (ideia, desenho e
  // preço do usuário, 9/12; no próprio tabuleiro, sem a arena, a pedido dele, 10/12)
  coliseu: { peca: 'r', alcance: 'aDistancia' },
  // qualquer peça (pedido do usuário, 18/12): o meio do tabuleiro vira uma quadra de vôlei, a peça capturada saca, o
  // time de quem captura recebe e levanta, e quem captura corta pela paralela, contra o bloqueio duplo, em cima dela;
  // a corrida e o pulo são da habilidade (ela só vira pra peça), com ou sem arma (combate/asDoVolei.ts)
  as: { peca: 'todas', alcance: 'aDistancia' },
  // qualquer peça (pedido do usuário, 25/12: a técnica da palma de um filme de kung fu como referência, num desenho
  // nosso): a peça salta pro céu, as nuvens se abrem e uma palma gigante de luz desce e esmaga a peça, deixando a marca
  // funda da mão em boa parte do tabuleiro (as outras peças afundam nas casas e voltam no fim); de longe, com ou sem arma
  // (combate/palmaBudista.ts)
  palma: { peca: 'todas', alcance: 'aDistancia' },
}

/** A habilidade é dessa peça (ou de qualquer peça). */
export const habilidadeDaPeca = (dados: DadosDaHabilidade, peca: string) => dados.peca === 'todas' || dados.peca === peca

/**
 * Os blocos de habilidade de cada peça (pedido do usuário): até três habilidades na mesma peça, e na captura quem joga
 * escolhe qual usar. O 1º bloco é grátis; o 2º e o 3º se liberam na Loja, uma vez por peça (`peça:bloco:2` e
 * `peça:bloco:3`, nos preços de `blocosDeHabilidade` no catálogo). Um bloco só é vendido quando a peça tem habilidades
 * pra ele (o 3º, quando ela tiver três), e o 3º pede o 2º antes. Cada bloco é uma parte da peça: 'golpe', 'golpe2' e
 * 'golpe3', com as mesmas opções.
 */
export const BLOCOS_DE_HABILIDADE = ['golpe', 'golpe2', 'golpe3'] as const
export const PRECO_DO_BLOCO = catalogo.blocosDeHabilidade as Record<string, number>
/** O número do bloco da parte (1, 2 ou 3), ou 0 se a parte não é de habilidade. */
export const numeroDoBloco = (parte: string) => BLOCOS_DE_HABILIDADE.indexOf(parte as (typeof BLOCOS_DE_HABILIDADE)[number]) + 1

/** Quantas habilidades a peça tem no catálogo: é até onde vão os blocos dela. */
export const habilidadesDaPeca = (peca: string) => ((catalogo.habilidades as Record<string, string[]>)[peca] ?? []).filter((id) => id !== 'nenhuma')

/** As habilidades que a peça leva pra captura: as dos blocos, na ordem, sem repetir, que são dela e que têm na mão a
 * arma que pedem. */
export function habilidadesQuePodem(escolhasDaPeca: Record<string, string>, peca: string, armaNaMao: string): string[] {
  const podem: string[] = []
  for (const bloco of BLOCOS_DE_HABILIDADE) {
    const id = escolhasDaPeca[bloco]
    const dados = id ? HABILIDADES[id] : undefined
    if (!id || !dados || !habilidadeDaPeca(dados, peca) || podem.includes(id)) continue
    if (dados.arma && armaNaMao !== dados.arma.opcao) continue
    podem.push(id)
  }
  return podem
}

/** Os golpes de sempre, que quem joga escolhe na captura além das habilidades (pedido do usuário, 5/12): o da arma (o
 * "normal"), a luta de mãos com socos ou com um chute (a arma vai pras costas ou pra bainha) e, no cavalo, as patas (o
 * salto). Vão no lance como as habilidades: o adversário vê o mesmo golpe. */
export const GOLPES_DA_CAPTURA = ['normal', 'socos', 'chute', 'patas'] as const
export type GolpeDaCaptura = (typeof GOLPES_DA_CAPTURA)[number]
export const ehGolpeDaCaptura = (id: unknown): id is GolpeDaCaptura => GOLPES_DA_CAPTURA.includes(id as GolpeDaCaptura)

/** Os golpes de sempre da peça: o da arma, só com uma arma na mão; o cavalo luta com as patas, as outras com os socos ou
 * o chute. */
export function golpesQuePodem(peca: string, armaNaMao: string): GolpeDaCaptura[] {
  const daArma: GolpeDaCaptura[] = armaNaMao !== 'nenhuma' ? ['normal'] : []
  return [...daArma, ...(peca === 'n' ? (['patas'] as const) : (['socos', 'chute'] as const))]
}

/** Todas as habilidades do catálogo, peça por peça (sem o "nenhuma"). */
export function habilidadesDoCatalogo(): { peca: Peca; id: string }[] {
  return Object.entries(catalogo.habilidades as Record<string, string[]>).flatMap(([peca, opcoes]) =>
    opcoes.filter((id) => id !== 'nenhuma').map((id) => ({ peca: peca as Peca, id })),
  )
}

/** Os textos de cada habilidade, montados pelo nome dela. */
export const textoDoNome = (id: string) => `personalizacao.opcao.${id}` as ChaveTexto
export const textoDoQueFaz = (id: string) => `personalizacao.habilidade.${id}` as ChaveTexto
