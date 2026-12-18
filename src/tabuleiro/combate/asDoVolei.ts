import * as THREE from 'three'
import { voltarAoDescanso } from '../animacoes/gestos'
import { endireitarRumo, rumoDaPeca } from '../animacoes/movimento'
import { RITMO_DAS_CORRIDAS } from '../animacoes/ritmoDasCorridas'
import { pendurarArmaNasCostas } from '../pecas/armaNasCostas'
import { pedirMao, type PoseDaMao } from '../pecas/dedos'
import { desligarClipesRPG, mostrarEspadaRPG, novaSequenciaRPG, tocarClipeRPGUmaVez, type DadosRPG } from '../pecas/modelosRPG'
import { girarOssoNoMundo, levarBracoAte, levarPernaAte, ossoRPG, restaurarOssos, salvarOssos, type OssoSalvo } from '../pecas/ossos'
import { agoraDoJogo } from '../sensacao/relogioDoJogo'

// O Ás (qualquer peça; pedido do usuário, 18/12): o meio do tabuleiro vira uma quadra de vôlei e a captura é um ponto.
// - A quadra: 3 casas de largura por 6 de comprimento, no meio do tabuleiro, com a rede no meio e cada time do lado
//   dele (as brancas do lado da fileira 1). As linhas se desenham no tampo, o piso ganha a cor da quadra e a rede sobe
//   do chão. As peças que não jogam afundam nas casas, como no Coliseu, e voltam no fim.
// - Os jogadores: quem captura (o atacante, na entrada de rede da esquerda, a posição 4) e até cinco peças do time dele
//   (o levantador, até três passadores e o meio), e, do outro lado, a peça capturada (no saque) e até duas peças do time
//   dela (o bloqueio duplo). Cada uma afunda na casa e sobe no lugar dela na quadra.
// - O ponto: a peça capturada saca viagem, forte, num dos passadores (sorteado pelo tabuleiro, igual nos dois aparelhos
//   e no replay); ele se joga e recebe, a bola vai ao levantador, que levanta pra entrada de rede, e o atacante faz as
//   três passadas, salta e corta pela paralela, por fora do bloqueio duplo que fecha a diagonal. A bola acerta a peça
//   capturada (que entrou na defesa, na posição 1) em cheio e a joga longe, pra fora do tabuleiro (o golpe que decide).
// - O time se reúne no meio da quadra, comemora e cada peça volta pra casa dela; a quadra se desfaz e as outras peças
//   voltam do chão. Quem capturou fica no meio da quadra: o lance o leva dali pra casa.
// Tudo no relógio do jogo e nas contas (a bola em arcos de gravidade, as peças em trechos com hora marcada), sem física
// solta: o mesmo lance dá o mesmo ponto. As peças vão por cima do clipe (Parado, Run ou Comemorar), desfeitas e
// refeitas no laço do ChessBoard3D, como no Coliseu.

// --- a quadra ------------------------------------------------------------------------------------------------------
/** O tampo do tabuleiro (onde as linhas são pintadas). */
const TAMPO = 0.03
const MEIA_LARGURA = 1.5
const MEIO_COMPRIMENTO = 3
/** A linha de ataque, a 1 casa da rede (os 3 m da quadra de 9). */
const LINHA_DE_ATAQUE = 1
const LARGURA_DA_LINHA = 0.045
/** A rede: a faixa de cima, a de baixo e os postes, por fora das laterais. */
const REDE_ALTO = 1
const REDE_BAIXO = 0.62
const POSTE = 1.85
const ANTENA = 0.36
const RAIO_DA_BOLA = 0.055
/** O quanto as peças (e a rede) descem pra sumir embaixo do tampo. */
const AFUNDA = 1.6
const COR_DO_PISO = 0xc8662f
const COR_DA_ZONA_LIVRE = 0x2f5f8a
const COR_DAS_LINHAS = 0xf4ecd8

// --- o tempo (ms desde o começo) -----------------------------------------------------------------------------------
const TIRA_DE = 140
/** As peças afundam uma depois da outra (até este atraso, pela distância de quem captura). */
const EM_VOLTA = 300
const SOME_MS = 380
const ENTRE_SOME_E_SOBE = 120
const SOBE_MS = 420
const LINHAS_DE = 150
const LINHAS_MS = 700
const REDE_DE = 300
const REDE_MS = 850
const BOLA_SURGE = 1500
const APITO = 1620
const LANCA = 1850
const PASSOS_DO_SAQUE = 1900
const SALTA_NO_SAQUE = 2200
const SAQUE = 2420
const POUSA_DO_SAQUE = 2760
/** A bola do saque no ar (a viagem forte) e a recepção. */
const SAQUE_NO_AR = 680
const PASSE_NO_AR = 860
const LEVANTADA_NO_AR = 980
/** Quando quem recebe o saque é o próprio atacante, o passe sobe mais: o tempo de ele levantar do chão e ir pra saída. */
const PASSE_MAIS_ALTO = 450
/** Quem mergulhou na recepção já está de pé. */
const DE_PE_DEPOIS = 900
const CORTE_NO_AR = 250
/** O atacante: as passadas e o salto (o corte é no alto do salto). */
const PASSADAS = 470
const SOBE_NO_SALTO = 300
const DESCE_DO_SALTO = 330
/** O bloqueio salta um pouco depois do atacante. */
const BLOQUEIO_DEPOIS = 70
const NO_AR_DO_BLOQUEIO = 640
/** Depois do ponto: o time se reúne, comemora e volta. */
const REUNE_DEPOIS = 480
const COMEMORA_MS = 1900
const QUADRA_DESCE_MS = 900

// --- as poses (no espaço do modelo: +z pra frente, +x pra esquerda, +y pra cima) ------------------------------------
// Onde a mão encosta na bola em cada toque (o braço, do ombro ao punho, tem 0,195).
/** O corte e o saque: a mão direita esticada pra cima e pra frente, e o centro da bola na palma. */
const BOLA_NO_CORTE = new THREE.Vector3(-0.092, 0.79, 0.16)
/** O levantamento: a bola em cima da testa, nas pontas dos dedos. */
const BOLA_NO_TOQUE = new THREE.Vector3(0, 0.76, 0.1)
/** A manchete: a bola nos antebraços juntos, na frente da cintura. */
const BOLA_NA_MANCHETE = new THREE.Vector3(0, 0.48, 0.15)
/** A bola nas mãos de quem vai sacar, na frente do peito. */
const BOLA_NAS_MAOS = new THREE.Vector3(0, 0.44, 0.15)
/** O peito de quem defende (onde a bola acerta). */
const PEITO = new THREE.Vector3(0, 0.52, 0.08)
/** O cavaleiro fica mais alto (os ombros a 0,71, não a 0,543) e um pouco atrás: os toques sobem com ele. */
const NO_CAVALO = new THREE.Vector3(0, 0.167, -0.02)

/** Pra onde vai cada mão, a partir do ombro dela (no espaço do modelo); longe do alcance, o braço estica todo nesse
 * rumo. `dobra`: pra onde o cotovelo vai. */
interface Alvo {
  ponto: [number, number, number]
  dobra?: [number, number, number]
}
interface PoseDosBracos {
  esquerda: Alvo
  direita: Alvo
  mao: PoseDaMao
}
const espelhado = ([x, y, z]: [number, number, number]): [number, number, number] => [-x, y, z]
function simetrica(esquerda: [number, number, number], mao: PoseDaMao, dobra?: [number, number, number]): PoseDosBracos {
  return { esquerda: { ponto: esquerda, dobra }, direita: { ponto: espelhado(esquerda), dobra: dobra && espelhado(dobra) }, mao }
}
const POSES = {
  /** À espera da bola: as mãos na frente da barriga. */
  pronto: simetrica([-0.03, -0.12, 0.13], 'solta'),
  /** A defesa, mais baixa e aberta. */
  defesa: simetrica([0.02, -0.1, 0.15], 'aberta'),
  /** A manchete: os braços esticados e juntos, pra frente e pra baixo. */
  manchete: simetrica([-0.105, -0.16, 0.17], 'punho'),
  /** O levantamento: as mãos em cima da testa, os cotovelos pra fora. */
  toque: simetrica([-0.07, 0.15, 0.07], 'aberta', [1, 0.1, 0.3]),
  /** A levantada saindo: os braços esticam pra cima. */
  toqueSai: simetrica([-0.05, 0.25, 0.1], 'aberta'),
  /** Na penúltima passada: os dois braços pra trás e pra baixo. */
  embalo: simetrica([0.02, -0.12, -0.16], 'aberta'),
  /** Subindo no salto: os dois braços vêm pra frente e pra cima. */
  subindo: simetrica([-0.02, 0.2, 0.13], 'aberta'),
  /** O arco: a esquerda aponta a bola, a direita armada atrás da cabeça, o cotovelo alto. */
  armado: { esquerda: { ponto: [-0.03, 0.2, 0.1] }, direita: { ponto: [0.03, 0.15, -0.06], dobra: [-1, 0.6, -0.2] }, mao: 'aberta' } as PoseDosBracos,
  /** O corte: a direita esticada pra cima e pra frente, a esquerda puxada pro peito. */
  corte: { esquerda: { ponto: [-0.06, -0.05, 0.08] }, direita: { ponto: [0.02, 0.2, 0.13] }, mao: 'espalmada' } as PoseDosBracos,
  /** Depois do corte: a direita desce cruzando o corpo. */
  segue: { esquerda: { ponto: [-0.03, -0.12, 0.06] }, direita: { ponto: [0.12, -0.15, 0.08] }, mao: 'aberta' } as PoseDosBracos,
  /** O bloqueio à espera: as mãos na altura dos ombros, na frente. */
  bloqueioPronto: simetrica([-0.02, 0.05, 0.1], 'aberta'),
  /** O bloqueio: os braços esticados pra cima e por cima da rede. */
  bloqueio: simetrica([0, 0.22, 0.12], 'espalmada'),
  /** O medo de quem vê a bola vindo: os braços na frente do rosto. */
  medo: simetrica([-0.08, 0.12, 0.1], 'espalmada'),
}

const OSSOS = ['Spine', 'Spine1', 'Spine2', 'Neck', 'LeftArm', 'LeftForeArm', 'RightArm', 'RightForeArm', 'LeftUpLeg', 'LeftLeg', 'RightUpLeg', 'RightLeg']
const CIMA = new THREE.Vector3(0, 1, 0)

// --- contas -----------------------------------------------------------------------------------------------------------
const fracao = (t: number, de: number, ate: number) => Math.min(1, Math.max(0, (t - de) / Math.max(1e-6, ate - de)))
const suave = (u: number) => u * u * (3 - 2 * u)
const sobe = (t: number, de: number, ate: number) => suave(fracao(t, de, ate))
const misturar = (a: [number, number, number], b: [number, number, number], u: number): [number, number, number] => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]
function misturarPoses(a: PoseDosBracos, b: PoseDosBracos, u: number): PoseDosBracos {
  if (u <= 0) return a
  if (u >= 1) return b
  // sem dobra, o cotovelo vai pra onde o levarBracoAte manda (pra fora e pra baixo)
  const lado = (x: Alvo, y: Alvo, fora: number): Alvo => {
    const padrao: [number, number, number] = [fora, -0.8, -0.4]
    return { ponto: misturar(x.ponto, y.ponto, u), dobra: x.dobra || y.dobra ? misturar(x.dobra ?? padrao, y.dobra ?? padrao, u) : undefined }
  }
  return { esquerda: lado(a.esquerda, b.esquerda, 1), direita: lado(a.direita, b.direita, -1), mao: u < 0.5 ? a.mao : b.mao }
}
/** A diferença entre dois rumos, pelo caminho mais curto. */
const diferenca = (de: number, para: number) => Math.atan2(Math.sin(para - de), Math.cos(para - de))
const misturarRumo = (de: number, para: number, u: number) => de + diferenca(de, para) * u
const rumoDe = (de: THREE.Vector3, para: THREE.Vector3) => Math.atan2(para.x - de.x, para.z - de.z)

