// O lance animado: a peça anda da casa de origem até a de destino; numa captura, a luta vem antes (golpe corpo a corpo,
// à distância, a arma de cada peça, o atropelo do cavalo, a luta sem arma) e a vítima cai e some (en passant também).
// No roque a torre anda junto, e a promoção tem a cerimônia dela. Só anima e aplica o lance no motor: o resto (texto de
// situação, relógio, máquina, sala) fica com quem chama.
import * as THREE from 'three'
import { Chess, type Square } from 'chess.js'
import { RelogioDeXadrez } from '../../jogo/relogio'
import { convocarCristal, cortarAoMeio, rachadurasNoTabuleiro, soltarOCavalo, tornadoDaLua, tremerTabuleiro } from '../combate/efeitosDasArmas'
import { distanciaDaLuta, type GolpeSemArma, lutarSemArma, sortearGolpeSemArma } from '../combate/lutaSemArma'
import { tocarSom, tocarUmPasso } from '../../som/sons'
import { type PartidaXadrez } from '../../dados/xadrezRepo'
import { type Peca } from '../../conta/personalizacao'
import { animarAscensao, virarSuave } from '../animacoes/cerimonias'
import { estocarComLanca, paradaDaLanca } from '../combate/lancaDoCavalo'
import { podeFazerIaido, posturaDoIaido } from '../combate/iaido'
import { quadraParaACamera } from '../combate/asDoVolei'
import { areaDaPalma } from '../combate/palmaCelestial'
import { cavaloChegaEMontam, daMontaria, desfazerEquipamentos, doCavaleiro, encaixarEquipamentos, esconderPartes, partesVestidas, peaoCavaleiro } from '../animacoes/promocao'
import { animarComemoracao, pararParaACaptura, voltarAoDescanso } from '../animacoes/gestos'
import { animarPosicao, animarPosicaoRPG, deslocarRPG, pararRPG, pecaSaltaRPG, rumoEntre, virarRPG } from '../animacoes/movimento'
import { anelDeImpacto, estouroDeRiscos, faisca, respingos } from '../combate/efeitosDeAnime'
import { nocautear, sacudir } from '../combate/nocaute'
import { lancarFeiticoDoLivro } from '../combate/feiticoDoLivro'
import { arremessarKunais } from '../combate/kunaiArremessada'
import { casaDoRecuo, usarACeifadora } from '../combate/ceifadora'
import { alcanceDoNunchaku, empunharONunchaku } from '../combate/nunchaku'
import { alcanceDasTonfas, girarAsTonfas } from '../combate/tonfas'
import { alcanceDaArmaNova, armaNovaDeLonge, esconderArmaNova, golpearComArmaNova, temArmaNova, type AcertoDoArsenal } from '../combate/arsenal'
import { armaNova } from '../pecas/arsenal'
import { destacarArmaNaMao } from '../combate/destaqueDaArma'
import { ceifarComAFoice } from '../combate/foice'
import { paradaDosMartelos, temOsMartelos, usarOsMartelos } from '../combate/martelosDoJuizo'
import { abrirCratera, afundarNaCratera } from '../combate/cratera'
import { massaDaPeca } from '../sensacao/realismo'
import { squareToPosPeca } from '../casas'
import { registrarErro } from '../../app/registroDeErros'
import { ALCANCE_GOLPE, animarAtaqueEspada, animarImpacto, type EstiloAtaque } from '../combate/golpes'
import { alcanceDaMaca, ARMAS_DA_TORRE, baterComMarreta, cairDaMaca, depoisDeGuardarAArma, esmagarPeca, MACA_ERGUIDA_ATE_MS, MARRETA_PANCADA_MS, ondaDaMarretada, pancadaNoPeito, poeiraDaPancada, prenderPeloPeito, soltarDaMaca } from '../combate/marreta'
import { lancarOndaDoRei, lancarPoderDoBispo, lancarRaioDaDama } from '../combate/poderes'
import { CAPTURAS, type CapturaComHabilidade } from '../combate/habilidades'
import { abrirArena, arenaDeTeste, type ArenaAberta } from '../cena/arenaDaHabilidade'
import { ehGolpeDaCaptura, HABILIDADES, habilidadesQuePodem } from '../../conta/habilidades'
import { pendurarArmaNasCostas } from '../pecas/armaNasCostas'
import { antecipar, areaDaLuta, continuarDoGolpe, depoisDoCongelamento, pesoDoGolpe, sentirImpacto, type SensacaoDaPartida, tomDaTroca } from '../sensacao/golpeQuePesa'
import { materiaisDaPeca, materiaisPorFaccao, materialCoroa } from '../pecas/materiais'
import { type EspadaRPG, guardarEspadaRPG, imobilizar, modelosRPG, mostrarEspadaRPG, novaSequenciaRPG, sacarEspadaRPG, sequenciaRPGValida, tocarClipeRPGUmaVez, tocarGolpeRPG } from '../pecas/modelosRPG'
import { armaDoPeaoNoTabuleiro, escolhasDaCor } from '../pecas/vestimenta'
import type { Andamento } from './andamento'
import { marcarEtapa } from './etapaDoLance'
import type { CenaDoTabuleiro } from '../cena/montarCena'

export interface DependenciasDoLance {
  cena: Pick<CenaDoTabuleiro, 'scene' | 'piecesGroup' | 'camera'>
  pieceMeshBySquare: Map<string, THREE.Group>
  chessRef: { current: Chess }
  partidaAtualRef: { current: PartidaXadrez | null }
  relogioRef: { current: RelogioDeXadrez | null }
  andamento: Andamento
  sincronizarPecas: (recriar?: boolean, porParteEm?: string) => void
  salvarProgresso: () => void
  pecasAliadasProximas: (square: Square, cor: 'w' | 'b', raio: number) => { square: Square; mesh: THREE.Group }[]
  /** Desconta o tempo de quem tem a vez (e acaba a partida se zerou). */
  andarRelogioDaPartida: () => unknown
  setHistorico: (lances: string[]) => void
  /** A câmera, a borda e o ambiente acompanhando a captura ("o golpe que pesa"). */
  sensacao: SensacaoDaPartida
  /** O golpe que saiu na captura do lance `indice` (a habilidade, ou `normal`, `socos`, `chute`, `patas`): o replay
   * mostra a captura do mesmo jeito (dados/replay.ts). */
  anotarGolpe?: (indice: number, golpe: string) => void
}

/** A bola de fogo do cetro do rei. */
const COR_DO_FOGO = 0xff6a1a

/** A habilidade especial com que a peça captura, ou null: equipada pelo dono dela (quem joga ou, na partida contra
 * outra pessoa, o adversário), desta peça, e com a arma que ela pede na mão (o servidor só deixa equipar quem comprou).
 * A escolhida vem do clique de quem joga ou, no lance do adversário, do servidor. */
function habilidadeDaCaptura(atacante: THREE.Object3D, tipo: string, cor: 'w' | 'b', ehRPG: boolean, arma: string, escolhida?: string): string | null {
  if (!ehRPG) return null
  const naMao = tipo === 'p' ? (armaDoPeaoNoTabuleiro(atacante) ?? 'nenhuma') : arma
  const podem = habilidadesQuePodem(escolhasDaCor(cor)[tipo] ?? {}, tipo, naMao)
  // a escolhida na hora da captura; sem escolha (um bloco só, ou a prévia), a do primeiro bloco que pode
  if (escolhida && podem.includes(escolhida)) return escolhida
  return podem[0] ?? null
}

/** O golpe da captura da máquina, que varia como varia o de quem escolhe (pedido do usuário, 5/12): a habilidade (6 em
 * 10, quando tem), o golpe da arma (7 em 10 do resto, quando tem) ou as mãos (o cavalo, as patas). Sem arma e sem
 * habilidade, nada: o lance sorteia os socos ou o chute como sempre. */
function golpeDaMaquina(tipo: string, cor: 'w' | 'b', arma: string): string | undefined {
  const habilidades = habilidadesQuePodem(escolhasDaCor(cor)[tipo] ?? {}, tipo, arma)
  if (habilidades.length > 0 && Math.random() < 0.6) return habilidades[Math.floor(Math.random() * habilidades.length)]
  if (arma === 'nenhuma') return undefined
  if (Math.random() < 0.7) return 'normal'
  return tipo === 'n' ? 'patas' : sortearGolpeSemArma()
}

/** A katana que ficou na mão (um gesto com ela cortado no meio por um lance: quem a guardaria perdeu a vez) volta pra
 * bainha antes de a peça seguir sem ela (as habilidades, os socos, a reverência, o passo de sempre). `depois` roda com
 * ela guardada, ou na hora se já estava. Se a guarda não terminar (o clipe cortado), segue do mesmo jeito. */
function embainharAntes(peca: THREE.Object3D, depois: () => void) {
  const espada = peca.userData.espadaRPG as EspadaRPG | undefined
  if (!espada?.fora) {
    depois()
    return
  }
  let feito = false
  const seguir = () => {
    if (feito) return
    feito = true
    depois()
  }
  guardarEspadaRPG(peca, novaSequenciaRPG(peca), seguir)
  window.setTimeout(() => {
    if (feito) return
    mostrarEspadaRPG(peca, false)
    seguir()
  }, 1600)
}

/** Mais que isto do meio da casa (quase meia casa), a peça está de pé na casa de outra. */
const FORA_DA_CASA = 0.45

