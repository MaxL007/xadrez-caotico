import * as THREE from 'three'

// Os ossos das peças RPG, o mesmo esqueleto do Mixamo nas seis: achar pelo nome, girar no mundo e levar uma mão ou um
// pé até um ponto, por cima do clipe que está tocando. Servem à marreta da torre e à luta sem arma.

export function ossoRPG(mesh: THREE.Object3D, nome: string): THREE.Object3D | undefined {
  return mesh.getObjectByName(`mixamorig${nome}`) ?? mesh.getObjectByName(`mixamorig:${nome}`) ?? ossoSemPrefixo(mesh, nome)
}

/** Os ossos do cavalo (o corpo, o pescoço, as patas, o rabo) vêm sem o prefixo do Mixamo, que é só dos do cavaleiro. Só
 * ossos: um objeto qualquer com o mesmo nome não serve. */
function ossoSemPrefixo(mesh: THREE.Object3D, nome: string): THREE.Object3D | undefined {
  const osso = mesh.getObjectByName(nome)
  return osso instanceof THREE.Bone ? osso : undefined
}

/** Gira um osso por um giro dado no mundo, levando junto o que vem depois dele. */
export function girarOssoNoMundo(osso: THREE.Object3D, giro: THREE.Quaternion) {
  const pai = (osso.parent as THREE.Object3D).getWorldQuaternion(new THREE.Quaternion())
  osso.quaternion.premultiply(pai.clone().invert().multiply(giro).multiply(pai))
  osso.updateWorldMatrix(false, true)
}

/** Vira o osso pro filho dele apontar pro alvo; com `peso` menor, vai só uma parte do caminho. */
export function apontarOsso(osso: THREE.Object3D, filho: THREE.Object3D, alvo: THREE.Vector3, peso: number) {
  const base = osso.getWorldPosition(new THREE.Vector3())
  const atual = filho.getWorldPosition(new THREE.Vector3()).sub(base).normalize()
  const giro = new THREE.Quaternion().setFromUnitVectors(atual, alvo.clone().sub(base).normalize())
  girarOssoNoMundo(osso, new THREE.Quaternion().slerp(giro, peso))
}

/** Dois ossos (ombro e cotovelo, quadril e joelho) levando a ponta até `alvo`; a junta do meio dobra pro lado de
 * `dobra`, dado no espaço da peça. Longe demais, o membro estica todo na direção do alvo. */
function levarMembroAte(peca: THREE.Object3D, nomes: [string, string, string], dobraNaPeca: THREE.Vector3, alvo: THREE.Vector3, peso: number) {
  const [raiz, meio, ponta] = nomes.map((nome) => ossoRPG(peca, nome))
  if (!raiz || !meio || !ponta || peso <= 0) return
  const naRaiz = raiz.getWorldPosition(new THREE.Vector3())
  const noMeio = meio.getWorldPosition(new THREE.Vector3())
  const primeiro = naRaiz.distanceTo(noMeio)
  const segundo = noMeio.distanceTo(ponta.getWorldPosition(new THREE.Vector3()))
  const rumo = alvo.clone().sub(naRaiz)
  const distancia = Math.min(rumo.length(), (primeiro + segundo) * 0.995)
  rumo.normalize()
  const aoLongo = (primeiro * primeiro - segundo * segundo + distancia * distancia) / (2 * distancia)
  const pontaDoMeio = Math.sqrt(Math.max(0, primeiro * primeiro - aoLongo * aoLongo))
  const dobra = dobraNaPeca.clone().transformDirection(peca.matrixWorld)
  dobra.addScaledVector(rumo, -dobra.dot(rumo)).normalize()
  const destinoDoMeio = naRaiz.clone().addScaledVector(rumo, aoLongo).addScaledVector(dobra, pontaDoMeio)
  apontarOsso(raiz, meio, destinoDoMeio, peso)
  apontarOsso(meio, ponta, naRaiz.clone().addScaledVector(rumo, distancia), peso)
}

