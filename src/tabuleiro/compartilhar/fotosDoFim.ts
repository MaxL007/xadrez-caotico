import * as THREE from 'three'
import type { Chess, Move, Square } from 'chess.js'
import { squareToPos } from '../casas'
import { CORES_DA_PECA, FORMAS, type TipoDePeca } from '../IconeDaPeca'
import { armaDaFoto, naPose, pecaDaFoto, posarRendicao, type Rendicao } from './poseDaRendicao'
import { atualizarCapas } from '../pecas/capa'
import { soltarPeca } from '../pecas/juntarMalhas'
import { ossoRPG } from '../pecas/ossos'

// As imagens pra compartilhar no fim da partida (pedido do usuário, 2/1/2027): o tabuleiro com o lance que decidiu, a
// rendição (a peça que venceu com a arma no pescoço do rei, ele de mãos pra cima) e o cartão da partida. Começaram
// pequenas (540 × 675, JPEG 0,5) e saíam desfocadas (visto pelo usuário, 2/1/2027): o aplicativo que mostra aumenta a
// imagem pra largura da tela, e as bordas do 3D serrilhavam. Agora saem em 1080 × 1350 (o 4:5 dos aplicativos, no
// tamanho que eles guardam), JPEG 0,85, uns 150 a 300 KB.
//
// O desenho é feito em pontos, nas medidas de antes (`LARGURA_DA_FOTO` × `ALTURA_DA_FOTO`), com `NITIDEZ` pixels por
// ponto. O 3D sai do renderizador do jogo: ele muda de tamanho só pra foto (com `SUPERAMOSTRA` vezes os pixels da
// imagem em cada lado), desenha a cena com a câmera da foto, a imagem é reduzida pro canvas na mesma hora (antes de o
// navegador apresentar o quadro, sem precisar guardar o desenho) e tudo volta como estava, com o quadro normal
// desenhado de novo na hora, pra tela não piscar. A redução alisa as bordas e os detalhes finos, com ou sem o
// antisserrilhado do jogo (que a qualidade baixa desliga).
//
// Na mesma hora, pra foto (e desfeito depois): a sombra de verdade (média e alta) cobre só o que a foto mostra de perto
// (`apertarASombra`: o mapa do jogo se espalha pelo tabuleiro e pela mesa, e numa foto de duas peças a sombra saía
// borrada); sem ela (baixa), as cópias das peças ganham a mancha de contato do jogo (`manchas`), senão flutuavam; e as
// texturas do tabuleiro vão ao filtro máximo da placa (`filtroNoMaximo`: a baixa usa um mais leve, que borra a madeira
// vista de lado).

export const LARGURA_DA_FOTO = 540
export const ALTURA_DA_FOTO = 675
/** Pixels por ponto: a imagem sai com 1080 × 1350. */
const NITIDEZ = 2
/** O 3D desenhado com o dobro dos pixels da imagem em cada lado (quatro por pixel) e reduzido. */
const SUPERAMOSTRA = 2
const QUALIDADE = 0.85
export type TipoDeFoto = 'tabuleiro' | 'rendicao' | 'cartao'

export interface CenaDaFoto {
  renderer: THREE.WebGLRenderer
  scene: THREE.Scene
  /** A câmera da partida: a foto fica do lado dela. */
  camera: THREE.Camera
  /** O grupo das peças (some na rendição e no cartão, que têm as cópias deles). */
  pecas: THREE.Object3D
  /** O que some em toda foto (os símbolos, as casas marcadas, o anel do xeque, as peças capturadas na mesa). */
  esconder: () => THREE.Object3D[]
  /** A luz da sombra de verdade (desligada na qualidade baixa). */
  luz: THREE.DirectionalLight
  /** Sem a sombra de verdade, as manchas de contato só debaixo destas peças (as cópias da foto); devolve o que desfaz. */
  manchas: (pecas: THREE.Object3D[]) => () => void
  /** O quadro normal, desenhado de novo depois da foto. */
  redesenhar: () => void
}

export interface FimParaFoto {
  chess: Chess
  vencedor: 'w' | 'b' | null
  corHumano: 'w' | 'b'
  /** O que cada cor veste, por peça (o que está no tabuleiro). */
  escolhas: (cor: 'w' | 'b') => Record<string, Record<string, string> | undefined>
  textos: {
    titulo: string
    detalhe: string
    jogo: string
    endereco: string
    jogue: string
    /** O lance em palavras ("Lance 28: torre preta de d8 para d1, capturando o bispo"; a notação "Rd1#" não dizia nada
     * pra quem não a conhece, e o R, de "rook", parecia o do rei: visto pelo usuário, 2/1/2027). `numero`: o lance na
     * partida, contando os das duas cores, como na aba de lances. */
    descreverLance: (lance: Move, numero: number) => string
    seusLances: string
    lancesNaPartida: string
    pecasCapturadas: string
    /** "Você 3 · adversário 2": as peças que cada um capturou. */
    placarDeCapturas: (eu: number, ele: number) => string
    contra: string
    adversario: string
  }
}

const CIMA = new THREE.Vector3(0, 1, 0)
const OURO = '#e6c675'
const OURO_FORTE = '#f2c94c'
const CREME = '#f5e6c8'

const esperarUmQuadro = () => new Promise<void>((pronto) => requestAnimationFrame(() => setTimeout(pronto, 0)))

/** Monta uma foto; null se não há o que mostrar (a rendição no empate) ou se o 3D falhou. */
export async function fotoDoFim(tipo: TipoDeFoto, cena: CenaDaFoto, fim: FimParaFoto): Promise<Blob | null> {
  // um quadro de folga antes: o botão que pediu já respondeu, e a montagem das cópias (uns 100 ms) vem depois
  await esperarUmQuadro()
  const canvas = tipo === 'tabuleiro' ? fotoDoTabuleiro(cena, fim) : tipo === 'rendicao' ? fotoDaRendicao(cena, fim) : await cartaoDaPartida(cena, fim)
  if (!canvas) return null
  return new Promise((pronto) => canvas.toBlob((blob) => pronto(blob), 'image/jpeg', QUALIDADE))
}

// --- o desenho 3D ---------------------------------------------------------------------------------------------------