/** Um número de 0 a 1 tirado do tabuleiro (igual em todo aparelho e no replay). */
function sorteio(texto: string, n: number): number {
  let h = 2166136261
  for (let i = 0; i < texto.length; i++) h = Math.imul(h ^ texto.charCodeAt(i), 16777619)
  h = Math.imul(h ^ n, 2246822519)
  h ^= h >>> 13
  return ((h >>> 0) % 10007) / 10007
}

/** A casa de uma peça pela posição (a correção de perspectiva do X é pequena: arredondar acha a casa certa). */
function casaDa(peca: THREE.Object3D): { coluna: number; fileira: number; nome: string } {
  const coluna = Math.min(7, Math.max(0, Math.round(peca.position.x + 3.5)))
  const fileira = Math.min(7, Math.max(0, Math.round(3.5 - peca.position.z)))
  return { coluna, fileira, nome: `${String.fromCharCode(97 + coluna)}${fileira + 1}` }
}

/** Um voo em arco: de `de` a `ate` em `ms`, com a gravidade `g` (unidades por s²) puxando pra baixo da reta. */
function noArco(de: THREE.Vector3, ate: THREE.Vector3, u: number, ms: number, g: number): THREE.Vector3 {
  const s = ms / 1000
  return de.clone().lerp(ate, u).add(new THREE.Vector3(0, (g * s * s * u * (1 - u)) / 2, 0))
}
/** A velocidade do arco (unidades por s). */
function velocidadeNoArco(de: THREE.Vector3, ate: THREE.Vector3, u: number, ms: number, g: number): THREE.Vector3 {
  const s = ms / 1000
  return ate.clone().sub(de).divideScalar(s).add(new THREE.Vector3(0, (g * s * (1 - 2 * u)) / 2, 0))
}
/** A gravidade que faz a bola passar por cima da rede (z = 0) com folga; a de sempre, se já passa. */
function gravidadePraPassar(de: THREE.Vector3, ate: THREE.Vector3, ms: number, base: number): number {
  if (Math.sign(de.z) === Math.sign(ate.z) || Math.abs(ate.z - de.z) < 1e-6) return base
  const u = de.z / (de.z - ate.z)
  const reta = de.y + (ate.y - de.y) * u
  const falta = REDE_ALTO + 0.16 - reta
  const s = ms / 1000
  return Math.max(base, (2 * falta) / (s * s * u * (1 - u)))
}

// --- os jogadores ---------------------------------------------------------------------------------------------------
type Papel = 'atacante' | 'levantador' | 'passador' | 'meio' | 'sacador' | 'bloqueio'

/** Um trecho de caminho no chão, com hora de sair e de chegar; correndo ou só deslizando (os passos de lado). */
interface Trecho {
  de: number
  ate: number
  origem: THREE.Vector3
  destino: THREE.Vector3
  correndo: boolean
}

interface Jogador {
  peca: THREE.Object3D
  papel: Papel
  /** 0 a n: o número do passador ou do bloqueio (0, o de fora). */
  numero: number
  doTime: boolean
  cavalo: boolean
  escala: number
  chao: number
  casa: THREE.Vector3
  rumoDaCasa: number
  /** Quanto ela espera pra afundar (e pra voltar, no caso das outras). */
  atraso: number
  /** Onde sobe na quadra e o rumo de lá. */
  lugar: THREE.Vector3
  rumoNoLugar: number
  /** Os caminhos depois de subir (na ordem), e o lugar na roda da comemoração. */
  trechos: Trecho[]
  naRoda: THREE.Vector3 | null
  ossos: OssoSalvo[]
  devolverArma: () => void
  /** O clipe de agora: o Parado, a corrida ou a comemoração. */
  clipe: 'Parado' | 'Run' | 'Comemorar'
}

/** Como a peça está num instante: o lugar no chão, o rumo, a inclinação de lado, o quanto agacha e salta, o clipe e a
 * pose por cima. */
interface Estado {
  pos: THREE.Vector3
  rumo: number
  /** De lado (em volta da frente): positivo, pra esquerda dela. */
  inclina: number
  /** No espaço do modelo. */
  agacha: number
  /** No mundo. */
  salto: number
  afunda: number
  correndo: boolean
  velocidade: number
  bracos: PoseDosBracos | null
  /** Os pés no espaço do modelo (a partir do chão da peça agachada), ou nada (o clipe cuida). */
  pernas: { esquerdo: [number, number, number]; direito: [number, number, number] } | null
  tronco: number
  /** A cabeça olhando pra cima (positivo) ou pra baixo. */
  olha: number
}

export interface AvisosDoAs {
  aoBrilhar: (olhos: THREE.Vector3) => void
  aoApitar: () => void
  /** A quadra começa a se desenhar e a rede a subir. */
  aoErguerAQuadra: () => void
  aoTirarUmaPeca: (onde: THREE.Vector3) => void
  aoPorUmaPeca: (onde: THREE.Vector3) => void
  aoEnquadrar: (pontos: THREE.Vector3[], rumo: THREE.Vector3) => void
  aoSurgirABola: (onde: THREE.Vector3) => void
  aoLancar: () => void
  aoSaltar: (pes: THREE.Vector3) => void
  aoPisar: (quem: THREE.Object3D) => void
  /** O saque forte: o impulso. */
  aoSacar: (bola: THREE.Vector3, rumo: THREE.Vector3) => void
  aoRastro: (ponto: THREE.Vector3, velocidade: THREE.Vector3) => void
  aoReceber: (bola: THREE.Vector3) => void
  aoMergulhar: (onde: THREE.Vector3) => void
  aoLevantar: (bola: THREE.Vector3) => void
  aoBloquear: (maos: THREE.Vector3[]) => void
  /** O braço do corte vindo (o ar empurrado). */
  aoBalancar: (ponto: THREE.Vector3, eixo: THREE.Vector3, forca: number) => void
  /** O corte: o impulso. */
  aoCortar: (bola: THREE.Vector3, rumo: THREE.Vector3) => void
  /** A bola no peito da peça capturada: o golpe que decide (quem chama a joga longe). */
  aoAcertar: (peito: THREE.Vector3, rumo: THREE.Vector3) => void
  aoPousar: (onde: THREE.Vector3) => void
  aoQuicar: (onde: THREE.Vector3) => void
  aoReunir: (pontos: THREE.Vector3[]) => void
  aoComemorar: (centro: THREE.Vector3) => void
  aoDesfazerAQuadra: () => void
  aoTerminar: () => void
}

interface Tempos {
  recebe: number
  levanta: number
  corte: number
  acerta: number
  saltaAtacante: number
  pousaAtacante: number
  passadas: number
  saltaBloqueio: number
  pousaBloqueio: number
  reune: number
  reunidos: number
  volta: number
  fim: number
}

interface Quadra {
  grupo: THREE.Group
  piso: THREE.Mesh
  zona: THREE.Mesh
  linhas: { malha: THREE.Mesh; atraso: number }[]
  rede: THREE.Group
  materiais: THREE.Material[]
  geometrias: THREE.BufferGeometry[]
}

interface Bola {
  malha: THREE.Mesh
  sombra: THREE.Mesh
}

interface As {
  atacante: THREE.Object3D
  vitima: THREE.Object3D
  cena: THREE.Object3D
  /** 1: o time de quem captura do lado +z (as brancas); -1, do -z. */
  lado: 1 | -1
  inicio: number
  tempos: Tempos
  jogadores: Jogador[]
  outras: { peca: THREE.Object3D; altura: number; atraso: number }[]
  quadra: Quadra
  bola: Bola
  /** Os pontos da bola: onde cada voo começa e termina, e a gravidade de cada um. */
  voos: {
    lancada: { de: THREE.Vector3; ate: THREE.Vector3; g: number }
    saque: { de: THREE.Vector3; ate: THREE.Vector3; g: number }
    passe: { de: THREE.Vector3; ate: THREE.Vector3; g: number }
    levantada: { de: THREE.Vector3; ate: THREE.Vector3; g: number }
    corte: { de: THREE.Vector3; ate: THREE.Vector3 }
  }
  /** O rumo do corte (no chão). */
  rumoDoCorte: THREE.Vector3
  /** Onde a peça capturada defende (a posição 1) e onde quem captura salta: cada uma olha pra outra, e a bola vai de
   * um ao outro (conhecidos antes dos voos, que dependem deles). */
  defesa: THREE.Vector3
  ondeSalta: THREE.Vector3
  receptor: Jogador
  /** Pra que lado o receptor se joga (1, a esquerda dele). */
  ladoDoMergulho: number
  centroDaRoda: THREE.Vector3
  marcos: Set<string>
  /** A bola já acertou a peça capturada: dali em diante ela é do voo. */
  acertou: boolean
  ultimoRastro: number
  continua: () => boolean
  avisos: AvisosDoAs
}

const ases = new Set<As>()

// --- montar --------------------------------------------------------------------------------------------------------
const doTime = (lado: 1 | -1, x: number, fundo: number) => new THREE.Vector3(lado * x, 0, lado * fundo)
const doOutro = (lado: 1 | -1, x: number, fundo: number) => new THREE.Vector3(-lado * x, 0, -lado * fundo)
/** O time de quem captura olha pra rede (pro -z, se está do +z). */
const rumoDoTime = (lado: 1 | -1) => (lado === 1 ? Math.PI : 0)
const rumoDoOutro = (lado: 1 | -1) => (lado === 1 ? 0 : Math.PI)

/** Os lugares do time na recepção (x pra direita de quem olha a rede, a distância da rede). */
const LUGAR_DO_ATACANTE: [number, number] = [-0.95, 1.55]
const LUGAR_DO_LEVANTADOR: [number, number] = [0.85, 0.5]
const LEVANTADOR_NA_REDE: [number, number] = [0.32, 0.3]
const LUGARES_DOS_PASSADORES: [number, number][] = [
  [0.1, 2.15],
  [0.95, 1.6],
  [-0.45, 2.6],
]
const LUGAR_DO_MEIO: [number, number] = [-0.05, 0.5]
const MEIO_NO_SALTO: [number, number] = [0.12, 0.42]
/** O atacante: de onde sai pras passadas e onde salta (a entrada de rede, a posição 4). */
const SAIDA_DAS_PASSADAS: [number, number] = [-1.6, 1.4]
const ONDE_SALTA: [number, number] = [-1.12, 0.45]
const AVANCO_NO_SALTO = 0.12
/** O saque, a defesa da peça capturada (a posição 1) e o bloqueio duplo, que fecha a diagonal (deixa a paralela). */
const LUGAR_DO_SAQUE: [number, number] = [1, 3.6]
const FIM_DOS_PASSOS_DO_SAQUE: [number, number] = [1, 3.18]
const LUGAR_DA_DEFESA: [number, number] = [1, 2.3]
const LUGARES_DO_BLOQUEIO: [number, number][] = [
  [0.95, 0.28],
  [0, 0.28],
]
const BLOQUEIO_FECHADO: [number, number][] = [
  [0.62, 0.28],
  [0.18, 0.28],
]
const MEIO_DA_RODA: [number, number] = [0, 1.45]
const RAIO_DA_RODA = 0.42
/** A altura dos saltos (no mundo, pelo tamanho da peça). */
const SALTO_DO_CORTE = 0.5
const SALTO_DO_SAQUE = 0.4
const SALTO_DO_BLOQUEIO = 0.42
const SALTO_DO_MEIO = 0.32

const ehCavalo = (peca: THREE.Object3D) => peca.userData.tipo === 'n'

function velocidadeDaCorrida(peca: THREE.Object3D): number {
  const dados = peca.userData.dadosRPG as DadosRPG | undefined
  return (dados?.velocidadeRun ?? 1.88) * peca.scale.x * RITMO_DAS_CORRIDAS * 1.25
}

