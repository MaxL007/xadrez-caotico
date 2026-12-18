import * as THREE from 'three'
import desenhoDaDempsey from './desenhos/dempsey.json'
import desenhoDoEspiral from './desenhos/espiral.json'
import desenhoDoCaixao from './desenhos/caixao.json'
import desenhoDoTrovao from './desenhos/trovao.json'
import desenhoDaPresenca from './desenhos/presenca.json'
import desenhoDoColiseu from './desenhos/coliseu.json'
import desenhoDoPuxao from './desenhos/puxao.json'
import desenhoDoEmpurrao from './desenhos/empurrao.json'

// O símbolo de cada habilidade especial, pro expositor da Personalização e da Loja (no lugar da arma, que não é o que
// se compra). Todos vêm de desenhos do usuário: o do Puxão Universal (dois elos cercados de anéis e arcos), o do
// Empurrão Universal (a cúpula de vento com as setas), o do Espiral Absoluto (o redemoinho), o da Dempsey Roll (duas
// luvas com o ∞) e os outros, mais embaixo, saem dos traços da imagem dele. O do retalhamento: um átomo de três órbitas cruzadas com dois cortes em
// crescente por cima, como garras. Cada órbita é uma faixa achatada, inclinada: de frente ela aparece grossa nas pontas e
// fina no meio, como o traço de pincel do desenho.

const PROFUNDIDADE = 0.024
const BISEL = { bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1 }

/** Aço escuro e polido: o preto do desenho, com o brilho do metal pra aparecer no fundo escuro do expositor. */
const acoEscuro = new THREE.MeshStandardMaterial({ color: 0x4a4c55, metalness: 1, roughness: 0.26 })

function extrudar(forma: THREE.Shape, segmentos = 64): THREE.BufferGeometry {
  const geo = new THREE.ExtrudeGeometry(forma, { depth: PROFUNDIDADE, curveSegments: segmentos, ...BISEL })
  geo.translate(0, 0, -PROFUNDIDADE / 2)
  return geo
}

/** Um anel achatado (ou só um pedaço dele, de `de` a `ate`, em radianos). */
function faixa(raio: number, largura: number, de = 0, ate = Math.PI * 2): THREE.Shape {
  const forma = new THREE.Shape()
  const fora = raio + largura / 2
  const dentro = raio - largura / 2
  if (ate - de >= Math.PI * 2 - 1e-6) {
    forma.absarc(0, 0, fora, 0, Math.PI * 2, false)
    const furo = new THREE.Path()
    furo.absarc(0, 0, dentro, 0, Math.PI * 2, true)
    forma.holes.push(furo)
    return forma
  }
  forma.absarc(0, 0, fora, de, ate, false)
  forma.absarc(0, 0, dentro, ate, de, true)
  forma.closePath()
  return forma
}

/** Um corte em crescente entre duas pontas: a borda de fora se afasta `curvaFora` da reta entre elas, a de dentro
 * `curvaDentro`; o meio fica grosso e as pontas, finas. `lado` diz pra que lado ele se curva (1 ou -1). */
function crescente(ponta1: THREE.Vector2, ponta2: THREE.Vector2, curvaFora: number, curvaDentro: number, lado: number): THREE.Shape {
  const reta = ponta2.clone().sub(ponta1)
  const normal = new THREE.Vector2(-reta.y, reta.x).normalize().multiplyScalar(lado)
  const pontos: THREE.Vector2[] = []
  const passos = 28
  for (let i = 0; i <= passos; i++) {
    const u = i / passos
    pontos.push(ponta1.clone().lerp(ponta2, u).addScaledVector(normal, curvaFora * 4 * u * (1 - u)))
  }
  for (let i = passos - 1; i >= 1; i--) {
    const u = i / passos
    pontos.push(ponta1.clone().lerp(ponta2, u).addScaledVector(normal, curvaDentro * 4 * u * (1 - u)))
  }
  return new THREE.Shape(pontos)
}

function retalhamento(): THREE.Group {
  const emblema = new THREE.Group()
  const malha = (geo: THREE.BufferGeometry) => {
    const parte = new THREE.Mesh(geo, acoEscuro)
    parte.castShadow = true
    emblema.add(parte)
    return parte
  }

  // as duas órbitas em X: círculos inclinados 74° (de frente, elipses finas), um pra cada lado, cruzando no meio
  for (const lado of [1, -1]) {
    const orbita = malha(extrudar(faixa(0.5, 0.045)))
    orbita.rotation.set(lado * THREE.MathUtils.degToRad(74), 0, -lado * THREE.MathUtils.degToRad(23.5), 'ZXY')
  }
  // a terceira órbita, em pé: só os dois lados dela, os traços quase retos de dentro do desenho
  const meio = THREE.MathUtils.degToRad(27)
  for (const centro of [0, Math.PI]) {
    const lado = malha(extrudar(faixa(0.42, 0.036, centro - meio, centro + meio), 24))
    lado.rotation.y = THREE.MathUtils.degToRad(60)
  }
  // os cortes em crescente por cima, um de cada lado (curvados pra fora), cada um com um traço fino por dentro
  for (const lado of [1, -1]) {
    const v = (x: number, y: number) => new THREE.Vector2(x * lado, y)
    malha(extrudar(crescente(v(-0.19, 0.5), v(-0.65, -0.05), 0.125, 0.075, -lado), 12))
    malha(extrudar(crescente(v(-0.255, 0.365), v(-0.585, 0.095), 0.05, 0.03, -lado), 12))
  }
  return emblema
}

