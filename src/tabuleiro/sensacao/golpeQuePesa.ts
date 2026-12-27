import * as THREE from 'three'
import type { VooDoNocaute } from '../combate/nocaute'
import { tremerTabuleiro } from '../combate/efeitosDasArmas'
import { tocarSom } from '../../som/sons'
import { PROPAGANDA } from '../../app/propaganda/ativa'
import { congelar } from './relogioDoJogo'

// "O golpe que pesa": a sensação de cada captura acompanha a importância do lance. Tomar um peão é leve, tomar a dama é
// forte, e a arma também pesa (a marreta mais que o soco). Daqui saem:
// - o congelamento no impacto (hitstop): as animações do corpo param um instante no quadro em que o golpe acerta;
// - o tremor do tabuleiro, proporcional ao peso;
// - as vozes: o grunhido de quem golpeia e o gemido de quem apanha;
// - a antecipação (o corpo recua um palmo antes do golpe) e a continuação (um passo pra trás depois).
// A câmera que chega perto, a borda escurecendo e o ambiente abafado ficam com quem desenha (vistaDaCamera e
// ChessBoard3D), avisados por `SensacaoDaPartida`. Quem pediu menos movimento não tem câmera, tremor, borda pulsando nem
// peças balançando.

let menosMovimentoEscolhido = false

/** A opção "Menos movimento" das Configurações. */
export function definirMenosMovimento(sim: boolean) {
  menosMovimentoEscolhido = sim
}

/** O pedido do sistema do aparelho, lido uma vez: a resposta acompanha a mudança sozinha, e a volta da câmera na tela
 * inicial pergunta a cada quadro. */
let pedidoDoSistema: MediaQueryList | null = null

/** Menos movimento: escolhido nas Configurações ou pedido pelo sistema do aparelho. */
// no vídeo de propaganda vale todo o movimento, mesmo com o pedido do sistema: o vídeo é pra quem vai assistir depois
export const menosMovimento = () => menosMovimentoEscolhido || (!PROPAGANDA && (pedidoDoSistema ??= window.matchMedia('(prefers-reduced-motion: reduce)')).matches)

/** O que a cena faz junto com a captura: a câmera, a borda e o ambiente (ver ChessBoard3D). */
/** O golpe inteiro: os pontos que a câmera tem de mostrar e as peças que lutam. */
export interface AreaDaLuta {
  pontos: THREE.Vector3[]
  /** De quem ataca pra vítima, no chão: a câmera olha de lado pra essa linha. */
  rumo: THREE.Vector3
  envolvidas: THREE.Object3D[]
  /** Quem ataca de perto ainda vai até a vítima: o corpo dela onde sai, e quanto do caminho já andou (0 a 1). A câmera
   * começa mostrando o caminho e vai fechando no golpe. */
  comeco?: { pontos: THREE.Vector3[]; progresso: () => number }
}

/**
 * Os pontos de uma captura que têm de aparecer: as duas peças inteiras (do chão ao alto), o lugar onde quem bate de perto
 * para e, quando o golpe joga a vítima, onde ela cai. `deLonge`: o golpe não sai do lugar (poderes, Puxão). No `jeito`:
 * `alto`, o golpe sobe acima de quem ataca (a hélice do Puxão); `parada`, a que distância da vítima quem vai até ela
 * para (o cavalo de lança para no alcance dela); `praFora`, a vítima voa alto pra fora do tabuleiro (a Expansão);
 * `recuo`, quem ataca recua até ali antes do golpe e golpeia de lá (a Ceifadora); `giro`, o raio do que gira em volta de
 * quem ataca (a foice na corrente); `martelos`, a peça cai de costas e o martelo arremessado desce nela.
 */
