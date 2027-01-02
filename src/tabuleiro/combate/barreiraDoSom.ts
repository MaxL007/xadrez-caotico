import * as THREE from 'three'
import { naDensidade } from '../sensacao/densidade'

// A barreira do som (pedido do usuário, 2/1/2027: a flecha do Arco "deve ter um efeito do ar, como se estivesse rompendo
// a barreira do som, para simbolizar que foi atirada com força e está indo muito rápida"). No disparo, o cone de vapor
// que abre em volta do que rompe o som (a nuvem branca em funil, de boca pra trás) e o anel de choque grande; no voo, um
// anel de choque a cada trecho, atrás da ponta, abrindo e sumindo, e os riscos do ar rasgado. Tudo branco com um toque da
// cor de quem atira: num tabuleiro claro, o branco somado some, então o vapor vai no material comum, translúcido.

/** Roda `passo(u)` com u de 0 a 1 ao longo de `ms` e chama `fim` depois (no relógio da tela, como os outros efeitos). */
function animar(ms: number, passo: (u: number) => void, fim: () => void) {
  const inicio = performance.now()
  const quadro = (agora: number) => {
    const u = Math.min(1, (agora - inicio) / ms)
    passo(u)
    if (u < 1) requestAnimationFrame(quadro)
    else fim()
  }
  passo(0)
  requestAnimationFrame(quadro)
}

const FRENTE = new THREE.Vector3(0, 1, 0)
/** O funil do cone de vapor: a ponta em 0 e a boca em 1, no eixo +Y, aberto (sem tampa), com a boca franjada. */
const geometriaDoCone = (() => {
  const geo = new THREE.ConeGeometry(1, 1, 24, 3, true).translate(0, -0.5, 0).rotateX(Math.PI)
  // a boca irregular: cada coluna da borda um pouco mais comprida ou mais curta
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i)
    if (y > 0.99) {
      const angulo = Math.atan2(pos.getZ(i), pos.getX(i))
      pos.setY(i, y * (0.86 + 0.14 * Math.abs(Math.sin(angulo * 5.5))))
    }
  }
  geo.computeVertexNormals()
  return geo
})()
const geometriaDoAnel = new THREE.TorusGeometry(1, 0.045, 4, 36)

/** O cone de vapor no ponto em que a flecha rompe o som: abre de boca pra trás (`rumo` é pra onde ela vai), cresce e
 * some depressa. `tamanho` é o comprimento no fim. */
export function coneDeVapor(cena: THREE.Object3D, ponto: THREE.Vector3, rumo: THREE.Vector3, cor: THREE.ColorRepresentation, tamanho: number, ms = 360) {
  const branco = new THREE.MeshBasicMaterial({ color: new THREE.Color(cor).lerp(new THREE.Color(0xffffff), 0.85), transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false })
  const brilho = new THREE.MeshBasicMaterial({ color: new THREE.Color(cor).lerp(new THREE.Color(0xffffff), 0.35), transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })
  const grupo = new THREE.Group()
  // a ponta no ponto, a boca pra trás
  grupo.position.copy(ponto)
  grupo.quaternion.setFromUnitVectors(FRENTE, rumo.clone().normalize().negate())
  const fora = new THREE.Mesh(geometriaDoCone, branco)
  const dentro = new THREE.Mesh(geometriaDoCone, brilho)
  dentro.scale.set(0.7, 0.92, 0.7)
  grupo.add(fora, dentro)
  cena.add(grupo)
  animar(
    ms,
    (u) => {
      const abre = 1 - (1 - u) ** 3
      // estica pra trás e abre a boca; no fim, a boca abre mais e o vapor se desfaz
      grupo.scale.set(tamanho * (0.16 + 0.34 * abre + 0.18 * u * u), tamanho * (0.3 + 0.7 * abre), tamanho * (0.16 + 0.34 * abre + 0.18 * u * u))
      branco.opacity = 0.6 * (1 - u) ** 1.4
      brilho.opacity = 0.5 * (1 - u) ** 2
    },
    () => {
      grupo.removeFromParent()
      branco.dispose()
      brilho.dispose()
    },
  )
}

/** O anel de choque: a onda de ar de través do voo (`rumo`), que abre e some. `tamanho` é o raio no fim. */
export function anelDeChoque(cena: THREE.Object3D, ponto: THREE.Vector3, rumo: THREE.Vector3, cor: THREE.ColorRepresentation, tamanho: number, ms = 260) {
  const material = new THREE.MeshBasicMaterial({ color: new THREE.Color(cor).lerp(new THREE.Color(0xffffff), 0.8), transparent: true, opacity: 0.85, depthWrite: false })
  const anel = new THREE.Mesh(geometriaDoAnel, material)
  anel.position.copy(ponto)
  anel.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), rumo.clone().normalize())
  cena.add(anel)
  animar(
    ms,
    (u) => {
      const abre = 1 - (1 - u) ** 2
      anel.scale.setScalar(tamanho * (0.2 + 0.8 * abre))
      // fica mais fino ao abrir
      anel.scale.z = tamanho * 0.5 * (1 - 0.6 * u)
      material.opacity = 0.85 * (1 - u)
    },
    () => {
      anel.removeFromParent()
      material.dispose()
    },
  )
}

const geometriaDoRisco = new THREE.BoxGeometry(1, 1, 1)

/** Os riscos do ar rasgado em volta de quem voa: finos, compridos no rumo do voo, pra trás, e somem num instante. */
export function arRasgado(cena: THREE.Object3D, ponto: THREE.Vector3, rumo: THREE.Vector3, raio: number, comprimento: number, quantos = 3) {
  const material = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false })
  const direcao = rumo.clone().normalize()
  const riscos = Array.from({ length: naDensidade(quantos, 1) }, () => {
    const lado = new THREE.Vector3().randomDirection().projectOnPlane(direcao)
    if (lado.lengthSq() < 1e-6) lado.set(1, 0, 0)
    lado.normalize().multiplyScalar(raio * (0.4 + Math.random() * 0.8))
    const risco = new THREE.Mesh(geometriaDoRisco, material)
    const c = comprimento * (0.6 + Math.random() * 0.6)
    risco.scale.set(0.004, 0.004, c)
    risco.position.copy(ponto).add(lado).addScaledVector(direcao, -c * 0.6)
    risco.lookAt(risco.position.clone().add(direcao))
    cena.add(risco)
    return risco
  })
  animar(
    160,
    (u) => {
      material.opacity = 0.8 * (1 - u)
    },
    () => {
      for (const r of riscos) r.removeFromParent()
      material.dispose()
    },
  )
}
