import * as THREE from 'three'
import { FORMAS, type TipoDePeca } from '../IconeDaPeca'
import { ossoRPG } from '../pecas/ossos'
import type { ModoDosSimbolos } from '../../jogo/configXadrez'

// Os símbolos sobre as peças (pedido do usuário, 14/12: facilitar a identificação; o peão e o bispo têm chapéu em cone,
// a dama e o rei, coroa). O desenho de cada peça é o do registro de lances (IconeDaPeca), num atlas só: clara com o
// contorno dourado nas brancas, escura com o contorno dourado nas pretas, e um halo escuro em volta pra ler em cima de
// qualquer casa. Cada símbolo fica logo acima do que a cabeça carrega (o chapéu, a coroa, o elmo), virado pra câmera,
// e acompanha a cabeça nos gestos. Todos numa malha só (uma cópia por peça, ordenadas de trás pra frente pra mistura
// sair certa): quase de graça.

const TIPOS: TipoDePeca[] = ['p', 'n', 'b', 'r', 'q', 'k']
const CORES = ['w', 'b'] as const
/** O lado de cada desenho no atlas, em pixels. */
const CELULA = 128
/** O lado do símbolo no tabuleiro (a casa tem 1). A peça escolhida fica maior. */
const TAMANHO = 0.3
const AUMENTO_DA_ESCOLHIDA = 1.3
/** A folga entre o alto do chapéu e o pé do símbolo. */
const FOLGA = 0.06
/** Da escolhida, o brilho todo; das outras, um pouco menos. */
const BRILHO = 0.86
const OPACIDADE = 0.95
/** Quanto leva pra sumir e voltar, em segundos (as lutas, a promoção, ligar e desligar). */
const TRANSICAO = 0.25
const MAXIMO = 48
/** A medida do alto de cada peça (tipo, cor e o que veste), feita uma vez; no máximo estas por quadro. */
const MEDIDAS_POR_QUADRO = 3

const CORES_DO_SIMBOLO = {
  w: { cheio: '#f7f1e4', contorno: '#c9a24a', detalhe: '#5c5044' },
  b: { cheio: '#1a1410', contorno: '#d4b26a', detalhe: '#d4b26a' },
} as const

