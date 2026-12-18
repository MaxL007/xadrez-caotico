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
// - Os jogadores (pedido do usuário, 18/12: uma peça de cada, pro jogo ficar mais vistoso): quem captura (o atacante, na
//   entrada de rede da esquerda, a posição 4) e até cinco peças do time dele, uma de cada tipo que não é o dele (a mais
//   perto de cada tipo; faltando tipos, as mais perto), e, do outro lado, a peça capturada (no saque) e até cinco do
//   time dela, do mesmo jeito: as duas mais altas no bloqueio duplo e as outras na defesa (a 6 e a 5 no fundo, a 4 na
//   rede, que recua pra linha de ataque). Cada uma afunda na casa e sobe no lugar dela na quadra sem
//   armadura e sem arma (a regra do vôlei: nada de acessórios): quem joga é uma cópia da peça como ela vem, sem nada
//   (`montarCorpo`), montada aos poucos, uma por quadro, enquanto as de verdade afundam. No fim, cada cópia afunda na
//   casa e a peça de verdade volta do chão, vestida.
// - O ponto: a peça capturada saca viagem, forte, num dos que recebem (sorteado pelo tabuleiro, igual nos dois
//   aparelhos e no replay); ele dá o passo largo, mergulha de lado e recebe, cai, rola de costas e levanta. A bola vai ao
//   levantador, que levanta pra entrada de rede, e o atacante faz as três passadas, finca os pés, salta, arma o braço
//   (o tempo corre devagar um instante, com o brilho na mão) e corta pela paralela, por fora do bloqueio duplo que fecha
//   a diagonal. A bola acerta o rosto da peça capturada (que entrou na defesa, na posição 1) e a joga longe, pra fora do
//   tabuleiro (o golpe que decide); a bola volta da cara dela perdendo a força, quica no chão algumas vezes e para.
// - O time se reúne no meio da quadra e comemora; o outro time fica na quadra, de cabeça baixa. Só com a comemoração
//   acabada todas voltam pra casa (as dos dois times); a quadra se desfaz e as outras peças voltam do chão. Quem
//   capturou volta do chão na casa da peça capturada.
// Tudo no relógio do jogo e nas contas (a bola em arcos de gravidade, as peças em trechos com hora marcada; o quique da
// bola é a física passo a passo, calculada de uma vez no começo): o mesmo lance dá o mesmo ponto. As peças vão por cima
// do clipe (Parado, Run ou Comemorar), desfeitas e refeitas no laço do ChessBoard3D, como no Coliseu.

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
/** O saque viagem forte (pedido do usuário, 18/12): a bola lançada alta e pra frente, um instante olhando ela subir, as
 * três passadas, a fincada, o salto pra frente e o braço armado (o tempo devagar, como no corte); o toque é no alto do
 * salto. */
const LANCA = 1780
const PASSOS_DO_SAQUE = 2050
const SALTA_NO_SAQUE = 2620
const SAQUE = SALTA_NO_SAQUE + 300
const POUSA_DO_SAQUE = SAQUE + 330
/** A bola do saque no ar (a viagem forte, mais rápida que a de um passe) e a recepção. */
const SAQUE_NO_AR = 560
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
/** A troca no fim: a cópia afunda e, logo depois, a peça de verdade sobe. */
const TROCA_AFUNDA = 320
const TROCA_SOBE = 380
/** O braço armado no alto do salto: o tempo do Ás corre devagar (entre estes ms antes do corte). */
const LENTO_DE = 190
const LENTO_ATE = 95
const LENTO = 0.25

// --- a bola depois da cara (a física, passo a passo) ----------------------------------------------------------------
/** A gravidade no tamanho das peças (como a dos Martelos: a peça tem uns 0,8 pra 1,75 m). */
const GRAVIDADE = 4.5
/** A cara cede com o golpe: a bola volta com pouca força. O rosto fica de frente pro atacante, um pouco pra cima, e a
 * bola escapa um pouco pra fora da lateral (longe da rede e do bloqueio). */
const QUIQUE_NA_CARA = 0.3
/** O quanto sobra da velocidade de raspão (a cara segura a bola: não escorrega). */
const ATRITO_NA_CARA = 0.2
const ROSTO_PRA_CIMA = 0.75
const ROSTO_PRA_FORA = 0.2
/** No chão: quanto da velocidade de cima sobra a cada quique, e quanto da de lado (o atrito). Abaixo de `ROLA_ABAIXO`
 * (unidades por s), a bola não quica mais: rola, freando, até parar. */
const QUIQUE_NO_CHAO = 0.62
const ATRITO_NO_QUIQUE = 0.84
const ROLA_ABAIXO = 0.3
const FREIO_ROLANDO = 0.75
/** A rede segura a bola que chega nela. */
const QUIQUE_NA_REDE = 0.25
/** A beira do tabuleiro (com a moldura) e a mesa, onde a bola cai se passar dela. */
const BEIRA = 4.7
const MESA = -0.36
const PASSO_DA_BOLA = 10
const BOLA_ATE = 6000

// --- as poses (no espaço do modelo: +z pra frente, +x pra esquerda, +y pra cima) ------------------------------------
// Onde a mão encosta na bola em cada toque (o braço, do ombro ao punho, tem 0,195).
/** O corte e o saque: a mão direita esticada pra cima e pra frente, e o centro da bola na palma. */
const BOLA_NO_CORTE = new THREE.Vector3(-0.092, 0.75, 0.21)
/** O levantamento: a bola em cima da testa, nas pontas dos dedos. */
const BOLA_NO_TOQUE = new THREE.Vector3(0, 0.76, 0.1)
/** A manchete: a bola nos antebraços juntos, na frente da cintura. */
const BOLA_NA_MANCHETE = new THREE.Vector3(0, 0.48, 0.15)
/** A bola nas mãos de quem vai sacar, na frente do peito. */
const BOLA_NAS_MAOS = new THREE.Vector3(0, 0.44, 0.15)
/** O rosto de quem defende (onde a bola acerta): o centro da cabeça (a esfera de raio 0,07, 0,039 acima do osso, a
 * 0,70 do chão) e a bola encostando na frente dela. */
const ROSTO = new THREE.Vector3(0, 0.7, 0.07 + RAIO_DA_BOLA)
/** A altura do quadril (o osso Hips): o mergulho gira o corpo em volta dele. */
const ALTURA_DO_QUADRIL = 0.393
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
  /** Na última passada, fincando os pés: os dois braços bem pra trás e pra cima, o embalo do salto. */
  embalo: simetrica([0.03, -0.06, -0.19], 'aberta'),
  /** Saindo do chão: os dois braços vêm de trás com tudo, pra frente e pra cima. */
  subindo: simetrica([-0.03, 0.2, 0.12], 'aberta'),
  /** O arco: a esquerda aponta a bola lá em cima, a direita armada atrás da cabeça, o cotovelo alto e pra trás. */
  armado: { esquerda: { ponto: [-0.04, 0.19, 0.1] }, direita: { ponto: [0.02, 0.17, -0.09], dobra: [-1, 0.8, -0.5] }, mao: 'aberta' } as PoseDosBracos,
  /** O corte: a direita esticada pra cima e pra frente, a esquerda puxada pra cintura. */
  corte: { esquerda: { ponto: [-0.05, -0.13, 0.07] }, direita: { ponto: [0.02, 0.2, 0.13] }, mao: 'espalmada' } as PoseDosBracos,
  /** Depois do corte: a direita desce cruzando o corpo, até o quadril do outro lado. */
  segue: { esquerda: { ponto: [-0.03, -0.14, 0.05] }, direita: { ponto: [0.15, -0.15, 0.1] }, mao: 'aberta' } as PoseDosBracos,
  /** O bloqueio à espera: as mãos na altura dos ombros, na frente. */
  bloqueioPronto: simetrica([-0.02, 0.05, 0.1], 'aberta'),
  /** O bloqueio: os braços esticados pra cima e por cima da rede. */
  bloqueio: simetrica([0, 0.22, 0.12], 'espalmada'),
  /** Quem levou o ponto: os braços caídos do lado do corpo. */
  caidos: simetrica([0.015, -0.17, 0.04], 'mole'),
  /** O susto de quem vê a bola vindo: as mãos abertas na frente do peito, tarde demais pra cobrir o rosto. */
  medo: simetrica([-0.06, -0.03, 0.12], 'espalmada'),
  /** Rolando no chão: os braços encolhidos no peito. */
  encolhido: simetrica([-0.07, -0.1, 0.07], 'solta'),
  /** Levantando do chão: as mãos empurram o chão, pro lado. */
  empurra: simetrica([0.05, -0.17, 0.06], 'espalmada'),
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
type Papel = 'atacante' | 'levantador' | 'passador' | 'meio' | 'sacador' | 'bloqueio' | 'defensor'

/** Um trecho de caminho no chão, com hora de sair e de chegar; correndo ou só deslizando (os passos de lado). */
interface Trecho {
  de: number
  ate: number
  origem: THREE.Vector3
  destino: THREE.Vector3
  correndo: boolean
}

interface Jogador {
  /** A peça de verdade (vestida): afunda na casa no começo e volta no fim. */
  peca: THREE.Object3D
  /** Quem joga na quadra: a cópia sem armadura e sem arma (montada aos poucos: `undefined` até lá) ou, sem como
   * montar, a própria peça (com a arma pendurada nas costas). */
  corpo: THREE.Object3D | undefined
  /** Quando a cópia afunda e a peça de verdade sobe (no tempo do Ás); a peça capturada não volta (Infinity). */
  troca: number
  /** Onde a peça de verdade volta e o rumo dela lá: a casa e, pra quem capturou, a casa da peça capturada. */
  volta: THREE.Vector3
  rumoDaVolta: number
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
  /** O tronco torcido em volta do eixo de cima: positivo, a frente vira pra esquerda. */
  torce: number
  /** A cabeça olhando pra cima (positivo) ou pra baixo. */
  olha: number
  /** No mergulho: onde fica o quadril (no mundo), em volta do qual o corpo gira; sem ele, a peça fica de pé em `pos`. */
  quadril: THREE.Vector3 | null
  /** No mergulho: o corpo rolando em volta do comprimento dele (o eixo de cima do modelo). */
  rola: number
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
  /** Atrás da bola nos voos fortes; `doSaque`, no saque (o rastro na cor de quem sacou). */
  aoRastro: (ponto: THREE.Vector3, velocidade: THREE.Vector3, doSaque: boolean) => void
  aoReceber: (bola: THREE.Vector3) => void
  aoMergulhar: (onde: THREE.Vector3) => void
  aoLevantar: (bola: THREE.Vector3) => void
  aoBloquear: (maos: THREE.Vector3[]) => void
  /** A câmera no ataque: de lado pra linha do corte, de quem ataca (`de`) até quem leva a bolada (`para`). */
  aoEnquadrarOAtaque: (pontos: THREE.Vector3[], de: THREE.Vector3, para: THREE.Vector3) => void
  /** O braço armado no alto do salto, com o tempo correndo devagar: o brilho na mão. */
  /** `doSaque`: o braço armado de quem saca (a peça capturada), não o de quem corta. */
  aoArmar: (mao: THREE.Vector3, doSaque?: boolean) => void
  /** O braço do corte vindo (o ar empurrado). */
  aoBalancar: (ponto: THREE.Vector3, eixo: THREE.Vector3, forca: number, doSaque?: boolean) => void
  /** O corte: o impulso. */
  aoCortar: (bola: THREE.Vector3, rumo: THREE.Vector3) => void
  /** A bola no rosto da peça capturada: o golpe que decide. Quem chama joga longe `quem` (o corpo que jogou: a cópia,
   * que depois vai pra `descartarCorpoDoAs`, ou a própria peça). */
  aoAcertar: (rosto: THREE.Vector3, rumo: THREE.Vector3, quem: THREE.Object3D) => void
  aoPousar: (onde: THREE.Vector3) => void
  /** A bola batendo no chão (`forca`: a velocidade com que chega, em unidades por s). */
  aoQuicar: (onde: THREE.Vector3, forca: number) => void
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
  /** A quadra começa a se desfazer: daí em diante, as cópias trocam pelas peças de verdade. */
  desfaz: number
  fim: number
}

