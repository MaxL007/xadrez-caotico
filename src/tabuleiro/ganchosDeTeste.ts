// Só no desenvolvimento: os ganchos que os testes usam pra conferir o que está dentro do desenho 3D (casa em xeque,
// câmera, peças, relógio) e pra jogar sem clicar na tela (window.__xadrez).
import * as THREE from 'three'
import { Chess, type Square } from 'chess.js'
import { type LivroDeAberturas } from '../jogo/pgnBook'
import { type Dificuldade, escolherJogadaDaMaquina } from '../jogo/engine'
import { contarPartidas } from '../conta/conquistas'
import { RelogioDeXadrez, relogioNovo, type Ritmo } from '../jogo/relogio'
import { forcarGolpeSemArma, type GolpeSemArma } from './combate/lutaSemArma'
import { ambienteTocando, somDestravado } from '../som/sons'
import { type PartidaXadrez } from '../dados/xadrezRepo'
import { type EstadoDaSala } from '../dados/salaAoVivo'
import { diferencaAngular, rumoDeDescanso } from './animacoes/movimento'
import { squareToPos, squareToPosPeca } from './casas'
import { marretadas } from './combate/marreta'
import { modelosRPGResolvidos, mostrarEspadaRPG } from './pecas/modelosRPG'
import type { Andamento, PecaPromocao } from './fluxo/andamento'
import { ultimasEtapas } from './fluxo/etapaDoLance'
import type { CenaDoTabuleiro } from './cena/montarCena'
import type { VistaDaCamera } from './cena/vistaDaCamera'
import { habilidadesIncompletas } from './combate/habilidades'
import { quantosCongelamentos } from './sensacao/relogioDoJogo'
import { estadoDoClimaDoSom } from '../som/sons'
import { efeitosAquecidos, estadoDoAquecimento } from './cena/aquecerEfeitos'
import { chaoSemBeira } from './cena/arenaDaHabilidade'

/** Só nos testes: veste as peças de quem joga sem passar pela conta (as habilidades também). */
export let vestimentaDeTeste: Record<string, Record<string, string>> | null = null

type Ref<T> = { current: T }

export interface DependenciasDosTestes {
  cena: CenaDoTabuleiro
  vista: VistaDaCamera
  pieceMeshBySquare: Map<string, THREE.Group>
  andamento: Andamento
  chessRef: Ref<Chess>
  livroRef: Ref<LivroDeAberturas>
  partidaAtualRef: Ref<PartidaXadrez | null>
  corHumanoRef: Ref<'w' | 'b'>
  relogioRef: Ref<RelogioDeXadrez | null>
  vezDaMaquinaRef: Ref<boolean>
  salaRef: Ref<{ estado: EstadoDaSala | null } | null>
  resolverPromocaoRef: Ref<((peca: PecaPromocao | null) => void) | null>
  resolverHabilidadeRef: Ref<((id: string | null) => void) | null>
  carregarPgn: (pgn: string, cor: 'w' | 'b') => void
  sincronizarPecas: () => void
  sincronizarForaDoLance: () => void
  tentarSelecionar: (casa: Square) => void
  tentarMover: (casa: Square, opcoes?: { semPerguntarGolpe?: boolean }) => void
}

