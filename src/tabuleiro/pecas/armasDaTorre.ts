import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { MateriaisDaPeca } from './equipamentos'

// As armas da torre (marreta, machado e maça), em pedaços com o papel de cada um na cor da peça. A mesma montagem serve à
// arma da mão, no golpe (criarMarreta, em combate/marreta.ts), e à das costas, que a torre carrega sempre (vestirPeca):
// assim a que sai das costas é igual à que estava lá.

export const ARMAS_DA_TORRE = ['marreta', 'machado', 'maca', 'martelos']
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
  if (arma === 'martelos') return pedacosDoMartelo()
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

// ---------------------------------------------------------------------------
// Os Martelos do Juízo (pedido do usuário, 12/12, com a imagem dele): dois martelos de uma mão, um em cada mão da torre.
// A forma é a da imagem, nas cores da peça: a cabeça em pé, com as duas faces que batem abertas em leque e dentadas na
// ponta, estreitas no meio, onde o aro envolve a gema; o cabo de aço com os anéis dourados, a pegada de corda trançada e
// a ponta dourada no pé. O referencial é o das outras armas da torre: o pé do cabo na origem, o cabo pra cima (+Y) e as
// faces da cabeça em Z.
// ---------------------------------------------------------------------------
/** Do pé do cabo ao meio da cabeça. */
export const CABO_DO_MARTELO = 0.4
/** Onde a mão segura, a partir do pé do cabo: no meio da corda. */
export const PEGADA_DO_MARTELO = 0.12
/** Do meio da cabeça até a ponta dos dentes de cada face. */
export const FACE_DO_MARTELO = 0.15
/** O raio do cabo a `t` do pé: a corda é mais grossa que o aço. */
export const raioDoCaboDoMartelo = (t: number) => (t > 0.06 && t < 0.2 ? 0.02 : 0.013)

/** Uma face em leque, de lado (u ao longo do cabo, v ao longo da cabeça): estreita perto da gema, aberta na ponta, reta do
 * lado de fora e curva do lado do cabo, com os dentes na ponta. Extrudada em X, centrada. */
function faceEmLeque(espessura: number): THREE.BufferGeometry {
  const forma = new THREE.Shape()
  const ponta = 0.128
  const de = -0.068
  const ate = 0.032
  forma.moveTo(0.022, 0.034)
  forma.lineTo(ate, ponta)
  // os dentes, de fora pra dentro do cabo
  const dentes = 6
  for (let i = 0; i < dentes; i++) {
    const a = ate + ((de - ate) * i) / dentes
    const b = ate + ((de - ate) * (i + 1)) / dentes
    forma.lineTo((a + b) / 2, FACE_DO_MARTELO)
    forma.lineTo(b, ponta)
  }
  // a curva do lado do cabo, fechando na gema
  forma.quadraticCurveTo(-0.012, 0.085, -0.004, 0.034)
  forma.closePath()
  const geo = new THREE.ExtrudeGeometry(forma, { depth: espessura, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 1, curveSegments: 10 })
  // a forma foi desenhada em (u, v): u vira Y (o cabo) e v vira Z (a cabeça); a espessura fica em X, centrada
  geo.translate(0, 0, -espessura / 2)
  geo.applyMatrix4(new THREE.Matrix4().set(0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1))
  return geo
}

/** A corda trançada da pegada: dois fios em hélice em volta de uma alma. */
function cordaTrancada(de: number, ate: number): THREE.BufferGeometry[] {
  const fios: THREE.BufferGeometry[] = []
  for (const fase of [0, Math.PI]) {
    const pontos: THREE.Vector3[] = []
    const voltas = 6
    for (let i = 0; i <= 72; i++) {
      const t = i / 72
      const a = fase + t * voltas * Math.PI * 2
      pontos.push(new THREE.Vector3(Math.cos(a) * 0.0135, de + (ate - de) * t, Math.sin(a) * 0.0135))
    }
    fios.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pontos), 72, 0.0065, 6, false))
  }
  return fios
}

