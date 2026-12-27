import * as THREE from 'three'
import { habilidadeDaPeca, habilidadesDoCatalogo, HABILIDADES, textoDoNome, textoDoQueFaz } from '../../conta/habilidades'
import { NA_LOJA } from '../../conta/personalizacao'
import { tocarSom, tocarUmPasso } from '../../som/sons'
import { existeTexto } from '../../textos/idiomas'
import { materiaisPorFaccao } from '../pecas/materiais'
import { clipesRPGComPrefixo, guardarEspadaRPG, imobilizar, mostrarEspadaRPG, novaSequenciaRPG, sequenciaRPGValida, tocarClipeRPGUmaVez } from '../pecas/modelosRPG'
import { emblemaDaHabilidade } from '../pecas/emblemas'
import { laminaDeEnergia } from '../pecas/equipamentos'
import { esconderArmaNova } from './arsenal'
import { depoisDoCongelamento, type SensacaoDaPartida } from '../sensacao/golpeQuePesa'
import { despedacar, rachadurasNoTabuleiro, rastroDeCorte, tremerTabuleiro } from './efeitosDasArmas'
import { massaDaPeca } from '../sensacao/realismo'
import { abrirCratera, afundarNaCratera } from './cratera'
import { anelDeImpacto, estouroDeRiscos, faisca, linhasDeVelocidade, rastroDeBrilho, redemoinhoDeAr, respingos } from './efeitosDeAnime'
import { oitoEncadeado } from './oitoEncadeado'
import { girarAKatana } from './iaido'
import { expansaoDivina } from './expansaoDivina'
import { espiralAbsoluto } from './espiralAbsoluto'
import { prisaoDeAreia } from './prisaoDeAreia'
import { eletrizar, trovaoDivino } from './trovaoDivino'
import { presencaDoRei } from './presencaDoRei'
import { coliseu as coliseuDaTorre, lascasDePedra, poeirinha } from './coliseu'
import { nocautear, sacudir } from './nocaute'
import { congelar } from '../sensacao/relogioDoJogo'
import { animarImpacto } from './golpes'
import { ondaDaMarretada, poeiraDaPancada } from './marreta'
import { puxaoDivino } from './puxaoDivino'
import { asDoVolei, descartarCorpoDoAs } from './asDoVolei'
import { palmaCelestial } from './palmaCelestial'
import { pecaSemEquipamento } from '../pecas/montarPeca'
import type { ArenaAberta } from '../cena/arenaDaHabilidade'

// A animação de cada habilidade especial na captura. O lance animado acha a habilidade de quem captura (equipada,
// comprada, com a arma certa na mão) e entrega aqui tudo o que a cena oferece; a habilidade chama `fim` quando a
// vítima já saiu do tabuleiro, e o atacante segue pra casa. O que cada uma é (peça, alcance, arma) fica em
// src/conta/habilidades.ts.

export interface CapturaComHabilidade {
  cena: THREE.Object3D
  atacante: THREE.Group
  vitima: THREE.Group
  corAtacante: 'w' | 'b'
  /** Onde a vítima estava no começo da captura. */
  posVitima: { x: number; z: number }
  /** A sequência de animação do atacante (o golpe para se outra começar). */
  senha: number
  /** Falso quando outro lance entrou no meio (novo jogo, outra partida): a habilidade larga tudo. */
  vigente: () => boolean
  /** A vítima saiu do tabuleiro: tira ela do mapa e leva o atacante até a casa. */
  fim: () => void
  comemorarAliadas: () => void
  /** O golpe acertou ("o golpe que pesa"): congela um instante, treme e solta as vozes; `fator` multiplica o peso da
   * captura, `tremer` falso quando a habilidade tem o tremor dela, `grunhido` falso quando quem ataca não grunhe (o
   * som da habilidade fala por ela). Devolve os ms do congelamento. */
  sentirImpacto: (fator?: number, tremer?: boolean, grunhido?: boolean) => number
  /** A câmera, o som e os efeitos de tela da partida (as linhas de foco, o quadro de impacto, o soco da câmera). */
  sensacao: SensacaoDaPartida
  /** A arena da habilidade, quando a luta é nela (`arena: true` no cadastro): o cenário da habilidade vai pra ela. */
  arena?: ArenaAberta
}

// --- o padrão de anime de toda habilidade (pedido do usuário: seguir um padrão) ---------------------------------------
// 1. o começo: o brilho de anime ("tiin") num ponto de quem ataca (os olhos, a palma, a lâmina);
// 2. o impulso, quando o golpe sai: o estalo, as linhas de foco e a câmera fechando um pouco;
// 3. o golpe que decide: o quadro de impacto (a tela em negativo), as linhas de foco, a faísca e a câmera abrindo.
// No meio, cada habilidade tem o que é dela; os efeitos ficam em efeitosDeAnime.ts e na SensacaoDaPartida.

const corDoBrilho = (c: CapturaComHabilidade) => materiaisPorFaccao[c.corAtacante].brilho.color

/** 1. O brilho de anime no começo. */
function brilhoDeAnime(c: CapturaComHabilidade, ponto: THREE.Vector3, tamanho = 0.32) {
  tocarSom('anime:brilho')
  faisca(c.cena, ponto, corDoBrilho(c), tamanho * c.atacante.scale.x, 300)
}

/** 2. O impulso: o golpe saindo. */
function impulsoDeAnime(c: CapturaComHabilidade, ponto: THREE.Vector3, tom = 1) {
  tocarSom('anime:estala', 0, tom)
  c.sensacao.linhasDeFoco(ponto, 220)
  c.sensacao.socoNaCamera(-4, 300)
}

/** 3. O golpe que decide. */
function impactoDeAnime(c: CapturaComHabilidade, ponto: THREE.Vector3) {
  // a vítima foi derrotada: daqui em diante só a habilidade mexe nela (o clipe de respirar para)
  imobilizar(c.vitima)
  c.sensacao.quadroDeImpacto(90)
  c.sensacao.linhasDeFoco(ponto, 320)
  c.sensacao.socoNaCamera(5, 420)
  faisca(c.cena, ponto, 0xffffff, 0.7 * c.vitima.scale.x, 260)
}

/** O meio do corpo de uma peça (no tamanho dela). */
const meioDo = (peca: THREE.Object3D, altura = 0.45) => peca.position.clone().add(new THREE.Vector3(0, altura * peca.scale.y, 0))

/** O retalhamento (peão, com ou sem arma): o brilho na lâmina e um instante parado, uma série de cortes rápidos (cada um
 * com o rastro e a faísca) e, com a lâmina já guardada, o golpe que decide: a peça se desfaz em pedaços. Com a katana, a
 * espada ou as kunais na mão, corta com elas; sem nenhuma, aparece na mão uma lâmina de energia, na cor da facção, que
 * some no fim (pedido do usuário, 30/11: a habilidade deixou de ser da katana). Com a katana, o lance começa pelo iaido
 * (combate/iaido.ts, que já fez o brilho na lâmina) e, depois do golpe que decide, ele gira a katana duas vezes na mão
 * antes de guardar; o lance segue quando ela está guardada e a peça já se desfez. */
