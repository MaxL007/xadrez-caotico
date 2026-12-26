import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { lerp, noLugar, placa, raioDoTronco, v3, VOLTA, type Osso } from './armaduraDoTirano'
import { quantosPedacos } from './detalhe'

// As formas que as armaduras feitas já no lugar dividem, além das do Tirano (o tubo, a placa, o fio): o que deita numa
// superfície, a fivela, a cúpula que abre na boca do chapéu, as cintas em volta do tronco, os punhos, os canos das botas
// e os painéis pendurados do quadril. As medidas são as do corpo de todas as peças, no espaço do modelo (frente em +Z,
// braço esquerdo em +X, braços abertos na pose de ligação).

/** Uma forma pronta levada a um lugar com os eixos dados: o X dela no rumo `x`, o Z na `normal` (pra fora) e o Y no
 * que sobra. Pra o que deita numa superfície seguindo uma tira. */
export function orientado(geo: THREE.BufferGeometry, centro: THREE.Vector3, x: THREE.Vector3, normal: THREE.Vector3): THREE.BufferGeometry {
  if (geo.getAttribute('uv')) geo.deleteAttribute('uv')
  const z = normal.clone().normalize()
  const xx = x.clone().addScaledVector(z, -x.dot(z)).normalize()
  const y = new THREE.Vector3().crossVectors(z, xx)
  geo.applyMatrix4(new THREE.Matrix4().makeBasis(xx, y, z).setPosition(centro))
  return geo
}

/** A fivela: um quadrado dourado (o toro de quatro lados), deitado no plano XY. */
export const fivela = (tamanho: number, grossura: number) => new THREE.TorusGeometry(tamanho, grossura, 4, 4).rotateZ(Math.PI / 4)

/** Uma caixa de cantos redondos no lugar. */
export const caixa = (largura: number, altura: number, fundo: number, raio: number, pos: THREE.Vector3, giro: [number, number, number] = [0, 0, 0]) =>
  noLugar(new RoundedBoxGeometry(largura, altura, fundo, quantosPedacos(2, 1), Math.min(raio, largura / 2, altura / 2, fundo / 2) * 0.999), pos, giro)

/** Uma esfera achatada no lugar (botões, contas, pedras). */
export const conta = (raio: number, pos: THREE.Vector3, escala: [number, number, number] = [1, 1, 1], giro: [number, number, number] = [0, 0, 0]) =>
  noLugar(new THREE.SphereGeometry(raio, quantosPedacos(10, 6), quantosPedacos(8, 4)), pos, giro, escala)

/** Um cone que sai de `base` no rumo dado (os tufos de pelo, as franjas). */
export function ponta(raio: number, comprimento: number, base: THREE.Vector3, rumo: THREE.Vector3, lados = 5): THREE.BufferGeometry {
  const geo = new THREE.ConeGeometry(raio, comprimento, lados).translate(0, comprimento / 2, 0)
  geo.deleteAttribute('uv')
  geo.applyMatrix4(new THREE.Matrix4().compose(base, new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), rumo.clone().normalize()), v3(1, 1, 1)))
  return geo
}

/** Um bastão reto de `a` a `b`. */
export function bastao(raio: number, a: THREE.Vector3, b: THREE.Vector3, lados = 6): THREE.BufferGeometry {
  const d = b.clone().sub(a)
  const geo = new THREE.CylinderGeometry(raio, raio, d.length(), lados)
  geo.deleteAttribute('uv')
  geo.applyMatrix4(new THREE.Matrix4().compose(a.clone().lerp(b, 0.5), new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), d.normalize()), v3(1, 1, 1)))
  return geo
}

/** Uma engrenagem deitada no plano XY (o eixo em Z), com os dentes em trapézio, o furo do meio e os furos de alívio.
 * Leve-a ao lugar com `orientado`. */
