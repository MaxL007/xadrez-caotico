import * as THREE from 'three'

// O expositor de equipamentos: um pedestal de madeira e ouro, com luz de vitrine, onde o equipamento aparece sozinho e
// girando. Serve aos quadrados da Personalização e aos cartões da Loja.

export interface Expositor {
  cena: THREE.Scene
  camera: THREE.PerspectiveCamera
  /** A luz de trás dos medalhões (`userData.contraluz`), que contorna o aro. Fica sempre na cena, apagada nos outros
   * equipamentos: acender e apagar uma luz troca o programa de todos os materiais a cada cartão. */
  contraluz: THREE.DirectionalLight
}

/** A força da contraluz nos medalhões. */
const CONTRALUZ = 3

/** A cena do expositor; o reflexo vem do renderizador de quem usa. */
export function criarExpositor(reflexo: THREE.Texture): Expositor {
  const cena = new THREE.Scene()
  cena.environment = reflexo
  cena.environmentIntensity = 0.7
  cena.add(new THREE.HemisphereLight(0xfff6e6, 0x3a2a1a, 0.9))
  const holofote = new THREE.DirectionalLight(0xfff1dc, 2.4)
  holofote.position.set(1.5, 3, 3)
  cena.add(holofote)
  const contraluz = new THREE.DirectionalLight(0xffe2a8, 0)
  contraluz.position.set(-1.2, 1.8, -3)
  cena.add(contraluz)
  const pedestal = new THREE.Group()
  const madeira = new THREE.MeshStandardMaterial({ color: 0x4a2d15, roughness: 0.55, metalness: 0.1 })
  const ouro = new THREE.MeshStandardMaterial({ color: 0xe0b93d, metalness: 1, roughness: 0.25 })
  pedestal.add(new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.09, 32), madeira))
  const aro = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.012, 8, 40), ouro)
  aro.rotation.x = Math.PI / 2
  aro.position.y = 0.045
  pedestal.add(aro)
  pedestal.position.y = -0.62
  cena.add(pedestal)
  const camera = new THREE.PerspectiveCamera(32, 1, 0.01, 20)
  camera.position.set(0, 0.3, 2.45)
  camera.lookAt(0, -0.12, 0)
  return { cena, camera, contraluz }
}

/** Centraliza o equipamento e deixa ele do mesmo tamanho em todo expositor, num suporte que gira. O que tem
 * `userData.foraDaMedida` (o brilho do medalhão) não conta no tamanho, e `userData.tamanhoNoSuporte` diminui o todo. */
export function noSuporte(equipamento: THREE.Object3D, noEixo = false): THREE.Group {
  const suporte = new THREE.Group()
  suporte.add(equipamento)
  suporte.userData.contraluz = equipamento.userData.contraluz === true
  // a caixa não olha o `visible`: o que fica fora da medida sai do grupo enquanto ela é medida
  const fora: [THREE.Object3D, THREE.Object3D][] = []
  equipamento.traverse((objeto) => {
    if (objeto.userData.foraDaMedida && objeto.parent) fora.push([objeto, objeto.parent])
  })
  for (const [objeto] of fora) objeto.removeFromParent()
  const caixa = new THREE.Box3().setFromObject(equipamento)
  for (const [objeto, pai] of fora) pai.add(objeto)
  const tamanhoNoSuporte = (equipamento.userData.tamanhoNoSuporte as number | undefined) ?? 1
  const tamanho = caixa.getSize(new THREE.Vector3())
  if (noEixo) {
    // a peça vestida gira em volta do próprio eixo, que fica no meio: só a altura é centrada, e o tamanho conta o giro
    // inteiro (a arma ou o livro de lado não tiram a peça do meio; bug visto pelo usuário, 1/12)
    const { raio } = giroDaCaixa(caixa, equipamento)
    equipamento.position.y -= (caixa.min.y + caixa.max.y) / 2
    suporte.scale.setScalar(tamanhoNoSuporte / Math.max(tamanho.y, 2 * raio, 0.001))
    return suporte
  }
  equipamento.position.sub(caixa.getCenter(new THREE.Vector3()))
  suporte.scale.setScalar(tamanhoNoSuporte / Math.max(tamanho.x, tamanho.y, tamanho.z, 0.001))
  return suporte
}

/** O eixo vertical em que o objeto gira (a origem dele, no mundo) e o raio que a caixa dele varre ao girar em volta. */
export function giroDaCaixa(caixa: THREE.Box3, objeto: THREE.Object3D): { eixo: THREE.Vector3; raio: number } {
  const eixo = objeto.getWorldPosition(new THREE.Vector3())
  let raio = 0
  for (const x of [caixa.min.x, caixa.max.x]) for (const z of [caixa.min.z, caixa.max.z]) raio = Math.max(raio, Math.hypot(x - eixo.x, z - eixo.z))
  return { eixo, raio }
}

/** Desenha só esse equipamento do expositor no retângulo dado (em pixels de tela, a partir de baixo). */
export function desenharNoExpositor(
  renderer: THREE.WebGLRenderer,
  { cena, camera, contraluz }: Expositor,
  equipamento: THREE.Object3D,
  todos: Iterable<THREE.Object3D>,
  [x, y, largura, altura]: [number, number, number, number],
) {
  for (const outro of todos) outro.visible = outro === equipamento
  contraluz.intensity = equipamento.userData.contraluz ? CONTRALUZ : 0
  camera.aspect = largura / altura
  camera.updateProjectionMatrix()
  renderer.setViewport(x, y, largura, altura)
  renderer.setScissor(x, y, largura, altura)
  renderer.render(cena, camera)
}
