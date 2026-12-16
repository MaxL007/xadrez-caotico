import type { ChaveTexto, Idioma } from '../../textos/idiomas'
import type { CenaDaPropaganda, Vestimenta } from './tipos'

// O roteiro do vídeo de propaganda (pedido do usuário, 16/12), no modelo dos anúncios de jogos (Reels, TikTok, Shorts,
// YouTube e Google Play):
// - só imagens do jogo de verdade, jogadas no tabuleiro na hora (nada montado fora dele);
// - o gancho nos 3 primeiros segundos (a captura mais forte) e uma pergunta pra prender quem rola a tela;
// - cortes curtos, de 2 a 3 s, e as legendas grandes, pra entender sem som;
// - o som é o do próprio jogo (sintetizado: nada de música de outros);
// - nenhum nome de outro jogo, anime ou pessoa: as habilidades aparecem com os nomes do nosso jogo;
// - no fim (pedido do usuário, 16/12: o vídeo termina com a torre puxando as colunas e elas caindo no tabuleiro), o
//   Coliseu inteiro na parte das correntes e, por cima da poeira, a tela final: a logo, o nome, "Jogue grátis" e o
//   endereço. Uns 27 s no todo (o App Store e os anúncios pedem até 30).

/** Uma tomada: a cena no tabuleiro e o pedaço dela que entra no vídeo. */
export interface Tomada {
  id: string
  cena: CenaDaPropaganda
  /**
   * O pedaço gravado, em ms. Com `impacto`, em volta do último impacto da cena (o golpe que decide), medido no ensaio:
   * `de` antes dele e `ate` depois. Com `inicio`, a partir do começo do lance (ou do foco).
   */
  janela: { ancora: 'impacto' | 'inicio'; de: number; ate: number }
  legenda: ChaveDaLegenda
  /** O nome da habilidade ou da arma, embaixo da legenda. */
  nome?: ChaveTexto
  /** A tela final entra nesta tomada, tantos ms depois do começo dela. */
  telaFinal?: number
}

// --- o que as peças vestem: tudo à vista, como quem já juntou óticoins -----------------------------------------------
const ARMADURA_DAS_BRANCAS = { ombros: 'placas', maos: 'manoplas', peito: 'brasao', calca: 'grevas', botas: 'ferro' }
const ARMADURA_DAS_PRETAS = { ombros: 'espinhos', maos: 'garras', calca: 'grevas', botas: 'ferro' }

const BRANCAS: Vestimenta = {
  p: { ...ARMADURA_DAS_BRANCAS, cabeca: 'palha', arma: 'katana' },
  r: { ...ARMADURA_DAS_BRANCAS, cabeca: 'elmo', arma: 'marreta' },
  n: { ...ARMADURA_DAS_BRANCAS, cabeca: 'elmo', arma: 'lanca', cavalo: 'armadura', sela: 'guerra', cabresto: 'guerra' },
  b: { ...ARMADURA_DAS_BRANCAS, cabeca: 'serpente', arma: 'foice' },
  q: { ...ARMADURA_DAS_BRANCAS, cabeca: 'lunar', ombros: 'espinhos', arma: 'lua' },
  k: { ...ARMADURA_DAS_BRANCAS, cabeca: 'elmo', arma: 'cetro' },
}
const PRETAS: Vestimenta = {
  p: { ...ARMADURA_DAS_PRETAS, cabeca: 'elmo', arma: 'espada' },
  r: { ...ARMADURA_DAS_PRETAS, cabeca: 'serpente', arma: 'machado' },
  n: { ...ARMADURA_DAS_PRETAS, cabeca: 'lunar', arma: 'lanca', cavalo: 'armadura', sela: 'guerra' },
  b: { ...ARMADURA_DAS_PRETAS, cabeca: 'palha', arma: 'cajado' },
  q: { ...ARMADURA_DAS_PRETAS, cabeca: 'lunar', arma: 'cristal' },
  k: { ...ARMADURA_DAS_PRETAS, cabeca: 'elmo', arma: 'cetro' },
}

