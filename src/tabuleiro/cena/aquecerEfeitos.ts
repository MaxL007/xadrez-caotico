import * as THREE from 'three'
import { efeitosPreparados } from '../../app/carregamento'
import { registrarErro } from '../../app/registroDeErros'
import { objetosDoColiseuParaAquecer } from '../combate/coliseu'
import { objetosDoAsParaAquecer } from '../combate/asDoVolei'
import { objetosDaPalmaParaAquecer } from '../combate/palmaCelestial'
import { materialDaBolha } from '../combate/expansaoDivina'
import { prepararMuralhaAosPoucos } from '../combate/muralhaDoColiseu'
import { objetosDaArenaParaAquecer } from './arenaDaHabilidade'

// Os efeitos prontos antes da primeira vez (pedido do usuário, 4/12: o jogo leve no celular fraco sem perder a
// jogabilidade). Na primeira vez que aparece uma combinação nova de objeto e material, a placa de vídeo monta um
// programa pra ela, e no celular fraco isso trava a tela por um instante: a primeira habilidade, a primeira luta (as
// outras peças ficam transparentes), o primeiro corte. Aqui, com o jogo parado, monta-se um objeto de cada combinação
// que os efeitos usam e o renderizador prepara os programas deles. Os materiais daqui ficam guardados: o three.js
// apaga o programa quando ninguém mais o usa, e a preparação se perderia quando o efeito acabasse.
//
// A lista saiu de rodar, fora do navegador, todas as habilidades e as armas (as capturas, os poderes, a queda, o
// esmaecer das peças) anotando o que entrava na cena: 27 combinações (4/12), mais a sombra de contato. Efeito novo com
// material diferente: incluir.

type Objeto = 'Mesh' | 'Instanced' | 'Skinned' | 'Sprite' | 'LineSegments'

const textura = (() => {
  let pronta: THREE.DataTexture | null = null
  return () => {
    if (!pronta) {
      pronta = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1)
      pronta.needsUpdate = true
    }
    return pronta
  }
})()

const recorte = () => [new THREE.Plane(new THREE.Vector3(0, -1, 0), 0)]
const { BackSide, DoubleSide, AdditiveBlending: SOMA } = THREE

const basico = (o: THREE.MeshBasicMaterialParameters = {}) => () => new THREE.MeshBasicMaterial(o)
const padrao = (o: THREE.MeshStandardMaterialParameters = {}) => () => new THREE.MeshStandardMaterial(o)

/** Cada combinação: o objeto e o material (só o que muda o programa importa: textura, transparência, lado, recorte…). */
const COMBINACOES: [Objeto, () => THREE.Material][] = [
  ['Instanced', basico({ transparent: true, blending: SOMA })],
  ['Instanced', padrao({ flatShading: true })],
  // a sombra de contato (cena/sombraDeContato.ts): aparece quando a qualidade cai pra leve no meio da partida
  ['Instanced', basico({ map: textura(), transparent: true })],
  ['LineSegments', () => new THREE.LineBasicMaterial({ transparent: true, clippingPlanes: recorte() })],
  ['Mesh', basico({ map: textura(), alphaMap: textura(), transparent: true, blending: SOMA, side: DoubleSide })],
  ['Mesh', basico({ map: textura(), transparent: true })],
  ['Mesh', basico()],
  ['Mesh', basico({ colorWrite: false })],
  ['Mesh', basico({ transparent: true })],
  ['Mesh', basico({ transparent: true, side: DoubleSide })],
  ['Mesh', basico({ transparent: true, blending: SOMA })],
  ['Mesh', basico({ transparent: true, blending: SOMA, side: DoubleSide })],
  ['Mesh', basico({ transparent: true, blending: SOMA, side: DoubleSide, vertexColors: true })],
  // o contorno de luz da Foice dos Caminhos (pecas/contornoDeLuz.ts)
  ['Mesh', basico({ transparent: true, blending: SOMA, side: BackSide })],
  ['Mesh', padrao({ map: textura() })],
  ['Mesh', padrao({ map: textura(), side: DoubleSide })],
  ['Mesh', padrao({ map: textura(), transparent: true, flatShading: true })],
  ['Mesh', padrao({ map: textura(), transparent: true, flatShading: true, side: DoubleSide, clippingPlanes: recorte() })],
  ['Mesh', padrao()],
  ['Mesh', padrao({ transparent: true })],
  ['Mesh', padrao({ transparent: true, flatShading: true })],
  ['Mesh', () => materialDaBolha(new THREE.Color(0xffffff))],
  ['Skinned', basico({ transparent: true, blending: SOMA })],
  // o contorno de luz dos cajados na mão (pecas/contornoDeLuz.ts, `contornoDasMalhas`)
  ['Skinned', basico({ transparent: true, blending: SOMA, side: BackSide })],
  ['Skinned', padrao()],
  ['Skinned', padrao({ side: DoubleSide })],
  // as peças esmaecidas na luta e sumindo depois da queda
  ['Skinned', padrao({ transparent: true })],
  ['Skinned', padrao({ transparent: true, side: DoubleSide, clippingPlanes: recorte() })],
  ['Sprite', () => new THREE.SpriteMaterial({ map: textura(), transparent: true })],
  ['Sprite', () => new THREE.SpriteMaterial({ map: textura(), transparent: true, blending: SOMA })],
]

