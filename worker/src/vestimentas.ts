// O que as peças de cada conta vestem (`usuarios.personalizacao`, só o que foge do padrão). Brancas e pretas ficam em
// blocos separados (pedido do usuário, 13/12: a configuração de uma cor não vale pra outra), gravados como
// `{ brancas, pretas }`. A personalização de antes, de um bloco só (as peças direto no topo), vale pras duas cores até a
// primeira mudança, que grava os dois blocos: ninguém perde o que tinha vestido.

export type Cor = 'w' | 'b'
/** Peça → parte → opção. */
export type Escolhas = Record<string, Record<string, string>>
export type PersonalizacaoPorCor = Record<Cor, Escolhas>

const ehObjeto = (valor: unknown): valor is Record<string, unknown> => !!valor && typeof valor === 'object' && !Array.isArray(valor)

export function lerPersonalizacao(texto: string | null): PersonalizacaoPorCor {
  let lida: unknown
  try {
    lida = JSON.parse(texto ?? '{}')
  } catch {
    lida = {}
  }
  if (!ehObjeto(lida)) return { w: {}, b: {} }
  if ('brancas' in lida || 'pretas' in lida) {
    return { w: (ehObjeto(lida.brancas) ? lida.brancas : {}) as Escolhas, b: (ehObjeto(lida.pretas) ? lida.pretas : {}) as Escolhas }
  }
  // o bloco único de antes: uma cópia pra cada cor, pra mudar uma não mexer na outra
  return { w: structuredClone(lida) as Escolhas, b: structuredClone(lida) as Escolhas }
}

export const gravarPersonalizacao = (porCor: PersonalizacaoPorCor) => JSON.stringify({ brancas: porCor.w, pretas: porCor.b })
