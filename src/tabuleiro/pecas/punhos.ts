import * as THREE from 'three'
import type { TrechosDasMaos } from './juntarMalhas'

// Os punhos fechados da luta de mãos (pedido do usuário, 9/12: os golpes com os punhos, de punho fechado). As mãos de
// sempre (equipamentos.ts) vêm abertas, com os dedos meio dobrados, e os punhos ficam escondidos na mesma peça. Na peça
// do tabuleiro as duas estão na malha junta do corpo (juntarMalhas.ts), e o trecho desenhado troca uma pela outra; nas
// outras (a vitrine, a peça da promoção), cada uma é uma malha, e troca o que aparece.

/** Fecha (ou abre) as duas mãos da peça. As manoplas e as garras cobrem a mão: com elas, nada muda. */
export function fecharPunhos(peca: THREE.Object3D, fechados: boolean) {
  peca.traverse((objeto) => {
    if (!(objeto instanceof THREE.Mesh)) return
    const trechos = objeto.userData.punhos as TrechosDasMaos | undefined
    if (trechos) {
      if (fechados) objeto.geometry.setDrawRange(trechos.abertas, trechos.total - trechos.abertas)
      else objeto.geometry.setDrawRange(0, trechos.total - trechos.fechadas)
    } else if (objeto.name.startsWith('vestimenta:maoAberta:')) objeto.visible = !fechados
    else if (objeto.name.startsWith('vestimenta:maoFechada:')) objeto.visible = fechados
  })
}
