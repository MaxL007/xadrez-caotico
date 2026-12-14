// O teto de quadros por segundo dos desenhos 3D (o tabuleiro, a Loja e a Personalização). O navegador chama o laço a
// cada atualização da tela, que pode ser de 60, 90, 120 ou 144 por segundo; o teto pula as chamadas que sobram. Pular
// "desenha se já passou 1/teto do último" acerta o teto só nas telas que são múltiplas dele: numa de 90 Hz, o teto de
// 60 virava 45. Aqui cada quadro tem a hora marcada (a do anterior mais 1/teto), e o que chega atrasado não empurra o
// seguinte: a média fica no teto em qualquer tela.

/** Até quanto antes da hora o quadro ainda desenha: a chamada do navegador oscila um pouco. */
const FOLGA_MS = 2

export interface RitmoDosQuadros {
  /** Se o quadro de agora desenha, com o teto de agora (0: todos). O teto pode mudar de um quadro pro outro: subindo,
   * vale já no quadro seguinte. */
  desenha: (agora: number, teto: number) => boolean
}

export function criarRitmoDosQuadros(): RitmoDosQuadros {
  let ultimo = -Infinity
  let proximo = -Infinity
  return {
    desenha(agora, teto) {
      if (!teto) {
        ultimo = agora
        proximo = agora
        return true
      }
      const intervalo = 1000 / teto
      // com o teto subindo (o descanso acabou), a hora marcada no teto antigo não segura o quadro
      const hora = Math.min(proximo, ultimo + intervalo)
      if (agora < hora - FOLGA_MS) return false
      // o próximo, um intervalo depois da hora deste; se ela ficou mais de um intervalo pra trás (a página travou, a
      // aba escondida), conta de agora, sem uma rajada de quadros pra alcançar
      proximo = hora + intervalo > agora ? hora + intervalo : agora + intervalo
      ultimo = agora
      return true
    },
  }
}