/** As peças do tabuleiro à vista, menos as duas da captura. */
function pecasEmVolta(atacante: THREE.Object3D, vitima: THREE.Object3D): THREE.Object3D[] {
  return (vitima.parent?.children ?? []).filter((peca) => peca !== atacante && peca !== vitima && peca.visible && peca.userData.tipo !== undefined)
}

/** A peça mais perto de `de` primeiro (pelas casas, o desempate pela coluna e pela fileira): igual em todo aparelho. */
function pelaDistancia(pecas: THREE.Object3D[], de: THREE.Object3D): THREE.Object3D[] {
  const origem = casaDa(de)
  const chave = (peca: THREE.Object3D) => {
    const casa = casaDa(peca)
    return Math.max(Math.abs(casa.coluna - origem.coluna), Math.abs(casa.fileira - origem.fileira)) * 100 + casa.coluna * 10 + casa.fileira
  }
  return [...pecas].sort((a, b) => chave(a) - chave(b))
}

function prepararJogador(peca: THREE.Object3D): () => void {
  voltarAoDescanso(peca)
  novaSequenciaRPG(peca)
  mostrarEspadaRPG(peca, false)
  const acoes = peca.userData.acoesRPG as Record<string, THREE.AnimationAction> | undefined
  if (acoes) {
    for (const [nome, acao] of Object.entries(acoes)) if (nome !== 'Parado') acao.stop()
    acoes.Parado?.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).play()
  }
  peca.userData.poseDeHabilidade = true
  // a arma da mão (cajado, cristal, cetro, lança) vai pras costas: o vôlei é com as mãos
  return pendurarArmaNasCostas(peca)
}

function novoJogador(peca: THREE.Object3D, papel: Papel, numero: number, doTimeDeQuemCaptura: boolean, lugar: THREE.Vector3, rumoNoLugar: number, atraso: number): Jogador {
  // primeiro sai do gesto (que pode tê-la tirado do lugar), depois guarda a casa
  const devolverArma = prepararJogador(peca)
  return {
    peca,
    papel,
    numero,
    doTime: doTimeDeQuemCaptura,
    cavalo: ehCavalo(peca),
    escala: peca.scale.x,
    chao: peca.position.y,
    casa: peca.position.clone(),
    // pelo quaternion: o Euler de uma peça virada pra -Z pode vir espelhado (x e z em π)
    rumoDaCasa: rumoDaPeca(peca),
    atraso,
    lugar,
    rumoNoLugar,
    trechos: [],
    naRoda: null,
    ossos: [],
    devolverArma,
    clipe: 'Parado',
  }
}

/** O caminho de `origem` a `destino` saindo em `de`, na velocidade da corrida da peça: devolve o trecho. */
function correr(j: Jogador, origem: THREE.Vector3, destino: THREE.Vector3, de: number, correndo = true, ms?: number): Trecho {
  const distancia = origem.distanceTo(destino)
  const duracao = ms ?? (distancia < 1e-3 ? 0 : 1000 * (distancia / velocidadeDaCorrida(j.peca)) + 250)
  const trecho = { de, ate: de + duracao, origem: origem.clone(), destino: destino.clone(), correndo }
  j.trechos.push(trecho)
  return trecho
}

/** Onde a peça está no chão em `t` pelos trechos dela (entre eles, parada onde o último terminou). */
function noCaminho(j: Jogador, t: number): { pos: THREE.Vector3; trecho: Trecho | null; u: number } {
  let pos = j.lugar.clone()
  for (const trecho of j.trechos) {
    if (t < trecho.de) break
    if (t >= trecho.ate) {
      pos = trecho.destino.clone()
      continue
    }
    const u = fracao(t, trecho.de, trecho.ate)
    // acelera e freia (a corrida), ou vai liso (o passo de lado)
    const andado = trecho.correndo ? suave(u) : u * u * (3 - 2 * u)
    return { pos: trecho.origem.clone().lerp(trecho.destino, andado), trecho, u }
  }
  return { pos, trecho: null, u: 0 }
}

export function asDoVolei(atacante: THREE.Object3D, vitima: THREE.Object3D, cena: THREE.Object3D, cor: 'w' | 'b', continua: () => boolean, avisos: AvisosDoAs) {
  const lado: 1 | -1 = cor === 'w' ? 1 : -1
  const em = (x: number, fundo: number) => doTime(lado, x, fundo)
  const la = (x: number, fundo: number) => doOutro(lado, x, fundo)
  const corDaVitima = cor === 'w' ? 'b' : 'w'
  const emVolta = pecasEmVolta(atacante, vitima)
  const doTimeDeQuemCaptura = pelaDistancia(
    emVolta.filter((peca) => peca.userData.cor === cor),
    atacante,
  ).slice(0, 5)
  const doTimeDaVitima = pelaDistancia(
    emVolta.filter((peca) => peca.userData.cor === corDaVitima),
    vitima,
  ).slice(0, 2)
  const jogam = new Set([atacante, vitima, ...doTimeDeQuemCaptura, ...doTimeDaVitima])
  const longe = Math.max(1e-6, ...[...emVolta, vitima].map((peca) => peca.position.distanceTo(atacante.position)))
  const atrasoDe = (peca: THREE.Object3D) => (EM_VOLTA * peca.position.distanceTo(atacante.position)) / longe

  // o time de quem captura: o atacante e, pela ordem, o levantador, os passadores e o meio
  const rumoT = rumoDoTime(lado)
  const rumoO = rumoDoOutro(lado)
  const jogadores: Jogador[] = [novoJogador(atacante, 'atacante', 0, true, em(...LUGAR_DO_ATACANTE), rumoT, 0)]
  const papeis: [Papel, number][] = [
    ['levantador', 0],
    ['passador', 0],
    ['passador', 1],
    ['meio', 0],
    ['passador', 2],
  ]
  doTimeDeQuemCaptura.forEach((peca, i) => {
    const [papel, numero] = papeis[i]
    const lugar = papel === 'levantador' ? em(...LUGAR_DO_LEVANTADOR) : papel === 'meio' ? em(...LUGAR_DO_MEIO) : em(...LUGARES_DOS_PASSADORES[numero])
    jogadores.push(novoJogador(peca, papel, numero, true, lugar, rumoT, atrasoDe(peca)))
  })
  const sacador = novoJogador(vitima, 'sacador', 0, false, la(...LUGAR_DO_SAQUE), rumoO, atrasoDe(vitima))
  jogadores.push(sacador)
  doTimeDaVitima.forEach((peca, i) => jogadores.push(novoJogador(peca, 'bloqueio', i, false, la(...LUGARES_DO_BLOQUEIO[i]), rumoO, atrasoDe(peca))))
  vitima.userData.poseDeHabilidade = true

  // as outras peças saem do tabuleiro, afundando nas casas (as que jogam afundam junto e sobem na quadra)
  const outras = emVolta
    .filter((peca) => !jogam.has(peca))
    .map((peca) => {
      voltarAoDescanso(peca)
      peca.userData.foraDoColiseu = true
      return { peca, altura: peca.position.y, atraso: atrasoDe(peca) }
    })

  // o sorteio do saque: pelo tabuleiro todo (as peças e as casas), igual nos dois aparelhos e no replay
  const tabuleiro = [atacante, vitima, ...emVolta].map((peca) => `${peca.userData.cor}${peca.userData.tipo}${casaDa(peca).nome}`).sort().join(',')
  const recebem = jogadores.filter((j) => j.papel === 'atacante' || j.papel === 'passador')
  const receptor = recebem[Math.floor(sorteio(tabuleiro, 1) * recebem.length) % recebem.length]
  const ladoDoMergulho = sorteio(tabuleiro, 2) < 0.5 ? 1 : -1
  const levantador = jogadores.find((j) => j.papel === 'levantador') ?? null

  // a hora de cada toque
  const recebe = SAQUE + SAQUE_NO_AR
  const levanta = recebe + PASSE_NO_AR + (receptor.papel === 'atacante' ? PASSE_MAIS_ALTO : 0)
  const corte = levanta + LEVANTADA_NO_AR
  const acerta = corte + CORTE_NO_AR
  const saltaAtacante = corte - SOBE_NO_SALTO
  const pousaAtacante = corte + DESCE_DO_SALTO
  const passadas = saltaAtacante - PASSADAS
  const saltaBloqueio = saltaAtacante + BLOQUEIO_DEPOIS
  const pousaBloqueio = saltaBloqueio + NO_AR_DO_BLOQUEIO
  const reune = acerta + REUNE_DEPOIS
  const tempos: Tempos = { recebe, levanta, corte, acerta, saltaAtacante, pousaAtacante, passadas, saltaBloqueio, pousaBloqueio, reune, reunidos: 0, volta: 0, fim: 0 }

  // os caminhos de cada um
  const pontoDoMergulho = receptor.lugar.clone().add(new THREE.Vector3(Math.sin(receptor.rumoNoLugar), 0, Math.cos(receptor.rumoNoLugar)).multiplyScalar(0.08))
  {
    // o lado do mergulho, no rumo do receptor (a esquerda dele)
    const esquerda = new THREE.Vector3(Math.cos(receptor.rumoNoLugar), 0, -Math.sin(receptor.rumoNoLugar))
    pontoDoMergulho.addScaledVector(esquerda, 0.34 * ladoDoMergulho)
    // sem sair da quadra
    pontoDoMergulho.x = THREE.MathUtils.clamp(pontoDoMergulho.x, -MEIA_LARGURA + 0.2, MEIA_LARGURA - 0.2)
  }
  correr(receptor, receptor.lugar, pontoDoMergulho, SAQUE + 110, false, recebe - 70 - (SAQUE + 110))
  const atacanteJ = jogadores[0]
  const saida = em(...SAIDA_DAS_PASSADAS)
  const ondeSalta = em(...ONDE_SALTA)
  // o atacante: da recepção (ou de onde mergulhou, depois de levantar do chão) até a saída das passadas, e as passadas
  {
    const de = receptor === atacanteJ ? recebe + DE_PE_DEPOIS : recebe + 60
    const origem = receptor === atacanteJ ? pontoDoMergulho : atacanteJ.lugar
    const ate = passadas - 60
    const sai = Math.min(de, ate - 250)
    correr(atacanteJ, origem, saida, sai, true, ate - sai)
    correr(atacanteJ, saida, ondeSalta, passadas, true, PASSADAS)
  }
  if (levantador) correr(levantador, levantador.lugar, em(...LEVANTADOR_NA_REDE), SAQUE + 60, true, 560)
  const meio = jogadores.find((j) => j.papel === 'meio')
  if (meio) correr(meio, meio.lugar, em(...MEIO_NO_SALTO), recebe + 120, true, Math.max(300, levanta - 260 - (recebe + 120)))
  correr(sacador, sacador.lugar, la(...FIM_DOS_PASSOS_DO_SAQUE), PASSOS_DO_SAQUE, true, SALTA_NO_SAQUE - PASSOS_DO_SAQUE)
  correr(sacador, la(...FIM_DOS_PASSOS_DO_SAQUE), la(...LUGAR_DA_DEFESA), POUSA_DO_SAQUE + 120, true, 620)
  for (const j of jogadores) if (j.papel === 'bloqueio') correr(j, j.lugar, la(...BLOQUEIO_FECHADO[j.numero]), levanta + 150, false, Math.max(250, saltaBloqueio - 120 - (levanta + 150)))

  // depois do ponto: o time vai pra roda no meio da quadra (o atacante de onde pousou), comemora e cada um volta pra
  // casa; o bloqueio volta logo
  const time = jogadores.filter((j) => j.doTime)
  const centroDaRoda = em(...MEIO_DA_RODA)
  const ondePousa = ondeSalta.clone().add(new THREE.Vector3(Math.sin(rumoT), 0, Math.cos(rumoT)).multiplyScalar(AVANCO_NO_SALTO))
  let reunidos = reune
  time.forEach((j, i) => {
    const angulo = rumoT + Math.PI + (i * 2 * Math.PI) / time.length
    j.naRoda = centroDaRoda.clone().add(new THREE.Vector3(Math.sin(angulo), 0, Math.cos(angulo)).multiplyScalar(time.length > 1 ? RAIO_DA_RODA : 0))
    const de = j === atacanteJ ? ondePousa : noCaminho(j, reune).pos
    const trecho = correr(j, de, j.naRoda, reune + (j === atacanteJ ? 120 : 0) + 60 * i)
    reunidos = Math.max(reunidos, trecho.ate)
  })
  reunidos += 120
  const volta = reunidos + COMEMORA_MS
  let fim = volta + QUADRA_DESCE_MS + 300
  for (const j of time) {
    if (j === atacanteJ || !j.naRoda) continue
    fim = Math.max(fim, correr(j, j.naRoda, j.casa, volta + 80 * j.numero).ate + 250)
  }
  for (const j of jogadores) {
    if (j.papel !== 'bloqueio') continue
    fim = Math.max(fim, correr(j, la(...BLOQUEIO_FECHADO[j.numero]), j.casa, pousaBloqueio + 500 + 150 * j.numero).ate + 250)
  }
  fim = Math.max(fim, volta + 300 + EM_VOLTA + SOME_MS + 150)
  tempos.reunidos = reunidos
  tempos.volta = volta
  tempos.fim = fim

  const a: As = {
    atacante,
    vitima,
    cena,
    lado,
    inicio: agoraDoJogo(),
    tempos,
    jogadores,
    outras,
    quadra: criarQuadra(cena),
    bola: criarBola(cena),
    voos: null as unknown as As['voos'],
    rumoDoCorte: new THREE.Vector3(),
    defesa: la(...LUGAR_DA_DEFESA),
    ondeSalta: ondeSalta.clone(),
    receptor,
    ladoDoMergulho,
    centroDaRoda,
    marcos: new Set(),
    acertou: false,
    ultimoRastro: 0,
    continua,
    avisos,
  }
  // a bola: cada toque é onde a mão (ou o antebraço) da peça vai estar naquela hora
  const tocaEm = (j: Jogador, t: number, ponto: THREE.Vector3) => pontoDaPeca(j, estadoDe(a, j, t), ponto)
  const nasMaos = tocaEm(sacador, LANCA, BOLA_NAS_MAOS)
  const noSaque = tocaEm(sacador, SAQUE, BOLA_NO_CORTE)
  const naManchete = tocaEm(receptor, recebe, BOLA_NA_MANCHETE)
  const noCorte = tocaEm(atacanteJ, corte, BOLA_NO_CORTE)
  // sem levantador, quem recebe passa pra si mesmo: um arco só até o corte, que sobe uns 0,9 acima da reta (com a
  // gravidade de sempre, em 2,3 s, subiria quase 3 e sairia da tela); o ponto do meio é desse arco
  const gDoPasse = levantador ? 4.5 : (8 * 0.9) / Math.pow((corte - recebe) / 1000, 2)
  const noToque = levantador ? tocaEm(levantador, levanta, BOLA_NO_TOQUE) : noArco(naManchete, noCorte, (levanta - recebe) / (corte - recebe), corte - recebe, gDoPasse)
  const noPeito = tocaEm(sacador, acerta, PEITO)
  a.voos = {
    lancada: { de: nasMaos, ate: noSaque, g: 4.5 },
    saque: { de: noSaque, ate: naManchete, g: gravidadePraPassar(noSaque, naManchete, SAQUE_NO_AR, 3) },
    passe: { de: naManchete, ate: noToque, g: gDoPasse },
    levantada: { de: noToque, ate: noCorte, g: gDoPasse },
    corte: { de: noCorte, ate: noPeito },
  }
  a.rumoDoCorte = noPeito.clone().sub(noCorte).setY(0).normalize()
  ases.add(a)
}

