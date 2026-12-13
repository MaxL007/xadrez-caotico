import * as THREE from 'three'
import { ossoRPG } from '../pecas/ossos'
import { agoraDoJogo } from '../sensacao/relogioDoJogo'
import { faisca, linhasDeVelocidade, rastroDeBrilho } from './efeitosDeAnime'
import { pedirMao } from '../pecas/dedos'

// A kunai é arma de arremesso, de longe (pedido do usuário, 29/11: "faça jus a isso"). Na captura o peão não vai até a
// vítima: vira pra ela, saca as duas e arremessa uma de cada mão, a da direita e logo depois a da esquerda. Cada uma voa
// reta e rápida, girando em volta do comprimento, com o rastro de luz e as linhas de velocidade, e crava no peito da
// vítima, onde fica presa (vai junto com ela no nocaute). A primeira faz a vítima cambalear; a segunda a derruba.

/** Casas por segundo: rápida, mas dá pra ver. */
const VELOCIDADE = 11
/** Quanto depois da primeira sai a segunda. */
const INTERVALO_MS = 150

/** Uma kunai solta (pra voar): o anel, o cabo enrolado e a lâmina em folha, apontando pra +X. */
function kunaiSolta(escala: number): THREE.Group {
  const metal = new THREE.MeshStandardMaterial({ color: 0xc9d2dc, metalness: 0.9, roughness: 0.25 })
  const cabo = new THREE.MeshStandardMaterial({ color: 0x3a2617, roughness: 0.9 })
  const dourado = new THREE.MeshStandardMaterial({ color: 0xc9a24a, metalness: 0.8, roughness: 0.35 })
  const kunai = new THREE.Group()
  const anel = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.004, 6, 14), dourado)
  anel.position.x = -0.07
  const empunhadura = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.07, 8), cabo)
  empunhadura.rotation.z = Math.PI / 2
  empunhadura.position.x = -0.02
  const lamina = new THREE.Mesh(new THREE.OctahedronGeometry(0.024), metal)
  lamina.scale.set(2.3, 0.34, 1.35)
  lamina.position.x = 0.065
  kunai.add(anel, empunhadura, lamina)
  kunai.scale.setScalar(escala)
  return kunai
}

/** De onde sai cada kunai: a mão do peão (ou o meio do peito, se o modelo não tiver os ossos). */
function maoDoPeao(peao: THREE.Object3D, lado: 'Left' | 'Right'): THREE.Vector3 {
  const mao = ossoRPG(peao, `${lado}Hand`)
  return mao ? mao.getWorldPosition(new THREE.Vector3()) : peao.localToWorld(new THREE.Vector3(lado === 'Left' ? 0.12 : -0.12, 0.5, 0.1))
}

interface Voo {
  kunai: THREE.Group
  de: THREE.Vector3
  ate: THREE.Vector3
  inicio: number
  ms: number
  cravou: boolean
}

/**
 * Arremessa as duas kunais do peão em `vitima` (no peito, `alvo`). `aoArremessar` toca a cada uma que sai, `aoCravar` a
 * cada uma que acerta (com o número dela, 0 ou 1, e o ponto), e `aoAcertar` depois da segunda: é o golpe que derruba.
 * As kunais cravadas ficam presas na vítima e somem com ela.
 */
export function arremessarKunais(
  cena: THREE.Object3D,
  peao: THREE.Object3D,
  vitima: THREE.Object3D,
  alvo: THREE.Vector3,
  cor: THREE.ColorRepresentation,
  avisos: { aoArremessar: (numero: number) => void; aoCravar: (numero: number, ponto: THREE.Vector3, rumo: THREE.Vector3) => void; aoAcertar: () => void },
  continua: () => boolean,
) {
  const voos: Voo[] = []
  const escala = peao.scale.x
  const inicio = agoraDoJogo()
  ;(['Right', 'Left'] as const).forEach((lado, numero) => {
    const kunai = kunaiSolta(escala)
    kunai.visible = false
    cena.add(kunai)
    const de = maoDoPeao(peao, lado)
    // cada uma num ponto do peito, uma de cada lado, pra não cravarem uma em cima da outra
    const deLado = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), alvo.clone().sub(de).setY(0).normalize())
    const ate = alvo.clone().addScaledVector(deLado, (numero === 0 ? -0.05 : 0.05) * vitima.scale.x).add(new THREE.Vector3(0, (numero === 0 ? 0.03 : -0.02) * vitima.scale.y, 0))
    voos.push({ kunai, de, ate, inicio: inicio + numero * INTERVALO_MS, ms: Math.max(140, (de.distanceTo(ate) / VELOCIDADE) * 1000), cravou: false })
  })
  let ultimo: number | null = null
  const quadro = () => {
    if (!continua()) {
      for (const v of voos) if (!v.cravou) v.kunai.removeFromParent()
      return
    }
    const agora = agoraDoJogo()
    let falta = false
    voos.forEach((v, numero) => {
      if (v.cravou) return
      falta = true
      const u = (agora - v.inicio) / v.ms
      if (u < 0) return
      // a mão que arremessou abre, os dedos esticados pra vítima
      pedirMao(peao, numero === 0 ? 'Right' : 'Left', 'aberta')
      if (!v.kunai.visible) {
        v.kunai.visible = true
        avisos.aoArremessar(numero)
      }
      const rumo = v.ate.clone().sub(v.de).normalize()
      const ponto = v.de.clone().lerp(v.ate, Math.min(1, u))
      // um arco bem leve: a kunai é rápida, quase reta
      ponto.y += 0.06 * escala * Math.sin(Math.PI * Math.min(1, u))
      v.kunai.position.copy(ponto)
      // a ponta pra frente, girando em volta do comprimento
      v.kunai.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), rumo).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), (agora - v.inicio) / 25))
      rastroDeBrilho(cena, ponto, cor, 0.08 * escala, 180)
      if (ultimo !== null) linhasDeVelocidade(cena, ponto, rumo.clone().multiplyScalar(VELOCIDADE), 0.05 * escala, 0xffffff, 1)
      if (u >= 1) {
        // cravou: fica presa na vítima, com a ponta um pouco pra dentro do peito
        v.cravou = true
        vitima.updateWorldMatrix(true, false)
        const naVitima = vitima.worldToLocal(v.ate.clone().addScaledVector(rumo, 0.02 * escala))
        const giroNaVitima = vitima.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(v.kunai.quaternion)
        vitima.add(v.kunai)
        v.kunai.position.copy(naVitima)
        v.kunai.quaternion.copy(giroNaVitima)
        v.kunai.scale.setScalar(escala / vitima.scale.x)
        faisca(cena, v.ate, 0xffffff, 0.25 * vitima.scale.x, 150)
        avisos.aoCravar(numero, v.ate.clone(), rumo)
        if (voos.every((outro) => outro.cravou)) avisos.aoAcertar()
      }
    })
    ultimo = agora
    if (falta) requestAnimationFrame(quadro)
  }
  requestAnimationFrame(quadro)
}