/** Onde fica o meio de cada desenho (em px) e quanto um px vale no símbolo. */
interface Quadro {
  centro: THREE.Vector2
  escala: number
}
const doDesenho = (quadro: Quadro) => ([x, y]: [number, number]) => new THREE.Vector2((x - quadro.centro.x) * quadro.escala, -(y - quadro.centro.y) * quadro.escala)

// --- o Puxão Universal, do desenho do usuário (a quarta versão, de 12/12): no meio, dois elos abertos de frente um pro
// outro, com o estouro de riscos entre eles e o eixo vertical com as estrelas de quatro pontas; em cima e embaixo, os
// anéis em elipse girando, e dos lados, os arcos. Cada parte preta sai da imagem como ela é: o contorno, seguido pixel a
// pixel e simplificado, e os vãos de dentro. Os pontos (1254 px de lado) ficam em desenhos/puxao.json, com o bisel fino
// da Dempsey (os riscos são finos).
const QUADRO_DO_PUXAO: Quadro = { centro: new THREE.Vector2(desenhoDoPuxao.centro[0], desenhoDoPuxao.centro[1]), escala: 1 / 820 }
const puxao = () => tracado(desenhoDoPuxao, QUADRO_DO_PUXAO)

// --- a Dempsey Roll, do desenho do usuário (a terceira versão, de 12/12): duas luvas de boxe se encontrando no meio,
// cada uma com o ∞ do oito da roda no dorso, as faíscas do choque entre elas e os anéis de vento em volta. É desenho
// de contorno (linhas pretas com o miolo branco), então cada parte preta sai da imagem como ela é: o contorno, seguido
// pixel a pixel e simplificado, e os buracos brancos de dentro (o miolo da luva, os laços do ∞, os vãos do punho). Os
// pontos (a imagem tem 1536 por 1024 px) ficam em desenhos/dempsey.json.
const QUADRO_DA_LUVA: Quadro = { centro: new THREE.Vector2(desenhoDaDempsey.centro[0], desenhoDaDempsey.centro[1]), escala: 1 / 900 }
const dempsey = () => tracado(desenhoDaDempsey, QUADRO_DA_LUVA)

/** As linhas do desenho são finas: o bisel de sempre engrossaria cada uma e fecharia os vãos estreitos do punho. */
function extrudarFino(forma: THREE.Shape | THREE.Shape[]): THREE.BufferGeometry {
  const geo = new THREE.ExtrudeGeometry(forma, { depth: PROFUNDIDADE, curveSegments: 4, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.0012, bevelSegments: 1 })
  geo.translate(0, 0, -PROFUNDIDADE / 2)
  return geo
}

// --- o Empurrão Universal, do desenho do usuário (a segunda versão, de 12/12): a bolha de vento, uma meia cúpula no chão
// com o núcleo de luz e os raios, e as cinco setas empurrando pra fora, com os riscos de velocidade, as nuvens e as
// estrelas de quatro pontas nos lados e a linha do chão. Cada parte preta sai da imagem como ela é: o contorno, seguido
// pixel a pixel e simplificado, e os vãos de dentro. Os pontos (a imagem tem 1536 por 1024 px) ficam em
// desenhos/empurrao.json, com o bisel fino da Dempsey.
const QUADRO_DO_EMPURRAO: Quadro = { centro: new THREE.Vector2(desenhoDoEmpurrao.centro[0], desenhoDoEmpurrao.centro[1]), escala: 1 / 900 }
const empurrao = () => tracado(desenhoDoEmpurrao, QUADRO_DO_EMPURRAO)

// --- o Espiral Absoluto, do desenho do usuário (25/11): o redemoinho de nove braços pretos, cada um afinando em ponta,
// girando em volta do miolo enrolado. São formas cheias, sem buracos: cada braço sai da imagem como ela é, o contorno
// seguido pixel a pixel e simplificado. Os pontos (a imagem tem 1254 px de lado) ficam em desenhos/espiral.json. As
// pontas são finas, então vai o bisel fino da Dempsey.

