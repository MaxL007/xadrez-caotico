import * as THREE from 'three'
import { DESENHO_NA_MEMORIA } from '../casas'
import { materiaisPorFaccao } from '../pecas/materiais'
import { naDensidade } from '../sensacao/densidade'
import { menosMovimento } from '../sensacao/golpeQuePesa'
import { tocarSom } from '../../som/sons'

// A arena da habilidade (pedido do usuário, 9/12): as habilidades que pedem um campo maior que o tabuleiro lutam num
// campo próprio, na mesma cena (sem tela nem renderizador novos, pra não abrir outro contexto gráfico no celular).
//
// Abrir: uma esfera de energia na cor da facção sai do peito de quem ataca e cresce engolindo o tabuleiro; quando passa
// da câmera, um clarão e a arena: o tabuleiro, a mesa e as outras peças somem, e as duas peças ficam onde estavam, num
// chão escuro com a grade das casas seguindo até o horizonte, o sigilo aceso girando embaixo da luta, o céu de estrelas
// e os brilhos subindo. A luta usa as mesmas coordenadas do tabuleiro, então qualquer habilidade roda ali sem mudar
// nada; a de arena só ganha espaço em volta (até uns 40 de raio). Fechar: o céu se fecha num clarão, a esfera volta
// encolhendo até quem atacou e o tabuleiro reaparece em volta.
//
// Sem habilidade de arena por enquanto: `?arena=1` no endereço (ou `window.__comArena` nos testes) faz toda captura
// passar por ela, pra ver e acertar a passagem.

/** Toda captura das peças de modelo passa pela arena (só pra ver a passagem; nenhuma habilidade de hoje usa). */
const comArenaNoEndereco = typeof location !== 'undefined' && new URLSearchParams(location.search).has('arena')
export const arenaDeTeste = () => comArenaNoEndereco || (window as unknown as { __comArena?: boolean }).__comArena === true

/** Quantas arenas estão abertas agora (uma, ou nenhuma). */
let abertas = 0
/** Com a arena aberta, o chão vai até o horizonte: sem a beira do tabuleiro, a vítima arremessada não cai na mesa. */
export const chaoSemBeira = () => abertas > 0

const RAIO_DO_CEU = 46
const RAIO_DO_CHAO = 44
const RAIO_DO_SIGILO = 3.4
/** A esfera crescendo até passar da câmera (no fim do tempo, troca de todo jeito). */
const CRESCE_MS = 900
const RAIO_NO_FIM_DO_CRESCIMENTO = 30
/** Depois da troca: o céu abre até o raio dele, o clarão apaga, e a luta começa. */
const CEU_ABRE_MS = 380
const CLARAO_MS = 480
const LUTA_DEPOIS_MS = 260
/** Na volta: o céu fecha até a câmera com o clarão acendendo, e a esfera encolhe até quem atacou. */
const CEU_FECHA_MS = 420
const ENCOLHE_MS = 650
/** Com "menos movimento", só o clarão, mais fraco e curto. */
const CLARAO_CALMO = 0.6
const CLARAO_CALMO_MS = 260
/** A altura do peito, no tamanho da peça: de onde a esfera sai e pra onde volta. */
const PEITO = 0.55
/** A névoa da arena: o chão some no horizonte. */
const NEVOA = { perto: 14, longe: 42 }

/** As cores da arena de cada lado: o céu lá em cima e o chão (o brilho e o horizonte vêm da cor da facção). */
const TEMAS: Record<'w' | 'b', { alto: number; chao: number }> = {
  w: { alto: 0x050a1c, chao: 0x161d2e },
  b: { alto: 0x14050a, chao: 0x24151a },
}

const VERTICE = `
varying vec3 vNormal;
varying vec3 vParaACamera;
varying vec3 vLocal;
void main() {
  vLocal = position;
  vec4 mundo = modelMatrix * vec4(position, 1.0);
  vNormal = normalize(mat3(modelMatrix) * normal);
  vParaACamera = cameraPosition - mundo.xyz;
  gl_Position = projectionMatrix * viewMatrix * mundo;
}`

