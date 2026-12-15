import * as THREE from 'three'
import { girarOssoNoMundo, ossoRPG } from '../pecas/ossos'

// As pernas do cavalo dobrando, com o corpo inclinando e descendo junto: a Presença do Rei (o cavalo ajoelhando e
// deitando sob a gravidade) e o Nunchaku (as patas da frente cedendo com o golpe) usam a mesma conta.
//
// Os ângulos são no mundo, a partir da vertical: o pedaço de cima com o joelho pra frente (as da frente) ou pra trás (as
// de trás), e a canela deitando pro outro lado, até o casco passar da altura do joelho.

export const JOELHO_DO_CAVALO = 0.8
export const CANELA_DO_CAVALO = 1.75
/** A grossura da canela deitada (na fração do comprimento dela): o joelho fica a essa altura do chão. */
const CANELA_DEITADA = 0.21
/** Meio casco (na fração da canela): com a canela inclinada, a ponta dele é que desce mais. */
const PONTA_DO_CASCO = 0.14

/** As pernas do cavalo no espaço da peça (sem a escala dela): o comprimento dos dois pedaços e onde ficam as juntas de
 * cima, as da frente e as de trás. */
export interface PernasDoCavalo {
  /** Da junta de cima (a Pata) à do meio (a Canela). */
  cima: number
  /** Da junta do meio ao casco, no chão. */
  baixo: number
  /** A altura das juntas de cima. */
  altura: number
  /** O quanto as juntas de cima ficam pra frente do centro da peça (as de trás, negativo). */
  naFrente: number
  atras: number
}

export function medirPernasDoCavalo(vitima: THREE.Object3D): PernasDoCavalo | null {
  const naPeca = (nome: string) => {
    const osso = ossoRPG(vitima, nome)
    return osso ? vitima.worldToLocal(osso.getWorldPosition(new THREE.Vector3())) : null
  }
  const [pata, canela, pataDeTras] = ['Pata_DE', 'Canela_DE', 'Pata_TE'].map(naPeca)
  if (!pata || !canela || !pataDeTras) return null
  return { cima: pata.distanceTo(canela), baixo: canela.y, altura: (pata.y + pataDeTras.y) / 2, naFrente: pata.z, atras: pataDeTras.z }
}

/** A postura do cavalo com as da frente dobradas `frente` (0 de pé, 1 de joelhos) e as de trás `tras`: os ângulos de
 * cada pedaço, a inclinação do corpo (de focinho pra baixo, com as da frente mais baixas) e o quanto ele desce (sem a
 * escala da peça) pra as juntas ficarem na altura certa. */
export interface PosturaDoCavalo {
  joelhoNaFrente: number
  canelaNaFrente: number
  joelhoAtras: number
  canelaAtras: number
  inclina: number
  desce: number
}

export function posturaDoCavalo(pernas: PernasDoCavalo, frente: number, tras: number): PosturaDoCavalo {
  const joelhoNaFrente = JOELHO_DO_CAVALO * frente
  const canelaNaFrente = CANELA_DO_CAVALO * frente
  const joelhoAtras = JOELHO_DO_CAVALO * tras
  const canelaAtras = CANELA_DO_CAVALO * tras
  // a altura das juntas de cima: o pedaço de cima inclinado, mais a canela (de pé) ou a grossura dela (deitada)
  const deitada = CANELA_DEITADA * pernas.baixo
  const alturaDaPerna = (joelho: number, canela: number) => pernas.cima * Math.cos(joelho) + Math.max(pernas.baixo * (Math.cos(canela) + PONTA_DO_CASCO * Math.sin(canela)), deitada)
  const alturaNaFrente = alturaDaPerna(joelhoNaFrente, canelaNaFrente)
  const alturaAtras = alturaDaPerna(joelhoAtras, canelaAtras)
  const inclina = Math.asin(THREE.MathUtils.clamp((alturaAtras - alturaNaFrente) / (pernas.naFrente - pernas.atras), -1, 1))
  const desce = pernas.altura * Math.cos(inclina) - pernas.naFrente * Math.sin(inclina) - alturaNaFrente
  return { joelhoNaFrente, canelaNaFrente, joelhoAtras, canelaAtras, inclina, desce }
}

/** Gira as pernas do cavalo (já inclinado) pra postura, em volta do eixo `lado` (o lado da peça, no mundo): girar em volta
 * do lado leva o que aponta pra baixo pra trás, então as pernas descontam a inclinação. `treme` sacode as da frente. */
export function dobrarAsPernas(vitima: THREE.Object3D, postura: PosturaDoCavalo, lado: THREE.Vector3, treme = 0) {
  const girar = (nome: string, angulo: number) => {
    const osso = ossoRPG(vitima, nome)
    if (osso && Math.abs(angulo) > 1e-4) girarOssoNoMundo(osso, new THREE.Quaternion().setFromAxisAngle(lado, angulo))
  }
  const { joelhoNaFrente, canelaNaFrente, joelhoAtras, canelaAtras, inclina } = postura
  for (const qual of ['D', 'E']) {
    girar(`Pata_D${qual}`, -(joelhoNaFrente + inclina) + treme)
    girar(`Canela_D${qual}`, joelhoNaFrente + canelaNaFrente)
    girar(`Pata_T${qual}`, joelhoAtras - inclina)
    girar(`Canela_T${qual}`, -(joelhoAtras + canelaAtras))
  }
}