function retanguloArredondado(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

/** As partes cheias de uma peça, cada uma num caminho (viewBox 24×24). */
function partes(tipo: TipoDePeca): Path2D[] {
  return FORMAS[tipo].cheios.map((parte) => {
    if ('d' in parte) return new Path2D(parte.d)
    const caminho = new Path2D()
    if ('r' in parte) caminho.arc(parte.cx, parte.cy, parte.r, 0, Math.PI * 2)
    else retanguloArredondado(caminho as unknown as CanvasRenderingContext2D, parte.x, parte.y, parte.w, parte.h, parte.rx)
    return caminho
  })
}

/** O atlas: as seis peças em cada linha, as brancas em cima e as pretas embaixo. */
function desenharAtlas(): THREE.CanvasTexture {
  const tela = document.createElement('canvas')
  tela.width = CELULA * TIPOS.length
  tela.height = CELULA * CORES.length
  const ctx = tela.getContext('2d')
  if (ctx) {
    // o desenho (de 1,6 a 21,4 na altura) ocupa uns 70% da célula: sobra lugar pro halo e pros mipmaps não vazarem
    const escala = (CELULA * 0.7) / 20
    CORES.forEach((cor, linha) => {
      const { cheio, contorno, detalhe } = CORES_DO_SIMBOLO[cor]
      TIPOS.forEach((tipo, coluna) => {
        const forma = FORMAS[tipo]
        const caminhos = partes(tipo)
        ctx.save()
        ctx.translate(coluna * CELULA + CELULA / 2, linha * CELULA + CELULA / 2)
        ctx.scale(escala, escala)
        ctx.translate(-12, -11.5)
        ctx.lineJoin = 'round'
        ctx.lineCap = 'round'
        // o halo: a silhueta grossa e escura, desfocada pela sombra
        ctx.shadowColor = 'rgba(10, 6, 3, 0.9)'
        ctx.shadowBlur = 0.35 * CELULA * 0.1
        ctx.fillStyle = 'rgba(14, 9, 5, 0.75)'
        ctx.strokeStyle = 'rgba(14, 9, 5, 0.75)'
        ctx.lineWidth = 3.2
        for (const caminho of caminhos) {
          ctx.fill(caminho)
          ctx.stroke(caminho)
        }
        ctx.shadowColor = 'transparent'
        ctx.shadowBlur = 0
        // a peça, como no registro: cada parte cheia com o contorno, depois os traços e os pontos
        ctx.fillStyle = cheio
        ctx.strokeStyle = contorno
        ctx.lineWidth = 1.4
        for (const caminho of caminhos) {
          ctx.fill(caminho)
          ctx.stroke(caminho)
        }
        ctx.strokeStyle = detalhe
        ctx.lineWidth = 1.1
        for (const d of forma.tracos ?? []) ctx.stroke(new Path2D(d))
        ctx.fillStyle = detalhe
        for (const p of forma.pontos ?? []) {
          ctx.beginPath()
          ctx.arc(p.cx, p.cy, p.r, 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.restore()
      })
    })
  }
  const textura = new THREE.CanvasTexture(tela)
  textura.colorSpace = THREE.SRGBColorSpace
  textura.anisotropy = 4
  return textura
}

/** O alto do que a cabeça carrega (o chapéu, a coroa, o elmo), acima do osso da cabeça e em tamanho de modelo; sem o
 * osso (a peça geométrica), o alto da peça acima do chão. Mede só os vértices presos à cabeça: a lança do cavalo e o
 * cajado erguidos não contam. */
function medirAlto(peca: THREE.Object3D, cabeca: THREE.Object3D | undefined): number {
  peca.updateWorldMatrix(true, true)
  const escala = peca.scale.y || 1
  if (!cabeca) {
    const caixa = new THREE.Box3().setFromObject(peca)
    return Math.max(0.3, (caixa.max.y - peca.position.y) / escala)
  }
  const naCabeca = new Set<THREE.Object3D>()
  cabeca.traverse((o) => naCabeca.add(o))
  const yDaCabeca = cabeca.getWorldPosition(new THREE.Vector3()).y
  let alto = -Infinity
  const ponto = new THREE.Vector3()
  peca.traverseVisible((o) => {
    const malha = o as THREE.Mesh
    const posicoes = malha.isMesh ? (malha.geometry?.attributes.position as THREE.BufferAttribute | undefined) : undefined
    if (!posicoes) return
    const passo = Math.max(1, Math.floor(posicoes.count / 1500))
    const pele = (malha as THREE.SkinnedMesh).isSkinnedMesh ? (malha as THREE.SkinnedMesh) : null
    if (pele) {
      const indices = pele.geometry.attributes.skinIndex as THREE.BufferAttribute | undefined
      const pesos = pele.geometry.attributes.skinWeight as THREE.BufferAttribute | undefined
      if (!indices || !pesos) return
      const daCabeca = new Set(pele.skeleton.bones.flatMap((osso, i) => (naCabeca.has(osso) ? [i] : [])))
      if (!daCabeca.size) return
      for (let i = 0; i < posicoes.count; i += passo) {
        // o osso que mais puxa o vértice
        let maior = -1
        let osso = -1
        for (let k = 0; k < 4; k++) {
          const peso = pesos.getComponent(i, k)
          if (peso > maior) {
            maior = peso
            osso = indices.getComponent(i, k)
          }
        }
        if (!daCabeca.has(osso)) continue
        pele.getVertexPosition(i, ponto)
        alto = Math.max(alto, pele.localToWorld(ponto).y)
      }
      return
    }
    // a malha sem pele presa num osso da cabeça (um enfeite filho dele)
    let pai: THREE.Object3D | null = malha
    while (pai && !naCabeca.has(pai)) pai = pai.parent
    if (!pai) return
    for (let i = 0; i < posicoes.count; i += passo) alto = Math.max(alto, malha.localToWorld(ponto.fromBufferAttribute(posicoes, i)).y)
  })
  // sem nada preso à cabeça (não devia acontecer), a cabeça redonda das peças: 0,11 acima do osso
  return Number.isFinite(alto) ? Math.max(0.1, (alto - yDaCabeca) / escala) : 0.11
}

export interface EstadoDosSimbolos {
  pecas: THREE.Object3D[]
  /** A peça escolhida agora (o toque nela), se há. */
  escolhida: THREE.Object3D | null
  modo: ModoDosSimbolos
  /** Há partida, aula ou replay à vista, sem luta nem promoção: fora disso, os símbolos saem de cena. */
  emCena: boolean
  camera: THREE.Camera
  /** Segundos desde o quadro anterior. */
  delta: number
}

export interface SimbolosDasPecas {
  atualizar: (estado: EstadoDosSimbolos) => void
  descartar: () => void
}

export function criarSimbolosDasPecas(cena: THREE.Object3D): SimbolosDasPecas {
  const textura = desenharAtlas()
  const geometria = new THREE.PlaneGeometry(1, 1)
  const celulas = new THREE.InstancedBufferAttribute(new Float32Array(MAXIMO * 2), 2)
  celulas.setUsage(THREE.DynamicDrawUsage)
  geometria.setAttribute('celula', celulas)
  const material = new THREE.MeshBasicMaterial({ map: textura, transparent: true, depthWrite: false, fog: false, toneMapped: false, opacity: 0 })
  // cada cópia lê a sua célula do atlas
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 celula;')
      .replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv = vMapUv * vec2(${(1 / TIPOS.length).toFixed(6)}, ${(1 / CORES.length).toFixed(6)}) + celula;`)
  }
  material.customProgramCacheKey = () => 'simbolos-das-pecas'
  const simbolos = new THREE.InstancedMesh(geometria, material, MAXIMO)
  simbolos.count = 0
  simbolos.frustumCulled = false
  // por cima das peças e dos efeitos do chão
  simbolos.renderOrder = 20
  simbolos.name = 'simbolos-das-pecas'
  simbolos.setColorAt(0, new THREE.Color(1, 1, 1))
  cena.add(simbolos)

  const altos = new Map<string, number>()
  const cabecas = new WeakMap<THREE.Object3D, THREE.Object3D | null>()
  const matriz = new THREE.Matrix4()
  const lugar = new THREE.Vector3()
  const tamanho = new THREE.Vector3()
  const naCamera = new THREE.Vector3()
  const cor = new THREE.Color()
  const vistos: { peca: THREE.Object3D; x: number; y: number; z: number; distancia: number; escolhida: boolean; celula: [number, number] }[] = []
  let opacidade = 0

  const cabecaDa = (peca: THREE.Object3D) => {
    let cabeca = cabecas.get(peca)
    if (cabeca === undefined) {
      cabeca = ossoRPG(peca, 'Head') ?? null
      cabecas.set(peca, cabeca)
    }
    return cabeca ?? undefined
  }

  return {
    atualizar({ pecas, escolhida, modo, emCena, camera, delta }) {
      const alvo = emCena && modo !== 'desligado' ? OPACIDADE : 0
      const passo = (OPACIDADE * Math.min(delta, 0.1)) / TRANSICAO
      opacidade = alvo > opacidade ? Math.min(alvo, opacidade + passo) : Math.max(alvo, opacidade - passo)
      material.opacity = opacidade
      if (opacidade <= 0) {
        simbolos.visible = false
        simbolos.count = 0
        return
      }
      simbolos.visible = true
      // a câmera já está no lugar deste quadro, mas a inversa da matriz dela só seria refeita no desenho
      camera.updateMatrixWorld()
      vistos.length = 0
      let medidas = 0
      for (const peca of pecas) {
        const u = peca.userData
        if (!peca.visible || u.poseDeHabilidade || u.capturada || u.imovel || u.naArena || u.foraDoColiseu) continue
        const tipo = u.tipo as TipoDePeca
        const corDaPeca = u.cor as 'w' | 'b'
        const coluna = TIPOS.indexOf(tipo)
        if (coluna < 0 || (corDaPeca !== 'w' && corDaPeca !== 'b')) continue
        const ehEscolhida = peca === escolhida
        if (modo === 'escolhida' && !ehEscolhida) continue
        // afundando (a cratera, o chão que a engole) ou fora do tabuleiro
        if (peca.position.y < -0.06 || Math.abs(peca.position.x) > 4.6 || Math.abs(peca.position.z) > 4.6) continue
        const cabeca = cabecaDa(peca)
        const chave = `${tipo}${corDaPeca}:${String(u.vestimenta ?? '')}:${cabeca ? 'rpg' : 'geo'}`
        let alto = altos.get(chave)
        if (alto === undefined) {
          if (medidas >= MEDIDAS_POR_QUADRO) continue
          medidas++
          alto = medirAlto(peca, cabeca)
          altos.set(chave, alto)
        }
        if (cabeca) cabeca.getWorldPosition(lugar)
        else peca.getWorldPosition(lugar)
        const escala = peca.scale.y || 1
        const lado = TAMANHO * (ehEscolhida ? AUMENTO_DA_ESCOLHIDA : 1)
        lugar.y += alto * escala + FOLGA + lado / 2
        naCamera.copy(lugar).applyMatrix4(camera.matrixWorldInverse)
        vistos.push({ peca, x: lugar.x, y: lugar.y, z: lugar.z, distancia: naCamera.z, escolhida: ehEscolhida, celula: [coluna / TIPOS.length, (CORES.length - 1 - CORES.indexOf(corDaPeca)) / CORES.length] })
      }
      // de trás pra frente: o símbolo de perto se mistura por cima do de longe
      vistos.sort((a, b) => a.distancia - b.distancia)
      let n = 0
      for (const v of vistos) {
        if (n >= MAXIMO) break
        const lado = TAMANHO * (v.escolhida ? AUMENTO_DA_ESCOLHIDA : 1)
        lugar.set(v.x, v.y, v.z)
        tamanho.set(lado, lado, lado)
        simbolos.setMatrixAt(n, matriz.compose(lugar, camera.quaternion, tamanho))
        simbolos.setColorAt(n, cor.setScalar(v.escolhida ? 1 : BRILHO))
        celulas.setXY(n, v.celula[0], v.celula[1])
        n++
      }
      simbolos.count = n
      simbolos.instanceMatrix.needsUpdate = true
      if (simbolos.instanceColor) simbolos.instanceColor.needsUpdate = true
      celulas.needsUpdate = true
    },
    descartar() {
      simbolos.removeFromParent()
      geometria.dispose()
      textura.dispose()
      material.dispose()
      simbolos.dispose()
    },
  }
}