/** A bola depois da cara: a posição e o giro a cada `PASSO_DA_BOLA` ms, os quiques e quando ela parou. */
interface Rebote {
  amostras: { ponto: THREE.Vector3; giro: THREE.Quaternion }[]
  quiques: { ms: number; onde: THREE.Vector3; forca: number }[]
}

/** O mergulho de quem recebe: de onde sai, pra que lado (`lat`, já com o lado sorteado) e pra onde é a rede (`frente`). */
interface Mergulho {
  lugar: THREE.Vector3
  lat: THREE.Vector3
  frente: THREE.Vector3
  /** 1: se joga pra esquerda dele. */
  lado: number
  /** Onde fica de pé depois de rolar. */
  dePe: THREE.Vector3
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
  /** A bola depois da cara (calculada junto com os voos). */
  rebote: Rebote
  /** Onde a peça capturada defende (a posição 1) e onde quem captura salta: cada uma olha pra outra, e a bola vai de
   * um ao outro (conhecidos antes dos voos, que dependem deles). */
  defesa: THREE.Vector3
  ondeSalta: THREE.Vector3
  receptor: Jogador
  mergulho: Mergulho
  centroDaRoda: THREE.Vector3
  marcos: Set<string>
  /** A bola já acertou a peça capturada: dali em diante ela é do voo. */
  acertou: boolean
  ultimoRastro: number
  /** O relógio do Ás: anda com o do jogo, mais devagar no braço armado (`LENTO`). */
  relogio: { ultimo: number; t: number }
  /** Monta a cópia sem nada de uma peça (null: sem o modelo, joga a própria peça). */
  montarCorpo: ((tipo: string, cor: 'w' | 'b') => THREE.Object3D | null) | null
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
const LUGAR_DO_SAQUE: [number, number] = [1, 4.15]
const FIM_DOS_PASSOS_DO_SAQUE: [number, number] = [1, 3.35]
/** O salto do saque vai pra frente: sai de trás da linha de fundo e cai dentro da quadra. */
const POUSO_DO_SAQUE: [number, number] = [1, 2.85]
const LUGAR_DA_DEFESA: [number, number] = [1, 2.3]
const LUGARES_DO_BLOQUEIO: [number, number][] = [
  [0.95, 0.28],
  [0, 0.28],
]
const BLOQUEIO_FECHADO: [number, number][] = [
  [0.62, 0.28],
  [0.18, 0.28],
]
/** O resto do time da peça capturada (pedido do usuário, 18/12: uma de cada tipo, como o time de quem captura): a 6, no
 * meio do fundo; a 5, no fundo da esquerda; e a 4, na rede da esquerda, que recua pra linha de ataque quando o
 * levantamento sai (o ataque é do outro lado). Longe da paralela, por onde a bola passa. */
const LUGARES_DOS_DEFENSORES: [number, number][] = [
  [0, 2.75],
  [-1, 2.3],
  [-0.95, 0.35],
]
const DEFENSOR_RECUADO: [number, number] = [-0.85, 1.15]
const MEIO_DA_RODA: [number, number] = [0, 1.45]
const RAIO_DA_RODA = 0.42
/** A altura dos saltos (no mundo, pelo tamanho da peça). */
const SALTO_DO_CORTE = 0.5
const SALTO_DO_SAQUE = 0.52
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

/** Uma peça de cada tipo, a mais perto de `de` de cada um, sem o tipo de `de` (até `quantas`); faltando tipos, as mais
 * perto. Na ordem da distância. */
function umaDeCada(pecas: THREE.Object3D[], de: THREE.Object3D, quantas: number): THREE.Object3D[] {
  const ordem = pelaDistancia(pecas, de)
  const escolhidas: THREE.Object3D[] = []
  const tipos = new Set([de.userData.tipo])
  for (const peca of ordem) {
    if (escolhidas.length >= quantas) break
    if (tipos.has(peca.userData.tipo)) continue
    tipos.add(peca.userData.tipo)
    escolhidas.push(peca)
  }
  for (const peca of ordem) if (escolhidas.length < quantas && !escolhidas.includes(peca)) escolhidas.push(peca)
  return ordem.filter((peca) => escolhidas.includes(peca))
}

/** Quem levanta: a dama, que arma o jogo, e depois o bispo, o rei…; o meio de rede: a torre, a mais alta. O cavalo por
 * último nos dois (o cavaleiro não alcança o alto da cabeça). */
const LEVANTA_PRIMEIRO = ['q', 'b', 'k', 'r', 'p', 'n']
const MEIO_PRIMEIRO = ['r', 'k', 'b', 'q', 'p', 'n']

/** Quem bloqueia: as mais altas primeiro; o cavalo por último. */
const BLOQUEIA_PRIMEIRO = ['r', 'k', 'q', 'b', 'p', 'n']

/** Os papéis do time da peça capturada (sem ela, que saca): as duas que bloqueiam e a defesa, o cavalo por último. As do
 * bloqueio ficam na ordem da distância (a primeira, por fora). */
function papeisDaDefesa(time: THREE.Object3D[]): Map<THREE.Object3D, [Papel, number]> {
  const papeis = new Map<THREE.Object3D, [Papel, number]>()
  const resto = [...time]
  const bloqueio: THREE.Object3D[] = []
  for (let i = 0; i < 2 && resto.length; i++) {
    const tipo = BLOQUEIA_PRIMEIRO.find((x) => resto.some((peca) => peca.userData.tipo === x))
    bloqueio.push(resto.splice(tipo ? resto.findIndex((peca) => peca.userData.tipo === tipo) : 0, 1)[0])
  }
  time.filter((peca) => bloqueio.includes(peca)).forEach((peca, i) => papeis.set(peca, ['bloqueio', i]))
  resto.sort((x, y) => Number(ehCavalo(x)) - Number(ehCavalo(y)))
  resto.forEach((peca, i) => papeis.set(peca, ['defensor', i]))
  return papeis
}

/** Os papéis do time de quem captura, pela quantidade: um, o levantador; dois, mais um passador; três, dois passadores;
 * quatro, mais o meio; cinco, o terceiro passador. Os passadores pela distância, o cavalo por último. */
function papeisDoTime(time: THREE.Object3D[]): Map<THREE.Object3D, [Papel, number]> {
  const papeis = new Map<THREE.Object3D, [Papel, number]>()
  const resto = [...time]
  const tirar = (ordem: string[]) => {
    for (const tipo of ordem) {
      const i = resto.findIndex((peca) => peca.userData.tipo === tipo)
      if (i >= 0) return resto.splice(i, 1)[0]
    }
    return resto.shift()
  }
  const levantador = resto.length ? tirar(LEVANTA_PRIMEIRO) : undefined
  if (levantador) papeis.set(levantador, ['levantador', 0])
  const meio = time.length >= 4 ? tirar(MEIO_PRIMEIRO) : undefined
  if (meio) papeis.set(meio, ['meio', 0])
  resto.sort((x, y) => Number(ehCavalo(x)) - Number(ehCavalo(y)))
  resto.forEach((peca, i) => papeis.set(peca, ['passador', i]))
  return papeis
}

/** A peça sai do que estava fazendo e fica parada (a de verdade, que vai afundar na casa). */
function prepararPeca(peca: THREE.Object3D) {
  voltarAoDescanso(peca)
  novaSequenciaRPG(peca)
  mostrarEspadaRPG(peca, false)
  const acoes = peca.userData.acoesRPG as Record<string, THREE.AnimationAction> | undefined
  if (acoes) {
    for (const [nome, acao] of Object.entries(acoes)) if (nome !== 'Parado') acao.stop()
    acoes.Parado?.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).play()
  }
  peca.userData.poseDeHabilidade = true
  // parada o tempo todo, sem gestos (como as do Coliseu)
  peca.userData.foraDoColiseu = true
}