/** As brancas com a habilidade `golpe` (ou a arma) na peça que ataca. */
function vestir(peca: string, extra: Record<string, string>): { w: Vestimenta; b: Vestimenta } {
  return { w: { ...BRANCAS, [peca]: { ...BRANCAS[peca], ...extra } }, b: PRETAS }
}

export const TOMADAS: Tomada[] = [
  {
    // o gancho: o cavalo descendo no relâmpago
    id: 'trovao',
    cena: { pgn: '1. Nc3 d5', lance: { de: 'c3', para: 'd5', habilidade: 'trovao' }, lado: -30, vestir: vestir('n', { golpe: 'trovao' }) },
    janela: { ancora: 'impacto', de: 2200, ate: 800 },
    legenda: 'gancho',
    nome: 'personalizacao.opcao.trovao',
  },
  {
    // o xadrez de verdade: o cavalo salta pra f3 com o tabuleiro inteiro à vista
    id: 'xadrez',
    cena: { pgn: '1. e4 e5', lance: { de: 'g1', para: 'f3' }, lado: -20, vestir: { w: BRANCAS, b: PRETAS } },
    janela: { ancora: 'inicio', de: 150, ate: 2350 },
    legenda: 'xadrez',
  },
  {
    // sem o nome embaixo: em inglês, o nome do Puxão é o de uma técnica de anime, e o vídeo não leva nome de outros.
    // A pancada vem uns 2,2 s depois do lance começar: a janela não passa do começo dele
    id: 'puxao',
    cena: { pgn: '1. e4 e5 2. Qh5 a6', lance: { de: 'h5', para: 'e5', habilidade: 'puxao' }, lado: -30, vestir: vestir('q', { golpe: 'puxao' }) },
    janela: { ancora: 'impacto', de: 2100, ate: 800 },
    legenda: 'habilidades',
  },
  {
    // a arma sozinha, sem habilidade: os cortes de vento da foice, na peça da casa vizinha (de mais longe, a câmera
    // abria tanto que os cortes mal apareciam)
    id: 'foice',
    cena: { pgn: '1. e4 e5 2. Bc4 d5', lance: { de: 'c4', para: 'd5', habilidade: 'normal' }, lado: -30, vestir: vestir('b', { arma: 'foice' }) },
    janela: { ancora: 'impacto', de: 2200, ate: 800 },
    legenda: 'armas',
    nome: 'personalizacao.opcao.foice',
  },
  {
    // o peão de katana chegando na peça e os cortes, de perto (a postura do iaido, antes, fica com a câmera de longe). O
    // Espiral ficava longe: a câmera inclui o alto do salto, e as peças saíam pequenas
    id: 'retalhamento',
    cena: { pgn: '1. e4 d5', lance: { de: 'e4', para: 'd5', habilidade: 'retalhamento' }, lado: -35, vestir: vestir('p', { golpe: 'retalhamento' }) },
    janela: { ancora: 'impacto', de: 1600, ate: 900 },
    legenda: 'anime',
    nome: 'personalizacao.opcao.retalhamento',
  },
  {
    // as peças vestidas de perto, comemorando, vistas de frente (a câmera do lado das pretas, no meio da fileira)
    id: 'equipamentos',
    cena: { pgn: '', fen: 'k7/8/8/8/2BQKN2/8/8/8 w - - 0 1', foco: { casa: 'd4', comemoram: ['d4', 'e4', 'c4', 'f4'] }, lado: 180, vestir: { w: BRANCAS, b: PRETAS } },
    janela: { ancora: 'inicio', de: 700, ate: 3300 },
    legenda: 'equipar',
  },
  {
    id: 'presenca',
    cena: { pgn: '1. e4 d5 2. Ke2 dxe4 3. Ke3 a6', lance: { de: 'e3', para: 'e4', habilidade: 'presenca' }, lado: 30, vestir: vestir('k', { golpe: 'presenca' }) },
    janela: { ancora: 'impacto', de: 2300, ate: 700 },
    legenda: 'amigos',
    nome: 'personalizacao.opcao.presenca',
  },
  {
    // o fim: a torre agarra as correntes, puxa quatro vezes, as colunas tombam em cima da peça, e a tela final entra por
    // cima da poeira (no Coliseu, as colunas caem 780 ms depois do último puxão, e os puxões começam uns 4 s antes). A
    // queda fica 1,2 s à vista antes da tela final, que dura uns 2,3 s
    id: 'coliseu',
    cena: { pgn: '1. a4 h5 2. a5 h4 3. a6 bxa6', lance: { de: 'a1', para: 'a6', habilidade: 'coliseu' }, lado: -60, vestir: vestir('r', { golpe: 'coliseu' }) },
    janela: { ancora: 'impacto', de: 4100, ate: 3500 },
    legenda: 'arena',
    nome: 'personalizacao.opcao.coliseu',
    telaFinal: 5300,
  },
]