const QUADRO_DO_REDEMOINHO: Quadro = { centro: new THREE.Vector2(desenhoDoEspiral.centro[0], desenhoDoEspiral.centro[1]), escala: 1 / 740 }

function espiral(): THREE.Group {
  const emblema = new THREE.Group()
  const ponto = doDesenho(QUADRO_DO_REDEMOINHO)
  for (const { contorno } of desenhoDoEspiral.formas as unknown as { contorno: [number, number][] }[]) {
    const parte = new THREE.Mesh(extrudarFino(new THREE.Shape(contorno.map(ponto))), acoEscuro)
    parte.castShadow = true
    emblema.add(parte)
  }
  return emblema
}

// --- o Caixão de Areia, do desenho do usuário (29/11): o cristal grande em pé, quebrado em facetas, com os cristais
// menores e os grãos de areia voando em volta. Cada parte preta sai da imagem como ela é: o contorno, seguido pixel a
// pixel e simplificado, e os vãos brancos de dentro (as facetas). Os pontos (1254 px de lado) ficam em
// desenhos/caixao.json, com o bisel fino da Dempsey (as linhas entre as facetas são finas).
const QUADRO_DO_CAIXAO: Quadro = { centro: new THREE.Vector2(desenhoDoCaixao.centro[0], desenhoDoCaixao.centro[1]), escala: 1 / 790 }

type DesenhoTracado = { formas: unknown[] }

/** O emblema de um desenho traçado (scripts/ferramentas/tracar-desenho.mjs): cada parte preta com os vãos de dentro, no
 * bisel fino da Dempsey. Todas as partes numa malha só (o Puxão tem 93): um desenho por símbolo na Loja. */
function tracado(desenho: DesenhoTracado, quadro: Quadro): THREE.Group {
  const emblema = new THREE.Group()
  const ponto = doDesenho(quadro)
  const formas = (desenho.formas as { contorno: [number, number][]; buracos: [number, number][][] }[]).map(({ contorno, buracos }) => {
    const forma = new THREE.Shape(contorno.map(ponto))
    for (const buraco of buracos) forma.holes.push(new THREE.Path(buraco.map(ponto)))
    return forma
  })
  const parte = new THREE.Mesh(extrudarFino(formas), acoEscuro)
  parte.castShadow = true
  emblema.add(parte)
  return emblema
}

const caixao = () => tracado(desenhoDoCaixao, QUADRO_DO_CAIXAO)

// --- o Trovão Divino (cavalo), do desenho do usuário (30/11): o relâmpago descendo em zigue-zague, com o vão branco
// correndo por dentro do tronco (que o divide em faixas) e os galhos finos se abrindo pros lados, de ponta fina. Cada
// parte preta sai da imagem como ela é: o contorno, seguido pixel a pixel e simplificado, e os vãos de dentro. Os pontos
// (1254 px de lado) ficam em desenhos/trovao.json, com o bisel fino da Dempsey (os galhos são finos).
const QUADRO_DO_TROVAO: Quadro = { centro: new THREE.Vector2(desenhoDoTrovao.centro[0], desenhoDoTrovao.centro[1]), escala: 1 / 820 }
const trovao = () => tracado(desenhoDoTrovao, QUADRO_DO_TROVAO)

// --- a Presença do Rei (rei), do desenho do usuário (1/12): a coroa de cinco pontas com a cruz no meio e o losango na
// faixa, pousada sobre os anéis da gravidade, com os riscos caindo acima e abaixo. Cada parte preta sai da imagem como
// ela é: o contorno, seguido pixel a pixel e simplificado, e os vãos de dentro. Os pontos (1254 px de lado) ficam em
// desenhos/presenca.json, com o bisel fino da Dempsey (os anéis e os riscos são finos).
const QUADRO_DA_PRESENCA: Quadro = { centro: new THREE.Vector2(desenhoDaPresenca.centro[0], desenhoDaPresenca.centro[1]), escala: 1 / 820 }
const presenca = () => tracado(desenhoDaPresenca, QUADRO_DA_PRESENCA)

// --- o Coliseu (torre), do desenho do usuário (9/12): as duas colunas antigas, caneladas e rachadas, com as correntes
// cruzadas em X (do alto de uma ao pé da outra), as estrelas de quatro pontas e os arcos em volta. Os pontos (1254 px de
// lado) ficam em desenhos/coliseu.json, com o bisel fino da Dempsey (os elos e as caneluras são finos).
const QUADRO_DO_COLISEU: Quadro = { centro: new THREE.Vector2(desenhoDoColiseu.centro[0], desenhoDoColiseu.centro[1]), escala: 1 / 820 }
const coliseu = () => tracado(desenhoDoColiseu, QUADRO_DO_COLISEU)