function retalhar(c: CapturaComHabilidade) {
  const cortes = 4
  let feitos = 0
  const corDoCorte = corDoBrilho(c)
  const comLamina = ['katana', 'espada', 'kunai', 'ceifadora'].includes(String(c.atacante.userData.arma ?? 'nenhuma'))
  const energia = comLamina ? null : laminaDeEnergia(c.atacante, corDoCorte)
  // a arma do arsenal na mão (o mangual, o arco) dá lugar à lâmina de energia e volta no fim dos cortes
  const devolverArma = energia ? esconderArmaNova(c.atacante) : null
  const apagarEnergia = () => {
    devolverArma?.()
    if (!energia) return
    energia.removeFromParent()
    energia.geometry.dispose()
    ;(energia.material as THREE.Material).dispose()
  }
  const proximo = () => {
    if (!c.vigente() || !sequenciaRPGValida(c.atacante, c.senha)) {
      apagarEnergia()
      return
    }
    if (feitos === cortes) {
      apagarEnergia()
      tocarSom('retalho:pedacos')
      impactoDeAnime(c, meioDo(c.vitima))
      const ms = c.sentirImpacto(1, true)
      // o lance segue com a peça desfeita e a katana guardada (a guarda que não terminar não segura o lance)
      let falta = 2
      const seguir = () => {
        falta--
        if (falta === 0 && c.vigente()) c.fim()
      }
      depoisDoCongelamento(ms, () => {
        if (!c.vigente()) return
        despedacar(c.cena, c.vitima, seguir)
      })
      c.comemorarAliadas()
      let guardou = false
      const guardada = () => {
        if (guardou) return
        guardou = true
        seguir()
      }
      const guardar = () => {
        guardarEspadaRPG(c.atacante, c.senha, guardada)
        window.setTimeout(guardada, 1800)
      }
      if (!girarAKatana(c.atacante, c.cena, corDoCorte, c.vigente, guardar)) guardar()
      return
    }
    feitos++
    if (feitos === 1) impulsoDeAnime(c, meioDo(c.vitima))
    const golpes = clipesRPGComPrefixo(c.atacante, 'Attack')
    const tocou = golpes.length > 0 && tocarClipeRPGUmaVez(c.atacante, golpes[(feitos - 1) % golpes.length], { entrada: 0.06, voltarAoParado: false, velocidade: 2.3, aoTerminar: proximo })
    window.setTimeout(() => {
      if (!c.vigente()) return
      tocarSom('retalho:corte')
      rastroDeCorte(c.cena, c.vitima, corDoCorte)
      // a reação a cada corte: recua e cambaleia, um corte pra cada lado
      const rumo = Math.atan2(c.posVitima.x - c.atacante.position.x, c.posVitima.z - c.atacante.position.z) + (feitos % 2 === 0 ? 0.6 : -0.6)
      sacudir(c.vitima, { x: Math.sin(rumo), z: Math.cos(rumo) }, 0.9)
      // o ar do corte: a meia-lua no plano da lâmina, um corte pra cada lado, cada um mais forte
      const frente = new THREE.Vector3(c.posVitima.x - c.atacante.position.x, 0, c.posVitima.z - c.atacante.position.z).normalize()
      redemoinhoDeAr(c.cena, meioDo(c.vitima, 0.4 + 0.08 * feitos), 0.3 * c.vitima.scale.x, feitos, feitos % 2 === 0 ? 1 : -1, Math.min(1, 0.45 + 0.15 * feitos), corDoCorte, 300, frente)
      faisca(c.cena, meioDo(c.vitima, 0.35 + 0.1 * feitos), corDoCorte, 0.35 * c.vitima.scale.x, 160)
    }, 170)
    if (!tocou) window.setTimeout(proximo, 300)
  }
  // o brilho na mão da lâmina e o instante parado antes de o primeiro corte sair (com a katana, o iaido já brilhou)
  if (!c.atacante.userData.iaidoFeito) {
    const mao = c.atacante.getObjectByName('mixamorigRightHand') ?? c.atacante.getObjectByName('mixamorig:RightHand')
    brilhoDeAnime(c, mao ? mao.getWorldPosition(new THREE.Vector3()) : meioDo(c.atacante, 0.62))
  }
  delete c.atacante.userData.iaidoFeito
  window.setTimeout(proximo, 220)
}

/** O Puxão Divino (rainha), na mecânica do anime: a base de luta, o brilho e o impulso da mão; a peça vem voando até a
 * cabeça travar na mão, gira na hélice, para no alto e é batida no chão de costas. O chão racha e cede numa cratera do
 * tamanho do peso dela, e a peça, achatada deitada de peito pra cima, afunda até sumir (ver puxaoDivino.ts,
 * cratera.ts e efeitosDeAnime.ts). */
function puxar(c: CapturaComHabilidade) {
  novaSequenciaRPG(c.vitima)
  mostrarEspadaRPG(c.vitima, false)
  tocarSom('puxao:chama')
  const cor = corDoBrilho(c)
  const tamanho = c.atacante.scale.x
  puxaoDivino(c.atacante, c.vitima, c.cena, cor, c.vigente, {
    aoBrilhar: (mao) => brilhoDeAnime(c, mao),
    aoEmpurrar: (mao) => impulsoDeAnime(c, mao),
    aoPuxar: () => tocarSom('puxao:arrasta'),
    aoAgarrar: (mao) => {
      tocarSom('puxao:agarra')
      faisca(c.cena, mao, cor, 0.6 * tamanho)
    },
    aoGirar: () => tocarSom('puxao:gira'),
    // o ar empurrado pelo corpo na hélice: no plano dela, girando junto
    aoVento: (centro, eixo, raio, forca) => redemoinhoDeAr(c.cena, centro, raio, 0, 1, forca, cor, 360, eixo),
    aoBaixar: () => tocarSom('anime:estala', 0, 0.75),
    aoEsmagar: ({ meio, rumo, comprimento, meiaGrossura }) => {
      // a pancada pesa o que a peça pesa: rachaduras, tremor e cratera crescem com a massa dela
      const massa = massaDaPeca(c.vitima.userData.tipo)
      // o som que manda é o do Puxão (pedido do usuário): a pancada é dele, e a vítima geme uma vez só (o gemido sai do
      // sentirImpacto; sem o esmagado e sem o grunhido da rainha, que pareciam a vítima de novo)
      tocarSom('puxao:esmaga')
      impactoDeAnime(c, meio)
      animarImpacto(c.cena, meio.x, meio.z)
      ondaDaMarretada(c.cena, meio.x, meio.z, cor)
      // rentes ao tampo: no buraco aparece o fundo da cratera, não as rachaduras por cima dele
      rachadurasNoTabuleiro(c.cena, meio.x, meio.z, 1.1 + 0.09 * massa, 2200, 0.001)
      poeiraDaPancada(c.cena, meio.x, meio.z)
      tremerTabuleiro(c.cena, 0.1 + 0.013 * massa)
      const ms = c.sentirImpacto(1, false, false)
      depoisDoCongelamento(ms, () => {
        if (!c.vigente()) return
        // o chão cede, a peça achata deitada e afunda; o lance segue quando o chão já voltou (a rainha anda por cima)
        const cratera = abrirCratera(c.cena, c.vitima, meio, rumo, comprimento, massa)
        afundarNaCratera(c.vitima, cratera, meio, meiaGrossura, () => {
          window.setTimeout(() => cratera.fechar(() => c.vigente() && c.fim()), 220)
        })
      })
      c.comemorarAliadas()
    },
  })
}

/** O Oito Encadeado (peão, com os punhos): o brilho nos olhos na guarda, o oito com o rastro de luz e os ganchos (cada um
 * mais agudo, com faísca e um tranco curto), a parada brusca, a carga e o gancho final, que arremessa a vítima pela
 * força (ver oitoEncadeado.ts e nocaute.ts). */
