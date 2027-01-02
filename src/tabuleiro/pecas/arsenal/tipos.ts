import * as THREE from 'three'
import type { MateriaisDaPeca } from '../equipamentos'

// O arsenal (pedido do usuário, 27/12: "15 tipos de armas novas condizentes com o jogo, destinada a peça condizente,
// com detalhes focados na execução do movimento da arma"). Cada arma é um arquivo desta pasta, só com dados: a forma,
// onde ela descansa (na mão ou guardada), até onde a peça vai e a coreografia do golpe (as poses-chave e o que
// acontece em cada instante). Quem anda as poses é o motor (combate/arsenal.ts), igual pra todas.
//
// O referencial de uma arma: a origem é a pegada (o meio do punho fechado), +X vai da pegada pra ponta (a lâmina, a
// cabeça), +Y é o fio (ou a face que bate) e +Z completa. Tudo no tamanho do modelo: a peça tem uns 0,8 de altura, o
// braço uns 0,195 do ombro ao pulso.

export type Papel = keyof MateriaisDaPeca
export type V3 = [number, number, number]
export type Lado = 'Left' | 'Right'
export type TipoDaPeca = 'p' | 'r' | 'n' | 'b' | 'q' | 'k'

export interface PecaDaArma {
  geo: THREE.BufferGeometry
  papel: Papel
}

/** Onde a arma acerta a vítima. Os lados são os de quem ataca: `ombroD` é o ombro que fica à direita dele. */
export type OndeNaVitima = 'cabeca' | 'rosto' | 'pescoco' | 'peito' | 'barriga' | 'quadril' | 'joelhos' | 'pes' | 'ombroD' | 'ombroE' | 'costelaD' | 'costelaE'

/** O ponto da arma (`com`: o X no referencial dela; sem ele, a `ponta` da arma) num lugar da vítima. `folga`: quanto
 * antes de encostar (positivo) ou passando por dentro (negativo), no tamanho do modelo. */
export interface NoAlvo {
  alvo: OndeNaVitima
  com?: number
  folga?: number
  /** Nas cabeças das flexíveis (a bola, o turíbulo): de que lado ela encosta, no espaço de quem ataca (sem ele, do lado
   * de quem ataca); o meio dela fica a `folga` do lugar. */
  de?: V3
}

/** Uma volta (o turíbulo girando, as boleadeiras): o centro e o eixo no espaço da peça. */
export interface Orbita {
  centro: V3
  raio: number
  eixo: V3
  /** O ângulo no começo do golpe, quantas voltas por segundo e o quanto isso cresce por segundo. O ângulo vem do tempo
   * do golpe: a mesma volta em poses seguidas continua sem salto. */
  inicio: number
  voltasPorS: number
  acelera?: number
}

/** O `inicio` de uma volta pra ela estar no ângulo `angulo` no instante `t` (ms). */
export function inicioPara(angulo: number, t: number, voltasPorS: number, acelera = 0): number {
  const s = t / 1000
  return angulo - 2 * Math.PI * (voltasPorS * s + 0.5 * acelera * s * s)
}

/** Como se chega numa pose, desde a anterior: `saida` é o estalo do anime (sai de uma vez e freia), `entrada` acelera até
 * bater, `segura` fica parada e salta no fim. */
export type Curva = 'suave' | 'saida' | 'entrada' | 'linear' | 'segura'

