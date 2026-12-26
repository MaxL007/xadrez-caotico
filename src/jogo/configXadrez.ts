import { PROPAGANDA } from '../app/propaganda/ativa'
import { criarRitmoDosQuadros } from '../app/ritmoDosQuadros'
import { useCallback, useMemo, useSyncExternalStore } from 'react'
import { useEstadoPersistente } from '../app/estadoPersistente'
import type { Idioma } from '../textos/idiomas'
import type { Dificuldade } from './engine'
import { RITMO_PADRAO, type Ritmo } from './relogio'

export type QualidadeXadrez = 'baixa' | 'media' | 'alta'

/** As configurações do jogo de xadrez, guardadas em cada aparelho. */
export interface ConfigXadrez {
  qualidade: QualidadeXadrez
  /** A pessoa escolheu a qualidade nas Configurações. Sem isso vale o padrão: a média, ou a baixa no aparelho fraco. */
  qualidadeEscolhida?: boolean
  som: boolean
  volume: number
  /** O volume de cada categoria, de 0 a 1, por cima do volume geral. */
  volumeEfeitos: number
  volumePassos: number
  volumeAmbiente: number
  ambiente: boolean
  /** Som e vibração ao tocar nas peças. */
  toque: boolean
  /** Menos movimento ("o golpe que pesa"): sem a câmera chegando perto, o tremor, a borda pulsando e as peças balançando. */
  menosMovimento: boolean
  /** Mostra a lista de lances e as partidas embaixo do tabuleiro. */
  registro: boolean
  /** A cada captura, pergunta como a peça captura: uma habilidade, a arma, os socos, o chute (pedido do usuário, 5/12).
   * Desligado, como antes: só pergunta com duas habilidades ou mais, e a peça escolhe o resto sozinha. */
  escolherGolpe: boolean
  /** Dá pra girar e aproximar o tabuleiro arrastando; desligado, a câmera fica parada. */
  telaMovel: boolean
  idioma: Idioma
  /** A dificuldade escolhida no último "Novo jogo": a tela já abre com ela marcada. */
  dificuldade: Dificuldade
  /** O modo do último "Novo jogo": normal, sem relógio, ou blitz, com o relógio no `ritmo`. */
  modo: 'normal' | 'blitz'
  ritmo: Ritmo
  /** A cor do último "Novo jogo": a escolha já abre com ela marcada, e a partida só começa no "Iniciar partida". */
  cor: 'w' | 'b'
  /** Contra quem foi o último "Novo jogo": a máquina ou a busca online (ranqueada ou clássica, no `ritmo`). A busca
   * online só vale com ela aberta (`modoAvancado`); trancada, é a máquina. */
  adversario: 'maquina' | 'ranqueada' | 'classica'
  /** A resposta da pergunta da primeira vez (pedido do usuário, 9/12): quanto a pessoa sabe de xadrez. Sem resposta,
   * quem já jogava antes dela existir. */
  nivel?: Nivel
  /** As ajudas contra a máquina: a peça em perigo marcada e, no Fácil e no Intermediário sem relógio, a Dica e o
   * Desfazer. */
  ajudas: boolean
  /** O símbolo de cada peça sobre a cabeça dela (pedido do usuário, 14/12): sempre, só na peça escolhida ou nunca. Sem
   * escolha, segue o nível (`modoDosSimbolos`). */
  simbolos?: ModoDosSimbolos
}

export type ModoDosSimbolos = 'sempre' | 'escolhida' | 'desligado'
export const MODOS_DOS_SIMBOLOS: ModoDosSimbolos[] = ['sempre', 'escolhida', 'desligado']

/** Os símbolos sobre as peças: o que a pessoa escolheu ou, sem escolha, sempre (só na peça escolhida pro avançado). */
export const modoDosSimbolos = (config: Pick<ConfigXadrez, 'simbolos' | 'nivel'>): ModoDosSimbolos => config.simbolos ?? (config.nivel === 'avancado' ? 'escolhida' : 'sempre')

export type Nivel = 'iniciante' | 'intermediario' | 'avancado'

export const NIVEIS: Nivel[] = ['iniciante', 'intermediario', 'avancado']

/** O que cada nível muda: a máquina do "Novo jogo", as ajudas e os símbolos sobre as peças. O avançado vai pro Mestre
 * (o Stockfish) e vê o símbolo só da peça escolhida. */
