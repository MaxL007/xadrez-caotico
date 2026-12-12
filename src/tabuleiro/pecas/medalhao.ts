import * as THREE from 'three'
import { DESENHO_NA_MEMORIA } from '../casas'

// O medalhão dos símbolos das habilidades e dos blocos (pedido do usuário, 12/12: no fundo escuro da Loja, o aço escuro
// dos símbolos sumia). O símbolo fica em relevo num disco de pedra cor de marfim, com o aro dourado e um filete por
// dentro, como os desenhos do usuário (o traço preto no branco); dos dois lados, porque o expositor gira.
// Atrás, a luz de vitrine: um brilho suave em volta do disco (um sprite, sempre de frente pra câmera) e a contraluz do
// expositor, que contorna o aro (`contraluz`, em expositor.ts). O brilho é desenhado antes de tudo e não grava
// profundidade, então fica sempre atrás: nem com o disco de lado ele passa por cima. Fica fora da medida do tamanho
// (`foraDaMedida`, em noSuporte).

/** O disco passa do símbolo nessa proporção (do ponto do símbolo mais longe do meio). */
const FOLGA = 1.12
/** A grossura do disco e a do aro, em raios do disco. */
const GROSSURA = 0.09
const ARO = 0.05
/** O filete dourado de cada face: onde fica e a grossura, em raios do disco. */
const FILETE = 0.9
const FILETE_GROSSURA = 0.012
/** O relevo mais alto do símbolo, em raios do disco: o que passa (as órbitas inclinadas do Retalhamento) é achatado,
 * que de frente se vê igual. */
const RELEVO = 0.12
/** O brilho de trás, em raios do disco (o disco tapa o miolo: aparece o anel de luz em volta). */
const BRILHO = 1.3
/** O medalhão no expositor, do tamanho dos outros equipamentos: um pouco menor, pra o brilho caber no cartão. */
const TAMANHO_NO_SUPORTE = 0.94

interface Partes {
  pedra: THREE.MeshStandardMaterial
  ouro: THREE.MeshStandardMaterial
  brilho: THREE.SpriteMaterial
  // as formas no raio 1: cada medalhão usa as mesmas, na escala dele
  disco: THREE.CylinderGeometry
  aro: THREE.TorusGeometry
  filete: THREE.TorusGeometry
}
let partes: Partes | null = null

/** A pedra cor de marfim: o fundo claro, pintas miúdas e uns veios bem fracos, pra não ficar um plástico liso. */
function texturaDaPedra(): THREE.CanvasTexture {
  const lado = 256
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = lado
  const ctx = canvas.getContext('2d', DESENHO_NA_MEMORIA)!
  ctx.fillStyle = '#f4ecda'
  ctx.fillRect(0, 0, lado, lado)
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,250,0.35)' : 'rgba(150,125,90,0.12)'
    ctx.beginPath()
    ctx.arc(Math.random() * lado, Math.random() * lado, 0.5 + Math.random() * 1.6, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.lineWidth = 1.2
  for (let i = 0; i < 5; i++) {
    ctx.strokeStyle = `rgba(160,135,100,${0.06 + Math.random() * 0.05})`
    ctx.beginPath()
    let x = Math.random() * lado
    let y = Math.random() * lado
    ctx.moveTo(x, y)
    for (let k = 0; k < 6; k++) {
      x += (Math.random() - 0.3) * 60
      y += (Math.random() - 0.5) * 50
      ctx.lineTo(x, y)
    }
    ctx.stroke()
  }
  const textura = new THREE.CanvasTexture(canvas)
  textura.colorSpace = THREE.SRGBColorSpace
  return textura
}

/** A luz de trás: um anel forte na borda do disco, sumindo pra fora; o miolo mais fraco, que só aparece com o disco de
 * lado. */
function texturaDoBrilho(): THREE.CanvasTexture {
  const lado = 128
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = lado
  const ctx = canvas.getContext('2d', DESENHO_NA_MEMORIA)!
  const borda = 1 / BRILHO
  const gradiente = ctx.createRadialGradient(lado / 2, lado / 2, 0, lado / 2, lado / 2, lado / 2)
  gradiente.addColorStop(0, 'rgba(255,240,205,0.3)')
  gradiente.addColorStop(borda * 0.9, 'rgba(255,230,170,0.8)')
  gradiente.addColorStop(borda, 'rgba(255,224,160,0.72)')
  gradiente.addColorStop(borda + (1 - borda) * 0.4, 'rgba(245,195,105,0.28)')
  gradiente.addColorStop(1, 'rgba(235,175,85,0)')
  ctx.fillStyle = gradiente
  ctx.fillRect(0, 0, lado, lado)
  const textura = new THREE.CanvasTexture(canvas)
  textura.colorSpace = THREE.SRGBColorSpace
  return textura
}