/** Uma pose-chave. Tudo no espaço da peça (x pra esquerda dela, y pra cima, z pra frente, onde está a vítima). */
export interface Pose {
  /** O instante, em ms desde o começo do golpe. */
  t: number
  curva?: Curva
  /** A pegada: um ponto, o ponto da arma num lugar da vítima, ou onde a arma descansa (na mão ou guardada). */
  mao: V3 | NoAlvo | 'repouso'
  /** Pra onde a arma aponta, da pegada pra ponta (ou como ela descansa; ou, nas flexíveis, pra cabeça). */
  arma: V3 | 'repouso' | 'cabeca'
  /** Pra onde vira o fio (ou a face); ajustado pra ficar de través com a arma. Sem ele, o da pose de antes. */
  fio?: V3
  /** A outra mão: um ponto, `cabo` (segura a arma na segunda pegada) ou nada (fica no clipe). */
  outra?: V3 | 'cabo'
  /** A arma da outra mão, nas que vão em par. */
  par?: { mao: V3 | NoAlvo | 'repouso'; arma: V3 | 'repouso'; fio?: V3 }
  /** O tronco: torcer (em volta do eixo de cima; positivo vira o peito pra esquerda), inclinar (pra frente) e tombar
   * (pro lado esquerdo), em radianos. */
  torce?: number
  inclina?: number
  tomba?: number
  /** Agachar: o quadril desce até 0,09 do modelo com 1, e os pés ficam no chão. */
  agacha?: number
  /** A base: o pé esquerdo à frente e o direito atrás (negativa, o contrário), a distância entre eles no tamanho do
   * modelo. Pede um pouco de `agacha`, senão a perna não alcança. */
  base?: number
  /** O giro da peça inteira em volta do eixo de cima (rad; positivo, pra esquerda). A última pose volta a 0 (ou a uma
   * volta inteira). */
  vira?: number
  /** O passo pra frente da peça inteira, no tamanho do modelo. */
  avanca?: number
  /** Quanto a pose fica parada antes de seguir pra próxima (ms). */
  segura?: number
  /** O "ma" do anime: parada (no `segura`), a pose treme em dois com esta força (no tamanho do modelo). */
  treme?: number
  /** O giro da arma em volta do eixo dela (rad), por cima do fio. */
  giro?: number
  /** Nas armas flexíveis: onde a cabeça (a bola, a âncora, o turíbulo, a ponta do chicote) está. */
  cabeca?: V3 | NoAlvo | Orbita
  /** O quanto a arma abre (o leque, o arco puxado), de 0 a 1: vai pro desenho dela. */
  abre?: number
  /** A flecha da outra mão (o arco): 0 guardada na aljava, 1 na mão (saindo da aljava, no rumo dela) e 2 encaixada na
   * corda; entre 1 e 2 ela vira da aljava pra corda. Vai pro desenho da arma. */
  flecha?: number
  /** Pra onde dobra o cotovelo da outra mão (no espaço da peça). Sem ele, pra fora e pra baixo; indo por cima do ombro
   * até as costas, ele sobe e vai pra frente. */
  dobraOutra?: V3
  /** A outra mão fechada (segurando a corda, a flecha); sem ele, aberta. */
  pegaOutra?: boolean
}

/** O que a pancada faz no lugar: os efeitos de cada tipo ficam no lance. */
export type Efeito = 'pancada' | 'corte' | 'perfura' | 'estalo'

/** O que o golpe final faz com a vítima: jogada longe, cortada em duas (no plano do golpe), tombada ali mesmo ou
 * arremessada da ponta da arma (a que estava presa nela). */
export type Reacao = 'nocaute' | 'corte' | 'tomba' | 'arremesso'