function dempsey(c: CapturaComHabilidade) {
  const cor = corDoBrilho(c)
  const tamanho = c.atacante.scale.x
  const tipoVitima = String(c.vitima.userData.tipo ?? 'p')
  oitoEncadeado(c.atacante, c.vitima, c.vigente, {
    aoEntrar: (olhos) => brilhoDeAnime(c, olhos, 0.28),
    aoBalancar: (peito, lado, forca) => {
      tocarSom('dempsey:balanco')
      // o ar do oito: a meia-lua deitada no peito, pro lado do balanço
      redemoinhoDeAr(c.cena, peito, 0.2 * tamanho, 0, lado, forca, cor, 320)
    },
    // o rastro do oito: a cor da facção forte e mais demorado, pra ficar o desenho do ∞ no ar
    aoRolar: (cabeca) => rastroDeBrilho(c.cena, cabeca, cor, 0.3 * tamanho, 380),
    // o aquecimento acabou: o estalo e as linhas de foco marcam o começo dos ganchos
    aoComecarOsGanchos: (queixo) => impulsoDeAnime(c, queixo),
    aoGancho: (numero, queixo, direcao) => {
      tocarSom('dempsey:gancho', 0, 1 + 0.05 * numero)
      if (numero % 2 === 1) tocarSom(`dor:${tipoVitima}`, 0.03)
      // o impacto na cabeça: a faísca, o anel abrindo, o estouro de riscos e os respingos voando pra onde a cabeça vai
      const tamanhoDaVitima = c.vitima.scale.x
      faisca(c.cena, queixo, 0xffffff, 0.36 * tamanhoDaVitima, 170)
      anelDeImpacto(c.cena, queixo, direcao, cor, 0.2 * tamanhoDaVitima)
      estouroDeRiscos(c.cena, queixo, 7, 0.12 * tamanhoDaVitima, cor)
      respingos(c.cena, queixo, direcao, 0.008 * tamanhoDaVitima)
      // o ar do gancho: o punho passando em arco, pro lado do golpe, cada um mais forte
      redemoinhoDeAr(c.cena, queixo, 0.14 * tamanhoDaVitima, 0, numero % 2 === 0 ? 1 : -1, Math.min(1, 0.55 + 0.08 * numero), cor, 260)
      c.sensacao.socoNaCamera(-1.2, 160)
      congelar(26 + 4 * numero)
    },
    aoParar: (queixo) => impulsoDeAnime(c, queixo, 0.8),
    aoCarregar: (punho) => brilhoDeAnime(c, punho, 0.45),
    aoGolpeFinal: (queixo, direcao) => {
      tocarSom('dempsey:final')
      impactoDeAnime(c, queixo)
      const praOndeVai = new THREE.Vector3(direcao.x, 0.35, direcao.z).normalize()
      anelDeImpacto(c.cena, queixo, praOndeVai, cor, 0.42 * c.vitima.scale.x, 300)
      estouroDeRiscos(c.cena, queixo, 12, 0.2 * c.vitima.scale.x, cor, 240)
      respingos(c.cena, queixo, praOndeVai, 0.011 * c.vitima.scale.x, 520)
      c.sentirImpacto(1.3, true)
      c.sensacao.acompanharVoo(nocautear(
        c.cena,
        c.vitima,
        { direcao, forca: 2.2, massaDeQuemBate: massaDaPeca(c.atacante.userData.tipo), massaDaVitima: massaDaPeca(tipoVitima), altura: 0.65 },
        c.vitima.parent?.children ?? [],
        c.vigente,
        {
          aoPousar: (onde, massa) => {
            tocarSom(`queda:${tipoVitima}`)
            animarImpacto(c.cena, onde.x, onde.z)
            tremerTabuleiro(c.cena, 0.015 + 0.006 * massa, 220)
          },
          aoTerminar: c.fim,
        },
      ))
      c.comemorarAliadas()
    },
  })
}

/** A Expansão Divina (rainha, com as mãos; a ideia e o símbolo são do usuário): ela vai até a peça e, as duas no
 * mesmo lugar, recolhe as palmas e carrega a bolha de vento, que nasce entre elas e cresce até cobrir o corpo inteiro
 * dela, uma barreira que nada atravessa (o brilho, o ar sugado, as correntes de vento, a vítima empurrada pela parede);
 * as palmas saem de uma vez e a bolha se expande como uma onda (o impulso, a onda no chão e a poeira em volta da
 * rainha); a parede passa pela vítima (o golpe que decide) e ela voa alto, por cima de tudo, pra fora do tabuleiro (ver
 * expansaoDivina.ts e nocaute.ts). */
function empurrar(c: CapturaComHabilidade) {
  const cor = corDoBrilho(c)
  const tipoVitima = String(c.vitima.userData.tipo ?? 'p')
  novaSequenciaRPG(c.vitima)
  mostrarEspadaRPG(c.vitima, false)
  expansaoDivina(c.atacante, c.vitima, c.cena, cor, c.vigente, {
    aoBrilhar: (palmas) => brilhoDeAnime(c, palmas, 0.4),
    aoCarregar: () => tocarSom('empurrao:carrega'),
    aoEmpurrar: (palmas, centro) => {
      tocarSom('empurrao:solta')
      impulsoDeAnime(c, palmas)
      // a onda saindo da rainha pra todo lado: no chão e na poeira em volta dela
      ondaDaMarretada(c.cena, centro.x, centro.z, cor)
      poeiraDaPancada(c.cena, centro.x, centro.z)
      // o ar empurrado pela barreira: meias-luas abrindo em volta da rainha, rente ao chão e no meio do corpo, girando
      // pros dois lados
      const alto = c.atacante.scale.x
      for (const [altura, lado] of [[0.06, 1], [0.35, -1], [0.65, 1]] as const) redemoinhoDeAr(c.cena, new THREE.Vector3(centro.x, altura * alto, centro.z), 0.35 * alto, altura * 4, lado, 1, cor, 520)
      tremerTabuleiro(c.cena, 0.05, 260)
    },
    aoEstourar: (ponto) => {
      tocarSom('empurrao:estouro')
      impactoDeAnime(c, ponto)
      const direcao = { x: c.posVitima.x - c.atacante.position.x, z: c.posVitima.z - c.atacante.position.z }
      const praOndeVai = new THREE.Vector3(direcao.x, 0, direcao.z).normalize().setY(0.45).normalize()
      const tamanho = c.vitima.scale.x
      anelDeImpacto(c.cena, ponto, praOndeVai, cor, 0.5 * tamanho, 320)
      estouroDeRiscos(c.cena, ponto, 14, 0.24 * tamanho, cor, 260)
      c.sentirImpacto(1.2, false)
      c.sensacao.acompanharVoo(nocautear(
        c.cena,
        c.vitima,
        { direcao, forca: 2.5, massaDeQuemBate: massaDaPeca('q'), massaDaVitima: massaDaPeca(tipoVitima), altura: 0.5, foraDoTabuleiro: true },
        [],
        c.vigente,
        {
          aoPousar: (onde, massa) => {
            tocarSom(`queda:${tipoVitima}`)
            animarImpacto(c.cena, onde.x, onde.z)
            tremerTabuleiro(c.cena, 0.01 + 0.004 * massa, 200)
          },
          aoTerminar: c.fim,
        },
      ))
      c.comemorarAliadas()
    },
  })
}

/** O Espiral Absoluto (peão, com ou sem arma; a ideia, a descrição e o vídeo de referência são do usuário): o pé acende,
 * o chute pra cima no queixo joga a vítima bem alto, o peão sobe atrás dela com um rastro de luz e a abraça pelas
 * costas; lá no alto os dois viram de cabeça pra baixo e as fitas de luz enrolam a vítima; caem como uma broca num
 * caminho em espiral e, perto do chão, o peão solta, dá um mortal e cai meio agachado, enquanto a vítima bate de cabeça,
 * fica fincada, tomba de costas e o chão cede numa cratera (ver espiralAbsoluto.ts e cratera.ts). */