interface OpcoesDoDesenho {
  /** Mexe na cena só durante o desenho (devolve o que desfaz). */
  preparar?: () => () => void
  /** O que projeta sombra na foto: a sombra de verdade cobre só isso (com uma folga). */
  sombraEm?: { pontos: THREE.Vector3[]; folga: number }
  /** As peças da foto que não estão no tabuleiro (as cópias): as manchas de contato ficam só debaixo delas. */
  manchasEm?: THREE.Object3D[]
}

/** Desenha a cena com a câmera dada num canvas de `largura` × `altura` pontos (`NITIDEZ` pixels por ponto), e devolve
 * o renderizador como estava. */
function desenhar3D(cena: CenaDaFoto, camera: THREE.PerspectiveCamera, largura: number, altura: number, opcoes: OpcoesDoDesenho = {}): HTMLCanvasElement | null {
  const { renderer, scene } = cena
  const tamanho = renderer.getSize(new THREE.Vector2())
  const razao = renderer.getPixelRatio()
  const escondidos = cena.esconder().filter((o) => o.visible)
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(largura * NITIDEZ)
  canvas.height = Math.round(altura * NITIDEZ)
  const contexto = canvas.getContext('2d')
  if (!contexto) return null
  // o que a foto mudou, desfeito de trás pra frente: as manchas por último, com as peças de verdade já à vista
  const desfazer: (() => void)[] = []
  try {
    for (const o of escondidos) o.visible = false
    if (opcoes.manchasEm) desfazer.push(cena.manchas(opcoes.manchasEm))
    if (opcoes.preparar) desfazer.push(opcoes.preparar())
    scene.updateMatrixWorld()
    if (opcoes.sombraEm && cena.luz.castShadow) desfazer.push(apertarASombra(cena.luz, opcoes.sombraEm.pontos, opcoes.sombraEm.folga))
    desfazer.push(filtroNoMaximo(renderer, scene, cena.pecas))
    const [l, a] = pixelsDoDesenho(renderer, canvas.width, canvas.height)
    renderer.setPixelRatio(1)
    renderer.setSize(l, a, false)
    // sem memória pra tanto, o navegador dá um desenho menor que o pedido: fica nesse
    const gl = renderer.getContext()
    if (gl.drawingBufferWidth < l || gl.drawingBufferHeight < a) {
      const k = Math.min(gl.drawingBufferWidth / l, gl.drawingBufferHeight / a)
      renderer.setSize(Math.max(1, Math.floor(l * k)), Math.max(1, Math.floor(a * k)), false)
    }
    camera.aspect = largura / altura
    camera.updateProjectionMatrix()
    // o jogo refaz as sombras de tantos em tantos quadros (o laço do ChessBoard3D): a foto refaz na hora, com as cópias
    renderer.shadowMap.needsUpdate = true
    renderer.render(scene, camera)
    contexto.imageSmoothingEnabled = true
    contexto.imageSmoothingQuality = 'high'
    contexto.drawImage(renderer.domElement, 0, 0, canvas.width, canvas.height)
  } catch {
    return null
  } finally {
    for (const o of escondidos) o.visible = true
    for (const d of desfazer.reverse()) d()
    renderer.setPixelRatio(razao)
    renderer.setSize(tamanho.x, tamanho.y, false)
    renderer.shadowMap.needsUpdate = true
    cena.redesenhar()
  }
  return canvas
}

/** Os pixels do desenho 3D pra uma imagem de `largura` × `altura` pixels: `SUPERAMOSTRA` vezes em cada lado, até o que a
 * placa de vídeo aceita (no celular, 4096 ou mais; a foto pede 2160 × 2700). */
function pixelsDoDesenho(renderer: THREE.WebGLRenderer, largura: number, altura: number): [number, number] {
  const gl = renderer.getContext()
  const janela = gl.getParameter(gl.MAX_VIEWPORT_DIMS) as ArrayLike<number> | null
  const limite =
    Math.min(renderer.capabilities.maxTextureSize, Number(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE)), janela?.[0] ?? Infinity, janela?.[1] ?? Infinity) || 4096
  const escala = Math.max(1, Math.min(SUPERAMOSTRA, limite / largura, limite / altura))
  return [Math.floor(largura * escala), Math.floor(altura * escala)]
}

/**
 * Aperta a câmera da sombra em volta dos `pontos` (o que projeta sombra na foto), com a `folga` pra beira esfumada: o
 * mapa do jogo cobre o tabuleiro e a mesa em volta (13 × 13), e na foto de duas peças de perto cada ponto dele virava
 * um borrão. Nunca fica maior que a de sempre. O que fica fora dela sai sem sombra (nada na foto projeta sombra lá).
 * Devolve o que desfaz.
 */
function apertarASombra(luz: THREE.DirectionalLight, pontos: THREE.Vector3[], folga: number): () => void {
  const camera = luz.shadow.camera
  const antes = { left: camera.left, right: camera.right, top: camera.top, bottom: camera.bottom }
  const desfazer = () => {
    Object.assign(camera, antes)
    camera.updateProjectionMatrix()
  }
  // a câmera da sombra na luz, olhando pro alvo (o que o desenho faz antes de desenhar a sombra)
  luz.shadow.updateMatrices(luz)
  const caixa = new THREE.Box3()
  for (const p of pontos) caixa.expandByPoint(p.clone().applyMatrix4(camera.matrixWorldInverse))
  camera.left = Math.max(antes.left, caixa.min.x - folga)
  camera.right = Math.min(antes.right, caixa.max.x + folga)
  camera.bottom = Math.max(antes.bottom, caixa.min.y - folga)
  camera.top = Math.min(antes.top, caixa.max.y + folga)
  if (caixa.isEmpty() || camera.left >= camera.right || camera.bottom >= camera.top) {
    desfazer()
    return () => {}
  }
  camera.updateProjectionMatrix()
  return desfazer
}

/** As texturas do que não é peça (as casas, a moldura, a mesa, as coordenadas) no filtro máximo da placa, só na foto: a
 * qualidade baixa usa um mais leve, e a madeira vista de lado (o fundo da rendição e do tabuleiro) borrava. Na média e na
 * alta já estão no máximo, e nada muda. Trocar o filtro manda a textura de novo pra placa (uns milissegundos cada, pra
 * umas vinte). Devolve o que desfaz. */