export type Evento =
  | { t: number; tipo: 'som'; nome: string; tom?: number }
  /** O brilho de anime na ponta da arma (o "tiin"). */
  | { t: number; tipo: 'brilho'; com?: number; naCabeca?: boolean }
  /** O golpe saindo: o estalo, as linhas de foco e a câmera fechando um pouco. */
  | { t: number; tipo: 'impulso' }
  /** Um acerto que não decide: a vítima cambaleia. `empurra` é pra onde, no espaço de quem ataca. */
  | { t: number; tipo: 'acerto'; onde: OndeNaVitima; forca: number; efeito: Efeito; empurra?: V3 }
  /** O que decide. No `corte`, `plano` é a normal do corte no espaço de quem ataca. `cavaloFoge`: no cavalo, o animal,
   * sem ninguém montado, foge a galope pra fora do tabuleiro (o cavaleiro leva o golpe sozinho). */
  | { t: number; tipo: 'final'; onde: OndeNaVitima; forca: number; efeito: Efeito; reacao: Reacao; empurra?: V3; plano?: V3; altura?: number; cavaloFoge?: boolean }
  /** A mira: o fio de luz de um ponto da arma (`de`, no referencial dela; sem ele, a ponta) até o lugar da vítima e o
   * retículo fechando nele, de `t` até `ate`. */
  | { t: number; tipo: 'mira'; ate: number; onde: OndeNaVitima; de?: V3 }
  /** O rastro de luz na ponta da arma, de `t` até `ate` (`com`: o X do rastro; sem ele, a ponta). */
  | { t: number; tipo: 'rastro'; ate: number; com?: number; naCabeca?: boolean }
  /** A meia-lua de vento no plano em que a arma gira (em volta do eixo Z dela; `eixo: 'y'`, em volta do fio). */
  | { t: number; tipo: 'vento'; forca: number; eixo?: 'y' | 'z'; naCabeca?: boolean }
  /** A arma bate no chão: a onda, a poeira e as rachaduras. */
  | { t: number; tipo: 'chao'; forca: number }
  /** A vítima presa na ponta da arma (o tridente, o chicote no pescoço) até `ate`; `com` é o X da arma que a segura,
   * `onde` o lugar dela que fica preso. */
  | { t: number; tipo: 'prende'; ate: number; onde: OndeNaVitima; com?: number; naCabeca?: boolean }
  /** Algo sai voando da arma até a vítima (a flecha, as boleadeiras, um leque): parte de `de` (o X da arma, ou a
   * cabeça nas flexíveis) e chega em `ms`. */
  | { t: number; tipo: 'projetil'; qual: string; de: number | 'cabeca'; onde: OndeNaVitima; ms: number; arco?: number; gira?: number; crava?: boolean; volta?: boolean; supersonico?: boolean }

/** Como a arma guardada sai das costas (pedido do usuário, 2/1/2027, com um roteiro de saque: soltar as tiras, a arma
 * subir pelo suporte, a mão ir ao cabo, a troca pra mão sem salto e o arco por cima do ombro, `folga`). */
export interface SaqueDasCostas {
  /** As tiras que a prendem, no referencial dela: o que fica nas costas (`fixas`) e as abas que abrem no saque, cada uma
   * girando `angulo` em volta da dobradiça dela (o ponto e o eixo, no referencial da arma). Fecham com a arma de volta.
   * Com a arma debaixo da capa, a aba abre como diz `debaixoDaCapa`: deitada nas costas, por baixo do pano (abrindo pra
   * fora, furava o pano). */
  tiras?: { fixas: () => PecaDaArma[]; abas: { pecas: () => PecaDaArma[]; ponto: V3; eixo: V3; angulo: number; debaixoDaCapa?: { eixo: V3; angulo: number } }[] }
  /** Quando as abas abrem (ms). */
  soltaEm?: number
  /** A arma sobe ao longo dela mesma antes de a mão a pegar (o suporte a empurra): quanto, no X dela (negativo, pro lado
   * do cabo), e quando (ms). Desce de novo depois de a mão a devolver. */
  desliza?: { quanto: number; de: number; ate: number }
  /** A troca das costas pra mão (e de volta): em quanto tempo a arma vai de onde estava pra onde a mão a segura (ms). */
  troca?: number
}

/** A arma guardada que fica debaixo da capa (pedido do usuário, 2/1/2027: a espada por cima da capa o tempo todo não
 * seguia a física): o pano passa a `fundo` das costas, por cima dela, e esbarra nas cápsulas (no referencial da arma),
 * que seguem a arma também no golpe. A tira dela vai por baixo do pano e não o prende. */
export interface DebaixoDaCapa {
  fundo: number
  colisores: { a: V3; b: V3; raio: number }[]
  /** O que fica nas costas com a arma fora (as tiras e as abas abertas), no referencial dela: cápsulas que não seguem a
   * arma, pro pano cair por cima delas, e não por baixo, quando ela sai. */
  suporte?: { a: V3; b: V3; raio: number }[]
}

