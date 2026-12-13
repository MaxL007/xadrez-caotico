import type * as THREE from 'three'

// Os punhos fechados da luta de mãos (pedido do usuário, 9/12: os golpes com os punhos, de punho fechado). Desde 12/12
// os dedos se mexem (dedos.ts): fechar os punhos é a pose de sempre das duas mãos virar o punho, e os dedos fecham
// dobrando cada junta (antes, uma segunda mão já fechada aparecia no lugar da aberta). As manoplas e as garras cobrem a
// mão: com elas, nada muda.

/** Fecha (ou abre) as duas mãos da peça. */
export function fecharPunhos(peca: THREE.Object3D, fechados: boolean) {
  peca.userData.punhosFechados = fechados
}