function filtroNoMaximo(renderer: THREE.WebGLRenderer, scene: THREE.Scene, pecas: THREE.Object3D): () => void {
  const maximo = renderer.capabilities.getMaxAnisotropy()
  const trocadas = new Map<THREE.Texture, number>()
  const olhar = (objeto: THREE.Object3D) => {
    if (objeto === pecas) return
    const materiais = (objeto as THREE.Mesh).material
    for (const material of Array.isArray(materiais) ? materiais : materiais ? [materiais] : []) {
      const mapa = (material as THREE.MeshStandardMaterial).map
      if (mapa?.image && mapa.anisotropy < maximo && !trocadas.has(mapa)) trocadas.set(mapa, mapa.anisotropy)
    }
    for (const filho of objeto.children) olhar(filho)
  }
  olhar(scene)
  for (const mapa of trocadas.keys()) {
    mapa.anisotropy = maximo
    mapa.needsUpdate = true
  }
  return () => {
    for (const [mapa, anisotropia] of trocadas) {
      mapa.anisotropy = anisotropia
      mapa.needsUpdate = true
    }
  }
}

/**
 * Põe a câmera no rumo `de` (do alvo pra ela) a uma distância em que todos os `pontos` caibam na caixa da tela dada
 * (em coordenadas de -1 a 1), com o alvo acertado pra eles ficarem no meio dela. Umas voltas de conta bastam.
 */
function enquadrar(camera: THREE.PerspectiveCamera, de: THREE.Vector3, pontos: THREE.Vector3[], caixa: { x0: number; x1: number; y0: number; y1: number }, aspecto: number) {
  camera.aspect = aspecto
  camera.updateProjectionMatrix()
  const rumo = de.clone().normalize()
  const alvo = pontos.reduce((soma, p) => soma.add(p), new THREE.Vector3()).divideScalar(Math.max(1, pontos.length))
  let distancia = 6
  const p = new THREE.Vector3()
  for (let volta = 0; volta < 8; volta++) {
    camera.position.copy(alvo).addScaledVector(rumo, distancia)
    camera.lookAt(alvo)
    camera.updateMatrixWorld()
    let x0 = Infinity
    let x1 = -Infinity
    let y0 = Infinity
    let y1 = -Infinity
    for (const ponto of pontos) {
      p.copy(ponto).project(camera)
      x0 = Math.min(x0, p.x)
      x1 = Math.max(x1, p.x)
      y0 = Math.min(y0, p.y)
      y1 = Math.max(y1, p.y)
    }
    const escala = Math.max((x1 - x0) / (caixa.x1 - caixa.x0), (y1 - y0) / (caixa.y1 - caixa.y0))
    // o meio do que se vê vai pro meio da caixa: a meia altura da tela na distância do alvo, em unidades do mundo
    const meiaAltura = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * distancia
    const direita = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0)
    const cima = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1)
    alvo.addScaledVector(direita, (((x0 + x1) / 2 - (caixa.x0 + caixa.x1) / 2) * meiaAltura * aspecto))
    alvo.addScaledVector(cima, (((y0 + y1) / 2 - (caixa.y0 + caixa.y1) / 2) * meiaAltura))
    distancia *= THREE.MathUtils.clamp(escala, 0.5, 2)
  }
  camera.position.copy(alvo).addScaledVector(rumo, distancia)
  camera.lookAt(alvo)
  camera.updateMatrixWorld()
}

/** Do lado da câmera da partida: o lado de quem joga. */
function ladoDaCamera(cena: CenaDaFoto, corHumano: 'w' | 'b'): number {
  const z = cena.camera.getWorldPosition(new THREE.Vector3()).z
  return Math.abs(z) > 0.5 ? Math.sign(z) : corHumano === 'w' ? 1 : -1
}

const cantosDaCaixa = (caixa: THREE.Box3) =>
  [0, 1, 2, 3, 4, 5, 6, 7].map((i) => new THREE.Vector3(i & 1 ? caixa.max.x : caixa.min.x, i & 2 ? caixa.max.y : caixa.min.y, i & 4 ? caixa.max.z : caixa.min.z))

const noChao = (casa: string, y = 0) => {
  const { x, z } = squareToPos(casa)
  return new THREE.Vector3(x, y, z)
}

function ultimoLance(chess: Chess): Move | null {
  const lances = chess.history({ verbose: true })
  return lances[lances.length - 1] ?? null
}

function casaDoRei(chess: Chess, cor: 'w' | 'b'): Square | null {
  for (const linha of chess.board()) for (const casa of linha) if (casa?.type === 'k' && casa.color === cor) return casa.square
  return null
}

// --- 1. o tabuleiro -------------------------------------------------------------------------------------------------

/** As marcas do lance no tabuleiro, em 3D (as peças ficam na frente delas): a casa de onde saiu, a de chegada, a seta e,
 * no mate, o rei em vermelho. */