// --- o Ás (18/12): a bola de vôlei cortada pra baixo, com as três costuras curvas dos gomos, os riscos de velocidade
// atrás dela e a estrela de quatro pontas do ponto de saque (o "ás"). Desenho nosso, em traços de pincel, como o do
// retalhamento: cada traço é um crescente, grosso no meio e fino nas pontas.

/** A estrela de quatro pontas: as pontas em `raio` e as reentrâncias em `miolo`. */
function estrela(centro: THREE.Vector2, raio: number, miolo: number): THREE.Shape {
  const pontos: THREE.Vector2[] = []
  for (let i = 0; i < 8; i++) {
    const angulo = (i * Math.PI) / 4 + Math.PI / 2
    const r = i % 2 === 0 ? raio : miolo
    pontos.push(new THREE.Vector2(centro.x + r * Math.cos(angulo), centro.y + r * Math.sin(angulo)))
  }
  return new THREE.Shape(pontos)
}

function asDoVolei(): THREE.Group {
  const emblema = new THREE.Group()
  const malha = (geo: THREE.BufferGeometry) => {
    const parte = new THREE.Mesh(geo, acoEscuro)
    parte.castShadow = true
    emblema.add(parte)
    return parte
  }
  const centro = new THREE.Vector2(0.13, -0.1)
  const raio = 0.36
  // o contorno da bola
  const contorno = malha(extrudar(faixa(raio, 0.06)))
  contorno.position.set(centro.x, centro.y, 0)
  // as três costuras, do meio até a borda, todas curvadas pro mesmo lado (os gomos girando)
  for (let i = 0; i < 3; i++) {
    const angulo = Math.PI / 2 + (i * 2 * Math.PI) / 3
    const ponta = (r: number, desvio: number) => new THREE.Vector2(centro.x + r * Math.cos(angulo + desvio), centro.y + r * Math.sin(angulo + desvio))
    malha(extrudar(crescente(ponta(0.04, 0), ponta(raio - 0.02, 0.5), 0.09, 0.05, 1), 16))
    // a segunda linha do gomo, mais curta, do lado de fora da curva
    malha(extrudar(crescente(ponta(0.17, 0.62), ponta(raio - 0.02, 1.05), 0.035, 0.018, 1), 12))
  }
  // os riscos de velocidade atrás da bola: ela vem do alto à esquerda, cortada pra baixo e pra direita
  const rumo = new THREE.Vector2(0.8, -0.6)
  const deLado = new THREE.Vector2(0.6, 0.8)
  for (const [k, comprimento] of [
    [-0.19, 0.26],
    [0, 0.4],
    [0.19, 0.26],
  ] as const) {
    const perto = centro.clone().addScaledVector(rumo, -(raio + 0.07)).addScaledVector(deLado, k)
    const longe = perto.clone().addScaledVector(rumo, -comprimento)
    malha(extrudar(crescente(longe, perto, 0.022, -0.022, 1), 8))
  }
  // a estrela do ás, no canto de cima
  malha(extrudar(estrela(new THREE.Vector2(0.47, 0.44), 0.15, 0.045), 4))
  malha(extrudar(estrela(new THREE.Vector2(0.62, 0.17), 0.065, 0.02), 4))
  return emblema
}

const EMBLEMAS: Record<string, () => THREE.Group> = { retalhamento, puxao, dempsey, empurrao, espiral, caixao, trovao, presenca, coliseu, as: asDoVolei }

/** O bloco de habilidade na Loja: `numero` placas lado a lado, a última dourada (a que o bloco libera). */
export function emblemaDoBloco(numero: number): THREE.Group {
  const emblema = new THREE.Group()
  const ouro = new THREE.MeshStandardMaterial({ color: 0xd9ae4a, metalness: 0.9, roughness: 0.3 })
  const largura = 0.26
  const vao = 0.06
  for (let i = 0; i < numero; i++) {
    const forma = new THREE.Shape()
    const r = 0.04
    const [l, a] = [largura / 2, 0.36]
    forma.moveTo(-l + r, -a)
    forma.lineTo(l - r, -a)
    forma.quadraticCurveTo(l, -a, l, -a + r)
    forma.lineTo(l, a - r)
    forma.quadraticCurveTo(l, a, l - r, a)
    forma.lineTo(-l + r, a)
    forma.quadraticCurveTo(-l, a, -l, a - r)
    forma.lineTo(-l, -a + r)
    forma.quadraticCurveTo(-l, -a, -l + r, -a)
    const placa = new THREE.Mesh(extrudar(forma, 12), i === numero - 1 ? ouro : acoEscuro)
    placa.castShadow = true
    placa.position.x = (i - (numero - 1) / 2) * (largura + vao)
    emblema.add(placa)
  }
  return emblema
}

/** O símbolo da habilidade, ou null pra opção sem símbolo. */
export function emblemaDaHabilidade(opcao: string): THREE.Group | null {
  return EMBLEMAS[opcao]?.() ?? null
}
