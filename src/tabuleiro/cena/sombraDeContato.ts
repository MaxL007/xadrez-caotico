import * as THREE from 'three'

// A sombra de contato (pedido do usuário, 4/12: o modo leve bonito no celular fraco). Sem sombras (a qualidade leve), as
// peças pareciam flutuar sobre o tabuleiro. Aqui cada peça ganha uma mancha escura e suave embaixo dela, que encolhe e
// clareia quando ela sobe (o salto, o voo de quem apanha) e some quando ela afunda (a cratera). Todas num desenho só
// (uma malha repetida, uma cópia por peça): quase de graça, e só aparece quando a sombra de verdade está desligada.

/** O raio da mancha de cada peça, no tamanho do modelo; o cavalo é comprido (largura × comprimento). */
const RAIO: Record<string, [number, number]> = { p: [0.2, 0.2], r: [0.24, 0.24], n: [0.2, 0.36], b: [0.21, 0.21], q: [0.23, 0.23], k: [0.24, 0.24] }
/** A altura dos pés quando a peça está na casa. */
const PES_NA_CASA = 0.05
/** Acima disto (casas), a peça está longe do chão e a mancha some. */
const SOME_NA_ALTURA = 0.9
/** As 32 peças, as cópias do Ás e as capturadas na mesa. */
const MAXIMO = 80

/** A mancha: preta no meio, sumindo suave até a borda. */
function texturaDaMancha(): THREE.DataTexture {
  const lado = 64
  const dados = new Uint8Array(lado * lado * 4)
  for (let y = 0; y < lado; y++) {
    for (let x = 0; x < lado; x++) {
      const dx = (x + 0.5) / lado - 0.5
      const dy = (y + 0.5) / lado - 0.5
      const r = Math.min(1, Math.hypot(dx, dy) * 2)
      // forte no meio e uma borda bem suave
      const a = Math.pow(1 - r, 1.6) * (1 - r * r * 0.35)
      dados[(y * lado + x) * 4 + 3] = Math.round(255 * Math.max(0, a))
    }
  }
  const textura = new THREE.DataTexture(dados, lado, lado)
  textura.magFilter = THREE.LinearFilter
  textura.minFilter = THREE.LinearFilter
  textura.needsUpdate = true
  return textura
}

export interface SombrasDeContato {
  /** A cada quadro: as manchas sob as peças, ligadas só sem a sombra de verdade. `naMesa`: as capturadas, na mesa
   * (`userData.chaoDaSombra` é o chão embaixo delas e `pesNoChao`, a altura delas de pé). */
  atualizar: (pecas: THREE.Object3D[], ligadas: boolean, naMesa?: THREE.Object3D[]) => void
  descartar: () => void
}

export function criarSombrasDeContato(cena: THREE.Object3D): SombrasDeContato {
  const geometria = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2)
  const textura = texturaDaMancha()
  const material = new THREE.MeshBasicMaterial({ color: 0x000000, map: textura, transparent: true, opacity: 0.55, depthWrite: false })
  const manchas = new THREE.InstancedMesh(geometria, material, MAXIMO)
  manchas.count = 0
  manchas.frustumCulled = false
  // logo depois do tabuleiro, antes das peças e dos efeitos
  manchas.renderOrder = 1
  manchas.name = 'sombras-de-contato'
  cena.add(manchas)
  const matriz = new THREE.Matrix4()
  const lugar = new THREE.Vector3()
  const giro = new THREE.Quaternion()
  const tamanho = new THREE.Vector3()
  const vertical = new THREE.Vector3(0, 1, 0)
  return {
    atualizar(pecas, ligadas, naMesa = []) {
      manchas.visible = ligadas
      if (!ligadas) return
      let n = 0
      const por = (peca: THREE.Object3D) => {
        if (!peca.visible || peca.parent?.visible === false || n >= MAXIMO) return
        const [largura, comprimento] = RAIO[peca.userData.tipo as string] ?? [0.2, 0.2]
        const altura = peca.position.y - ((peca.userData.pesNoChao as number | undefined) ?? PES_NA_CASA)
        // afundando (a cratera, o chão que a engole): a mancha ficaria em cima dela
        if (altura < -0.06) return
        const perto = 1 - Math.min(1, Math.max(0, altura) / SOME_NA_ALTURA)
        if (perto < 0.05) return
        const escala = peca.scale.x * (0.55 + 0.45 * perto)
        lugar.set(peca.position.x, ((peca.userData.chaoDaSombra as number | undefined) ?? 0) + 0.003, peca.position.z)
        giro.setFromAxisAngle(vertical, peca.rotation.y)
        tamanho.set(largura * escala, 1, comprimento * escala)
        manchas.setMatrixAt(n++, matriz.compose(lugar, giro, tamanho))
      }
      for (const peca of pecas) por(peca)
      for (const peca of naMesa) por(peca)
      manchas.count = n
      manchas.instanceMatrix.needsUpdate = true
    },
    descartar() {
      manchas.removeFromParent()
      geometria.dispose()
      textura.dispose()
      material.dispose()
      manchas.dispose()
    },
  }
}
