import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { MateriaisDaPeca } from './equipamentos'

// As armas da torre (marreta, machado e maça), em pedaços com o papel de cada um na cor da peça. A mesma montagem serve à
// arma da mão, no golpe (criarMarreta, em combate/marreta.ts), e à das costas, que a torre carrega sempre (vestirPeca):
// assim a que sai das costas é igual à que estava lá.

export const ARMAS_DA_TORRE = ['marreta', 'machado', 'maca']
export const COMPRIMENTO_CABO_MARRETA = 0.72

export interface PedacoDaArma {
  geo: THREE.BufferGeometry
  papel: keyof MateriaisDaPeca
  /** Onde o pedaço fica na arma: a ponta do cabo na origem, o cabo pra cima (+Y) e as faces da cabeça em Z. */
  matriz: THREE.Matrix4
}

const geoCaboMarreta = new THREE.CylinderGeometry(0.017, 0.022, COMPRIMENTO_CABO_MARRETA + 0.05, 16)
/** O raio do cabo a `t` da ponta de baixo, ao longo dele: a pegada embaixo, e depois o cabo afinando até a cabeça. */
export const raioDoCaboDaTorre = (t: number) => (t < 0.21 ? 0.026 : 0.022 - ((t + 0.025) / (COMPRIMENTO_CABO_MARRETA + 0.05)) * 0.005)
const geoPegadaMarreta = new THREE.CylinderGeometry(0.026, 0.026, 0.22, 16)
const geoPonteiraMarreta = new THREE.SphereGeometry(0.034, 16, 12)
const geoCabecaMarreta = new RoundedBoxGeometry(0.25, 0.25, 0.36, 3, 0.03)
const geoCintaMarreta = new RoundedBoxGeometry(0.265, 0.265, 0.04, 2, 0.012)
const geoFaceMarreta = new RoundedBoxGeometry(0.27, 0.27, 0.05, 2, 0.015)
const geoAmeiaMarreta = new RoundedBoxGeometry(0.075, 0.075, 0.06, 2, 0.012)
const geoGemaMarreta = new THREE.SphereGeometry(0.036, 16, 12)
const geoPontaDaArma = new THREE.ConeGeometry(0.035, 0.11, 8)

/** A lâmina do machado em meia-lua, no plano do golpe (Y pra cima, Z pra frente): a curva de fora é o fio, a de
 * dentro abraça o cabo. `espessura` em X. */
function laminaMeiaLua(espessura: number, raioFora: number, raioDentro: number): THREE.BufferGeometry {
  const forma = new THREE.Shape()
  const abertura = THREE.MathUtils.degToRad(68)
  // a curva de fora, centrada um pouco atrás do cabo, e a de dentro voltando, mais perto
  forma.absarc(0.04, 0, raioFora, -abertura, abertura, false)
  forma.absarc(-0.02, 0, raioDentro, abertura * 0.95, -abertura * 0.95, true)
  forma.closePath()
  const geo = new THREE.ExtrudeGeometry(forma, { depth: espessura, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1, curveSegments: 24 })
  // a forma foi desenhada com X pra frente: vira pra Z, e a espessura fica em X, centrada no cabo
  geo.rotateY(-Math.PI / 2)
  geo.translate(espessura / 2, 0, 0)
  return geo
}

/** O fio dourado acompanhando a curva da lâmina. */
function filoMeiaLua(): THREE.BufferGeometry {
  const abertura = THREE.MathUtils.degToRad(68)
  const geo = new THREE.TorusGeometry(0.2, 0.009, 6, 32, abertura * 2)
  geo.rotateZ(-abertura)
  geo.translate(0.04, 0, 0)
  // no mesmo plano da lâmina: X da forma vira Z
  geo.rotateY(-Math.PI / 2)
  return geo
}

/** Os pedaços da arma: o cabo com a pegada e a ponteira, e a cabeça de cada uma. A marreta tem as ameias da torre nas
 * duas faces; o machado, a lâmina em meia-lua com o fio dourado e uma ponta atrás; a maça, a bola com os espinhos. */