/** Feitos na primeira vez que um medalhão é montado (o módulo também é lido onde não há `document`). */
function partesDoMedalhao(): Partes {
  partes ??= {
    pedra: new THREE.MeshStandardMaterial({ color: 0xffffff, map: texturaDaPedra(), roughness: 0.8, metalness: 0 }),
    ouro: new THREE.MeshStandardMaterial({ color: 0xe0b93d, metalness: 1, roughness: 0.28 }),
    // na lista dos opacos (transparent falso), à frente de todos (renderOrder -1), com a mistura da CustomBlending; o
    // alfa somado deixa certa a transparência do canvas da Loja
    brilho: new THREE.SpriteMaterial({
      map: texturaDoBrilho(),
      transparent: false,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.SrcAlphaFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.OneFactor,
      blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    }),
    disco: new THREE.CylinderGeometry(1, 1, GROSSURA, 96).rotateX(Math.PI / 2),
    aro: new THREE.TorusGeometry(1, ARO, 12, 128),
    filete: new THREE.TorusGeometry(FILETE, FILETE_GROSSURA, 6, 128),
  }
  return partes
}

/** O meio do símbolo (no plano do desenho), o ponto dele mais longe desse meio, o fundo (o menor z) e o alto do
 * relevo. */
function medirSimbolo(simbolo: THREE.Object3D): { meio: THREE.Vector2; raio: number; fundo: number; relevo: number } {
  simbolo.updateMatrixWorld(true)
  const caixa = new THREE.Box3().setFromObject(simbolo)
  const meio = new THREE.Vector2((caixa.min.x + caixa.max.x) / 2, (caixa.min.y + caixa.max.y) / 2)
  let raio = 0
  const ponto = new THREE.Vector3()
  simbolo.traverse((objeto) => {
    const malha = objeto as THREE.Mesh
    const posicoes = malha.isMesh ? malha.geometry.attributes.position : undefined
    if (!posicoes) return
    for (let i = 0; i < posicoes.count; i++) {
      ponto.fromBufferAttribute(posicoes, i).applyMatrix4(malha.matrixWorld)
      raio = Math.max(raio, Math.hypot(ponto.x - meio.x, ponto.y - meio.y))
    }
  })
  return { meio, raio, fundo: caixa.min.z, relevo: caixa.max.z - caixa.min.z }
}

/** O símbolo no medalhão: de frente e, virado, atrás (a cópia divide as geometrias e os materiais). */
export function noMedalhao(simbolo: THREE.Object3D): THREE.Group {
  const { pedra, ouro, brilho, disco, aro, filete } = partesDoMedalhao()
  const { meio, raio: raioDoSimbolo, fundo: fundoDoSimbolo, relevo } = medirSimbolo(simbolo)
  const raio = Math.max(raioDoSimbolo, 0.05) * FOLGA
  const grossura = raio * GROSSURA
  const medalhao = new THREE.Group()
  medalhao.userData.contraluz = true
  medalhao.userData.tamanhoNoSuporte = TAMANHO_NO_SUPORTE

  const forma = new THREE.Group()
  forma.scale.setScalar(raio)
  forma.add(new THREE.Mesh(disco, pedra), new THREE.Mesh(aro, ouro))
  for (const lado of [1, -1]) {
    const fio = new THREE.Mesh(filete, ouro)
    fio.position.z = (lado * GROSSURA) / 2
    fio.scale.z = 0.5
    forma.add(fio)
  }
  medalhao.add(forma)

  // o símbolo encostado na face, no meio do disco; a cópia virada (meia volta em pé) encosta na face de trás e se lê
  // do lado certo
  simbolo.position.x -= meio.x
  simbolo.position.y -= meio.y
  const frente = new THREE.Group()
  frente.add(simbolo)
  const achatado = Math.min(1, (raio * RELEVO) / Math.max(relevo, 1e-6))
  frente.scale.z = achatado
  const fundo = fundoDoSimbolo * achatado
  const encosto = grossura / 2 + 0.002
  frente.position.z = encosto - fundo
  const costas = frente.clone()
  costas.rotation.y = Math.PI
  // virado, o z do símbolo troca de sinal: o fundo vai pra -fundo, e tem de ficar em -encosto
  costas.position.z = fundo - encosto
  medalhao.add(frente, costas)

  const luz = new THREE.Sprite(brilho)
  luz.scale.setScalar(raio * BRILHO * 2)
  luz.renderOrder = -1
  luz.userData.foraDaMedida = true
  medalhao.add(luz)
  return medalhao
}