function marcasDoLance(chess: Chess, vencedor: 'w' | 'b' | null): { grupo: THREE.Group; descartar: () => void } {
  const grupo = new THREE.Group()
  const geometrias: THREE.BufferGeometry[] = []
  const materiais: THREE.Material[] = []
  const material = (cor: number, opacidade: number) => {
    const m = new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: opacidade, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
    materiais.push(m)
    return m
  }
  const casa = (onde: string, cor: number, opacidade: number) => {
    const geo = new THREE.PlaneGeometry(0.96, 0.96).rotateX(-Math.PI / 2)
    geometrias.push(geo)
    const malha = new THREE.Mesh(geo, material(cor, opacidade))
    malha.position.copy(noChao(onde, 0.012))
    malha.renderOrder = 2
    grupo.add(malha)
  }
  const lance = ultimoLance(chess)
  if (lance) {
    casa(lance.from, 0xf2c94c, 0.35)
    casa(lance.to, 0xf2c94c, 0.55)
    // a seta: a haste e a ponta, achatadas no chão, de uma casa à outra
    const de = noChao(lance.from, 0.02)
    const ate = noChao(lance.to, 0.02)
    const comprimento = de.distanceTo(ate)
    if (comprimento > 0.5) {
      const forma = new THREE.Shape()
      const haste = 0.09
      const ponta = 0.3
      const larguraDaPonta = 0.26
      forma.moveTo(0.25, -haste)
      forma.lineTo(comprimento - ponta, -haste)
      forma.lineTo(comprimento - ponta, -larguraDaPonta)
      forma.lineTo(comprimento - 0.08, 0)
      forma.lineTo(comprimento - ponta, larguraDaPonta)
      forma.lineTo(comprimento - ponta, haste)
      forma.lineTo(0.25, haste)
      const geo = new THREE.ShapeGeometry(forma).rotateX(-Math.PI / 2)
      geometrias.push(geo)
      const seta = new THREE.Mesh(geo, material(0xd4a017, 0.85))
      seta.position.copy(de)
      seta.rotation.y = -Math.atan2(ate.z - de.z, ate.x - de.x)
      seta.renderOrder = 3
      grupo.add(seta)
    }
  }
  if (chess.isCheckmate() && vencedor) {
    const rei = casaDoRei(chess, vencedor === 'w' ? 'b' : 'w')
    if (rei) casa(rei, 0xe53935, 0.6)
  }
  return {
    grupo,
    descartar() {
      grupo.removeFromParent()
      geometrias.forEach((g) => g.dispose())
      materiais.forEach((m) => m.dispose())
    },
  }
}

function fotoDoTabuleiro(cena: CenaDaFoto, fim: FimParaFoto): HTMLCanvasElement | null {
  const lado = ladoDaCamera(cena, fim.corHumano)
  const camera = new THREE.PerspectiveCamera(36, LARGURA_DA_FOTO / ALTURA_DA_FOTO, 0.1, 100)
  // o tabuleiro inteiro (com a moldura) e o alto das peças, do lado de quem joga, bem de cima: dá pra ler a posição
  const cantos = [-4.4, 4.4].flatMap((x) => [-4.4, 4.4].map((z) => new THREE.Vector3(x, 0, z)))
  cantos.push(new THREE.Vector3(0, 0.9, -4 * lado))
  enquadrar(camera, new THREE.Vector3(0, 1.75, 1 * lado), cantos, { x0: -0.97, x1: 0.97, y0: -0.5, y1: 0.97 }, LARGURA_DA_FOTO / ALTURA_DA_FOTO)
  const marcas = marcasDoLance(fim.chess, fim.vencedor)
  const canvas = desenhar3D(cena, camera, LARGURA_DA_FOTO, ALTURA_DA_FOTO, {
    preparar: () => {
      cena.scene.add(marcas.grupo)
      return () => marcas.descartar()
    },
    // a sombra só no tabuleiro com a moldura e as peças de pé (a mesa em volta não aparece)
    sombraEm: { pontos: cantosDaCaixa(new THREE.Box3(new THREE.Vector3(-4.8, 0, -4.8), new THREE.Vector3(4.8, 1.8, 4.8))), folga: 0.2 },
  })
  if (!canvas) return null
  legenda(canvas, fim.textos.titulo, fim.textos.detalhe, lanceEmPalavras(fim), fim)
  return canvas
}

/** O último lance em palavras, ou '' sem lance. */
function lanceEmPalavras(fim: FimParaFoto): string {
  const lance = ultimoLance(fim.chess)
  return lance ? fim.textos.descreverLance(lance, fim.chess.history().length) : ''
}

// --- 2. a rendição --------------------------------------------------------------------------------------------------

const VALOR: Record<string, number> = { q: 9, r: 5, b: 3.2, n: 3, p: 1 }

/** Quem ameaça o rei: a peça do último lance, se foi de quem venceu (no mate, quem deu o mate); senão a mais forte dele
 * que está mais perto do rei. Null se só sobrou o rei. */
function quemAmeaca(chess: Chess, vencedor: 'w' | 'b', rei: Square): { casa: Square; tipo: string } | null {
  const lance = ultimoLance(chess)
  if (lance && lance.color === vencedor) {
    const peca = chess.get(lance.to)
    if (peca && peca.type !== 'k') return { casa: lance.to, tipo: peca.type }
  }
  const doRei = noChao(rei)
  let melhor: { casa: Square; tipo: string; nota: number } | null = null
  for (const linha of chess.board()) {
    for (const casa of linha) {
      if (!casa || casa.color !== vencedor || casa.type === 'k') continue
      const nota = VALOR[casa.type] * 10 - noChao(casa.square).distanceTo(doRei)
      if (!melhor || nota > melhor.nota) melhor = { casa: casa.square, tipo: casa.type, nota }
    }
  }
  return melhor
}

function fotoDaRendicao(cena: CenaDaFoto, fim: FimParaFoto): HTMLCanvasElement | null {
  const { chess, vencedor } = fim
  if (!vencedor) return null
  const perdedor = vencedor === 'w' ? 'b' : 'w'
  const casaDoReiVencido = casaDoRei(chess, perdedor)
  if (!casaDoReiVencido) return null
  const atacante = quemAmeaca(chess, vencedor, casaDoReiVencido)
  if (!atacante) return null
  const escolhasDoAtacante = fim.escolhas(vencedor)[atacante.tipo] ?? {}
  const copiaDoAtacante = pecaDaFoto(atacante.tipo, vencedor, escolhasDoAtacante)
  const copiaDoRei = pecaDaFoto('k', perdedor, fim.escolhas(perdedor).k ?? {})
  if (!copiaDoAtacante || !copiaDoRei) {
    if (copiaDoAtacante) soltarPeca(copiaDoAtacante)
    if (copiaDoRei) soltarPeca(copiaDoRei)
    return null
  }
  const ondeORei = noChao(casaDoReiVencido)
  const rumo = ondeORei.clone().sub(noChao(atacante.casa))
  // do rei pro meio do tabuleiro, se as casas coincidem (não deveria)
  if (rumo.lengthSq() < 0.01) rumo.copy(ondeORei).negate()
  const rendicao = posarRendicao(copiaDoAtacante, copiaDoRei, armaDaFoto(atacante.tipo, escolhasDoAtacante.arma, vencedor), ondeORei, rumo)
  try {
    const camera = cameraDaRendicao(rendicao, cena.camera.getWorldPosition(new THREE.Vector3()).sub(ondeORei))
    const canvas = desenhar3D(cena, camera, LARGURA_DA_FOTO, ALTURA_DA_FOTO, {
      preparar: () => {
        const pecasVisiveis = cena.pecas.visible
        cena.pecas.visible = false
        cena.scene.add(rendicao.grupo)
        return () => {
          cena.pecas.visible = pecasVisiveis
          rendicao.grupo.removeFromParent()
        }
      },
      // a folga cobre o que os pontos não marcam: a capa, o cavalo de lado, a mão erguida
      sombraEm: { pontos: rendicao.pontos, folga: 0.5 },
      manchasEm: [copiaDoAtacante, copiaDoRei],
    })
    if (!canvas) return null
    legenda(canvas, fim.textos.titulo, fim.textos.detalhe, '', fim)
    return canvas
  } finally {
    rendicao.descartar()
  }
}