/** A esfera vista de fora: escura no meio, acesa na borda, com veias de energia girando. */
const COR_DA_ENERGIA = `
uniform vec3 cor;
uniform float tempo;
varying vec3 vNormal;
varying vec3 vParaACamera;
varying vec3 vLocal;
void main() {
  float borda = pow(1.0 - abs(dot(normalize(vNormal), normalize(vParaACamera))), 1.6);
  vec3 p = normalize(vLocal);
  float giro = sin(atan(p.z, p.x) * 7.0 + p.y * 11.0 - tempo * 4.0);
  float veias = smoothstep(0.75, 1.0, giro) * (0.7 + 0.3 * sin(p.y * 30.0 + tempo * 9.0));
  vec3 c = cor * (0.14 + 0.3 * veias) + cor * 1.6 * borda;
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

/** O céu, visto de dentro: escuro no alto, o horizonte na cor da facção com a faixa acesa, as estrelas piscando e o
 * clarão da passagem por cima de tudo. */
const COR_DO_CEU = `
uniform vec3 cor;
uniform vec3 alto;
uniform float tempo;
uniform float clarao;
varying vec3 vLocal;
float acaso(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
void main() {
  vec3 d = normalize(vLocal);
  float h = d.y;
  vec3 horizonte = mix(alto, cor, 0.45);
  vec3 c = mix(horizonte, alto, smoothstep(0.0, 0.55, h));
  c += cor * 0.35 * exp(-abs(h) * 18.0);
  float e = acaso(floor(d * 160.0));
  c += vec3(step(0.9965, e) * smoothstep(0.02, 0.25, h) * (0.6 + 0.4 * sin(tempo * 2.0 + e * 60.0)));
  c = mix(c, cor * 1.3 + 0.25, clarao);
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

/** A grade do chão: uma casa por ladrilho, linhas finas na borda (o brilho delas é a cor da facção). */
function texturaDaGrade(): THREE.CanvasTexture {
  const lado = 128
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = lado
  const ctx = canvas.getContext('2d', DESENHO_NA_MEMORIA)!
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, lado, lado)
  ctx.strokeStyle = '#fff'
  ctx.lineWidth = 3
  ctx.strokeRect(0, 0, lado, lado)
  const textura = new THREE.CanvasTexture(canvas)
  textura.wrapS = textura.wrapT = THREE.RepeatWrapping
  // a grade cai nas linhas das casas do tabuleiro (o chão tem o meio no meio dele): ele continua até o horizonte
  textura.repeat.set(2 * RAIO_DO_CHAO, 2 * RAIO_DO_CHAO)
  textura.anisotropy = 4
  return textura
}

/** O sigilo embaixo da luta: anéis, marcas em volta, os dois quadrados do octograma e oito círculos (branco; a cor vem
 * do material). */
function texturaDoSigilo(): THREE.CanvasTexture {
  const lado = 1024
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = lado
  const ctx = canvas.getContext('2d', DESENHO_NA_MEMORIA)!
  const m = lado / 2
  ctx.translate(m, m)
  ctx.strokeStyle = '#fff'
  ctx.fillStyle = '#fff'
  const anel = (r: number, largura: number) => {
    ctx.lineWidth = largura
    ctx.beginPath()
    ctx.arc(0, 0, r, 0, Math.PI * 2)
    ctx.stroke()
  }
  anel(500, 8)
  anel(472, 3)
  for (let i = 0; i < 96; i++) {
    const a = (i / 96) * Math.PI * 2
    const comprida = i % 8 === 0
    ctx.lineWidth = comprida ? 5 : 2.5
    ctx.beginPath()
    ctx.moveTo(Math.cos(a) * 472, Math.sin(a) * 472)
    ctx.lineTo(Math.cos(a) * (comprida ? 420 : 446), Math.sin(a) * (comprida ? 420 : 446))
    ctx.stroke()
  }
  anel(400, 4)
  // o octograma: dois quadrados, um girado de 45°
  ctx.lineWidth = 5
  for (const giro of [0, Math.PI / 4]) {
    ctx.beginPath()
    for (let i = 0; i <= 4; i++) {
      const a = giro + (i / 4) * Math.PI * 2
      if (i === 0) ctx.moveTo(Math.cos(a) * 400, Math.sin(a) * 400)
      else ctx.lineTo(Math.cos(a) * 400, Math.sin(a) * 400)
    }
    ctx.stroke()
  }
  // os oito círculos nas pontas de dentro, e o miolo
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8
    ctx.lineWidth = 3.5
    ctx.beginPath()
    ctx.arc(Math.cos(a) * 300, Math.sin(a) * 300, 34, 0, Math.PI * 2)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(Math.cos(a) * 300, Math.sin(a) * 300, 9, 0, Math.PI * 2)
    ctx.fill()
  }
  anel(230, 3)
  anel(150, 6)
  anel(132, 2)
  const textura = new THREE.CanvasTexture(canvas)
  textura.anisotropy = 4
  return textura
}