export function areaDaLuta(
  atacante: THREE.Object3D,
  vitima: THREE.Object3D,
  deLonge: boolean,
  joga: boolean,
  jeito: { alto?: boolean; parada?: number; praFora?: boolean; espiral?: boolean; caixao?: boolean; trovao?: boolean; salto?: boolean; coliseu?: boolean; martelos?: boolean; recuo?: { x: number; z: number }; giro?: number; quadra?: { pontos: THREE.Vector3[]; rumo: THREE.Vector3 } } = {},
): AreaDaLuta {
  const distanciaDaParada = jeito.parada ?? 0.45
  const alturaDe = (peca: THREE.Object3D) => Math.max(0.5, new THREE.Box3().setFromObject(peca).max.y)
  const daCasa = new THREE.Vector3(atacante.position.x, 0, atacante.position.z)
  const a = jeito.recuo ? new THREE.Vector3(jeito.recuo.x, 0, jeito.recuo.z) : daCasa
  const v = new THREE.Vector3(vitima.position.x, 0, vitima.position.z)
  const rumo = v.clone().sub(a)
  const distancia = rumo.length()
  if (distancia > 1e-4) rumo.divideScalar(distancia)
  const alturaA = alturaDe(atacante)
  const alturaV = alturaDe(vitima)
  const corpo = (chao: THREE.Vector3, altura: number) => [chao.clone().setY(0.02), chao.clone().setY(altura)]
  const pontos = corpo(v, alturaV)
  // de longe, quem ataca fica onde está; de perto, a luta é na casa da vítima: quem bate para na frente dela (a câmera
  // espera ele lá, em vez de mostrar o caminho)
  if (deLonge) pontos.push(...corpo(a, alturaA))
  // de onde ele sai pra recuar
  if (jeito.recuo) pontos.push(...corpo(daCasa, alturaA))
  // o que gira em volta dele, dos dois lados
  if (jeito.giro) {
    const deLado = new THREE.Vector3(-rumo.z, 0, rumo.x).multiplyScalar(jeito.giro)
    pontos.push(a.clone().add(deLado).setY(0.6), a.clone().sub(deLado).setY(0.6), a.clone().addScaledVector(rumo, -jeito.giro).setY(0.6))
  }
  else pontos.push(...corpo(v.clone().addScaledVector(rumo, -distanciaDaParada), alturaA))
  // o soco e a voadora acabam num pulo: quem bate sobe acima da altura dele, e na voadora o corpo deita pra trás dos pés,
  // que acertam o peito da vítima
  if (jeito.salto) pontos.push(v.clone().addScaledVector(rumo, -distanciaDaParada).setY(alturaA + 0.2), v.clone().addScaledVector(rumo, -0.95).setY(0.55))
  // a vítima jogada pela força cai uma casa adiante
  if (joga) pontos.push(v.clone().addScaledVector(rumo, 0.9).setY(0.3))
  // a hélice do Puxão: a vítima gira presa na mão erguida, acima da rainha e pra trás dela
  if (jeito.alto) pontos.push(a.clone().addScaledVector(rumo, 0.35).setY(alturaA * 2.1), a.clone().addScaledVector(rumo, -0.45).setY(alturaA * 1.2))
  // o Espiral Absoluto: a vítima sobe bem alto em cima da casa (o centro do corpo a ~4,6 vezes o tamanho dela) e desce
  // reta, girando; o peão, abraçado nas costas dela, pousa antes da casa
  if (jeito.espiral) {
    const alto = alturaV * 5.4
    pontos.push(v.clone().setY(alto), v.clone().addScaledVector(rumo, -0.4 * alturaV).setY(alto * 0.85), v.clone().addScaledVector(rumo, -0.9 * alturaV).setY(0.3))
  }
  // a Prisão de Areia: o cristal em volta da vítima, que sobe um pouco do chão com ela dentro, e a areia em volta
  if (jeito.caixao) pontos.push(v.clone().setY(alturaV * 1.85), v.clone().addScaledVector(rumo, 0.6 * alturaV).setY(0.05), v.clone().addScaledVector(rumo, -0.6 * alturaV).setY(0.05))
  // o Trovão Divino: a nuvem escura em cima da vítima (o cavalo sobe pra fora da tela, como no anime, e desce dela) e
  // a cratera em volta
  if (jeito.trovao) pontos.push(v.clone().setY(alturaV * 2.1 + 0.95), v.clone().addScaledVector(rumo, 0.7).setY(alturaV * 2.1 + 0.55), v.clone().addScaledVector(rumo, -0.7).setY(alturaV * 2.1 + 0.55))
  // o Coliseu: a torre pula com o martelo e acerta o peito da vítima de cima (os pés na altura do peito dela); o voo
  // depois e as colunas a câmera acompanha à parte (acompanharVoo e enquadrar)
  // os Martelos do Juízo: a peça é jogada pra trás e cai de costas, longe da torre, e o martelo arremessado desce em cima
  // dela (o alto do arco pode sair da tela; a descida aparece)
  if (jeito.martelos) pontos.push(v.clone().addScaledVector(rumo, 1.3 * alturaV).setY(0.05), v.clone().addScaledVector(rumo, 0.5 * alturaV).setY(alturaA * 1.9))
  // o Ás: a quadra inteira, vista do fundo de um dos times (a rede atravessando a tela); a Palma Celestial: a marca da mão
  // inteira, o pouso e a palma parada no alto (as nuvens e a subida saem da tela)
  if (jeito.quadra) pontos.push(...jeito.quadra.pontos)
  if (jeito.coliseu) pontos.push(v.clone().addScaledVector(rumo, -1).setY(alturaA + 0.6), v.clone().addScaledVector(rumo, -1.6).setY(0.02))
  // a Expansão: a barreira em volta de quem ataca (a bolha cobre o corpo inteiro e abre pros lados) e o começo do voo,
  // alto, pra fora do tabuleiro (o resto do voo sai da tela, como no anime)
  if (jeito.praFora) {
    const parada = v.clone().addScaledVector(rumo, -distanciaDaParada)
    const deLado = new THREE.Vector3(-rumo.z, 0, rumo.x).multiplyScalar(0.8 * alturaA)
    pontos.push(parada.clone().add(deLado).setY(0.5 * alturaA), parada.clone().sub(deLado).setY(0.5 * alturaA), parada.clone().setY(1.25 * alturaA))
    pontos.push(v.clone().addScaledVector(rumo, 1.3).setY(alturaV * 1.6))
  }
  // de perto: a câmera acompanha quem ataca, do lugar de onde sai até parar na frente da vítima
  const parada = v.clone().addScaledVector(rumo, -distanciaDaParada)
  const caminho = a.distanceTo(parada)
  const comeco =
    deLonge || caminho < 0.3
      ? undefined
      : {
          pontos: corpo(a, alturaA),
          // só avança (pedido do usuário, 28/11): na habilidade, quem ataca sai do lugar (no Espiral, sobe pras costas da
          // vítima e gira com ela), e a distância até a parada crescia e encolhia; a câmera aproximava e afastava sem
          // parar, tremendo. Chegou perto, fica perto até o golpe acabar
          progresso: (() => {
            let maior = 0
            return () => (maior = Math.max(maior, 1 - new THREE.Vector3(atacante.position.x, 0, atacante.position.z).distanceTo(parada) / caminho))
          })(),
        }
  return { pontos, rumo: jeito.quadra?.rumo ?? rumo, envolvidas: [atacante, vitima], comeco }
}