/** A lâmina longe do corpo enquanto passa por ele (o saque por cima do ombro, a volta): a arma gira em volta da pegada até
 * a lâmina (do X `lamina` até a ponta) ficar a `raio` de cada centro (o osso, `sobe` acima dele), nas janelas (ms). */
export interface FolgaDaLamina {
  janelas: [number, number][]
  lamina: number
  centros: { osso: string; raio: number; sobe?: number }[]
}

export interface Coreografia {
  /** Até onde a peça vai: da borda da vítima até o meio de quem ataca (no tamanho do modelo). Sem ele, de longe: ela
   * só vira pra vítima. */
  alcance?: number
  poses: Pose[]
  eventos: Evento[]
  /** Quanto as mãos levam pra entrar no golpe e pra soltar dele, no começo e no fim (ms). */
  entra?: number
  sai?: number
  folga?: FolgaDaLamina
}

/** O desenho da arma solta, por cima do que o motor faz: a corda do arco, o leque abrindo, as boleadeiras. */
export interface EstadoDoDesenho {
  /** A arma, no mundo (a pegada e os eixos). */
  matriz: THREE.Matrix4
  abre: number
  /** O meio do punho da outra mão, no mundo (a corda do arco vai até ela). */
  outra: THREE.Vector3
  /** A cabeça das flexíveis, no mundo. */
  cabeca: THREE.Vector3 | null
  /** Pra onde a cabeça anda (mundo, por ms), pra corrente ficar pra trás. */
  rumoDaCabeca: THREE.Vector3 | null
  /** A vítima presa na arma (o chicote enrolado no pescoço). */
  presa: boolean
  /** O desenho da arma da outra mão, nas de par. */
  par: boolean
  escala: number
  t: number
  /** Os projéteis que já saíram (a flecha some do arco). */
  disparados: Set<string>
  /** A flecha da outra mão (o `flecha` da pose): 0 na aljava, 1 na mão, 2 na corda. */
  flecha: number
  /** A aljava nas costas, no mundo (o referencial dela: a boca na origem, +X pro fundo). */
  aljava: THREE.Matrix4 | null
}

/** A arma solta que faz o golpe: o grupo (fora do esqueleto, posto a cada quadro) e o que muda nele. */
export interface ArmaSolta {
  grupo: THREE.Group
  /** As partes que seguem a pegada; o resto (a corrente, a cabeça, a corda) o `desenhar` põe no mundo. */
  rigida: THREE.Object3D
  desenhar?: (estado: EstadoDoDesenho) => void
  liberar?: () => void
}