export const PADROES_DO_NIVEL: Record<Nivel, Required<Pick<ConfigXadrez, 'dificuldade' | 'ajudas' | 'simbolos'>>> = {
  iniciante: { dificuldade: 'facil', ajudas: true, simbolos: 'sempre' },
  intermediario: { dificuldade: 'intermediario', ajudas: false, simbolos: 'sempre' },
  avancado: { dificuldade: 'mestre', ajudas: false, simbolos: 'escolhida' },
}

/** Aparelho fraco: até 4 GB de memória. O navegador só informa a memória em faixas (0,25 a 8); sem a informação
 * (iPhone, Firefox), conta como aparelho comum. Os núcleos não servem: o celular de 4 GB costuma ter 8. */
export function aparelhoFraco(): boolean {
  if (typeof navigator === 'undefined') return false
  const memoria = (navigator as Navigator & { deviceMemory?: number }).deviceMemory
  return typeof memoria === 'number' && memoria <= 4
}

const PADRAO: ConfigXadrez = {
  // a média: boa de jogar e bonita na maioria dos aparelhos. No aparelho fraco (celular de 4 GB) a média travava as
  // lutas: quem nunca escolheu começa na baixa, que ficou nítida (ver QUALIDADES). A alta fica pros fortes
  qualidade: aparelhoFraco() ? 'baixa' : 'media',
  som: true,
  volume: 0.8,
  volumeEfeitos: 1,
  volumePassos: 1,
  volumeAmbiente: 1,
  ambiente: true,
  toque: true,
  menosMovimento: false,
  registro: true,
  escolherGolpe: true,
  telaMovel: true,
  idioma: 'pt-BR',
  dificuldade: 'intermediario',
  modo: 'normal',
  ritmo: RITMO_PADRAO,
  cor: 'w',
  adversario: 'maquina',
  ajudas: false,
}

// --- a qualidade automática (pedido do usuário, 4/12: o jogo leve no celular fraco) -----------------------------------
// Quem nunca escolheu a qualidade fica com o padrão (a média, ou a leve no aparelho de até 4 GB). Se, ainda assim, o
// aparelho não segura uns 24 quadros por segundo por alguns segundos seguidos, o tabuleiro passa sozinho pra leve
// (`passarParaLeveAutomaticamente`) e o aparelho lembra disso nas próximas vezes. Escolher a qualidade à mão sempre vale
// mais; a troca automática não conta como escolha.
const CHAVE_DO_LEVE_AUTOMATICO = 'xadrez:leveAutomatico'
let leveAutomatico = (() => {
  try {
    return localStorage.getItem(CHAVE_DO_LEVE_AUTOMATICO) === '1'
  } catch {
    return false
  }
})()
const ouvintesDoLeve = new Set<() => void>()

/** O aparelho não aguentou o padrão: dali em diante, o padrão dele é a qualidade leve. */
export function passarParaLeveAutomaticamente() {
  // gravando o vídeo de propaganda a qualidade fica a alta, e um engasgo da gravação não muda o padrão do aparelho
  if (leveAutomatico || PROPAGANDA) return
  leveAutomatico = true
  try {
    localStorage.setItem(CHAVE_DO_LEVE_AUTOMATICO, '1')
  } catch {
    // sem localStorage, vale só até fechar
  }
  ouvintesDoLeve.forEach((ouvinte) => ouvinte())
}

/** O jogo escolheu a qualidade leve sozinho pra este aparelho (as Configurações dizem). */
export const leveAutomaticamente = () => leveAutomatico

function ouvirLeve(ouvinte: () => void) {
  ouvintesDoLeve.add(ouvinte)
  return () => {
    ouvintesDoLeve.delete(ouvinte)
  }
}

/** O padrão deste aparelho agora: o leve, se ele não aguentou o outro. */
const qualidadePadrao = (): QualidadeXadrez => (leveAutomatico ? 'baixa' : PADRAO.qualidade)

/** A qualidade em uso, pra quem desenha 3D fora do tabuleiro (Loja, vitrine, taça) sem precisar do hook. */
export function qualidadeEmUso(): QualidadeXadrez {
  try {
    const salva = JSON.parse(localStorage.getItem('xadrez:config') ?? '{}') as Partial<ConfigXadrez>
    return salva.qualidadeEscolhida && salva.qualidade ? salva.qualidade : qualidadePadrao()
  } catch {
    return qualidadePadrao()
  }
}

