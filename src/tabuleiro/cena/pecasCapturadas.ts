import * as THREE from 'three'
import type { Chess } from 'chess.js'
import { ladoDaCamera } from '../casas'
import { moverLivro } from '../pecas/livroFlutuante'

// As peças capturadas na mesa (pedido do usuário, 18/12). As peças de verdade, menores e paradas, em fila na mesa atrás
// da última fileira de quem capturou, e o +N do material ao lado das de quem está na frente. Com o celular em pé, a
// câmera se afasta pra caber a largura e sobra mesa na frente e atrás do tabuleiro: as filas ficam ali. Deitado, só
// sobra dos lados: cada um guarda as capturas à direita de quem joga, na metade de lá do tabuleiro. A peça nova sobe da
// mesa, a que sai (o Desfazer, outra partida) afunda nela, e as outras deslizam pro lugar novo.

const MESA = -0.36
/** O tamanho, perto do das peças do tabuleiro. */
const ESCALA = 0.7
/** As peças do tabuleiro ficam 0,05 acima das casas; na mesa, o mesmo na escala delas. */
const DE_PE = MESA + 0.05 * ESCALA
/** Quanto fica embaixo da mesa antes de subir (e depois de afundar). */
const FUNDO = 0.8
/** A ordem na fila: as mais valiosas primeiro, e os peões numa fila própria, atrás. */
const ORDEM = 'qrbnp'
export const VALOR_DA_PECA: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9 }
const POR_FILA = 8
/** Entre uma peça e a do lado, na fila. */
const PASSO = 0.46
/** Entre uma fila e a de trás. */
const ENTRE_FILAS = 0.55
/** Em pé: a primeira fila, a meio palmo da borda do tabuleiro (que vai até 4,7). */
const PRIMEIRA_FILA = 5.2
/** Deitado: a primeira coluna, do lado, e o meio delas, puxado pra metade de lá (a de cá sai da tela). */
const PRIMEIRA_COLUNA = 5.15
const MEIO_DA_COLUNA = 1.6
/** Mais larga que isto (largura por altura), a tela é deitada. */
const DEITADA_DESDE = 0.95
const SOBE_MS = 520
const AFUNDA_MS = 420
const DESLIZA_MS = 380

interface Lugar { x: number; z: number }

/** O que anda de um lugar pro outro (a peça ou o +N). */
interface Movel {
  de: Lugar
  para: Lugar
  desde: number
}

interface Capturada extends Movel {
  tipo: string
  cor: 'w' | 'b'
  peca: THREE.Group
  assinatura: string
  sobe: number | null
  afunda: number | null
}

export interface PecasCapturadas {
  /** Depois de cada mudança no tabuleiro: as capturas da partida (`animar`: subindo, afundando e deslizando; senão, na
   * hora). `mostrar` falso tira todas (a prévia da Loja); `comMaterial` mostra o +N (não nas aulas, sem rei). */
  sincronizar: (chess: Chess, opcoes: { mostrar: boolean; animar: boolean; comMaterial: boolean }) => void
  /** A cada quadro. */
  quadro: (agora: number) => void
  /** Alguma subindo, afundando ou deslizando (o quadro fica no ritmo cheio). */
  animando: () => boolean
  /** As peças na mesa, pras sombras de contato. */
  pecas: THREE.Object3D[]
  descartar: () => void
}

const suave = (t: number) => t * t * (3 - 2 * t)
const saindo = (t: number) => 1 - (1 - t) ** 3

/** As peças capturadas de cada cor, na ordem da fila. */
export function capturadasNaPartida(chess: Chess): Record<'w' | 'b', string[]> {
  const capturadas: Record<'w' | 'b', string[]> = { w: [], b: [] }
  for (const lance of chess.history({ verbose: true })) {
    if (lance.captured) capturadas[lance.color === 'w' ? 'b' : 'w'].push(lance.captured)
  }
  for (const cor of ['w', 'b'] as const) capturadas[cor].sort((a, b) => ORDEM.indexOf(a) - ORDEM.indexOf(b))
  return capturadas
}

/** Quanto as brancas têm a mais no tabuleiro (negativo: as pretas), pelos valores de sempre: com a promoção, conta a
 * peça nova. */