/** Leva a mão até `alvo` dobrando o cotovelo pra fora e pra baixo, como um braço de verdade. `dobra` (no espaço da peça)
 * troca o lado pra onde o cotovelo vai. */
export function levarBracoAte(peca: THREE.Object3D, lado: 'Left' | 'Right', alvo: THREE.Vector3, peso: number, dobra?: THREE.Vector3) {
  levarMembroAte(peca, [`${lado}Arm`, `${lado}ForeArm`, `${lado}Hand`], dobra ?? new THREE.Vector3(lado === 'Right' ? -1 : 1, -0.8, -0.4), alvo, peso)
}

/** Pra onde o cotovelo dobra com a mão em `alvo` (no mundo), no espaço da peça: com a mão baixa, pra fora, pra baixo e
 * um pouco pra trás, como sempre; com a mão acima do ombro (por cima dele até as costas, erguida acima da cabeça), pra
 * fora, pra cima e pra frente, como um braço de verdade. Com o cotovelo sempre pra baixo, a mão que ia por cima do ombro
 * até a arma nas costas dobrava o braço ao contrário e girava o pulso até meia volta (visto pelo usuário, 2/1/2027). */
export function dobraDoCotovelo(peca: THREE.Object3D, lado: 'Left' | 'Right', alvo: THREE.Vector3): THREE.Vector3 {
  const s = lado === 'Right' ? -1 : 1
  const baixa = new THREE.Vector3(s, -0.8, -0.4)
  const ombro = ossoRPG(peca, `${lado}Arm`)
  if (!ombro) return baixa
  const daMao = peca.worldToLocal(alvo.clone()).sub(peca.worldToLocal(ombro.getWorldPosition(new THREE.Vector3())))
  const escala = peca.scale.y || 1
  const alta = THREE.MathUtils.smoothstep(daMao.y / escala, -0.02, 0.12)
  return baixa.lerp(new THREE.Vector3(s * 0.75, 0.65, 0.45), alta)
}

/** A dobradiça do joelho, no osso da canela (o mesmo esqueleto nas seis peças e no cavaleiro): o osso aponta pro +Y e
 * dobra em volta do -X (medido nos clipes: o andar, a corrida, o mortal). */
const DOBRADICA_DO_JOELHO = new THREE.Vector3(-1, 0, 0)
/** Pra onde o joelho aponta, no espaço do quadril (e da peça): pra frente, um pouco pra cima e pra fora. */
const POLO_DO_JOELHO = { fora: 0.15, cima: 0.45, frente: 1, doQuadril: 0.7 }

/**
 * Leva o pé até `alvo` com o joelho dobrando pra frente e pra cima, como um joelho de verdade: a canela só dobra na
 * dobradiça dela e a coxa gira pro joelho apontar pra frente do quadril (pesando também a frente da peça). Antes, cada
 * osso girava pelo caminho mais curto a partir do clipe, e a canela dobrava de lado: 8° a 17° agachado, 24° num chute
 * alto e até 53° com o quadril girado, a perna parecendo quebrada (visto pelo usuário, 2/1/2027).
 */