// --- o estado de cada peça -------------------------------------------------------------------------------------------
function estadoParado(j: Jogador, pos: THREE.Vector3, rumo: number): Estado {
  return { pos, rumo, inclina: 0, agacha: 0, salto: 0, afunda: 0, correndo: false, velocidade: 0, bracos: null, pernas: null, tronco: 0, olha: 0 }
}

/** O pé esquerdo e o direito parados na base (abertos, um um pouco à frente). */
const PES_NA_BASE = { esquerdo: [0.1, 0, 0.03] as [number, number, number], direito: [-0.1, 0, -0.03] as [number, number, number] }
/** No ar: os joelhos dobram e os pés vão pra trás. */
const PES_NO_AR = { esquerdo: [0.07, 0.13, -0.06] as [number, number, number], direito: [-0.07, 0.1, -0.11] as [number, number, number] }

/** O salto: sobe e desce numa parábola de altura `alto`, entre `de` e `ate`. */
const noSalto = (t: number, de: number, ate: number, alto: number) => (t > de && t < ate ? alto * 4 * fracao(t, de, ate) * (1 - fracao(t, de, ate)) : 0)

/** Onde a bola está (pra quem olha pra ela). */
function bolaEm(a: As, t: number): THREE.Vector3 | null {
  const { voos, tempos } = a
  if (!voos || t < LANCA) return null
  if (t < SAQUE) return noArco(voos.lancada.de, voos.lancada.ate, fracao(t, LANCA, SAQUE), SAQUE - LANCA, voos.lancada.g)
  if (t < tempos.recebe) return noArco(voos.saque.de, voos.saque.ate, fracao(t, SAQUE, tempos.recebe), SAQUE_NO_AR, voos.saque.g)
  if (t < tempos.levanta) return noArco(voos.passe.de, voos.passe.ate, fracao(t, tempos.recebe, tempos.levanta), tempos.levanta - tempos.recebe, voos.passe.g)
  if (t < tempos.corte) return noArco(voos.levantada.de, voos.levantada.ate, fracao(t, tempos.levanta, tempos.corte), LEVANTADA_NO_AR, voos.levantada.g)
  if (t < tempos.acerta) return voos.corte.de.clone().lerp(voos.corte.ate, fracao(t, tempos.corte, tempos.acerta))
  return null
}

/** Virada pra bola (só em volta do eixo de cima), devagar: olha onde a bola estava um instante antes. */
function rumoPraBola(a: As, j: Jogador, t: number, pos: THREE.Vector3, rumo: number): number {
  const bola = bolaEm(a, t - 160)
  if (!bola) return rumo
  const alvo = rumoDe(pos, bola)
  // nunca de costas pra rede: no máximo 80° pra cada lado do rumo de sempre
  const desvio = THREE.MathUtils.clamp(diferenca(rumo, alvo), -1.4, 1.4)
  return rumo + desvio
}

/** A cabeça acompanhando a altura da bola. */
function olharPraBola(a: As, j: Jogador, t: number, pos: THREE.Vector3): number {
  const bola = bolaEm(a, t - 80)
  if (!bola) return 0
  const altura = bola.y - (j.chao + 0.66 * j.escala)
  const longe = Math.max(0.3, Math.hypot(bola.x - pos.x, bola.z - pos.z))
  return THREE.MathUtils.clamp(Math.atan2(altura, longe), -0.4, 0.7)
}

function estadoDe(a: As, j: Jogador, t: number): Estado {
  const e = estadoSemCavalo(a, j, t)
  // o cavalo não dobra as pernas (agachar o afundaria no chão) e só tomba um pouco no mergulho
  if (j.cavalo) {
    e.agacha = 0
    e.inclina = THREE.MathUtils.clamp(e.inclina, -0.3, 0.3)
  }
  return e
}

function estadoSemCavalo(a: As, j: Jogador, t: number): Estado {
  const { tempos } = a
  // o começo: afunda na casa e sobe no lugar da quadra
  const some = TIRA_DE + j.atraso
  const sobeDe = some + SOME_MS + ENTRE_SOME_E_SOBE
  if (t < sobeDe) {
    const e = estadoParado(j, j.casa.clone(), j.rumoDaCasa)
    e.afunda = AFUNDA * Math.pow(fracao(t, some, some + SOME_MS), 2)
    return e
  }
  const { pos, trecho, u } = noCaminho(j, t)
  const e = estadoParado(j, pos, j.rumoNoLugar)
  e.afunda = AFUNDA * Math.pow(1 - fracao(t, sobeDe, sobeDe + SOBE_MS), 2)
  e.bracos = POSES.pronto
  e.pernas = PES_NA_BASE
  e.agacha = 0.05 * sobe(t, sobeDe + SOBE_MS, sobeDe + SOBE_MS + 300)
  if (trecho?.correndo) {
    e.correndo = true
    e.velocidade = trecho.origem.distanceTo(trecho.destino) / Math.max(0.05, (trecho.ate - trecho.de) / 1000)
    e.rumo = rumoDe(trecho.origem, trecho.destino)
    e.bracos = null
    e.pernas = null
    e.agacha = 0
  }
  if (t >= tempos.reune) {
    posarNaFesta(a, j, t, e, trecho, u)
    return e
  }
  switch (j.papel) {
    case 'sacador':
      posarSacador(a, j, t, e)
      break
    case 'atacante':
      if (j === a.receptor && t < tempos.recebe + DE_PE_DEPOIS && !e.correndo) posarReceptor(a, j, t, e)
      else posarAtacante(a, j, t, e)
      break
    case 'levantador':
      posarLevantador(a, j, t, e)
      break
    case 'meio':
      posarMeio(a, j, t, e)
      break
    case 'bloqueio':
      posarBloqueio(a, j, t, e)
      break
    case 'passador':
      if (j === a.receptor && t < tempos.recebe + DE_PE_DEPOIS) posarReceptor(a, j, t, e)
      else if (!e.correndo) e.rumo = rumoPraBola(a, j, t, e.pos, j.rumoNoLugar)
      break
  }
  if (!e.correndo && j.papel !== 'sacador' && j.papel !== 'bloqueio') e.olha = olharPraBola(a, j, t, e.pos)
  return e
}

/** A peça capturada: segura a bola, lança, dá as passadas, salta e saca forte, cai, entra na defesa e vê o corte vindo. */
function posarSacador(a: As, j: Jogador, t: number, e: Estado) {
  const { tempos } = a
  if (t < LANCA) {
    e.bracos = misturarPoses(POSES.pronto, simetrica([-0.06, -0.1, 0.15], 'aberta'), sobe(t, BOLA_SURGE - 200, BOLA_SURGE))
    e.agacha = 0.02
    return
  }
  if (t < POUSA_DO_SAQUE) {
    // lança com as duas mãos, as passadas (o clipe da corrida), o embalo, o salto armando o braço e o saque
    const salto = noSalto(t, SALTA_NO_SAQUE, POUSA_DO_SAQUE, SALTO_DO_SAQUE * j.escala)
    e.salto = salto
    if (t < PASSOS_DO_SAQUE) e.bracos = misturarPoses(simetrica([-0.06, -0.1, 0.15], 'aberta'), POSES.toqueSai, sobe(t, LANCA, LANCA + 120))
    else if (t < SALTA_NO_SAQUE) {
      e.bracos = misturarPoses(POSES.toqueSai, POSES.embalo, sobe(t, SALTA_NO_SAQUE - 220, SALTA_NO_SAQUE - 60))
      e.correndo = t < SALTA_NO_SAQUE - 110
      if (!e.correndo) {
        e.pernas = PES_NA_BASE
        e.agacha = 0.09 * sobe(t, SALTA_NO_SAQUE - 110, SALTA_NO_SAQUE - 30)
      }
    } else {
      e.correndo = false
      posarCorteNoAr(e, t, SALTA_NO_SAQUE, SAQUE, POUSA_DO_SAQUE)
    }
    e.rumo = j.rumoNoLugar
    return
  }
  // de pé, na defesa: olha o ataque do outro lado
  e.rumo = e.correndo ? e.rumo : misturarRumo(j.rumoNoLugar, rumoDe(e.pos, a.ondeSalta), sobe(t, POUSA_DO_SAQUE + 700, tempos.levanta))
  if (!e.correndo) {
    e.bracos = misturarPoses(POSES.pronto, POSES.defesa, sobe(t, POUSA_DO_SAQUE + 700, tempos.levanta))
    e.agacha = 0.05 + 0.05 * sobe(t, POUSA_DO_SAQUE + 700, tempos.levanta)
    e.pernas = PES_NA_BASE
    e.tronco = 0.15 * sobe(t, POUSA_DO_SAQUE + 700, tempos.levanta)
    // a bola vindo: ela se ergue no susto (de pé, como o voo começa) com os braços na frente do rosto
    const medo = sobe(t, tempos.corte - 40, tempos.corte + 90)
    if (medo > 0) {
      e.bracos = misturarPoses(e.bracos, POSES.medo, medo)
      e.tronco -= 0.2 * medo
      e.agacha *= 1 - medo
    }
    e.olha = 0.15
  }
}