/** A caixa da tela em que as peças da rendição cabem: embaixo fica a legenda. */
const CAIXA_DA_RENDICAO = { x0: -0.88, x1: 0.88, y0: -0.46, y1: 0.88 }
/** Os rumos da câmera da rendição, na ordem em que se tenta: quanto ela vai pra frente do rei (pro lado de quem ameaça,
 * de onde se vê o rosto dele), de lado a lado; e de que lado (o da câmera da partida primeiro). */
const A_FRENTE_DO_REI = [0.42, 0.2, 0, -0.2]

/**
 * A câmera da rendição: de lado, com a lente fechada e de longe (24°; com 32°, de perto, a arma perto da câmera ficava
 * enorme), as duas peças e a arma inteiras na caixa, pelos vértices de verdade (antes, pelos pés, as cabeças e a ponta
 * da arma: a capa, o cavalo e a cabeça da marreta saíam cortados). Entre os rumos de `A_FRENTE_DO_REI`, nos dois lados,
 * fica o primeiro em que nada de quem ameaça passa na frente da cabeça do rei (visto pelo usuário, 2/1/2027: a cabeça
 * da marreta, em pé na frente do pescoço, tampava o rosto dele); se nenhum, o que tampa menos. `daCamera`: do rei pra
 * câmera da partida.
 */
export function cameraDaRendicao(rendicao: Rendicao, daCamera: THREE.Vector3): THREE.PerspectiveCamera {
  const aspecto = LARGURA_DA_FOTO / ALTURA_DA_FOTO
  const camera = new THREE.PerspectiveCamera(24, aspecto, 0.05, 80)
  rendicao.grupo.updateMatrixWorld(true)
  const daAmeaca = amostrasDe([rendicao.atacante, ...(rendicao.arma ? [rendicao.arma] : [])], 2500)
  const pontos = [...amostrasDe([rendicao.rei], 1500), ...daAmeaca]
  if (pontos.length < 3) pontos.push(...rendicao.pontos)
  // a cabeça do rei (a esfera, 0,039 acima do osso, de raio 0,07 no tamanho do modelo); a ponta da arma encosta no
  // pescoço de propósito e não conta como tampar
  const escala = rendicao.rei.scale.y
  const osso = ossoRPG(rendicao.rei, 'Head')
  const cabeca = osso ? osso.getWorldPosition(new THREE.Vector3()).addScaledVector(CIMA, 0.039 * escala) : null
  const tampam = daAmeaca.filter((p) => p.distanceTo(rendicao.ameaca) > 0.05 * escala)
  const deLado = new THREE.Vector3().crossVectors(CIMA, rendicao.rumo).normalize()
  if (deLado.dot(daCamera) < 0) deLado.negate()
  let melhor: { folga: number; de: THREE.Vector3 } | null = null
  for (const lado of [1, -1]) {
    for (const aFrente of A_FRENTE_DO_REI) {
      const de = deLado.clone().multiplyScalar(0.9 * lado).addScaledVector(rendicao.rumo, -aFrente).addScaledVector(CIMA, 0.32)
      enquadrar(camera, de, pontos, CAIXA_DA_RENDICAO, aspecto)
      if (!cabeca) return camera
      const folga = folgaDaCabeca(camera, cabeca, 0.07 * escala, tampam)
      if (folga >= 1) return camera
      if (!melhor || folga > melhor.folga) melhor = { folga, de }
    }
  }
  if (melhor) enquadrar(camera, melhor.de, pontos, CAIXA_DA_RENDICAO, aspecto)
  return camera
}

/** Quanto o que está na frente da cabeça (mais perto da câmera) fica longe do meio dela na tela, em raios da cabeça:
 * 1 ou mais, nada a tampa. */
function folgaDaCabeca(camera: THREE.PerspectiveCamera, cabeca: THREE.Vector3, raio: number, pontos: THREE.Vector3[]): number {
  const olho = camera.position
  const ateACabeca = cabeca.distanceTo(olho)
  const meio = cabeca.clone().project(camera)
  // o raio na tela, em metades da altura (a unidade do y da projeção)
  const naTela = raio / ateACabeca / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
  const p = new THREE.Vector3()
  let menor = Infinity
  for (const ponto of pontos) {
    if (ponto.distanceTo(olho) >= ateACabeca) continue
    p.copy(ponto).project(camera)
    menor = Math.min(menor, Math.hypot((p.x - meio.x) * camera.aspect, p.y - meio.y) / naTela)
  }
  return menor
}

/** Uns milhares de vértices de verdade (na pose, com a pele) do que está à vista nos objetos, no mundo. */
function amostrasDe(objetos: THREE.Object3D[], maximo: number): THREE.Vector3[] {
  const malhas: THREE.Mesh[] = []
  let total = 0
  for (const objeto of objetos) {
    objeto.traverseVisible((filho) => {
      const malha = filho as THREE.Mesh
      const posicoes = malha.isMesh && !(malha as THREE.InstancedMesh).isInstancedMesh ? malha.geometry?.attributes.position : undefined
      if (!posicoes) return
      malhas.push(malha)
      total += posicoes.count
    })
  }
  const passo = Math.max(1, Math.ceil(total / maximo))
  const pontos: THREE.Vector3[] = []
  for (const malha of malhas) {
    const quantos = malha.geometry.attributes.position.count
    for (let i = 0; i < quantos; i += passo) pontos.push(malha.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(malha.matrixWorld))
  }
  return pontos
}