/** Um triângulo só, com cor por vértice e pele (osso 0, peso 1): serve pra qualquer combinação. */
function geometriaMinima(): THREE.BufferGeometry {
  const geometria = new THREE.BufferGeometry()
  geometria.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.01, 0, 0, 0, 0.01, 0], 3))
  geometria.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3))
  geometria.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1], 2))
  geometria.setAttribute('color', new THREE.Float32BufferAttribute([1, 1, 1, 1, 1, 1, 1, 1, 1], 3))
  geometria.setAttribute('skinIndex', new THREE.Uint16BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 4))
  geometria.setAttribute('skinWeight', new THREE.Float32BufferAttribute([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], 4))
  return geometria
}

function montar(objeto: Objeto, material: THREE.Material, geometria: THREE.BufferGeometry): THREE.Object3D {
  switch (objeto) {
    case 'Instanced':
      return new THREE.InstancedMesh(geometria, material, 1)
    case 'Skinned': {
      const osso = new THREE.Bone()
      const malha = new THREE.SkinnedMesh(geometria, material)
      malha.add(osso)
      malha.bind(new THREE.Skeleton([osso]))
      return malha
    }
    case 'Sprite':
      return new THREE.Sprite(material as THREE.SpriteMaterial)
    case 'LineSegments':
      return new THREE.LineSegments(geometria, material)
    default:
      return new THREE.Mesh(geometria, material)
  }
}

/** Os objetos da preparação: guardados, pro three.js não apagar os programas deles. */
let guardados: THREE.Object3D | null = null
let aquecidos = false
/** As preparações em andamento e a marcada pra depois. */
let preparando = 0
let marcada = 0

/** Só nos testes: a preparação já terminou e nenhuma outra está marcada ou em andamento. Sem placa de vídeo (o CI), ela
 * trava a página por segundos, e um teste que mede o tempo de tela espera por isto. */
export const efeitosAquecidos = () => aquecidos && preparando === 0 && !marcada

/** Onde a preparação está e, se uma espera passou do limite, o que faltou: os testes mostram quando ela demora. */
let etapa = 'nenhuma'
let demora = ''
export const estadoDoAquecimento = () => ({ aquecidos, preparando, marcada: !!marcada, etapa, demora })

/** O limite de cada espera dos programas. O `compileAsync` do three.js espera pra sempre o programa que nunca diz que
 * ficou pronto (com a placa perdida no meio, o programa responde nulo pra sempre): a preparação ficava em andamento,
 * segurando a tela de carregamento até os 25 s e os testes que esperam por ela (no CI, uma em duas vezes desde 25/12). */
const LIMITE_DA_ESPERA = 20000

/** O `compileAsync` com o limite: monta os programas dos materiais de `objeto` e espera a placa terminá-los (com a
 * extensão de compilar em paralelo, sem travar a tela; sem ela, `compile` já os deixa prontos). */
async function prepararProgramas(renderer: THREE.WebGLRenderer, objeto: THREE.Object3D, camera: THREE.Camera, cena?: THREE.Scene) {
  const materiais = renderer.compile(objeto, camera, cena)
  const comeco = performance.now()
  for (;;) {
    await new Promise((pronto) => window.setTimeout(pronto, 10))
    if (renderer.getContext().isContextLost()) throw new PlacaPerdida()
    for (const material of materiais) {
      const programa = (renderer.properties.get(material) as { currentProgram?: { isReady(): boolean } }).currentProgram
      if (!programa || programa.isReady()) materiais.delete(material)
    }
    if (!materiais.size) return
    if (performance.now() - comeco > LIMITE_DA_ESPERA) {
      // os de sombreador próprio não têm nome: o tamanho do sombreador diz qual é
      const nome = (m: THREE.Material) => m.name || (m instanceof THREE.ShaderMaterial ? `${m.type}/${m.fragmentShader.length}` : m.type)
      const quais = [...materiais].slice(0, 6).map(nome).join(', ')
      demora = `${etapa}: ${materiais.size} sem o programa pronto (${quais})`
      registrarErro(new Error(`preparação dos efeitos passou de ${LIMITE_DA_ESPERA / 1000} s em ${demora}`))
      return
    }
  }
}