/** O brilho que sobe: um ponto suave. */
function texturaDoBrilho(): THREE.DataTexture {
  const lado = 32
  const dados = new Uint8Array(lado * lado * 4)
  for (let y = 0; y < lado; y++) {
    for (let x = 0; x < lado; x++) {
      const r = Math.min(1, Math.hypot((x + 0.5) / lado - 0.5, (y + 0.5) / lado - 0.5) * 2)
      const i = (y * lado + x) * 4
      dados[i] = dados[i + 1] = dados[i + 2] = 255
      dados[i + 3] = Math.round(255 * Math.pow(1 - r, 2))
    }
  }
  const textura = new THREE.DataTexture(dados, lado, lado)
  textura.magFilter = THREE.LinearFilter
  textura.minFilter = THREE.LinearFilter
  textura.needsUpdate = true
  return textura
}

interface Recursos {
  esfera: THREE.SphereGeometry
  chao: THREE.CircleGeometry
  sigilo: THREE.CircleGeometry
  energia: THREE.ShaderMaterial
  ceu: THREE.ShaderMaterial
  materialDoChao: THREE.MeshStandardMaterial
  materialDoSigilo: THREE.MeshBasicMaterial
  materialDoBrilho: THREE.PointsMaterial
}

/** Feitos uma vez e divididos por todas as arenas (uma por vez): as texturas e os programas ficam prontos. */
let recursos: Recursos | null = null
function osRecursos(): Recursos {
  recursos ??= {
    esfera: new THREE.SphereGeometry(1, 48, 32),
    chao: new THREE.CircleGeometry(RAIO_DO_CHAO, 96).rotateX(-Math.PI / 2),
    sigilo: new THREE.CircleGeometry(RAIO_DO_SIGILO, 64).rotateX(-Math.PI / 2),
    energia: new THREE.ShaderMaterial({
      uniforms: { cor: { value: new THREE.Color() }, tempo: { value: 0 } },
      vertexShader: VERTICE,
      fragmentShader: COR_DA_ENERGIA,
    }),
    ceu: new THREE.ShaderMaterial({
      uniforms: { cor: { value: new THREE.Color() }, alto: { value: new THREE.Color() }, tempo: { value: 0 }, clarao: { value: 0 } },
      vertexShader: VERTICE,
      fragmentShader: COR_DO_CEU,
      side: THREE.BackSide,
      depthWrite: false,
    }),
    materialDoChao: new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0, emissiveMap: texturaDaGrade(), emissiveIntensity: 0.22 }),
    materialDoSigilo: new THREE.MeshBasicMaterial({ map: texturaDoSigilo(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
    materialDoBrilho: new THREE.PointsMaterial({ map: texturaDoBrilho(), size: 0.09, sizeAttenuation: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
  }
  return recursos
}

/** Um objeto de cada material da arena, pra `aquecerEfeitos` preparar os programas antes da primeira (no celular
 * fraco, a primeira vez de cada um travaria a passagem). */
export function objetosDaArenaParaAquecer(): THREE.Object3D[] {
  const r = osRecursos()
  const pontos = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0], 3))
  return [new THREE.Mesh(r.esfera, r.energia), new THREE.Mesh(r.esfera, r.ceu), new THREE.Mesh(r.chao, r.materialDoChao), new THREE.Mesh(r.sigilo, r.materialDoSigilo), new THREE.Points(pontos, r.materialDoBrilho)]
}