function novoJogador(peca: THREE.Object3D, papel: Papel, numero: number, doTimeDeQuemCaptura: boolean, lugar: THREE.Vector3, rumoNoLugar: number, atraso: number, comCopia: boolean): Jogador {
  // primeiro sai do gesto (que pode tê-la tirado do lugar), depois guarda a casa
  prepararPeca(peca)
  // sem a cópia, joga a própria peça: a arma da mão (cajado, cristal, cetro, lança) vai pras costas, o vôlei é com as
  // mãos
  const devolverArma = comCopia ? () => {} : pendurarArmaNasCostas(peca)
  return {
    peca,
    corpo: comCopia ? undefined : peca,
    troca: Infinity,
    volta: peca.position.clone(),
    rumoDaVolta: rumoDaPeca(peca),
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

/** Onde um trecho põe a peça em `t` (antes dele, no começo; depois, no fim). */
function noTrecho(trecho: Trecho, t: number, em = new THREE.Vector3()): THREE.Vector3 {
  const u = fracao(t, trecho.de, trecho.ate)
  return em.copy(trecho.origem).lerp(trecho.destino, trecho.correndo ? suave(u) : u * u * (3 - 2 * u))
}

const _a = new THREE.Vector3()
const _b = new THREE.Vector3()
/** A menor folga entre duas peças, cada uma no seu trecho (e paradas antes e depois dele: em casa, a cópia espera um
 * tanto a vez de trocar). */
function folgaEntre(a: Trecho, b: Trecho): number {
  let menor = Infinity
  const ate = Math.max(a.ate, b.ate) + 1200
  for (let t = Math.min(a.de, b.de); t <= ate; t += 40) menor = Math.min(menor, noTrecho(a, t, _a).distanceTo(noTrecho(b, t, _b)))
  return menor
}

/** Entre duas peças que correm pra casa: menos que isto, uma passa por dentro da outra. */
const FOLGA_NA_VOLTA = 0.32

/** A corrida pra casa, saindo em `de` ou um pouco depois (de 100 em 100 ms, até 1,2 s): a primeira hora em que o
 * caminho fica longe de todos os que já foram marcados (`voltas`, que ganha este); sem nenhuma, a de mais folga. */
function voltarSemTrombar(j: Jogador, origem: THREE.Vector3, de: number, voltas: Trecho[]): Trecho {
  const trecho = correr(j, origem, j.casa, de)
  const dura = trecho.ate - trecho.de
  let melhor = { atraso: 0, folga: -Infinity }
  for (let atraso = 0; atraso <= 1200; atraso += 100) {
    trecho.de = de + atraso
    trecho.ate = trecho.de + dura
    const folga = Math.min(Infinity, ...voltas.map((outro) => folgaEntre(trecho, outro)))
    if (folga > melhor.folga) melhor = { atraso, folga }
    if (folga >= FOLGA_NA_VOLTA) break
  }
  trecho.de = de + melhor.atraso
  trecho.ate = trecho.de + dura
  voltas.push(trecho)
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

/**
 * `montarCorpo` monta a cópia sem armadura e sem arma de cada peça que joga (a regra do vôlei); sem ele (ou sem o modelo
 * da peça), joga a própria peça.
 */
export function asDoVolei(
  atacante: THREE.Object3D,
  vitima: THREE.Object3D,
  cena: THREE.Object3D,
  cor: 'w' | 'b',
  continua: () => boolean,
  avisos: AvisosDoAs,
  montarCorpo: ((tipo: string, cor: 'w' | 'b') => THREE.Object3D | null) | null = null,
) {
  const lado: 1 | -1 = cor === 'w' ? 1 : -1
  const em = (x: number, fundo: number) => doTime(lado, x, fundo)
  const la = (x: number, fundo: number) => doOutro(lado, x, fundo)
  const corDaVitima = cor === 'w' ? 'b' : 'w'
  const emVolta = pecasEmVolta(atacante, vitima)
  // uma peça de cada tipo em cada time (pedido do usuário): nos dois, os outros cinco tipos
  const doTimeDeQuemCaptura = umaDeCada(
    emVolta.filter((peca) => peca.userData.cor === cor),
    atacante,
    5,
  )
  const doTimeDaVitima = umaDeCada(
    emVolta.filter((peca) => peca.userData.cor === corDaVitima),
    vitima,
    5,
  )
  const jogam = new Set([atacante, vitima, ...doTimeDeQuemCaptura, ...doTimeDaVitima])
  const longe = Math.max(1e-6, ...[...emVolta, vitima].map((peca) => peca.position.distanceTo(atacante.position)))
  const atrasoDe = (peca: THREE.Object3D) => (EM_VOLTA * peca.position.distanceTo(atacante.position)) / longe
  // a cópia sem nada só pras peças de modelo (as que têm os clipes)
  const comCopia = (peca: THREE.Object3D) => Boolean(montarCorpo && peca.userData.acoesRPG)

  // o time de quem captura: o atacante e, pelos papéis, o levantador, os passadores e o meio
  const rumoT = rumoDoTime(lado)
  const rumoO = rumoDoOutro(lado)
  const jogadores: Jogador[] = [novoJogador(atacante, 'atacante', 0, true, em(...LUGAR_DO_ATACANTE), rumoT, 0, comCopia(atacante))]
  const papeis = papeisDoTime(doTimeDeQuemCaptura)
  for (const peca of doTimeDeQuemCaptura) {
    const [papel, numero] = papeis.get(peca) ?? ['passador', 0]
    const lugar = papel === 'levantador' ? em(...LUGAR_DO_LEVANTADOR) : papel === 'meio' ? em(...LUGAR_DO_MEIO) : em(...LUGARES_DOS_PASSADORES[numero])
    jogadores.push(novoJogador(peca, papel, numero, true, lugar, rumoT, atrasoDe(peca), comCopia(peca)))
  }
  const sacador = novoJogador(vitima, 'sacador', 0, false, la(...LUGAR_DO_SAQUE), rumoO, atrasoDe(vitima), comCopia(vitima))
  jogadores.push(sacador)
  const papeisDaVitima = papeisDaDefesa(doTimeDaVitima)
  for (const peca of doTimeDaVitima) {
    const [papel, numero] = papeisDaVitima.get(peca) ?? ['defensor', 0]
    const lugar = papel === 'bloqueio' ? la(...LUGARES_DO_BLOQUEIO[numero]) : la(...LUGARES_DOS_DEFENSORES[numero])
    jogadores.push(novoJogador(peca, papel, numero, false, lugar, rumoO, atrasoDe(peca), comCopia(peca)))
  }

  // as outras peças saem do tabuleiro, afundando nas casas (as que jogam afundam junto e sobem na quadra)
  const outras = emVolta
    .filter((peca) => !jogam.has(peca))
    .map((peca) => {
      voltarAoDescanso(peca)
      peca.userData.foraDoColiseu = true
      return { peca, altura: peca.position.y, atraso: atrasoDe(peca) }
    })

  // o sorteio do saque: pelo tabuleiro todo (as peças e as casas), igual nos dois aparelhos e no replay. O cavalo só
  // recebe se não houver outro (ele não mergulha)
  const tabuleiro = [atacante, vitima, ...emVolta].map((peca) => `${peca.userData.cor}${peca.userData.tipo}${casaDa(peca).nome}`).sort().join(',')
  const todosQueRecebem = jogadores.filter((j) => j.papel === 'atacante' || j.papel === 'passador')
  const semCavalo = todosQueRecebem.filter((j) => !j.cavalo)
  const recebem = semCavalo.length ? semCavalo : todosQueRecebem
  const receptor = recebem[Math.floor(sorteio(tabuleiro, 1) * recebem.length) % recebem.length]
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
  const tempos: Tempos = { recebe, levanta, corte, acerta, saltaAtacante, pousaAtacante, passadas, saltaBloqueio, pousaBloqueio, reune, reunidos: 0, volta: 0, desfaz: 0, fim: 0 }

  // o mergulho: pro lado sorteado e, se for sair longe da quadra, pro outro
  const mergulho = planejarMergulho(receptor, sorteio(tabuleiro, 2) < 0.5 ? 1 : -1)
  correr(receptor, receptor.lugar, mergulho.dePe, SAQUE + 110, false, recebe + DE_PE_DEPOIS - 50 - (SAQUE + 110))
  const atacanteJ = jogadores[0]
  const saida = em(...SAIDA_DAS_PASSADAS)
  const ondeSalta = em(...ONDE_SALTA)
  // o atacante: da recepção (ou de onde levantou do chão, depois do mergulho) até a saída das passadas, e as passadas
  {
    const de = receptor === atacanteJ ? recebe + DE_PE_DEPOIS : recebe + 60
    const origem = receptor === atacanteJ ? mergulho.dePe : atacanteJ.lugar
    const ate = passadas - 60
    const sai = Math.min(de, ate - 250)
    correr(atacanteJ, origem, saida, sai, true, ate - sai)
    correr(atacanteJ, saida, ondeSalta, passadas, true, PASSADAS)
  }
  if (levantador) correr(levantador, levantador.lugar, em(...LEVANTADOR_NA_REDE), SAQUE + 60, true, 560)
  const meio = jogadores.find((j) => j.papel === 'meio')
  if (meio) correr(meio, meio.lugar, em(...MEIO_NO_SALTO), recebe + 120, true, Math.max(300, levanta - 260 - (recebe + 120)))
  correr(sacador, sacador.lugar, la(...FIM_DOS_PASSOS_DO_SAQUE), PASSOS_DO_SAQUE, true, SALTA_NO_SAQUE - PASSOS_DO_SAQUE)
  correr(sacador, la(...FIM_DOS_PASSOS_DO_SAQUE), la(...POUSO_DO_SAQUE), SALTA_NO_SAQUE, false, POUSA_DO_SAQUE - SALTA_NO_SAQUE)
  correr(sacador, la(...POUSO_DO_SAQUE), la(...LUGAR_DA_DEFESA), POUSA_DO_SAQUE + 260, true, 520)
  for (const j of jogadores) if (j.papel === 'bloqueio') correr(j, j.lugar, la(...BLOQUEIO_FECHADO[j.numero]), levanta + 150, false, Math.max(250, saltaBloqueio - 120 - (levanta + 150)))
  // a da rede que não bloqueia recua pra linha de ataque, pra uma largada
  for (const j of jogadores) if (j.papel === 'defensor' && j.numero === 2) correr(j, j.lugar, la(...DEFENSOR_RECUADO), levanta + 120, false, 520)

  // depois do ponto: o time vai pra roda no meio da quadra (o atacante de onde pousou), comemora e cada um volta pra
  // casa. O time da peça capturada fica na quadra, de cabeça baixa, até a comemoração acabar, e volta junto (pedido do
  // usuário, 18/12: antes, o bloqueio voltava logo)
  const time = jogadores.filter((j) => j.doTime)
  const centroDaRoda = em(...MEIO_DA_RODA)
  const ondePousa = ondeSalta.clone().add(new THREE.Vector3(Math.sin(rumoT), 0, Math.cos(rumoT)).multiplyScalar(AVANCO_NO_SALTO))
  let reunidos = reune
  // cada um pega o lugar da roda na ordem em que está em volta dela (girada pro menor caminho somado): os caminhos não
  // se cruzam, e ninguém atravessa ninguém
  const deOnde = new Map(time.map((j) => [j, j === atacanteJ ? ondePousa : noCaminho(j, reune).pos]))
  const anguloEmVolta = (j: Jogador) => rumoDe(centroDaRoda, deOnde.get(j)!)
  const pelaRoda = [...time].sort((x, y) => anguloEmVolta(x) - anguloEmVolta(y))
  const lugarNaRoda = (k: number) => {
    const angulo = rumoT + Math.PI + (k * 2 * Math.PI) / time.length
    return centroDaRoda.clone().add(new THREE.Vector3(Math.sin(angulo), 0, Math.cos(angulo)).multiplyScalar(time.length > 1 ? RAIO_DA_RODA : 0))
  }
  let giro = 0
  let menor = Infinity
  for (let r = 0; r < time.length; r++) {
    const soma = pelaRoda.reduce((total, j, k) => total + deOnde.get(j)!.distanceTo(lugarNaRoda((k + r) % time.length)), 0)
    if (soma < menor) [menor, giro] = [soma, r]
  }
  pelaRoda.forEach((j, k) => (j.naRoda = lugarNaRoda((k + giro) % time.length)))
  time.forEach((j, i) => {
    const trecho = correr(j, deOnde.get(j)!, j.naRoda!, reune + (j === atacanteJ ? 120 : 0) + 60 * i)
    reunidos = Math.max(reunidos, trecho.ate)
  })
  reunidos += 120
  const volta = reunidos + COMEMORA_MS
  const desfaz = volta + 200
  // em casa, cada cópia troca pela peça de verdade, mas só com a quadra se desfazendo (a peça vestida não pisa na
  // quadra), uma depois da outra; quem capturou troca na roda e volta do chão na casa da peça capturada
  // as doze voltam juntas: cada uma sai quando o caminho dela não passa por cima de quem já vai (nem de quem capturou,
  // parado na roda)
  const voltas: Trecho[] = [{ de: volta, ate: desfaz + 1500, origem: atacanteJ.naRoda ?? ondePousa, destino: atacanteJ.naRoda ?? ondePousa, correndo: false }]
  // primeiro as da última fileira, que passam por cima das casas dos peões: o peão chega em casa depois
  const voltamPraCasa = jogadores
    .filter((j) => j !== atacanteJ && (j.naRoda || j.papel === 'bloqueio' || j.papel === 'defensor'))
    .map((j) => ({ j, de: j.naRoda ?? noCaminho(j, volta).pos }))
    .sort((x, y) => Math.abs(y.j.casa.z) - Math.abs(x.j.casa.z) || y.de.distanceTo(y.j.casa) - x.de.distanceTo(x.j.casa))
  const chegam = voltamPraCasa.map(({ j, de }, k) => ({ j, ate: voltarSemTrombar(j, de, volta + 50 * k, voltas).ate }))
  chegam.sort((x, y) => x.ate - y.ate)
  chegam.forEach(({ j, ate }, i) => (j.troca = Math.max(ate + 60, desfaz + 120 + 70 * i)))
  atacanteJ.troca = desfaz + 60
  atacanteJ.volta = sacador.casa.clone()
  atacanteJ.rumoDaVolta = rumoT
  let fim = desfaz + QUADRA_DESCE_MS + 100
  for (const j of jogadores) if (Number.isFinite(j.troca)) fim = Math.max(fim, j.troca + TROCA_AFUNDA + TROCA_SOBE + 120)
  fim = Math.max(fim, volta + 300 + EM_VOLTA + SOME_MS + 150)
  tempos.reunidos = reunidos
  tempos.volta = volta
  tempos.desfaz = desfaz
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
    rebote: { amostras: [], quiques: [] },
    defesa: la(...LUGAR_DA_DEFESA),
    ondeSalta: ondeSalta.clone(),
    receptor,
    mergulho,
    centroDaRoda,
    marcos: new Set(),
    acertou: false,
    ultimoRastro: 0,
    relogio: { ultimo: agoraDoJogo(), t: 0 },
    montarCorpo,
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
  const naCara = tocaEm(sacador, acerta, ROSTO)
  a.voos = {
    lancada: { de: nasMaos, ate: noSaque, g: 4.5 },
    saque: { de: noSaque, ate: naManchete, g: gravidadePraPassar(noSaque, naManchete, SAQUE_NO_AR, 3) },
    passe: { de: naManchete, ate: noToque, g: gDoPasse },
    levantada: { de: noToque, ate: noCorte, g: gDoPasse },
    corte: { de: noCorte, ate: naCara },
  }
  a.rumoDoCorte = naCara.clone().sub(noCorte).setY(0).normalize()
  // a cara da peça capturada, de frente pra quem cortou: a bola volta dela, um pouco pra cima e pra fora da lateral
  const rumoDaCara = estadoDe(a, sacador, acerta).rumo
  const fora = new THREE.Vector3(Math.sign(a.defesa.x) || -lado, 0, 0)
  a.rebote = calcularRebote(naCara, naCara.clone().sub(noCorte).divideScalar(CORTE_NO_AR / 1000), rumoDaCara, fora)
  ases.add(a)
}

/** O mergulho de quem recebe: o lado sorteado, a não ser que ele o leve longe da quadra; onde fica de pé depois de
 * rolar (o quadril vai `MERGULHO_LONGE` pro lado e a peça rola de costas, pra trás). */
function planejarMergulho(j: Jogador, sorteado: number): Mergulho {
  const frente = new THREE.Vector3(Math.sin(j.rumoNoLugar), 0, Math.cos(j.rumoNoLugar))
  // a esquerda da peça (o +x do modelo) no mundo
  const esquerda = new THREE.Vector3(Math.cos(j.rumoNoLugar), 0, -Math.sin(j.rumoNoLugar))
  const longeDe = (lado: number) => Math.abs(j.lugar.x + esquerda.x * lado * (MERGULHO_LONGE + DESLIZA_NO_CHAO) * j.escala)
  const lado = longeDe(sorteado) > MEIA_LARGURA + 0.15 && longeDe(-sorteado) < longeDe(sorteado) ? -sorteado : sorteado
  const lat = esquerda.multiplyScalar(lado)
  const dePe = j.cavalo
    ? j.lugar.clone().addScaledVector(lat, 0.3 * j.escala)
    : j.lugar
        .clone()
        .addScaledVector(lat, (MERGULHO_LONGE + DESLIZA_NO_CHAO - LEVANTA_PRA_DENTRO) * j.escala)
        .addScaledVector(frente, (NO_MERGULHO_PRA_FRENTE - ROLA_PRA_TRAS) * j.escala)
  return { lugar: j.lugar.clone(), lat, frente, lado, dePe }
}

/** A bola depois da cara, passo a passo: volta da cara (o rosto inclinado pra cima e pra fora, a força que a cabeça
 * deixa), cai na gravidade, quica no chão perdendo a força de cima e um pouco da de lado, bate na rede se chegar nela
 * e, sem força pra quicar, rola freando até parar; passando da beira do tabuleiro, cai na mesa. */
function calcularRebote(de: THREE.Vector3, chega: THREE.Vector3, rumoDaCara: number, fora: THREE.Vector3): Rebote {
  const frente = new THREE.Vector3(Math.sin(rumoDaCara), 0, Math.cos(rumoDaCara))
  // a normal do rosto: de frente, inclinada pra cima e um pouco pra fora da lateral
  const pro = fora.clone().addScaledVector(frente, -fora.dot(frente))
  if (pro.lengthSq() > 1e-6) pro.normalize()
  const normal = frente
    .clone()
    .multiplyScalar(Math.cos(ROSTO_PRA_FORA))
    .addScaledVector(pro, Math.sin(ROSTO_PRA_FORA))
    .multiplyScalar(Math.cos(ROSTO_PRA_CIMA))
    .addScaledVector(CIMA, Math.sin(ROSTO_PRA_CIMA))
    .normalize()
  // a força de frente volta (o pouco que a cara deixa) e a de raspão quase toda fica na cara
  const contra = Math.min(0, chega.dot(normal))
  const raspao = chega.clone().addScaledVector(normal, -contra)
  const v = normal.clone().multiplyScalar(-QUIQUE_NA_CARA * contra).addScaledVector(raspao, ATRITO_NA_CARA)
  const p = de.clone()
  const giro = new THREE.Quaternion()
  // girando pra trás, do raspão na cara
  const w = new THREE.Vector3().crossVectors(v.clone().setY(0), CIMA).multiplyScalar(0.6 / RAIO_DA_BOLA)
  const amostras: Rebote['amostras'] = [{ ponto: p.clone(), giro: giro.clone() }]
  const quiques: Rebote['quiques'] = []
  let rolando = false
  const dt = 0.001
  const passo = new THREE.Quaternion()
  for (let ms = 1; ms <= BOLA_ATE; ms++) {
    const naBeira = Math.abs(p.x) <= BEIRA && Math.abs(p.z) <= BEIRA
    const chao = (naBeira ? TAMPO : MESA) + RAIO_DA_BOLA
    if (rolando && naBeira) {
      // rolando: freia até parar
      const rapidez = Math.hypot(v.x, v.z)
      const resta = Math.max(0, rapidez - FREIO_ROLANDO * dt)
      if (rapidez > 1e-9) v.multiplyScalar(resta / rapidez)
      v.y = 0
      p.addScaledVector(v, dt)
      p.y = chao
      w.crossVectors(CIMA, v).divideScalar(RAIO_DA_BOLA)
    } else {
      rolando = false
      const antes = p.z
      v.y -= GRAVIDADE * dt
      p.addScaledVector(v, dt)
      // a rede: do poste a poste, da faixa de baixo à de cima (com o raio da bola)
      if (Math.sign(antes) !== Math.sign(p.z) && Math.abs(p.x) < POSTE && p.y > REDE_BAIXO - RAIO_DA_BOLA && p.y < REDE_ALTO + RAIO_DA_BOLA) {
        v.z *= -QUIQUE_NA_REDE
        v.x *= 0.6
        p.z = antes
      }
      if (p.y < chao && v.y < 0) {
        p.y = chao
        const forca = -v.y
        if (forca < ROLA_ABAIXO) {
          rolando = true
          v.y = 0
        } else {
          v.y = forca * QUIQUE_NO_CHAO
          v.x *= ATRITO_NO_QUIQUE
          v.z *= ATRITO_NO_QUIQUE
          quiques.push({ ms, onde: p.clone(), forca })
        }
        // no chão, o giro passa a ser o de quem rola
        w.crossVectors(CIMA, v.clone().setY(0)).divideScalar(RAIO_DA_BOLA)
      }
    }
    const angulo = w.length() * dt
    if (angulo > 1e-9) giro.premultiply(passo.setFromAxisAngle(w.clone().normalize(), angulo))
    if (ms % PASSO_DA_BOLA === 0) amostras.push({ ponto: p.clone(), giro: giro.clone() })
    if (rolando && Math.hypot(v.x, v.z) < 1e-4) {
      amostras.push({ ponto: p.clone(), giro: giro.clone() })
      break
    }
  }
  return { amostras, quiques }
}

/** Onde a bola está (e o giro), `ms` depois da cara; parada, fica onde parou. */
function noRebote(r: Rebote, ms: number): { ponto: THREE.Vector3; giro: THREE.Quaternion } {
  const i = Math.max(0, ms / PASSO_DA_BOLA)
  const de = Math.min(r.amostras.length - 1, Math.floor(i))
  const ate = Math.min(r.amostras.length - 1, de + 1)
  const u = Math.min(1, i - de)
  return { ponto: r.amostras[de].ponto.clone().lerp(r.amostras[ate].ponto, u), giro: r.amostras[de].giro.clone().slerp(r.amostras[ate].giro, u) }
}

// --- o estado de cada peça -------------------------------------------------------------------------------------------
function estadoParado(j: Jogador, pos: THREE.Vector3, rumo: number): Estado {
  return { pos, rumo, inclina: 0, agacha: 0, salto: 0, afunda: 0, correndo: false, velocidade: 0, bracos: null, pernas: null, tronco: 0, torce: 0, olha: 0, quadril: null, rola: 0 }
}

/** O pé esquerdo e o direito parados na base (abertos, um um pouco à frente). */
const PES_NA_BASE = { esquerdo: [0.1, 0, 0.03] as [number, number, number], direito: [-0.1, 0, -0.03] as [number, number, number] }
/** No ar, armando: os joelhos dobram e os pés vão pra trás (o corpo em arco, um C). */
const PES_NO_AR = { esquerdo: [0.07, 0.15, -0.1] as [number, number, number], direito: [-0.07, 0.13, -0.15] as [number, number, number] }
/** No corte: as pernas fecham pra frente junto com o braço (o canivete). */
const PES_NO_CORTE = { esquerdo: [0.07, 0.13, 0.06] as [number, number, number], direito: [-0.07, 0.11, 0.02] as [number, number, number] }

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
  // o cavalo não dobra as pernas (agachar o afundaria no chão), só tomba um pouco no mergulho e não rola
  if (j.cavalo) {
    e.agacha = 0
    e.inclina = THREE.MathUtils.clamp(e.inclina, -0.3, 0.3)
    e.quadril = null
    e.rola = 0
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
    case 'defensor':
      posarDefensor(a, j, t, e)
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
  const naMao = simetrica([-0.06, -0.1, 0.15], 'aberta')
  if (t < LANCA) {
    // a bola nas mãos, olhando o outro lado; antes de lançar, desce a bola e o corpo (o embalo da lançada)
    e.bracos = misturarPoses(POSES.pronto, naMao, sobe(t, BOLA_SURGE - 200, BOLA_SURGE))
    e.agacha = 0.02 + 0.07 * sobe(t, LANCA - 280, LANCA - 60)
    e.tronco = 0.12 * sobe(t, LANCA - 280, LANCA - 60)
    return
  }
  if (t < POUSA_DO_SAQUE) {
    e.rumo = j.rumoNoLugar
    if (t < PASSOS_DO_SAQUE) {
      // lança alta e pra frente com as duas mãos, subindo na ponta dos pés, e olha a bola subir
      const lanca = sobe(t, LANCA - 40, LANCA + 110)
      e.bracos = misturarPoses(naMao, POSES.toqueSai, lanca)
      e.bracos = misturarPoses(e.bracos, POSES.pronto, sobe(t, LANCA + 160, PASSOS_DO_SAQUE))
      e.agacha = 0.09 * (1 - lanca)
      e.tronco = 0.12 * (1 - lanca)
      e.salto = 0.025 * j.escala * Math.sin(Math.PI * fracao(t, LANCA - 20, LANCA + 200))
      e.olha = olharPraBola(a, j, t, e.pos)
      return
    }
    if (t < SALTA_NO_SAQUE) {
      // as três passadas, os braços indo bem pra trás na última, e a fincada: os dois pés, agachada e curvada pra frente
      const freia = SALTA_NO_SAQUE - 140
      e.correndo = t < freia
      e.bracos = misturarPoses(POSES.pronto, POSES.embalo, sobe(t, SALTA_NO_SAQUE - 280, SALTA_NO_SAQUE - 60))
      e.olha = olharPraBola(a, j, t, e.pos)
      if (!e.correndo) {
        e.pernas = PES_DA_FINCADA
        e.agacha = AGACHA_NA_FINCADA * sobe(t, freia, SALTA_NO_SAQUE - 30)
        e.tronco = CURVA_NA_FINCADA * sobe(t, freia, SALTA_NO_SAQUE - 30)
      }
      return
    }
    // no ar, indo pra frente (o trecho do salto): o corpo em arco, o braço armado e o toque no alto
    e.correndo = false
    e.salto = noSalto(t, SALTA_NO_SAQUE, POUSA_DO_SAQUE, SALTO_DO_SAQUE * j.escala)
    posarCorteNoAr(e, t, SALTA_NO_SAQUE, SAQUE, POUSA_DO_SAQUE, { agacha: AGACHA_NA_FINCADA, tronco: CURVA_NA_FINCADA })
    return
  }
  if (t < POUSA_DO_SAQUE + 260) {
    // o pouso, agachada, e levanta pra correr pra defesa
    const pouso = 1 - sobe(t, POUSA_DO_SAQUE + 60, POUSA_DO_SAQUE + 260)
    e.rumo = j.rumoNoLugar
    e.agacha = 0.12 * pouso
    e.pernas = PES_NA_BASE
    e.bracos = misturarPoses(POSES.segue, POSES.pronto, sobe(t, POUSA_DO_SAQUE, POUSA_DO_SAQUE + 240))
    e.tronco = 0.2 * pouso
    return
  }
  // de pé, na defesa: olha o ataque do outro lado
  e.rumo = e.correndo ? e.rumo : misturarRumo(j.rumoNoLugar, rumoDe(e.pos, a.ondeSalta), sobe(t, POUSA_DO_SAQUE + 700, tempos.levanta))
  if (!e.correndo) {
    e.bracos = misturarPoses(POSES.pronto, POSES.defesa, sobe(t, POUSA_DO_SAQUE + 700, tempos.levanta))
    e.agacha = 0.05 + 0.05 * sobe(t, POUSA_DO_SAQUE + 700, tempos.levanta)
    e.pernas = PES_NA_BASE
    e.tronco = 0.15 * sobe(t, POUSA_DO_SAQUE + 700, tempos.levanta)
    e.olha = 0.15
    // a bola vindo: ela se ergue no susto (de pé, como o voo começa), as mãos no peito, tarde demais pra cobrir o rosto,
    // e a cabeça reta (a bola acerta o rosto em cheio)
    const medo = sobe(t, tempos.corte - 40, tempos.corte + 90)
    if (medo > 0) {
      e.bracos = misturarPoses(e.bracos, POSES.medo, medo)
      e.tronco *= 1 - medo
      e.agacha *= 1 - medo
      e.olha *= 1 - medo
    }
  }
}

/** No ar, do corte e do saque: os braços vêm de trás com tudo na saída do chão; a esquerda aponta a bola e a direita
 * arma atrás da cabeça, o cotovelo alto, o tronco em arco pra trás e torcido pra direita, as pernas dobradas pra trás
 * (o corpo num C), olhando a bola. No alto, o tronco estala pra frente e destorce, a esquerda puxa pra cintura, o braço
 * vem com o corpo todo e as pernas fecham pra frente; depois a direita desce cruzando o corpo e as pernas esticam pro
 * pouso. `base`: o quanto estava agachado e curvado pra frente na saída. */
function posarCorteNoAr(e: Estado, t: number, salta: number, toca: number, pousa: number, base = { agacha: 0.09, tronco: 0 }) {
  const subindo = sobe(t, salta - 20, salta + 90)
  const arma = sobe(t, salta + 70, toca - 110)
  const bate = sobe(t, toca - 85, toca)
  const segue = sobe(t, toca + 15, toca + 190)
  let bracos = misturarPoses(POSES.embalo, POSES.subindo, subindo)
  bracos = misturarPoses(bracos, POSES.armado, arma)
  bracos = misturarPoses(bracos, POSES.corte, bate)
  e.bracos = misturarPoses(bracos, POSES.segue, segue)
  const solta = sobe(t, toca + 150, pousa)
  e.tronco = base.tronco * (1 - sobe(t, salta - 10, salta + 120)) - 0.42 * arma * (1 - bate) + 0.38 * bate * (1 - 0.45 * solta)
  e.torce = -0.5 * arma * (1 - bate) + 0.3 * bate * (1 - solta)
  const recolhe = sobe(t, salta, salta + 120)
  const fecha = sobe(t, toca - 85, toca + 40)
  const estica = sobe(t, pousa - 130, pousa)
  const pe = (lado: 'esquerdo' | 'direito') => misturar(misturar(PES_NA_BASE[lado], misturar(PES_NO_AR[lado], PES_NO_CORTE[lado], fecha), recolhe), PES_NA_BASE[lado], estica)
  e.pernas = { esquerdo: pe('esquerdo'), direito: pe('direito') }
  e.agacha = base.agacha * (1 - sobe(t, salta - 10, salta + 60))
  e.olha = 0.2 * subindo * (1 - arma) + 0.45 * arma * (1 - bate) - 0.12 * segue
}

// --- o mergulho de quem recebe (no tamanho da peça) -----------------------------------------------------------------
/** O passo largo pro lado, antes de se jogar, e o quanto agacha e tomba nele. */
const PASSO_DO_MERGULHO = 0.22
const AGACHA_NO_PASSO = 0.16
const TOMBA_NO_PASSO = 0.25
/** No toque: o quadril pro lado, um pouco pra frente e baixo, e o corpo quase deitado. */
const MERGULHO_LONGE = 0.62
const NO_MERGULHO_PRA_FRENTE = 0.06
const QUADRIL_NO_TOQUE = 0.26
const TOMBA_NO_TOQUE = 1.2
/** No chão: deitado de lado, o quadril baixo, deslizando mais um pouco. */
const QUADRIL_DEITADO = 0.15
const DEITADO = 1.45
const DESLIZA_NO_CHAO = 0.14
/** Rola de costas uma volta (indo pra trás) e levanta com o corpo vindo pra dentro, meio agachado. */
const ROLA_PRA_TRAS = 0.36
const LEVANTA_PRA_DENTRO = 0.15
const AGACHA_AO_LEVANTAR = 0.06
/** As pernas esticadas, um pouco abertas (no espaço do modelo, a partir do pé). */
const PERNAS_ESTICADAS = { esquerdo: [0.08, 0.01, -0.03] as [number, number, number], direito: [-0.08, 0.01, -0.06] as [number, number, number] }

/** O giro da peça num estado: o rumo, o tombo de lado e o rolar em volta do comprimento. */
function giroDo(e: Estado): THREE.Quaternion {
  return new THREE.Quaternion()
    .setFromAxisAngle(CIMA, e.rumo)
    .multiply(new THREE.Quaternion().setFromAxisAngle(FRENTE, -e.inclina))
    .multiply(new THREE.Quaternion().setFromAxisAngle(CIMA, e.rola))
}
/** Onde fica a raiz da peça (os pés): em pé, no chão (menos o que agacha, mais o salto); no mergulho, pelo quadril. */
function raizDo(j: Jogador, e: Estado, giro: THREE.Quaternion): THREE.Vector3 {
  if (e.quadril) return e.quadril.clone().sub(new THREE.Vector3(0, ALTURA_DO_QUADRIL * j.escala, 0).applyQuaternion(giro)).add(new THREE.Vector3(0, -e.afunda, 0))
  return new THREE.Vector3(e.pos.x, j.chao + e.salto - e.agacha * j.escala - e.afunda, e.pos.z)
}

/** Quem recebe o saque: o pulinho de quem espera, o passo largo pro lado (agacha e tomba), o salto de lado com os
 * braços na manchete (o corpo quase deitado, girando em volta do quadril), a queda deslizando no chão, o rolamento de
 * costas (uma volta em volta do comprimento) e o levantar, empurrando o chão. O cavalo só dá o passo e tomba um pouco. */
function posarReceptor(a: As, j: Jogador, t: number, e: Estado) {
  const { tempos } = a
  const m = a.mergulho
  const R = tempos.recebe
  if (t < SAQUE + 40) return
  e.correndo = false
  e.velocidade = 0
  e.rumo = j.rumoNoLugar
  e.olha = 0.1
  const k = j.escala
  // o pulinho na hora do saque e a espera, agachado, já pendendo pro lado da bola
  const pulinho = fracao(t, SAQUE + 40, SAQUE + 190)
  e.salto = 0.035 * k * 4 * pulinho * (1 - pulinho)
  const le = sobe(t, SAQUE + 190, R - 300)
  const passo = sobe(t, R - 300, R - 170)
  e.pos = m.lugar.clone().addScaledVector(m.lat, (0.06 * le + (PASSO_DO_MERGULHO - 0.06) * passo) * k)
  e.agacha = 0.06 + 0.04 * sobe(t, SAQUE + 120, SAQUE + 260) + (AGACHA_NO_PASSO - 0.1) * passo
  e.inclina = m.lado * (0.08 * le + (TOMBA_NO_PASSO - 0.08) * passo)
  e.tronco = 0.22 * sobe(t, SAQUE + 120, SAQUE + 300) + 0.08 * passo
  e.bracos = misturarPoses(misturarPoses(POSES.pronto, POSES.defesa, le), POSES.manchete, sobe(t, R - 240, R - 80))
  // no passo, o pé do lado da bola vai longe e o de trás fica (a raiz anda pro lado)
  const perto = m.lado > 0 ? 'esquerdo' : 'direito'
  const longe = m.lado > 0 ? 'direito' : 'esquerdo'
  const pes = { esquerdo: [...PES_NA_BASE.esquerdo] as [number, number, number], direito: [...PES_NA_BASE.direito] as [number, number, number] }
  pes[perto][0] += m.lado * 0.05 * passo
  pes[longe][0] -= m.lado * (PASSO_DO_MERGULHO - 0.06) * passo
  e.pernas = pes
  if (j.cavalo) {
    // o cavalo: o passo de lado e o tombo (o estadoDe limita), e volta
    const volta = sobe(t, R + 200, R + 700)
    e.pos = m.lugar.clone().lerp(m.dePe, sobe(t, R - 300, R - 60))
    e.inclina = m.lado * 0.3 * sobe(t, R - 300, R - 60) * (1 - volta)
    e.bracos = misturarPoses(e.bracos, POSES.pronto, volta)
    return
  }
  if (t < R - 170) return
  // daqui em diante, o corpo gira em volta do quadril: de onde ele estava no fim do passo...
  const noPasso = { ...e, inclina: m.lado * TOMBA_NO_PASSO, agacha: AGACHA_NO_PASSO, salto: 0, rola: 0, quadril: null }
  noPasso.pos = m.lugar.clone().addScaledVector(m.lat, PASSO_DO_MERGULHO * k)
  const giroNoPasso = giroDo(noPasso)
  const q0 = raizDo(j, noPasso, giroNoPasso).add(new THREE.Vector3(0, ALTURA_DO_QUADRIL * k, 0).applyQuaternion(giroNoPasso))
  // ... até o toque, deitando, até o chão e deslizando, e rolando de costas
  const q1 = m.lugar.clone().addScaledVector(m.lat, MERGULHO_LONGE * k).addScaledVector(m.frente, NO_MERGULHO_PRA_FRENTE * k).setY(j.chao + QUADRIL_NO_TOQUE * k)
  const q2 = q1.clone().addScaledVector(m.lat, DESLIZA_NO_CHAO * k).setY(j.chao + QUADRIL_DEITADO * k)
  const q3 = q2.clone().addScaledVector(m.frente, -ROLA_PRA_TRAS * k)
  const q4 = m.dePe.clone().setY(j.chao + (ALTURA_DO_QUADRIL - AGACHA_AO_LEVANTAR) * k)
  const voa = fracao(t, R - 170, R)
  const cai = sobe(t, R, R + 180)
  const rola = fracao(t, R + 200, R + 560)
  const levanta = sobe(t, R + 560, R + DE_PE_DEPOIS - 40)
  // o salto sai rápido do chão e chega no toque já perdendo a força (um pouco de arco no caminho)
  const anda = 1 - Math.pow(1 - voa, 2)
  let quadril = q0.clone().lerp(q1, anda).add(new THREE.Vector3(0, 0.04 * k * Math.sin(Math.PI * voa), 0))
  if (t >= R) quadril = q1.clone().lerp(q2, cai)
  if (t >= R + 200) quadril = q2.clone().lerp(q3, suave(rola))
  if (t >= R + 560) quadril = q3.clone().lerp(q4, levanta).add(new THREE.Vector3(0, 0.05 * k * Math.sin(Math.PI * levanta), 0))
  e.quadril = quadril
  e.pos = quadril.clone().setY(0)
  e.agacha = 0
  e.salto = 0
  e.tronco = 0.3 * (1 - suave(voa)) + 0.1 * levanta
  const tomba = TOMBA_NO_PASSO + (TOMBA_NO_TOQUE - TOMBA_NO_PASSO) * suave(voa) + (DEITADO - TOMBA_NO_TOQUE) * cai
  e.inclina = m.lado * tomba * (1 - levanta)
  // rolando de costas: a frente vai pra cima primeiro
  e.rola = -m.lado * 2 * Math.PI * suave(rola)
  // os braços: a manchete até o toque, encolhidos no chão e rolando, e as mãos empurram o chão pra levantar
  e.bracos = misturarPoses(POSES.manchete, POSES.encolhido, sobe(t, R + 60, R + 220))
  if (t >= R + 480) e.bracos = misturarPoses(misturarPoses(POSES.encolhido, POSES.empurra, sobe(t, R + 480, R + 600)), POSES.pronto, sobe(t, R + 650, R + DE_PE_DEPOIS - 40))
  // as pernas esticam no salto e voltam pra base ao levantar (os pés no chão, com o quadril meio agachado)
  const pernas = (lado: 'esquerdo' | 'direito') => {
    const esticada = misturar(pes[lado], PERNAS_ESTICADAS[lado], sobe(t, R - 170, R - 40))
    const base: [number, number, number] = [PES_NA_BASE[lado][0], PES_NA_BASE[lado][1] + AGACHA_AO_LEVANTAR, PES_NA_BASE[lado][2]]
    return misturar(esticada, base, sobe(t, R + 640, R + DE_PE_DEPOIS - 40))
  }
  e.pernas = { esquerdo: pernas('esquerdo'), direito: pernas('direito') }
  e.olha = 0.15 * (1 - cai) - 0.1 * levanta
}

/** A fincada antes do salto do corte: os pés abertos (o esquerdo à frente), o quanto agacha e curva o tronco. */
const PES_DA_FINCADA = { esquerdo: [0.11, 0, 0.06] as [number, number, number], direito: [-0.1, 0, -0.02] as [number, number, number] }
const AGACHA_NA_FINCADA = 0.16
const CURVA_NA_FINCADA = 0.45

/** O atacante: espera na recepção, vai pra saída, as três passadas (os braços pra trás no fim), o salto e o corte. */
function posarAtacante(a: As, j: Jogador, t: number, e: Estado) {
  const { tempos } = a
  if (t < tempos.passadas) {
    if (!e.correndo) e.rumo = rumoPraBola(a, j, t, e.pos, j.rumoNoLugar)
    return
  }
  if (t < tempos.saltaAtacante) {
    // as passadas: a corrida, com os braços indo bem pra trás na última, e a freada pra saltar: finca os dois pés,
    // agacha fundo e curva o corpo pra frente, carregando o salto
    const freia = tempos.saltaAtacante - 140
    e.correndo = t < freia
    e.bracos = misturarPoses(POSES.pronto, POSES.embalo, sobe(t, tempos.saltaAtacante - 280, tempos.saltaAtacante - 60))
    if (!e.correndo) {
      e.pernas = PES_DA_FINCADA
      e.agacha = AGACHA_NA_FINCADA * sobe(t, freia, tempos.saltaAtacante - 30)
      e.tronco = CURVA_NA_FINCADA * sobe(t, freia, tempos.saltaAtacante - 30)
      e.olha = 0.3 * sobe(t, freia, tempos.saltaAtacante)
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
    posarCorteNoAr(e, t, tempos.saltaAtacante, tempos.corte, tempos.pousaAtacante, { agacha: AGACHA_NA_FINCADA, tronco: CURVA_NA_FINCADA })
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

/** A defesa: na base, virada pra bola; mais baixa e com os braços abertos desde o levantamento, o passinho (o split
 * step) quando o atacante salta. A da rede recua pra linha de ataque de lado, sem tirar os olhos da bola. */
function posarDefensor(a: As, j: Jogador, t: number, e: Estado) {
  const { tempos } = a
  if (e.correndo) return
  e.rumo = rumoPraBola(a, j, t, e.pos, j.rumoNoLugar)
  const espera = sobe(t, tempos.levanta - 200, tempos.levanta + 250)
  e.bracos = misturarPoses(POSES.pronto, POSES.defesa, espera)
  e.pernas = PES_NA_BASE
  e.agacha = 0.05 + 0.07 * espera
  const passinho = tempos.saltaAtacante + 60
  e.salto = noSalto(t, passinho, passinho + 220, 0.035 * j.escala)
}

/** Quem levou o ponto, enquanto o outro time comemora: os braços caem, os ombros descem e a cabeça baixa. */
function desanimar(e: Estado, u: number) {
  if (u <= 0) return
  e.bracos = misturarPoses(e.bracos ?? POSES.pronto, POSES.caidos, u)
  e.agacha *= 1 - u
  e.tronco = Math.max(e.tronco, 0.14 * u)
  e.olha = -0.35 * u
}

/** Depois do ponto: correndo pra roda, a comemoração (o clipe) e a volta pra casa. */
function posarNaFesta(a: As, j: Jogador, t: number, e: Estado, trecho: Trecho | null, u: number) {
  const { tempos } = a
  if (j.papel === 'sacador') return
  if (j.papel === 'bloqueio' || j.papel === 'defensor') {
    if (e.correndo) return
    if (t > tempos.volta && t >= (j.trechos[j.trechos.length - 1]?.ate ?? 0)) {
      // em casa
      e.bracos = null
      e.pernas = null
      e.agacha = 0
      e.rumo = j.rumoDaCasa
      return
    }
    if (j.papel === 'bloqueio') posarBloqueio(a, j, t, e)
    else posarDefensor(a, j, t, e)
    desanimar(e, sobe(t, j.papel === 'bloqueio' ? tempos.pousaBloqueio + 350 : tempos.acerta + 450, tempos.reunidos))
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
const FRENTE = new THREE.Vector3(0, 0, 1)

/** Um ponto do espaço do modelo no mundo, com a peça no estado `e` (antes da pose: pros toques da bola). */
function pontoDaPeca(j: Jogador, e: Estado, ponto: THREE.Vector3): THREE.Vector3 {
  const giro = giroDo(e)
  const local = (j.cavalo ? ponto.clone().add(NO_CAVALO) : ponto.clone()).multiplyScalar(j.escala)
  return local.applyQuaternion(giro).add(raizDo(j, e, giro))
}

function trocarClipe(j: Jogador, clipe: Jogador['clipe'], velocidade: number) {
  const corpo = j.corpo
  const acoes = corpo?.userData.acoesRPG as Record<string, THREE.AnimationAction> | undefined
  if (!corpo || !acoes) return
  if (clipe === 'Run') {
    const corrida = acoes.Run ?? acoes.Walk
    if (corrida) {
      const dados = corpo.userData.dadosRPG as DadosRPG | undefined
      const doClipe = (acoes.Run ? (dados?.velocidadeRun ?? 1.88) : (dados?.velocidadeWalk ?? 0.9)) * j.escala
      corrida.setEffectiveTimeScale(THREE.MathUtils.clamp(velocidade / Math.max(0.1, doClipe), 0.6, 2.2))
    }
  }
  if (clipe === j.clipe) return
  j.clipe = clipe
  if (clipe === 'Comemorar') {
    tocarClipeRPGUmaVez(corpo, 'Comemorar', { entrada: 0.2, saida: 0.3 })
    return
  }
  const acao = clipe === 'Run' ? (acoes.Run ?? acoes.Walk) : acoes.Parado
  if (!acao) return
  desligarClipesRPG(acoes, acao, 0.18)
  acao.reset().setLoop(THREE.LoopRepeat, Infinity).fadeIn(0.18).play()
  if (clipe === 'Parado') acao.setEffectiveTimeScale(1)
}

/** O tronco curvado pra frente (`angulo`) e torcido em volta do eixo de cima (`torce`), metade em cada osso da coluna. */
function girarTronco(peca: THREE.Object3D, angulo: number, torce: number) {
  if (Math.abs(angulo) < 1e-4 && Math.abs(torce) < 1e-4) return
  const lado = new THREE.Vector3(1, 0, 0).transformDirection(peca.matrixWorld)
  const cima = new THREE.Vector3(0, 1, 0).transformDirection(peca.matrixWorld)
  const giro = new THREE.Quaternion().setFromAxisAngle(lado, angulo / 2).multiply(new THREE.Quaternion().setFromAxisAngle(cima, torce / 2))
  for (const nome of ['Spine', 'Spine1']) {
    const osso = ossoRPG(peca, nome)
    if (osso) girarOssoNoMundo(osso, giro)
  }
}

/** Os pontos do corpo que não podem entrar no chão (o osso e o raio em volta dele, no tamanho do modelo). */
const NO_CHAO: [string, number][] = [
  ['Hips', 0.07],
  ['Spine2', 0.075],
  ['LeftArm', 0.045],
  ['RightArm', 0.045],
  ['LeftForeArm', 0.03],
  ['RightForeArm', 0.03],
  ['LeftHand', 0.025],
  ['RightHand', 0.025],
  ['LeftLeg', 0.04],
  ['RightLeg', 0.04],
  ['LeftFoot', 0.04],
  ['RightFoot', 0.04],
]
/** No mergulho e rolando: o quanto o corpo entra no chão (o que falta pra ele ficar por cima). */
function quantoEntraNoChao(j: Jogador, corpo: THREE.Object3D): number {
  let falta = 0
  const ponto = new THREE.Vector3()
  for (const [nome, raio] of NO_CHAO) {
    const osso = ossoRPG(corpo, nome)
    if (!osso) continue
    falta = Math.max(falta, j.chao + raio * j.escala - osso.getWorldPosition(ponto).y)
  }
  // a cabeça: a esfera de raio 0,07, 0,039 acima do osso
  const cabeca = ossoRPG(corpo, 'Head')
  if (cabeca) {
    cabeca.getWorldPosition(ponto).add(new THREE.Vector3(0, 0.039 * j.escala, 0).applyQuaternion(corpo.quaternion))
    falta = Math.max(falta, j.chao + 0.075 * j.escala - ponto.y)
  }
  return falta
}

function aplicar(a: As, j: Jogador, e: Estado, t: number) {
  const corpo = j.corpo
  if (!corpo) return
  // a cópia não aparece enquanto a peça de verdade afunda na casa; e afunda quando chega a hora da troca
  const copia = corpo !== j.peca
  if (copia && t < TIRA_DE + j.atraso + SOME_MS + ENTRE_SOME_E_SOBE) e.afunda = AFUNDA
  if (copia && t >= j.troca) e.afunda = Math.max(e.afunda, AFUNDA * Math.pow(fracao(t, j.troca, j.troca + TROCA_AFUNDA), 2))
  const giro = giroDo(e)
  corpo.position.copy(raizDo(j, e, giro))
  corpo.quaternion.copy(giro)
  corpo.visible = e.afunda < AFUNDA - 1e-3
  // o clipe: a corrida, o Parado ou (na roda) a comemoração, que toca uma vez
  const comemora = j.doTime && t >= a.tempos.reunidos + 80 * (j.numero + (j.papel === 'atacante' ? 0 : 1)) && t < a.tempos.volta && !e.correndo
  trocarClipe(j, e.correndo ? 'Run' : comemora ? 'Comemorar' : j.clipe === 'Comemorar' && t < a.tempos.volta ? 'Comemorar' : 'Parado', e.velocidade)
  if (!corpo.visible) return
  corpo.updateMatrixWorld(true)
  girarTronco(corpo, e.tronco, e.torce)
  // as pernas pela IK (o cavalo fica com o clipe: o cavaleiro está montado). De pé, os pés vão pro chão mesmo com o
  // corpo tombado de lado; no ar e no mergulho, ficam onde o modelo diz
  if (e.pernas && !j.cavalo) {
    const noChao = !e.quadril && e.salto < 1e-3
    const pe = ([x, y, z]: [number, number, number]) => {
      const ponto = corpo.localToWorld(new THREE.Vector3(x, y + e.agacha, z))
      if (noChao) ponto.y = j.chao + y * j.escala - e.afunda
      return ponto
    }
    levarPernaAte(corpo, 'Left', pe(e.pernas.esquerdo), 1)
    levarPernaAte(corpo, 'Right', pe(e.pernas.direito), 1)
  }
  if (e.bracos) {
    for (const lado of ['Left', 'Right'] as const) {
      const ombro = ossoRPG(corpo, `${lado}Arm`)
      if (!ombro) continue
      const alvo = lado === 'Left' ? e.bracos.esquerda : e.bracos.direita
      const noOmbro = corpo.worldToLocal(ombro.getWorldPosition(new THREE.Vector3()))
      const ponto = corpo.localToWorld(noOmbro.add(new THREE.Vector3(...alvo.ponto)))
      levarBracoAte(corpo, lado, ponto, 1, alvo.dobra ? new THREE.Vector3(...alvo.dobra) : undefined)
    }
    pedirMao(corpo, 'ambas', e.bracos.mao)
  }
  if (Math.abs(e.olha) > 1e-3) {
    const pescoco = ossoRPG(corpo, 'Neck')
    if (pescoco) girarOssoNoMundo(pescoco, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0).transformDirection(corpo.matrixWorld), -e.olha))
  }
  // no mergulho e rolando no chão, o corpo fica por cima do chão
  if (e.quadril && e.afunda < 1e-3) {
    const falta = quantoEntraNoChao(j, corpo)
    if (falta > 1e-4) {
      corpo.position.y += falta
      corpo.updateMatrixWorld(true)
    }
  }
}

/** A peça de verdade: afunda na casa no começo; na troca, sobe vestida onde volta (quem capturou, na casa da peça
 * capturada). A peça capturada não volta. */
function moverPeca(j: Jogador, t: number) {
  const { peca } = j
  const some = TIRA_DE + j.atraso
  const sobe = j.troca + TROCA_AFUNDA + 40
  let abaixo: number
  if (t < sobe) {
    abaixo = AFUNDA * Math.pow(fracao(t, some, some + SOME_MS), 2)
    peca.position.set(j.casa.x, j.chao - abaixo, j.casa.z)
  } else {
    abaixo = AFUNDA * Math.pow(1 - fracao(t, sobe, sobe + TROCA_SOBE), 2)
    peca.position.set(j.volta.x, j.chao - abaixo, j.volta.z)
    peca.rotation.set(0, j.rumoDaVolta, 0)
  }
  peca.visible = abaixo < AFUNDA - 1e-3
}

/** A cópia sem nada de cada peça, uma por quadro (a que sobe primeiro antes); a que já devia estar subindo, na hora. */
function montarCorpos(a: As, t: number) {
  let montou = false
  const faltam = a.jogadores.filter((j) => j.corpo === undefined).sort((x, y) => x.atraso - y.atraso)
  for (const j of faltam) {
    const sobeEm = TIRA_DE + j.atraso + SOME_MS + ENTRE_SOME_E_SOBE
    if (montou && t < sobeEm - 60) break
    montou = true
    const copia = a.montarCorpo?.(String(j.peca.userData.tipo), j.peca.userData.cor as 'w' | 'b') ?? null
    if (!copia || !j.peca.parent) {
      // sem a cópia, joga a própria peça, com a arma nas costas
      j.corpo = j.peca
      j.devolverArma = pendurarArmaNasCostas(j.peca)
      continue
    }
    copia.userData.poseDeHabilidade = true
    copia.userData.foraDoColiseu = true
    copia.userData.copiaDoAs = true
    copia.visible = false
    copia.position.copy(j.lugar).setY(j.chao - AFUNDA)
    j.peca.parent.add(copia)
    j.corpo = copia
  }
}

/** Tira da cena a cópia de uma peça que jogou o Ás (o clipe parado e as malhas juntadas dela, que são só dela,
 * descartadas). A própria peça fica. */
export function descartarCorpoDoAs(corpo: THREE.Object3D) {
  if (!corpo.userData.copiaDoAs) return
  corpo.removeFromParent()
  const mixer = corpo.userData.mixer as THREE.AnimationMixer | undefined
  mixer?.stopAllAction()
  mixer?.uncacheRoot(corpo)
  corpo.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.name.startsWith('juntas:')) obj.geometry.dispose()
  })
  delete corpo.userData.copiaDoAs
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
  const desfaz = sobe(t, tempos.desfaz, tempos.desfaz + QUADRA_DESCE_MS)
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
    // depois da cara: a física (calculada no começo), parada onde parou até a quadra se desfazer, e some com ela
    const depois = noRebote(a.rebote, t - tempos.acerta)
    ponto = depois.ponto
    bola.malha.quaternion.copy(depois.giro)
    tamanho = 1 - sobe(t, tempos.desfaz, tempos.desfaz + 0.6 * QUADRA_DESCE_MS)
  }
  bola.malha.visible = Boolean(ponto) && tamanho > 0.01
  bola.sombra.visible = bola.malha.visible
  if (!ponto) return
  bola.malha.position.copy(ponto)
  bola.malha.scale.setScalar(Math.max(0.01, tamanho))
  // o giro nos voos: em volta do eixo de lado ao voo, na rapidez dele
  const lado = new THREE.Vector3(velocidade.z, 0, -velocidade.x)
  if (t < tempos.acerta && lado.lengthSq() > 1e-6) bola.malha.quaternion.setFromAxisAngle(lado.normalize(), (t / 1000) * (6 + 2.2 * velocidade.length()))
  // a sombra no chão de baixo dela (a mesa, se passou da beira)
  const naBeira = Math.abs(ponto.x) <= BEIRA && Math.abs(ponto.z) <= BEIRA
  const chao = naBeira ? TAMPO : MESA
  const alto = Math.max(0, ponto.y - chao)
  bola.sombra.position.set(ponto.x, chao + 0.006, ponto.z)
  bola.sombra.scale.setScalar(tamanho * (1 + 0.6 * alto))
  ;(bola.sombra.material as THREE.MeshBasicMaterial).opacity = 0.35 * Math.max(0.15, 1 - alto / 1.6)
  // os riscos atrás da bola nos voos fortes (o saque e o corte)
  const forte = (t >= SAQUE && t < tempos.recebe) || (t >= tempos.corte && t < tempos.acerta)
  if (forte && t - a.ultimoRastro > 35) {
    a.ultimoRastro = t
    a.avisos.aoRastro(ponto.clone(), velocidade.clone(), t < tempos.recebe)
  }
}

/** As outras peças: afundam nas casas no começo e voltam do chão no fim. */
function moverOutras(a: As, t: number) {
  const voltam = a.tempos.desfaz + 100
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
  if (sacador) {
    for (let i = 0; i < 3; i++) if (primeiraVez(a, `passadaDoSaque${i}`, t, PASSOS_DO_SAQUE + (i * (SALTA_NO_SAQUE - 140 - PASSOS_DO_SAQUE)) / 3)) avisos.aoPisar(sacador.peca)
    if (primeiraVez(a, 'saltaSaque', t, SALTA_NO_SAQUE)) avisos.aoSaltar(noCaminho(sacador, t).pos.setY(sacador.chao))
    const doSaque = sacador.corpo ?? sacador.peca
    // o braço armado no alto, com o tempo devagar, e o braço vindo com tudo
    if (primeiraVez(a, 'armaSaque', t, SAQUE - LENTO_DE)) avisos.aoArmar((sacador.corpo && ossoRPG(sacador.corpo, 'RightHand')?.getWorldPosition(new THREE.Vector3())) || voos.saque.de.clone(), true)
    if (primeiraVez(a, 'balancaSaque', t, SAQUE - 90)) {
      const ombro = ossoRPG(doSaque, 'RightArm')?.getWorldPosition(new THREE.Vector3()) ?? voos.saque.de.clone()
      avisos.aoBalancar(ombro, new THREE.Vector3(1, 0, 0).transformDirection(doSaque.matrixWorld), 1, true)
    }
  }
  if (primeiraVez(a, 'saque', t, SAQUE)) avisos.aoSacar(voos.saque.de.clone(), voos.saque.ate.clone().sub(voos.saque.de).normalize())
  if (sacador && primeiraVez(a, 'pousaSaque', t, POUSA_DO_SAQUE)) avisos.aoPisar(sacador.peca)
  if (primeiraVez(a, 'recebe', t, tempos.recebe)) avisos.aoReceber(voos.saque.ate.clone())
  // o corpo de quem mergulhou batendo no chão (o cavalo não deita)
  if (!a.receptor.cavalo && primeiraVez(a, 'mergulho', t, tempos.recebe + 120)) {
    const m = a.mergulho
    avisos.aoMergulhar(m.lugar.clone().addScaledVector(m.lat, (MERGULHO_LONGE + 0.5 * DESLIZA_NO_CHAO) * a.receptor.escala).setY(a.receptor.chao))
  }
  // a câmera no ataque: de lado pra linha do corte, com quem ataca (do chão ao alto do salto), a bola no corte e quem
  // leva a bolada (do chão à cabeça); a peça capturada e a que captura grandes na tela
  if (primeiraVez(a, 'enquadraAtaque', t, tempos.levanta - 250)) {
    const k = atacanteJ.escala
    const pontos = [
      a.ondeSalta.clone().setY(0.05),
      a.ondeSalta.clone().setY(atacanteJ.chao + (SALTO_DO_CORTE + 0.95) * k),
      voos.corte.de.clone().add(new THREE.Vector3(0, 0.12, 0)),
      a.defesa.clone().setY(0.05),
      a.defesa.clone().setY(a.receptor.chao + 0.9 * a.vitima.scale.y),
    ]
    avisos.aoEnquadrarOAtaque(pontos, a.ondeSalta.clone(), a.defesa.clone())
  }
  // o braço armado no alto, com o tempo devagar: o brilho na mão do corte
  if (primeiraVez(a, 'arma', t, tempos.corte - LENTO_DE)) {
    const mao = (atacanteJ.corpo && ossoRPG(atacanteJ.corpo, 'RightHand')?.getWorldPosition(new THREE.Vector3())) || voos.corte.de.clone()
    avisos.aoArmar(mao)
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
  const doAtaque = atacanteJ.corpo ?? a.atacante
  if (primeiraVez(a, 'balanca', t, tempos.corte - 90)) {
    const ombro = ossoRPG(doAtaque, 'RightArm')?.getWorldPosition(new THREE.Vector3()) ?? voos.corte.de.clone()
    avisos.aoBalancar(ombro, new THREE.Vector3(1, 0, 0).transformDirection(doAtaque.matrixWorld), 1)
  }
  if (primeiraVez(a, 'corte', t, tempos.corte)) avisos.aoCortar(voos.corte.de.clone(), voos.corte.ate.clone().sub(voos.corte.de).normalize())
  if (primeiraVez(a, 'acerta', t, tempos.acerta)) {
    // a peça capturada sai da quadra: daqui em diante é o voo dela (quem chama a joga longe)
    a.acertou = true
    const quem = sacador?.corpo ?? a.vitima
    if (sacador) {
      restaurarOssos(sacador.ossos)
      sacador.ossos = []
      sacador.devolverArma()
      if (sacador.clipe !== 'Parado') trocarClipe(sacador, 'Parado', 0)
      quem.position.y = sacador.chao
      endireitarRumo(quem)
      quem.visible = true
      quem.updateMatrixWorld(true)
    }
    avisos.aoAcertar(voos.corte.ate.clone(), a.rumoDoCorte.clone(), quem)
  }
  if (primeiraVez(a, 'pousa', t, tempos.pousaAtacante)) avisos.aoPousar(noCaminho(atacanteJ, t).pos.setY(atacanteJ.chao))
  // a bola batendo no chão, cada vez mais fraco
  a.rebote.quiques.forEach((quique, i) => {
    if (primeiraVez(a, `quica${i}`, t, tempos.acerta + quique.ms)) avisos.aoQuicar(quique.onde.clone(), quique.forca)
  })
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
  // até atrás da linha de fundo, onde fica quem saca (e o alto do salto dela)
  for (const x of [-MEIA_LARGURA, MEIA_LARGURA]) for (const z of [-MEIO_COMPRIMENTO - 1.25, MEIO_COMPRIMENTO + 1.25]) pontos.push(new THREE.Vector3(x, 0.02, z))
  for (const z of [-MEIO_COMPRIMENTO - 0.4, MEIO_COMPRIMENTO + 0.4]) pontos.push(new THREE.Vector3(MEIA_LARGURA * 0.67, 1.5, z), new THREE.Vector3(-MEIA_LARGURA * 0.67, 1.5, z))
  pontos.push(new THREE.Vector3(-POSTE, REDE_ALTO + 0.3, 0), new THREE.Vector3(POSTE, REDE_ALTO + 0.3, 0))
  return pontos
}
/** Pro enquadramento do começo da luta (o lance): a quadra toda, vista do fundo de um dos times. */
export const quadraParaACamera = () => ({ pontos: pontosDaQuadra(), rumo: new THREE.Vector3(1, 0, 0) })

// --- o laço ---------------------------------------------------------------------------------------------------------
function encerrar(a: As) {
  ases.delete(a)
  const cortado = !a.continua()
  for (const j of a.jogadores) {
    restaurarOssos(j.ossos)
    j.ossos = []
    const corpo = j.corpo
    const voou = j.papel === 'sacador' && a.acertou
    // a cópia sai; a da peça capturada, voando, sai no fim do voo (quem chamou a tira), a não ser que tenha sido cortado
    if (corpo && corpo !== j.peca && (!voou || cortado)) descartarCorpoDoAs(corpo)
    // a peça capturada que já levou a bolada sem cópia é do voo (e já devolveu a arma); com cópia, a de verdade fica
    // escondida até o lance a tirar
    if (j.peca === a.vitima && a.acertou && !cortado) continue
    j.devolverArma()
    delete j.peca.userData.poseDeHabilidade
    delete j.peca.userData.foraDoColiseu
    j.peca.visible = true
    if (corpo === j.peca) {
      // jogou a própria peça: quem jogou volta pra casa (já voltou correndo; com outro tabuleiro no meio, na hora); quem
      // capturou fica onde está, de pé: o lance o leva dali pra casa da peça capturada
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
    } else {
      // a de verdade, vestida, de pé onde volta (quem capturou, na casa da peça capturada: o lance só a vira)
      const onde = j.peca === a.atacante && !cortado ? j.volta : j.casa
      j.peca.position.set(onde.x, j.chao, onde.z)
      j.peca.rotation.set(0, j.peca === a.atacante && !cortado ? j.rumoDaVolta : j.rumoDaCasa, 0)
    }
  }
  if (!a.acertou || cortado) delete a.vitima.userData.poseDeHabilidade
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
    // o relógio do Ás: anda com o do jogo e mais devagar com o braço armado no alto do salto
    const passou = Math.max(0, agora - a.relogio.ultimo)
    a.relogio.ultimo = agora
    const noBracoArmado = (toque: number) => a.relogio.t >= toque - LENTO_DE && a.relogio.t < toque - LENTO_ATE
    const lento = noBracoArmado(a.tempos.corte) || noBracoArmado(SAQUE)
    a.relogio.t += passou * (lento ? LENTO : 1)
    const t = a.relogio.t
    montarCorpos(a, t)
    moverQuadra(a, t)
    moverOutras(a, t)
    for (const j of a.jogadores) {
      // a peça de verdade afunda na casa e volta no fim (com a cópia jogando no lugar dela)
      if (j.corpo !== j.peca) moverPeca(j, t)
      // o corpo da peça capturada, depois da bolada, é do voo dele
      if (j.papel === 'sacador' && a.acertou) continue
      if (!j.corpo?.parent) continue
      const e = estadoDe(a, j, t)
      j.ossos = salvarOssos(j.corpo, OSSOS)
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