/** No ar, do corte e do saque: os braços sobem, a direita arma atrás da cabeça, o tronco arqueia pra trás, e no alto o
 * braço vem com o corpo todo; depois desce cruzando o corpo. As pernas recolhem e esticam pro pouso. */
function posarCorteNoAr(e: Estado, t: number, salta: number, toca: number, pousa: number) {
  const subindo = sobe(t, salta, salta + 100)
  const arma = sobe(t, salta + 60, toca - 110)
  const bate = sobe(t, toca - 90, toca)
  const segue = sobe(t, toca + 20, toca + 200)
  let bracos = misturarPoses(POSES.embalo, POSES.subindo, subindo)
  bracos = misturarPoses(bracos, POSES.armado, arma)
  bracos = misturarPoses(bracos, POSES.corte, bate)
  e.bracos = misturarPoses(bracos, POSES.segue, segue)
  e.tronco = -0.32 * arma * (1 - bate) + 0.32 * bate * (1 - 0.5 * sobe(t, toca + 150, pousa))
  const estica = sobe(t, pousa - 130, pousa)
  e.pernas = {
    esquerdo: misturar(misturar(PES_NA_BASE.esquerdo, PES_NO_AR.esquerdo, sobe(t, salta, salta + 120)), PES_NA_BASE.esquerdo, estica),
    direito: misturar(misturar(PES_NA_BASE.direito, PES_NO_AR.direito, sobe(t, salta, salta + 120)), PES_NA_BASE.direito, estica),
  }
  e.agacha = 0.09 * (1 - sobe(t, salta - 10, salta + 60))
  e.olha = 0.35 * (1 - bate)
}

/** Quem recebe o saque: se joga pro lado da bola com a manchete, cai no chão e levanta. */
function posarReceptor(a: As, j: Jogador, t: number, e: Estado) {
  const { tempos } = a
  const vai = sobe(t, SAQUE + 110, tempos.recebe - 60)
  if (vai <= 0) return
  e.correndo = false
  e.velocidade = 0
  e.rumo = j.rumoNoLugar
  const cai = sobe(t, tempos.recebe + 60, tempos.recebe + 330)
  const levanta = sobe(t, tempos.recebe + 520, tempos.recebe + 880)
  e.bracos = misturarPoses(misturarPoses(POSES.pronto, POSES.manchete, sobe(t, SAQUE + 160, tempos.recebe - 120)), POSES.pronto, levanta)
  // deitado de lado, o corpo gira em volta dos pés: sem agachar (senão o quadril e o ombro entram no chão)
  const deitado = cai * (1 - levanta)
  e.agacha = (0.05 + 0.08 * vai * (1 - levanta)) * (1 - deitado)
  e.inclina = a.ladoDoMergulho * (0.32 * vai * (1 - levanta) + 0.85 * deitado)
  e.tronco = 0.25 * vai * (1 - levanta)
  // o pé do lado do mergulho vai longe; deitado, as pernas ficam com o clipe
  const abre = 0.06 * vai
  e.pernas = cai > 0.3 && levanta < 0.7 ? null : { esquerdo: [0.1 + (a.ladoDoMergulho > 0 ? abre : 0), 0, 0.05], direito: [-0.1 - (a.ladoDoMergulho < 0 ? abre : 0), 0, -0.03] }
  e.olha = 0.1
}

/** O atacante: espera na recepção, vai pra saída, as três passadas (os braços pra trás no fim), o salto e o corte. */
function posarAtacante(a: As, j: Jogador, t: number, e: Estado) {
  const { tempos } = a
  if (t < tempos.passadas) {
    if (!e.correndo) e.rumo = rumoPraBola(a, j, t, e.pos, j.rumoNoLugar)
    return
  }
  if (t < tempos.saltaAtacante) {
    // as passadas: a corrida, com os braços indo pra trás na última, e a freada pra saltar (os dois pés juntos)
    const freia = tempos.saltaAtacante - 130
    e.correndo = t < freia
    e.bracos = misturarPoses(POSES.pronto, POSES.embalo, sobe(t, tempos.saltaAtacante - 260, tempos.saltaAtacante - 70))
    if (!e.correndo) {
      e.pernas = PES_NA_BASE
      e.agacha = 0.1 * sobe(t, freia, tempos.saltaAtacante - 30)
      e.tronco = 0.2 * sobe(t, freia, tempos.saltaAtacante - 30)
    }
    return
  }
  e.correndo = false
  const ondeSalta = noCaminho(j, tempos.saltaAtacante).pos
  const rumoDoSalto = rumoDe(ondeSalta, a.defesa)
  // no ar: avança um pouco pra rede e vira o corpo pro rumo do corte (a paralela)
  const u = fracao(t, tempos.saltaAtacante, tempos.pousaAtacante)
  const rumoNaRede = (a.lado === 1 ? Math.PI : 0) as number
  e.pos = ondeSalta.clone().add(new THREE.Vector3(Math.sin(rumoNaRede), 0, Math.cos(rumoNaRede)).multiplyScalar(AVANCO_NO_SALTO * suave(u)))
  e.rumo = misturarRumo(rumoNaRede, rumoDoSalto, sobe(t, tempos.saltaAtacante, tempos.corte - 60))
  e.salto = noSalto(t, tempos.saltaAtacante, tempos.pousaAtacante, SALTO_DO_CORTE * j.escala)
  if (t < tempos.pousaAtacante) {
    posarCorteNoAr(e, t, tempos.saltaAtacante, tempos.corte, tempos.pousaAtacante)
    return
  }
  // o pouso: agacha e levanta, olhando a peça voar
  const pouso = 1 - sobe(t, tempos.pousaAtacante + 80, tempos.pousaAtacante + 380)
  e.agacha = 0.1 * pouso
  e.pernas = PES_NA_BASE
  e.bracos = misturarPoses(POSES.segue, POSES.pronto, sobe(t, tempos.pousaAtacante, tempos.pousaAtacante + 350))
  e.tronco = 0.15 * pouso
}

/** O levantador: entra na rede, vira pra entrada de rede da esquerda e levanta nas pontas dos dedos. */
function posarLevantador(a: As, j: Jogador, t: number, e: Estado) {
  const { tempos } = a
  if (e.correndo) return
  // virado pro passe e, perto do toque, pra entrada de rede (a esquerda do time)
  // a esquerda do time (de frente pra rede, a esquerda de quem olha é +x no modelo: um quarto de volta a mais no rumo)
  const pro4 = j.rumoNoLugar + Math.PI / 2
  const praOPasse = rumoDe(e.pos, a.voos ? a.voos.passe.de : e.pos)
  e.rumo = t < tempos.recebe ? j.rumoNoLugar : misturarRumo(praOPasse, pro4, sobe(t, tempos.levanta - 420, tempos.levanta - 140))
  const maos = sobe(t, tempos.levanta - 380, tempos.levanta - 120)
  const sai = sobe(t, tempos.levanta, tempos.levanta + 160)
  e.bracos = misturarPoses(misturarPoses(POSES.pronto, POSES.toque, maos), POSES.toqueSai, sai)
  e.bracos = misturarPoses(e.bracos, POSES.pronto, sobe(t, tempos.levanta + 450, tempos.levanta + 800))
  e.agacha = 0.06 * maos * (1 - sai) + 0.03
  e.salto = 0.03 * j.escala * sai * (1 - sobe(t, tempos.levanta + 200, tempos.levanta + 400))
  e.olha = 0.5 * maos * (1 - sobe(t, tempos.levanta + 100, tempos.levanta + 500))
}

/** O meio: corre pra rede e salta pra uma bola rápida que não vem (a finta que segura o bloqueio). */
function posarMeio(a: As, j: Jogador, t: number, e: Estado) {
  const { tempos } = a
  const salta = tempos.levanta - 110
  const pousa = salta + 520
  if (t < salta - 160 || t > pousa + 300) return
  e.correndo = false
  e.salto = noSalto(t, salta, pousa, SALTO_DO_MEIO * j.escala)
  if (t < salta) {
    e.bracos = misturarPoses(POSES.pronto, POSES.embalo, sobe(t, salta - 160, salta - 30))
    e.agacha = 0.08 * sobe(t, salta - 160, salta - 30)
    e.pernas = PES_NA_BASE
  } else if (t < pousa) {
    e.bracos = misturarPoses(POSES.subindo, POSES.armado, sobe(t, salta + 40, salta + 200))
    e.pernas = { esquerdo: misturar(PES_NA_BASE.esquerdo, PES_NO_AR.esquerdo, sobe(t, salta, salta + 120) * (1 - sobe(t, pousa - 130, pousa))), direito: misturar(PES_NA_BASE.direito, PES_NO_AR.direito, sobe(t, salta, salta + 120) * (1 - sobe(t, pousa - 130, pousa))) }
  } else {
    e.bracos = misturarPoses(POSES.armado, POSES.pronto, sobe(t, pousa, pousa + 250))
    e.agacha = 0.08 * (1 - sobe(t, pousa + 60, pousa + 300))
    e.pernas = PES_NA_BASE
  }
}

/** O bloqueio: as mãos prontas, os passos de lado pra fechar a diagonal e o salto com os braços por cima da rede. */
function posarBloqueio(a: As, j: Jogador, t: number, e: Estado) {
  const { tempos } = a
  e.rumo = j.rumoNoLugar
  e.correndo = false
  e.bracos = POSES.bloqueioPronto
  e.agacha = 0.06
  e.pernas = PES_NA_BASE
  if (t < tempos.saltaBloqueio - 140) return
  const salta = tempos.saltaBloqueio
  const pousa = tempos.pousaBloqueio
  e.salto = noSalto(t, salta, pousa, SALTO_DO_BLOQUEIO * j.escala)
  e.agacha = t < salta ? 0.06 + 0.06 * sobe(t, salta - 140, salta - 20) : 0.12 * (1 - sobe(t, salta - 10, salta + 60)) + 0.1 * sobe(t, pousa - 20, pousa + 60) * (1 - sobe(t, pousa + 120, pousa + 400))
  e.bracos = misturarPoses(misturarPoses(POSES.bloqueioPronto, POSES.bloqueio, sobe(t, salta - 40, salta + 120)), POSES.bloqueioPronto, sobe(t, pousa - 80, pousa + 200))
  if (t > salta && t < pousa) e.pernas = { esquerdo: misturar(PES_NA_BASE.esquerdo, [0.08, 0.06, -0.02], sobe(t, salta, salta + 100)), direito: misturar(PES_NA_BASE.direito, [-0.08, 0.06, -0.02], sobe(t, salta, salta + 100)) }
  // depois do ponto, olha pra trás, pra peça que voou
  e.olha = -0.1 * sobe(t, tempos.acerta, tempos.acerta + 300)
}