// --- os textos do vídeo, nos três idiomas do jogo ---------------------------------------------------------------------
export type ChaveDaLegenda = 'gancho' | 'xadrez' | 'habilidades' | 'armas' | 'anime' | 'equipar' | 'amigos' | 'arena'
type TextosDoVideo = Record<ChaveDaLegenda | 'jogueGratis', string>

export const TEXTOS_DO_VIDEO: Record<Idioma, TextosDoVideo> = {
  'pt-BR': {
    gancho: 'E se cada captura no xadrez virasse uma luta?',
    xadrez: 'Xadrez de verdade, com as regras de sempre',
    habilidades: 'Cada peça tem habilidades especiais',
    armas: 'E armas com golpes próprios',
    anime: 'Lutas no estilo dos animes',
    equipar: 'Junte óticoins e equipe suas peças',
    amigos: 'Jogue contra a máquina ou desafie seus amigos',
    arena: 'Até o tabuleiro vira arena',
    jogueGratis: 'Jogue grátis',
  },
  en: {
    gancho: 'What if every capture in chess became a fight?',
    xadrez: 'Real chess, with the usual rules',
    habilidades: 'Every piece has special abilities',
    armas: 'And weapons with their own moves',
    anime: 'Anime-style fights',
    equipar: 'Collect óticoins and gear up your pieces',
    amigos: 'Play the computer or challenge your friends',
    arena: 'Even the board becomes an arena',
    jogueGratis: 'Play free',
  },
  es: {
    gancho: '¿Y si cada captura en el ajedrez fuera una pelea?',
    xadrez: 'Ajedrez de verdad, con las reglas de siempre',
    habilidades: 'Cada pieza tiene habilidades especiales',
    armas: 'Y armas con golpes propios',
    anime: 'Peleas al estilo anime',
    equipar: 'Junta óticoins y equipa tus piezas',
    amigos: 'Juega contra la máquina o reta a tus amigos',
    arena: 'Hasta el tablero se vuelve una arena',
    jogueGratis: 'Juega gratis',
  },
}

/** Os dois cortes: em pé (Reels, TikTok, Shorts) e deitado (YouTube, Google Play). */
export interface Formato {
  id: 'em-pe' | 'deitado'
  largura: number
  altura: number
}
export const FORMATOS: Record<Formato['id'], Formato> = {
  'em-pe': { id: 'em-pe', largura: 1080, altura: 1920 },
  deitado: { id: 'deitado', largura: 1920, altura: 1080 },
}

/** O mesmo formato em 720 (pro aparelho que não aguenta desenhar o 1080 a tempo). */
export const emSetecentos = (formato: Formato): Formato => ({ ...formato, largura: (formato.largura * 2) / 3, altura: (formato.altura * 2) / 3 })