export function levarPernaAte(peca: THREE.Object3D, lado: 'Left' | 'Right', alvo: THREE.Vector3, peso: number) {
  const coxa = ossoRPG(peca, `${lado}UpLeg`)
  const canela = ossoRPG(peca, `${lado}Leg`)
  const pe = ossoRPG(peca, `${lado}Foot`)
  const quadril = coxa?.parent
  if (!coxa || !canela || !pe || !quadril || peso <= 0) return
  const naRaiz = coxa.getWorldPosition(_raiz)
  const noJoelho = canela.getWorldPosition(_joelho)
  const primeiro = naRaiz.distanceTo(noJoelho)
  const segundo = noJoelho.distanceTo(pe.getWorldPosition(_tornozelo))
  const rumo = _rumo.subVectors(alvo, naRaiz)
  if (primeiro < 1e-6 || segundo < 1e-6 || rumo.lengthSq() < 1e-12) return
  const distancia = THREE.MathUtils.clamp(rumo.length(), Math.abs(primeiro - segundo) + 1e-4, (primeiro + segundo) * 0.995)
  rumo.normalize()
  // o quanto o joelho dobra (0 é a perna esticada), e a canela dobrada só na dobradiça
  const cosDoJoelho = THREE.MathUtils.clamp((primeiro * primeiro + segundo * segundo - distancia * distancia) / (2 * primeiro * segundo), -1, 1)
  const giroDaCanela = _giroDaCanela.setFromAxisAngle(DOBRADICA_DO_JOELHO, Math.PI - Math.acos(cosDoJoelho))
  // no espaço da coxa: do quadril pro tornozelo, e do meio dessa reta pro joelho
  const joelhoNaCoxa = _a.copy(canela.position)
  const paraOTornozelo = _b.copy(pe.position).applyQuaternion(giroDaCanela).add(joelhoNaCoxa).normalize()
  const paraOJoelho = joelhoNaCoxa.addScaledVector(paraOTornozelo, -joelhoNaCoxa.dot(paraOTornozelo)).normalize()
  // no mundo: o joelho pra frente do quadril (e da peça), em volta da reta até o alvo
  const s = lado === 'Right' ? -1 : 1
  const { fora, cima, frente, doQuadril } = POLO_DO_JOELHO
  const polo = _polo.set(s * fora, cima, frente).transformDirection(quadril.matrixWorld).multiplyScalar(doQuadril)
  polo.addScaledVector(_c.set(s * fora, cima, frente).transformDirection(peca.matrixWorld), 1 - doQuadril)
  polo.addScaledVector(rumo, -polo.dot(rumo))
  if (polo.lengthSq() < 1e-8) {
    // o alvo bem na direção do polo: o joelho fica pra onde já estava
    polo.subVectors(noJoelho, naRaiz)
    polo.addScaledVector(rumo, -polo.dot(rumo))
    if (polo.lengthSq() < 1e-8) return
  }
  polo.normalize()
  // o giro da coxa no mundo leva a reta e o joelho de um espaço pro outro
  _base.makeBasis(paraOTornozelo, paraOJoelho, _c.crossVectors(paraOTornozelo, paraOJoelho)).transpose()
  _noMundo.makeBasis(rumo, polo, _c.crossVectors(rumo, polo)).multiply(_base)
  const coxaNoMundo = _giroDaCoxa.setFromRotationMatrix(_noMundo)
  const coxaAlvo = quadril.getWorldQuaternion(_doPai).invert().multiply(coxaNoMundo)
  const noChao = peNoChao(peca, alvo)
  let quanto = Math.min(1, peso)
  if (quanto < 1 && noChao > 0.5) {
    // no meio da mistura com o clipe, o pé no chão não afunda nele: com o corpo já abaixado, o giro do clipe (o pé
    // debaixo do chão) misturado com o do alvo o enterrava (no fim do Puxão, 7 cm). O peso sobe o que precisar.
    const coxaAntes = _coxaAntes.copy(coxa.quaternion)
    const canelaAntes = _canelaAntes.copy(canela.quaternion)
    const alturaCom = (w: number) => {
      coxa.quaternion.copy(coxaAntes).slerp(coxaAlvo, w)
      canela.quaternion.copy(canelaAntes).slerp(giroDaCanela, w)
      coxa.updateWorldMatrix(false, true)
      return pe.getWorldPosition(_a).y
    }
    const chao = alvo.y - 0.004 * peca.scale.y
    if (alturaCom(quanto) < chao) {
      let baixo = quanto
      let alto = 1
      for (let i = 0; i < 7; i++) {
        const meio = (baixo + alto) / 2
        if (alturaCom(meio) < chao) baixo = meio
        else alto = meio
      }
      quanto = alto
    }
    coxa.quaternion.copy(coxaAntes)
    canela.quaternion.copy(canelaAntes)
  }
  coxa.quaternion.slerp(coxaAlvo, quanto)
  canela.quaternion.slerp(giroDaCanela, quanto)
  coxa.updateWorldMatrix(false, true)
  assentarOPe(peca, canela, pe, noChao, quanto)
}
const _coxaAntes = new THREE.Quaternion()
const _canelaAntes = new THREE.Quaternion()