export function materialAMais(chess: Chess): number {
  let saldo = 0
  for (const linha of chess.board()) {
    for (const casa of linha) {
      if (casa) saldo += (casa.color === 'w' ? 1 : -1) * (VALOR_DA_PECA[casa.type] ?? 0)
    }
  }
  return saldo
}

/**
 * Os lugares das peças capturadas de uma cor (já na ordem) e o do +N, logo depois da primeira fila. Ficam do lado de
 * quem capturou: as pretas capturadas, do lado das brancas (+z). `lado` é o da câmera (1: atrás das brancas), pra fila
 * se ler da esquerda pra direita de quem joga.
 */
export function arrumar(tipos: string[], cor: 'w' | 'b', deitada: boolean, lado: 1 | -1): { lugares: Lugar[]; rotulo: Lugar } {
  const deQuemCapturou = cor === 'b' ? 1 : -1
  const filas: string[][] = []
  const pecas = tipos.filter((t) => t !== 'p')
  const peoes = tipos.filter((t) => t === 'p')
  for (const grupo of [pecas, peoes]) {
    for (let i = 0; i < grupo.length; i += POR_FILA) filas.push(grupo.slice(i, i + POR_FILA))
  }
  /** A posição `k` da fila `i` (com `n` peças): em pé, ao longo de x; deitada, ao longo de z, a partir da metade de lá. */
  const lugarNa = (i: number, k: number, n: number): Lugar => {
    const ao = (k - (n - 1) / 2) * PASSO
    const fundo = deQuemCapturou * ((deitada ? PRIMEIRA_COLUNA : PRIMEIRA_FILA) + i * ENTRE_FILAS)
    // deitada, a primeira da coluna fica mais perto de quem joga
    return deitada ? { x: fundo, z: -lado * (MEIO_DA_COLUNA + ao) } : { x: lado * ao, z: fundo }
  }
  const lugares: Lugar[] = []
  filas.forEach((fila, i) => fila.forEach((_, k) => lugares.push(lugarNa(i, k, fila.length))))
  const primeira = filas[0]?.length ?? 0
  const rotulo = primeira ? lugarNa(0, primeira + 0.15, primeira) : lugarNa(0, 0, 1)
  return { lugares, rotulo }
}

/** O desenho do +N, numa textura de canvas. */
function criarRotulo(): { sprite: THREE.Sprite; escrever: (texto: string) => void; descartar: () => void } {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 128
  const textura = new THREE.CanvasTexture(canvas)
  textura.colorSpace = THREE.SRGBColorSpace
  const material = new THREE.SpriteMaterial({ map: textura, transparent: true, depthWrite: false })
  const sprite = new THREE.Sprite(material)
  sprite.scale.set(0.9, 0.45, 1)
  sprite.renderOrder = 5
  sprite.name = 'material-a-mais'
  let escrito = ''
  return {
    sprite,
    escrever(texto) {
      if (texto === escrito) return
      escrito = texto
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.font = 'bold 84px system-ui, sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.lineJoin = 'round'
      ctx.lineWidth = 16
      ctx.strokeStyle = 'rgba(28, 18, 10, 0.9)'
      ctx.strokeText(texto, 128, 66)
      ctx.fillStyle = '#f2c94c'
      ctx.fillText(texto, 128, 66)
      textura.needsUpdate = true
    },
    descartar() {
      textura.dispose()
      material.dispose()
    },
  }
}

/** Tira a peça da cena e solta o que é só dela (as malhas juntadas e o mixer; os materiais são os de todas). */
function descartarPeca(peca: THREE.Object3D) {
  peca.removeFromParent()
  const mixer = peca.userData.mixer as THREE.AnimationMixer | undefined
  mixer?.stopAllAction()
  mixer?.uncacheRoot(peca)
  peca.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.name.startsWith('juntas:')) obj.geometry.dispose()
  })
}