/** Depois do ponto: correndo pra roda, a comemoração (o clipe) e a volta pra casa. */
function posarNaFesta(a: As, j: Jogador, t: number, e: Estado, trecho: Trecho | null, u: number) {
  const { tempos } = a
  if (j.papel === 'sacador') return
  if (j.papel === 'bloqueio') {
    if (!e.correndo) {
      posarBloqueio(a, j, t, e)
      if (t > tempos.pousaBloqueio + 500 && noCaminho(j, t).trecho === null) {
        e.bracos = null
        e.pernas = null
        e.agacha = 0
        e.rumo = j.rumoDaCasa
      }
    }
    return
  }
  // o atacante ainda pousando
  if (j.papel === 'atacante' && t < tempos.pousaAtacante + 400 && !trecho) {
    posarAtacante(a, j, t, e)
    return
  }
  if (e.correndo) return
  e.bracos = null
  e.pernas = null
  e.agacha = 0
  if (t < tempos.volta && j.naRoda) {
    // na roda, virado pro meio
    e.rumo = rumoDe(j.naRoda, a.centroDaRoda)
    if (j.naRoda.distanceTo(a.centroDaRoda) < 1e-3) e.rumo = rumoDoTime(a.lado) + Math.PI
    return
  }
  // de volta em casa (o atacante fica na roda: o lance o leva pra casa da peça capturada)
  if (j.papel !== 'atacante' && u >= 0 && !trecho && t > tempos.volta) e.rumo = j.rumoDaCasa
}

// --- aplicar o estado na peça ---------------------------------------------------------------------------------------
const giroDoRumo = new THREE.Quaternion()
const giroDeLado = new THREE.Quaternion()
const FRENTE = new THREE.Vector3(0, 0, 1)

/** Um ponto do espaço do modelo no mundo, com a peça no estado `e` (antes da pose: pros toques da bola). */
function pontoDaPeca(j: Jogador, e: Estado, ponto: THREE.Vector3): THREE.Vector3 {
  giroDoRumo.setFromAxisAngle(CIMA, e.rumo)
  giroDeLado.setFromAxisAngle(FRENTE, -e.inclina)
  const giro = giroDoRumo.clone().multiply(giroDeLado)
  const local = (j.cavalo ? ponto.clone().add(NO_CAVALO) : ponto.clone()).multiplyScalar(j.escala)
  return local.applyQuaternion(giro).add(new THREE.Vector3(e.pos.x, j.chao + e.salto - e.agacha * j.escala - e.afunda, e.pos.z))
}

function trocarClipe(j: Jogador, clipe: Jogador['clipe'], velocidade: number) {
  const acoes = j.peca.userData.acoesRPG as Record<string, THREE.AnimationAction> | undefined
  if (!acoes) return
  if (clipe === 'Run') {
    const corrida = acoes.Run ?? acoes.Walk
    if (corrida) {
      const dados = j.peca.userData.dadosRPG as DadosRPG | undefined
      const doClipe = (acoes.Run ? (dados?.velocidadeRun ?? 1.88) : (dados?.velocidadeWalk ?? 0.9)) * j.escala
      corrida.setEffectiveTimeScale(THREE.MathUtils.clamp(velocidade / Math.max(0.1, doClipe), 0.6, 2.2))
    }
  }
  if (clipe === j.clipe) return
  j.clipe = clipe
  if (clipe === 'Comemorar') {
    tocarClipeRPGUmaVez(j.peca, 'Comemorar', { entrada: 0.2, saida: 0.3 })
    return
  }
  const acao = clipe === 'Run' ? (acoes.Run ?? acoes.Walk) : acoes.Parado
  if (!acao) return
  desligarClipesRPG(acoes, acao, 0.18)
  acao.reset().setLoop(THREE.LoopRepeat, Infinity).fadeIn(0.18).play()
  if (clipe === 'Parado') acao.setEffectiveTimeScale(1)
}

function girarTronco(peca: THREE.Object3D, angulo: number) {
  if (Math.abs(angulo) < 1e-4) return
  const eixo = new THREE.Vector3(1, 0, 0).transformDirection(peca.matrixWorld)
  const giro = new THREE.Quaternion().setFromAxisAngle(eixo, angulo / 2)
  for (const nome of ['Spine', 'Spine1']) {
    const osso = ossoRPG(peca, nome)
    if (osso) girarOssoNoMundo(osso, giro)
  }
}

function aplicar(a: As, j: Jogador, e: Estado, t: number) {
  const { peca } = j
  peca.position.set(e.pos.x, j.chao + e.salto - e.agacha * j.escala - e.afunda, e.pos.z)
  giroDoRumo.setFromAxisAngle(CIMA, e.rumo)
  giroDeLado.setFromAxisAngle(FRENTE, -e.inclina)
  peca.quaternion.copy(giroDoRumo).multiply(giroDeLado)
  peca.visible = e.afunda < AFUNDA - 1e-3
  // o clipe: a corrida, o Parado ou (na roda) a comemoração, que toca uma vez
  const comemora = j.doTime && t >= a.tempos.reunidos + 80 * (j.numero + (j.papel === 'atacante' ? 0 : 1)) && t < a.tempos.volta && !e.correndo
  trocarClipe(j, e.correndo ? 'Run' : comemora ? 'Comemorar' : j.clipe === 'Comemorar' && t < a.tempos.volta ? 'Comemorar' : 'Parado', e.velocidade)
  if (!peca.visible) return
  peca.updateMatrixWorld(true)
  girarTronco(peca, e.tronco)
  // as pernas pela IK (o cavalo fica com o clipe: o cavaleiro está montado)
  if (e.pernas && !j.cavalo) {
    const pe = ([x, y, z]: [number, number, number]) => peca.localToWorld(new THREE.Vector3(x, y + e.agacha, z))
    levarPernaAte(peca, 'Left', pe(e.pernas.esquerdo), 1)
    levarPernaAte(peca, 'Right', pe(e.pernas.direito), 1)
  }
  if (e.bracos) {
    for (const lado of ['Left', 'Right'] as const) {
      const ombro = ossoRPG(peca, `${lado}Arm`)
      if (!ombro) continue
      const alvo = lado === 'Left' ? e.bracos.esquerda : e.bracos.direita
      const noOmbro = peca.worldToLocal(ombro.getWorldPosition(new THREE.Vector3()))
      const ponto = peca.localToWorld(noOmbro.add(new THREE.Vector3(...alvo.ponto)))
      levarBracoAte(peca, lado, ponto, 1, alvo.dobra ? new THREE.Vector3(...alvo.dobra) : undefined)
    }
    pedirMao(peca, 'ambas', e.bracos.mao)
  }
  if (Math.abs(e.olha) > 1e-3) {
    const pescoco = ossoRPG(peca, 'Neck')
    if (pescoco) girarOssoNoMundo(pescoco, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0).transformDirection(peca.matrixWorld), -e.olha))
  }
}

// --- a quadra, a rede e a bola --------------------------------------------------------------------------------------
function criarQuadra(cena: THREE.Object3D): Quadra {
  const grupo = new THREE.Group()
  const materiais: THREE.Material[] = []
  const geometrias: THREE.BufferGeometry[] = []
  const guardar = <M extends THREE.Material>(m: M) => (materiais.push(m), m)
  const geo = <G extends THREE.BufferGeometry>(g: G) => (geometrias.push(g), g)

  // o piso da quadra e a zona livre em volta (até a beira do tabuleiro), por cima das casas
  const piso = new THREE.Mesh(
    geo(new THREE.PlaneGeometry(2 * MEIA_LARGURA, 2 * MEIO_COMPRIMENTO)),
    guardar(new THREE.MeshStandardMaterial({ color: COR_DO_PISO, roughness: 0.75, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })),
  )
  piso.rotation.x = -Math.PI / 2
  piso.position.y = TAMPO + 0.003
  const borda = new THREE.Shape([new THREE.Vector2(-4, -4), new THREE.Vector2(4, -4), new THREE.Vector2(4, 4), new THREE.Vector2(-4, 4)])
  borda.holes.push(new THREE.Path([new THREE.Vector2(-MEIA_LARGURA, -MEIO_COMPRIMENTO), new THREE.Vector2(-MEIA_LARGURA, MEIO_COMPRIMENTO), new THREE.Vector2(MEIA_LARGURA, MEIO_COMPRIMENTO), new THREE.Vector2(MEIA_LARGURA, -MEIO_COMPRIMENTO)]))
  const zona = new THREE.Mesh(
    geo(new THREE.ShapeGeometry(borda)),
    guardar(new THREE.MeshStandardMaterial({ color: COR_DA_ZONA_LIVRE, roughness: 0.75, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })),
  )
  zona.rotation.x = -Math.PI / 2
  zona.position.y = TAMPO + 0.003
  grupo.add(piso, zona)

  // as linhas: as laterais, os fundos, a do meio e as de ataque; cada uma se desenha de uma ponta à outra
  const materialDaLinha = guardar(new THREE.MeshBasicMaterial({ color: COR_DAS_LINHAS, transparent: true, opacity: 1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }))
  const linhas: Quadra['linhas'] = []
  const linha = (de: THREE.Vector2, ate: THREE.Vector2, atraso: number) => {
    const comprimento = de.distanceTo(ate)
    const g = geo(new THREE.PlaneGeometry(comprimento, LARGURA_DA_LINHA))
    // cresce a partir da ponta `de`
    g.translate(comprimento / 2, 0, 0)
    const malha = new THREE.Mesh(g, materialDaLinha)
    malha.rotation.set(-Math.PI / 2, 0, Math.atan2(ate.y - de.y, ate.x - de.x))
    // no plano deitado, o y da forma vira o -z do mundo
    malha.rotation.z = Math.atan2(-(ate.y - de.y), ate.x - de.x)
    malha.position.set(de.x, TAMPO + 0.005, de.y)
    malha.scale.x = 0.0001
    grupo.add(malha)
    linhas.push({ malha, atraso })
  }
  const [x, z] = [MEIA_LARGURA, MEIO_COMPRIMENTO]
  linha(new THREE.Vector2(-x, -z), new THREE.Vector2(-x, z), 0)
  linha(new THREE.Vector2(x, z), new THREE.Vector2(x, -z), 0)
  linha(new THREE.Vector2(-x, z), new THREE.Vector2(x, z), 180)
  linha(new THREE.Vector2(x, -z), new THREE.Vector2(-x, -z), 180)
  linha(new THREE.Vector2(-x, 0), new THREE.Vector2(x, 0), 300)
  linha(new THREE.Vector2(-x, LINHA_DE_ATAQUE), new THREE.Vector2(x, LINHA_DE_ATAQUE), 380)
  linha(new THREE.Vector2(x, -LINHA_DE_ATAQUE), new THREE.Vector2(-x, -LINHA_DE_ATAQUE), 380)

  // a rede: os dois postes, a malha (linhas finas), as faixas de cima e de baixo e as antenas listradas
  const rede = new THREE.Group()
  const metal = guardar(new THREE.MeshStandardMaterial({ color: 0xd9d4c8, metalness: 0.6, roughness: 0.35 }))
  const geoPoste = geo(new THREE.CylinderGeometry(0.035, 0.04, REDE_ALTO + 0.12, 12))
  for (const lado of [-1, 1]) {
    const poste = new THREE.Mesh(geoPoste, metal)
    poste.position.set(lado * POSTE, TAMPO + (REDE_ALTO + 0.12) / 2, 0)
    poste.castShadow = true
    rede.add(poste)
  }
  const pontos: number[] = []
  for (let xi = -POSTE + 0.1; xi <= POSTE - 0.1 + 1e-6; xi += 0.075) pontos.push(xi, REDE_BAIXO, 0, xi, REDE_ALTO, 0)
  for (let y = REDE_BAIXO; y <= REDE_ALTO + 1e-6; y += 0.075) pontos.push(-POSTE + 0.1, y, 0, POSTE - 0.1, y, 0)
  const geoMalha = geo(new THREE.BufferGeometry())
  geoMalha.setAttribute('position', new THREE.Float32BufferAttribute(pontos, 3))
  rede.add(new THREE.LineSegments(geoMalha, guardar(new THREE.LineBasicMaterial({ color: 0x1a1a1a, transparent: true, opacity: 0.85 }))))
  const branco = guardar(new THREE.MeshStandardMaterial({ color: 0xf6f2e8, roughness: 0.6 }))
  const faixaDeCima = new THREE.Mesh(geo(new THREE.BoxGeometry(2 * (POSTE - 0.1), 0.05, 0.012)), branco)
  faixaDeCima.position.y = REDE_ALTO - 0.025
  const faixaDeBaixo = new THREE.Mesh(geo(new THREE.BoxGeometry(2 * (POSTE - 0.1), 0.02, 0.01)), branco)
  faixaDeBaixo.position.y = REDE_BAIXO + 0.01
  rede.add(faixaDeCima, faixaDeBaixo)
  const geoAntena = geo(new THREE.CylinderGeometry(0.008, 0.008, ANTENA + (REDE_ALTO - REDE_BAIXO), 6, 8))
  const cores: number[] = []
  const posicoes = geoAntena.getAttribute('position')
  const vermelho = new THREE.Color(0xc0392b)
  const claro = new THREE.Color(0xf6f2e8)
  for (let i = 0; i < posicoes.count; i++) {
    const faixa = Math.floor((posicoes.getY(i) + 1) / 0.1) % 2
    const cor = faixa ? vermelho : claro
    cores.push(cor.r, cor.g, cor.b)
  }
  geoAntena.setAttribute('color', new THREE.Float32BufferAttribute(cores, 3))
  const listrada = guardar(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }))
  for (const lado of [-1, 1]) {
    const antena = new THREE.Mesh(geoAntena, listrada)
    antena.position.set(lado * MEIA_LARGURA, REDE_BAIXO + (ANTENA + (REDE_ALTO - REDE_BAIXO)) / 2, 0)
    rede.add(antena)
  }
  rede.position.y = -AFUNDA
  rede.visible = false
  grupo.add(rede)
  cena.add(grupo)
  return { grupo, piso, zona, linhas, rede, materiais, geometrias }
}