export function engrenagem(raio: number, dentes: number, grossura: number, { furo = 0.25, alivios = 0, dente = 0.18 } = {}): THREE.BufferGeometry {
  const fundo = raio * (1 - dente)
  const passo = VOLTA / dentes
  const forma = new THREE.Shape()
  for (let i = 0; i < dentes; i++) {
    const a = i * passo
    const pontos: [number, number][] = [
      [a, fundo],
      [a + passo * 0.2, raio],
      [a + passo * 0.5, raio],
      [a + passo * 0.7, fundo],
    ]
    pontos.forEach(([ang, r], k) => {
      const x = Math.cos(ang) * r
      const y = Math.sin(ang) * r
      if (i === 0 && k === 0) forma.moveTo(x, y)
      else forma.lineTo(x, y)
    })
  }
  forma.closePath()
  const buraco = (cx: number, cy: number, r: number) => {
    const b = new THREE.Path()
    b.absarc(cx, cy, r, 0, VOLTA, true)
    forma.holes.push(b)
  }
  if (furo > 0) buraco(0, 0, raio * furo)
  for (let i = 0; i < alivios; i++) {
    const a = (i / alivios) * VOLTA + passo / 4
    const meio = (raio * furo + fundo) / 2
    buraco(Math.cos(a) * meio, Math.sin(a) * meio, (fundo - raio * furo) * 0.28)
  }
  const geo = new THREE.ExtrudeGeometry(forma, { depth: grossura, bevelEnabled: false, curveSegments: 8 }).translate(0, 0, -grossura / 2)
  geo.deleteAttribute('uv')
  return geo
}

/** Um rebite: a cabecinha redonda. */
export const rebite = (pos: THREE.Vector3, raio = 0.0028) => noLugar(new THREE.SphereGeometry(raio, quantosPedacos(6, 4), quantosPedacos(4, 2)), pos)

/** Um mostrador (o manômetro) deitado na superfície: o aro na coroa, o fundo claro de couro, as marcas da escala, o
 * ponteiro aceso e o pino do meio. Devolve as geometrias com o papel de cada uma. */
export function mostrador(raio: number, centro: THREE.Vector3, normal: THREE.Vector3, x = v3(1, 0, 0), giroDoPonteiro = 0.7): [THREE.BufferGeometry, 'coroa' | 'palha' | 'vidro' | 'brilho'][] {
  const n = normal.clone().normalize()
  const em = (geo: THREE.BufferGeometry, fora: number) => orientado(geo, centro.clone().addScaledVector(n, fora), x, n)
  const ponteiro = new THREE.BoxGeometry(raio * 0.16, raio * 0.82, raio * 0.08).translate(0, raio * 0.33, 0).rotateZ(-giroDoPonteiro)
  const marcas = Array.from({ length: 7 }, (_, i) => {
    const a = lerp(-2.2, 2.2, i / 6)
    return [em(new THREE.BoxGeometry(raio * 0.07, raio * 0.2, raio * 0.06).translate(0, raio * 0.62, 0).rotateZ(a), raio * 0.56), 'vidro'] as [THREE.BufferGeometry, 'vidro']
  })
  return [
    [em(new THREE.CylinderGeometry(raio, raio, raio * 0.5, 18).rotateX(Math.PI / 2), raio * 0.25), 'coroa'],
    [em(new THREE.CylinderGeometry(raio * 0.82, raio * 0.82, raio * 0.2, 18).rotateX(Math.PI / 2), raio * 0.45), 'palha'],
    ...marcas,
    [em(ponteiro, raio * 0.6), 'brilho'],
    [em(new THREE.SphereGeometry(raio * 0.15, 6, 4), raio * 0.6), 'coroa'],
  ]
}

type Ponto = (u: number, v: number, mais?: number) => THREE.Vector3

/** Os pontos de uma volta fechada da placa (pra um fio fechado): ao longo de u, com v fixo, sem repetir o primeiro. */
export const volta = (ponto: Ponto, v: number, n: number, mais = 0) => Array.from({ length: n }, (_, i) => ponto(i / n, v, mais))
/** Os pontos de uma borda da placa ao longo de u (com v fixo), de `de` a `ate`. */
export const aoLongoDeU = (ponto: Ponto, v: number, n: number, mais = 0, de = 0, ate = 1) => Array.from({ length: n + 1 }, (_, i) => ponto(lerp(de, ate, i / n), v, mais))
/** Os pontos de uma linha da placa ao longo de v (com u fixo), de `de` a `ate`. */
export const aoLongoDeV = (ponto: Ponto, u: number, n: number, mais = 0, de = 0, ate = 1) => Array.from({ length: n + 1 }, (_, i) => ponto(u, lerp(de, ate, i / n), mais))