let martelo: PedacoDaArma[] | null = null
/** Um martelo (os dois são iguais). Feito uma vez: as geometrias servem a todas as peças. */
function pedacosDoMartelo(): PedacoDaArma[] {
  if (martelo) return martelo
  const em = (x: number, y: number, z: number) => new THREE.Matrix4().makeTranslation(x, y, z)
  const cilindro = (raio: number, de: number, ate: number) => new THREE.CylinderGeometry(raio, raio, ate - de, 14)
  const no = (de: number, ate: number) => em(0, (de + ate) / 2, 0)
  const pedacos: PedacoDaArma[] = []
  const trecho = (raio: number, de: number, ate: number, papel: keyof MateriaisDaPeca) => pedacos.push({ geo: cilindro(raio, de, ate), papel, matriz: no(de, ate) })
  // a ponta dourada no pé, a faixa da cor da peça e o aço com os anéis
  const ponta = new THREE.ConeGeometry(0.017, 0.06, 10)
  ponta.rotateX(Math.PI)
  pedacos.push({ geo: ponta, papel: 'coroa', matriz: em(0, -0.03, 0) })
  trecho(0.018, 0, 0.014, 'detalhe')
  trecho(0.0125, 0.014, 0.05, 'lamina')
  trecho(0.019, 0.05, 0.062, 'coroa')
  // a pegada: a corda trançada em volta da alma
  trecho(0.0145, 0.062, 0.198, 'detalhe')
  for (const fio of cordaTrancada(0.064, 0.196)) pedacos.push({ geo: fio, papel: 'detalhe', matriz: new THREE.Matrix4() })
  trecho(0.019, 0.198, 0.21, 'coroa')
  trecho(0.012, 0.21, 0.305, 'lamina')
  trecho(0.017, 0.305, 0.316, 'coroa')
  // a cabeça: as duas faces em leque, o aro em volta e a gema no meio, com o engaste
  const topo = CABO_DO_MARTELO
  const face = faceEmLeque(0.056)
  pedacos.push({ geo: face, papel: 'coroa', matriz: em(0, topo, 0) })
  // a de baixo é a mesma, meia volta em torno do cabo (um espelho viraria as faces do avesso)
  pedacos.push({ geo: face, papel: 'coroa', matriz: em(0, topo, 0).multiply(new THREE.Matrix4().makeRotationY(Math.PI)) })
  // os vincos do leque, nas duas faces de cada lado
  const vinco = new THREE.BoxGeometry(0.004, 0.0045, 1)
  for (const lado of [1, -1]) {
    for (const x of [-0.031, 0.031]) {
      for (const u of [-0.052, -0.032, -0.012, 0.008, 0.026]) {
        const de = new THREE.Vector3(x, topo + 0.012 + u * 0.12, lado * 0.042)
        const ate = new THREE.Vector3(x, topo + u, lado * 0.124)
        const meio = de.clone().lerp(ate, 0.5)
        const giro = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), ate.clone().sub(de).normalize())
        pedacos.push({ geo: vinco, papel: 'detalhe', matriz: new THREE.Matrix4().compose(meio, giro, new THREE.Vector3(1, 1, de.distanceTo(ate))) })
      }
    }
  }
  const aro = new THREE.TorusGeometry(0.084, 0.0085, 8, 40)
  aro.rotateY(Math.PI / 2)
  pedacos.push({ geo: aro, papel: 'coroa', matriz: em(0, topo, 0) })
  const engaste = new THREE.TorusGeometry(0.037, 0.007, 8, 24)
  engaste.rotateY(Math.PI / 2)
  for (const x of [0.03, -0.03]) pedacos.push({ geo: engaste, papel: 'coroa', matriz: em(x, topo, 0) })
  pedacos.push({ geo: new THREE.SphereGeometry(0.036, 16, 12), papel: 'brilho', matriz: em(0, topo, 0).multiply(new THREE.Matrix4().makeScale(1.05, 1, 1)) })
  martelo = pedacos
  return pedacos
}

/** Os dois martelos nas costas da torre, em V: os pés dos cabos juntos atrás da cintura e as cabeças acima de cada ombro,
 * deitadas nas costas (o aro e a gema pra trás). O da direita (o -X) é o da mão direita; o da esquerda fica um pouco mais
 * pra trás, pros cabos não se atravessarem. No espaço do modelo, como `matrizNasCostasDaTorre`. */
export const ABERTURA_DOS_MARTELOS = 0.36
export function matrizDoMarteloNasCostas(lado: 'Right' | 'Left', longe = 0): THREE.Matrix4 {
  const s = lado === 'Right' ? -1 : 1
  const a = ABERTURA_DOS_MARTELOS
  const cabo = new THREE.Vector3(s * Math.sin(a), Math.cos(a), 0)
  const cabeca = new THREE.Vector3(Math.cos(a), -s * Math.sin(a), 0)
  const fora = cabo.clone().cross(cabeca)
  const base = new THREE.Vector3(s * 0.03, 0.36, (lado === 'Right' ? -0.17 : -0.195) - longe)
  return new THREE.Matrix4().makeBasis(fora, cabo, cabeca).setPosition(base)
}