export interface ArmaNova {
  id: string
  peca: TipoDaPeca
  /** A mão da pegada. */
  lado: Lado
  /** As partes da arma no referencial dela, como ela fica vestida (nas flexíveis, com a corrente pendurada). */
  pecas: () => PecaDaArma[]
  /** Como fica na mão parada: ao longo do braço pros dedos (a espada) ou pro ombro, com a cabeça em cima quando o braço
   * desce (as hastes, como o cajado). `giro`: em volta do eixo da arma. `desloca`: a pegada anda ao longo dela. */
  naMao: { eixo: 'dedos' | 'ombro'; giro?: number; desloca?: number }
  /** Guardada fora do golpe (nas costas, no cinto): o osso e a matriz do referencial dela no espaço do modelo. Sem ela,
   * fica sempre na mão. */
  guardada?: { osso: string; matriz: () => THREE.Matrix4; saque?: SaqueDasCostas; debaixoDaCapa?: DebaixoDaCapa }
  /** O que fica nas costas o tempo todo, também no golpe (a aljava do arco): o osso e o referencial no espaço do modelo
   * (a boca na origem, +X descendo pro fundo, o rumo em que as flechas entram; +Y pra fora das costas), e as partes nele.
   * `colisores`: as cápsulas em que o pano da capa esbarra (no referencial dela); com capa, ela se afasta das costas
   * (`AFASTA_DA_CAPA`, em equipamentos.ts) e fica por cima do pano. */
  aljava?: { osso: string; matriz: () => THREE.Matrix4; pecas: () => PecaDaArma[]; colisores?: { a: [number, number, number]; b: [number, number, number]; raio: number }[] }
  /** No cavalo, o que a arma mira é o cavaleiro (o peito e a cabeça dele), não o animal. */
  miraNoCavaleiro?: boolean
  /** Nas armas de par: a outra fica na outra mão, espelhada. */
  emPar?: boolean
  /** O X da segunda pegada (as de duas mãos), no referencial da arma. */
  segundaPegada?: number
  /** O X do que acerta (a ponta da lâmina, o meio da cabeça). */
  ponta: number
  /** A arma solta do golpe, nas cores da peça. Sem ela, as mesmas partes numa malha por papel. */
  solta?: (materiais: Record<Papel, THREE.Material>) => ArmaSolta
  /** Os projéteis (a flecha, um leque), nas cores da peça, no referencial deles (+X pra frente). */
  projetil?: (qual: string, materiais: Record<Papel, THREE.Material>) => THREE.Object3D
  /** O peso no golpe que pesa (1 é a espada). */
  peso: number
  /** O expositor: o giro da arma deitada e o tamanho na vitrine. */
  expositor: { giro: V3; escala?: number }
  golpe: Coreografia
}

/** O que a arma vestida deixa na peça (`userData.armaNova`, em vestirPeca): as malhas dela, que o golpe esconde, e as
 * mãos que a seguram parada (nenhuma, se guardada). */
export interface ArmaNovaVestida {
  id: string
  malhas: THREE.Object3D[]
  maos: Lado[]
}

// --- as formas, no referencial da arma ----------------------------------------------------------------------------

/** Um cilindro deitado em X, de `de` a `ate`, com o raio `r0` em `de` e `r1` em `ate`. */
export function cilindroEmX(r0: number, r1: number, de: number, ate: number, lados = 10): THREE.BufferGeometry {
  return new THREE.CylinderGeometry(r1, r0, Math.abs(ate - de), lados).rotateZ(-Math.PI / 2).translate((de + ate) / 2, 0, 0)
}

/** Um anel em volta do eixo X, em `x`. */
export function anelEmX(raio: number, grossura: number, x: number, lados = 14): THREE.BufferGeometry {
  return new THREE.TorusGeometry(raio, grossura, 5, lados).rotateY(Math.PI / 2).translate(x, 0, 0)
}

export function esferaEm(raio: number, x: number, y = 0, z = 0, w = 10, h = 7): THREE.BufferGeometry {
  return new THREE.SphereGeometry(raio, w, h).translate(x, y, z)
}

export function caixaEm(sx: number, sy: number, sz: number, x: number, y = 0, z = 0): THREE.BufferGeometry {
  return new THREE.BoxGeometry(sx, sy, sz).translate(x, y, z)
}

/** Um cone em X: a base em `de`, a ponta em `ate`. */
export function coneEmX(raio: number, de: number, ate: number, lados = 8): THREE.BufferGeometry {
  const altura = ate - de
  return new THREE.ConeGeometry(raio, Math.abs(altura), lados).rotateZ(altura > 0 ? -Math.PI / 2 : Math.PI / 2).translate((de + ate) / 2, 0, 0)
}

/** Uma chapa (a lâmina, a ponta da alabarda, o leque): o contorno no plano XY, com a grossura em Z e o fio afinando. */
export function chapa(contorno: [number, number][], grossura: number, bisel = grossura * 0.45): THREE.BufferGeometry {
  const forma = new THREE.Shape(contorno.map(([x, y]) => new THREE.Vector2(x, y)))
  const geo = new THREE.ExtrudeGeometry(forma, { depth: Math.max(1e-4, grossura - 2 * bisel), bevelEnabled: bisel > 0, bevelThickness: bisel, bevelSize: bisel * 0.6, bevelSegments: 1, curveSegments: 4 })
  geo.translate(0, 0, -(grossura - 2 * bisel) / 2)
  return geo
}

