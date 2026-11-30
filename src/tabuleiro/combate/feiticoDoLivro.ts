import * as THREE from 'three'
import { comecarFeitico, FEITICO, meioDasPaginas } from '../pecas/livroFlutuante'
import { faisca, rastroDeBrilho } from './efeitosDeAnime'
import { explodirPoder, spriteDeBrilho } from './poderes'

// O feitiço do livro de magia do bispo, na captura (pedido do usuário, 30/11: o livro é a arma dele). O livro voa pra
// frente do bispo, abre de todo virado pra vítima e as folhas viram sozinhas (a pose fica em pecas/livroFlutuante.ts); na
// frente das páginas acende o círculo do feitiço, girando, e dele sai a esfera de luz, com o rastro, que explode na
// vítima e a derruba. Depois o livro volta pro lado do bispo e fecha.

/** A esfera atravessa até a vítima neste tempo (ms). */
const VOO_MS = 260

/** O círculo de feitiço: dois anéis e a estrela de cinco pontas, na cor da facção. */
function circuloDoFeitico(cor: THREE.ColorRepresentation): { grupo: THREE.Group; material: THREE.MeshBasicMaterial } {
  const material = new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false })
  const grupo = new THREE.Group()
  grupo.add(new THREE.Mesh(new THREE.RingGeometry(0.075, 0.086, 48), material), new THREE.Mesh(new THREE.RingGeometry(0.052, 0.058, 40), material))
  const estrela: THREE.Vector3[] = []
  for (let k = 0; k <= 5; k++) {
    const a = Math.PI / 2 + (k * 4 * Math.PI) / 5
    estrela.push(new THREE.Vector3(Math.cos(a) * 0.052, Math.sin(a) * 0.052, 0))
  }
  for (let k = 0; k < 5; k++) {
    const [a, b] = [estrela[k], estrela[k + 1]]
    const traco = new THREE.Mesh(new THREE.PlaneGeometry(a.distanceTo(b), 0.004), material)
    traco.position.copy(a).add(b).multiplyScalar(0.5)
    traco.rotation.z = Math.atan2(b.y - a.y, b.x - a.x)
    grupo.add(traco)
  }
  return { grupo, material }
}

/**
 * O bispo lança o feitiço do livro em `alvo` (o peito da vítima). `aoAcertar` roda quando a esfera chega nela. Falso
 * (e nada acontece) se o bispo não tem o livro.
 */
export function lancarFeiticoDoLivro(
  cena: THREE.Object3D,
  bispo: THREE.Object3D,
  alvo: THREE.Vector3,
  cor: THREE.ColorRepresentation,
  avisos: { aoAbrir: () => void; aoFolhear: () => void; aoLancar: () => void },
  aoAcertar: () => void,
): boolean {
  const rumo = alvo.clone().sub(bispo.getWorldPosition(new THREE.Vector3())).setY(0)
  const inicio = performance.now()
  if (!comecarFeitico(bispo, rumo, inicio)) return false
  avisos.aoAbrir()
  const escala = bispo.scale.x
  const { grupo: circulo, material } = circuloDoFeitico(cor)
  circulo.visible = false
  cena.add(circulo)
  let folheou = false
  let esfera: { sprite: THREE.Sprite; de: THREE.Vector3 } | null = null
  let lancou = false
  const limpar = () => {
    circulo.removeFromParent()
    material.dispose()
    for (const filho of circulo.children) (filho as THREE.Mesh).geometry.dispose()
    if (esfera) {
      esfera.sprite.removeFromParent()
      esfera.sprite.material.dispose()
      esfera = null
    }
  }
  const quadro = (agora: number) => {
    const t = agora - inicio
    const meio = bispo.parent ? meioDasPaginas(bispo) : null
    if (!meio) {
      limpar()
      return
    }
    if (!folheou && t >= FEITICO.folheiaDe) {
      folheou = true
      avisos.aoFolhear()
    }
    // o círculo acende na frente das páginas enquanto elas viram, girando, e apaga logo depois que o feitiço sai
    const aceso = Math.min(1, Math.max(0, (t - 520) / 240)) * (1 - Math.min(1, Math.max(0, (t - FEITICO.lanca - 80) / 220)))
    circulo.visible = aceso > 0.01
    if (circulo.visible) {
      circulo.position.copy(meio).addScaledVector(alvo.clone().sub(meio).normalize(), 0.05 * escala)
      circulo.lookAt(alvo)
      circulo.rotateZ(t / 260)
      circulo.scale.setScalar(escala * (0.6 + 0.5 * aceso))
      material.opacity = 0.9 * aceso
    }
    if (!lancou && t >= FEITICO.lanca) {
      lancou = true
      avisos.aoLancar()
      faisca(cena, meio, cor, 0.35 * escala, 200)
      const sprite = spriteDeBrilho(cor, 0.3 * escala)
      sprite.position.copy(meio)
      cena.add(sprite)
      esfera = { sprite, de: meio.clone() }
    }
    if (esfera) {
      const u = Math.min(1, (t - FEITICO.lanca) / VOO_MS)
      const ponto = esfera.de.clone().lerp(alvo, u)
      esfera.sprite.position.copy(ponto)
      rastroDeBrilho(cena, ponto, cor, 0.14 * escala, 220)
      if (u >= 1) {
        esfera.sprite.removeFromParent()
        esfera.sprite.material.dispose()
        esfera = null
        explodirPoder(cena, alvo, cor)
        aoAcertar()
      }
    }
    if (t < FEITICO.fim || esfera) requestAnimationFrame(quadro)
    else limpar()
  }
  requestAnimationFrame(quadro)
  return true
}