export interface ArenaAberta {
  /** O meio da arena, no chão: entre as peças que lutam. */
  centro: THREE.Vector3
  /** Fecha a arena: o céu se fecha, a esfera encolhe até quem atacou e `depois` roda com o tabuleiro de volta. */
  fechar: (depois: () => void) => void
  /** O cenário de uma habilidade (a areia e as muralhas do Coliseu): fica à vista enquanto a arena está e sai com ela,
   * com as geometrias e os materiais descartados. */
  adicionar: (cenario: THREE.Object3D) => void
}

export interface OpcoesDaArena {
  cena: THREE.Scene
  camera: THREE.Camera
  /** O grupo das peças: as que não lutam somem com o tabuleiro. */
  pecas: THREE.Object3D
  /** Quem abre a arena (a esfera sai dele e volta pra ele). */
  quem: THREE.Object3D
  /** As peças que ficam à vista na arena. */
  ficam: THREE.Object3D[]
  /** A cor de quem abre: o brilho da facção pinta a arena. */
  cor: 'w' | 'b'
  /** Outro tabuleiro entrou: a arena some na hora, sem passagem. */
  vigente: () => boolean
  /** A arena abriu: a luta começa. */
  aoAbrir: (arena: ArenaAberta) => void
}

type Fase = 'crescendo' | 'abrindo' | 'aberta' | 'fechando' | 'encolhendo' | 'acabou'

const suave = (t: number) => t * t * (3 - 2 * t)
const entre = (t: number) => Math.min(1, Math.max(0, t))

