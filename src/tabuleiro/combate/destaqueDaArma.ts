import * as THREE from 'three'
import { contornoDasMalhas, type ContornoDeLuz } from '../pecas/contornoDeLuz'
import { destaqueDaFoice } from '../pecas/foiceDosCaminhos'
import { agoraDoJogo } from '../sensacao/relogioDoJogo'
import { foiceDaMao } from './foice'

// O contorno de luz (pecas/contornoDeLuz.ts) em volta da arma na mão enquanto ela é usada (pedido do usuário, 15/12):
// a Foice dos Caminhos e as armas do tipo cajado (o cajado do bispo, o cristal e a lua da rainha, o cetro do rei), no
// golpe dos cajados e nas habilidades com a arma na mão. O golpe da foice tem o dele, na foice solta (combate/foice.ts).
// Na mão, a foice usa o contorno da foice lisa, preso ao antebraço; os cajados, cascas das próprias malhas da mão, que
// seguem os ossos delas. Acende em 250 ms e some em 300 ms depois de apagado (ou de `ateMs`, se ninguém apagar), no
// relógio do jogo; só com a arma à vista (pendurada nas costas, não).

/** As armas do tipo cajado (as de mão do bispo, da rainha e do rei). */
const CAJADOS = new Set(['cajado', 'cristal', 'lua', 'cetro'])

interface Destaque {
  contorno: ContornoDeLuz
  malhas: THREE.Object3D[]
  inicio: number
  apagaEm: number
}
const destaques = new Set<Destaque>()

const sobe = (t: number, de: number, ate: number) => {
  const u = THREE.MathUtils.clamp((t - de) / (ate - de), 0, 1)
  return u * u * (3 - 2 * u)
}

/** Acende o contorno da arma na mão da peça, na cor `cor`. Devolve o que apaga; null se a arma não se destaca. */
export function destacarArmaNaMao(peca: THREE.Object3D, cor: THREE.ColorRepresentation, ateMs = 12000): (() => void) | null {
  const arma = peca.userData.arma as string | undefined
  let contorno: ContornoDeLuz
  let malhas: THREE.Object3D[]
  if (arma === 'foice') {
    const mao = foiceDaMao(peca)
    if (!mao) return null
    contorno = destaqueDaFoice(cor)
    contorno.grupo.matrixAutoUpdate = false
    contorno.grupo.matrix.copy(mao.noOsso)
    mao.antebraco.add(contorno.grupo)
    malhas = mao.malhas
  } else if (arma && CAJADOS.has(arma)) {
    const naMao = ((peca.userData.armaNaMao as THREE.Object3D[] | undefined) ?? []).filter((m): m is THREE.SkinnedMesh => m instanceof THREE.SkinnedMesh && m.visible)
    if (!naMao.length) return null
    contorno = contornoDasMalhas(naMao, cor)
    peca.add(contorno.grupo)
    malhas = naMao
  } else return null
  const inicio = agoraDoJogo()
  const destaque: Destaque = { contorno, malhas, inicio, apagaEm: inicio + ateMs }
  destaques.add(destaque)
  return () => {
    destaque.apagaEm = Math.min(destaque.apagaEm, agoraDoJogo())
  }
}

/** A cada quadro (no relógio do jogo). */
export function atualizarDestaquesDasArmas(agora: number) {
  for (const d of destaques) {
    if (agora > d.apagaEm + 300 || !d.contorno.grupo.parent) {
      d.contorno.descartar()
      destaques.delete(d)
      continue
    }
    const aVista = d.malhas.some((m) => m.visible)
    d.contorno.acender(aVista ? sobe(agora, d.inicio, d.inicio + 250) * (1 - sobe(agora, d.apagaEm, d.apagaEm + 300)) : 0, agora)
  }
}