function espiral(c: CapturaComHabilidade) {
  const cor = corDoBrilho(c)
  const tamanho = c.vitima.scale.x
  const tipoVitima = String(c.vitima.userData.tipo ?? 'p')
  const massa = massaDaPeca(tipoVitima)
  espiralAbsoluto(c.atacante, c.vitima, c.cena, cor, c.vigente, {
    aoBrilhar: (pe) => brilhoDeAnime(c, pe, 0.3),
    aoChutar: (queixo, direcao) => {
      tocarSom('espiral:chute')
      tocarSom(`dor:${tipoVitima}`, 0.04)
      impulsoDeAnime(c, queixo)
      faisca(c.cena, queixo, 0xffffff, 0.4 * tamanho, 180)
      anelDeImpacto(c.cena, queixo, direcao, cor, 0.3 * tamanho, 260)
      estouroDeRiscos(c.cena, queixo, 9, 0.16 * tamanho, cor, 220)
      respingos(c.cena, queixo, direcao, 0.009 * tamanho)
      congelar(45)
    },
    aoSaltar: (pes) => {
      tocarSom('espiral:salta')
      poeiraDaPancada(c.cena, pes.x, pes.z)
    },
    // o peão subindo: o rastro de luz (a mudança pedida: no vídeo ele só aparece atrás)
    aoRastroDoSalto: (ponto) => rastroDeBrilho(c.cena, ponto, cor, 0.22 * c.atacante.scale.x, 300),
    aoAgarrar: (ponto) => {
      tocarSom('espiral:agarra')
      faisca(c.cena, ponto, cor, 0.45 * c.atacante.scale.x, 200)
    },
    aoEnrolar: (ponto) => {
      tocarSom('espiral:enrola')
      faisca(c.cena, ponto, cor, 0.35 * tamanho, 260)
    },
    aoComecarAEspiral: (ponto) => impulsoDeAnime(c, ponto, 0.85),
    aoGirar: (volta) => tocarSom('espiral:gira', 0, 1 + 0.04 * volta),
    // o ar empurrado pela broca: a meia-lua de vento e, no giro rápido, o risco do vento passando
    aoVento: (centro, raio, giro, sentido, forca) => {
      redemoinhoDeAr(c.cena, centro, raio, giro, sentido, forca, cor)
      if (forca > 0.5) linhasDeVelocidade(c.cena, centro, new THREE.Vector3(Math.cos(giro), 0, -Math.sin(giro)).multiplyScalar(sentido * 6 * forca), raio * 1.4, cor, 1)
    },
    // o rastro da espiral: a cor da facção, demorado, pra ficar o desenho do caminho no ar
    aoRastro: (ponto) => rastroDeBrilho(c.cena, ponto, cor, 0.26 * tamanho, 420),
    aoSoltar: () => tocarSom('anime:estala', 0, 0.75),
    // a cabeça bate no chão: o golpe que decide, com o peso da peça
    aoColidir: (ponto) => {
      tocarSom('espiral:colide')
      impactoDeAnime(c, ponto.clone().setY(0.1))
      animarImpacto(c.cena, ponto.x, ponto.z)
      ondaDaMarretada(c.cena, ponto.x, ponto.z, cor)
      rachadurasNoTabuleiro(c.cena, ponto.x, ponto.z, 1.1 + 0.09 * massa, 2200, 0.001)
      poeiraDaPancada(c.cena, ponto.x, ponto.z)
      tremerTabuleiro(c.cena, 0.1 + 0.013 * massa)
      c.sentirImpacto(1.3, false)
      c.comemorarAliadas()
    },
    // tombou de costas: o chão cede numa cratera do tamanho do peso dela, como no Puxão
    aoDeitar: ({ meio, rumo, comprimento, meiaGrossura }) => {
      if (!c.vigente()) return
      const cratera = abrirCratera(c.cena, c.vitima, meio, rumo, comprimento, massa)
      afundarNaCratera(c.vitima, cratera, meio, meiaGrossura, () => {
        window.setTimeout(() => cratera.fechar(() => c.vigente() && c.fim()), 220)
      })
    },
    aoPousar: (onde) => {
      tocarSom('espiral:pouso')
      poeiraDaPancada(c.cena, onde.x, onde.z)
    },
  })
}

/** A Prisão de Areia (bispo, com ou sem arma; a ideia e a descrição são do usuário, 29/11, num desenho nosso): a palma
 * acende, a areia sai do chão em espiral e forma um cristal em volta da peça, que sobe um pouco com ela dentro; o
 * bispo fecha a mão, o cristal compacta esmagando a peça e a areia estoura e cai no tabuleiro (ver prisaoDeAreia.ts). */
function caixao(c: CapturaComHabilidade) {
  novaSequenciaRPG(c.vitima)
  mostrarEspadaRPG(c.vitima, false)
  const cor = corDoBrilho(c)
  const tamanho = c.vitima.scale.x
  const AREIA = 0xe2c27e
  prisaoDeAreia(c.atacante, c.vitima, c.cena, cor, c.vigente, {
    aoBrilhar: (palma) => brilhoDeAnime(c, palma, 0.34),
    aoJuntar: (meio) => {
      tocarSom('caixao:junta')
      tocarSom(`dor:${String(c.vitima.userData.tipo ?? 'p')}`, 0.5)
      impulsoDeAnime(c, meio)
    },
    // o ar da areia girando em volta da peça
    aoRedemoinho: (centro, raio, giro, forca) => redemoinhoDeAr(c.cena, centro, raio, giro, 1, forca, AREIA, 420),
    aoSubir: () => tocarSom('caixao:sobe'),
    aoApertar: (palma) => {
      tocarSom('caixao:aperta')
      faisca(c.cena, palma, cor, 0.4 * c.atacante.scale.x, 200)
    },
    // o aperto: a areia compacta esmagando a peça (o golpe que decide)
    aoEsmagar: (meio) => {
      tocarSom('caixao:esmaga')
      impactoDeAnime(c, meio)
      estouroDeRiscos(c.cena, meio, 14, 0.22 * tamanho, AREIA, 260)
      anelDeImpacto(c.cena, meio, new THREE.Vector3(0, 1, 0), AREIA, 0.5 * tamanho, 320)
      tremerTabuleiro(c.cena, 0.06, 300)
      c.sentirImpacto(1.2, false)
      c.comemorarAliadas()
    },
    aoDesfazer: (onde) => {
      tocarSom('caixao:desfaz')
      poeiraDaPancada(c.cena, onde.x, onde.z)
    },
    aoTerminar: () => {
      if (c.vigente()) c.fim()
    },
  })
}

/** O Trovão Divino (cavalo, com ou sem arma; a ideia e a descrição são do usuário, 30/11): o cavaleiro ergue o braço, um
 * relâmpago leva o cavalo aos céus, uma nuvem escura se forma em cima da peça (que olha pra cima) e, uns segundos depois,
 * os dois descem num relâmpago com a pata dianteira direita no peito dela, esmagando-a no chão. A eletricidade fica em volta deles por
 * um tempo (ver trovaoDivino.ts). */