// --- 3. o cartão ----------------------------------------------------------------------------------------------------

/** A peça de quem venceu comemorando, de baixo, no fundo escuro: o herói do cartão. No empate, o rei de quem joga. */
function retratoDoHeroi(cena: CenaDaFoto, fim: FimParaFoto, largura: number, altura: number): HTMLCanvasElement | null {
  const { chess, vencedor } = fim
  const cor = vencedor ?? fim.corHumano
  const reiVencido = vencedor ? casaDoRei(chess, vencedor === 'w' ? 'b' : 'w') : null
  const heroi = (vencedor && reiVencido && quemAmeaca(chess, vencedor, reiVencido)) || { casa: casaDoRei(chess, cor) ?? 'e1', tipo: 'k' }
  const escolhas = fim.escolhas(cor)[heroi.tipo] ?? {}
  const copia = pecaDaFoto(heroi.tipo, cor, escolhas, { comArma: true })
  if (!copia) return null
  try {
    const lado = ladoDaCamera(cena, fim.corHumano)
    const onde = new THREE.Vector3(0, 0, 0.5 * lado)
    copia.position.copy(onde)
    copia.rotation.set(0, lado > 0 ? 0.35 : Math.PI + 0.35, 0)
    const grupo = new THREE.Group()
    grupo.add(copia)
    naPose(copia, vencedor ? 'Comemorar' : 'Parado', vencedor ? 0.54 : 0.5)
    for (let i = 0; i < 40; i++) atualizarCapas([copia], 1 / 60, i * 16.7)
    // a caixa na pose de agora (os braços erguidos), vértice a vértice
    const caixa = new THREE.Box3().setFromObject(copia, true)
    const pontos = [caixa.min, caixa.max, new THREE.Vector3(caixa.min.x, caixa.max.y, caixa.max.z), new THREE.Vector3(caixa.max.x, caixa.min.y, caixa.min.z)].map((p) => p.clone())
    const camera = new THREE.PerspectiveCamera(30, largura / altura, 0.05, 60)
    // de baixo, quase rente ao tabuleiro: a peça fica grande contra o fundo escuro
    enquadrar(camera, new THREE.Vector3(0.2, -0.02, lado), pontos, { x0: -0.6, x1: 0.6, y0: -0.92, y1: 0.86 }, largura / altura)
    return desenhar3D(cena, camera, largura, altura, {
      preparar: () => {
        const { scene } = cena
        const fundo = scene.background
        const neblina = scene.fog
        const pecasVisiveis = cena.pecas.visible
        cena.pecas.visible = false
        scene.background = new THREE.Color(0x2a1a0e)
        scene.fog = new THREE.Fog(0x2a1a0e, 4, 16)
        scene.add(grupo)
        return () => {
          scene.background = fundo
          scene.fog = neblina
          cena.pecas.visible = pecasVisiveis
          grupo.removeFromParent()
        }
      },
      sombraEm: { pontos: cantosDaCaixa(caixa), folga: 0.25 },
      manchasEm: [copia],
    })
  } finally {
    soltarPeca(copia)
  }
}