export function pedacosDaArmaDaTorre(arma = 'marreta'): PedacoDaArma[] {
  const topo = COMPRIMENTO_CABO_MARRETA
  const em = (x: number, y: number, z: number) => new THREE.Matrix4().makeTranslation(x, y, z)
  const pedacos: PedacoDaArma[] = [
    { geo: geoCaboMarreta, papel: 'detalhe', matriz: em(0, topo / 2, 0) },
    { geo: geoPegadaMarreta, papel: 'armadura', matriz: em(0, 0.1, 0) },
    { geo: geoPonteiraMarreta, papel: 'coroa', matriz: em(0, -0.01, 0) },
  ]
  if (arma === 'machado') {
    // a lâmina em meia-lua bate pra frente, onde a marreta bate com a face
    pedacos.push(
      { geo: new RoundedBoxGeometry(0.12, 0.15, 0.13, 2, 0.02), papel: 'armadura', matriz: em(0, topo, 0) },
      { geo: laminaMeiaLua(0.03, 0.2, 0.15), papel: 'lamina', matriz: em(0, topo, 0) },
      { geo: filoMeiaLua(), papel: 'coroa', matriz: em(0, topo, 0) },
      { geo: geoGemaMarreta, papel: 'brilho', matriz: em(0.065, topo, 0) },
      { geo: geoGemaMarreta, papel: 'brilho', matriz: em(-0.065, topo, 0) },
    )
  } else if (arma === 'maca') {
    pedacos.push(
      { geo: new THREE.SphereGeometry(0.15, 16, 12), papel: 'armadura', matriz: em(0, topo, 0) },
      { geo: new THREE.CylinderGeometry(0.155, 0.155, 0.03, 16), papel: 'coroa', matriz: em(0, topo, 0) },
    )
  } else {
    pedacos.push(
      { geo: geoCabecaMarreta, papel: 'armadura', matriz: em(0, topo, 0) },
      { geo: geoCintaMarreta, papel: 'coroa', matriz: em(0, topo, 0) },
      { geo: geoFaceMarreta, papel: 'detalhe', matriz: em(0, topo, 0.175) },
      { geo: geoFaceMarreta, papel: 'detalhe', matriz: em(0, topo, -0.175) },
      { geo: geoGemaMarreta, papel: 'brilho', matriz: em(0.13, topo, 0) },
      { geo: geoGemaMarreta, papel: 'brilho', matriz: em(-0.13, topo, 0) },
    )
    // as ameias, nos quatro cantos de cada face
    for (const face of [1, -1]) {
      for (const x of [-0.095, 0.095]) {
        for (const y of [-0.095, 0.095]) pedacos.push({ geo: geoAmeiaMarreta, papel: 'detalhe', matriz: em(x, topo + y, face * 0.225) })
      }
    }
  }
  // pontas que saem da cabeça, cada uma apontando pra fora
  const pontas: [THREE.Vector3, keyof MateriaisDaPeca][] =
    arma === 'machado'
      ? [[new THREE.Vector3(0, 0, -1), 'detalhe']]
      : arma === 'maca'
        ? [
            [new THREE.Vector3(1, 0, 0), 'detalhe'],
            [new THREE.Vector3(-1, 0, 0), 'detalhe'],
            [new THREE.Vector3(0, 0, 1), 'detalhe'],
            [new THREE.Vector3(0, 0, -1), 'detalhe'],
            [new THREE.Vector3(0, 1, 0), 'detalhe'],
            [new THREE.Vector3(1, 0.8, 1).normalize(), 'brilho'],
            [new THREE.Vector3(-1, 0.8, -1).normalize(), 'brilho'],
            [new THREE.Vector3(1, -0.8, -1).normalize(), 'brilho'],
            [new THREE.Vector3(-1, -0.8, 1).normalize(), 'brilho'],
          ]
        : []
  const raio = arma === 'machado' ? 0.065 : 0.15
  for (const [direcao, papel] of pontas) {
    const giro = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direcao)
    const onde = new THREE.Vector3(0, topo, 0).addScaledVector(direcao, raio + 0.04)
    pedacos.push({ geo: geoPontaDaArma, papel, matriz: new THREE.Matrix4().compose(onde, giro, new THREE.Vector3(1, 1, 1)) })
  }
  return pedacos
}

/** A arma nas costas da torre (pedido do usuário, 6/12: a torre carrega a arma nas costas e saca dela na captura).
 * Atravessada, como se carrega uma arma grande: a ponta do cabo embaixo, atrás do quadril direito (o lado direito da
 * peça é o -X), e a cabeça em cima, atrás do ombro esquerdo, acima da cabeça da peça. A cabeça fica deitada nas costas
 * (as faces da marreta e a lâmina do machado pros lados), pra não sair pra trás. `longe`: o quanto a mais ela fica
 * afastada das costas (a aba do chapéu de palha). No espaço do modelo (frente em +Z). */
export const INCLINACAO_NAS_COSTAS = 0.42
export function matrizNasCostasDaTorre(longe = 0): THREE.Matrix4 {
  const giro = new THREE.Quaternion()
    .setFromAxisAngle(new THREE.Vector3(0, 0, 1), -INCLINACAO_NAS_COSTAS)
    .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2))
  return new THREE.Matrix4().compose(new THREE.Vector3(-0.085, 0.29, -0.15 - longe), giro, new THREE.Vector3(1, 1, 1))
}