/** A placa cortada em `n` faixas ao longo de um eixo (pra listras de duas cores: o chamador dá o papel de cada uma). */
export function emFaixas(n: number, eixo: 'u' | 'v', ponto: Ponto, { nu = 24, nv = 8, espessura = 0.004, fechadoU = false } = {}): THREE.BufferGeometry[] {
  return Array.from({ length: n }, (_, i) => {
    const de = i / n
    const ate = (i + 1) / n
    if (eixo === 'v') return placa(nu, Math.max(1, Math.ceil(nv / n)), (u, v) => ponto(u, lerp(de, ate, v)), espessura, fechadoU)
    return placa(Math.max(1, Math.ceil(nu / n)), nv, (u, v) => ponto(lerp(de, ate, u), v), espessura)
  })
}

// --- a cabeça ----------------------------------------------------------------------------------------
export interface Cupula {
  centro: number
  /** O alto da cúpula: a boca do chapéu, ou o alto dela fechada. */
  yDoAlto: number
  /** O raio da cúpula em cada altura. */
  raioEm: (y: number) => number
}

/** A cúpula de um capacete (ou de um capuz, ou da copa de um chapéu): meia elipse em volta da cabeça que, na peça, passa
 * pela boca do chapéu ([y, raio]) e abre ali, pra o que diz qual peça é sair por ela; sem a boca (o expositor), fecha
 * em cima. Embaixo do meio, abre (ou fecha, negativo) `abreEmbaixo` por unidade que desce. */
export function cupula(boca: [number, number] | undefined, { centro = 0.7, raio = 0.086, fechada = 0.1, abreEmbaixo = 0.12 } = {}): Cupula {
  const abertura = boca ? boca[1] - 0.003 : 0.003
  const altura = boca ? (boca[0] - centro) / Math.sqrt(1 - (boca[1] / raio) ** 2) : fechada
  const yDoAlto = centro + altura * Math.sqrt(1 - (abertura / raio) ** 2)
  const raioEm = (y: number) => (y >= centro ? raio * Math.sqrt(Math.max(0, 1 - ((y - centro) / altura) ** 2)) : raio + (centro - y) * abreEmbaixo)
  return { centro, yDoAlto, raioEm }
}

/** O ponto da casca da cúpula (u dá a volta, com a frente em u = 0,5; v sobe da borda de baixo até o alto), com o
 * relevo dado. */
export const pontoDaCupula =
  (c: Cupula, baixo: (a: number) => number, relevo: (a: number, y: number) => number = () => 0) =>
  (u: number, v: number, mais = 0) => {
    const a = (u - 0.5) * VOLTA
    const y = lerp(baixo(a), c.yDoAlto, v)
    const r = c.raioEm(y) + relevo(a, y) + mais
    return v3(Math.sin(a) * r, y, Math.cos(a) * r)
  }

// --- o tronco ----------------------------------------------------------------------------------------
/** Um ponto em volta do tronco: o ângulo (0 na frente, π/2 do lado esquerdo), a altura e a folga. */
export const noTronco = (a: number, y: number, folga: number) => {
  const r = raioDoTronco(y) + folga
  return v3(Math.sin(a) * r, y, Math.cos(a) * r)
}

/** Uma cinta em volta do tronco, de y0 a y1, com a folga (que pode variar com o ângulo e a altura). */
export function cintaNoTronco(y0: number, y1: number, folga: number | ((a: number, y: number) => number), { nu = 40, nv = 2, espessura = 0.004 } = {}): THREE.BufferGeometry {
  const f = typeof folga === 'number' ? () => folga : folga
  return placa(
    nu,
    nv,
    (u, v) => {
      const a = (u - 0.5) * VOLTA
      const y = lerp(y0, y1, v)
      return noTronco(a, y, f(a, y))
    },
    espessura,
    true,
  )
}

/** Um ponto de um painel pendurado do quadril (a saia de placas, o avental, a aba do casaco): centrado no ângulo `a0`,
 * com a meia abertura `meia` (rad), de `alto` até `baixo`, no raio `r0` em cima e abrindo `abre` por unidade que desce. */
export const pontoDoPainel =
  (a0: number, meia: number, alto: number, baixo: number | ((u: number) => number), r0: number, abre: number, relevo: (u: number, v: number) => number = () => 0) =>
  (u: number, v: number, mais = 0) => {
    const a = a0 + (u - 0.5) * 2 * meia
    const y = lerp(typeof baixo === 'number' ? baixo : baixo(u), alto, v)
    const r = r0 + (alto - y) * abre + relevo(u, v) + mais
    return v3(Math.sin(a) * r, y, Math.cos(a) * r)
  }