async function cartaoDaPartida(cena: CenaDaFoto, fim: FimParaFoto): Promise<HTMLCanvasElement | null> {
  const L = LARGURA_DA_FOTO
  const A = ALTURA_DA_FOTO
  const canvas = document.createElement('canvas')
  canvas.width = L * NITIDEZ
  canvas.height = A * NITIDEZ
  const c = canvas.getContext('2d')
  if (!c) return null
  // tudo em pontos; o desfoque da sombra não segue a escala, e vai vezes NITIDEZ
  c.scale(NITIDEZ, NITIDEZ)
  c.imageSmoothingEnabled = true
  c.imageSmoothingQuality = 'high'
  await document.fonts?.ready
  // o fundo: o marrom escuro do jogo, mais claro em cima, com riscos dourados bem fracos
  const fundo = c.createRadialGradient(L / 2, A * 0.3, 40, L / 2, A * 0.45, A * 0.8)
  fundo.addColorStop(0, '#3d2816')
  fundo.addColorStop(1, '#100a05')
  c.fillStyle = fundo
  c.fillRect(0, 0, L, A)
  c.save()
  c.globalAlpha = 0.05
  c.strokeStyle = OURO
  c.lineWidth = 1
  for (let x = -A; x < L; x += 18) {
    c.beginPath()
    c.moveTo(x, 0)
    c.lineTo(x + A, A)
    c.stroke()
  }
  c.restore()
  // a moldura dupla
  c.strokeStyle = '#c9a24a'
  c.lineWidth = 2
  c.strokeRect(12, 12, L - 24, A - 24)
  c.globalAlpha = 0.45
  c.strokeRect(19, 19, L - 38, A - 38)
  c.globalAlpha = 1

  // o nome do jogo, com o enfeite embaixo
  c.textAlign = 'center'
  c.textBaseline = 'alphabetic'
  c.fillStyle = OURO_FORTE
  c.font = '800 30px Sora, system-ui, sans-serif'
  c.fillText(fim.textos.jogo, L / 2, 62)
  enfeite(c, L / 2, 78, 120)

  // embaixo da janela vêm a situação e o último lance em palavras, até duas linhas cada; com mais de duas no todo, a
  // janela encolhe pra elas caberem
  c.font = FONTE_DA_SITUACAO
  const situacao = linhasQueCabem(c, fim.textos.detalhe, L - 90).slice(0, 2)
  c.font = FONTE_DO_LANCE
  const lance = linhasQueCabem(c, lanceEmPalavras(fim), L - 90).slice(0, 2)

  // o herói, numa janela de cantos redondos
  const janela = { x: 38, y: 96, l: L - 76, a: 282 - 20 * Math.max(0, situacao.length + lance.length - 2) }
  const retrato = retratoDoHeroi(cena, fim, janela.l, janela.a)
  c.save()
  cantosRedondos(c, janela.x, janela.y, janela.l, janela.a, 18)
  c.clip()
  if (retrato) c.drawImage(retrato, janela.x, janela.y, janela.l, janela.a)
  else {
    c.fillStyle = '#2a1a0e'
    c.fillRect(janela.x, janela.y, janela.l, janela.a)
  }
  // uma sombra por dentro embaixo, pro título em cima dela se ler
  const sombra = c.createLinearGradient(0, janela.y + janela.a * 0.6, 0, janela.y + janela.a)
  sombra.addColorStop(0, 'rgba(16,10,5,0)')
  sombra.addColorStop(1, 'rgba(16,10,5,0.75)')
  c.fillStyle = sombra
  c.fillRect(janela.x, janela.y, janela.l, janela.a)
  c.restore()
  c.strokeStyle = OURO
  c.lineWidth = 2
  cantosRedondos(c, janela.x, janela.y, janela.l, janela.a, 18)
  c.stroke()

  // o resultado, em cima da beira de baixo da janela
  c.fillStyle = fim.vencedor && fim.vencedor === fim.corHumano ? OURO_FORTE : CREME
  c.font = '800 50px Sora, system-ui, sans-serif'
  c.shadowColor = 'rgba(0,0,0,0.8)'
  c.shadowBlur = 14 * NITIDEZ
  c.fillText(fim.textos.titulo, L / 2, janela.y + janela.a - 18)
  c.shadowBlur = 0
  // a situação e, embaixo, o último lance
  const embaixo = janela.y + janela.a + 30
  c.fillStyle = CREME
  c.font = FONTE_DA_SITUACAO
  situacao.forEach((linha, i) => c.fillText(linha, L / 2, embaixo + i * 22))
  c.fillStyle = OURO
  c.font = FONTE_DO_LANCE
  lance.forEach((linha, i) => c.fillText(linha, L / 2, embaixo + situacao.length * 22 + 2 + i * 18))

  // embaixo: o tabuleiro em miniatura, com o último lance, e os números da partida: os lances de quem joga e os da
  // partida inteira, separados, e quantas peças cada lado capturou
  const lado = 136
  const mini = { x: 56, y: 480 }
  tabuleiroEmMiniatura(c, fim, mini.x, mini.y, lado)
  const lances = fim.chess.history({ verbose: true })
  const meus = lances.filter((l) => l.color === fim.corHumano)
  const minhasCapturas = meus.filter((l) => l.captured).length
  const capturas = lances.filter((l) => l.captured).length
  const dados: [string, string][] = [
    [fim.textos.seusLances, String(meus.length)],
    [fim.textos.lancesNaPartida, String(lances.length)],
    [fim.textos.pecasCapturadas, fim.textos.placarDeCapturas(minhasCapturas, capturas - minhasCapturas)],
    [fim.textos.contra, fim.textos.adversario],
  ]
  c.textAlign = 'left'
  const xDosDados = mini.x + lado + 28
  dados.forEach(([rotulo, valor], i) => {
    const y = mini.y + 10 + i * 35
    c.fillStyle = '#c9b48a'
    c.font = '600 12px Inter, system-ui, sans-serif'
    c.fillText(cortar(c, rotulo, L - xDosDados - 36), xDosDados, y)
    c.fillStyle = CREME
    c.font = '700 18px Sora, system-ui, sans-serif'
    c.fillText(cortar(c, valor, L - xDosDados - 36), xDosDados, y + 20)
  })

  // o convite, embaixo de tudo
  c.textAlign = 'center'
  c.fillStyle = OURO
  c.font = '600 15px Inter, system-ui, sans-serif'
  c.fillText(`${fim.textos.jogue} · ${fim.textos.endereco}`, L / 2, A - 34)
  return canvas
}

const FONTE_DA_SITUACAO = '500 17px Inter, system-ui, sans-serif'
const FONTE_DO_LANCE = '600 14px Inter, system-ui, sans-serif'

function tabuleiroEmMiniatura(c: CanvasRenderingContext2D, fim: FimParaFoto, x: number, y: number, lado: number) {
  const casa = lado / 8
  const deBaixo = fim.corHumano
  const lance = ultimoLance(fim.chess)
  const reiVencido = fim.chess.isCheckmate() && fim.vencedor ? casaDoRei(fim.chess, fim.vencedor === 'w' ? 'b' : 'w') : null
  c.save()
  c.fillStyle = '#c9a24a'
  c.fillRect(x - 4, y - 4, lado + 8, lado + 8)
  const tabuleiro = fim.chess.board()
  for (let linha = 0; linha < 8; linha++) {
    for (let coluna = 0; coluna < 8; coluna++) {
      // na tela, de cima pra baixo; as brancas embaixo pra quem joga de brancas
      const fileira = deBaixo === 'w' ? linha : 7 - linha
      const col = deBaixo === 'w' ? coluna : 7 - coluna
      const nome = `${'abcdefgh'[col]}${8 - fileira}`
      const px = x + coluna * casa
      const py = y + linha * casa
      c.fillStyle = (col + fileira) % 2 === 0 ? '#ecd9b0' : '#9a6b3f'
      c.fillRect(px, py, casa, casa)
      if (lance && (nome === lance.from || nome === lance.to)) {
        c.fillStyle = nome === lance.to ? 'rgba(242,201,76,0.7)' : 'rgba(242,201,76,0.45)'
        c.fillRect(px, py, casa, casa)
      }
      if (nome === reiVencido) {
        c.fillStyle = 'rgba(229,57,53,0.7)'
        c.fillRect(px, py, casa, casa)
      }
      const peca = tabuleiro[fileira][col]
      if (peca) desenharPeca(c, peca.type as TipoDePeca, peca.color, px, py, casa)
    }
  }
  c.restore()
}