/** Abre a arena da habilidade em volta de `quem` e das peças que `ficam`; `aoAbrir` recebe a arena aberta. */
export function abrirArena(o: OpcoesDaArena) {
  const r = osRecursos()
  const calma = menosMovimento()
  const brilho = new THREE.Color(materiaisPorFaccao[o.cor].brilho.color)
  const tema = TEMAS[o.cor]
  const alto = new THREE.Color(tema.alto)
  const horizonte = alto.clone().lerp(brilho, 0.45)
  r.energia.uniforms.cor.value.copy(brilho)
  r.ceu.uniforms.cor.value.copy(brilho)
  r.ceu.uniforms.alto.value.copy(alto)
  r.materialDoChao.color.set(tema.chao)
  r.materialDoChao.emissive.copy(brilho)
  r.materialDoSigilo.color.copy(brilho)
  r.materialDoBrilho.color.copy(brilho)

  // o meio da arena, entre as peças que lutam
  const centro = new THREE.Vector3()
  for (const peca of o.ficam) centro.add(peca.position)
  centro.divideScalar(Math.max(1, o.ficam.length)).setY(0)

  const esfera = new THREE.Mesh(r.esfera, r.energia)
  esfera.visible = false
  esfera.frustumCulled = false
  const ceu = new THREE.Mesh(r.esfera, r.ceu)
  ceu.position.copy(centro)
  ceu.frustumCulled = false
  // primeiro o céu, atrás de tudo
  ceu.renderOrder = -10
  const chao = new THREE.Mesh(r.chao, r.materialDoChao)
  chao.receiveShadow = true
  const sigilo = new THREE.Mesh(r.sigilo, r.materialDoSigilo)
  sigilo.position.set(centro.x, 0.002, centro.z)
  // os brilhos subindo em volta da luta
  const quantos = naDensidade(140, 60)
  const lugares = new Float32Array(quantos * 3)
  const subida = new Float32Array(quantos)
  for (let i = 0; i < quantos; i++) {
    const a = Math.random() * Math.PI * 2
    const d = 1.5 + Math.random() * 15
    lugares.set([centro.x + Math.cos(a) * d, Math.random() * 7, centro.z + Math.sin(a) * d], i * 3)
    subida[i] = 0.25 + Math.random() * 0.6
  }
  const geometriaDosBrilhos = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(lugares, 3))
  const brilhos = new THREE.Points(geometriaDosBrilhos, r.materialDoBrilho)
  brilhos.frustumCulled = false
  const mundo = new THREE.Group()
  mundo.add(ceu, chao, sigilo, brilhos)
  mundo.visible = false
  o.cena.add(mundo, esfera)
  // as peças da arena não começam gesto nenhum enquanto ela dura (a luta só começa depois da passagem)
  for (const peca of o.ficam) peca.userData.naArena = true
  // de onde cada uma entrou: na volta, quem continua no tabuleiro sai da arena no lugar em que entrou, e o lance a leva
  // dali pra casa (a luta pode ter ido longe: o Coliseu termina a casas da vítima, às vezes fora do tabuleiro)
  const lugaresDeAntes = o.ficam.map((peca) => [peca, peca.position.clone()] as const)
  const cenarios: THREE.Object3D[] = []

  let fase: Fase = 'crescendo'
  let desde = performance.now()
  let ultimoQuadro = desde
  let abriu = false
  let aoFechar: (() => void) | null = null
  /** De onde o céu parte ao abrir e até onde ele vai ao fechar; e o raio da esfera ao começar a encolher. */
  let raioDoCeuDe = 1
  let raioDaEsferaDe = 1

  // o que sai de cena com o tabuleiro, e a névoa e o fundo de antes
  const escondidos: THREE.Object3D[] = []
  let dentro = false
  let antes: { nevoa: { cor: THREE.Color; perto: number; longe: number } | null; fundo: THREE.Scene['background'] } | null = null
  function entrar() {
    for (const filho of o.cena.children) {
      // as luzes ficam, e as sombras de contato também (elas mesmas pulam as peças escondidas)
      if (filho === mundo || filho === esfera || filho === o.pecas || (filho as THREE.Light).isLight || filho.name === 'sombras-de-contato' || !filho.visible) continue
      filho.visible = false
      escondidos.push(filho)
    }
    for (const peca of o.pecas.children) {
      if (o.ficam.includes(peca) || !peca.visible) continue
      peca.visible = false
      escondidos.push(peca)
    }
    const nevoa = o.cena.fog instanceof THREE.Fog ? o.cena.fog : null
    antes = { nevoa: nevoa && { cor: nevoa.color.clone(), perto: nevoa.near, longe: nevoa.far }, fundo: o.cena.background }
    if (nevoa) {
      nevoa.color.copy(horizonte)
      nevoa.near = NEVOA.perto
      nevoa.far = NEVOA.longe
    }
    o.cena.background = horizonte
    mundo.visible = true
    dentro = true
    abertas++
  }
  function sair() {
    if (dentro) {
      dentro = false
      abertas--
      for (const [peca, lugar] of lugaresDeAntes) if (peca.parent) peca.position.copy(lugar)
    }
    for (const escondido of escondidos) escondido.visible = true
    escondidos.length = 0
    if (antes) {
      const nevoa = o.cena.fog instanceof THREE.Fog ? o.cena.fog : null
      if (nevoa && antes.nevoa) {
        nevoa.color.copy(antes.nevoa.cor)
        nevoa.near = antes.nevoa.perto
        nevoa.far = antes.nevoa.longe
      }
      o.cena.background = antes.fundo
      antes = null
    }
    mundo.visible = false
  }
  function desmontar() {
    fase = 'acabou'
    for (const peca of o.ficam) delete peca.userData.naArena
    o.cena.remove(mundo, esfera)
    geometriaDosBrilhos.dispose()
    for (const cenario of cenarios) {
      cenario.removeFromParent()
      cenario.traverse((objeto) => {
        const malha = objeto as THREE.Mesh
        if (!malha.isMesh) return
        malha.geometry.dispose()
        for (const material of Array.isArray(malha.material) ? malha.material : [malha.material]) material.dispose()
      })
    }
  }

  const peitoDe = (peca: THREE.Object3D) => peca.position.clone().setY(peca.position.y + PEITO * peca.scale.y)
  const distanciaDaCamera = (ponto: THREE.Vector3) => o.camera.getWorldPosition(new THREE.Vector3()).distanceTo(ponto)

  const origem = peitoDe(o.quem)

  const arena: ArenaAberta = {
    centro: centro.clone(),
    fechar(depois) {
      if (fase === 'acabou') return
      aoFechar = depois
      fase = 'fechando'
      desde = performance.now()
      raioDoCeuDe = ceu.scale.x
      tocarSom('arena:fecha')
    },
    adicionar(cenario) {
      if (fase === 'acabou') return
      cenarios.push(cenario)
      mundo.add(cenario)
    },
  }

  /** O clarão da passagem e o céu abrindo, a partir da troca. */
  function trocarPraArena(agora: number) {
    esfera.visible = false
    entrar()
    fase = 'abrindo'
    desde = agora
    raioDoCeuDe = Math.min(RAIO_DO_CEU, distanciaDaCamera(centro) + 0.5)
    ceu.scale.setScalar(raioDoCeuDe)
  }

  if (calma) {
    trocarPraArena(performance.now())
  } else {
    esfera.position.copy(origem)
    esfera.scale.setScalar(0.05)
    esfera.visible = true
  }
  tocarSom('arena:abre')

  function quadro(agora: number) {
    if (fase === 'acabou') return
    if (!o.vigente()) {
      sair()
      desmontar()
      return
    }
    const tempo = agora / 1000
    const dt = Math.min(0.1, Math.max(0, agora - ultimoQuadro) / 1000)
    ultimoQuadro = agora
    r.energia.uniforms.tempo.value = tempo
    r.ceu.uniforms.tempo.value = tempo
    const passou = agora - desde

    if (fase === 'crescendo') {
      const t = entre(passou / CRESCE_MS)
      const raio = 0.05 + RAIO_NO_FIM_DO_CRESCIMENTO * Math.pow(t, 2.2)
      esfera.scale.setScalar(raio)
      // troca quando a borda passa da câmera (um pouco antes: a esfera rente à câmera seria cortada pelo plano de perto)
      if (raio >= distanciaDaCamera(origem) - 0.3 || t >= 1) trocarPraArena(agora)
    } else if (fase === 'abrindo' || fase === 'aberta') {
      const desdeATroca = agora - desde
      ceu.scale.setScalar(raioDoCeuDe + (RAIO_DO_CEU - raioDoCeuDe) * suave(entre(desdeATroca / CEU_ABRE_MS)))
      const clarao = calma ? CLARAO_CALMO * (1 - entre(desdeATroca / CLARAO_CALMO_MS)) : Math.pow(1 - entre(desdeATroca / CLARAO_MS), 2)
      r.ceu.uniforms.clarao.value = clarao
      if (!abriu && desdeATroca >= (calma ? CLARAO_CALMO_MS : LUTA_DEPOIS_MS)) {
        abriu = true
        fase = 'aberta'
        o.aoAbrir(arena)
      }
    } else if (fase === 'fechando') {
      if (calma) {
        r.ceu.uniforms.clarao.value = CLARAO_CALMO * entre(passou / CLARAO_CALMO_MS)
        if (passou >= CLARAO_CALMO_MS) {
          sair()
          desmontar()
          aoFechar?.()
          return
        }
      } else {
        const t = entre(passou / CEU_FECHA_MS)
        const ate = Math.max(1, distanciaDaCamera(centro) + 0.3)
        ceu.scale.setScalar(raioDoCeuDe + (ate - raioDoCeuDe) * t * t)
        r.ceu.uniforms.clarao.value = t * t
        if (t >= 1) {
          // de volta ao tabuleiro, por dentro da esfera, que encolhe até quem atacou
          sair()
          esfera.position.copy(peitoDe(o.quem))
          raioDaEsferaDe = Math.max(0.1, distanciaDaCamera(esfera.position) - 0.3)
          esfera.scale.setScalar(raioDaEsferaDe)
          esfera.visible = true
          fase = 'encolhendo'
          desde = agora
        }
      }
    } else if (fase === 'encolhendo') {
      const t = entre(passou / ENCOLHE_MS)
      esfera.position.copy(peitoDe(o.quem))
      esfera.scale.setScalar(Math.max(0.01, raioDaEsferaDe * Math.pow(1 - t, 3)))
      if (t >= 1) {
        desmontar()
        aoFechar?.()
        return
      }
    }

    if (mundo.visible) {
      sigilo.rotation.y = tempo * 0.12
      r.materialDoSigilo.opacity = 0.75 + 0.2 * Math.sin(tempo * 2.4)
      for (let i = 0; i < quantos; i++) {
        let y = lugares[i * 3 + 1] + subida[i] * dt
        if (y > 7) y -= 7
        lugares[i * 3 + 1] = y
      }
      geometriaDosBrilhos.attributes.position.needsUpdate = true
    }
    requestAnimationFrame(quadro)
  }
  requestAnimationFrame(quadro)
}