export function criarPecasCapturadas(
  cena: THREE.Object3D,
  camera: THREE.PerspectiveCamera,
  montar: (tipo: string, cor: 'w' | 'b') => THREE.Group,
  /** Muda quando a peça desenhada mudaria (o modelo que chegou, a vestimenta): a da mesa é refeita. */
  assinaturaDe: (tipo: string, cor: 'w' | 'b') => string,
): PecasCapturadas {
  const grupo = new THREE.Group()
  grupo.name = 'pecas-capturadas'
  cena.add(grupo)
  const rotulo = criarRotulo()
  rotulo.sprite.visible = false
  grupo.add(rotulo.sprite)
  const movelDoRotulo: Movel & { cor: 'w' | 'b' | null } = { de: { x: 0, z: 0 }, para: { x: 0, z: 0 }, desde: 0, cor: null }
  let capturadas: Capturada[] = []
  const pecas: THREE.Object3D[] = []
  /** Como estava arrumado: muda com o formato da tela e o lado da câmera. */
  let arrumacao = { deitada: false, lado: 1 as 1 | -1 }
  let ultimo = { chess: null as Chess | null, comMaterial: false, mostrar: false }

  const deitadaAgora = () => camera.aspect >= DEITADA_DESDE

  function novaPeca(tipo: string, cor: 'w' | 'b', lugar: Lugar, agora: number, animar: boolean): Capturada {
    const peca = montar(tipo, cor)
    peca.scale.multiplyScalar(ESCALA)
    // de frente pra quem joga (a do cavalo geométrico foi desenhada de costas), uma pose do descanso, parada
    peca.rotation.set(0, (ladoDaCamera === 1 ? 0 : Math.PI) + (tipo === 'n' && !peca.userData.acoesRPG ? Math.PI : 0), 0)
    ;(peca.userData.mixer as THREE.AnimationMixer | undefined)?.update(0.4)
    moverLivro(peca, agora)
    peca.userData.naMesa = true
    peca.userData.pesNoChao = DE_PE
    peca.userData.chaoDaSombra = MESA
    peca.position.set(lugar.x, animar ? DE_PE - FUNDO : DE_PE, lugar.z)
    grupo.add(peca)
    return { tipo, cor, peca, assinatura: assinaturaDe(tipo, cor), de: lugar, para: lugar, desde: 0, sobe: animar ? agora : null, afunda: null }
  }

  /** Leva o que anda pro lugar novo (deslizando, ou na hora). */
  function levar(movel: Movel, para: Lugar, agora: number, animar: boolean) {
    if (Math.abs(movel.para.x - para.x) < 1e-4 && Math.abs(movel.para.z - para.z) < 1e-4) return
    movel.de = animar ? lugarAgora(movel, agora) : para
    movel.para = para
    movel.desde = agora
  }

  function lugarAgora(movel: Movel, agora: number): Lugar {
    const t = suave(Math.min(1, Math.max(0, (agora - movel.desde) / DESLIZA_MS)))
    return { x: movel.de.x + (movel.para.x - movel.de.x) * t, z: movel.de.z + (movel.para.z - movel.de.z) * t }
  }

  function arrumarTudo(chess: Chess | null, { mostrar, animar, comMaterial }: { mostrar: boolean; animar: boolean; comMaterial: boolean }) {
    const agora = performance.now()
    const deitada = deitadaAgora()
    const lado = ladoDaCamera
    arrumacao = { deitada, lado }
    const desejadas = mostrar && chess ? capturadasNaPartida(chess) : { w: [], b: [] }
    const ficam: Capturada[] = []
    const rotulos: Partial<Record<'w' | 'b', Lugar>> = {}
    for (const cor of ['w', 'b'] as const) {
      const { lugares, rotulo: lugarDoRotulo } = arrumar(desejadas[cor], cor, deitada, lado)
      rotulos[cor] = lugarDoRotulo
      // cada tipo pega as da mesa daquele tipo, na ordem: as que sobram afundam, as que faltam sobem
      const naMesa = capturadas.filter((c) => c.cor === cor && c.afunda === null)
      desejadas[cor].forEach((tipo, i) => {
        const lugar = lugares[i]
        const indice = naMesa.findIndex((c) => c.tipo === tipo)
        let capturada = indice >= 0 ? naMesa.splice(indice, 1)[0] : null
        if (capturada && capturada.assinatura !== assinaturaDe(tipo, cor)) {
          // o modelo chegou ou a vestimenta mudou: a de agora, no lugar dela, sem subir
          const onde = lugarAgora(capturada, agora)
          descartarPeca(capturada.peca)
          const refeita = novaPeca(tipo, cor, onde, agora, false)
          refeita.peca.position.y = capturada.peca.position.y
          refeita.sobe = capturada.sobe
          capturada = refeita
        }
        if (!capturada) capturada = novaPeca(tipo, cor, lugar, agora, animar)
        else levar(capturada, lugar, agora, animar)
        ficam.push(capturada)
      })
      for (const sobra of naMesa) {
        if (animar && mostrar) {
          sobra.afunda = agora
          ficam.push(sobra)
        } else {
          descartarPeca(sobra.peca)
        }
      }
    }
    // as que já estavam afundando continuam até o fim (ou saem na hora, sem animação)
    for (const c of capturadas) {
      if (c.afunda === null || ficam.includes(c)) continue
      if (animar && mostrar) ficam.push(c)
      else descartarPeca(c.peca)
    }
    capturadas = ficam
    pecas.length = 0
    for (const c of capturadas) pecas.push(c.peca)

    // o +N ao lado das capturas de quem está na frente
    const saldo = mostrar && comMaterial && chess ? materialAMais(chess) : 0
    if (saldo === 0) {
      rotulo.sprite.visible = false
      movelDoRotulo.cor = null
    } else {
      // as brancas na frente: ao lado das pretas que elas capturaram
      const cor = saldo > 0 ? 'b' : 'w'
      const lugar = rotulos[cor]!
      rotulo.escrever(`+${Math.abs(saldo)}`)
      levar(movelDoRotulo, lugar, agora, animar && movelDoRotulo.cor === cor && rotulo.sprite.visible)
      movelDoRotulo.cor = cor
      rotulo.sprite.visible = true
    }
  }

  return {
    pecas,
    sincronizar(chess, opcoes) {
      ultimo = { chess, comMaterial: opcoes.comMaterial, mostrar: opcoes.mostrar }
      grupo.visible = opcoes.mostrar
      arrumarTudo(chess, opcoes)
    },
    quadro(agora) {
      // a tela virou ou a câmera trocou de lado: as filas deslizam pro lugar novo
      if (ultimo.mostrar && (deitadaAgora() !== arrumacao.deitada || ladoDaCamera !== arrumacao.lado)) {
        arrumarTudo(ultimo.chess, { mostrar: true, animar: true, comMaterial: ultimo.comMaterial })
        for (const c of capturadas) c.peca.rotation.y = (ladoDaCamera === 1 ? 0 : Math.PI) + (c.tipo === 'n' && !c.peca.userData.acoesRPG ? Math.PI : 0)
      }
      let saiu = false
      for (const c of capturadas) {
        const { x, z } = lugarAgora(c, agora)
        c.peca.position.x = x
        c.peca.position.z = z
        if (c.afunda !== null) {
          const t = Math.min(1, (agora - c.afunda) / AFUNDA_MS)
          c.peca.position.y = DE_PE - FUNDO * t * t
          if (t >= 1) {
            descartarPeca(c.peca)
            saiu = true
          }
        } else if (c.sobe !== null) {
          const t = Math.min(1, Math.max(0, (agora - c.sobe) / SOBE_MS))
          c.peca.position.y = DE_PE - FUNDO * (1 - saindo(t))
          if (t >= 1) c.sobe = null
        }
      }
      if (saiu) {
        capturadas = capturadas.filter((c) => c.peca.parent === grupo)
        pecas.length = 0
        for (const c of capturadas) pecas.push(c.peca)
      }
      if (rotulo.sprite.visible) {
        const { x, z } = lugarAgora(movelDoRotulo, agora)
        rotulo.sprite.position.set(x, MESA + 0.2, z)
      }
    },
    animando() {
      const agora = performance.now()
      return capturadas.some((c) => c.sobe !== null || c.afunda !== null || agora - c.desde < DESLIZA_MS) || agora - movelDoRotulo.desde < DESLIZA_MS
    },
    descartar() {
      for (const c of capturadas) descartarPeca(c.peca)
      capturadas = []
      pecas.length = 0
      rotulo.descartar()
      grupo.removeFromParent()
    },
  }
}