export function instalarGanchosDeTeste(dependencias: DependenciasDosTestes) {
  const { vista, pieceMeshBySquare, andamento, chessRef, livroRef, partidaAtualRef, corHumanoRef, relogioRef, vezDaMaquinaRef, salaRef, resolverPromocaoRef, resolverHabilidadeRef, carregarPgn, sincronizarPecas, sincronizarForaDoLance, tentarSelecionar, tentarMover } = dependencias
  const { camera, controls, renderer, piecesGroup, xequeMesh, labelsGroup, dirLight } = dependencias.cena
  ;(window as unknown as { __xadrez?: object }).__xadrez = {
    casaEmXeque: () => (xequeMesh.visible ? (xequeMesh.userData.casa as string) : null),
    /** Veste as peças de quem joga como se fosse a escolha da conta. */
    vestirParaTeste: (escolhas: Record<string, Record<string, string>> | null) => {
      vestimentaDeTeste = escolhas
      sincronizarPecas()
    },
    /** A luta sem arma deixa de sortear e usa sempre esse golpe (null volta a sortear). */
    forcarGolpeSemArma: (golpe: GolpeSemArma | null) => forcarGolpeSemArma(golpe),
    /** O que as conquistas contam nessas partidas. */
    contarConquistas: (partidas: PartidaXadrez[]) => contarPartidas(partidas),
    /** As partes da personalização que a peça daquela casa está vestindo. */
    vestimentaDaCasa: (casa: string) => {
      const nomes: string[] = []
      pieceMeshBySquare.get(casa)?.traverse((filho) => {
        // as juntadas por material (pecas/juntarMalhas.ts) levam o nome de cada uma: "juntas:Cone+vestimenta:fixa:armadura"
        for (const nome of filho.name.replace(/^juntas:/, '').split('+')) if (nome.startsWith('vestimenta:')) nomes.push(nome)
      })
      return nomes
    },
    /** As partes da katana (a do modelo, que hoje fica sempre escondida, e a da arma, na mão ou na bainha) que aparecem
     * na peça da casa. */
    katanaDaCasa: (casa: string) => {
      const partes: string[] = []
      pieceMeshBySquare.get(casa)?.traverse((filho) => {
        const material = filho.userData.material as string | undefined
        if (filho.visible && material && ['EspadaLamina', 'EspadaCabo', 'CaboBainha', 'BainhaKatana'].includes(material)) partes.push(material)
        if (filho.visible && /^vestimenta:(naMao|naBainha):/.test(filho.name)) partes.push(filho.name)
      })
      return partes
    },
    distanciaCamera: () => camera.position.distanceTo(controls.target),
    /** Câmera perto de uma casa, pras fotos dos efeitos (theta em graus, 0 = do lado das brancas). */
    aproximarDaCasa: (casa: string, raio = 4.5, theta = 0, inclinacao = 55) => {
      const { x, z } = squareToPos(casa)
      controls.target.set(x, 0.5, z)
      vista.colocarCamera({ raio, phi: THREE.MathUtils.degToRad(inclinacao), theta: THREE.MathUtils.degToRad(theta) })
      camera.lookAt(controls.target)
      controls.update()
    },
    /** Lance ou máquina ainda em andamento. */
    ocupado: () => vezDaMaquinaRef.current || andamento.lancesEmAndamento > 0,
    /** Só o lance animando, sem contar a vez da máquina (o vídeo da habilidade para quando a captura acaba). */
    lanceAndando: () => andamento.lancesEmAndamento > 0,
    /** O que a personalização mudada e os modelos que chegam fazem: no meio de um lance, espera ele terminar. */
    sincronizarDeFora: () => sincronizarForaDoLance(),
    /** As últimas etapas dos lances (etapaDoLance.ts): o lance que não termina diz onde parou. */
    etapasDoLance: () => ultimasEtapas(),
    /** Começa a anotar os sons pro vídeo da habilidade (`window.__somDoVideo`, como no da propaganda). */
    anotarSonsDoVideo: () => import('../app/propaganda/somDoVideo').then((m) => m.anotarSonsDoVideo()),
    /** Lado da câmera (z positivo = brancas perto da tela) e se ela ainda está girando. */
    camera: () => ({ z: camera.position.z, x: camera.position.x, girando: vista.girando(), coordenadaA: labelsGroup.children[0].position.z, distancia: camera.position.distanceTo(controls.target), distanciaIdeal: vista.distanciaQueEnquadra(), centro: controls.target.toArray() }),
    /** Como se a pessoa encostasse na câmera (no celular, todo toque conta): o 'start' dos controles. */
    pegarCamera: () => controls.dispatchEvent({ type: 'start' }),
    /** Onde a casa aparece no tabuleiro, em pixels da janela. */
    casaNaTela: (casa: string) => {
      const { x, z } = squareToPos(casa)
      const p = new THREE.Vector3(x, 0, z).project(camera)
      const r = renderer.domElement.getBoundingClientRect()
      return { x: r.left + ((p.x + 1) / 2) * r.width, y: r.top + ((1 - p.y) / 2) * r.height }
    },
    /** O navegador já liberou o som, e o som ambiente está tocando? */
    estadoDoSom: () => ({ destravado: somDestravado(), ambiente: ambienteTocando() }),
    /** Câmera na vista da tela inicial, resolução do desenho e sombras: o que a configuração muda. */
    cena: () => ({ menu: vista.emMenu(), resolucao: renderer.getPixelRatio(), sombras: dirLight.castShadow, arrastavel: controls.enabled, theta: vista.poseAtualDaCamera().theta }),
    /** Os programas da placa de vídeo (o nome e o começo da chave de cada um), e se a preparação dos efeitos já terminou. */
    /** A página sossegou: os modelos chegaram e a preparação dos programas (que sem placa de vídeo trava a página por
     * segundos) terminou, sem outra marcada. O teste que mede o tempo de tela espera por isto antes de medir. */
    paginaSossegada: () => modelosRPGResolvidos() && efeitosAquecidos(),
    /** Onde a preparação dos efeitos está (a etapa) e o que faltou, se uma espera passou do limite. */
    aquecimento: () => estadoDoAquecimento(),
    /** Quantos quadros a placa já desenhou: parado entre duas leituras, o desenho travou. */
    quadros: () => renderer.info.render.frame,
    programasDaPlaca: () => ({ aquecidos: efeitosAquecidos(), programas: (renderer.info.programs ?? []).map((p) => `${p.name}:${p.cacheKey.length}:${p.cacheKey.slice(0, 60)}`) }),
    /** Golpes de marreta em andamento. */
    marretadas: () => marretadas.size,
    /** A vez já é da máquina: da peça da pessoa parar até o fim do lance dela. */
    vezDaMaquina: () => vezDaMaquinaRef.current,
    sala: () => salaRef.current?.estado ?? null,
    /** A arena da habilidade: aberta agora, e se o tabuleiro (as coordenadas e todas as peças) está à vista. */
    arena: () => ({ aberta: chaoSemBeira(), tabuleiroAVista: labelsGroup.visible && piecesGroup.children.every((peca) => peca.visible) }),
    /** Cada peça do motor tem a sua peça 3D, do tipo/cor certos, na cena e no centro da casa — e nada sobrando. */
    problemasDoTabuleiro: () => {
      const problemas: string[] = []
      const casas = chessRef.current.board().flat().filter((c): c is NonNullable<typeof c> => !!c)
      for (const casa of casas) {
        const mesh = pieceMeshBySquare.get(casa.square)
        if (!mesh) {
          problemas.push(`sem peça 3D em ${casa.square}`)
          continue
        }
        if (mesh.userData.tipo !== casa.type || mesh.userData.cor !== casa.color) problemas.push(`peça errada em ${casa.square}`)
        if (mesh.parent !== piecesGroup) problemas.push(`peça de ${casa.square} fora da cena`)
        const alvo = squareToPosPeca(casa.square)
        const erro = Math.hypot(mesh.position.x - alvo.x, mesh.position.z - alvo.z)
        if (erro > 0.12) problemas.push(`peça de ${casa.square} fora do lugar (${erro.toFixed(2)})`)
      }
      if (pieceMeshBySquare.size !== casas.length) problemas.push(`mapa com ${pieceMeshBySquare.size} peças, motor com ${casas.length}`)
      if (piecesGroup.children.length !== casas.length) problemas.push(`cena com ${piecesGroup.children.length} peças, motor com ${casas.length}`)
      return problemas
    },
    /** O id da peça 3D da casa: o mesmo antes e depois diz que ela não foi montada de novo (a prévia da Loja). */
    idDaPeca: (casa: string) => pieceMeshBySquare.get(casa as Square)?.uuid ?? null,
    /** Clica numa casa como quem joga: seleciona a peça ou, fora da vez, faz ela recusar. */
    clicarCasa: (casa: string) => tentarSelecionar(casa as Square),
    /** Quanto a peça da casa está fora do centro dela e do giro de descanso. */
    descansoDaPeca: (casa: string) => {
      const mesh = pieceMeshBySquare.get(casa as Square)
      if (!mesh) return null
      const alvo = squareToPosPeca(casa as Square)
      return { distancia: Math.hypot(mesh.position.x - alvo.x, mesh.position.z - alvo.z), giro: Math.abs(diferencaAngular(mesh.rotation.y, rumoDeDescanso(mesh))) }
    },
    /** Joga como o jogador (clique na peça e na casa). Na captura, como com a escolha do golpe desligada (só pergunta
     * com duas habilidades ou mais), a não ser com `perguntarGolpe`: aí aparece "Como capturar?". */
    jogar: (de: string, para: string, perguntarGolpe = false) => {
      tentarSelecionar(de as Square)
      tentarMover(para as Square, { semPerguntarGolpe: !perguntarGolpe })
    },
    /** Responde a pergunta da promoção, como quem toca na peça. */
    escolherPromocao: (peca: PecaPromocao) => resolverPromocaoRef.current?.(peca),
    /** Escolhe a habilidade da captura, como quem toca no botão dela. */
    escolherHabilidade: (id: string) => resolverHabilidadeRef.current?.(id),
    /** Quantas peças estão com a arma pendurada nas costas (a luta de mãos com uma arma na mão, armaNasCostas.ts). */
    armasNasCostas: () => {
      let quantas = 0
      piecesGroup.traverse((o) => {
        if (o.name === 'armaNasCostas') quantas++
      })
      return quantas
    },
    /** A katana está na mão de alguma peça? (a que ficou fora, de um gesto cortado pelo lance) */
    katanasNaMao: () => piecesGroup.children.filter((peca) => (peca.userData.espadaRPG as { fora?: boolean } | undefined)?.fora).length,
    /** Tira a katana da bainha do peão da casa, como um gesto com ela que o lance cortou no meio. */
    /** Vigia a peça da casa até ela sair do tabuleiro: por onde passou, a cada 40 ms, em `window.__pecaVigiada` (o
     * Expansão a joga pra fora, o cavalo a joga longe, a lança a derruba ali mesmo). */
    vigiarPeca: (casa: string) => {
      const peca = pieceMeshBySquare.get(casa)
      const caminho: number[][] = []
      ;(window as unknown as { __pecaVigiada?: number[][] }).__pecaVigiada = caminho
      if (!peca) return false
      const olhar = window.setInterval(() => {
        caminho.push([peca.position.x, peca.position.y, peca.position.z])
        if (!peca.parent || caminho.length > 1500) window.clearInterval(olhar)
      }, 40)
      return true
    },
    sacarKatanaParaTeste: (casa: string) => {
      const peca = pieceMeshBySquare.get(casa)
      if (peca) mostrarEspadaRPG(peca, true)
    },
    /** As partes da personalização à vista na peça da casa (a da promoção, vestida parte por parte). */
    partesVisiveis: (casa: string) => {
      const partes = new Set<string>()
      pieceMeshBySquare.get(casa as Square)?.traverse((filho) => {
        if (typeof filho.userData.parte === 'string' && filho.visible) partes.add(filho.userData.parte)
      })
      return [...partes].sort()
    },
    lancesDoJogador: () => (chessRef.current.turn() === corHumanoRef.current ? chessRef.current.moves({ verbose: true }).map((m) => [m.from, m.to]) : []),
    fen: () => chessRef.current.fen(),
    /** O lance que a máquina dessa dificuldade escolhe na posição, sem mexer no tabuleiro. */
    lanceDaMaquina: (fen: string, dificuldade: Dificuldade) => escolherJogadaDaMaquina(new Chess(fen), livroRef.current, dificuldade),
    dificuldadeDaPartida: () => partidaAtualRef.current?.dificuldade ?? null,
    /** O que falta em cada habilidade do catálogo (vazio: tudo certo). */
    habilidadesIncompletas: () => habilidadesIncompletas(),
    /** "O golpe que pesa": quantas vezes o impacto congelou, o ambiente abafado e o tom dos golpes. */
    golpeQuePesa: () => ({ congelamentos: quantosCongelamentos(), ...estadoDoClimaDoSom() }),
    /** Começa uma partida de teste a partir de um PGN (não aparece nas partidas do jogador). */
    carregarTeste: (pgn: string, cor: 'w' | 'b', dificuldade?: PartidaXadrez['dificuldade'], ritmo?: Ritmo) => {
      const agora = Date.now()
      partidaAtualRef.current = {
        id: `teste-${agora}`,
        jogador: '__teste__',
        corJogador: cor,
        pgn,
        status: 'EM_ANDAMENTO',
        // a partida de teste conta como tendo bilhete: a taça mostra o prêmio como numa partida de verdade
        bilhete: true,
        criadaEm: agora,
        atualizadaEm: agora,
        ...(dificuldade ? { dificuldade } : {}),
        ...(ritmo ? { relogio: relogioNovo(ritmo) } : {}),
      }
      carregarPgn(pgn, cor)
    },
    /** O relógio da blitz: quanto resta a cada lado agora. */
    relogio: () => relogioRef.current?.salvo() ?? null,
    /** Muda o tempo que resta a um lado (pra testar o fim no tempo sem esperar minutos). */
    ajustarRelogio: (cor: 'w' | 'b', ms: number) => {
      if (relogioRef.current) relogioRef.current.restante[cor] = ms
    },
    /** A partida aberta, como está gravada. */
    partidaAtual: () => (partidaAtualRef.current ? { ...partidaAtualRef.current } : null),
  }
}