function trovao(c: CapturaComHabilidade) {
  novaSequenciaRPG(c.vitima)
  mostrarEspadaRPG(c.vitima, false)
  const cor = corDoBrilho(c)
  const tamanho = c.vitima.scale.x
  const tipoVitima = String(c.vitima.userData.tipo ?? 'p')
  const massa = massaDaPeca(tipoVitima)
  const RAIO = 0xdcecff
  trovaoDivino(c.atacante, c.vitima, c.cena, cor, c.vigente, {
    aoBrilhar: (mao) => {
      brilhoDeAnime(c, mao, 0.34)
      tocarSom('trovao:invoca')
    },
    // o relâmpago do céu e o cavalo disparando pra cima
    aoSubir: (onde) => {
      tocarSom('trovao:sobe')
      impulsoDeAnime(c, onde)
      faisca(c.cena, onde, RAIO, 0.6 * c.atacante.scale.x, 220)
      anelDeImpacto(c.cena, onde.clone().setY(0.06), new THREE.Vector3(0, 1, 0), cor, 0.55 * c.atacante.scale.x, 300)
      poeiraDaPancada(c.cena, onde.x, onde.z)
    },
    aoRastro: (ponto, velocidade) => {
      rastroDeBrilho(c.cena, ponto, cor, 0.3 * c.atacante.scale.x, 260)
      linhasDeVelocidade(c.cena, ponto, velocidade, 0.32 * c.atacante.scale.x, RAIO, 2)
    },
    aoNuvem: () => {
      tocarSom('trovao:nuvem')
      // a peça vê a nuvem e geme de medo
      tocarSom(`dor:${tipoVitima}`, 0.5)
    },
    aoVento: (centro, raio, giro, forca) => redemoinhoDeAr(c.cena, centro, raio, giro, 1, forca, 0x9aa4c0, 420),
    aoPiscar: () => tocarSom('trovao:estala', 0, 0.75 + Math.random() * 0.3),
    aoDescer: (ponto) => {
      tocarSom('trovao:desce')
      impulsoDeAnime(c, ponto, 1.15)
    },
    // a pata direita no peito, dentro do relâmpago: o golpe que decide
    aoAcertar: (peito, chao) => {
      tocarSom('trovao:esmaga')
      tocarSom(`dor:${tipoVitima}`, 0.03)
      impactoDeAnime(c, peito)
      estouroDeRiscos(c.cena, peito, 16, 0.3 * tamanho, RAIO, 260)
      anelDeImpacto(c.cena, chao.clone().setY(0.06), new THREE.Vector3(0, 1, 0), cor, 0.75 * tamanho, 380)
      animarImpacto(c.cena, chao.x, chao.z)
      ondaDaMarretada(c.cena, chao.x, chao.z, cor)
      rachadurasNoTabuleiro(c.cena, chao.x, chao.z, 1.3 + 0.09 * massa, 2600, 0.001)
      poeiraDaPancada(c.cena, chao.x, chao.z)
      tremerTabuleiro(c.cena, 0.11 + 0.012 * massa)
      c.sentirImpacto(1.4, false)
      c.comemorarAliadas()
      // a eletricidade que fica em volta do cavalo e do cavaleiro
      eletrizar(c.cena, c.atacante, cor, {
        aoEstalar: (ponto) => {
          tocarSom('trovao:estala', 0, 0.85 + Math.random() * 0.35)
          faisca(c.cena, ponto, RAIO, 0.12 * c.atacante.scale.x, 120)
        },
      })
    },
    aoPousar: (onde) => {
      tocarSom('pouso:n')
      poeiraDaPancada(c.cena, onde.x, onde.z)
    },
    aoTerminar: () => {
      if (c.vigente()) c.fim()
    },
  })
}

/** A Presença do Rei (rei, com ou sem o cetro; a ideia e a descrição são do usuário, 1/12): a mão estendida, a gravidade
 * crescendo no lugar da peça, que se curva pro rei, tenta reagir e não aguenta, se ajoelha até a cabeça no chão; e a
 * gravidade aumenta de uma vez e a esmaga (ver presencaDoRei.ts). */
function presenca(c: CapturaComHabilidade) {
  novaSequenciaRPG(c.vitima)
  mostrarEspadaRPG(c.vitima, false)
  const cor = corDoBrilho(c)
  const tamanho = c.vitima.scale.x
  const tipoVitima = String(c.vitima.userData.tipo ?? 'p')
  const massa = massaDaPeca(tipoVitima)
  presencaDoRei(c.atacante, c.vitima, c.cena, cor, c.vigente, {
    aoBrilhar: (mao) => brilhoDeAnime(c, mao, 0.32),
    aoPesar: (centro) => {
      tocarSom('presenca:pesa')
      impulsoDeAnime(c, centro, 0.8)
    },
    aoReagir: (numero) => {
      tocarSom('presenca:range', 0, 1 - 0.06 * numero)
      tocarSom(`dor:${tipoVitima}`, 0.05)
    },
    aoAjoelhar: (onde) => {
      tocarSom(`queda:${tipoVitima}`)
      poeiraDaPancada(c.cena, onde.x, onde.z)
      rachadurasNoTabuleiro(c.cena, onde.x, onde.z, 0.6, 1800, 0.001)
      tremerTabuleiro(c.cena, 0.04, 220)
    },
    aoVento: (centro, raio, giro, forca) => redemoinhoDeAr(c.cena, centro, raio, giro, -1, forca, cor, 420),
    // a gravidade aumenta de uma vez: o golpe que decide
    aoEsmagar: (peito, chao) => {
      tocarSom('presenca:esmaga')
      impactoDeAnime(c, peito)
      anelDeImpacto(c.cena, chao.clone().setY(0.05), new THREE.Vector3(0, 1, 0), cor, 0.8 * tamanho, 380)
      estouroDeRiscos(c.cena, peito, 14, 0.26 * tamanho, cor, 240)
      animarImpacto(c.cena, chao.x, chao.z)
      ondaDaMarretada(c.cena, chao.x, chao.z, cor)
      rachadurasNoTabuleiro(c.cena, chao.x, chao.z, 1.4 + 0.09 * massa, 2600, 0.001)
      poeiraDaPancada(c.cena, chao.x, chao.z)
      tremerTabuleiro(c.cena, 0.12 + 0.012 * massa)
      c.sentirImpacto(1.4, false)
      c.comemorarAliadas()
    },
    aoTerminar: () => {
      if (c.vigente()) c.fim()
    },
  })
}

/** O Coliseu (torre, com a arma dela ou, sem nenhuma, uma marreta; a ideia, a descrição, o desenho e o preço são do
 * usuário, 9/12), no próprio tabuleiro (10/12): a torre corre sacando o martelo enquanto a muralha e duas colunas antigas
 * sobem do chão, num pulo acerta o peito da peça e a joga longe, entre as colunas, e arranca do chão as correntes delas e
 * puxa até tombarem em cima da peça (ver coliseu.ts). */