/** O detalhe das armaduras nas peças do tabuleiro (tabuleiro/pecas/detalhe.ts; pedido do usuário, 26/12: o jogo travava
 * num celular de 4 GB na qualidade média). Na leve, e na média do aparelho fraco, a metade dos pedaços em cada direção:
 * a peça vestida fica com metade a um terço dos vértices, sem diferença à vista no tamanho do tabuleiro. Na alta, na
 * média dos outros aparelhos e no vídeo de propaganda, o inteiro. A Loja e a Personalização mostram sempre o inteiro. */
export const DETALHE_LEVE = 0.5
export function detalheDoTabuleiro(): number {
  if (PROPAGANDA) return 1
  const qualidade = qualidadeEmUso()
  return qualidade === 'baixa' || (qualidade === 'media' && aparelhoFraco()) ? DETALHE_LEVE : 1
}

let painelDesenhouEm = -Infinity
/** A Loja ou a Personalização desenhou o 3D dela há pouco: o tabuleiro de fundo desenha menos enquanto isso (no
 * celular fraco, dois desenhos 3D ao mesmo tempo disputavam a placa de vídeo). Escondido (a prévia da Loja), o painel
 * não desenha, e o tabuleiro volta ao ritmo dele. */
export const painelDesenhando = () => performance.now() - painelDesenhouEm < 300

let painelAberto = false
/** Um painel do menu aberto (Amigos, Configurações, Perfil, a Loja...). Avisado pelo menu. */
export const marcarPainelAberto = (aberto: boolean) => {
  painelAberto = aberto
}
/** O painel do menu cobre a tela (no celular, abaixo de 640 de largura, ele ocupa tudo menos a borda): o tabuleiro de
 * fundo quase não aparece. */
export const painelCobreATela = () => painelAberto && window.innerWidth < 640

/** O ritmo de um painel com desenho 3D: diz, a cada quadro, se ele desenha. Não desenha escondido (a Loja fica montada
 * durante a prévia) e desenha no máximo 60 vezes por segundo (30 na qualidade leve), como o tabuleiro. */
export function ritmoDoPainel(): (caixa: HTMLElement) => boolean {
  const teto = qualidadeEmUso() === 'baixa' ? 30 : 60
  const ritmo = criarRitmoDosQuadros()
  return (caixa) => {
    if (!caixa.isConnected || caixa.clientWidth === 0) return false
    const agora = performance.now()
    if (!ritmo.desenha(agora, teto)) return false
    painelDesenhouEm = agora
    return true
  }
}

/** Os desenhos 3D de fora do tabuleiro: na qualidade leve, sem antisserrilhado e com a resolução contida. */
export function desenhoDosPaineis(): { antialias: boolean; resolucao: number } {
  const leve = qualidadeEmUso() === 'baixa'
  // na leve, até 1,35 vez a tela como o tabuleiro: na própria tela o retrato ficava embaçado no celular
  return { antialias: !leve, resolucao: leve ? Math.min(window.devicePixelRatio || 1, 1.35) : Math.min(window.devicePixelRatio || 1, 2) }
}

/** Gravando o vídeo de propaganda: a qualidade alta, o som todo e todo o movimento, por cima do que a pessoa escolheu
 * (sem gravar nas configurações dela). */
const CONFIG_DA_PROPAGANDA: Partial<ConfigXadrez> = {
  qualidade: 'alta',
  som: true,
  volume: 0.8,
  volumeEfeitos: 1,
  volumePassos: 1,
  volumeAmbiente: 1,
  ambiente: true,
  menosMovimento: false,
}

export function useConfigXadrez(): [ConfigXadrez, (mudanca: Partial<ConfigXadrez>) => void] {
  const [salva, setSalva] = useEstadoPersistente<Partial<ConfigXadrez>>('xadrez:config', PADRAO)
  // o que foi salvo antes de uma opção nova existir fica com o padrão dela. A qualidade é diferente: o aparelho grava a
  // configuração inteira na primeira vez, então a alta de antes está gravada até em quem nunca escolheu; só vale a
  // qualidade que a pessoa escolheu
  const leve = useSyncExternalStore(ouvirLeve, leveAutomaticamente)
  const config = useMemo(
    () => ({ ...PADRAO, ...salva, ...(salva.qualidadeEscolhida ? {} : { qualidade: leve ? 'baixa' : PADRAO.qualidade }), ...(PROPAGANDA ? CONFIG_DA_PROPAGANDA : {}) }),
    [salva, leve],
  )
  const mudar = useCallback(
    (mudanca: Partial<ConfigXadrez>) => setSalva((atual) => ({ ...atual, ...mudanca, ...(mudanca.qualidade ? { qualidadeEscolhida: true } : {}) })),
    [setSalva],
  )
  return [config, mudar]
}