/** A bola: os gomos em faixas (três por face de um cubo, como a de verdade), nas cores do jogo, e a sombra no chão. */
function geometriaDaBola(): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(RAIO_DA_BOLA, 28, 20)
  const posicoes = g.getAttribute('position')
  const cores: number[] = []
  const creme = new THREE.Color(0xf6efdc)
  const ouro = new THREE.Color(0xd9a640)
  const azul = new THREE.Color(0x2f5f8a)
  const v = new THREE.Vector3()
  for (let i = 0; i < posicoes.count; i++) {
    v.fromBufferAttribute(posicoes, i).normalize()
    const eixos = [Math.abs(v.x), Math.abs(v.y), Math.abs(v.z)]
    const face = eixos.indexOf(Math.max(...eixos))
    // em cada face, três faixas ao longo de outro eixo; a do meio colorida (ouro numa face, azul na vizinha)
    const ao = [v.y, v.z, v.x][face] / Math.max(1e-6, eixos[face])
    const doMeio = Math.abs(ao) < 1 / 3
    const cor = doMeio ? (face === 1 ? creme : face === 0 ? ouro : azul) : creme
    cores.push(cor.r, cor.g, cor.b)
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(cores, 3))
  return g
}

let recursosDaBola: { geometria: THREE.BufferGeometry; material: THREE.MeshStandardMaterial; sombra: THREE.BufferGeometry; materialDaSombra: THREE.MeshBasicMaterial } | null = null
function osRecursosDaBola() {
  recursosDaBola ??= {
    geometria: geometriaDaBola(),
    material: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 }),
    sombra: new THREE.CircleGeometry(RAIO_DA_BOLA * 1.1, 20),
    materialDaSombra: new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6 }),
  }
  return recursosDaBola
}

function criarBola(cena: THREE.Object3D): Bola {
  const r = osRecursosDaBola()
  const malha = new THREE.Mesh(r.geometria, r.material)
  malha.castShadow = true
  malha.visible = false
  const sombra = new THREE.Mesh(r.sombra, r.materialDaSombra.clone())
  sombra.rotation.x = -Math.PI / 2
  sombra.visible = false
  cena.add(malha, sombra)
  return { malha, sombra }
}

/** Os materiais do Ás pra preparar com os outros (a quadra é montada de novo a cada vez; a bola, uma vez só). */
export function objetosDoAsParaAquecer(): THREE.Object3D[] {
  const cena = new THREE.Group()
  const quadra = criarQuadra(cena)
  quadra.rede.visible = true
  const bola = criarBola(cena)
  bola.malha.visible = true
  bola.sombra.visible = true
  return [cena]
}

function moverQuadra(a: As, t: number) {
  const { quadra, tempos } = a
  const desfaz = sobe(t, tempos.volta + 200, tempos.volta + 200 + QUADRA_DESCE_MS)
  const tinta = sobe(t, LINHAS_DE, LINHAS_DE + LINHAS_MS) * (1 - desfaz)
  ;(quadra.piso.material as THREE.MeshStandardMaterial).opacity = 0.6 * tinta
  ;(quadra.zona.material as THREE.MeshStandardMaterial).opacity = 0.45 * tinta
  for (const { malha, atraso } of quadra.linhas) {
    malha.scale.x = Math.max(0.0001, sobe(t, LINHAS_DE + atraso, LINHAS_DE + atraso + LINHAS_MS - 200))
    ;(malha.material as THREE.MeshBasicMaterial).opacity = 1 - desfaz
  }
  const ergue = fracao(t, REDE_DE, REDE_DE + REDE_MS)
  const abaixo = AFUNDA * (Math.pow(1 - ergue, 2) + desfaz * desfaz)
  quadra.rede.position.y = -Math.min(AFUNDA, abaixo)
  quadra.rede.visible = ergue > 0 && abaixo < AFUNDA - 1e-3
}

function moverBola(a: As, t: number) {
  const { bola, tempos, voos } = a
  let ponto: THREE.Vector3 | null = null
  let velocidade = new THREE.Vector3()
  let tamanho = 1
  if (t >= BOLA_SURGE && t < LANCA) {
    const sacador = a.jogadores.find((j) => j.papel === 'sacador')
    if (sacador) ponto = pontoDaPeca(sacador, estadoDe(a, sacador, t), BOLA_NAS_MAOS)
    tamanho = sobe(t, BOLA_SURGE, BOLA_SURGE + 150)
  } else if (t >= LANCA && t < SAQUE) {
    const u = fracao(t, LANCA, SAQUE)
    ponto = noArco(voos.lancada.de, voos.lancada.ate, u, SAQUE - LANCA, voos.lancada.g)
    velocidade = velocidadeNoArco(voos.lancada.de, voos.lancada.ate, u, SAQUE - LANCA, voos.lancada.g)
  } else if (t >= SAQUE && t < tempos.recebe) {
    const u = fracao(t, SAQUE, tempos.recebe)
    ponto = noArco(voos.saque.de, voos.saque.ate, u, SAQUE_NO_AR, voos.saque.g)
    velocidade = velocidadeNoArco(voos.saque.de, voos.saque.ate, u, SAQUE_NO_AR, voos.saque.g)
  } else if (t >= tempos.recebe && t < tempos.levanta) {
    const u = fracao(t, tempos.recebe, tempos.levanta)
    ponto = noArco(voos.passe.de, voos.passe.ate, u, tempos.levanta - tempos.recebe, voos.passe.g)
    velocidade = velocidadeNoArco(voos.passe.de, voos.passe.ate, u, tempos.levanta - tempos.recebe, voos.passe.g)
  } else if (t >= tempos.levanta && t < tempos.corte) {
    const u = fracao(t, tempos.levanta, tempos.corte)
    ponto = noArco(voos.levantada.de, voos.levantada.ate, u, LEVANTADA_NO_AR, voos.levantada.g)
    velocidade = velocidadeNoArco(voos.levantada.de, voos.levantada.ate, u, LEVANTADA_NO_AR, voos.levantada.g)
  } else if (t >= tempos.corte && t < tempos.acerta) {
    ponto = voos.corte.de.clone().lerp(voos.corte.ate, fracao(t, tempos.corte, tempos.acerta))
    velocidade = voos.corte.ate.clone().sub(voos.corte.de).divideScalar(CORTE_NO_AR / 1000)
  } else if (t >= tempos.acerta) {
    // o rebote: a bola sobe do peito, pra trás e pro lado, e quica até parar e sumir
    const quica = reboteDaBola(a, t - tempos.acerta)
    ponto = quica.ponto
    velocidade = quica.velocidade
    tamanho = 1 - sobe(t, tempos.acerta + 1500, tempos.acerta + 1800)
  }
  bola.malha.visible = Boolean(ponto) && tamanho > 0.01
  bola.sombra.visible = bola.malha.visible
  if (!ponto) return
  bola.malha.position.copy(ponto)
  bola.malha.scale.setScalar(Math.max(0.01, tamanho))
  // o giro: em volta do eixo de lado ao voo, na rapidez dele
  const lado = new THREE.Vector3(velocidade.z, 0, -velocidade.x)
  if (lado.lengthSq() > 1e-6) bola.malha.quaternion.setFromAxisAngle(lado.normalize(), (t / 1000) * (6 + 2.2 * velocidade.length()))
  const alto = Math.max(0, ponto.y - TAMPO)
  bola.sombra.position.set(ponto.x, TAMPO + 0.006, ponto.z)
  bola.sombra.scale.setScalar(tamanho * (1 + 0.6 * alto))
  ;(bola.sombra.material as THREE.MeshBasicMaterial).opacity = 0.35 * Math.max(0.15, 1 - alto / 1.6)
  // os riscos atrás da bola nos voos fortes (o saque e o corte)
  const forte = (t >= SAQUE && t < tempos.recebe) || (t >= tempos.corte && t < tempos.acerta + 120)
  if (forte && t - a.ultimoRastro > 35) {
    a.ultimoRastro = t
    a.avisos.aoRastro(ponto.clone(), velocidade.clone())
  }
}

const GRAVIDADE_DO_REBOTE = 6
function reboteDaBola(a: As, ms: number): { ponto: THREE.Vector3; velocidade: THREE.Vector3; quicou: boolean } {
  const de = a.voos.corte.ate.clone()
  // volta um pouco por onde veio, alto
  const v = a.rumoDoCorte.clone().multiplyScalar(-0.9).add(new THREE.Vector3(0, 2.2, 0))
  let s = ms / 1000
  let quicou = false
  const ponto = de.clone()
  const velocidade = v.clone()
  for (let i = 0; i < 4; i++) {
    // quando chega no chão (o centro a um raio do tampo)
    const c = ponto.y - (TAMPO + RAIO_DA_BOLA)
    const ate = (velocidade.y + Math.sqrt(velocidade.y * velocidade.y + 2 * GRAVIDADE_DO_REBOTE * Math.max(0, c))) / GRAVIDADE_DO_REBOTE
    if (s < ate) {
      ponto.addScaledVector(velocidade, s).add(new THREE.Vector3(0, -0.5 * GRAVIDADE_DO_REBOTE * s * s, 0))
      velocidade.y -= GRAVIDADE_DO_REBOTE * s
      return { ponto, velocidade, quicou }
    }
    ponto.addScaledVector(velocidade, ate).add(new THREE.Vector3(0, -0.5 * GRAVIDADE_DO_REBOTE * ate * ate, 0))
    ponto.y = TAMPO + RAIO_DA_BOLA
    velocidade.y = -(velocidade.y - GRAVIDADE_DO_REBOTE * ate) * 0.45
    velocidade.x *= 0.6
    velocidade.z *= 0.6
    s -= ate
    quicou = true
  }
  ponto.addScaledVector(velocidade.setY(0), Math.min(s, 0.6))
  return { ponto, velocidade, quicou }
}

