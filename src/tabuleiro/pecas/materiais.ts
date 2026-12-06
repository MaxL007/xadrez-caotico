import * as THREE from 'three'
import type { MateriaisDaPeca } from './equipamentos'
import type { Papel } from './geometricas'

// Os materiais das peças por facção (brancas e pretas), o dourado da coroa e os da espada.

interface MateriaisFaccao {
  armadura: THREE.MeshStandardMaterial
  detalhe: THREE.MeshStandardMaterial
  brilho: THREE.MeshStandardMaterial
}

// Materiais "HD" (PBR, com o reflexo do ambiente — ver scene.environment): armadura de metal
// polido, detalhes em tecido/couro foscos, brilho que emite luz própria (olhos, joias, orbe).
// Reino (brancas) — armadura de aço claro, detalhes em azul-real, brilho ciano
// Horda (pretas) — armadura de aço escuro, detalhes em vermelho-sangue, brilho vermelho
function materialBrilho(cor: number): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color: cor, emissive: cor, emissiveIntensity: 1.4, roughness: 0.4 })
}
export const materiaisPorFaccao: Record<'w' | 'b', MateriaisFaccao> = {
  w: {
    armadura: new THREE.MeshStandardMaterial({ color: 0xdfe3ea, metalness: 0.55, roughness: 0.3 }),
    detalhe: new THREE.MeshStandardMaterial({ color: 0x2a4d8f, metalness: 0.1, roughness: 0.6 }),
    brilho: materialBrilho(0x8fe3ff),
  },
  b: {
    armadura: new THREE.MeshStandardMaterial({ color: 0x2c2d33, metalness: 0.6, roughness: 0.32 }),
    detalhe: new THREE.MeshStandardMaterial({ color: 0x8a2222, metalness: 0.1, roughness: 0.6 }),
    brilho: materialBrilho(0xff7a5c),
  },
}

export const materialCoroa = new THREE.MeshStandardMaterial({ color: 0xe0b93d, metalness: 1, roughness: 0.22 })

export function materialDaParte(papel: Papel, cor: 'w' | 'b'): THREE.Material {
  return papel === 'coroa' ? materialCoroa : materiaisPorFaccao[cor][papel]
}

// ---------------------------------------------------------------------------
// Espada do peão — mesmo aço/cabo pras duas facções (não segue o material por
// papel/cor), parentada no pivô da mão direita, pra balançar junto do braço
// tanto na caminhada durante o lance quanto na pose parada.
// ---------------------------------------------------------------------------
export const geoLaminaEspada = new THREE.BoxGeometry(0.032, 0.26, 0.065)
export const geoGuardaEspada = new THREE.BoxGeometry(0.1, 0.022, 0.022)
export const geoCaboEspada = new THREE.CylinderGeometry(0.014, 0.014, 0.075, 8)
export const materialLaminaEspada = new THREE.MeshStandardMaterial({ color: 0xc9d1dc, metalness: 1, roughness: 0.18 })
// marrom-couro claro (não escuro) de propósito — precisa contrastar tanto com a armadura clara
// das brancas quanto com a armadura escura das pretas, senão some contra uma das duas facções
export const materialCaboEspada = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, metalness: 0, roughness: 0.75 })
// katana do peão RPG: cabo (tsuka) e tsuba com a trama de seda escura, saya de laca preta brilhante
export const materialCaboKatana = new THREE.MeshStandardMaterial({ color: 0x1f2a44, metalness: 0.2, roughness: 0.7 })
export const materialSaya = new THREE.MeshStandardMaterial({ color: 0x0c0c10, metalness: 0.1, roughness: 0.22 })

// O que não é metal nem tecido nos equipamentos da cabeça (6/12). A palha do chapéu: clara nas brancas, tostada nas pretas,
// pra seguir a cor da peça sem virar aço. O vidro: as lentes da máscara da serpente e o rosto no escuro do capacete da lua,
// preto e brilhante nas duas cores.
const materiaisDaPalha: Record<'w' | 'b', THREE.MeshStandardMaterial> = {
  w: new THREE.MeshStandardMaterial({ color: 0xd2ae66, metalness: 0, roughness: 0.82 }),
  b: new THREE.MeshStandardMaterial({ color: 0x77502c, metalness: 0, roughness: 0.82 }),
}
const materialVidro = new THREE.MeshStandardMaterial({ color: 0x06070a, metalness: 0.35, roughness: 0.12 })

/** O capacete da lua com as cores da imagem do usuário (pedido dele, 6/12: "igual a imagem"), iguais nas brancas e nas
 * pretas: a cúpula de cobre com os círculos claros, a aba marrom escura com a franja, a faixa e as placas verdes, as
 * contas verdes brilhantes com as de cobre embaixo, o rosto no escuro e o pano branco com a barra verde e o friso laranja. */
export const materiaisDoCapaceteDaLua = {
  cobre: new THREE.MeshStandardMaterial({ color: 0xa8643c, metalness: 0.85, roughness: 0.32 }),
  cobreClaro: new THREE.MeshStandardMaterial({ color: 0xe8b48a, metalness: 0.9, roughness: 0.22 }),
  aba: new THREE.MeshStandardMaterial({ color: 0x3e271b, metalness: 0.35, roughness: 0.45 }),
  franja: new THREE.MeshStandardMaterial({ color: 0x21140d, metalness: 0.2, roughness: 0.6 }),
  verde: new THREE.MeshStandardMaterial({ color: 0x3f8f3b, metalness: 0.25, roughness: 0.3 }),
  conta: new THREE.MeshStandardMaterial({ color: 0x5dbb47, metalness: 0.15, roughness: 0.15 }),
  laranja: new THREE.MeshStandardMaterial({ color: 0xc4602c, metalness: 0.2, roughness: 0.5 }),
  escuro: new THREE.MeshStandardMaterial({ color: 0x050506, metalness: 0, roughness: 0.95 }),
  pano: new THREE.MeshStandardMaterial({ color: 0xeee8dc, metalness: 0, roughness: 0.85 }),
}

export function materiaisDaPeca(cor: 'w' | 'b'): MateriaisDaPeca {
  const { armadura, detalhe, brilho } = materiaisPorFaccao[cor]
  return { armadura, detalhe, brilho, coroa: materialCoroa, lamina: materialLaminaEspada, palha: materiaisDaPalha[cor], vidro: materialVidro }
}