function coliseu(c: CapturaComHabilidade) {
  const cor = corDoBrilho(c)
  const tamanho = c.vitima.scale.x
  const daTorre = c.atacante.scale.x
  const tipoVitima = String(c.vitima.userData.tipo ?? 'p')
  const massa = massaDaPeca(tipoVitima)
  const POEIRA = 0xcdbf9f
  const PEDRA = 0xd6d0c4
  let arrancando = false
  coliseuDaTorre(c.atacante, c.vitima, c.cena, c.corAtacante, c.vigente, {
    aoBrilhar: (olhos) => brilhoDeAnime(c, olhos, 0.3),
    aoSurgirOMartelo: (onde) => {
      tocarSom('marreta:saca')
      faisca(c.cena, onde, cor, 0.34 * daTorre, 260)
    },
    aoSacar: () => tocarSom('marreta:saca'),
    aoPisar: () => tocarUmPasso('r', true),
    // o pulo com o impulso da corrida: o golpe saindo
    aoSaltar: (pes) => {
      tocarSom('coliseu:salta')
      tocarSom('voz:r', 0.03)
      impulsoDeAnime(c, pes.clone().setY(0.4 * daTorre))
      poeiraDaPancada(c.cena, pes.x, pes.z)
      anelDeImpacto(c.cena, pes.clone().setY(0.05), new THREE.Vector3(0, 1, 0), cor, 0.4 * daTorre, 260)
    },
    // o ar do martelo vindo por baixo, no plano do balanço
    aoBalancar: (ponto, eixo, forca) => {
      if (forca < 0.6) tocarSom('coliseu:balanca')
      redemoinhoDeAr(c.cena, ponto, 0.32 * daTorre, Math.random() * Math.PI, 1, forca, cor, 240, eixo)
    },
    // o martelo no peito: a peça sai voando
    aoAcertar: (peito, rumo) => {
      tocarSom('coliseu:acerta')
      tocarSom(`dor:${tipoVitima}`, 0.02)
      congelar(70)
      c.sensacao.linhasDeFoco(peito, 260)
      c.sensacao.socoNaCamera(3, 320)
      faisca(c.cena, peito, 0xffffff, 0.55 * tamanho, 220)
      estouroDeRiscos(c.cena, peito, 12, 0.24 * tamanho, cor, 220)
      anelDeImpacto(c.cena, peito, rumo, cor, 0.5 * tamanho, 280)
      tremerTabuleiro(c.cena, 0.05, 260)
    },
    aoVoo: (voo) => c.sensacao.acompanharVoo(voo),
    aoRastro: (ponto, velocidade) => linhasDeVelocidade(c.cena, ponto, velocidade, 0.3 * tamanho, 0xffffff, 1),
    // a muralha subindo da mesa em volta do tabuleiro: o chão treme o tempo todo
    aoErguerAMuralha: () => {
      tocarSom('coliseu:muralha')
      tremerTabuleiro(c.cena, 0.03, 1400)
    },
    // as outras peças saem do coliseu afundando nas casas, e voltam do chão no fim
    aoTirarUmaPeca: (onde) => poeirinha(c.cena, onde, POEIRA),
    aoVoltarUmaPeca: (onde) => poeirinha(c.cena, onde, POEIRA),
    // a torre pousa batendo o martelo no chão
    aoPousarATorre: (onde) => {
      tocarSom('coliseu:pousa')
      poeiraDaPancada(c.cena, onde.x, onde.z)
      ondaDaMarretada(c.cena, onde.x, onde.z, cor)
      rachadurasNoTabuleiro(c.cena, onde.x, onde.z, 0.9, 2600)
      tremerTabuleiro(c.cena, 0.06, 300)
      c.sensacao.socoNaCamera(2, 260)
    },
    aoPousarAVitima: (onde) => {
      tocarSom(`queda:${tipoVitima}`)
      tocarSom(`dor:${tipoVitima}`, 0.12)
      poeiraDaPancada(c.cena, onde.x, onde.z)
      tremerTabuleiro(c.cena, 0.03 + 0.004 * massa, 220)
    },
    aoGuardar: () => tocarSom('marreta:guarda'),
    aoSumirOMartelo: (onde) => faisca(c.cena, onde, cor, 0.3 * daTorre, 240),
    // as colunas subindo do chão dos dois lados da peça
    aoErguerColunas: (bases) => {
      tocarSom('coliseu:ergue')
      for (const base of bases) {
        poeiraDaPancada(c.cena, base.x, base.z)
        rachadurasNoTabuleiro(c.cena, base.x, base.z, 1.2, 5200)
      }
      tremerTabuleiro(c.cena, 0.035, 1100)
    },
    aoEnquadrar: (pontos, rumo) => c.sensacao.enquadrar(pontos, rumo),
    aoColunasDePe: (bases) => {
      tocarSom('coliseu:assenta')
      for (const base of bases) poeiraDaPancada(c.cena, base.x, base.z)
      tremerTabuleiro(c.cena, 0.05, 240)
    },
    aoAgarrar: (maos) => {
      tocarSom('coliseu:corrente')
      for (const mao of maos) poeirinha(c.cena, mao, POEIRA)
    },
    // a corrente saindo do chão, da mão até a argola
    aoArrancar: (ponto) => {
      if (!arrancando) tocarSom('coliseu:arranca')
      arrancando = true
      poeirinha(c.cena, ponto, POEIRA)
    },
    aoEsticar: () => {
      tocarSom('coliseu:estica')
      c.sensacao.socoNaCamera(-1.5, 200)
    },
    // cada puxão: a torre faz força, as correntes tilintam e as colunas rangem e inclinam
    aoPuxar: (numero, topos, bases) => {
      tocarSom('coliseu:range', 0.04, 1 - 0.06 * numero)
      tocarSom('coliseu:corrente', 0, 0.9 + 0.1 * numero)
      tocarSom('voz:r', 0.02, 0.95 - 0.04 * numero)
      for (const base of bases) poeirinha(c.cena, base.clone().setY(0.05), POEIRA)
      // e do alto delas cai um pouco de pó
      if (numero > 0) for (const topo of topos) poeirinha(c.cena, topo, PEDRA)
      tremerTabuleiro(c.cena, 0.015 + 0.01 * numero, 220)
    },
    // o último puxão: as colunas passam do ponto
    aoTombar: (topos) => {
      tocarSom('coliseu:tomba')
      tocarSom('voz:r', 0, 0.85)
      tocarSom(`dor:${tipoVitima}`, 0.2)
      impulsoDeAnime(c, topos[0].clone().lerp(topos[1], 0.5), 0.85)
    },
    aoVentoDaQueda: (centro, raio, eixo, forca) => redemoinhoDeAr(c.cena, centro, raio, Math.random() * Math.PI, 1, forca, PEDRA, 320, eixo),
    // as duas colunas em cima da peça: o golpe que decide
    aoEsmagar: (meio, pontos) => {
      tocarSom('coliseu:esmaga')
      tocarSom(`dor:${tipoVitima}`, 0.01)
      impactoDeAnime(c, meio)
      estouroDeRiscos(c.cena, meio, 18, 0.34 * tamanho, PEDRA, 280)
      anelDeImpacto(c.cena, meio.clone().setY(0.06), new THREE.Vector3(0, 1, 0), cor, 1.1 * tamanho, 420)
      for (const ponto of [meio, ...pontos]) {
        poeiraDaPancada(c.cena, ponto.x, ponto.z)
        animarImpacto(c.cena, ponto.x, ponto.z)
      }
      ondaDaMarretada(c.cena, meio.x, meio.z, cor)
      rachadurasNoTabuleiro(c.cena, meio.x, meio.z, 2.6 + 0.1 * massa, 3200)
      lascasDePedra(c.cena, [meio, ...pontos], c.corAtacante)
      tremerTabuleiro(c.cena, 0.16 + 0.012 * massa)
      c.sentirImpacto(1.5, false)
    },
    aoAfundar: (pontos) => {
      tocarSom('coliseu:afunda')
      for (const ponto of pontos) poeiraDaPancada(c.cena, ponto.x, ponto.z)
      tremerTabuleiro(c.cena, 0.03, 700)
    },
    // as aliadas comemoram de volta no tabuleiro (no esmagamento elas ainda estão embaixo dele)
    aoTerminar: () => {
      if (!c.vigente()) return
      c.comemorarAliadas()
      c.fim()
    },
  })
}

/** O Ás (qualquer peça; pedido do usuário, 18/12): o meio do tabuleiro vira uma quadra de vôlei, a peça capturada
 * saca, o time de quem captura (uma peça de cada, sem armadura e sem arma) recebe e levanta, e quem captura corta pela
 * paralela, por fora do bloqueio duplo, no rosto da peça capturada, que voa pra fora do tabuleiro; a bola quica até
 * parar, o time se reúne no meio da quadra, comemora e volta (ver asDoVolei.ts). O lance segue quando a festa acabou e
 * o voo da peça também. */