export interface SensacaoDaPartida {
  /** A captura começou: `area` é o que tem de ficar à vista (os pontos do golpe inteiro e as peças que lutam, que não
   * contam como obstáculo), `peso` de 0 a 1, `tom` o dos efeitos (trocas seguidas). */
  comecarLuta: (area: AreaDaLuta, peso: number, tom: number) => void
  /** A vítima foi arremessada: a câmera abre conforme ela voa (até a vista de antes, quando sai do tabuleiro). */
  acompanharVoo: (voo: VooDoNocaute) => void
  /** A vítima saiu: tudo volta ao normal. */
  terminarLuta: () => void
  /** Os efeitos de tela do anime (efeitosDeAnime.ts): as linhas de foco apontando pra `ponto` por `ms`. */
  linhasDeFoco: (ponto: THREE.Vector3, ms: number) => void
  /** O quadro de impacto: a tela em negativo por `ms` (só sem "menos movimento"). */
  quadroDeImpacto: (ms: number) => void
  /** O soco da câmera: o campo de visão abre (`graus` positivo) ou fecha e volta em `ms`. */
  socoNaCamera: (graus: number, ms: number) => void
  /** A ascensão: a câmera fecha na peça em `ponto` (o corpo dela), a borda escurece e o ambiente abaixa. */
  focarNaAscensao: (ponto: THREE.Vector3) => void
  /** A ascensão acabou: tudo volta ao normal. */
  soltarFoco: () => void
  /** O rumo (giro em volta do eixo vertical) de uma peça em `ponto` olhando pra câmera. */
  rumoDaCamera: (ponto: THREE.Vector3) => number
  /** No meio da luta, outro enquadramento: `pontos` à vista, olhando de lado pra linha `rumo` (o Coliseu mostra as
   * duas colunas de frente, com as correntes em X). */
  enquadrar: (pontos: THREE.Vector3[], rumo: THREE.Vector3) => void
}

// --- o peso -------------------------------------------------------------------------------------------------------
const VALOR_DA_PECA: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 9 }
/** Quanto pesa cada arma (e a luta sem arma, e as habilidades); o que não estiver aqui pesa 1. */
const PESO_DA_ARMA: Record<string, number> = {
  nenhuma: 0.75,
  katana: 0.85,
  espada: 0.95,
  kunai: 0.8,
  ceifadora: 0.9,
  nunchaku: 0.9,
  tonfa: 0.95,
  foice: 1.15,
  cajado: 0.9,
  cristal: 0.95,
  livro: 0.95,
  marreta: 1.3,
  martelos: 1.3,
  machado: 1.25,
  maca: 1.2,
  // o arsenal (27/12)
  arco: 0.9,
  mangual: 1.15,
  montante: 1.3,
  escudo: 1.15,
  ancora: 1.35,
  sabre: 0.95,
  boleadeira: 0.95,
  bicoDeCorvo: 1.1,
  incensario: 1.05,
  baculo: 1,
  leques: 0.95,
  chicote: 0.95,
  rapieira: 0.9,
  tridente: 1.2,
  alabarda: 1.3,
  retalhamento: 1.1,
  puxao: 1.25,
  empurrao: 1.25,
  trovao: 1.35,
  presenca: 1.35,
  coliseu: 1.45,
  as: 1.4,
}