/** O desenho da peça do registro de lances (IconeDaPeca), no canvas. */
function desenharPeca(c: CanvasRenderingContext2D, tipo: TipoDePeca, cor: 'w' | 'b', x: number, y: number, tamanho: number) {
  const forma = FORMAS[tipo]
  const { cheio, contorno } = CORES_DA_PECA[cor]
  c.save()
  c.translate(x, y)
  c.scale(tamanho / 24, tamanho / 24)
  c.fillStyle = cheio
  c.strokeStyle = contorno
  c.lineWidth = 1.2
  c.lineJoin = 'round'
  for (const parte of forma.cheios) {
    const caminho = new Path2D()
    if ('d' in parte) caminho.addPath(new Path2D(parte.d))
    else if ('r' in parte) caminho.arc(parte.cx, parte.cy, parte.r, 0, Math.PI * 2)
    // o roundRect não existe nos navegadores mais velhos
    else if (typeof caminho.roundRect === 'function') caminho.roundRect(parte.x, parte.y, parte.w, parte.h, parte.rx)
    else caminho.rect(parte.x, parte.y, parte.w, parte.h)
    c.fill(caminho)
    c.stroke(caminho)
  }
  c.lineWidth = 1.1
  c.lineCap = 'round'
  for (const d of forma.tracos ?? []) c.stroke(new Path2D(d))
  c.fillStyle = contorno
  for (const p of forma.pontos ?? []) {
    c.beginPath()
    c.arc(p.cx, p.cy, p.r, 0, Math.PI * 2)
    c.fill()
  }
  c.restore()
}

// --- a legenda e os enfeites ----------------------------------------------------------------------------------------

/** A faixa escura embaixo das fotos 3D: o resultado, o que aconteceu, o lance e o nome do jogo. */
function legenda(canvas: HTMLCanvasElement, titulo: string, detalhe: string, lance: string, fim: FimParaFoto) {
  const c = canvas.getContext('2d')
  if (!c) return
  // em pontos, como o cartão
  const L = canvas.width / NITIDEZ
  const A = canvas.height / NITIDEZ
  c.save()
  c.setTransform(NITIDEZ, 0, 0, NITIDEZ, 0, 0)
  const faixa = c.createLinearGradient(0, A * 0.66, 0, A)
  faixa.addColorStop(0, 'rgba(28,18,10,0)')
  faixa.addColorStop(0.35, 'rgba(28,18,10,0.82)')
  faixa.addColorStop(1, 'rgba(16,10,5,0.96)')
  c.fillStyle = faixa
  c.fillRect(0, A * 0.66, L, A * 0.34)
  // com o lance (a frase inteira, numa linha própria), o resto sobe
  const acima = lance ? 14 : 0
  c.textAlign = 'left'
  c.textBaseline = 'alphabetic'
  c.fillStyle = fim.vencedor && fim.vencedor === fim.corHumano ? OURO_FORTE : CREME
  c.font = '800 42px Sora, system-ui, sans-serif'
  c.shadowColor = 'rgba(0,0,0,0.7)'
  c.shadowBlur = 10 * NITIDEZ
  c.fillText(titulo, 28, A - 96 - acima)
  c.shadowBlur = 0
  c.fillStyle = CREME
  c.font = '500 17px Inter, system-ui, sans-serif'
  c.fillText(cortar(c, detalhe, L - 56), 28, A - 66 - acima)
  if (lance) {
    // numa linha só: o lance comprido (a captura com a promoção) vai com a letra menor
    c.fillStyle = OURO
    c.fillText(encolherPraCaber(c, lance, L - 56, (px) => `600 ${px}px Inter, system-ui, sans-serif`, 15, 12), 28, A - 44)
  }
  c.fillStyle = OURO
  c.textAlign = 'right'
  c.font = `700 ${lance ? 13 : 15}px Sora, system-ui, sans-serif`
  c.fillText(fim.textos.jogo, L - 28, lance ? A - 20 : A - 32)
  c.strokeStyle = 'rgba(230,198,117,0.55)'
  c.lineWidth = 1.5
  c.strokeRect(10, 10, L - 20, A - 20)
  c.restore()
}

function enfeite(c: CanvasRenderingContext2D, x: number, y: number, largura: number) {
  c.save()
  c.strokeStyle = OURO
  c.fillStyle = OURO
  c.lineWidth = 1.5
  c.beginPath()
  c.moveTo(x - largura / 2, y)
  c.lineTo(x - 10, y)
  c.moveTo(x + 10, y)
  c.lineTo(x + largura / 2, y)
  c.stroke()
  c.beginPath()
  c.moveTo(x, y - 5)
  c.lineTo(x + 5, y)
  c.lineTo(x, y + 5)
  c.lineTo(x - 5, y)
  c.closePath()
  c.fill()
  c.restore()
}

function cantosRedondos(c: CanvasRenderingContext2D, x: number, y: number, l: number, a: number, r: number) {
  c.beginPath()
  c.moveTo(x + r, y)
  c.arcTo(x + l, y, x + l, y + a, r)
  c.arcTo(x + l, y + a, x, y + a, r)
  c.arcTo(x, y + a, x, y, r)
  c.arcTo(x, y, x + l, y, r)
  c.closePath()
}

/** O texto cortado com reticências pra caber na largura. */
function cortar(c: CanvasRenderingContext2D, texto: string, largura: number): string {
  if (c.measureText(texto).width <= largura) return texto
  let fim = texto.length
  while (fim > 1 && c.measureText(`${texto.slice(0, fim)}…`).width > largura) fim--
  return `${texto.slice(0, fim)}…`
}

/** Põe a fonte do maior tamanho, de `maior` a `menor`, em que o texto cabe na largura; nem no menor, ele vai cortado. */
function encolherPraCaber(c: CanvasRenderingContext2D, texto: string, largura: number, fonte: (px: number) => string, maior: number, menor: number): string {
  for (let px = maior; px > menor; px--) {
    c.font = fonte(px)
    if (c.measureText(texto).width <= largura) return texto
  }
  c.font = fonte(menor)
  return cortar(c, texto, largura)
}

/** O texto quebrado em linhas que cabem na largura. */
function linhasQueCabem(c: CanvasRenderingContext2D, texto: string, largura: number): string[] {
  const linhas: string[] = []
  let linha = ''
  for (const palavra of texto.split(/\s+/)) {
    const com = linha ? `${linha} ${palavra}` : palavra
    if (linha && c.measureText(com).width > largura) {
      linhas.push(linha)
      linha = palavra
    } else linha = com
  }
  if (linha) linhas.push(linha)
  return linhas
}