function as(c: CapturaComHabilidade) {
  const cor = corDoBrilho(c)
  const tamanho = c.vitima.scale.x
  const tipoAtacante = String(c.atacante.userData.tipo ?? 'p')
  const tipoVitima = String(c.vitima.userData.tipo ?? 'p')
  // o saque é da peça capturada: o brilho na cor dela
  const corDoSaque = materiaisPorFaccao[c.corAtacante === 'w' ? 'b' : 'w'].brilho.color
  const QUADRA = 0xe8c9a0
  // o lance só segue com as duas coisas prontas: a festa acabou (a quadra desfeita) e a peça capturada já saiu; as
  // aliadas não comemoram de novo (o time já comemorou na quadra)
  let falta = 2
  const pronto = () => {
    falta--
    if (falta > 0 || !c.vigente()) return
    c.fim()
  }
  novaSequenciaRPG(c.vitima)
  mostrarEspadaRPG(c.vitima, false)
  asDoVolei(c.atacante, c.vitima, c.cena, c.corAtacante, c.vigente, {
    aoBrilhar: (olhos) => brilhoDeAnime(c, olhos, 0.3),
    aoApitar: () => tocarSom('as:apito'),
    aoErguerAQuadra: () => {
      tocarSom('as:quadra')
      tremerTabuleiro(c.cena, 0.02, 900)
    },
    aoTirarUmaPeca: (onde) => poeirinha(c.cena, onde, QUADRA),
    aoPorUmaPeca: (onde) => poeirinha(c.cena, onde, QUADRA),
    aoEnquadrar: (pontos, rumo) => c.sensacao.enquadrar(pontos, rumo),
    aoSurgirABola: (onde) => faisca(c.cena, onde, cor, 0.22 * tamanho, 220),
    aoLancar: () => tocarSom('as:lanca'),
    aoSaltar: (pes) => {
      tocarSom('as:salta')
      poeirinha(c.cena, pes.clone().setY(0.04), QUADRA)
    },
    aoPisar: (quem) => tocarUmPasso(String(quem.userData.tipo ?? 'p'), true),
    // o saque viagem forte: o impulso de anime (o estalo, as linhas de foco e a câmera fechando), a bola zunindo, o
    // anel e o vento saindo da mão
    aoSacar: (bola, rumo) => {
      tocarSom('as:saque')
      tocarSom('as:zune', 0.04)
      tocarSom(`voz:${tipoVitima}`, 0.02)
      tocarSom('anime:estala')
      c.sensacao.linhasDeFoco(bola, 260)
      c.sensacao.socoNaCamera(-4, 300)
      faisca(c.cena, bola, 0xffffff, 0.42 * tamanho, 200)
      faisca(c.cena, bola, corDoSaque, 0.3 * tamanho, 260)
      anelDeImpacto(c.cena, bola, rumo, corDoSaque, 0.32 * tamanho, 280)
      estouroDeRiscos(c.cena, bola, 10, 0.16 * tamanho, corDoSaque, 220)
      redemoinhoDeAr(c.cena, bola, 0.2 * tamanho, Math.random() * Math.PI, 1, 1, corDoSaque, 260)
    },
    // atrás da bola: os riscos e, no saque, o rastro na cor de quem sacou
    aoRastro: (ponto, velocidade, doSaque) => {
      linhasDeVelocidade(c.cena, ponto, velocidade, doSaque ? 0.22 : 0.16, 0xffffff, 1)
      if (doSaque) rastroDeBrilho(c.cena, ponto, corDoSaque, 0.09 * tamanho, 260)
    },
    aoReceber: (bola) => {
      tocarSom('as:manchete')
      faisca(c.cena, bola, 0xffffff, 0.24 * tamanho, 160)
      redemoinhoDeAr(c.cena, bola, 0.14, 0, 1, 0.6, cor, 260)
    },
    aoMergulhar: (onde) => {
      tocarSom('as:mergulho')
      poeiraDaPancada(c.cena, onde.x, onde.z)
    },
    aoLevantar: (bola) => {
      tocarSom('as:levanta')
      faisca(c.cena, bola, cor, 0.18 * tamanho, 160)
    },
    aoBloquear: (maos) => {
      tocarSom('as:bloqueio')
      for (const mao of maos) poeirinha(c.cena, mao.clone().setY(0.04), QUADRA)
    },
    // a câmera de lado pra linha do corte, no lado em que já está, puxada um pouco pra trás de quem ataca (a vista de
    // três quartos das costas dela): quem corta e quem leva a bolada grandes na tela, um de cada lado
    aoEnquadrarOAtaque: (pontos, de, para) => {
      const linha = Math.atan2(para.x - de.x, para.z - de.z)
      const meio = de.clone().lerp(para, 0.5)
      const agora = c.sensacao.rumoDaCamera(meio)
      const deLado = [linha + Math.PI / 2, linha - Math.PI / 2]
      const perto = (x: number) => Math.abs(Math.atan2(Math.sin(x - agora), Math.cos(x - agora)))
      const lado = perto(deLado[0]) <= perto(deLado[1]) ? deLado[0] : deLado[1]
      const atras = linha + Math.PI
      const desvio = Math.atan2(Math.sin(atras - lado), Math.cos(atras - lado))
      const camera = lado + 0.45 * Math.sign(desvio)
      // o enquadramento põe a câmera de lado pro rumo (um quarto de volta)
      const rumo = camera - Math.PI / 2
      c.sensacao.enquadrar(pontos, new THREE.Vector3(Math.sin(rumo), 0, Math.cos(rumo)))
    },
    // o braço armado no alto, o tempo devagar: o brilho na mão e as linhas de foco
    aoArmar: (mao, doSaque) => {
      if (doSaque) {
        tocarSom('anime:brilho')
        faisca(c.cena, mao, corDoSaque, 0.26 * tamanho, 300)
      } else brilhoDeAnime(c, mao, 0.26)
      c.sensacao.linhasDeFoco(mao, 420)
    },
    // o braço do corte (ou do saque) vindo, no plano dele
    aoBalancar: (ponto, eixo, forca, doSaque) =>
      redemoinhoDeAr(c.cena, ponto, 0.22 * (doSaque ? tamanho : c.atacante.scale.x), Math.random() * Math.PI, 1, forca, doSaque ? corDoSaque : cor, 240, eixo),
    // o corte: o golpe saindo
    aoCortar: (bola, rumo) => {
      tocarSom('as:corte')
      tocarSom(`voz:${tipoAtacante}`, 0.01)
      impulsoDeAnime(c, bola)
      faisca(c.cena, bola, cor, 0.4 * c.atacante.scale.x, 200)
      anelDeImpacto(c.cena, bola, rumo, cor, 0.3 * c.atacante.scale.x, 260)
    },
    // a bola no rosto da peça capturada: o golpe que decide, e ela (o corpo que jogou) voa pra fora do tabuleiro
    aoAcertar: (rosto, rumo, quem) => {
      tocarSom('as:acerta')
      tocarSom(`dor:${tipoVitima}`, 0.02)
      impactoDeAnime(c, rosto)
      imobilizar(quem)
      anelDeImpacto(c.cena, rosto, rumo, cor, 0.4 * tamanho, 320)
      estouroDeRiscos(c.cena, rosto, 14, 0.2 * tamanho, cor, 260)
      respingos(c.cena, rosto, rumo, 0.01 * tamanho, 480)
      c.sentirImpacto(1.3, true)
      c.sensacao.acompanharVoo(nocautear(
        c.cena,
        quem,
        { direcao: { x: rumo.x, z: rumo.z }, forca: 2.6, massaDeQuemBate: massaDaPeca(tipoAtacante), massaDaVitima: massaDaPeca(tipoVitima), altura: 0.8, foraDoTabuleiro: true },
        [],
        c.vigente,
        {
          aoPousar: (onde, massa) => {
            tocarSom(`queda:${tipoVitima}`)
            animarImpacto(c.cena, onde.x, onde.z)
            tremerTabuleiro(c.cena, 0.01 + 0.004 * massa, 200)
          },
          aoTerminar: () => {
            descartarCorpoDoAs(quem)
            pronto()
          },
        },
      ))
    },
    aoPousar: (onde) => {
      tocarUmPasso(tipoAtacante, true)
      poeirinha(c.cena, onde.clone().setY(0.04), QUADRA)
    },
    // a bola quicando no chão, cada vez mais fraco (o som pela força com que chega)
    aoQuicar: (onde, forca) => {
      tocarSom(forca > 2.4 ? 'as:quica' : forca > 1.4 ? 'as:quica2' : forca > 0.8 ? 'as:quica3' : 'as:quica4')
      if (forca > 1.4) poeirinha(c.cena, onde.clone().setY(0.04), QUADRA)
    },
    aoReunir: () => tocarSom('as:grito'),
    aoComemorar: (centro) => {
      tocarSom('as:festa')
      faisca(c.cena, centro, cor, 0.5, 320)
      estouroDeRiscos(c.cena, centro, 10, 0.3, cor, 300)
    },
    aoDesfazerAQuadra: () => {
      tocarSom('as:desce')
      tremerTabuleiro(c.cena, 0.02, 800)
    },
    aoTerminar: pronto,
  }, pecaSemEquipamento)
}