/** De 0 a 1: o peso do golpe pela importância da peça capturada (peão leve, dama forte) e pela arma de quem golpeia. */
export function pesoDoGolpe(tipoDaVitima: string, arma = 'nenhuma'): number {
  const valor = VALOR_DA_PECA[tipoDaVitima] ?? 1
  return Math.min(1, (0.3 + (0.7 * (valor - 1)) / 8) * (PESO_DA_ARMA[arma] ?? 1))
}

/** O tom dos efeitos na troca de número `seguidas` (1 = a primeira captura): um semitom a mais por captura, até 5. */
export const tomDaTroca = (seguidas: number) => 2 ** (Math.min(Math.max(seguidas - 1, 0), 5) / 12)

/**
 * O golpe acertou: congela um instante (mais quanto mais pesa), treme o tabuleiro e solta as vozes. Devolve quantos ms o
 * corpo fica congelado: a queda da vítima espera esse tempo (`depoisDoCongelamento`). `tremer` falso quando a arma já
 * tem o tremor dela (a marreta).
 */
let aoImpacto: (() => void) | null = null
/** Quem quer saber de cada impacto: o vídeo de propaganda mede onde cai o golpe que decide. */
export function ouvirImpactos(ouvinte: (() => void) | null) {
  aoImpacto = ouvinte
}

export function sentirImpacto(cena: THREE.Object3D, tipoAtacante: string, tipoVitima: string, peso: number, tremer = true, grunhido = true): number {
  aoImpacto?.()
  const ms = Math.round(40 + 90 * peso)
  congelar(ms)
  if (grunhido) tocarSom(`voz:${tipoAtacante}`)
  tocarSom(`dor:${tipoVitima}`, 0.07)
  if (tremer) tremerTabuleiro(cena, (0.025 + 0.09 * peso) * (menosMovimento() ? 0.3 : 1), 260 + 220 * peso)
  return ms
}

/** Roda `fazer` quando o congelamento do impacto acabar. */
export function depoisDoCongelamento(ms: number, fazer: () => void) {
  window.setTimeout(fazer, ms)
}

// --- antecipação e continuação -------------------------------------------------------------------------------------------
const ANTECIPA_MS = 170
const CONTINUA_MS = 260

function animar(ms: number, passo: (t: number) => void, fim?: () => void) {
  const inicio = performance.now()
  const quadro = (agora: number) => {
    const t = Math.min(1, (agora - inicio) / ms)
    passo(t)
    if (t < 1) requestAnimationFrame(quadro)
    else fim?.()
  }
  requestAnimationFrame(quadro)
}

/** Antes do golpe, o corpo recua um palmo e volta (a antecipação); depois, `golpear`. */
export function antecipar(peca: THREE.Object3D, direcao: { x: number; z: number }, golpear: () => void) {
  const tamanho = Math.hypot(direcao.x, direcao.z)
  if (menosMovimento() || tamanho < 1e-6) {
    golpear()
    return
  }
  const recuo = 0.06 * peca.scale.x
  const base = { x: peca.position.x, z: peca.position.z }
  const dx = direcao.x / tamanho
  const dz = direcao.z / tamanho
  animar(
    ANTECIPA_MS,
    (t) => {
      const fora = Math.sin(Math.PI * t) * recuo
      peca.position.x = base.x - dx * fora
      peca.position.z = base.z - dz * fora
    },
    () => {
      peca.position.x = base.x
      peca.position.z = base.z
      golpear()
    },
  )
}

/** Depois do golpe, um passo curto pra trás (a continuação): o corpo absorvendo o tranco. */
export function continuarDoGolpe(peca: THREE.Object3D, direcao: { x: number; z: number }) {
  const tamanho = Math.hypot(direcao.x, direcao.z)
  if (menosMovimento() || tamanho < 1e-6) return
  const passo = 0.045 * peca.scale.x
  const base = { x: peca.position.x, z: peca.position.z }
  const dx = direcao.x / tamanho
  const dz = direcao.z / tamanho
  animar(CONTINUA_MS, (t) => {
    const atras = (1 - (1 - t) * (1 - t)) * passo
    peca.position.x = base.x - dx * atras
    peca.position.z = base.z - dz * atras
  })
}