/** O osso de um painel pendurado no ângulo a0: no meio da frente e das costas, o quadril; dos lados, a coxa daquele
 * lado misturada com o quadril, pra acompanhar o passo. */
export const ossoDoPainel = (a0: number): Osso =>
  Math.abs(Math.sin(a0)) < 0.3 ? 'Hips' : { baixo: `${Math.sin(a0) > 0 ? 'Left' : 'Right'}UpLeg`, alto: 'Hips', y0: 0.28, y1: 0.38 }

/** O que fica entre o pescoço e a cabeça: em cima segue a cabeça, embaixo o peito. */
export const PESCOCO: Osso = { baixo: 'Spine2', alto: 'Head', y0: 0.6, y1: 0.69 }

/** Lâminas sobrepostas (as placas da armadura de lâminas): o quanto a superfície sai em cada altura, um dente de serra
 * que sai embaixo de cada lâmina. */
export const laminas = (y: number, topo: number, altura: number, quanto: number) => quanto * (((((topo - y) / altura) % 1) + 1) % 1)

// --- os braços ---------------------------------------------------------------------------------------
export const Y_DA_MAO = 0.565
/** Em volta do braço aberto (ao longo de X), com a face de fora pra fora nos dois lados: u dá a volta. */
export const emVoltaDoBraco = (s: number, x: number, r: number, u: number, y = Y_DA_MAO) => {
  const a = s * (u - 0.5) * VOLTA
  return v3(s * x, y + r * Math.sin(a), r * Math.cos(a))
}
/** O ângulo (no `emVoltaDoBraco`) de cima do braço. */
export const uDeCimaDoBraco = (s: number) => 0.5 + s * 0.25

/** Um punho em volta do antebraço, da mão (x0, raio r0) até o cotovelo (x1, raio r1). */
export function punho(s: number, x0: number, x1: number, r0: number, r1: number, { espessura = 0.005, nu = 16, nv = 3, relevo = (_u: number, _v: number): number => 0 } = {}): THREE.BufferGeometry {
  return placa(nu, nv, (u, v) => emVoltaDoBraco(s, lerp(x0, x1, v), lerp(r0, r1, v) + relevo(u, v), u), espessura, true)
}

// --- as pernas ---------------------------------------------------------------------------------------
/** O meio da canela em cada altura, do joelho ao pé (a perna desce um pouco pra fora). */
export const meioDaCanela = (s: number, y: number) => s * (0.07 + (0.179 - y) * 0.208)
export const emVoltaDaCanela = (s: number, y: number, r: number, u: number) => {
  const a = (u - 0.5) * VOLTA
  return v3(meioDaCanela(s, y) + Math.sin(a) * r, y, Math.cos(a) * r)
}
/** Um cano em volta da canela, de y0 a y1, com o raio em cada altura e ângulo. */
export function cano(s: number, y0: number, y1: number, raio: (y: number, a: number) => number, { espessura = 0.005, nu = 20, nv = 4 } = {}): THREE.BufferGeometry {
  return placa(
    nu,
    nv,
    (u, v) => {
      const y = lerp(y0, y1, v)
      return emVoltaDaCanela(s, y, raio(y, (u - 0.5) * VOLTA), u)
    },
    espessura,
    true,
  )
}

/** A coxa, de 0,198 a 0,355: o meio e os raios de lado e de frente em cada altura (como a calça do Tirano). */
const vDaCoxa = (y: number) => (y - 0.198) / (0.355 - 0.198)
export const meioDaCoxa = (s: number, y: number) => s * lerp(0.066, 0.05, vDaCoxa(y))
export const emVoltaDaCoxa = (s: number, y: number, mais: number, u: number) => {
  const a = (u - 0.5) * VOLTA
  const t = vDaCoxa(y)
  return v3(meioDaCoxa(s, y) + Math.sin(a) * (lerp(0.053, 0.045, t) + mais), y, Math.cos(a) * (lerp(0.057, 0.051, t) + mais))
}
/** O pano em volta da coxa, de y0 a y1, com a folga em cada altura e ângulo. */
export function naCoxa(s: number, y0: number, y1: number, folga: (y: number, a: number) => number, { espessura = 0.004, nu = 24, nv = 6 } = {}): THREE.BufferGeometry {
  return placa(
    nu,
    nv,
    (u, v) => {
      const y = lerp(y0, y1, v)
      return emVoltaDaCoxa(s, y, folga(y, (u - 0.5) * VOLTA), u)
    },
    espessura,
    true,
  )
}