/** Um tubo por uma linha de pontos (a curva do báculo, o arco), com o raio de cada ponto. */
export function tuboPor(pontos: V3[], raios: number[] | number, lados = 8): THREE.BufferGeometry {
  const curva = new THREE.CatmullRomCurve3(pontos.map((p) => new THREE.Vector3(...p)))
  const passos = Math.max(4, pontos.length * 3)
  const geo = new THREE.TubeGeometry(curva, passos, 1, lados, false)
  // o raio de cada anel, pelo ponto mais perto da linha
  const raio = (u: number) => {
    if (typeof raios === 'number') return raios
    const i = u * (raios.length - 1)
    const a = Math.floor(i)
    return THREE.MathUtils.lerp(raios[a], raios[Math.min(raios.length - 1, a + 1)], i - a)
  }
  const pos = geo.attributes.position
  const anel = lados + 1
  for (let i = 0; i <= passos; i++) {
    const u = i / passos
    const centro = curva.getPointAt(u)
    const r = raio(u)
    for (let j = 0; j < anel; j++) {
      const k = i * anel + j
      const v = new THREE.Vector3().fromBufferAttribute(pos, k).sub(centro).multiplyScalar(r).add(centro)
      pos.setXYZ(k, v.x, v.y, v.z)
    }
  }
  geo.computeVertexNormals()
  return geo
}

/** A pegada na pose de ligação (os braços abertos, as palmas pra baixo e os polegares pra frente, +Z): o meio do punho
 * fechado, onde o cabo da espada do peão fica. */
const Y_MAO = 0.565
const X_PUNHO = 0.3775
const Z_PUNHO = 0.006

/** Do referencial da arma pro espaço do modelo, na mão `lado`, como ela fica parada (`naMao`). */
export function matrizNaMao(lado: Lado, eixo: 'dedos' | 'ombro', giro = 0, desloca = 0): THREE.Matrix4 {
  const s = lado === 'Left' ? 1 : -1
  // ao longo do braço: pros dedos é pra fora (o lado da mão); pro ombro, pra dentro
  const x = new THREE.Vector3(eixo === 'dedos' ? s : -s, 0, 0)
  // o fio pro lado do polegar (pra frente, na pose de ligação)
  const y = new THREE.Vector3(0, 0, 1)
  const z = new THREE.Vector3().crossVectors(x, y)
  const base = new THREE.Matrix4().makeBasis(x, y, z).setPosition(s * X_PUNHO, Y_MAO, Z_PUNHO)
  return base.multiply(new THREE.Matrix4().makeRotationX(giro)).multiply(new THREE.Matrix4().makeTranslation(-desloca, 0, 0))
}

/** Junta as partes iguais (o mesmo papel) e calcula as normais, pra arma pesar pouco. */
export function prontas(pecas: PecaDaArma[]): PecaDaArma[] {
  for (const p of pecas) {
    if (!p.geo.attributes.normal) p.geo.computeVertexNormals()
  }
  return pecas
}

/** Uma vez por arma: as formas são feitas na primeira vez e servem a todas as peças. */
export function umaVez<T>(montar: () => T): () => T {
  let feito: T | null = null
  return () => (feito ??= montar())
}

/** Com capa, a aljava se afasta das costas o tanto do pano (a capa fica a 0,112 delas, bem no eixo da aljava, e uma
 * atravessava a outra; visto pelo usuário, 2/1/2027): fica por cima dele, e o pano solto esbarra nela. */
export const AFASTA_DA_CAPA = 0.03
/** O referencial da aljava nas costas, `afasta` mais longe delas. */
export function aljavaNoLugar(aljava: NonNullable<ArmaNova['aljava']>, afasta = 0): THREE.Matrix4 {
  return new THREE.Matrix4().makeTranslation(0, 0, -afasta).multiply(aljava.matriz())
}