/** A captura de cada habilidade, pelo nome dela no catálogo. */
/** A Palma Celestial (qualquer peça; pedido do usuário, 25/12, num desenho nosso): a saudação de uma palma, as outras
 * peças afundando nas casas, o salto pro céu, as nuvens se abrindo na coluna de luz, a palma gigante se formando e
 * descendo com quem ataca, e a marca funda da mão no tabuleiro, com a peça achatada no fundo (ver palmaCelestial.ts). */
function palma(c: CapturaComHabilidade) {
  novaSequenciaRPG(c.vitima)
  mostrarEspadaRPG(c.vitima, false)
  const cor = corDoBrilho(c)
  const OURO = 0xffc44d
  const POEIRA = 0xcdbf9f
  const tamanho = c.vitima.scale.x
  const daPeca = c.atacante.scale.x
  const tipoAtacante = String(c.atacante.userData.tipo ?? 'p')
  const tipoVitima = String(c.vitima.userData.tipo ?? 'p')
  const massa = massaDaPeca(tipoVitima)
  let afundando = false
  let voltando = false
  palmaCelestial(c.atacante, c.vitima, c.cena, cor, c.vigente, {
    // a saudação: a palma em pé na frente do peito acende
    aoBrilhar: (mao) => {
      brilhoDeAnime(c, mao, 0.34)
      tocarSom('palma:saudacao')
    },
    // as outras peças saem do tabuleiro afundando nas casas, e voltam do chão no fim
    aoTirarUmaPeca: (onde) => {
      if (!afundando) tocarSom('palma:afundam')
      afundando = true
      poeirinha(c.cena, onde, POEIRA)
    },
    aoVoltarUmaPeca: (onde) => {
      if (!voltando) tocarSom('palma:afundam', 0, 1.15)
      voltando = true
      poeirinha(c.cena, onde, POEIRA)
    },
    aoNuvens: () => tocarSom('palma:nuvens'),
    // o salto pro céu: o impulso de anime
    aoSaltar: (pes) => {
      tocarSom('palma:salta')
      tocarSom(`voz:${tipoAtacante}`, 0.02)
      impulsoDeAnime(c, pes.clone().setY(0.4 * daPeca))
      poeiraDaPancada(c.cena, pes.x, pes.z)
      anelDeImpacto(c.cena, pes.clone().setY(0.05), new THREE.Vector3(0, 1, 0), OURO, 0.5 * daPeca, 300)
    },
    aoRastro: (ponto, velocidade) => {
      rastroDeBrilho(c.cena, ponto, OURO, 0.3 * daPeca, 260)
      linhasDeVelocidade(c.cena, ponto, velocidade, 0.32 * daPeca, 0xfff1c9, 2)
    },
    // as nuvens se abrem: a luz desce, e a peça capturada geme de medo
    aoAbrirOCeu: () => {
      tocarSom('palma:ceu')
      tocarSom(`dor:${tipoVitima}`, 0.7)
    },
    aoFormarAPalma: (centro) => {
      tocarSom('palma:forma')
      faisca(c.cena, centro, OURO, 1.6, 420)
    },
    // quem atacou reaparece no ar, atrás do pulso da palma
    aoReaparecer: (onde) => {
      tocarSom('anime:brilho')
      faisca(c.cena, onde, OURO, 0.5 * daPeca, 280)
    },
    aoDescer: (centro) => {
      tocarSom('palma:desce')
      tocarSom(`voz:${tipoAtacante}`, 0.04, 0.9)
      impulsoDeAnime(c, centro, 0.85)
    },
    // o ar empurrado pela palma caindo
    aoVento: (centro, raio, giro, forca) => redemoinhoDeAr(c.cena, centro, raio, giro, 1, forca, OURO, 360),
    // a palma no tabuleiro: o golpe que decide
    aoEsmagar: (peito, centro, pontos) => {
      tocarSom('palma:esmaga')
      tocarSom(`dor:${tipoVitima}`, 0.02)
      impactoDeAnime(c, peito)
      estouroDeRiscos(c.cena, peito, 22, 0.5 * tamanho, OURO, 320)
      anelDeImpacto(c.cena, centro.clone().setY(0.06), new THREE.Vector3(0, 1, 0), OURO, 2.8, 520)
      anelDeImpacto(c.cena, centro.clone().setY(0.08), new THREE.Vector3(0, 1, 0), cor, 1.6, 420)
      ondaDaMarretada(c.cena, centro.x, centro.z, cor)
      for (const [i, ponto] of pontos.entries()) {
        poeiraDaPancada(c.cena, ponto.x, ponto.z)
        if (i % 3 === 0) animarImpacto(c.cena, ponto.x, ponto.z)
      }
      // as rachaduras rentes ao tampo: dentro da marca, a tampa as esconde
      rachadurasNoTabuleiro(c.cena, centro.x, centro.z, 5.6, 3600, 0.001)
      tremerTabuleiro(c.cena, 0.24 + 0.01 * massa, 760)
      c.sentirImpacto(1.6, false)
    },
    aoPousar: (onde) => {
      tocarSom('coliseu:pousa')
      poeiraDaPancada(c.cena, onde.x, onde.z)
    },
    // a palma se desfaz em luz, subindo
    aoDesfazer: (pontos) => {
      tocarSom('palma:desfaz')
      for (const ponto of pontos) faisca(c.cena, ponto, OURO, 0.4, 420 + Math.random() * 200)
    },
    aoFechar: (centro) => {
      tocarSom('palma:fecha')
      poeiraDaPancada(c.cena, centro.x, centro.z)
      tremerTabuleiro(c.cena, 0.03, 600)
    },
    // as aliadas comemoram de volta no tabuleiro (no esmagamento elas ainda estão embaixo dele)
    aoTerminar: () => {
      if (!c.vigente()) return
      c.comemorarAliadas()
      c.fim()
    },
  })
}

export const CAPTURAS: Record<string, (c: CapturaComHabilidade) => void> = { retalhamento: retalhar, puxao: puxar, dempsey, empurrao: empurrar, espiral, caixao, trovao, presenca, coliseu, as, palma }

/** O que falta em cada habilidade do catálogo: o cadastro, a peça certa, a animação, o símbolo, o preço na Loja e os
 * textos nos três idiomas. Vazio quando está tudo certo (o teste das armas confere). */
export function habilidadesIncompletas(): string[] {
  const faltas: string[] = []
  for (const { peca, id } of habilidadesDoCatalogo()) {
    const dados = HABILIDADES[id]
    if (!dados) faltas.push(`${id}: sem cadastro em src/conta/habilidades.ts`)
    else if (!habilidadeDaPeca(dados, peca)) faltas.push(`${id}: o cadastro diz peça ${dados.peca}, o catálogo ${peca}`)
    if (!CAPTURAS[id]) faltas.push(`${id}: sem a captura em src/tabuleiro/combate/habilidades.ts`)
    if (!emblemaDaHabilidade(id)) faltas.push(`${id}: sem símbolo em src/tabuleiro/pecas/emblemas.ts`)
    if (NA_LOJA[peca]?.[`golpe:${id}`] === undefined) faltas.push(`${id}: sem preço na Loja (catálogo, loja.${peca})`)
    for (const chave of [textoDoNome(id), textoDoQueFaz(id)]) if (!existeTexto(chave)) faltas.push(`${id}: falta o texto ${chave}`)
  }
  return faltas
}