/** O "pra cima" do mundo no osso do pé em pé no chão (medido no Parado, igual nas seis peças). */
const SOLA = new THREE.Vector3(0.02, 0.1, 1).normalize()
/** A altura do tornozelo acima do chão (no tamanho da peça) em que o pé está no chão, e a partir da qual está solto. */
const PE_NO_CHAO = { ate: 0.03, solto: 0.1 }
/** O tampo do tabuleiro, no mundo. */
const TAMPO = 0

/** O quanto o alvo do pé está no chão (1) ou solto (0): perto do chão da peça (a origem dela) ou do tampo (o Coliseu
 * abaixa a peça inteira no pouso e prende os pés no tabuleiro). */
function peNoChao(peca: THREE.Object3D, alvo: THREE.Vector3): number {
  const escala = _c.setFromMatrixColumn(peca.matrixWorld, 1).length() || 1
  const altura = Math.min(peca.worldToLocal(_c.copy(alvo)).y, (alvo.y - TAMPO) / escala)
  return 1 - THREE.MathUtils.smoothstep(altura, PE_NO_CHAO.ate, PE_NO_CHAO.solto)
}
/** A canela em pé o bastante pro pé assentar (o quanto ela aponta pra baixo): ajoelhado, com ela deitada, o pé segue. */
const CANELA_EM_PE = { de: 0.25, ate: 0.55 }

/** O pé no chão fica chato nele (o clipe o deixa no rumo da canela, e com a perna dobrada ele afundava de ponta ou de
 * calcanhar: 39° agachado, 57° agachado fundo, 73° com o corpo inclinado pra frente). Erguido, ou com a canela deitada,
 * segue a canela. */
function assentarOPe(peca: THREE.Object3D, canela: THREE.Object3D, pe: THREE.Object3D, noChao: number, peso: number) {
  if (noChao <= 0) return
  const cima = _polo.set(0, 1, 0).transformDirection(peca.matrixWorld)
  const rumoDaCanela = pe.getWorldPosition(_a).sub(canela.getWorldPosition(_b)).normalize()
  const quanto = noChao * THREE.MathUtils.smoothstep(-rumoDaCanela.dot(cima), CANELA_EM_PE.de, CANELA_EM_PE.ate) * peso
  if (quanto < 0.01) return
  const sola = _b.copy(SOLA).applyQuaternion(pe.getWorldQuaternion(_doPai))
  girarOssoNoMundo(pe, _giroDoPe.identity().slerp(_giroDaCoxa.setFromUnitVectors(sola, cima), quanto))
}
const _giroDoPe = new THREE.Quaternion()
const _raiz = new THREE.Vector3()
const _joelho = new THREE.Vector3()
const _tornozelo = new THREE.Vector3()
const _rumo = new THREE.Vector3()
const _polo = new THREE.Vector3()
const _a = new THREE.Vector3()
const _b = new THREE.Vector3()
const _c = new THREE.Vector3()
const _base = new THREE.Matrix4()
const _noMundo = new THREE.Matrix4()
const _giroDaCanela = new THREE.Quaternion()
const _giroDaCoxa = new THREE.Quaternion()
const _doPai = new THREE.Quaternion()

/** Um osso com o giro de um instante: o mixer só regrava um osso quando o valor do clipe muda, então a pose posta por
 * cima tem de ser desfeita antes do clipe seguinte, senão o giro de um quadro soma no do outro. */
export type OssoSalvo = [THREE.Object3D, THREE.Quaternion]

export function salvarOssos(peca: THREE.Object3D, nomes: string[]): OssoSalvo[] {
  return nomes.flatMap((nome): OssoSalvo[] => {
    const osso = ossoRPG(peca, nome)
    return osso ? [[osso, osso.quaternion.clone()]] : []
  })
}

export function restaurarOssos(ossos: OssoSalvo[]) {
  for (const [osso, posicao] of ossos) osso.quaternion.copy(posicao)
}