export function criarLanceAnimado(dependencias: DependenciasDoLance) {
  const { cena, pieceMeshBySquare, chessRef, partidaAtualRef, relogioRef, andamento, sincronizarPecas, salvarProgresso, pecasAliadasProximas, andarRelogioDaPartida, setHistorico, sensacao, anotarGolpe } = dependencias
  const { scene, piecesGroup, camera } = cena

  /**
   * Antes do lance, o desenho bate com o motor (bug visto pelo usuário, 18/12: no Ás, o bispo capturado sacou e levou a
   * bolada como um cavalo; o Ás monta a cópia pelo tipo da peça que o mapa casa → peça dá, e fora do jogo ele saiu certo
   * em todo caso). A peça de outro tipo ou cor na casa é refeita (`sincronizarPecas`), e a de pé longe da casa dela (ou
   * com o descanso de um gesto longe dela) volta pra casa. O que não batia vai pro registro de erros, pra achar a causa.
   * Só sem outro lance andando: no meio de um, as peças estão fora da casa de propósito.
   */
  function conferirOTabuleiro(chess: Chess) {
    const problemas: string[] = []
    let refazer = false
    for (const linha of chess.board()) {
      for (const casa of linha) {
        if (!casa) continue
        const mesh = pieceMeshBySquare.get(casa.square)
        if (!mesh || mesh.userData.tipo !== casa.type || mesh.userData.cor !== casa.color) {
          refazer = true
          problemas.push(`${casa.square}: ${casa.color}${casa.type} desenhada como ${mesh ? `${String(mesh.userData.cor)}${String(mesh.userData.tipo)}` : 'nada'}`)
          continue
        }
        const alvo = squareToPosPeca(casa.square)
        const onde = (mesh.userData.descanso as { x: number; z: number } | undefined) ?? mesh.position
        if (Math.hypot(onde.x - alvo.x, onde.z - alvo.z) <= FORA_DA_CASA) continue
        problemas.push(`${casa.square}: ${casa.color}${casa.type} de pé em (${onde.x.toFixed(2)}, ${onde.z.toFixed(2)})`)
        onde.x = alvo.x
        onde.z = alvo.z
      }
    }
    for (const [casa, mesh] of pieceMeshBySquare) {
      if (chess.get(casa as Square)) continue
      refazer = true
      problemas.push(`${casa}: vazia no motor, com ${String(mesh.userData.cor)}${String(mesh.userData.tipo)} desenhada`)
    }
    if (!problemas.length) return
    registrarErro(new Error(problemas.slice(0, 6).join('; ')), 'tabuleiro diferente do motor')
    if (refazer) sincronizarPecas()
  }

  /**
   * Aplica um lance (SAN da máquina, ou {from,to} do clique do jogador) já animando a peça da
   * posição de origem até o destino; numa captura, o golpe (corpo a corpo, à distância ou o
   * atropelo do cavalo) vem antes, e a vítima cai e some (inclusive en passant). No roque a torre
   * anda junto com o rei. A promoção só assume a forma final ao ressincronizar no fim.
   */
  function executarLanceComAnimacao(
    entrada: string | { from: Square; to: Square; promotion?: string; habilidade?: string },
    aoTerminar: () => void,
    /** `daMaquina`: o lance é da máquina, que sorteia o golpe da captura (golpeDaMaquina). */
    { daMaquina = false }: { daMaquina?: boolean } = {},
  ) {
    const chess = chessRef.current
    if (andamento.lancesEmAndamento === 0) conferirOTabuleiro(chess)
    let origem: Square | undefined
    let destino: Square | undefined

    if (typeof entrada === 'string') {
      const candidato = chess.moves({ verbose: true }).find((m) => m.san === entrada)
      if (candidato) {
        origem = candidato.from as Square
        destino = candidato.to as Square
      }
    } else {
      origem = entrada.from
      destino = entrada.to
    }

    const meshMovendo = origem ? pieceMeshBySquare.get(origem) : undefined

    // blitz: o tempo de quem joga corre até este instante; se zerou antes, o lance não sai
    if (relogioRef.current) {
      andarRelogioDaPartida()
      if (partidaAtualRef.current?.status === 'FINALIZADA') {
        aoTerminar()
        return
      }
    }

    // chess.js (v1.x) lança exceção pra um lance que não é mais válido na posição atual (ex: um
    // lance calculado antes de outro já ter sido aplicado nesse meio-tempo) — sem isso, essa
    // exceção ficava sem tratamento dentro do setTimeout assíncrono e travava a tela pra sempre
    // em "a máquina está pensando…", já que aoTerminar() nunca era chamado.
    let resultado: ReturnType<typeof chess.move> | null
    try {
      resultado =
        typeof entrada === 'string' ? chess.move(entrada) : chess.move({ ...entrada, promotion: entrada.promotion ?? 'q' })
    } catch {
      resultado = null
    }
    if (!resultado) {
      aoTerminar()
      return
    }

    // registra o lance assim que é aplicado no motor — atualiza a lista de "Lances" e salva no
    // servidor na hora, sem esperar a animação (que numa captura leva vários segundos) terminar.
    // Antes só acontecia no fim da animação: fechar a aba nesse meio-tempo perdia o último lance,
    // e a lista de lances ficava visivelmente atrasada em relação ao que já tinha acontecido.
    // Na blitz, quem jogou aperta o relógio: ganha o acréscimo, e o relógio para enquanto a peça anda
    relogioRef.current?.lance(resultado.color)
    // a troca: capturas seguidas, dos dois lados, sobem o tom; um lance sem captura zera
    andamento.capturasSeguidas = resultado.captured ? andamento.capturasSeguidas + 1 : 0
    setHistorico(chess.history())
    salvarProgresso()

    // a partir daqui o lance é desse tabuleiro: se outro entrar no meio (novo jogo, outra partida),
    // nada do que falta (chegada, captura, ajuste das peças, próximo lance) acontece mais
    const minhaGeracao = andamento.geracao
    const vigente = () => minhaGeracao === andamento.geracao
    andamento.lancesEmAndamento++
    marcarEtapa(`lance ${resultado.san}`)
    // uma vez só: um fim chamado duas vezes descontaria o lance de outro, e o relógio correria com aquele no meio
    let terminado = false
    const terminar = () => {
      if (!vigente() || terminado) return
      terminado = true
      marcarEtapa('fim do lance')
      andamento.lancesEmAndamento = Math.max(0, andamento.lancesEmAndamento - 1)
      aoTerminar()
    }

    // daqui pra frente o lance e as casas não mudam mais (constantes pros callbacks das animações)
    const lance = resultado
    const casaOrigem = origem
    const casaDestino = destino

    /** A arma de quem capturou foi pras costas na luta de mãos: volta pra mão quando ela chega na casa. */
    let devolverArma: (() => void) | null = null
    /** A captura foi na arena da habilidade: ela fecha antes de a peça seguir pra casa. */
    let arenaAberta: ArenaAberta | null = null

    /** A peça chegou: o mapa casa → peça passa a apontar pra ela na casa nova — ela é
     * reaproveitada no fim do lance (ver sincronizarPecas), não recriada. */
    function chegou(mesh: THREE.Group, de: Square, para: Square) {
      devolverArma?.()
      devolverArma = null
      if (!vigente()) return
      if (pieceMeshBySquare.get(de) === mesh) pieceMeshBySquare.delete(de)
      pieceMeshBySquare.set(para, mesh)
    }

    // roque: a torre também anda até a casa dela, junto com o rei
    const linhaDoRoque = resultado.color === 'w' ? '1' : '8'
    const torreDe = resultado.isKingsideCastle()
      ? (`h${linhaDoRoque}` as Square)
      : resultado.isQueensideCastle()
        ? (`a${linhaDoRoque}` as Square)
        : undefined
    const torrePara = resultado.isKingsideCastle()
      ? (`f${linhaDoRoque}` as Square)
      : resultado.isQueensideCastle()
        ? (`d${linhaDoRoque}` as Square)
        : undefined

    /** A peça (e, no roque, a torre) anda de onde está agora até a casa de destino; no fim, o
     * tabuleiro se ajusta reaproveitando as peças. */
    function seguirParaDestino() {
      if (!vigente()) return
      marcarEtapa(arenaAberta ? 'fechando a arena' : 'indo pra casa')
      if (arenaAberta) {
        const arena = arenaAberta
        arenaAberta = null
        arena.fechar(seguirParaDestino)
        return
      }
      if (!meshMovendo || !casaOrigem || !casaDestino) {
        sincronizarPecas()
        terminar()
        return
      }
      let pendentes = 1
      const terminouUma = () => {
        if (!vigente()) return
        pendentes--
        if (pendentes === 0) {
          sincronizarPecas()
          terminar()
        }
      }
      // de onde a peça está agora — numa captura corpo a corpo ela já está perto da vítima
      const de = { x: meshMovendo.position.x, z: meshMovendo.position.z }
      animarPosicao(meshMovendo, de, squareToPosPeca(casaDestino), () => {
        chegou(meshMovendo, casaOrigem, casaDestino)
        if (!lance.isPromotion()) {
          terminouUma()
          return
        }
        // promoção: a ascensão — a luz envolve o peão, o que ele veste se desfaz nela, ele levita e vira a peça
        // nova, que nasce sem os equipamentos: eles surgem em volta e voam até ela, e ela só fica completa quando o
        // último se encaixa. No cavalo, o peão continua peão, recebe o equipamento do cavaleiro, e um cavalo chega
        // a galope pra ele montar
        tocarSom('promocao')
        desfazerEquipamentos(meshMovendo, vigente)
        const tipoNovo = (lance.promotion ?? 'q') as Peca
        const corDoBrilho = materiaisPorFaccao[lance.color].brilho.color
        const escolhas = escolhasDaCor(lance.color)
        const vestidas = partesVestidas(tipoNovo, escolhas)
        const materiais = materiaisDaPeca(lance.color)
        const destino = squareToPosPeca(casaDestino)
        // o foco da ascensão: a câmera fecha na peça; no clarão a peça nova vira de frente pra câmera (as linhas de foco
        // do anime) e recebe os equipamentos olhando pra quem joga; no último encaixe, a pose: brilho e faísca, e ela
        // volta a olhar pra frente
        const corpoDaPeca = new THREE.Vector3(destino.x, 0.75, destino.z)
        sensacao.focarNaAscensao(corpoDaPeca)
        let focoSolto = false
        const soltarFoco = () => {
          if (focoSolto) return
          focoSolto = true
          sensacao.soltarFoco()
        }
        const olharPraCamera = (peca: THREE.Object3D) => {
          sensacao.linhasDeFoco(corpoDaPeca, 420)
          faisca(scene, corpoDaPeca.clone().setY(1.25), corDoBrilho, 0.9, 380)
          virarSuave(peca, sensacao.rumoDaCamera(peca.position), 450)
        }
        /** A pose do fim: o brilho na peça completa, um instante parada de frente, e volta a olhar pro rumo dela. */
        const poseFinal = (peca: THREE.Object3D, rumo: number, depois: () => void) => {
          if (!vigente()) {
            soltarFoco()
            depois()
            return
          }
          tocarSom('ascensao:pose')
          faisca(scene, corpoDaPeca, corDoBrilho, 1.3, 420)
          sensacao.linhasDeFoco(corpoDaPeca, 300)
          window.setTimeout(() => {
            soltarFoco()
            virarSuave(peca, rumo, 450, depois)
          }, 420)
        }
        if (tipoNovo === 'n' && modelosRPG.n && modelosRPG.p) {
          let cavalo: THREE.Group | undefined
          let peao: THREE.Group | null = null
          animarAscensao(
            scene,
            meshMovendo,
            corDoBrilho,
            () => {
              if (!vigente()) return undefined
              sincronizarPecas(false, casaDestino)
              cavalo = pieceMeshBySquare.get(casaDestino)
              peao = peaoCavaleiro(lance.color, escolhas.n ?? {}, materiais)
              if (!cavalo || !peao) return cavalo
              cavalo.visible = false
              peao.position.set(destino.x, 0.05, destino.z)
              esconderPartes(peao, doCavaleiro(vestidas))
              piecesGroup.add(peao)
              olharPraCamera(peao)
              return peao
            },
            () => {
              const peaoQueMonta = peao
              if (!vigente() || !cavalo || !peaoQueMonta) {
                soltarFoco()
                terminouUma()
                return
              }
              const cavaloDaCasa = cavalo
              encaixarEquipamentos({
                cena: scene,
                peca: peaoQueMonta,
                tipo: 'n',
                partes: doCavaleiro(vestidas),
                materiais,
                cor: corDoBrilho,
                continua: vigente,
                // a pose de frente pra câmera e, solto o foco (o cavalo vem de longe), o cavalo chega pra ele montar
                aoTerminar: () =>
                  poseFinal(peaoQueMonta, peaoQueMonta.rotation.y, () =>
                    cavaloChegaEMontam({
                      cena: scene,
                      cavalo: cavaloDaCasa,
                      peao: peaoQueMonta,
                      destino,
                      partesDaMontaria: daMontaria(vestidas),
                      materiais,
                      cor: corDoBrilho,
                      continua: vigente,
                      aoTerminar: terminouUma,
                    }),
                  ),
              })
            },
          )
          return
        }
        let pecaNova: THREE.Object3D | undefined
        let rumoDaPecaNova = 0
        animarAscensao(
          scene,
          meshMovendo,
          corDoBrilho,
          () => {
            if (!vigente()) return undefined
            sincronizarPecas(false, casaDestino)
            pecaNova = pieceMeshBySquare.get(casaDestino)
            if (pecaNova) {
              esconderPartes(pecaNova, vestidas, tipoNovo)
              rumoDaPecaNova = pecaNova.rotation.y
              olharPraCamera(pecaNova)
            }
            return pecaNova
          },
          () => {
            const completa = pecaNova
            if (!vigente() || !completa) {
              soltarFoco()
              terminouUma()
              return
            }
            encaixarEquipamentos({
              cena: scene,
              peca: completa,
              tipo: tipoNovo,
              partes: vestidas,
              materiais,
              cor: corDoBrilho,
              continua: vigente,
              aoTerminar: () => poseFinal(completa, rumoDaPecaNova, terminouUma),
            })
          },
        )
      })
      const torre = torreDe ? pieceMeshBySquare.get(torreDe) : undefined
      if (torre && torreDe && torrePara) {
        tocarSom('roque')
        pendentes++
        animarPosicao(torre, squareToPosPeca(torreDe), squareToPosPeca(torrePara), () => {
          chegou(torre, torreDe, torrePara)
          terminouUma()
        })
      }
    }

    // captura: golpe primeiro, só depois a vítima cai e some — o peão (geométrico ou RPG) e
    // qualquer peça RPG golpeiam; uma peça geométrica de outro tipo mantém a remoção direta. O
    // golpe só acontece aqui, na hora da captura
    const casaDaVitima = (resultado.isEnPassant() && casaOrigem && casaDestino ? `${casaDestino[0]}${casaOrigem[1]}` : casaDestino) as
      | Square
      | undefined
    const vitima = casaDaVitima ? pieceMeshBySquare.get(casaDaVitima) : undefined
    const golpeia = resultado.piece === 'p' || Boolean(meshMovendo?.userData.acoesRPG)
    // quem vai ser capturado fica parado desde já, no descanso e sem a katana na mão: um gesto, a recusa ou a inércia
    // por baixo da pose da habilidade a distorciam (pararParaACaptura)
    if (vitima) pararParaACaptura(vitima)

    if (vitima && golpeia && meshMovendo && casaOrigem && casaDestino) {
      const atacante = meshMovendo
      const tipoAtacante = resultado.piece
      const ehRPG = Boolean(atacante.userData.acoesRPG)
      const corAtacante = resultado.color
      const posVitima = { x: vitima.position.x, z: vitima.position.z }

      // "o golpe que pesa": a câmera chega perto, a borda escurece e o ambiente abaixa enquanto dura a luta, mais quanto
      // mais pesa (a peça capturada e a arma); nas trocas seguidas, os golpes soam mais agudos
      const armaDoAtacante = (atacante.userData.arma as string | undefined) ?? 'nenhuma'
      // o golpe escolhido: no clique de quem joga, no lance do adversário (pelo servidor) ou no sorteio da máquina. Um
      // golpe de sempre (o da arma, os socos, o chute, as patas) deixa as habilidades de lado; os socos, o chute e as
      // patas, também a arma: a peça luta como quem não tem nenhuma (a arma vai pras costas ou pra bainha)
      const pedida = typeof entrada === 'string' ? (daMaquina && ehRPG ? golpeDaMaquina(tipoAtacante, corAtacante, armaDoAtacante) : undefined) : entrada.habilidade
      const golpePedido = ehRPG && ehGolpeDaCaptura(pedida) ? pedida : null
      const habilidade = golpePedido ? null : habilidadeDaCaptura(atacante, tipoAtacante, corAtacante, ehRPG, armaDoAtacante, pedida)
      const armaNoGolpe = golpePedido && golpePedido !== 'normal' ? 'nenhuma' : armaDoAtacante
      const tipoVitima = (vitima.userData.tipo as string | undefined) ?? 'p'
      // os socos ou o chute da luta sem arma, sorteados já aqui: o replay grava o que saiu
      const golpeSemArma: GolpeSemArma = golpePedido === 'socos' || golpePedido === 'chute' ? golpePedido : sortearGolpeSemArma()
      if (ehRPG) {
        const semArmaNaMao = armaNoGolpe === 'nenhuma'
        anotarGolpe?.(chess.history().length - 1, habilidade ?? (!semArmaNaMao ? 'normal' : tipoAtacante === 'n' ? 'patas' : golpeSemArma))
      }
      const peso = pesoDoGolpe(tipoVitima, habilidade ?? armaNoGolpe)
      // de longe: a habilidade que não sai do lugar e os poderes (rei, dama e bispo com arma); o resto vai até a vítima.
      // Jogam a vítima pela força os golpes simples e o Oito Encadeado; as armas com efeito próprio, não
      const habilidadeDeLonge = habilidade ? HABILIDADES[habilidade].alcance === 'aDistancia' : false
      // a kunai do peão também é de longe: arremessada (pedido do usuário, 29/11); a Ceifadora também (12/12): ele gira no
      // lugar e a foice vai até a peça na ponta da corrente
      // as tonfas da rainha são de perto (pedido do usuário, 14/12): vão até a peça. A foice do bispo também ia, e passou a
      // ser de longe (15/12: os cortes de vento)
      // as armas do arsenal (combate/arsenal.ts, pedido do usuário, 27/12): cada uma diz se vai até a peça
      const comArmaNova = ehRPG && !habilidade && Boolean(armaNova(tipoAtacante, armaNoGolpe))
      const doArsenalDeLonge = comArmaNova && armaNovaDeLonge(tipoAtacante, armaNoGolpe)
      const armaDePerto = (tipoAtacante === 'q' && armaNoGolpe === 'tonfa') || (comArmaNova && !doArsenalDeLonge)
      const deLonge = habilidade ? habilidadeDeLonge : ehRPG && armaNoGolpe !== 'nenhuma' && !armaDePerto && (['b', 'q', 'k'].includes(tipoAtacante) || doArsenalDeLonge || (tipoAtacante === 'p' && (armaNoGolpe === 'kunai' || armaNoGolpe === 'ceifadora')))
      // a Ceifadora com as casas de trás do peão livres: um sorteio (pelo lance, igual em todo aparelho) o faz recuar até
      // duas casas e usar de lá, de longe (pedido do usuário, 12/12: a captura do peão é sempre na vizinha); senão, dali
      const casaRecuo =
        tipoAtacante === 'p' && ehRPG && armaNoGolpe === 'ceifadora' && !habilidade && casaOrigem
          ? casaDoRecuo(casaOrigem, corAtacante, (casa) => Boolean(chess.get(casa as Square)), `${chess.history().length}:${casaOrigem}${casaDestino}`)
          : null
      const recuoDaCeifadora = casaRecuo ? squareToPosPeca(casaRecuo as Square) : undefined
      // o cavalo de lança vem a galope e para no alcance dela (pedido do usuário): espeta pelo peito, puxa, e a vítima cai
      const comLanca = tipoAtacante === 'n' && ehRPG && armaNoGolpe === 'lanca' && !habilidade
      const paradaDoCavalo = comLanca ? paradaDaLanca(atacante, vitima) : undefined
      // os Martelos do Juízo (combate/martelosDoJuizo.ts): a torre arremessa um pra cima daqui mesmo e corre até a peça
      // (a corrida é do golpe, no relógio do jogo); a câmera a espera na parada dela
      const comMartelos = tipoAtacante === 'r' && ehRPG && armaNoGolpe === 'martelos' && !habilidade
      // o Nunchaku (combate/nunchaku.ts): o peão vai até a peça na guarda e para no alcance dele
      const comNunchaku = tipoAtacante === 'p' && ehRPG && armaNoGolpe === 'nunchaku' && !habilidade
      // as tonfas (combate/tonfas.ts): a rainha vai até a peça girando as duas
      const comTonfas = tipoAtacante === 'q' && ehRPG && armaNoGolpe === 'tonfa' && !habilidade
      // a Foice dos Caminhos (combate/foice.ts): o bispo corta de onde está e os cortes de vento voam até a peça
      const comFoice = tipoAtacante === 'b' && ehRPG && armaNoGolpe === 'foice' && !habilidade
      const comEfeitoProprio =
        ['marreta', 'machado', 'maca', 'martelos', 'cetro', 'lua'].includes(armaNoGolpe) || (armaNoGolpe === 'ceifadora' && !habilidade) || comFoice || habilidade === 'retalhamento' || habilidade === 'puxao' || habilidade === 'espiral' || habilidade === 'caixao' || habilidade === 'trovao' || habilidade === 'presenca' || habilidade === 'coliseu' || habilidade === 'as' || habilidade === 'palma' || comLanca || comArmaNova
      // os socos e o chute (sem arma, ou escolhidos na captura): o cavalo luta com as patas
      const lutaDeMaos = ehRPG && tipoAtacante !== 'n' && !habilidade && armaNoGolpe === 'nenhuma'
      // a arena da habilidade (cena/arenaDaHabilidade.ts): a que pede um campo maior que o tabuleiro (`arena: true` no
      // cadastro; nenhuma, por ora) luta num campo próprio. Com ?arena=1 no endereço, toda captura das peças de modelo passa
      // por ela (pra ver a passagem)
      const naArena = ehRPG && ((habilidade ? Boolean(HABILIDADES[habilidade].arena) : false) || arenaDeTeste())
      // a luta, do jeito de sempre: na hora, ou com a arena já aberta (as peças ficam onde estão, só o resto some)
      const lutar = () => {
        sensacao.comecarLuta(
          areaDaLuta(atacante, vitima, deLonge, !comEfeitoProprio, { alto: habilidade === 'puxao' || (armaNoGolpe === 'ceifadora' && !habilidade) || comFoice, recuo: recuoDaCeifadora, giro: armaNoGolpe === 'ceifadora' && !habilidade ? 0.85 : undefined, martelos: comMartelos, parada: paradaDoCavalo ?? (comMartelos ? paradaDosMartelos(atacante, vitima) : undefined) ?? (comNunchaku ? alcanceDoNunchaku(atacante, vitima) : undefined) ?? (comTonfas ? alcanceDasTonfas(atacante, vitima) : undefined) ?? (comArmaNova ? alcanceDaArmaNova(atacante, vitima) : undefined) ?? (habilidade && HABILIDADES[habilidade].maosLivres ? distanciaDaLuta('socos', atacante, vitima) : undefined), praFora: habilidade === 'empurrao', espiral: habilidade === 'espiral', caixao: habilidade === 'caixao', trovao: habilidade === 'trovao', coliseu: habilidade === 'coliseu', quadra: habilidade === 'as' ? quadraParaACamera() : habilidade === 'palma' ? areaDaPalma(atacante, vitima) : undefined, salto: lutaDeMaos }),
          peso,
          tomDaTroca(andamento.capturasSeguidas),
        )
        let lutaAcabou = false
        /** O golpe acertou: congela um instante, treme e solta as vozes (`fator` multiplica o peso). Devolve os ms do
         * congelamento, que a queda da vítima espera. */
        const impacto = (fator = 1, tremer = true, grunhido = true) => sentirImpacto(scene, tipoAtacante, tipoVitima, peso * fator, tremer, grunhido)

        const removerVitima = () => {
          if (!vigente()) return
          if (!lutaAcabou) {
            lutaAcabou = true
            sensacao.terminarLuta()
          }
          vitima.removeFromParent()
          if (casaDaVitima && pieceMeshBySquare.get(casaDaVitima) === vitima) pieceMeshBySquare.delete(casaDaVitima)
        }
        // peças aliadas da atacante que estejam por perto comemoram junto, numa versão curta da
        // comemoração de xeque-mate
        const comemorarAliadas = () => {
          let atraso = 0
          for (const aliada of pecasAliadasProximas(casaDestino, corAtacante, 2.2)) {
            if (aliada.mesh === atacante) continue
            animarComemoracao(aliada.mesh, atraso, 900)
            atraso += 80
          }
        }

        // o cavalo de lança: a vítima vê o cavalo vindo e vira pra ele; ele vem a galope até o alcance da lança, mira e
        // investe, a ponta entra no peito, ela fica presa tremendo, ele puxa a lança, e ela desaba pra frente e some
        // (lancaDoCavalo.ts e nocaute.ts)
        if (comLanca) {
          voltarAoDescanso(atacante)
          novaSequenciaRPG(atacante)
          const de = { x: atacante.position.x, z: atacante.position.z }
          const distancia = Math.hypot(posVitima.x - de.x, posVitima.z - de.z)
          const fracao = Math.max(0, (distancia - (paradaDoCavalo ?? 0.9)) / distancia)
          const ate = { x: de.x + (posVitima.x - de.x) * fracao, z: de.z + (posVitima.z - de.z) * fracao }
          virarSuave(vitima, rumoEntre(posVitima, de), 450)
          virarRPG(atacante, rumoEntre(de, posVitima), () => {
            if (!vigente()) return
            deslocarRPG(
              atacante,
              de,
              ate,
              () => {
                if (!vigente()) return
                pararRPG(atacante)
                const cor = materiaisPorFaccao[corAtacante].brilho.color
                estocarComLanca(atacante, vitima, vigente, {
                  aoPerfurar: (ponta, rumo) => {
                    tocarSom('golpe:lanca')
                    tocarSom('lanca:perfura')
                    faisca(scene, ponta, 0xffffff, 0.4 * vitima.scale.x, 200)
                    anelDeImpacto(scene, ponta, rumo, cor, 0.22 * vitima.scale.x)
                    estouroDeRiscos(scene, ponta, 9, 0.14 * vitima.scale.x, cor)
                    respingos(scene, ponta, rumo, 0.009 * vitima.scale.x)
                    sensacao.linhasDeFoco(ponta, 260)
                    impacto()
                    comemorarAliadas()
                  },
                  aoPuxar: () => {
                    tocarSom('lanca:puxa')
                    // sem a lança segurando, o corpo desaba pra frente, pro lado do cavalo (que segura o tombo: cai ali)
                    sensacao.acompanharVoo(nocautear(
                      scene,
                      vitima,
                      {
                        direcao: { x: atacante.position.x - vitima.position.x, z: atacante.position.z - vitima.position.z },
                        forca: 0.3,
                        massaDeQuemBate: massaDaPeca('n'),
                        massaDaVitima: massaDaPeca(tipoVitima),
                        altura: 0.5,
                      },
                      piecesGroup.children,
                      vigente,
                      {
                        aoPousar: (onde, massa) => {
                          tocarSom(`queda:${tipoVitima}`)
                          animarImpacto(scene, onde.x, onde.z)
                          tremerTabuleiro(scene, 0.012 + 0.005 * massa, 200)
                        },
                        aoTerminar: () => {
                          removerVitima()
                          seguirParaDestino()
                        },
                      },
                    ))
                  },
                })
              },
              true,
            )
          })
          return
        }

        // cavalo: salta até a casa e, ainda no ar, as patas da frente acertam o peito da vítima (que vira pra ele ao ver o
        // salto): a força do cavalo a joga longe, pela física das massas (nocaute.ts), e ele pousa na casa dela. Com uma
        // habilidade, é ela que vale (bug visto pelo usuário, 30/11: o Trovão Divino nunca saía, o cavalo saltava sempre)
        if (tipoAtacante === 'n' && ehRPG && pecaSaltaRPG(atacante) && !habilidade) {
          const de = { x: atacante.position.x, z: atacante.position.z }
          // o lance só termina com o cavalo pousado E a vítima já fora de cena — antes a vez passava
          // com ela ainda voando, e ficava uma peça a mais no tabuleiro até ela sumir
          let faltam = 2
          const umaParte = () => {
            if (!vigente()) return
            faltam--
            if (faltam === 0) {
              sincronizarPecas()
              terminar()
            }
          }
          const direcaoDoSalto = { x: posVitima.x - de.x, z: posVitima.z - de.z }
          virarSuave(vitima, rumoEntre(posVitima, de), 450)
          animarPosicaoRPG(
            atacante,
            de,
            squareToPosPeca(casaDestino),
            () => {
              if (!vigente()) return
              chegou(atacante, casaOrigem, casaDestino)
              umaParte()
            },
            undefined,
            {
              // a frente do cavalo (o peito e as patas dianteiras) encostando na frente da vítima
              distancia: 0.38 * atacante.scale.x + 0.1 * vitima.scale.x,
              aoAlcancar: () => {
                if (!vigente()) return
                tocarSom('golpe:n')
                tocarSom('voo:vitima')
                const rumo = new THREE.Vector3(direcaoDoSalto.x, 0, direcaoDoSalto.z).normalize()
                const peito = vitima.position.clone().add(new THREE.Vector3(0, 0.55 * vitima.scale.y, 0)).addScaledVector(rumo, -0.08 * vitima.scale.x)
                const praOndeVai = rumo.clone().setY(0.3).normalize()
                faisca(scene, peito, 0xffffff, 0.5 * vitima.scale.x)
                anelDeImpacto(scene, peito, praOndeVai, materiaisPorFaccao[corAtacante].brilho.color, 0.3 * vitima.scale.x, 260)
                animarImpacto(scene, posVitima.x, posVitima.z)
                impacto()
                const massaDaVitima = massaDaPeca(tipoVitima)
                sensacao.acompanharVoo(nocautear(
                  scene,
                  vitima,
                  { direcao: direcaoDoSalto, forca: 1.9, massaDeQuemBate: massaDaPeca('n'), massaDaVitima, altura: 0.55 },
                  piecesGroup.children,
                  vigente,
                  {
                    aoPousar: (onde, massa) => {
                      tocarSom(`queda:${tipoVitima}`)
                      animarImpacto(scene, onde.x, onde.z)
                      tremerTabuleiro(scene, 0.015 + 0.006 * massa, 220)
                    },
                    aoTerminar: () => {
                      removerVitima()
                      umaParte()
                    },
                  },
                ))
                if (1.9 * Math.pow(massaDaPeca('n') / massaDaVitima, 0.35) > 1.2) sensacao.socoNaCamera(2.5, 280)
                comemorarAliadas()
              },
            },
          )
          return
        }

        // sorteia o estilo do golpe a cada captura, pra não ser sempre a mesma animação
        const estilo: EstiloAtaque = Math.random() < 0.5 ? 'corte' : 'derrubada'
        const senha = novaSequenciaRPG(atacante)
        // sem arma (toda peça começa assim), luta com o corpo: socos ou chute. O cavalo continua com as patas. Uma
        // habilidade equipada vem antes
        const semArma = ehRPG && tipoAtacante !== 'n' && armaNoGolpe === 'nenhuma' && !habilidade
        // com arma, rei, dama e bispo atacam à distância (cada arma com o seu poder); peão e torre vão até a
        // vítima e golpeiam com a arma
        // (a habilidade que chega aqui é de perto, o retalhamento: com as kunais, ele vai até a vítima e corta com elas)
        const aDistancia = ehRPG && !semArma && !habilidade && !armaDePerto && (tipoAtacante === 'b' || tipoAtacante === 'q' || tipoAtacante === 'k' || doArsenalDeLonge || (tipoAtacante === 'p' && (armaNoGolpe === 'kunai' || armaNoGolpe === 'ceifadora')))
        /** A luta de mãos com uma arma na mão: a do bispo, da rainha e do rei vai pras costas até a peça chegar na casa
         * (as do peão vão pra bainha e pras bolsas, embainharAntes; a da torre já mora nas costas e só sai no golpe). */
        const armaPrasCostas = () => {
          // as tonfas ficam na mão: a rainha soca com elas
          // a do arsenal na mão some (e volta no fim do lance)
          if (temArmaNova(atacante)) devolverArma = esconderArmaNova(atacante)
          else if (armaDoAtacante !== 'nenhuma' && armaDoAtacante !== 'tonfa') devolverArma = pendurarArmaNasCostas(atacante)
        }

        /** Vira pra vítima e vai até ficar a `alcance` dela; `depois` roda ao chegar. */
        const chegarPerto = (alcance: number, depois: () => void) => {
          marcarEtapa('chegando perto')
          const de = { x: atacante.position.x, z: atacante.position.z }
          const distancia = Math.hypot(posVitima.x - de.x, posVitima.z - de.z)
          virarRPG(atacante, rumoEntre(atacante.position, posVitima), () => {
            if (distancia <= alcance + 0.05) {
              depois()
              return
            }
            const fracao = (distancia - alcance) / distancia
            deslocarRPG(atacante, de, { x: de.x + (posVitima.x - de.x) * fracao, z: de.z + (posVitima.z - de.z) * fracao }, depois)
          })
        }

        // no instante em que o golpe acerta, a força joga a vítima (nocaute.ts: voa, gira, cai deitada e some) e as aliadas
        // por perto comemoram. `forca` 1 é um direto forte (a derrubada da espada passa disso, o corte fica abaixo);
        // `altura` é onde o golpe pega, de 0 (os pés) a 1 (a cabeça); `passoDepois`: quem bateu de perto dá um passo pra
        // trás depois do congelamento (a luta sem arma já tem o dela)
        const massaDeQuemBate = massaDaPeca(tipoAtacante)
        const massaDaVitima = massaDaPeca(tipoVitima)
        const acertar = (direcaoGolpe: { x: number; z: number }, forca = estilo === 'derrubada' ? 1.2 : 0.9, altura = 0.55, passoDepois = !aDistancia, opcoes: { distancia?: number; aoTerminar?: () => void } = {}) => {
          animarImpacto(scene, posVitima.x, posVitima.z)
          faisca(scene, vitima.position.clone().add(new THREE.Vector3(0, altura * 0.85 * vitima.scale.y, 0)), 0xffffff, 0.5 * vitima.scale.x)
          // o corpo congela no instante do acerto, já na pose da pancada, e sai voando quando o tempo volta
          const ms = impacto()
          sensacao.acompanharVoo(nocautear(scene, vitima, { direcao: direcaoGolpe, forca, massaDeQuemBate, massaDaVitima, altura, distancia: opcoes.distancia }, piecesGroup.children, vigente, {
            aoPousar: (onde, massa) => {
              tocarSom(`queda:${tipoVitima}`)
              animarImpacto(scene, onde.x, onde.z)
              tremerTabuleiro(scene, 0.015 + 0.006 * massa, 220)
            },
            aoTerminar: () => {
              if (opcoes.aoTerminar) {
                opcoes.aoTerminar()
                return
              }
              removerVitima()
              seguirParaDestino()
            },
          }))
          if (passoDepois) depoisDoCongelamento(ms, () => vigente() && continuarDoGolpe(atacante, direcaoGolpe))
          // o golpe que arremessa longe: a câmera sente
          if (forca * Math.pow(massaDeQuemBate / massaDaVitima, 0.35) > 1.2) sensacao.socoNaCamera(2.5, 280)
          comemorarAliadas()
        }

        // a habilidade especial de quem equipou (o servidor só deixa equipar quem comprou; ver src/conta/habilidades.ts e
        // combate/habilidades.ts): a de longe não vai até a vítima, só vira pra ela; a de perto vai, como o golpe de sempre
        const comHabilidade = (): CapturaComHabilidade => {
          // a foice e os cajados ganham o contorno de luz enquanto a peça usa a habilidade com eles na mão (pedido do
          // usuário, 15/12; as de mãos livres penduram a arma nas costas)
          marcarEtapa(`habilidade ${habilidade}`)
          const apagarAArma = habilidade && !HABILIDADES[habilidade].maosLivres ? destacarArmaNaMao(atacante, materiaisPorFaccao[corAtacante].brilho.color) : null
          return {
          cena: scene,
          atacante,
          vitima,
          corAtacante,
          posVitima,
          senha,
          vigente,
          fim: () => {
            marcarEtapa('fim da habilidade')
            apagarAArma?.()
            removerVitima()
            seguirParaDestino()
          },
          comemorarAliadas,
          sentirImpacto: impacto,
          sensacao,
          arena: arenaAberta ?? undefined,
          }
        }
        // as habilidades que não usam a katana (as de longe e as de mãos livres) e os socos começam com ela na bainha
        if (habilidade && HABILIDADES[habilidade].alcance === 'aDistancia') {
          voltarAoDescanso(atacante)
          // a arma do arsenal na mão some durante a habilidade (a mão é dela) e volta quando a peça chega na casa
          if (temArmaNova(atacante)) devolverArma = esconderArmaNova(atacante)
          embainharAntes(atacante, () =>
            vigente() &&
            virarRPG(atacante, rumoEntre(atacante.position, posVitima), () => {
              if (!vigente()) return
              pararRPG(atacante)
              CAPTURAS[habilidade](comHabilidade())
            }),
          )
          return
        }

        // a habilidade de mãos livres (o Oito Encadeado, o Espiral Absoluto): vai até a vítima sem sacar a arma, no alcance dos socos
        if (habilidade && HABILIDADES[habilidade].maosLivres) {
          voltarAoDescanso(atacante)
          armaPrasCostas()
          embainharAntes(atacante, () =>
            vigente() &&
            chegarPerto(distanciaDaLuta('socos', atacante, vitima), () => {
              if (!vigente()) return
              pararRPG(atacante)
              antecipar(atacante, { x: posVitima.x - atacante.position.x, z: posVitima.z - atacante.position.z }, () => CAPTURAS[habilidade](comHabilidade()))
            }),
          )
          return
        }

        if (semArma) {
          const golpe = golpeSemArma
          voltarAoDescanso(atacante)
          armaPrasCostas()
          // só outro jogo entrando no meio para a luta: um gesto que cai na peça não pode deixar a captura sem fim. Virada
          // pra vítima, a peça corre da casa dela até a vítima, pula e acerta (lutaSemArma.ts)
          embainharAntes(atacante, () => vigente() && virarRPG(atacante, rumoEntre(atacante.position, posVitima), () => {
            if (!vigente()) return
            pararRPG(atacante)
            const direcaoGolpe = { x: posVitima.x - atacante.position.x, z: posVitima.z - atacante.position.z }
            lutarSemArma(atacante, vitima, golpe, vigente, {
              antes: () => tocarSom('chute:ar'),
              aoPisar: () => tocarUmPasso(tipoAtacante, true),
              aoAcertar: () => {
                tocarSom(golpe === 'socos' ? 'soco' : 'chute')
                // o soco de cima, com o corpo todo, na cabeça; a voadora, com as duas pernas no peito: os dois jogam longe
                acertar(direcaoGolpe, golpe === 'chute' ? 2.1 : 1.9, golpe === 'chute' ? 0.5 : 0.68, false)
              },
            })
          }))
          return
        }

        /** O golpe da Ceifadora; false se ela não está na mão (o golpe de sempre vale no lugar). */
        const ceifar = () => {
          pararRPG(atacante)
          const cor = materiaisPorFaccao[corAtacante].brilho.color
          const direcaoDoCorte = { x: posVitima.x - atacante.position.x, z: posVitima.z - atacante.position.z }
          // o lance segue com a peça cortada fora e a Ceifadora guardada (a guarda que não termina não segura o lance)
          let falta = 2
          const umaParte = () => {
            falta--
            if (falta === 0 && vigente()) {
              removerVitima()
              seguirParaDestino()
            }
          }
          let guardou = false
          const guardada = () => {
            if (guardou) return
            guardou = true
            umaParte()
          }
          virarSuave(vitima, rumoEntre(posVitima, atacante.position), 450)
          return usarACeifadora(atacante, vitima, scene, cor, () => vigente() && sequenciaRPGValida(atacante, senha), {
            aoGirar: (numero) => tocarSom('ceifadora:gira', 0, 0.9 + 0.05 * numero),
            aoSaltar: () => tocarSom('chute:ar'),
            aoPousar: () => tocarUmPasso(tipoAtacante, true),
            aoSoltar: (deLonge) => {
              tocarSom('ceifadora:solta')
              if (deLonge) sensacao.socoNaCamera(1.5, 200)
            },
            aoPrender: (ponto, rumo) => {
              tocarSom('ceifadora:crava')
              faisca(scene, ponto, 0xffffff, 0.35 * vitima.scale.x, 180)
              respingos(scene, ponto, rumo.clone().negate().setY(0.4).normalize(), 0.008 * vitima.scale.x)
            },
            aoCortar: (corte) => {
              tocarSom('ceifadora:corta')
              faisca(scene, corte.ponto, 0xffffff, 0.5 * vitima.scale.x, 220)
              anelDeImpacto(scene, corte.ponto, corte.normal, cor, 0.3 * vitima.scale.x, 260)
              estouroDeRiscos(scene, corte.ponto, 10, 0.16 * vitima.scale.x, cor)
              sensacao.linhasDeFoco(corte.ponto, 280)
              depoisDoCongelamento(impacto(1, false), () => {
                if (vigente()) cortarAoMeio(scene, vitima, direcaoDoCorte, umaParte, corte)
              })
              comemorarAliadas()
            },
            aoBaterNoChao: (onde) => {
              tocarSom('ceifadora:chao')
              animarImpacto(scene, onde.x, onde.z)
              rachadurasNoTabuleiro(scene, onde.x, onde.z, 0.55, 1100)
              tremerTabuleiro(scene, 0.035, 220)
            },
            aoRecolher: () => tocarSom('ceifadora:recolhe'),
            aoTerminar: () => {
              if (!vigente()) return
              if (!sequenciaRPGValida(atacante, senha)) {
                guardada()
                return
              }
              guardarEspadaRPG(atacante, senha, guardada)
              setTimeout(guardada, 1800)
            },
          }, recuoDaCeifadora)
        }

        /** O Nunchaku (combate/nunchaku.ts, pedido do usuário, 14/12, refeito em 15/12): na guarda (um bastão na mão, o
         * outro embaixo do braço), o peão vai até a peça e bate três vezes: embaixo da costela (no cavalo, nas patas da
         * frente, que dobram), no alto da costela do outro lado e, girando o corpo, na cabeça, que joga a peça uma casa.
         * Fecha com o oito e a guarda, e guarda o nunchaku. O lance segue com a peça fora e o nunchaku guardado (ou 2 s
         * depois do golpe final). False se ele não está na mão. */
        const girarComNunchaku = () => {
          const cor = materiaisPorFaccao[corAtacante].brilho.color
          let falta = 2
          const umaParte = () => {
            falta--
            if (falta === 0 && vigente()) {
              removerVitima()
              seguirParaDestino()
            }
          }
          let guardou = false
          const guardado = () => {
            if (guardou) return
            guardou = true
            umaParte()
          }
          const nunchaku = empunharONunchaku(atacante, scene, cor, () => vigente() && sequenciaRPGValida(atacante, senha), {
            aoGirar: (numero) => tocarSom('nunchaku:gira', 0, 0.95 + 0.04 * Math.min(numero, 5)),
            aoAcertar: (numero, ponto, rumo, nasPatas) => {
              tocarSom('nunchaku:golpe', 0, numero === 0 ? 1 : 1.1)
              faisca(scene, ponto, 0xffffff, (nasPatas ? 0.42 : 0.3) * vitima.scale.x, 160)
              anelDeImpacto(scene, ponto, rumo, cor, (nasPatas ? 0.24 : 0.16) * vitima.scale.x, 200)
              estouroDeRiscos(scene, ponto, nasPatas ? 11 : 7, 0.1 * vitima.scale.x, cor)
              if (nasPatas) sensacao.linhasDeFoco(ponto, 220)
              impacto(nasPatas ? 0.6 : 0.35, nasPatas, true)
            },
            aoAjoelhar: (onde) => {
              tocarSom('nunchaku:ajoelha')
              animarImpacto(scene, onde.x, onde.z)
              tremerTabuleiro(scene, 0.022, 220)
            },
            aoGolpeFinal: (ponto, rumo) => {
              tocarSom('nunchaku:final')
              anelDeImpacto(scene, ponto, rumo, cor, 0.3 * vitima.scale.x, 240)
              estouroDeRiscos(scene, ponto, 11, 0.16 * vitima.scale.x, cor)
              sensacao.linhasDeFoco(ponto, 260)
              acertar({ x: rumo.x, z: rumo.z }, 1.6, 0.68, false, { distancia: 1, aoTerminar: umaParte })
              setTimeout(guardado, 2000)
            },
            aoPegar: () => tocarSom('nunchaku:pega'),
            aoTerminar: () => {
              if (vigente() && sequenciaRPGValida(atacante, senha)) guardarEspadaRPG(atacante, senha)
              guardado()
            },
          })
          if (!nunchaku) return false
          virarSuave(vitima, rumoEntre(posVitima, atacante.position), 450)
          chegarPerto(alcanceDoNunchaku(atacante, vitima), () => {
            if (!vigente()) return
            pararRPG(atacante)
            nunchaku.atacar(vitima)
          })
          return true
        }

        /** Os Moinhos Gêmeos, as tonfas da rainha (combate/tonfas.ts, pedido do usuário, 14/12): ela vai até a peça girando as duas e, perto,
         * bate com a ponta curta da esquerda no rosto, gira a da direita e acerta a cabeça com o bastão (cada um a faz
         * cambalear) e termina com as duas juntas no peito, que a joga longe. False se ela não as tem na mão. */
        const girarComTonfas = () => {
          const cor = materiaisPorFaccao[corAtacante].brilho.color
          const direcaoGolpe = () => ({ x: posVitima.x - atacante.position.x, z: posVitima.z - atacante.position.z })
          const tonfas = girarAsTonfas(atacante, scene, cor, vigente, {
            aoGirar: (numero) => tocarSom('tonfa:gira', 0, 0.95 + 0.04 * Math.min(numero, 4)),
            aoAcertar: (numero, ponto, rumo) => {
              tocarSom('tonfa:golpe', 0, numero === 0 ? 1.1 : 0.95)
              faisca(scene, ponto, 0xffffff, 0.3 * vitima.scale.x, 160)
              anelDeImpacto(scene, ponto, rumo, cor, 0.18 * vitima.scale.x, 200)
              estouroDeRiscos(scene, ponto, 7, 0.1 * vitima.scale.x, cor)
              const frente = direcaoGolpe()
              sacudir(vitima, { x: frente.x + 0.5 * rumo.x, z: frente.z + 0.5 * rumo.z }, numero === 0 ? 0.5 : 0.7)
              impacto(0.35, false, false)
            },
            aoGolpeFinal: (ponto, rumo) => {
              tocarSom('tonfa:final')
              anelDeImpacto(scene, ponto, rumo, cor, 0.34 * vitima.scale.x, 240)
              estouroDeRiscos(scene, ponto, 12, 0.17 * vitima.scale.x, cor)
              sensacao.linhasDeFoco(ponto, 260)
              acertar(direcaoGolpe(), 2.1, 0.52, false)
            },
            aoTerminar: () => {},
          })
          if (!tonfas) return false
          virarSuave(vitima, rumoEntre(posVitima, atacante.position), 450)
          chegarPerto(alcanceDasTonfas(atacante, vitima), () => {
            if (!vigente()) return
            pararRPG(atacante)
            tonfas.atacar(vitima)
          })
          return true
        }

        /** As armas do arsenal (combate/arsenal.ts, pedido do usuário, 27/12): a peça vai até o alcance da arma (as de longe
         * só viram) e o motor anda a coreografia dela; aqui ficam os efeitos de cada acerto e a reação do golpe final (a
         * peça jogada longe, cortada ao meio, tombada ou arremessada da arma). O lance segue com a vítima fora e a arma de
         * volta no lugar. False se a arma não está vestida (o golpe de sempre vale no lugar). */
        const golpearComArmaDoArsenal = () => {
          if (!temArmaNova(atacante)) return false
          const id = armaNoGolpe
          const cor = materiaisPorFaccao[corAtacante].brilho.color
          const direcaoGolpe = () => ({ x: posVitima.x - atacante.position.x, z: posVitima.z - atacante.position.z })
          let falta = 2
          const umaParte = () => {
            falta--
            if (falta === 0 && vigente()) {
              removerVitima()
              seguirParaDestino()
            }
          }
          let terminou = false
          const terminouOGolpe = () => {
            if (terminou) return
            terminou = true
            umaParte()
          }
          let decidiu = false
          /** O golpe que decide, pela reação que a arma pede. */
          const decidir = (a: AcertoDoArsenal | null) => {
            if (decidiu || !vigente()) return
            decidiu = true
            marcarEtapa(`final do ${id}`)
            const ponto = a?.ponto ?? vitima.position.clone().add(new THREE.Vector3(0, 0.5 * vitima.scale.y, 0))
            const rumo = a ? { x: a.rumo.x, z: a.rumo.z } : direcaoGolpe()
            imobilizar(vitima)
            sensacao.quadroDeImpacto(90)
            sensacao.linhasDeFoco(ponto, 320)
            faisca(scene, ponto, 0xffffff, 0.6 * vitima.scale.x, 260)
            anelDeImpacto(scene, ponto, new THREE.Vector3(rumo.x, 0, rumo.z).normalize(), cor, 0.3 * vitima.scale.x, 240)
            estouroDeRiscos(scene, ponto, 12, 0.16 * vitima.scale.x, cor)
            if (a?.efeito === 'perfura' || a?.efeito === 'corte') respingos(scene, ponto, new THREE.Vector3(rumo.x, 0.5, rumo.z).normalize(), 0.009 * vitima.scale.x)
            if (a?.reacao === 'corte') {
              const ms = impacto(1.1)
              sensacao.socoNaCamera(4, 380)
              comemorarAliadas()
              setTimeout(() => vigente() && cortarAoMeio(scene, vitima, rumo, umaParte, a.plano), ms)
              return
            }
            // o arco no cavalo (pedido do usuário, 2/1/2027): a flecha acerta o cavaleiro, que voa sozinho, e o cavalo
            // foge a galope pra fora do tabuleiro
            const galope = a?.cavaloFoge && vitima.userData.tipo === 'n' ? (vitima.userData.acoesRPG as Record<string, THREE.AnimationAction> | undefined)?.Walk?.getClip() : undefined
            if (galope) {
              tocarSom('fuga:n')
              soltarOCavalo(scene, vitima, atacante.position, galope)
            }
            const forca = a?.reacao === 'tomba' ? 0.7 : a?.reacao === 'arremesso' ? 1.6 + 0.5 * a.forca : 1.3 + 0.6 * (a?.forca ?? 1)
            acertar(rumo, forca, a?.altura ?? 0.55, false, { aoTerminar: umaParte, distancia: a?.reacao === 'tomba' ? 0.35 : undefined })
          }
          const comecar = () => {
            if (!vigente()) return
            pararRPG(atacante)
            const comecou = golpearComArmaNova(atacante, vitima, scene, cor, vigente, {
              aoSom: (nome, tom) => tocarSom(nome, 0, tom ?? 1),
              aoBrilho: (ponto) => {
                tocarSom('anime:brilho')
                faisca(scene, ponto, cor, 0.3 * atacante.scale.x, 300)
              },
              aoImpulso: (ponto) => {
                tocarSom('anime:estala')
                sensacao.linhasDeFoco(ponto, 220)
                sensacao.socoNaCamera(-4, 300)
              },
              aoAcerto: (a) => {
                const rumo = new THREE.Vector3(a.rumo.x, 0, a.rumo.z).normalize()
                faisca(scene, a.ponto, 0xffffff, (0.25 + 0.1 * a.forca) * vitima.scale.x, 160)
                anelDeImpacto(scene, a.ponto, rumo, cor, (0.14 + 0.06 * a.forca) * vitima.scale.x, 200)
                estouroDeRiscos(scene, a.ponto, 7, 0.1 * vitima.scale.x, cor)
                if (a.efeito === 'corte' || a.efeito === 'perfura') respingos(scene, a.ponto, rumo.clone().setY(0.4).normalize(), 0.007 * vitima.scale.x)
                if (a.efeito === 'estalo') sensacao.linhasDeFoco(a.ponto, 180)
                const frente = direcaoGolpe()
                sacudir(vitima, { x: frente.x + 0.6 * a.rumo.x, z: frente.z + 0.6 * a.rumo.z }, Math.min(0.9, 0.35 + 0.3 * a.forca))
                impacto(0.3 + 0.15 * a.forca, false, false)
              },
              aoFinal: (a) => {
                decidir(a)
                // o lance não espera a arma pra sempre
                setTimeout(terminouOGolpe, 3000)
              },
              aoChao: (ponto, forca) => {
                animarImpacto(scene, ponto.x, ponto.z)
                poeiraDaPancada(scene, ponto.x, ponto.z)
                if (forca >= 0.6) {
                  ondaDaMarretada(scene, ponto.x, ponto.z, cor)
                  rachadurasNoTabuleiro(scene, ponto.x, ponto.z, 0.8 + 0.6 * forca)
                }
                tremerTabuleiro(scene, 0.01 + 0.02 * forca, 240)
              },
              aoTerminar: () => {
                // a arma que terminou sem decidir (não deve acontecer): o golpe de sempre no fim
                if (!decidiu) decidir(null)
                terminouOGolpe()
              },
            })
            if (!comecou) acertar(direcaoGolpe(), 1.5, 0.55, false)
          }
          virarSuave(vitima, rumoEntre(posVitima, atacante.position), 450)
          const alcance = alcanceDaArmaNova(atacante, vitima)
          if (alcance === undefined) virarRPG(atacante, rumoEntre(atacante.position, posVitima), comecar)
          else chegarPerto(alcance, comecar)
          return true
        }

        /** A Foice dos Caminhos do bispo (combate/foice.ts, pedido do usuário, 14/12; de longe desde 15/12): ele vira pra
         * peça e, de onde está, cada golpe solta um corte de vento que voa até ela. O primeiro acerta a perna direita, o
         * segundo o ombro; o terceiro, depois de dois giros por cima da cabeça, corta a peça em diagonal e o vento joga as
         * duas partes longe. O lance segue com a peça fora e a foice de volta na mão esquerda. False se ele não a tem. */
        const ceifarComFoice = () => {
          if (atacante.userData.arma !== 'foice') return false
          const cor = materiaisPorFaccao[corAtacante].brilho.color
          let falta = 2
          const umaParte = () => {
            falta--
            if (falta === 0 && vigente()) {
              removerVitima()
              seguirParaDestino()
            }
          }
          virarSuave(vitima, rumoEntre(posVitima, atacante.position), 450)
          virarRPG(atacante, rumoEntre(atacante.position, posVitima), () => {
            if (!vigente()) return
            pararRPG(atacante)
            const vs = vitima.scale.x
            const usou = ceifarComAFoice(atacante, vitima, scene, cor, vigente, {
              aoErguer: (ponta) => {
                tocarSom('foice:ergue')
                tocarSom('anime:brilho')
                faisca(scene, ponta, cor, 0.34 * atacante.scale.x, 320)
              },
              aoSoltar: (numero) => {
                tocarSom('foice:vento', 0, numero === 2 ? 0.8 : 1 + 0.08 * numero)
                if (numero === 2) sensacao.socoNaCamera(1.6, 220)
              },
              aoGirar: (volta) => tocarSom('foice:gira', 0, 1 + 0.12 * volta),
              aoAcertar: (numero, ponto, rumo) => {
                tocarSom('foice:acerta', 0, numero === 0 ? 1 : 1.1)
                faisca(scene, ponto, 0xffffff, 0.34 * vs, 200)
                anelDeImpacto(scene, ponto, rumo, cor, 0.26 * vs, 220)
                estouroDeRiscos(scene, ponto, 10, 0.14 * vs, cor)
                impacto(0.35, false, true)
              },
              aoGolpeFinal: (plano, rumo) => {
                tocarSom('foice:corta')
                faisca(scene, plano.ponto, 0xffffff, 0.55 * vs, 240)
                anelDeImpacto(scene, plano.ponto, rumo, cor, 0.42 * vs, 280)
                estouroDeRiscos(scene, plano.ponto, 16, 0.22 * vs, cor)
                sensacao.linhasDeFoco(plano.ponto, 300)
                depoisDoCongelamento(impacto(1, false), () => {
                  if (vigente()) cortarAoMeio(scene, vitima, { x: rumo.x, z: rumo.z }, umaParte, { ...plano, voo: rumo.clone().multiplyScalar(1.2) })
                })
                comemorarAliadas()
              },
              aoTerminar: umaParte,
            })
            // sem a foice solta (a arma não carregou), o golpe de sempre
            if (!usou) golpear()
          })
          return true
        }

        /** Os Martelos do Juízo (combate/martelosDoJuizo.ts, pedido do usuário, 12/12 e 13/12): a torre saca os dois,
         * corre até uma casa da peça, arremessa o esquerdo num arco por cima dela, corre o resto e bate com o direito no
         * peito, um golpe só; a peça cai de costas e o martelo arremessado cai em cima dela. O chão cede e a peça afunda, como no Puxão; o lance segue com a
         * peça fora e os dois martelos de volta nas costas. False se ela não os tem vestidos (a marretada de sempre). */
        const martelar = () => {
          pararRPG(atacante)
          const cor = materiaisPorFaccao[corAtacante].brilho.color
          let falta = 2
          const umaParte = () => {
            falta--
            if (falta === 0 && vigente()) {
              removerVitima()
              seguirParaDestino()
            }
          }
          virarSuave(vitima, rumoEntre(posVitima, atacante.position), 450)
          return usarOsMartelos(atacante, vitima, scene, cor, () => vigente() && sequenciaRPGValida(atacante, senha), {
            aoSacar: () => tocarSom('martelos:saca'),
            aoArremessar: (ponto) => {
              tocarSom('martelos:arremessa')
              faisca(scene, ponto, cor, 0.3 * atacante.scale.x, 160)
            },
            aoChegarNoAlto: (ponto) => {
              tocarSom('martelos:juizo')
              faisca(scene, ponto, cor, 0.8 * atacante.scale.x, 360)
            },
            aoGolpear: (ponto, rumo) => {
              tocarSom('martelos:peito')
              faisca(scene, ponto, 0xffffff, 0.5 * vitima.scale.x, 200)
              anelDeImpacto(scene, ponto, rumo, cor, 0.42 * vitima.scale.x, 240)
              estouroDeRiscos(scene, ponto, 10, 0.18 * vitima.scale.x, cor)
              sensacao.socoNaCamera(1.5, 220)
              impacto(0.8, true, true)
            },
            aoCair: (meio) => {
              tocarSom(`queda:${tipoVitima}`)
              animarImpacto(scene, meio.x, meio.z)
              tremerTabuleiro(scene, 0.02 + 0.004 * massaDaPeca(tipoVitima), 200)
            },
            aoDescer: () => tocarSom('martelos:desce'),
            aoEsmagar: (queda) => {
              // a pancada pesa o que a peça pesa, como no Puxão: rachaduras, tremor e cratera crescem com a massa dela
              const massa = massaDaPeca(tipoVitima)
              tocarSom('martelos:esmaga')
              faisca(scene, queda.ponto, 0xffffff, 0.7 * vitima.scale.x, 260)
              anelDeImpacto(scene, queda.ponto, new THREE.Vector3(0, 1, 0), cor, 0.75 * vitima.scale.x, 300)
              estouroDeRiscos(scene, queda.ponto, 14, 0.3 * vitima.scale.x, cor)
              sensacao.linhasDeFoco(queda.ponto, 320)
              sensacao.socoNaCamera(2.5, 280)
              animarImpacto(scene, queda.meio.x, queda.meio.z)
              ondaDaMarretada(scene, queda.meio.x, queda.meio.z, cor)
              // rentes ao tampo: no buraco aparece o fundo da cratera, não as rachaduras por cima dele
              rachadurasNoTabuleiro(scene, queda.meio.x, queda.meio.z, 1.1 + 0.09 * massa, 2200, 0.001)
              poeiraDaPancada(scene, queda.meio.x, queda.meio.z)
              tremerTabuleiro(scene, 0.1 + 0.013 * massa)
              depoisDoCongelamento(impacto(1, false, false), () => {
                if (!vigente()) return
                // o chão cede, a peça achata deitada e afunda; o lance segue quando o chão já voltou
                const cratera = abrirCratera(scene, vitima, queda.meio, queda.rumo, queda.comprimento, massa)
                afundarNaCratera(vitima, cratera, queda.meio, queda.meiaGrossura, () => {
                  window.setTimeout(() => cratera.fechar(umaParte), 220)
                }, queda.deLado)
              })
              comemorarAliadas()
            },
            aoPegar: () => tocarSom('martelos:pega'),
            aoGuardar: () => tocarSom('marreta:guarda'),
            aoTerminar: umaParte,
          })
        }

        const golpear = () => {
          // a habilidade de perto: o atacante já chegou na vítima com a arma na mão
          if (habilidade) {
            CAPTURAS[habilidade](comHabilidade())
            return
          }
          // a torre só bate de marreta (ou machado, ou maça) se tiver uma na mão; sem arma, golpeia como as outras
          if (tipoAtacante === 'r' && ehRPG && ARMAS_DA_TORRE.includes(armaNoGolpe)) {
            if (comMartelos && martelar()) return
            pararRPG(atacante)
            // a arma sai das costas (combate/marreta.ts): a força de erguer casa com o tempo de chegar no alto
            tocarSom('marreta:ergue', 0.06)
            const armaDaTorre = armaNoGolpe
            const continua = () => vigente() && sequenciaRPGValida(atacante, senha)
            // a vítima some e a torre só anda pra casa depois de pôr a arma de volta nas costas
            const fim = () => {
              removerVitima()
              depoisDeGuardarAArma(atacante, seguirParaDestino)
            }
            if (armaDaTorre === 'machado') {
              // o machado corta a peça ao meio
              baterComMarreta(atacante, corAtacante, continua, () => {
                tocarSom('machado:corte')
                animarImpacto(scene, posVitima.x, posVitima.z)
                rachadurasNoTabuleiro(scene, posVitima.x, posVitima.z, 0.9, 1300)
                tremerTabuleiro(scene, 0.06, 300)
                const direcaoDoCorte = { x: posVitima.x - atacante.position.x, z: posVitima.z - atacante.position.z }
                depoisDoCongelamento(impacto(1, false), () => {
                  if (vigente()) cortarAoMeio(scene, vitima, direcaoDoCorte, fim)
                })
                comemorarAliadas()
              })
              return
            }
            if (armaDaTorre === 'maca') {
              // a maça: a peça fica presa nos espinhos pelo peito, a torre sacode e ela cai no tabuleiro. No cavalo, a
              // maça pega o cavaleiro, e o cavalo, solto, foge a galope pra fora do tabuleiro
              const acoesDaVitima = vitima.userData.acoesRPG as Record<string, THREE.AnimationAction> | undefined
              const galope = vitima.userData.tipo === 'n' ? acoesDaVitima?.Walk?.getClip() : undefined
              const maca = baterComMarreta(
                atacante,
                corAtacante,
                continua,
                () => {
                  tocarSom('maca:espinhos')
                  tocarSom('maca:sacode', (MACA_ERGUIDA_ATE_MS - MARRETA_PANCADA_MS) / 1000)
                  animarImpacto(scene, posVitima.x, posVitima.z)
                  tremerTabuleiro(scene, 0.08, 360)
                  if (galope) {
                    tocarSom('fuga:n')
                    soltarOCavalo(scene, vitima, atacante.position, galope)
                  }
                  if (acoesDaVitima?.Morte) {
                    novaSequenciaRPG(vitima)
                    mostrarEspadaRPG(vitima, false)
                    tocarClipeRPGUmaVez(vitima, 'Morte', { entrada: 0.1, voltarAoParado: false })
                  }
                  // presa nos espinhos: vai junto com a cabeça da maça
                  prenderPeloPeito(maca, vitima, atacante)
                  impacto(1, false)
                  comemorarAliadas()
                },
                () => {
                  tocarSom('maca:solta')
                  soltarDaMaca(maca)
                  cairDaMaca(piecesGroup, vitima, fim)
                },
                pancadaNoPeito(atacante, vitima),
              )
              return
            }
            baterComMarreta(atacante, corAtacante, continua, () => {
              tocarSom('marreta:impacto')
              tocarSom('esmagado', 0.05)
              animarImpacto(scene, posVitima.x, posVitima.z)
              ondaDaMarretada(scene, posVitima.x, posVitima.z, materiaisPorFaccao[corAtacante].detalhe.color)
              // rachaduras de verdade na madeira e o tabuleiro inteiro tremendo
              rachadurasNoTabuleiro(scene, posVitima.x, posVitima.z)
              poeiraDaPancada(scene, posVitima.x, posVitima.z)
              tremerTabuleiro(scene)
              depoisDoCongelamento(impacto(1, false), () => {
                if (vigente()) esmagarPeca(vitima, fim)
              })
              comemorarAliadas()
            })
            return
          }
          // a Ceifadora (combate/ceifadora.ts, pedido do usuário, 12/12): o peão gira no lugar com ela, duas voltas e o
          // parafuso; até duas casas a foice desce no arco até o chão, cortando a peça, e mais longe é arremessada,
          // engancha entre o ombro e o pescoço e ele puxa, rasgando. A peça cortada cai em duas (`cortarAoMeio`, no
          // plano do corte) e o lance segue com ela fora e a Ceifadora guardada
          if (tipoAtacante === 'p' && ehRPG && armaNoGolpe === 'ceifadora' && ceifar()) return
          const direcaoGolpe = { x: posVitima.x - atacante.position.x, z: posVitima.z - atacante.position.z }
          const alvo = vitima.position.clone().add(new THREE.Vector3(0, 0.45 * vitima.scale.y, 0))
          const corPoder = materiaisPorFaccao[corAtacante].brilho.color
          // o contorno de luz em volta do cajado (o do bispo, o cristal, a lua, o cetro) do começo do golpe até o poder
          // chegar na vítima (pedido do usuário, 15/12)
          const apagarOCajado = aDistancia && ehRPG ? destacarArmaNaMao(atacante, corPoder, 4000) : null
          const acerto = () => {
            apagarOCajado?.()
            acertar(direcaoGolpe)
          }
          // o poder sai no instante do golpe; o acerto (a queda da vítima) só quando ele chega nela
          const armaAtacante = atacante.userData.arma as string | undefined
          const fimDoPoder = () => {
            apagarOCajado?.()
            removerVitima()
            seguirParaDestino()
          }
          const noGolpe = () => {
            if (!aDistancia) {
              tocarSom(`golpe:${tipoAtacante}`)
              acerto()
            } else if (armaAtacante === 'kunai') {
              // as duas kunais arremessadas, uma de cada mão: a primeira faz a vítima cambalear, a segunda derruba
              arremessarKunais(scene, atacante, vitima, alvo, corPoder, {
                aoArremessar: (numero) => {
                  tocarSom('kunai:arremessa', 0, numero === 0 ? 1 : 1.12)
                  // as da mão saíram: o peão fica com as das bolsas
                  if (numero === 1) mostrarEspadaRPG(atacante, false)
                },
                aoCravar: (numero, ponto, rumo) => {
                  tocarSom('kunai:crava', 0, numero === 0 ? 1 : 0.9)
                  if (numero === 0) sacudir(vitima, { x: rumo.x, z: rumo.z }, 0.6)
                },
                aoAcertar: acerto,
              }, vigente)
            } else if (armaAtacante === 'cajado') {
              // o raio, como era o da rainha, saindo da mão do cajado
              tocarSom('raio:q')
              lancarRaioDaDama(scene, atacante, alvo, corPoder, acerto, tipoAtacante === 'b' ? 'LeftHand' : 'RightHand')
            } else if (armaAtacante === 'cristal') {
              convocarCristal(scene, vitima, atacante.position.clone(), corPoder, () => tocarSom('cristal:convoca'), () => {
                tocarSom('cristal:quebra')
                acerto()
              })
            } else if (armaAtacante === 'cetro') {
              // o cetro do rei lança a bola de fogo da ponta (pedido do usuário, 1/12: a gravidade virou a Presença do Rei)
              tocarSom('magia:b')
              const mao = atacante.getObjectByName('mixamorigRightHand') ?? atacante.getObjectByName('mixamorig:RightHand')
              lancarPoderDoBispo(scene, atacante, alvo, COR_DO_FOGO, () => {
                tocarSom('explosao:b')
                acerto()
              }, mao?.getWorldPosition(new THREE.Vector3()))
            } else if (armaAtacante === 'lua') {
              tocarSom('tornado')
              tornadoDaLua(scene, vitima, direcaoGolpe, corPoder, fimDoPoder)
              comemorarAliadas()
            } else if (armaAtacante === 'livro') {
              // o livro de magia: voa pra frente do bispo, abre, as folhas viram e o feitiço sai das páginas
              const lancou = lancarFeiticoDoLivro(scene, atacante, alvo, corPoder, {
                aoAbrir: () => tocarSom('livro:abre'),
                aoFolhear: () => tocarSom('livro:folheia'),
                aoLancar: () => tocarSom('livro:feitico'),
              }, () => {
                tocarSom('explosao:b')
                acerto()
              })
              if (!lancou) lancarPoderDoBispo(scene, atacante, alvo, corPoder, acerto)
            } else if (tipoAtacante === 'b') {
              tocarSom('magia:b')
              lancarPoderDoBispo(scene, atacante, alvo, corPoder, () => {
                tocarSom('explosao:b')
                acerto()
              })
            } else if (tipoAtacante === 'q') {
              tocarSom('raio:q')
              lancarRaioDaDama(scene, atacante, alvo, corPoder, acerto)
            } else {
              tocarSom('onda:k')
              lancarOndaDoRei(scene, atacante, alvo, materialCoroa.color, acerto)
            }
          }
          tocarGolpeRPG(atacante)
          animarAtaqueEspada(atacante, direcaoGolpe, estilo, noGolpe, () => {
            if (sequenciaRPGValida(atacante, senha)) guardarEspadaRPG(atacante, senha)
          })
        }
        // o peão RPG desembainha a espada primeiro (e vai até a vítima com ela na mão), golpeia e
        // guarda de volta — a espada entra na bainha antes de a vítima terminar de sumir
        // o som do saque cai no instante em que a lâmina deixa a bainha: o da katana, agudo; o da espada, mais grave
        const espadaDoPeao = atacante.userData.espadaRPG as EspadaRPG | undefined
        const armaDoPeao = atacante.userData.arma as string | undefined
        // o retalhamento com a katana guardada começa no iaido (combate/iaido.ts, pedido do usuário, 12/12): virado pra
        // vítima, a base baixa com a mão no cabo, um palmo da lâmina pra fora, o fôlego fundo com o vapor saindo da boca e
        // o saque de uma vez; com a katana já na mão, o saque de sempre não faz nada e ele segue
        const comIaido = ehRPG && tipoAtacante === 'p' && habilidade === 'retalhamento' && armaDoPeao === 'katana' && podeFazerIaido(atacante)
        // o retalhamento com o nunchaku corta com a lâmina de energia: o nunchaku fica no cinto
        const semSacar = armaDoPeao === 'nunchaku' && Boolean(habilidade)
        if (!comIaido && !semSacar && espadaDoPeao && !espadaDoPeao.fora && (armaDoPeao === 'katana' || armaDoPeao === 'espada' || armaDoPeao === 'kunai' || armaDoPeao === 'ceifadora' || armaDoPeao === 'nunchaku')) {
          const somDoSaque = armaDoPeao === 'katana' ? 'katana:saca' : armaDoPeao === 'kunai' ? 'kunai:saca' : armaDoPeao === 'ceifadora' ? 'ceifadora:saca' : armaDoPeao === 'nunchaku' ? 'nunchaku:saca' : 'espada:saca'
          tocarSom(somDoSaque, espadaDoPeao.segundoSaque)
        }
        const sacar = (depois: () => void) => {
          if (semSacar) {
            depois()
            return
          }
          if (!comIaido) {
            sacarEspadaRPG(atacante, senha, depois)
            return
          }
          virarRPG(atacante, rumoEntre(atacante.position, posVitima), () => {
            if (!vigente() || !sequenciaRPGValida(atacante, senha)) return
            pararRPG(atacante)
            posturaDoIaido(atacante, scene, materiaisPorFaccao[corAtacante].brilho.color, () => vigente() && sequenciaRPGValida(atacante, senha), () => sacarEspadaRPG(atacante, senha, depois))
          })
        }
        sacar(() => {
          if (!ehRPG) {
            golpear()
            return
          }
          // o nunchaku vai na guarda, e a rainha gira as tonfas: a ida até a peça é deles
          if (comNunchaku && girarComNunchaku()) return
          if (comTonfas && girarComTonfas()) return
          if (comFoice && ceifarComFoice()) return
          if (comArmaNova && golpearComArmaDoArsenal()) return
          // os Martelos do Juízo também começam daqui: o arremesso sai antes da corrida, que é do golpe
          if (aDistancia || (comMartelos && temOsMartelos(atacante))) {
            virarRPG(atacante, rumoEntre(atacante.position, posVitima), golpear)
            return
          }
          // corpo a corpo: vira, vai até a vítima (para no alcance do golpe) e golpeia. A maça alcança mais longe: o cabo
          // e a bola inteiros ficam entre a torre e a vítima
          const comMaca = tipoAtacante === 'r' && armaNoGolpe === 'maca'
          chegarPerto(comMaca ? alcanceDaMaca(atacante, vitima) : (ALCANCE_GOLPE[tipoAtacante] ?? 0.55) * atacante.scale.x, () =>
            // o corpo recua um palmo antes do golpe
            antecipar(atacante, { x: posVitima.x - atacante.position.x, z: posVitima.z - atacante.position.z }, golpear),
          )
        })
      }
      if (!naArena) {
        lutar()
        return
      }
      abrirArena({
        cena: scene,
        camera,
        pecas: piecesGroup,
        quem: atacante,
        ficam: [atacante, vitima],
        cor: corAtacante,
        vigente,
        aoAbrir: (arena) => {
          if (!vigente()) return
          arenaAberta = arena
          lutar()
        },
      })
      return
    }

    if (vitima) removerSemAnimacao(vitima)
    // o passo de sempre: a katana que ficou na mão volta pra bainha antes
    if (meshMovendo) embainharAntes(meshMovendo, () => vigente() && seguirParaDestino())
    else seguirParaDestino()

    function removerSemAnimacao(mesh: THREE.Group) {
      piecesGroup.remove(mesh)
      if (casaDaVitima && pieceMeshBySquare.get(casaDaVitima) === mesh) pieceMeshBySquare.delete(casaDaVitima)
    }
  }

  return executarLanceComAnimacao
}