class PlacaPerdida extends Error {}

/** Marca a preparação pra daqui a `ms`, no lugar da que estava marcada. */
export function marcarAquecimento(renderer: THREE.WebGLRenderer, cena: THREE.Scene, camera: THREE.Camera, ms: number) {
  window.clearTimeout(marcada)
  etapa = 'marcada'
  marcada = window.setTimeout(() => {
    marcada = 0
    void aquecerEfeitos(renderer, cena, camera)
  }, ms)
}

export function desmarcarAquecimento() {
  window.clearTimeout(marcada)
  marcada = 0
}

/**
 * Prepara os programas de todos os efeitos com as luzes, a névoa e o reflexo da `cena` do jogo (sem mexer nela).
 * Chamar com o jogo parado, depois de a cena estar montada; de novo se a placa de vídeo for perdida e devolvida.
 */
export async function aquecerEfeitos(renderer: THREE.WebGLRenderer, cena: THREE.Scene, camera: THREE.Camera) {
  preparando++
  demora = ''
  const luz = new THREE.PointLight(0xffffff, 0, 1)
  try {
    etapa = 'montando os objetos'
    guardados ??= objetosParaAquecer()
    // o cristal da rainha e a cerimônia da promoção acendem uma luz: o número de luzes faz parte do programa de todo
    // material iluminado, e o tabuleiro e as peças inteiros montariam programas novos ao acender (e ao apagar, se o de
    // antes tivesse sido largado). Cada material guarda os programas que já teve: com uma luz apagada a mais, só durante
    // a preparação, ficam prontos os dois
    etapa = 'os efeitos'
    await prepararProgramas(renderer, guardados, camera, cena)
    cena.add(luz)
    etapa = 'a cena com a luz a mais'
    await prepararProgramas(renderer, cena, camera)
    etapa = 'os efeitos com a luz a mais'
    await prepararProgramas(renderer, guardados, camera, cena)
    aquecidos = true
    etapa = 'pronta'
    // só depois dos programas: montada no meio deles, a muralha atrasava a preparação
    prepararMuralhaAosPoucos()
  } catch (erro) {
    // sem placa de vídeo agora (perdida): prepara quando ela voltar
    if (erro instanceof PlacaPerdida || renderer.getContext().isContextLost()) etapa = 'placa perdida'
    else {
      etapa = `falhou: ${erro instanceof Error ? erro.message : String(erro)}`
      registrarErro(erro, 'preparação dos efeitos')
    }
  } finally {
    cena.remove(luz)
    preparando--
    // a tela de carregamento sai com tudo preparado (ou com a placa perdida: esperar por ela não adianta)
    if (preparando === 0 && !marcada) efeitosPreparados()
  }
}

/** Um objeto de cada combinação, com os materiais guardados (montados uma vez). */
function objetosParaAquecer() {
  const guardados = new THREE.Group()
  const geometria = geometriaMinima()
  for (const [objeto, material] of COMBINACOES) guardados.add(montar(objeto, material(), geometria))
  // a arena da habilidade: a esfera, o céu, o chão, o sigilo e os brilhos (os materiais de verdade, divididos)
  guardados.add(...objetosDaArenaParaAquecer())
  // o Coliseu: a pedra das colunas (inteira e nas lascas), os elos das correntes, a muralha e a areia (os materiais de
  // verdade: as texturas dele também ficam prontas antes; a pedra da muralha é montada aos poucos, no fim)
  guardados.add(...objetosDoColiseuParaAquecer())
  // o Ás: o piso, as linhas e a rede da quadra, e a bola
  guardados.add(...objetosDoAsParaAquecer())
  // a Palma Celestial: a palma gigante e a borda acesa dela, a luz, a roda, as nuvens e a marca no chão
  guardados.add(...objetosDaPalmaParaAquecer())
  guardados.updateMatrixWorld(true)
  return guardados
}