/** As outras peças: afundam nas casas no começo e voltam do chão no fim. */
function moverOutras(a: As, t: number) {
  const voltam = a.tempos.volta + 300
  a.outras.forEach(({ peca, altura, atraso }, i) => {
    if (!peca.parent) return
    const some = fracao(t, TIRA_DE + atraso, TIRA_DE + atraso + SOME_MS)
    const volta = fracao(t, voltam + atraso, voltam + atraso + SOME_MS)
    const abaixo = AFUNDA * (volta > 0 ? Math.pow(1 - volta, 2) : some * some)
    peca.position.y = altura - abaixo
    peca.visible = abaixo < AFUNDA - 1e-3
    if (primeiraVez(a, `some${i}`, t, TIRA_DE + atraso)) a.avisos.aoTirarUmaPeca(peca.position.clone().setY(altura))
    if (primeiraVez(a, `volta${i}`, t, voltam + atraso)) a.avisos.aoPorUmaPeca(peca.position.clone().setY(altura))
  })
}

function primeiraVez(a: As, marco: string, t: number, quando: number): boolean {
  if (t < quando || a.marcos.has(marco)) return false
  a.marcos.add(marco)
  return true
}

// --- os avisos (som, efeitos e câmera) ------------------------------------------------------------------------------
function avisar(a: As, t: number) {
  const { avisos, tempos, voos } = a
  const atacanteJ = a.jogadores[0]
  if (primeiraVez(a, 'brilho', t, 0)) {
    const cabeca = ossoRPG(a.atacante, 'Head')?.getWorldPosition(new THREE.Vector3()) ?? a.atacante.position.clone().setY(0.7)
    avisos.aoBrilhar(cabeca)
    avisos.aoApitar()
  }
  if (primeiraVez(a, 'quadra', t, LINHAS_DE)) avisos.aoErguerAQuadra()
  for (const [i, j] of a.jogadores.entries()) {
    const some = TIRA_DE + j.atraso
    if (primeiraVez(a, `tira${i}`, t, some)) avisos.aoTirarUmaPeca(j.casa.clone())
    if (primeiraVez(a, `poe${i}`, t, some + SOME_MS + ENTRE_SOME_E_SOBE)) avisos.aoPorUmaPeca(j.lugar.clone().setY(j.chao))
  }
  if (primeiraVez(a, 'enquadra', t, 260)) avisos.aoEnquadrar(pontosDaQuadra(), new THREE.Vector3(1, 0, 0))
  if (primeiraVez(a, 'bola', t, BOLA_SURGE)) avisos.aoSurgirABola(a.bola.malha.position.clone())
  if (primeiraVez(a, 'apito', t, APITO)) avisos.aoApitar()
  if (primeiraVez(a, 'lanca', t, LANCA)) avisos.aoLancar()
  const sacador = a.jogadores.find((j) => j.papel === 'sacador')
  if (sacador && primeiraVez(a, 'saltaSaque', t, SALTA_NO_SAQUE)) avisos.aoSaltar(noCaminho(sacador, t).pos.setY(sacador.chao))
  if (primeiraVez(a, 'saque', t, SAQUE)) avisos.aoSacar(voos.saque.de.clone(), voos.saque.ate.clone().sub(voos.saque.de).normalize())
  if (sacador && primeiraVez(a, 'pousaSaque', t, POUSA_DO_SAQUE)) avisos.aoPisar(sacador.peca)
  if (primeiraVez(a, 'recebe', t, tempos.recebe)) avisos.aoReceber(voos.saque.ate.clone())
  if (primeiraVez(a, 'mergulho', t, tempos.recebe + 300)) avisos.aoMergulhar(noCaminho(a.receptor, t).pos.setY(a.receptor.chao))
  if (primeiraVez(a, 'enquadraRede', t, tempos.levanta - 300)) {
    const pontos = [voos.corte.de.clone().setY(voos.corte.de.y + 0.25), noCaminho(atacanteJ, tempos.passadas).pos.setY(0.05), voos.corte.ate.clone().setY(0.05), voos.corte.ate.clone().setY(0.9)]
    for (const j of a.jogadores) if (j.papel === 'bloqueio') pontos.push(noCaminho(j, tempos.saltaBloqueio).pos.setY(1.5))
    avisos.aoEnquadrar(pontos, new THREE.Vector3(1, 0, 0))
  }
  // sem levantador, ninguém toca a bola no meio do passe
  if (primeiraVez(a, 'levanta', t, tempos.levanta) && a.jogadores.some((j) => j.papel === 'levantador')) avisos.aoLevantar(voos.levantada.de.clone())
  const meio = a.jogadores.find((j) => j.papel === 'meio')
  if (meio && primeiraVez(a, 'saltaMeio', t, tempos.levanta - 110)) avisos.aoSaltar(noCaminho(meio, t).pos.setY(meio.chao))
  // as passadas: um passo a cada terço
  for (let i = 0; i < 3; i++) if (primeiraVez(a, `passada${i}`, t, tempos.passadas + (i * PASSADAS) / 3)) avisos.aoPisar(a.atacante)
  if (primeiraVez(a, 'saltaAtaque', t, tempos.saltaAtacante)) avisos.aoSaltar(noCaminho(atacanteJ, t).pos.setY(atacanteJ.chao))
  if (primeiraVez(a, 'bloqueio', t, tempos.saltaBloqueio)) {
    avisos.aoBloquear(a.jogadores.filter((j) => j.papel === 'bloqueio').map((j) => noCaminho(j, t).pos.setY(1.4)))
  }
  if (primeiraVez(a, 'balanca', t, tempos.corte - 90)) {
    const ombro = ossoRPG(a.atacante, 'RightArm')?.getWorldPosition(new THREE.Vector3()) ?? voos.corte.de.clone()
    avisos.aoBalancar(ombro, new THREE.Vector3(1, 0, 0).transformDirection(a.atacante.matrixWorld), 1)
  }
  if (primeiraVez(a, 'corte', t, tempos.corte)) avisos.aoCortar(voos.corte.de.clone(), voos.corte.ate.clone().sub(voos.corte.de).normalize())
  if (primeiraVez(a, 'acerta', t, tempos.acerta)) {
    // a peça capturada sai da quadra: daqui em diante é o voo dela (quem chama a joga longe)
    a.acertou = true
    if (sacador) {
      restaurarOssos(sacador.ossos)
      sacador.ossos = []
      sacador.devolverArma()
      if (sacador.clipe !== 'Parado') trocarClipe(sacador, 'Parado', 0)
      sacador.peca.position.y = sacador.chao
      endireitarRumo(sacador.peca)
      sacador.peca.visible = true
      sacador.peca.updateMatrixWorld(true)
    }
    avisos.aoAcertar(voos.corte.ate.clone(), a.rumoDoCorte.clone())
  }
  if (primeiraVez(a, 'pousa', t, tempos.pousaAtacante)) avisos.aoPousar(noCaminho(atacanteJ, t).pos.setY(atacanteJ.chao))
  if (t > tempos.acerta && !a.marcos.has('quica') && reboteDaBola(a, t - tempos.acerta).quicou) {
    a.marcos.add('quica')
    avisos.aoQuicar(a.bola.malha.position.clone())
  }
  if (primeiraVez(a, 'reune', t, tempos.reune + 250)) {
    const pontos = [a.centroDaRoda.clone().setY(0.05), a.centroDaRoda.clone().setY(1.1)]
    for (const j of a.jogadores) if (j.naRoda) pontos.push(j.naRoda.clone().setY(0.05), j.naRoda.clone().setY(0.95))
    avisos.aoReunir(pontos)
  }
  if (primeiraVez(a, 'festa', t, tempos.reunidos + 150)) avisos.aoComemorar(a.centroDaRoda.clone().setY(1))
  if (primeiraVez(a, 'desfaz', t, tempos.volta + 200)) avisos.aoDesfazerAQuadra()
}

/** A quadra inteira (e a rede, e o saque atrás do fundo), pra câmera. */
function pontosDaQuadra(): THREE.Vector3[] {
  const pontos: THREE.Vector3[] = []
  for (const x of [-MEIA_LARGURA, MEIA_LARGURA]) for (const z of [-MEIO_COMPRIMENTO - 0.7, MEIO_COMPRIMENTO + 0.7]) pontos.push(new THREE.Vector3(x, 0.02, z))
  pontos.push(new THREE.Vector3(-POSTE, REDE_ALTO + 0.3, 0), new THREE.Vector3(POSTE, REDE_ALTO + 0.3, 0))
  return pontos
}
/** Pro enquadramento do começo da luta (o lance): a quadra toda, vista do fundo de um dos times. */
export const quadraParaACamera = () => ({ pontos: pontosDaQuadra(), rumo: new THREE.Vector3(1, 0, 0) })

// --- o laço ---------------------------------------------------------------------------------------------------------
function encerrar(a: As) {
  ases.delete(a)
  for (const j of a.jogadores) {
    restaurarOssos(j.ossos)
    j.ossos = []
    // a peça capturada que já levou a bolada é do voo (e já devolveu a arma)
    if (j.peca === a.vitima && a.acertou) continue
    j.devolverArma()
    delete j.peca.userData.poseDeHabilidade
    j.peca.visible = true
    // quem jogou volta pra casa (já voltou correndo; com outro tabuleiro no meio, na hora); quem capturou fica onde está,
    // de pé: o lance o leva dali pra casa da peça capturada
    if (j.peca === a.atacante) {
      j.peca.position.y = j.chao
      endireitarRumo(j.peca)
    } else {
      j.peca.position.copy(j.casa)
      j.peca.rotation.set(0, j.rumoDaCasa, 0)
    }
    const acoes = j.peca.userData.acoesRPG as Record<string, THREE.AnimationAction> | undefined
    if (acoes?.Parado && j.clipe !== 'Parado') {
      desligarClipesRPG(acoes, acoes.Parado, 0.2)
      acoes.Parado.reset().setEffectiveTimeScale(1).fadeIn(0.2).play()
    }
  }
  delete a.vitima.userData.poseDeHabilidade
  for (const { peca, altura } of a.outras) {
    peca.position.y = altura
    peca.visible = true
    delete peca.userData.foraDoColiseu
  }
  a.quadra.grupo.removeFromParent()
  for (const m of a.quadra.materiais) m.dispose()
  for (const g of a.quadra.geometrias) g.dispose()
  a.bola.malha.removeFromParent()
  a.bola.sombra.removeFromParent()
  ;(a.bola.sombra.material as THREE.Material).dispose()
}

/** Antes dos clipes, a cada quadro. */
export function desfazerPosesDosAses() {
  for (const a of ases) for (const j of a.jogadores) restaurarOssos(j.ossos)
}

/** Depois dos clipes, a cada quadro (no relógio do jogo). */
export function atualizarAses(agora: number) {
  for (const a of [...ases]) {
    if (!a.continua() || !a.atacante.parent) {
      encerrar(a)
      continue
    }
    const t = agora - a.inicio
    moverQuadra(a, t)
    moverOutras(a, t)
    for (const j of a.jogadores) {
      // a peça capturada, depois da bolada, é do voo dela
      if (j.peca === a.vitima && a.acertou) continue
      if (!j.peca.parent) continue
      const e = estadoDe(a, j, t)
      j.ossos = salvarOssos(j.peca, OSSOS)
      aplicar(a, j, e, t)
    }
    moverBola(a, t)
    avisar(a, t)
    if (t >= a.tempos.fim) {
      encerrar(a)
      a.avisos.aoTerminar()
    }
  }
}

/** Quantos Ases estão em andamento (pros testes). */
export const asesEmAndamento = () => ases.size
