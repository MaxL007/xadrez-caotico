# Xadrez Caótico

Jogo de xadrez 3D público (React + Vite + three.js + chess.js). Saiu de dentro do sistema Archonix em
2026-11-01. Este projeto não tem nenhuma ligação com o Archonix, o PC 35 ou dados da empresa, e tem de
continuar assim: nada de dados, nomes ou endereços da empresa aqui, porque o repositório é público.

## Regras de trabalho

- Responder em português.
- Só fazer push quando o usuário pedir.
- Enviar PushNotification ao terminar tarefas longas e antes de pedir uma decisão: o usuário costuma estar longe do PC.
- Nunca pedir, imprimir ou salvar senhas, tokens ou a PIMENTA.
- A pasta fica fora do OneDrive de propósito: dentro dele o Vite caía com EBUSY e os testes davam EPERM.

## Mapa

As pastas de `src` são por função:

- `catalogos/`: o que se edita à mão e o servidor também lê: `personalizacao.json` (partes, armas por peça, habilidades,
  preços da Loja), `conquistas.json` (o que cada conquista pede e paga) e
  `aparencia.json` (avatares e molduras). Mudou um deles, publica o servidor junto (`wrangler deploy`).
- `tabuleiro/`: a partida em 3D. `ChessBoard3D.tsx` junta as peças num `useEffect`: monta a cena, cria os módulos abaixo
  e liga as ações (`acoesRef` é a ponte do React pra cena). `casas.ts` tem as coordenadas e as texturas do tabuleiro;
  `ResultadoDaPartida.tsx`, `PainelDeLances.tsx`, `RelogioDaPartida.tsx`, `EscolhaDoNovoJogo.tsx` e
  `MenuDoAdversario.tsx` (bloquear/denunciar), o que aparece por cima dela. `ganchosDeTeste.ts` é o `window.__xadrez`,
  só em desenvolvimento.
  - `tabuleiro/compartilhar/`: as imagens do fim da partida (ver "As imagens do fim"): `fotosDoFim.ts` (as três, tiradas
    pelo renderizador do jogo), `poseDaRendicao.ts` (as cópias das peças e a pose) e `CompartilharPartida.tsx` (a escolha
    e o Compartilhar).
  - `tabuleiro/cena/`: `montarCena.ts` (desenho, luzes, mesa, casas, coordenadas, grupos e as qualidades) e
    `vistaDaCamera.ts` (o giro da câmera, as coordenadas que viram junto, o enquadramento e o ajuste de tamanho).
  - `tabuleiro/fluxo/`: `andamento.ts` (o que muda a cada lance: `geracao` invalida animações de um tabuleiro antigo,
    `lancesEmAndamento`, a fila da sala), `lanceAnimado.ts` (o lance com a luta, o roque e a promoção),
    `partidaContraMaquina.ts` (a vez da máquina e o relógio da blitz contra ela), `aulas.ts` (as aulas do iniciante),
    `replay.ts` (a partida terminada, lance a lance),
    `partidaOnline.ts` (o tabuleiro da
    partida entre pessoas e o relógio do servidor) e `useSalaOnline.ts` (a conexão ao vivo e a revanche). Cada módulo
    recebe o que usa num objeto (`dependencias`): o que é `let` compartilhado mora no `andamento`.
  - `tabuleiro/pecas/`: as peças. `modelosRPG.ts` (carregar os .glb, os clipes, a espada do peão), `geometricas.ts` (o
    boneco de madeira, se o modelo não carregar), `materiais.ts`, `montarPeca.ts` (a peça de uma casa), `vestimenta.ts`
    (o que as peças de quem joga vestem), `equipamentos.ts` (armaduras e armas em malha com esqueleto), `armaduraDoTirano.ts` (as partes da armadura do
    Tirano e as formas que as outras armaduras usam), `armaduraDoMedico.ts` (as do Médico da Peste), `formasDeArmadura.ts` (as formas que as armaduras novas dividem: a cúpula que abre na
    boca do chapéu, as cintas, os painéis, os punhos, os canos), `armaduraDoSamurai.ts`, `armaduraViking.ts`,
    `armaduraDoFarao.ts`, `armaduraSteampunk.ts`, `armaduraDoPirata.ts`, `armaduraTemplaria.ts`, `armaduraDoAssassino.ts`, `armaduraDoPaladino.ts`, `armaduraDoGatuno.ts`, `armaduraDaValquiria.ts`, `armaduraDoJester.ts` e `armaduraDoCenturiao.ts`, `capa.ts` (a capa de pano), `ossos.ts` (o
    IK de dois ossos), `expositor.ts`, `vitrine.ts`, `emblemas.ts` (os símbolos das habilidades) e `medalhao.ts` (o
    disco claro em que eles aparecem nos cartões).
  - `tabuleiro/animacoes/`: `movimento.ts` (andar, correr, virar, o salto do cavalo), `gestos.ts` (gestos, gesto
    amigável, comemoração, recusa e descanso), `queda.ts` (a vítima sumindo) e `cerimonias.ts`
    (a ascensão da promoção).
  - `tabuleiro/combate/`: `golpes.ts` (a espada do peão, o alcance, o impacto), `poderes.ts` (orbe, raio, onda),
    `marreta.ts` (marreta, machado e maça, com a peça presa), `efeitosDasArmas.ts` (os efeitos de cada arma) e
    `lutaSemArma.ts` (socos e chute), `nocaute.ts` (a vítima jogada pela força), `lancaDoCavalo.ts` (a estocada da
    lança), `martelosDoJuizo.ts` (os Martelos do Juízo da torre), `palmaCelestial.ts` (a Palma Celestial) e as habilidades (`habilidades.ts`, com um módulo pra cada uma que tem pose própria).
- `telas/`: `MenuXadrez.tsx` (tela inicial, painéis e a pergunta do nível), `PasseioInicial.tsx` (o passeio da primeira vez),
  `PainelDocumentos.tsx` (os termos, a privacidade e os créditos, em abas; ver "Termos, privacidade e registros"), `PainelConta.tsx`, `PainelAmigos.tsx`, `PainelPerfil.tsx`,
  `PainelConquistas.tsx`, `PainelLoja.tsx`, `PainelPersonalizacao.tsx`, `QrCode.tsx` e `ui/`. `ElementosDoJogador.tsx`
  tem o avatar com moldura, o ID e o placar que amigos e perfil dividem.
- `conta/`: `senha.ts` (PBKDF2 no aparelho; a fórmula do sal não pode mudar sem migrar as contas), `personalizacao.ts`, `colecoes.ts`
  (as coleções de armadura), `conquistas.ts`, `bilhete.ts`, `tutorial.ts` (o bônus das aulas), `aparencia.ts`, `foto.ts`, `presenca.ts`,
  `conviteDeAmizade.ts`, `titulos.ts` e
  `minhaAparencia.ts` (o avatar e a moldura da conta, pro cartão da tela inicial).
- `dados/`: `db.ts` (salva primeiro no aparelho, IndexedDB com um banco por conta, e depois na nuvem, com fila),
  `servidor.ts` (chamadas ao servidor e sessão), `salaAoVivo.ts` (WebSocket da partida, com reconexão; o token vai como
  subprotocolo), `procuraOnline.ts` (a busca de adversário online) e os repositórios das partidas e do aprendizado.
- `jogo/` (regras, a máquina, `mestre.ts` com o Stockfish, o livro de aberturas, `rating.ts`, `nivelContraMaquina.ts` e as configurações), `som/sons.ts`,
  `textos/idiomas.ts` (e `maiusculas.ts`) e `app/`
  (`aplicativo.ts`, o jogo instalado como aplicativo: service worker, instalar, versão nova; `registroDeErros.ts`;
  `modoAvancado.ts`, o que está pronto mas trancado; `propaganda/`, o vídeo de propaganda; e utilidades).
- `worker/src/index.ts` (rotas), `conta.ts` (senhas e limites), `sala.ts` (Durable Object, o árbitro).
- A maiúscula vai no começo de cada texto e de cada frase; o resto segue as regras normais (pedido do usuário, 11/12, no
  lugar da maiúscula em toda palavra de 9/12): "Novo jogo", "Criar uma conta", "Metamorfo". `comMaiusculas`
  (`textos/maiusculas.ts`) entra no `tradutor` antes dos valores (o nome de quem joga, o ID e o link ficam como foram
  escritos), nos textos da privacidade e nos avisos do servidor (`worker/src/push.ts`, o texto inteiro com uma marca no
  lugar dos nomes). Não ganha maiúscula o texto que começa com número ou campo ("{nome} chamou você"), as casas (e4) nem
  os pedaços que entram no meio de outra frase (`MEIO_DE_FRASE` no `tradutor`: "brancas", "e mais {n}"). Os textos se
  escrevem já como devem aparecer: nomes próprios (Loja, Xadrez Caótico, as habilidades e os títulos) com maiúscula, o
  resto em minúscula. Nada de `uppercase` nas classes: os títulos também seguem a regra.
- O texto que falta (a chave montada por nome que não existe no idioma) não quebra a tela: o `tradutor` mostra o do
  português, ou a própria chave, e manda pro registro de erros ("texto que falta: <chave>"). Antes, o `undefined` ia pro
  `comMaiusculas` e derrubava o React inteiro. Os testes no happy-dom usam o `tradutor` de verdade, não um `(k) => k`.
- O registro de erros pelo celular: o `.github/workflows/erros.yml` (Actions → "Ver os erros do jogo") imprime os mais
  recentes no log. A pilha vem do código publicado: o arquivo grande é o `assets/ChessBoard3D-<hash>.js` do site.

## Nomes das contas

- O nome vale exatamente como foi escrito (pedido do usuário, 1/12): "Ana", "ana", "ana silva" e "ana.silva" são contas
  diferentes; só o nome idêntico é recusado (`nome-em-uso`). O ID de jogador é que é único pra achar alguém. A coluna
  única `nome_busca` guarda o nome exato (sem os espaços das pontas, em NFC; `nomeExato`), e `nome_parecido` (sem acento,
  em minúsculas; `nomeParecido`, migração 0019, sem ser única) acha a conta ao entrar, recuperar a senha e convidar pelo
  nome quando só uma conta tem aquele nome parecido; com duas ou mais, só o nome exato acha (`contaPeloNome`). As
  tentativas de senha contam pelo nome parecido.
- Nome novo só com letras do alfabeto latino (com ou sem acento), algarismos de 0 a 9, espaço, ponto, hífen e sublinhado,
  de 3 a 20 (`nomeNovoValido`; os outros alfabetos ficam bloqueados por ora, pra ninguém imitar um nome com uma letra
  igual de outro alfabeto). Entrar aceita a regra antiga (`nomeValido`).
- O sal da chave da senha (no aparelho, `src/conta/senha.ts`) continua sendo o nome parecido: mudar invalidaria as
  senhas de todo mundo, e cada conta tem o sal próprio no servidor.

## Amigos

- Cada conta tem um `id_jogador` público de 8 caracteres. É o único identificador que o cliente vê: o `id` interno
  nunca sai do servidor. Convite por nome só acha o nome exato, e o ID ganha de um nome igual a ele.
- `amizades` tem uma linha por par. Aceitar é convidar de volta; recusar, cancelar e remover apagam a linha.
- Partida só entre amigos aceitos, e os dois lugares têm dono desde a criação (`status: 'aguardando'`). Não existe link
  nem código de partida. Quem chamou pode cancelar, e o amigo pode recusar (`status: 'recusada'`).
- Convite de amizade por link e QR Code (`src/conta/conviteDeAmizade.ts`): o link é `?convite=<codigo_convite>`, um
  código secreto de 12 caracteres, sorteado na primeira vez que a pessoa abre Amigos e o mesmo até ela gerar outro
  ("Gerar novo link", com confirmação: `POST /amigos/convite/novo`, 5 por hora; pedido do usuário, 5/12, pro link que
  vaza num grupo grande). O antigo e o QR Code dele deixam de valer na hora; os pedidos que ele já fez continuam em
  Convites enviados. Não pode ser o ID público:
  com ele, qualquer um forjaria o convite de qualquer pessoa. Quem abre o link recebe o pedido do dono do código
  (`POST /amigos/convite`) e confirma ou recusa; sem conta, o código fica no aparelho e vai ao entrar ou criar a conta.
  `GET /convites/<código>` mostra quem convidou, sem sessão. O QR Code é o mesmo link: a câmera do celular abre o site,
  e a do jogo lê em Amigos (`QrCode.tsx`: o leitor do navegador quando há, senão o jsQR, baixado só nessa hora).
- Todo pedido de amizade novo vira aviso na tela inicial, uma vez por pedido (`pedidosAvisados`, no aparelho); tocar
  abre Amigos, onde os pedidos ficam no topo com Confirmar e Recusar.
- O aceite também avisa (pedido do usuário, 5/12: quem convidou só descobria abrindo Amigos). `amizades.aceita_em` e
  `aceita_por` (migração 0021) guardam quem fez a amizade valer: quem confirmou o pedido, ou quem abriu o link de alguém
  que já tinha convidado. O outro lado recebe o aviso com o jogo fechado (`amizade-aceita`) e, por uma semana, a lista
  de amigos traz `aceitouEm` nesse amigo: a tela inicial avisa uma vez por aceite (`aceitesAvisados`, a marca é o ID e
  a hora). As amizades de antes da 0021 não têm a hora e não avisam.
- O pedido sem resposta vence em 30 dias (pedido do usuário, 5/12; `PEDIDO_DE_AMIZADE_VALE_MS`, em conta.ts): a limpeza
  diária apaga, e até lá ele já não aparece nas listas, não ocupa a vaga de quem convidou (`exigirVaga`) e sai na hora
  em que um dos dois convida de novo (`ligacaoEntre`), pra o pedido novo entrar no lugar. As duas listas mostram o
  prazo de cada pedido (`expiraEm`: "expira em N dias").
- `testar-servidor` confere as rotas (o aceite, o link novo, o pedido vencido, envelhecido direto no banco) e
  `testar-adversario-automatico`, a tela: o aviso do aceite só pra quem convidou e uma vez só, o prazo e o link novo.
- O registro de lances na partida online (bug visto pelo usuário, 28/11): o nosso lance entra no tabuleiro no clique e a
  confirmação do servidor vem depois. Um estado da sala que chegava nesse meio-tempo (o adversário entrando ou saindo)
  ainda sem o lance fazia o tabuleiro ser remontado: o lance sumia do registro e voltava com a confirmação, a peça
  andando duas vezes. Agora, se o estado é o nosso tabuleiro sem o nosso último lance (`meuLanceAindaNaoConfirmado`, em
  partidaOnline.ts), o tabuleiro fica; sem a confirmação em 5 s, remonta do servidor.
- "Novo jogo" numa partida amistosa chama o mesmo amigo (`/salas/<código>/revanche`), não a máquina. O aviso chega pela
  conexão da partida aberta; se os dois pedem, o segundo entra na partida do primeiro.
- O menu confere `/amigos` a cada 15 s (`useAmigos`), só com a aba à vista: conta nos 100 mil pedidos por dia. Com um
  convite de partida novo (nos primeiros 3 minutos dele), confere a cada 2 s, e na volta pro jogo confere na hora; o
  convite que some fecha o aviso dele na bandeja. Quem cancela o convite espera esses 2 s ("Cancelando…") antes de sair:
  o convite some pros dois quase juntos (pedido do usuário, 28/11: pro amigo demorava até 15 s). Push não serve pra isso:
  o Chrome exige que todo push mostre um aviso. Durante
  uma partida não confere; a novidade aparece ao voltar ao menu.
- A bolinha verde (`src/conta/presenca.ts`): com a conta aberta e o jogo à vista, o aparelho manda `POST /presenca` a
  cada minuto, em qualquer tela; ao esconder a aba ou fechar, manda `/presenca/sair` pelo `sendBeacon` (o token vai no
  corpo, porque o beacon não manda cabeçalho). Online é `usuarios.visto_em` de menos de 2,5 min, e o servidor grava no
  máximo a cada 45 s. Só amigo aceito vê.
- O perfil do amigo tem a aba Conquistas: as recebidas e o progresso que o aparelho dele contou
  (`POST /conquistas/progresso`, só quando muda). O servidor guarda o maior de cada medida, pra um aparelho novo que
  ainda não baixou as partidas não apagar o que já foi contado.
- A tela (`PainelAmigos.tsx`, refeita a pedido do usuário, 14/12) tem duas abas (`data-aba-amigos`):
  - Amigos: o cartão "Esperando você" (`data-pedidos`: os pedidos de amizade, `data-pedido`, e as partidas chamadas,
    `data-partida-recebida`), as partidas abertas, a lista e os bloqueados. A lista põe quem está online primeiro, depois
    pelo nome; cada linha tem o avatar com a bolinha (`data-online`), o selo Novo (`aceitouEm`), o rating das ranqueadas
    (`data-rating-do-amigo`), o título e o "Desafiar" (`data-desafiar`), que abre a amistosa embaixo dele
    (`data-escolha-da-amistosa`). Tocar no resto da linha abre o perfil (nome acessível "Ver perfil de <nome>"). Com
    mais de 6 amigos, aparece a busca. `GET /amigos` manda o título e o rating de cada amigo, e o perfil, o título.
  - Adicionar: o link e o QR Code, a câmera, o convite pelo nome ou ID, o ID e os convites enviados (`data-enviado`).
  - A aba segue a lista até a pessoa mexer numa delas (tocar ou focar algo dentro): quem não tem ninguém abre em
    Adicionar, e o primeiro pedido a leva pra Amigos; depois de mexer, a lista que volta a cada 15 s não troca a aba (o
    selo vermelho da aba Amigos conta o que espera resposta). O QR Code lido que vira pedido leva pra Amigos, com o
    aviso no alto (`data-aviso-convite`). Ao abrir, o painel pede a lista na hora (a do menu pode ter 15 s).
  - O perfil do amigo: o avatar grande com o título e o status, a amistosa em dourado e o placar entre vocês
    (`data-entre-voces="<minhas>-<dele>-<empates>"`).
  - Conferida fora do navegador: o painel de verdade empacotado com o esbuild-wasm e um servidor de mentira, rodado no
    happy-dom (`~/.cache/xadrez-ferramentas`, que tem um package.json pra um `npm install` não apagar os outros
    pacotes).

## Tela inicial

- Refeita em 5/12 (pedido do usuário). O fundo é o tabuleiro 3D, com a câmera dando a volta devagar
  (`atualizarVoltaDoMenu` em `vistaDaCamera.ts`, uma volta a cada 2 min; a distância acompanha a largura do tabuleiro
  girado, `raioDoMenu`, pra ele caber no celular em pé). Com "Menos movimento" (ou o pedido do sistema) a câmera fica
  parada; no navegador automático dos testes também, a não ser com `window.__comVoltaNoMenu` (o
  `testar-passeio-e-configuracoes` confere as duas coisas). Mudar o tamanho da tela mantém o ponto da volta.
- Em cima, o cartão de quem joga (`CartaoDoJogador`): avatar com moldura, nome, título escolhido e saldo com o "+N a
  receber". Tocar abre o Perfil (nome acessível "Perfil", `data-passeio="perfil"`). Sem conta, "Convidado" e o botão
  Entrar ao lado. A sessão só tem o id e o nome: o avatar e a moldura vêm de `conta/minhaAparencia.ts`, uma cópia no
  aparelho que a conferência da visita (`conferirMeuTitulo`) e o Perfil mantêm em dia. O instalar/atualizar fica no
  outro canto de cima, e os avisos flutuantes (vitória paga, conquista, pedido, aceite, link) logo abaixo do cartão.
- Embaixo, o botão grande: com partida em andamento, "Continuar" com o lance e a máquina (ou o ritmo da blitz) embaixo
  (`partidaEmAndamento`, a mesma que ele retoma; nome acessível "Continuar partida") e o "Novo jogo" menor; sem partida,
  "Jogar", que é o novo jogo. Os testes acham o novo jogo por `[data-novo-jogo]` (o que estiver na tela).
- Duas ou mais partidas em andamento (pedido do usuário, 2/1/2027: escolher qual retomar): o Continuar leva a mais
  recente, e ao lado do "Novo jogo" aparece "Outras partidas (N)" (`data-outras-partidas`), que abre o painel com todas
  (`data-partidas-em-andamento`; cada uma, `data-partida-em-andamento`, com a cor, o lance, o adversário e há quanto
  tempo). O MenuXadrez recebe a lista (`partidasEmAndamento`), e `handleContinuar` retoma a escolhida.
- As Configurações em cinco grupos (pedido do usuário, 2/1/2027: nas telas menores, os textos quebravam): Conta e avisos,
  Jogo, Som e vibração, Tela, Ajuda e informações (`SecaoDasConfiguracoes`, `data-secao-config`, cada uma num cartão).
  Cada linha (`Linha`) quebra: o título fica com a largura que precisa, e o controle desce pra linha de baixo quando não
  cabe ao lado, sem cortar o texto; o painel tem menos margem no celular.
- A escolha do novo jogo (`EscolhaDoNovoJogo.tsx`) não começa a partida ao tocar na cor (pedido do usuário, 13/12): a cor
  é um botão de escolha (`role="radio"`, lembrada em `config.cor`), e a partida começa no "Iniciar partida"
  (`data-iniciar-partida`; na revanche, "Chamar <nome>"), com o resumo do que foi escolhido em cima
  (`data-resumo-do-novo-jogo`). Os testes escolhem a cor pelo radio e tocam no `[data-iniciar-partida]`.
- O tabuleiro da tela inicial veste as duas cores (pedido do usuário, 13/12: a tela mais viva): as brancas com o bloco
  das brancas da Personalização e as pretas com o das pretas (`naTelaInicial` em `sincronizarPecas`: sem partida, sala,
  replay, prévia, aula nem vestimenta de teste).
- A barra de atalhos (`data-barra-do-menu`, cada botão com `data-atalho`): Amigos (o selo das novidades e quantos
  amigos estão online), Loja, Personalização, Conquistas e Configurações. Conquistas e Configurações abrem painéis
  próprios, e só ali ficam: o Perfil não os repete (pedido do usuário, 6/12). A conta (sair, trocar a senha, excluir)
  mora nas Configurações (`data-abrir-conta`), já que o botão do nome no canto saiu; a conta, a privacidade e as
  conquistas voltam pra tela de onde foram abertas (`abrirPorCima`, `voltarPara`).
- Celular em pé: o título logo acima da faixa do tabuleiro. Tela baixa (celular deitado): o título no alto e o botão de
  jogar ao lado da barra.
- A tela de carregamento (pedido do usuário, 13/12: nada de carregar no escuro; uma batalha entre as peças, uma de
  frente pra outra; refeita no mesmo dia, mais dinâmica e com as peças fiéis às do jogo, com as armas). Mora toda no
  `index.html` (CSS e um script comum, sem módulo), pra aparecer antes de qualquer código do jogo, com a barra e as dicas
  nos três idiomas (lê o `xadrez:config`). As fontes do Google não seguram a página (`media="print"`).
  - Três duelos num laço de 12 s (`CICLO`), de pose em pose como no anime (a pose parada tremendo em dois, o estalo
    entre elas, o choque com o clarão, a onda, as faíscas e a câmera tremendo): os peões de katana (o mortal da preta e
    o golpe de cima travado na lâmina branca), a torre branca de marreta contra o cavalo preto de lança (ele empina, ela
    pula e afunda a marreta no chão na frente dele, depois o choque das armas) e o bispo branco de cajado contra a dama
    preta de cristal (os dois raios se empurrando, `DISPUTA`, até a explosão; entram e saem por portais). No fim os
    peões voltam, e o laço emenda.
  - As peças copiam os modelos (as cores de `materiaisPorFaccao`, a cabeça redonda, o tronco em trapézio, os ombros, o
    chapéu de cada uma, a capa da dama e do rei, o cavaleiro no cavalo) e as armas de `equipamentos.ts` e
    `armasDaTorre.ts`. Cada uma é uma árvore de divs com o pivô de cada parte (`humano`, `cavalo`), os desenhos em SVG
    nas folhas, e as poses (`POSES`) giram as partes. As pretas ficam num `.espelho` (`scaleX(-1)`): a coreografia é
    escrita como se viessem da esquerda. As contas de onde a ponta da arma está (`pontoNaCena`, `encaixar`,
    `mirarNoChao`) acertam os choques.
  - Tudo anda pelo `element.animate` em `transform` e `opacity` de divs, que o navegador toca fora da linha
    principal: não engasga enquanto o jogo prepara os programas. (Animação de CSS em partes de um SVG rodaria na linha
    principal.) As tropas ficam atrás, um par de cada peça, e cada par cai no lugar quando o modelo dela chega (`peca()`).
  - O som (pedido do usuário, 14/12): sintetizado na hora, como os do jogo (nada a baixar), e preso aos golpes. Cada
    momento é um `som(t, nome)` ao lado do efeito dele, no tempo do laço (as katanas, o aço raspando, os saltos, os
    cascos saindo do `galope`, o relincho, a marretada, o choque das armas, os portais, a carga, os raios e a explosão),
    o tambor a cada duelo e o vento de fundo; as tropas caem com um baque (`somAgora`). `TOCAR` copia as receitas de
    `sons.ts` (o `sopro`, o `tom`, o `sino`, o relincho) e a cadeia de saída dele, com o volume geral pela metade.
    Respeita o som, o volume, os efeitos e o ambiente das Configurações; com "Menos movimento", só o vento. O que vem
    pela frente é agendado 1,5 s antes no relógio do som, lido no da animação da câmera (`relogioDaLuta`), pra tocar
    mesmo com a página travada preparando os efeitos; o que passou não toca. O navegador só deixa tocar depois de um
    toque: tenta ao abrir e, sem a permissão, começa no primeiro toque (`destravar`). A aba escondida cala; no fim,
    apaga em meio segundo com a tela e fecha o contexto. Conferido fora do navegador, num AudioContext de mentira: os
    tempos de cada som no laço, o toque que destrava, a página travada, o calmo, o som desligado e o fechamento.
  O jogo conta o andamento por `src/app/carregamento.ts` (`window.__carregamento`): o código chegou (`main.tsx`), o
  tabuleiro montou e as peças começaram, cada um dos 6 modelos (`modelosRPG.ts`), os modelos todos e, com eles, a
  preparação dos programas (`aquecerEfeitos`). A tela sai quando os modelos chegaram e a preparação depois deles
  terminou, ou 25 s depois do tabuleiro montar; sem o código em 45 s, oferece Recarregar. Com "Menos movimento" (ou o
  pedido do sistema), o desenho fica parado nas lâminas travadas do primeiro choque. O navegador automático dos testes
  nem monta a luta e a tira quando o tabuleiro monta, a não ser com `window.__comCarregamento`. Conferida fora do
  navegador: o script num DOM falso, com as animações amostradas e os quadros desenhados em PNG.

## A tela da partida

- Nas cores do jogo (pedido do usuário, 13/12: melhorar a tela da partida), como o menu e o novo jogo: tudo por cima do
  tabuleiro é o vidro escuro com o fio dourado (`VIDRO`, `BOTAO_DA_PARTIDA` em ChessBoard3D). No alto, o Menu (ou
  Voltar) com o ícone, a placa de quem joga com a cor dele (`PlacaDoJogador`) e o título, e as ações com ícone
  (Dica, Desfazer, o Novo jogo em dourado cheio, `BOTAO_DOURADO`); embaixo, a
  situação (vermelha no xeque) e o "Contra <nome>", e os cartões que pedem resposta (o convite, o empate, a revanche,
  `CARTAO_DA_PARTIDA`). A escolha da promoção também é escura e dourada. Uma sombra leve no alto e embaixo deixa os
  botões legíveis em cima de qualquer casa. Cada elemento leva uma cor só de cada propriedade (borda, texto, sombra):
  duas da mesma, quem ganha é a ordem do CSS do Tailwind, não a das classes. Nada de `backdrop-blur` nos botões: cada camada desfocada por cima do 3D é refeita a cada
  quadro, o que pesa no celular; o fundo é só mais opaco.
- O Menu da partida (pedido do usuário, 2/1/2027; `MenuDaPartida` em ChessBoard3D): o botão do canto abre a lista
  (`data-menu-da-partida`, `aria-haspopup="menu"`) com o Menu inicial (ou "Voltar ao perfil", `data-ir-ao-menu`), o
  "Pedir empate" (`data-pedir-empate`) e o Desistir (`data-desistir`, com a confirmação ali mesmo). Saíram os botões
  soltos de desistir e de empate: tiram espaço do tabuleiro no celular, e desistir sem querer ficou mais difícil; a Dica e
  o Desfazer continuam à vista, porque quem aprende usa o tempo todo. Sem empate nem desistência (a partida acabada, o
  replay, a aula), o botão vai direto pro menu, como antes. Os testes usam `irAoMenu` e `abrirMenuDaPartida` (copiados em
  cada teste que precisa).
- As peças guardadas (pedido do usuário, 2/1/2027: entrar e sair da partida mais rápido). Montar o tabuleiro de novo
  (`sincronizarPecas(true)`: a partida nova, o Continuar, a volta pro menu) jogava fora as 32 peças vestidas e montava
  todas de novo (uns 100 ms cada uma com armadura pesada). Agora a peça que sai vai pro armário (`guardarNoArmario`: no
  descanso, sem as marcas de captura, fora da cena), pela chave tipo, cor e vestimenta, e a que entra sai de lá
  (`tirarDoArmario`) quando a roupa é a mesma; só a que não está lá é montada. Cabem `LUGARES_NO_ARMARIO` (32); a mais
  antiga é solta (`soltarPeca`). O armário esvazia quando o tabuleiro sai. Custa a memória de até 32 peças vestidas a
  mais. Na tela, ainda não medido.
- Os símbolos sobre as peças (pedido do usuário, 14/12: facilitar a identificação de cada peça; `cena/simbolosDasPecas.ts`).
  - O desenho de cada peça é o do registro de lances (`FORMAS`, em IconeDaPeca), num atlas só: claro com o contorno
    dourado nas brancas, escuro com o contorno dourado nas pretas, com um halo escuro pra ler em cima de qualquer casa.
  - Uma malha instanciada só, cada cópia virada pra câmera e ordenada de trás pra frente, sem luz nova. Fica logo acima
    do que a cabeça carrega (o alto é medido uma vez por peça, cor e vestimenta, só nos vértices presos à cabeça) e
    acompanha a cabeça. A peça escolhida tem o símbolo maior e mais claro.
  - Só com partida, aula ou replay à vista. Somem na tela inicial, na prévia da Loja, nas lutas (`comecarLuta` e
    `terminarLuta`) e na promoção (`focarNaAscensao` e `soltarFoco`); também nas peças em pose de habilidade,
    capturadas, imóveis, na arena, fora do coliseu ou afundando.
  - Nas Configurações, "Símbolos sobre as peças" (`config.simbolos`): Sempre, Só na peça escolhida ou Desligado. Sem
    escolha, segue o nível (`modoDosSimbolos`: o avançado vê só o da peça escolhida).
  - Ainda não conferido na tela: o tamanho (`TAMANHO`) e a folga acima da cabeça (`FOLGA`) podem pedir ajuste.
- As peças capturadas na mesa (pedido do usuário, 18/12; `cena/pecasCapturadas.ts`): as peças de verdade, vestidas, a
  70% do tamanho e paradas numa pose do descanso, viradas pra quem joga. Ficam do lado de quem capturou: com a tela em
  pé, em fila na mesa atrás da última fileira dele (a câmera se afasta pra caber a largura e sobra mesa ali), as peças
  numa fila e os peões em outra, atrás; deitada (a partir de 0,95 de largura por altura), em colunas do lado direito de
  quem capturou, puxadas pra metade de lá (a de cá sai da tela). A ordem é dama, torres, bispos, cavalos e peões, da
  esquerda pra direita de quem joga.
  - Saem do registro de lances (`capturadasNaPartida`); o +N (`materialAMais`, pelo tabuleiro: com a promoção, conta a
    peça nova) fica logo depois da primeira fila de quem está na frente, num desenho que vira pra câmera. Nas aulas,
    sem o +N.
  - `sincronizarPecas` as acerta: a nova sobe da mesa, a que sai (o Desfazer) afunda nela e as outras deslizam; o
    tabuleiro montado de novo as põe na hora. A tela que vira e a câmera que troca de lado as fazem deslizar. Somem na
    prévia da Loja e na propaganda (`escolhasDaPrevia`); a arena as esconde como o resto.
  - Têm a sombra de contato na mesa (`chaoDaSombra` e `pesNoChao`, em `sombraDeContato.ts`). Conferido fora do
    navegador: os lugares projetados na câmera da partida em vários formatos e o subir, deslizar e afundar.
- O resultado espera o último lance (bug visto pelo usuário, 26/12: na partida entre amigos, a vitória e a derrota
  apareciam no meio da habilidade). O lance entra no motor no começo da animação, e o fim do servidor chega logo depois
  dele: o `atualizarStatusTexto` que ele chamava já via o mate. Agora, com um lance andando ou na fila
  (`lancesEmAndamento`, `animandoDaSala`, `filaDaSala`) e a partida acabada, `atualizarStatusTexto` não mostra o fim (o
  resultado, o som e a comemoração): o fim de cada lance o chama de novo. A desistência e o tempo que chegam no meio
  (`receberFimDaSala`) esperam em `fimEsperando` e saem em `processarFilaDaSala`, com a fila vazia. Conferido fora do
  navegador, com o `partidaOnline.ts` de verdade e um lance falso que demora.
- A vez em destaque (pedido do usuário, 26/12: deixar mais claro de quem é a vez). `vez` (no ChessBoard3D, acertado em
  `atualizarStatusTexto`) diz se a vez é de quem joga e a cor. Na sua vez, a situação embaixo vira o dourado cheio
  (maior, em negrito, brilhando devagar com `.brilho-da-vez`, em index.css: só a opacidade de uma camada com a sombra pulsa, sem
  repintar; parado com "Menos movimento") e a placa de cima acende (`data-sua-vez`); na do outro, o vidro de sempre. A bolinha antes do texto
  é a cor de quem joga agora; no xeque, continua vermelho. `data-vez="minha|outro"` no texto.
- O tabuleiro conferido antes de cada lance (bug visto pelo usuário, 18/12: no Ás, o bispo capturado sacou e levou a
  bolada como um cavalo; fora do navegador, a simulação saiu certa em todos os casos). `conferirOTabuleiro`, em
  lanceAnimado, compara cada casa do motor com a peça do mapa casa → peça: tipo e cor errados, ou peça a mais, refaz as
  peças (`sincronizarPecas`); a de pé longe da casa (mais de 0,45) volta pra ela. O que não batia vai pro registro de
  erros ("tabuleiro diferente do motor"), pra achar a causa.
- O lance que não terminava (visto no CI, 26/12: o mate com a Expansão desenhado no processador às vezes ficava andando
  pra sempre, sem erro; no mesmo commit, passava num ramo em 36 s). Um caminho que dava nisso: a sincronização vinda de
  fora do lance (`revestir`, a personalização mudada, e os modelos das peças chegando, o que no celular lento pode cair
  na primeira captura) no meio dele. O motor já tem a peça na casa nova, então a sincronização criava outra ali e tirava
  da cena a que lutava e a vítima; a habilidade e o voo paravam sem avisar o lance. Agora `sincronizarForaDoLance` espera
  o lance terminar (o laço confere a marca), e o voo da vítima tirada da cena segue o lance (`aoTerminar`). Cada etapa
  anota em `fluxo/etapaDoLance.ts` (`marcarEtapa`: o lance, chegando perto, a habilidade, o voo, o fim): o "lance preso"
  da vigia leva as últimas pro registro de erros, e o teste que espera o lance as mostra (`etapasDoLance`). O
  `testar-golpe-que-pesa` sincroniza de fora no meio da Expansão (`sincronizarDeFora`). Se voltar a prender, as etapas
  dizem onde.

## Primeira vez: o nível, as aulas e as ajudas

- Pedido do usuário, 9/12 (ensinar quem ainda não sabe; quem é profissional joga contra o Mestre). Na primeira vez, antes
  do passeio, a pergunta "Quanto você já sabe de xadrez?" (`PerguntaDoNivel`, em MenuXadrez.tsx; `config.nivel`).
  `PADROES_DO_NIVEL` (configXadrez.ts) dá o que cada resposta muda: Iniciante, a máquina fácil e as ajudas, e abre as
  aulas na hora (o passeio vem na volta pro menu); Intermediário, a intermediária sem ajudas; Avançado, o Mestre. Quem já
  jogou ou já viu o passeio não é perguntado (sem `nivel`, nenhum marcado nas Configurações). As Configurações têm o
  nível, as ajudas e "Ver as aulas". O navegador automático não vê a pergunta, a não ser com `window.__comPerguntaDoNivel`.
- As aulas (`tabuleiro/fluxo/aulas.ts`, cartão em `CartaoDaAula.tsx`): 10 posições no próprio tabuleiro, com as peças e as
  lutas de verdade: o peão, a torre, o bispo, a dama e o cavalo (capturar os peões pretos, sem rei: o chess.js aceita com
  `load(fen, { skipValidation: true })`, e os lances valem), o xeque, o mate, o roque, a promoção e um desafio (mate em
  1). As pretas não jogam: depois de cada lance, `passarAVezDeVolta` devolve a vez às brancas. Cada aula tem um limite
  de lances; passou sem o objetivo, falha e dá "Tentar de novo". Sem pular (o bônus é de quem passou por todas; sair é
  pelo Menu). Na aula não há partida (`partidaAtualRef` vazia, `aulaRef` no lugar): a seleção não olha o fim de jogo (a
  posição sem rei conta como material insuficiente), a máquina não joga e o golpe da captura não é perguntado.
  `novoTabuleiro` encerra a aula.
- O bônus das aulas (pedido do usuário, 9/12): 20 óticoins, uma vez por conta (`POST /tutorial/concluir`,
  `usuarios.tutorial_pago_em`, migração 0022). Concluir a última aula anota no aparelho (`conta/tutorial.ts`) e já pede;
  sem conta ou sem internet, o menu pede quando der e avisa (`data-aviso-bonus-das-aulas`).
- As ajudas (`config.ajudas`), só contra a máquina e na vez de quem joga: a peça em perigo com um anel vermelho e o aviso
  embaixo (`pecasEmPerigo`, em engine.ts: atacada e sem defesa, ou atacada por uma mais barata; o rei fica de fora), em
  qualquer dificuldade; a Dica (`lanceDaDica`, a busca de 3 lances em 0,9 s: com meio segundo, no celular, sugeria g4 na
  abertura; a peça fica escolhida só com a casa da dica) e o Desfazer (o seu lance e o da máquina), só no Fácil e no
  Intermediário sem relógio, porque a vitória paga óticoins. `testar-passeio-e-configuracoes` confere a pergunta, as
  10 aulas (e uma que falha) e as ajudas.

## Perfil

- A tela inicial ocupa a página inteira (`ocupaATela`). A partida não: quando a tela muda de formato no meio do giro da
  câmera, o `onResize` refaz o destino, senão o tabuleiro fica pequeno no celular.
- Molduras estão trancadas: só a conta com `usuarios.tudo_liberado = 1` coloca uma, e o servidor confere
  (`moldura-bloqueada`). Liga-se direto no banco, nunca pelo site:
  `npx wrangler d1 execute xadrez-caotico --remote --command "UPDATE usuarios SET tudo_liberado = 1 WHERE nome_busca = '<nome exato>'"`.
  Quem liga qual conta fica fora do repositório, que é público. Pelo ID de jogador (o de 8 letras do perfil):
  `... SET tudo_liberado = 1 WHERE id_jogador = '<ID>'`. A marca libera tudo: molduras, armaduras, montarias, armas e
  habilidades (serve pra quem ajuda a testar o jogo). Pelo celular, sem o wrangler: disparar o
  `.github/workflows/liberar.yml` (Actions → "Liberar tudo pra uma conta") com o ID na entrada; ele confere o formato,
  esconde o ID no log, roda o `UPDATE` com os segredos do Cloudflare e falha se a conta não existir.
- `usuarios.avatar` é uma sugestão do jogo (`peao-brancas`) ou a foto (`foto:<versão>`), e `moldura` é só o id. As listas
  válidas ficam em `src/catalogos/aparencia.json`, que o Worker também importa: moldura nova entra ali e em `ANEL_DA_MOLDURA`.
- A foto é recortada e reduzida no aparelho (`src/conta/foto.ts`) e fica na tabela `fotos`. O servidor só aceita JPEG até
  60 KB em base64. `GET /fotos/<ID>` é aberto, porque uma `<img>` não manda sessão: quem tem o ID vê a foto.
- Os avatares sugeridos em `public/avatares` saem dos modelos das peças: `node scripts/gerar-avatares.mjs`, com o site de
  desenvolvimento no ar. As cores em `scripts/avatares/retratos.js` copiam as de `materiaisPorFaccao`.
- O Perfil é só de quem joga (pedido do usuário, 6/12: as Conquistas e as Configurações repetiam os atalhos): a foto,
  o nome com o título em uso embaixo (como no cartão da tela inicial), o ID e as óticoins; depois, o resumo das
  conquistas (`data-resumo-das-conquistas`: quantas saíram, a barra e a mais perto de sair, `maisPerto` em
  conta/conquistas.ts, com a `BarraDaConquista` da Loja), cujo "Ver todas" abre a tela do atalho Conquistas, e o Voltar
  dela volta pro Perfil. Embaixo, duas seções recolhíveis (pedido do usuário, 26/11): Partidas e Títulos. Na primeira
  vez, recolhidas; depois, cada uma abre como a pessoa deixou (`xadrezCaotico:secoesDoPerfil`, no aparelho). O placar
  de números saiu do Perfil (pedido do usuário, 26/11: "Retire essa parte"): cada filtro das partidas já diz quantas
  são.
- As Partidas são o histórico: abrem com todas as partidas terminadas, contra a máquina (do aparelho) e amistosas (do
  servidor), as mais novas primeiro, 30 por vez. Dois filtros que se somam: o resultado (todas, vitórias, empates,
  derrotas) e contra quem (todos, amigos, máquina); cada opção mostra quantas daria com o outro filtro aplicado. O
  histórico aparece sempre, independente da aba de lances (`config.registro`).
- A partida aberta pelo Perfil troca o botão Menu por Voltar (`voltarAoPerfil` no ChessBoard3D), que reabre o menu no
  Perfil como estava: as seções abertas, os filtros, quantas à vista e a partida tocada no meio da tela (`lembrado`, em
  `PainelPerfil.tsx`). Qualquer outra partida aberta (Continuar, Novo jogo, Amigos) volta a ser Menu.

## As imagens do fim

Pedido do usuário, 2/1/2027: compartilhar uma imagem do jogo depois da vitória ou da derrota, pequena, em três tipos: o
tabuleiro mostrando como venceu, a peça do mate com a arma no pescoço do rei (ele de mãos pra cima) e uma do nosso
gosto, pra ele avaliar (o cartão).

- O "Compartilhar" fica no resultado (`data-compartilhar`, ao lado do Novo jogo) e, com o resultado fechado, no alto da
  partida (`data-compartilhar-fim`), até o tabuleiro mudar (`fimParaCompartilhar` no ChessBoard3D, que some junto com o
  resultado nos tabuleiros novos, também no da sala). Abre `CompartilharPartida` (`data-compartilhar-partida`): as
  imagens montadas uma depois da outra (`data-foto`, com `data-estado` preparando, pronta ou falhou), a escolhida grande
  (`data-foto-escolhida`), o tamanho em KB, o Compartilhar do aparelho (`navigator.share` com o arquivo,
  `data-enviar-foto`, só onde o navegador compartilha arquivos) e o Baixar (`data-baixar-foto`). No empate, sem a
  rendição.
- As três saem de `acoesRef.fotoDoFim` (`compartilhar/fotosDoFim.ts`), em 1080 × 1350 (o 4:5 dos aplicativos) e JPEG
  de qualidade 0,85, uns 150 a 300 KB. Começaram em 540 × 675 e JPEG 0,5 (uns 30 KB), mas saíam desfocadas (visto pelo
  usuário, 2/1/2027: o aplicativo aumenta a imagem pra tela, e as bordas do 3D serrilhavam). O desenho é em pontos, nas
  medidas de antes, com `NITIDEZ` (2) pixels por ponto; o desfoque da sombra do texto não segue a escala e vai
  multiplicado. O 3D é do renderizador do jogo: ele muda de tamanho só pra foto (`desenhar3D`), com `SUPERAMOSTRA` (2)
  vezes os pixels da imagem em cada lado (2160 × 2700, até o limite da placa, `pixelsDoDesenho`, ou o que o navegador
  der), desenha com a câmera da foto, a imagem é reduzida pro canvas na mesma hora (a redução alisa as bordas, com ou
  sem o antisserrilhado do jogo) e tudo volta, com o quadro normal desenhado de novo (sem piscar) e as sombras refeitas
  (o laço só as refaz de tantos em tantos quadros). Somem na foto os símbolos, as casas marcadas, o
  anel do xeque e as peças capturadas da mesa. `enquadrar` acha a distância e o alvo pra os pontos caberem na caixa da
  tela pedida.
  - Só durante a foto (`OpcoesDoDesenho`), e tudo volta depois: a câmera da sombra da luz (`cena.luz`) encolhe em volta
    do que aparece (`sombraEm`, `apertarASombra`: nunca maior que a de sempre), o que deixa a sombra do close nítida; as
    texturas vão ao filtro máximo da placa (`filtroNoMaximo`: só a qualidade baixa o reduz); e, na baixa, que não tem
    sombra, as manchas de contato vão pra debaixo das cópias (`manchasEm`, `cena.manchas`).
  - O último lance vai em palavras, no idioma do jogo (`descreverLance` nos textos, `foto.lance`: "Lance 7: dama branca
    de h5 para f7, capturando o peão", com o roque e a promoção), não na notação: o usuário não entendeu o "Rd1#" (a
    torre, em inglês, que se lia como rei).
  - O tabuleiro: de cima (uns 60°), do lado de quem joga, com a casa de onde a peça saiu, a de chegada e a seta do
    lance em 3D (as peças na frente delas) e, no mate, o rei em vermelho; embaixo, a faixa com o resultado, a situação,
    o último lance em palavras (numa linha; o comprido vai com a letra menor, `encolherPraCaber`) e o nome do jogo.
  - A rendição (`poseDaRendicao.ts`): cópias montadas só pra foto (`pecaDaFoto`, vestidas como no tabuleiro, sem a arma
    e no detalhe inteiro); as de verdade ficam escondidas por um instante. Quem ameaça é a peça do último lance, se foi
    de quem venceu (no mate, a que deu o mate), senão a mais forte dele perto do rei. O rei vira pra ela, ergue as mãos
    abertas (IK acima dos ombros), o queixo e o peito um pouco pra trás. Quem ameaça fica à distância do braço quase
    esticado mais a arma (nunca dentro do rei; o cavalo de lado, com o lado direito do cavaleiro pro rei, senão a cabeça
    do cavalo batia nele), o braço vai ao pulso certo e a mão vira no rumo do pescoço. A arma vai solta na mão
    (`armaDaFoto`): a do arsenal no referencial dela (a pegada na origem, a ponta em `ponta`); as de sempre pela peça do
    expositor, em pé, com `DE_SEMPRE` (qual filho é a arma, de que lado fica a ponta, onde a mão pega; nas tortas, o
    comprimento medido pelos vértices). O arco, o escudo e as de corda (`SEM_PONTA`), e a peça sem arma, ameaçam com o
    punho. A arma de cabeça grande (`CABECA_GRANDE`: marreta, machado, maça, martelos, âncora, bico de corvo) vai com a
    cabeça embaixo do queixo, encostada no peito (`larguraDaCabeca`, medida nos vértices); na frente do pescoço, tapava
    o rosto do rei (visto pelo usuário, 2/1/2027). A câmera (`cameraDaRendicao`, fov 24) enquadra os vértices de verdade
    das duas peças e da arma (`amostrasDe`), de um lado e do outro e de mais pra frente a mais pra trás do rei
    (`A_FRENTE_DO_REI`), e fica com a primeira em que nada de quem ameaça, fora a ponta da arma, passa na frente da
    cabeça do rei (`folgaDaCabeca`). A capa assenta na pose antes da foto.
  - O cartão (o do nosso gosto, pra o usuário avaliar): o marrom e o dourado do jogo, a moldura dupla, o nome do jogo; a
    peça de quem venceu comemorando (o clipe `Comemorar`, com a arma que veste), de baixo, no fundo escuro (o fundo e a
    névoa da cena trocados só na foto), numa janela de cantos redondos com o resultado em cima; a situação; o tabuleiro em
    miniatura com o último lance e o rei vencido marcados (os desenhos do `IconeDaPeca` em `Path2D`); o último lance em
    palavras (até duas linhas; com mais linhas no todo, a janela encolhe); os números, cada um com o nome inteiro (pedido
    do usuário, 2/1/2027: "Lances" não dizia de quem): "Seus lances", "Lances na partida", "Peças capturadas" (você e o
    adversário, pelos lances com captura) e "Contra"; e "Jogue grátis · <endereço>" embaixo. No empate, o rei de quem joga, parado.
- Conferido fora do navegador: as poses da rendição desenhadas em quadros (as armas das seis peças, o cavalo de lado, o
  punho; a câmera nova com as armas pesadas, de 5 a 28 ms pra escolher), onde cada texto cai nos três idiomas (nada
  saindo da imagem nem encostando em outro), a foto com um renderizador falso (os tamanhos, a sombra, o filtro e as
  manchas, tudo de volta depois) e a folha no happy-dom (as três em ordem, a que falha, o Baixar, o Esc, o empate com duas). O `testar-golpe-que-pesa` (no
  CI, com o desenho ligado) confere as três no mate do pastor, em 1080 × 1350 e abaixo de 600 KB, e as imprime no log
  (`FOTO <tipo> <base64>`) e em `testes/saidas/compartilhar`. Na tela, ainda não.

## Replay

Pedido do usuário, 12/12, em três etapas: assistir, guardar o que é preciso pra assistir do jeito que foi, e os melhores
momentos com a análise.

- Cada partida do histórico do Perfil tem o "▶ Assistir" (`data-assistir`). A partida contra a máquina vem do aparelho
  (`replayDaPartida`, em `dados/replay.ts`). A do amigo vem do servidor (`GET /salas/:codigo/replay`, só pra quem jogou
  e só com a partida terminada; `replayDaSala`).
- O tabuleiro roda o replay sem partida aberta (`partidaAtualRef` vazia), como a prévia da Loja. Nada é salvo, a
  máquina não joga, o relógio não anda e o fim não mostra a taça nem paga nada (`acoes.assistir`). O botão de cima vira
  Voltar e devolve o Perfil como estava.
- `tabuleiro/fluxo/replay.ts` (`criarReplay`):
  - pra frente, o lance anima como na partida (`executarLanceComAnimacao`), com a luta inteira;
  - pra trás, ou direto num lance (a barra, ou tocar no lance na aba de lances), a posição é montada de novo, sem
    animação (`montar`: `novoTabuleiro` cancela o lance que estava animando e a luta dele);
  - o "Pular luta" e o próximo lance no meio de uma animação terminam o lance na hora;
  - "Rápido, sem lutas" leva a captura direto pra posição de depois;
  - "Só as capturas" (os melhores momentos) pula até antes da próxima captura e anima só ela;
  - no fim, no mate, as peças de quem ganhou comemoram.
- Os controles ficam embaixo (`ControlesDoReplay.tsx`, `data-replay`, com `data-replay-lance` e `data-replay-total`).
  A aba de lances, no replay, mostra a partida inteira com o lance de agora marcado, e cada lance é um botão
  (`data-ir-ao-lance`).
- O que é guardado pra o replay ser fiel:
  - na partida contra a máquina, o golpe que saiu em cada captura, pelo índice do lance (`golpes`: a habilidade, ou
    `normal`, `socos`, `chute`, `patas`; `anotarGolpe`, em lanceAnimado, com os socos ou o chute já sorteados ali) e
    o que as peças de quem joga vestiam no último lance (`vestimentaDoJogador`). O Desfazer tira os golpes dos lances
    desfeitos;
  - na partida online, a sala guarda o golpe conferido de cada captura (`estado.golpes`). Quando a partida acaba,
    grava no banco os lances, os golpes e as vestimentas dos dois (migração 0023);
  - no replay, as peças vestem o que vestiam (`replay.vestimentas()`, em `sincronizarPecas`), e a captura com golpe
    guardado sai com ele.
- As partidas de antes ficam sem esses dados. A cor de quem joga veste o que veste agora, e a da máquina ou do amigo,
  nada. As capturas sorteiam o golpe como a máquina sorteia (`daMaquina`).
- A análise (`jogo/analise.ts`, "Analisar com o Stockfish"): o Mestre (`avaliarNoMestre`, em mestre.ts, que lê o
  `score cp`/`score mate` da busca) avalia cada posição em 150 ms.
  - A perda é a chance de ganhar de quem jogou, antes e depois do lance, pela curva do Lichess (`chanceDeGanhar`).
    Perder 10 pontos é imprecisão (?!), 20 é erro (?) e 30 é erro grave (??). O lance igual ao do Stockfish não é marcado.
  - As marcas aparecem na aba de lances (`data-marca`). Os controles mostram quantos de cada um foram de quem joga e, no
    lance de agora, o melhor lance.
  - Sair do replay ou trocar de partida cancela a análise. Sem o motor, aparece o aviso
    (`data-analise="falhou"`).
- Testes: `testar-golpe-que-pesa` confere o golpe guardado, o Assistir pelo Perfil, a captura com o golpe guardado
  (a Expansão, sem ela vestida), voltar, ir ao fim, pular a luta, tocar num lance, reproduzir, a análise (o Nf6 do mate
  do pastor como erro grave) e o Voltar. `testar-servidor` confere a rota, a guarda dos golpes e das vestimentas. A
  lógica do replay e a conta da análise também foram conferidas fora do navegador, com uma cena e um motor falsos.

## Avisos com o jogo fechado

- Pedido do usuário (25/11): alguns processos seguem com o jogo em segundo plano. O que segue de verdade, mesmo com o
  aplicativo fechado, são os avisos do Web Push: com eles ligados (Configurações → "Avisos com o jogo fechado", que pede
  a permissão do aparelho e precisa da conta), chegam como notificação:
  - a vez numa partida online, quando o outro joga e a pessoa não está com a partida aberta;
  - o fim da partida (com o motivo);
  - o convite pra uma partida amistosa e o amigo que aceitou o convite;
  - o pedido de amizade e o aceite dele;
  - o adversário automático encontrado;
  - o chamado pra jogar (abaixo).

  O resto do jogo para fora da tela de propósito: o relógio da blitz contra a máquina é guardado e congela, a máquina
  espera, o som suspende. A partida online mora no servidor, então nada se perde: ao voltar, a tela confere com ele.
- O aparelho se inscreve no serviço de push do navegador (`src/app/notificacoes.ts`) e entrega o endereço e as chaves
  (`POST /push`, com o idioma do jogo; `/push/sair` desliga, e sair da conta também esquece o aparelho). O servidor guarda
  em `inscricoes_push` (migração 0014; até 10 aparelhos por pessoa) e só aceita endereços dos serviços conhecidos (Google,
  Mozilla, Apple, Microsoft), pra não virar um jeito de fazer o servidor chamar um site qualquer.
- `worker/src/push.ts` cifra cada aviso pro aparelho (RFC 8291, aes128gcm) e assina o VAPID (RFC 8292) com a WebCrypto,
  sem biblioteca. As chaves ficam nos segredos `VAPID_PRIVADA` (JWK) e `VAPID_PUBLICA` (base64url); sem elas (o
  simulador), nada sai. O `sub` do VAPID é o endereço do jogo, sem e-mail de ninguém. A inscrição que o serviço diz ter
  acabado (404/410) é apagada.
- A sala (`sala.ts`, `avisarQuemSaiu`) só avisa quem não está com a partida aberta (as conexões dela), sem segurar o lance
  (`waitUntil`). As rotas de convite esperam o aviso no máximo 1,5 s (`avisarSemDemora`).
- Logo depois de entrar na conta, a tela inicial pergunta se a pessoa quer ativar os avisos (pedido do usuário, 27/11:
  `PerguntaDosAvisos` em MenuXadrez): uma vez só por conta neste aparelho (`xadrez:avisosPerguntados:<conta>`), e só
  onde os avisos funcionam e ainda estão desligados. Mexer no controle das Configurações também conta como resposta;
  depois, só por lá. O navegador automático dos testes não vê a pergunta, como o passeio.
- O ícone pequeno do aviso (o `badge`, na barra do Android) é `public/icones/insignia-96.png`, a óticoin em silhueta
  branca sobre fundo transparente (`node scripts/gerar-insignia.mjs`): o Android usa só a transparência, e o ícone opaco
  de antes virava um quadrado branco (visto pelo usuário, 27/11).
- O service worker (`scripts/aplicativo/sw.js`) mostra o aviso (não mostra se o jogo está aberto e à vista, a não ser o
  de teste, `mostrarSempre`) e, no toque, abre o jogo no endereço dele: `?sala=<código>` entra na partida
  (`ChessBoard3D`), `?amigos=1` abre os Amigos (menu) e `?jogar=1` abre a escolha do novo jogo (no meio de uma partida,
  não a larga). Com o jogo já aberto, manda o endereço por mensagem; com o menu à vista, os Amigos abrem na hora pelo
  evento `ABRIR_AMIGOS` (antes, só na próxima abertura do menu). Só existe no site publicado: no desenvolvimento a chave
  não aparece.
- O desenho do aviso (pedido do usuário, 26/12: melhorar as notificações e o design): o `AvisoPush` leva os botões
  (`acoes`, até dois, cada um com o seu endereço: "Jogar o lance", "Ver convite", "Responder", "Desafiar", "Jogar
  agora"), a figura grande (`icone`, o retrato de uma peça de `public/avatares` que combina com o aviso: o cavalo na
  vez, o rei branco na vitória e o preto na derrota, a dama no convite; no amigo online, o avatar dele quando é um
  retrato, porque a foto mora no servidor) e o tom (`urgente` na vez, no convite e no adversário achado, `calmo` no
  lembrete), que dá a vibração no service worker (`VIBRACAO`). A hora do aviso é a da chegada (`timestamp`).
- O chamado pra jogar (pedido do usuário, 26/12: "um sistema de notificação que chame o jogador para jogar uma
  partida", "a cada umas 12 horas"; `worker/src/chamados.ts`). Uma rodada de hora em hora (o segundo cron de
  `wrangler.toml`, aos 30 minutos; o `scheduled` separa pela `CRON_DA_LIMPEZA`) chama quem:
  - tem os avisos e os lembretes ligados no aparelho (`inscricoes_push.lembretes`, migração 0026);
  - não abre o jogo há 3 horas (`usuarios.aberto_em`: a presença grava junto com o `visto_em`, que volta a 0 ao sair e
    não serve pra isso; começou com o último uso da sessão);
  - não foi chamado nas últimas 12 horas (`usuarios.chamado_em`, com 5 minutos de folga pra rodada que atrasa). Quem
    sumiu há mais de uma semana é chamado a cada 3 dias, e depois de 30 dias, nunca mais: um aviso que não para faz a
    pessoa bloquear todos (escolha nossa; as constantes ficam no começo de chamados.ts);
  - e só nos aparelhos em que é dia, das 9h às 22h (`inscricoes_push.fuso`, os minutos do `getTimezoneOffset`, que o
    aparelho manda a cada abertura; sem ele, o de Brasília).

  No máximo 20 pessoas e 40 envios por rodada (cada envio é um pedido pra fora); os nunca chamados primeiro. Marca o
  `chamado_em` antes de mandar. Com um amigo aceito online na hora, o aviso fala dele ("<nome> está online", com
  Desafiar e Jogar agora); senão, um dos seis textos de `CHAMADOS` (push.ts), trocando a cada 12 horas e diferente de uma
  pessoa pra outra (`textoDaVez`), sem prometer o que o jogo não dá. Sai com 3 horas de validade e sem urgência (o
  serviço de push não o entrega de madrugada no dia seguinte). Conferido fora do navegador, num SQLite em memória
  (`node:sqlite`) com a migração de verdade, um D1 de mentira e o `fetch` anotado: quem jogou há pouco, o chamado de
  11h50 e o de 11h57, o sumido, o de 40 dias, a madrugada em outro fuso, os lembretes desligados, os dois aparelhos em
  fusos diferentes e a rodada repetida.
- O chamado geral (pedido do usuário, 26/12: "mande uma primeira notificação assim que subir ao GitHub chamando os
  jogadores para jogar uma partida"): uma linha em `chamados_gerais` (migração 0027, a `estreia`) chama uma vez todo
  mundo com os lembretes ligados, sem as regras das 3 e das 12 horas, só nos aparelhos em que é dia, com o texto dele em
  `CHAMADOS_GERAIS` (push.ts) pelo id. O passo "Chamado geral" do `deploy.yml`, depois do site no ar, chama
  `POST /chamados/geral` até devolver 0 (sem sessão: só manda o que está pendente, uma vez por pessoa); quem estava de
  noite recebe nas rodadas da manhã, até `vale_ate` (2 dias). Quem foi chamado depois de ele ser criado (`chamado_em`)
  está feito; saindo algum chamado geral, a rodada comum daquela hora não roda. Outro chamado geral: uma migração nova
  com a linha e o texto em `CHAMADOS_GERAIS`.
- Nas Configurações, com os avisos ligados, aparecem embaixo deles "Lembretes pra jogar" (desliga só o chamado, neste
  aparelho: `xadrez:semLembretes` no aparelho e o `lembretes` da inscrição, `mudarLembretes`) e "Aviso de teste"
  (`data-testar-aviso`: `POST /push/teste` manda o aviso de teste só pro aparelho que pediu e da própria conta, 3 por
  minuto). A pergunta dos avisos (`PerguntaDosAvisos`) mostra o sino balançando uma vez (`.sino-dos-avisos`, parado com
  o pedido do sistema), a prévia de um aviso no feitio do Android (`PreviaDoAviso`: o retrato, o título, o texto e o
  botão) e o que chega, com um ícone em cada linha.
- `node testes/testar-push.mjs` (à mão: ainda fora do testes.yml, porque o token deste celular não tem a permissão `workflow`) confere a cifra com o exemplo da RFC 8291 (o resultado tem de bater byte a byte), a
  decifra como o aparelho faria, o JWT do VAPID e os endereços aceitos. `testar-servidor` confere as rotas.

## Aplicativo instalável

- O site é um PWA: `public/manifest.webmanifest`, ícones em `public/icones` (a óticoin é a logo; saem de
  `node scripts/gerar-oticoin.mjs`, junto com as imagens da moeda) e o service worker `scripts/aplicativo/sw.js`.
- A moeda fica no centro de verdade em todos os ícones (pedido do usuário, 27/11): vista um pouco de cima, a borda grossa
  de baixo deixava o desenho uns 2,5% abaixo do meio. O gerador (`scripts/oticoin/moeda.js`, `CONTORNO`) centra o contorno
  dos pixels da moeda, e os ícones de hoje foram acertados nos pixels. As imagens da moeda no jogo (o giro e os dois lados)
  sobem 2,3% na hora de mostrar (a classe `oticoin`, em index.css), pra gerar de novo não desfazer nem dobrar a correção.
- `npm run build` roda `scripts/gerar-licencas.mjs` (ver "Termos, privacidade e registros") e `scripts/gerar-sw.mjs`, que grava `dist/sw.js` com a lista de arquivos e o hash de cada um. O
  aparelho guarda tudo e, a cada versão, baixa só o que mudou. Os arquivos da versão anterior ficam mais uma rodada,
  porque uma tela aberta há tempo ainda pode pedir algum. O motor do Mestre (`public/motor/`, uns 2 MB) fica fora da
  lista: o service worker o guarda na primeira vez que ele é pedido (cache `xadrez-caotico-motor`, que fica entre as
  versões), e quem nunca joga contra o Mestre não baixa.
- A página vem sempre da rede quando há internet: ninguém fica com o site velho falando com o servidor novo. Sem
  internet, vem do aparelho e dá pra jogar contra a máquina. O servidor do jogo (outro endereço) nunca passa pelo cache.
- O service worker só é registrado no build de produção (`src/app/aplicativo.ts`). Ao voltar pro aplicativo, ele compara o
  código da tela aberta com o publicado e oferece "Versão nova: atualizar". O botão "Instalar app" aparece quando o
  navegador oferece (Android, computador) e, no iPhone, explica o "Adicionar à Tela de Início".

## Vídeo de propaganda

- Pedido do usuário, 16/12: um vídeo curto no modelo dos anúncios de jogos, em pé (9:16, Reels, TikTok, Shorts) e
  deitado (16:9, YouTube, Google Play). Quem grava é o próprio jogo, no navegador: `?propaganda` no endereço abre o
  painel (`app/propaganda/PainelDaPropaganda.tsx`, carregado só nesse modo), com o formato, o idioma das legendas, o
  "Em 720" (pro aparelho que não desenha o 1080 a tempo) e o Gravar. Os vídeos saem pra baixar (`data-baixar`): MP4
  quando o navegador grava MP4 (o Chrome), senão WebM. Melhor no computador, com a aba à vista do começo ao fim.
- O roteiro (`app/propaganda/roteiro.ts`, `TOMADAS`): oito tomadas jogadas no tabuleiro de verdade, cada uma uma
  posição, um lance e o que as peças vestem (`vestir`: a armadura toda e a arma ou a habilidade de quem ataca). O
  gancho nos 3 primeiros segundos (o Trovão), o xadrez de verdade, o Puxão, a Foice, o Retalhamento com a katana, as
  peças vestidas comemorando (`foco`), a Presença e, no fim (pedido do usuário), o Coliseu: a torre puxando as correntes
  e as colunas caindo, com a tela final por cima (a óticoin girando, o nome, "Jogue grátis" e o endereço do site). Uns
  27 s, em cortes de 2 a 3 s (o Coliseu, com a tela final, tem 7,6); a tela final entra com as batidas e as trompas do
  começo da partida (`propaganda:fim`). As legendas (`TEXTOS_DO_VIDEO`, nos três idiomas) ficam fora das faixas que os
  aplicativos cobrem (no em pé, abaixo dos 14% de cima e acima dos 35% de baixo). Nenhum nome de outro jogo, anime ou
  pessoa: o Puxão vai sem o nome embaixo, porque em inglês ele é o de uma técnica de anime.
- Como grava (`app/propaganda/diretor.ts`): o jogo anda no relógio de verdade, então o painel primeiro ensaia cada
  tomada inteira e mede quando sai o golpe que decide (`ouvirImpactos`, em golpeQuePesa.ts); na gravação, joga de novo e
  grava só a janela em volta dele (`janela`), com o MediaRecorder pausando entre as tomadas (os cortes). O quadro do
  vídeo (`gravador.ts`) junta o 3D (com o filtro do quadro de impacto), as linhas de foco, a vinheta, a legenda e a
  tela final, a 30 por segundo (`captureStream(0)` e `requestFrame`); o som é o do jogo, tirado do fim da cadeia
  (`somParaGravar`, em sons.ts), com um sopro de volume em cada corte.
- No modo, a caixa do tabuleiro tem a metade do tamanho do vídeo e o desenho, o dobro dos pixels (`resolucaoDoJogo`), na
  qualidade alta, no ritmo cheio de quadros o tempo todo (sem o de descanso) e sem passar pro leve sozinho; o "Menos
  movimento" do sistema não vale, e as Configurações ficam por cima (`CONFIG_DA_PROPAGANDA`, sem salvar). O tabuleiro
  recebe as cenas pelo `acoesRef.propaganda` (o mesmo caminho da prévia da Loja: `escolhasDaPrevia`,
  `adversarioDaPrevia`).
- Mudar uma tomada: a cena, a janela (os ms antes e depois do golpe que decide) e a legenda em `TOMADAS`; a tela final
  é `telaFinal` (ms depois do começo da tomada). Conferir pelas fotos: `node testes/fotos-propaganda.mjs` (com o site de
  desenvolvimento no ar; `FORMATO=em-pe`, `deitado` ou `os-dois`) tira fotos de cada tomada em
  `testes/saidas/propaganda`, com o relógio parado e um quadro desenhado só nos momentos da foto (`momentosDa`). Sem
  placa de vídeo, o vídeo gravado sai quase sem quadros: as fotos é que valem. No celular não roda; vai por um ramo de
  teste no CI (com `IMPRIMIR=1`, as fotos saem no log em base64).
- Sem placa de vídeo, o vídeo de verdade sai quadro a quadro: `node testes/video-propaganda.mjs` (`FORMATO`, `EM_720=1`,
  `IDIOMA`, `ANCORAS` com os tempos já medidos pra pular o ensaio, `IMPRIMIR=1` pro MP4 sair no log). Com o relógio
  parado, a cada 32 ms do jogo um quadro é desenhado (`__quadroAQuadro` tira o teto) e vira imagem, e o ffmpeg junta a
  31,25 por segundo. O som não pode ser o ao vivo (o relógio do som não para): os sons pedidos ficam anotados
  (`ouvirSons`, em sons.ts) e cada trecho é tocado de novo num OfflineAudioContext (`somDoTrecho`), com o mar e os
  graves do ambiente abafados por baixo (`app/propaganda/somDoVideo.ts`, só no desenvolvimento). O endereço da tela
  final é o do site publicado (`__enderecoDoVideo`). Sai também uma folha com um quadro por segundo, pra conferir.
  No CI, um formato inteiro leva uns 36 min (o job tem 40), e o custo é desenhar as peças, não os pixels: o deitado em
  720 foi mais lento que o em pé em 1080. Pra caber, grava-se em partes (`TOMADAS` e `PARTE`, cada uma numa execução,
  em paralelo) e o ffmpeg junta sem codificar de novo (`-f concat -c copy`).

## Personalização das peças

- Aberta a toda conta, mas só o padrão de cada parte é livre. Catálogo em `src/catalogos/personalizacao.json`, o mesmo que o
  Worker confere: `loja` traz, por peça, o que se compra e o preço (tabela do usuário; a compra vale só pra aquela peça,
  item `peça:parte:opção` na tabela `itens`): as armas, as habilidades e o retalhamento (`p:golpe:retalhamento`), os
  blocos e a montaria do cavalo;
  nenhuma arma sai por conquista, só pela Loja (pedido do usuário, 27/11; antes, `itens` dizia a conquista que também
  liberava cada arma, e hoje está vazio: o mecanismo continua no aparelho e no servidor, com `antigas` pra conquistas que
  saíram do catálogo, se um dia voltar). Quem já tinha recebido a conquista que liberava uma arma ficou com
  ela: a migração 0017 a registrou como comprada, em cada peça que a usava (pedido do usuário: o que foi ganho continua). A conta com
  `tudo_liberado` usa tudo. A escolha fica em `usuarios.personalizacao`, só o que foge do padrão; opção que saiu do
  catálogo é ignorada.
- As armaduras (cabeça, ombros, mãos, peito, capa, calça e botas) são uma compra só pras seis peças (pedido do usuário, 15/12:
  o jogo crescendo, comprar a mesma armadura seis vezes não fazia sentido). Ficam em `armaduras` no catálogo, fora da
  `loja`, com o item `todas:parte:opção` (`itemDaCompra` no aparelho, `precoNaLoja('todas', …)` no servidor). O preço é
  a metade da soma dos seis preços que cada peça tinha, arredondada de 5 em 5, e no empate pra baixo (escolha do usuário): elmo 110, palha 90,
  serpente 90, lunar 150, placas 80, espinhos 110, manoplas 50, garras 100, brasão 170, grevas 130 e botas de ferro 110.
  As capas (19/12) já entraram assim: manto 70, capa de guerra 90 e manto real 150. O Tirano (19/12) tem o preço de cada parte dado pelo usuário: cabeça 20, ombros 20, mãos 15, peito 40, calça 30 e botas 20. O Médico da Peste (19/12) também: cabeça 40, ombros 20, peito 60, calça 30 e botas 20 (sem mãos). As cinco de 25/12 têm preços sugeridos por nós (o usuário pode mudar), na ordem cabeça, ombros, mãos, peito, calça e botas: Samurai 35, 25, 15, 50, 30 e 20; Viking 30, 25, 15, 45, 25 e 20; Faraó 45, 30, 20, 55, 30 e 20; Steampunk 50, 25, 20, 60, 30 e 30 (os do Astronauta, que ela substituiu); Pirata 35, 20, 15, 45, 25 e 25. O Templário e o Assassino (25/12) também, com a capa de cada um, na ordem cabeça, ombros, mãos, peito, capa, calça e botas: Templário 45, 30, 20, 60, 80, 30 e 25; Assassino 45, 25, 25, 55, 90, 25 e 20; o Paladino (25/12), 50, 35, 25, 65, 90, 30 e 30; o Gatuno (25/12), 40, 25, 25, 60, 70, 25 e 20; a Valquíria (25/12), 50, 35, 25, 65, 90, 30 e 30; e o Jester (26/12), os mesmos da Valquíria; o Centurião (2/1/2027), 50, 30, 20, 65, 80, 25 e 30. Equipar continua sendo por peça e por cor. Quem já tinha comprado uma armadura pra alguma peça ficou com ela nas seis
  (pedido do usuário): a migração 0025 deu o item `todas:` com o que a pessoa pagou somado, sem devolver óticoins. As
  compras antigas (`p:cabeca:elmo`) ficam no banco e continuam valendo na peça delas (`antes` em `acessoDaOpcao`; o
  servidor aceita as duas em `mudarPersonalizacao`). Na Loja, o cartão continua com o id da peça escolhida
  (`data-item="q:cabeca:elmo"`, pro expositor e o "Ver na peça"), e a compra vai com o `todas:` (`compraDoItem`); o item
  aberto diz "Todas as peças" (`data-vale-pra`).
- O Tirano (pedido do usuário, 19/12, a partir da imagem de uma armadura de outro jogo, que só tinha o peito e os
  ombros; a cabeça, as mãos, a calça e as botas fomos nós que fizemos, no mesmo feitio): seis partes separadas, `tirano`
  em cabeça, ombros, mãos, peito, calça e botas (`pecas/armaduraDoTirano.ts`). O peito e os ombros foram refeitos em
  26/12 (pedido do usuário: "algumas alterações para garantir"), pra não lembrar a imagem: saíram a placa em V, o
  medalhão de nó, a pedra com o espinho, a fivela de volutas, as três faixas, a canga em trapézio e os chifres em
  meia-lua. O símbolo agora é a coroa do Tirano (`coroaDoTirano`: as cinco pontas, a do meio mais alta, as bolinhas e as
  pedras), no peito, na testa e no pano. O nome é nosso, e as cores são os papéis (as placas na armadura, o pano no
  detalhe, os chifres e os frisos na coroa, as joias no brilho, o fundo do escudete no vidro).
  - O peito: a placa com a beira de baixo subindo em arco na frente, a gola alta que abre pra cima, o escudete escuro
    com a coroa, duas lâminas na cintura (`LAMINAS_DA_CINTURA`, cada uma por baixo da de cima, com a beira dourada e os
    rebites), o cinto com a fivela quadrada e a pedra em losango; penduradas, os coxotes de duas lâminas na frente de
    cada coxa (o osso misturado entre a coxa e o quadril) e o pano do meio em ponta com a coroa bordada. No cavalo, sem o
    pano (bateria na sela) e com os coxotes mais curtos. Conta como couraça (`COURACAS`), como o brasão.
  - Os ombros: a calota redonda em volta do ombro (`pontoDaCalota`, o polo pra cima e pra fora, larga na frente e atrás,
    a beira abrindo), com a beira dourada, os rebites e o friso de frente a trás, e a crista de três chifres, de dentro
    pra fora, cada um maior, subindo e varrendo pra trás. A calota fica no osso do ombro (`Shoulder`, a clavícula), em pé
    com o braço caído; as duas lâminas de baixo ficam no osso do braço (`Arm`: em volta do braço aberto, por cima, que
    caído é o lado de fora), com a ponta no meio da beira. No Comemorar, o braço sobe por dentro da calota por um
    instante, como antes pela canga.
  - O peso (peão vestido inteiro): de 77,8 mil vértices pra 89,5 mil (a Valquíria e o Jester passam de 200 mil).
  - A cabeça: o elmo com a testa em V, a coroa do Tirano na testa (no lugar da pedra com o espinho, 26/12) e dois
    espinhos atrás de cada têmpora, sem
    chifres (pedido do usuário, 19/12: os chifres ficam nos ombros). Abre na boca do chapéu de cada peça (`BOCA_DO_CHAPEU`), e o chapéu, a coroa, a mitra e a
    ameia saem por ela. O expositor o mostra fechado.
  - As mãos: os punhos com o chifre virado pro cotovelo e a placa no dorso da mão, com os nós dourados e a pedra; a mão
    de sempre continua por baixo (`DEIXAM_A_MAO`).
  - A calça (no pano, com as dobras e a barra dourada) e a joelheira com o espinho. As botas: o cano de placa, a tira
    no tornozelo, o pé e a ponta dourada enrolada.
  - As partes em par dizem o lado (`lado` na `Parte`, `ladoDaParte`): presas em x 0, o expositor não acharia o lado
    esquerdo pela posição.
  - Conferido fora do navegador, nas seis peças e nas duas cores, parado, andando e no Comemorar (o redesenho de 26/12
    também, de perto, de lado, de costas e no cavalo). Na tela, ainda não.
- O Médico da Peste (pedido do usuário, 19/12, com o vídeo de uma roupa de outro jogo; o nome é do usuário, um termo
  comum): cinco partes separadas, `peste` em cabeça, ombros, peito, calça e botas (`pecas/armaduraDoMedico.ts`; sem
  mãos, como o usuário pediu). Do vídeo, só a forma; as cores são os papéis (o metal na armadura, o pano e o couro no
  detalhe, as fivelas e os botões na coroa, as lentes e os frascos no brilho, o cachecol e as bolsas na palha, a sola e
  a mangueira no vidro). As formas são as do Tirano (exportadas de `armaduraDoTirano.ts`).
  - A cabeça: o capuz, que abre na boca do chapéu (o chapéu da peça faz a ponta dele; no expositor, fechado, a ponta
    vira pra trás), a máscara com o bico comprido e os óculos redondos (cobre o rosto, `COBREM_O_ROSTO`) e o cachecol.
  - Os ombros são diferentes de cada lado: a ombreira acolchoada no direito e a capinha de pano no esquerdo, presas no
    osso do ombro, como as do Tirano. O expositor mostra os dois (`LADOS_DIFERENTES`).
  - O peito: o colete trespassado com os botões e a gola, a bandoleira com os frascos (três na frente e três atrás), o
    cinto com as bolsas e as poções, o cantil nas costas com a mangueira, os panos na frente e atrás (no cavalo, saem) e
    o laço no quadril direito. Conta como couraça (`COURACAS`). Com capa, o cantil e os frascos de trás saem
    (`soSemCapa`): o pano passaria por eles.
  - A calça (com as tiras e a bolsa na coxa esquerda) e as botas altas, com o cano dobrado, as tiras no tornozelo e a
    tacha que brilha.
  - Conferido fora do navegador, nas seis peças e nas duas cores, parado, andando, no Comemorar e com capa. Na tela,
    ainda não.
- Cinco armaduras novas (pedido do usuário, 25/12: "mais uns 5 tipos de armaduras aleatórios"; os temas e os nomes são
  nossos): Samurai (`samurai`), Viking (`viking`), Faraó (`farao`), Steampunk (`steampunk`) e Pirata (`pirata`), as seis
  partes cada uma, cada uma com a coleção dela. A Steampunk entrou no mesmo dia no lugar do Astronauta (o usuário não
  gostou dele; nada tinha subido, então o id mudou sem migração), aproveitando a cúpula, a ombreira, o traje e as botas
  dele; no mesmo pedido, as outras quatro ganharam mais detalhe. As formas que elas dividem ficam em
  `formasDeArmadura.ts`, por cima das do Tirano (com a engrenagem, o mostrador e o rebite, da Steampunk). As cores são
  os papéis, como nas outras. As cinco deixam a mão de sempre (`DEIXAM_A_MAO`), os cinco peitos contam como couraça
  (`COURACAS`) e o escafandro da Steampunk cobre o rosto (`COBREM_O_ROSTO`). No cavalo, os painéis de trás das saias
  saem e os outros ficam mais curtos (a sela). O que fica nas costas por fora (o laço do Samurai, o escudo do Viking, a
  trança do Faraó, a caldeira da Steampunk) sai com a capa (`soSemCapa`).
  - Samurai: o elmo de gomos com a gola de três lâminas (a de cima virada pra fora na frente), a aba, o crescente
    dourado e a meia máscara com o bigode; as placas largas dos ombros, em pé por fora do braço caído, com os cordões
    entre as lâminas e os nós em X; as mangas com as talas; a couraça de lâminas atadas com a placa do peito e o brasão
    de três vírgulas, o laço grande nas costas, a faixa da cintura com o nó e a saia de cinco painéis; a calça larga com
    o avental de tachas; as caneleiras de três talas e a sandália de palha.
  - Viking: o elmo com as faixas e os rebites, a guarda dos olhos, o nasal e a cortina de malha de ferro (era um pano
    preto, que parecia cabelo); as peles nos ombros, com os tufos e os broches; as braçadeiras com as tachas e a gola de
    pele; a cota de malha com a saia, o cinto da fivela redonda, a bolsa, o chifre de beber, o medalhão e o escudo
    redondo nas costas; a calça com as faixas cruzadas na canela; as botas com a pele no cano.
  - Faraó: o toucado listrado (as abas abrem nas têmporas e caem retas; as pontas da frente passam por cima do colar,
    `raioDoColar`), a faixa e a cobra na testa; o colar largo de anéis lisos e de contas em xadrez, diferente das listras
    do toucado (com as duas listradas, viravam um cone só); a trança atrás; os braceletes; a túnica de pregas com o
    escaravelho segurando o disco do sol e as asas de três fileiras, o cinto de pedras e o avental listrado; a saia em
    quatro painéis; as sandálias com a tornozeleira.
  - Steampunk (`armaduraSteampunk.ts`): o escafandro de metal com a vigia da frente (a flange rente à casca, os
    parafusos, a grade e os olhos acesos atrás do vidro), as vigias dos lados, as costuras rebitadas, o volante e o cano
    de ar, e a gola aparafusada; as ombreiras de domo com a engrenagem e a correia, e duas lâminas no osso do braço
    (`LeftArm`: em volta do braço aberto, por cima, que caído é o lado de fora); os braceletes de couro com a placa, os
    dois pistões, a engrenagem e o manômetro; o colete com o peitoral rebitado, o reator de três engrenagens com o fogo
    aceso por trás, os manômetros, os suspensórios, as mangueiras, o cinto com as bolsas, as abas de couro e, nas costas,
    a caldeira (os dois tanques, a fornalha acesa e a chaminé); a calça com o friso, a bolsa com a chave inglesa e a
    joelheira de engrenagem; as botas de couro com a biqueira, a caneleira, as tiras, a engrenagem do tornozelo e o
    pistão da panturrilha. O mostrador tem o fundo na palha, as marcas no vidro e o ponteiro no brilho: no vidro
    inteiro, virava um ponto preto.
  - Pirata: o chapéu de três pontas (uma na frente, duas atrás) com o laço e a pluma; as dragonas com a franja; os
    punhos de couro com o babado; a casaca aberta com as lapelas, os botões, as abas com os bolsos de tampa recortada,
    o babado da camisa, o cinto da fivela grande com a pistola enfiada e o boldrié; o calção listrado; as botas altas
    de cano largo. A caveira com os ossos cruzados fica na parede direita da aba, do outro lado do laço: na copa não
    cabe (a da torre tem 1 cm).
  - O osso do ombro quase não gira no Parado (quem cai é o braço, a partir de x 0,11): o que pende do ombro fica em pé
    por fora dele (x 0,165), não aberto. E o que se assenta numa superfície com relevo (pregas, anéis, pelo) usa a
    normal da superfície lisa: a do relevo inclinava o peitoral do Faraó uns 30°, e uma asa entrava no pano.
  - Conferido fora do navegador, nas seis peças e nas duas cores, parado, andando, no Comemorar e no expositor. Na
    tela, ainda não.
- O Templário e o Assassino (pedido do usuário, 25/12: "uma armadura de assassino templário" e "uma armadura de
  assassino furtiva com destaque em uma capa com capuz que vai praticamente até os pés"; lido como duas armaduras, o
  cavaleiro templário e o assassino furtivo, cada uma com as sete partes, capa incluída, e a coleção dela). A partir
  delas, toda armadura nova é bem detalhada e age como a estrutura dela (pedido do usuário, 25/12): o pano solto se
  mexe como pano (pela capa simulada ou pelos ossos misturados), e a placa fica rígida no osso certo. As duas deixam a
  mão de sempre (`DEIXAM_A_MAO`), os peitos contam como couraça (`COURACAS`) e as duas cabeças cobrem o rosto
  (`COBREM_O_ROSTO`). A cruz pátea é histórica (`cruzPatea`); nada de símbolo, nome ou arma de outro jogo (nem a lâmina
  escondida no pulso).
  - Templário (`templario`, `armaduraTemplaria.ts`): o elmo de barril com a quilha na frente, as frestas dos olhos
    acesas, os furos de respiro em cruz nas bochechas, a testeira dourada rebitada, as costuras e a cortina de malha (o
    alto abre na boca do chapéu; no expositor, fechado em cúpula); as ombreiras de duas lâminas com a ailette quadrada
    da cruz, virada pra frente (`vira`, senão de frente era só um risco), e a manga de malha; os antebraços de malha
    com a placa, as tiras, a cotoveleira de asa e a manopla de punho largo com as lâminas da mão; a cota de malha com a
    sobreveste (fechada nos ombros e aberta embaixo dos braços, a cruz na frente e atrás), a saia de quatro painéis, o
    cinto com a ponta pendurada, a adaga no quadril direito e o escudo nas costas (o campo na armadura e a cruz no
    detalhe, senão some contra a sobreveste; sai com a capa, `soSemCapa`); as coxas de malha com o coxote acolchoado e a
    joelheira de asa; os sapatos de lâminas por cima do pé, a greva, as tiras e a espora de roseta.
  - Assassino (`assassino`, `armaduraDoAssassino.ts`): o capuz de bico, a aba em V na testa, o forro e a sombra do
    rosto no vidro com os dois olhos amendoados acesos, e a gola caída sobre os ombros com o fecho; os ombros diferentes
    (`LADOS_DIFERENTES`: as lâminas no esquerdo, o couro no direito); as braçadeiras de couro com a placa e as facas de
    arremesso no braço esquerdo, e a luva sem dedos; o gibão trespassado de couro com a beira pespontada, as três
    lâminas da barriga, a faixa e o cinto (o nó com as duas pontas soltas no osso misturado da coxa), as bolsas, a
    adaga na bainha, o boldrié com quatro facas e a saia de seis painéis (no cavalo, sem os de trás; os de trás mal
    abrem, senão furavam a capa), e a adaga das costas (sai com a capa); a calça com a faca na coxa, a joelheira e a
    faixa em espiral na canela; as botas macias de bico, com a faca no cano direito.
  - As capas novas (`capa.ts`): o Manto do Templário (`templario`, com o forro na palha, as pregas, o cordão dourado de
    broche a broche rente ao peito e a cruz bordada nas costas, presa no pano: dobra com ele) e a Capa do Assassino
    (`assassino`, o destaque: comprida, quase até os pés, com a barra em ponta, o forro e o debrum no vidro, as pregas
    e o cordão na palha). O `ModeloDaCapa` ganhou `pano` e `forro` (o papel de cada face), `ponta`, `pregas`, `cordao` e
    `emblema`.
  - Conferido fora do navegador, nas seis peças e nas duas cores, parado, andando (a capa ondulando e as pernas a
    empurrando), no Comemorar, no cavalo com as duas capas e no expositor (as sete partes). Na tela, ainda não.
- O Paladino (`paladino`, `armaduraDoPaladino.ts`; pedido do usuário, 25/12: "uma armadura de paladino"; o desenho é
  nosso, o cavaleiro sagrado de armadura inteira), as sete partes com a capa e a coleção dela, no mesmo padrão (deixa a
  mão, couraça, cobre o rosto). O sol dourado (`solDourado`: o disco, o anel, os raios e a pedra acesa) se repete no
  peito, nas costas, nas ombreiras, nos braçais, nas joelheiras, nas grevas, no tabardo e no manto.
  - O elmo fechado (a cúpula, `cupula`, que abre na boca do chapéu) com a viseira em quilha, as frestas acesas, os
    respiros, os pinos com a roseta, a testeira dourada com a pedra e as flores-de-lis, a crista e as asas nas têmporas
    (cinco penas douradas e três de prata por cima); o gorjal de duas lâminas, mais alto dos lados (a bola do ombro).
  - As ombreiras de três lâminas com o sol virado pra frente e a gola alta do lado do pescoço; a placa do braço.
  - Os braçais com a aresta, o sol e as dobradiças; a cotoveleira com o leque (`leque`: o meio disco aberto pra dobra
    do braço, com as nervuras); a manopla de punho em ponta com a pedra e as lâminas da mão.
  - A couraça com a quilha e o bojo, a placa de baixo em ogiva, as três faldas, o cinto com as tachas, o livro de
    orações na corrente (no osso misturado da coxa esquerda), os coxotes de duas lâminas e o tabardo aberto no meio:
    cada metade presa entre o quadril e a coxa dela (preso só no quadril, as coxas o atravessavam no Comemorar). O de
    trás sai com a capa (`soSemCapa`).
  - Os coxotes da coxa, a joelheira com o sol e o leque, as grevas, a roseta do tornozelo e os sapatos de lâminas com o
    bico.
  - O Manto do Paladino (`capa.ts`, `paladino`): largo, o forro claro (a armadura), a barra e o cordão dourados, as
    pedras acesas nos broches e o sol bordado nas costas (`emblema` com `forma: 'sol'`).
  - Conferido fora do navegador, nas seis peças e nas duas cores, parado, andando, no Comemorar, no cavalo e no
    expositor. Na tela, ainda não.
- O Gatuno (`gatuno`, `armaduraDoGatuno.ts`; pedido do usuário, 25/12: "uma armadura de gatuno"; o desenho é nosso, o
  ladrão de telhado), as sete partes com a capa e a coleção dela, no mesmo padrão (deixa a mão, couraça, cobre o rosto).
  Os remendos costurados (`remendo`: o pedaço e os pontos atravessando a beira) se repetem na touca, no ombro, no colete,
  na calça, no saco e na capa.
  - A touca de lã (a `cupula`, com as nervuras, a dobra e o remendo; abre na boca do chapéu), a máscara de olhos de gato
    (a faixa preta com as pontas viradas pra cima nas têmporas, os olhos acesos com a pupila em risco) e o lenço sobre o
    nariz, estampado, caindo do queixo em ponta, com o nó e as pontas soltas na nuca (no osso do pescoço: em cima segue
    a cabeça, embaixo o peito).
  - As ombreiras de couro de duas camadas, costuradas, com as tachas e a correia; os ombros são diferentes
    (`LADOS_DIFERENTES`): o remendo no esquerdo, a tira com a bolsinha no braço direito.
  - As luvas sem dedos, as faixas de pano no pulso e as braçadeiras amarradas por baixo; na esquerda, o estojo das quatro
    gazuas (`gazua`: o gancho, o serrilhado, o losango e a chave de tensão), na direita, a bolsinha (também
    `LADOS_DIFERENTES`).
  - O colete de couro amarrado na frente (os ilhoses, o cordão cruzado e o laço) sobre a camisa, as lapelas, a gola, os
    remendos; o cinto largo com as bolsas, a bolsa de moedas com as moedas de ouro, o molho de chaves, a corda enrolada a
    tiracolo (três voltas de dois fios torcidos, `caminhoDaCorda`) com o gancho de três pontas pendurado no quadril
    direito e as fraldas da camisa; nas costas, o saco do roubo com o cálice e o colar aparecendo (sai com a capa).
  - A calça larga remendada, as joelheiras de couro e a bolsa na coxa direita; as botas macias de bico redondo,
    enfaixadas em X, com o nó e a faquinha no cano esquerdo.
  - A Capa do Gatuno (`capa.ts`, `gatuno`): curta (até o meio da coxa), esfarrapada, o forro escuro e os remendos de
    couro costurados (`emblema` com `forma: 'remendos'`).
  - Conferido fora do navegador, nas seis peças e nas duas cores, parado, andando, no Comemorar, no cavalo e no
    expositor. Na tela, ainda não.
- A Valquíria (`valquiria`, `armaduraDaValquiria.ts`; pedido do usuário, 25/12: "Adicione a skin de Valkiria ao jogo"; o
  desenho é nosso, a guerreira alada das lendas nórdicas), as sete partes com a capa e a coleção dela. Neutra como as
  outras (conversa com o usuário, 25/12: o xadrez é neutro; a valquíria se lê pelas asas e pelas penas, não por um corpo),
  e diferente da Viking: prata e ouro, escamas e penas. Deixa a mão e é couraça, mas não cobre o rosto: o elmo é aberto
  (fora de `COBREM_O_ROSTO`; os olhos da peça aparecem). As penas (`pena`: a lâmina com a quilha e a ponta levantada,
  e a haste dourada) e a asa (`asa`: o braço dourado, as penas em leque e as cobertas) se repetem nas partes.
  - O elmo (a `cupula`, que abre na boca do chapéu) de rosto aberto: a casca desce nas bochechas e na nuca, o nasal, a
    faixa dourada da testa com o entrelaçado escuro e a pedra no losango, a crista baixa, os rebites e a pena dourada nas
    bochechas e as asas grandes nas têmporas, abertas pra fora (de frente, de perfil, eram só um risco), com a roseta; a
    nuca de duas lâminas e a gola de pano (no osso do pescoço). Na frente, nada acima de 0,735: a boca da torre é baixa.
  - As ombreiras de três lâminas com a beira recortada em pontas de pena e o leque dourado com a pedra; a manga de pano
    e a placa do braço em duas lâminas (o braço nu aparecia entre a ombreira e o braçal).
  - Os braçais com a faixa escura e três runas acesas (`RUNAS`, desenhos simples de traços), as três penas em pé perto
    do cotovelo, a concha do cotovelo e a manopla de punho largo com as lâminas e os nós dourados; a manga de pano segue
    por dentro.
  - A couraça com o bojo, as escamas (`escamas`: uma face só por escama, em fileiras desencontradas, leve) e o peito liso
    com o emblema alado; as asas recolhidas nas costas (saem com a capa, `soSemCapa`); o cinto largo de couro com as
    placas e a fivela redonda do nó (a couraça desce por dentro dele: andando, a beira de trás subia e abria uma fresta);
    a túnica de oito painéis e a saia de doze lâminas em pena (no cavalo, sem as de trás e mais curtas).
  - A calça de pano com os coxotes de escamas e a joelheira com a pedra e a asinha; as grevas com a pena dourada, a
    roseta e a asinha do tornozelo e os sapatos de lâminas com o bico.
  - O Manto de Penas (`capa.ts`, `valquiria`, com `penas`): o pano coberto de fileiras de penas de prata com a haste
    dourada (`emplumar`: cada fileira por baixo da de cima, as colunas desencontradas, as penas maiores embaixo), presas
    na pele do pano; a última passa da barra em franja e tem o avesso (os materiais só desenham a frente).
  - Conferido fora do navegador, nas seis peças e nas duas cores, parado, andando (com o corpo em magenta), no Comemorar,
    no cavalo e no expositor. O peito tem uns 9,5 mil triângulos. Na tela, ainda não.
- O Jester (`coringa`, `armaduraDoJester.ts`; pedido do usuário, 26/12: "uma armadura de palhaço, mas um palhaço com uma
  skin bonita, mais agressiva, nada parecido com palhaços que fazem show, quero algo próprio para nosso jogo"; o desenho é
  nosso, o bobo da corte de guerra, que cabe na corte do xadrez; o nome é do usuário: Coringa no mesmo dia, no lugar de Bufão,
  e Jester (26/12, em todos os idiomas) no lugar de Coringa; o id continua `coringa`),
  as sete partes com a capa e a coleção dela. Nada de nariz, peruca, gola de babado nem marca no rosto de personagem
  conhecido. Deixa a mão, é couraça e cobre o rosto. O que o marca:
  - O traje partido ao meio (`metade`): o lado esquerdo no detalhe (o azul ou o vermelho da peça), o direito no vidro (o
    preto); o enfeite de uma metade vai na cor da outra (`outra`). Ombros, mãos, calça e botas têm os lados diferentes
    (`LADOS_DIFERENTES`).
  - Os losangos de arlequim (`losangos`: um no meio de cada casa e outro em cada canto, nas duas cores, deitados na
    superfície; `cantosDosLosangos` dá as tachas douradas da treliça) na calota das ombreiras, nos braçais, na couraça, na
    coxa, na greva e no manto. O guizo de espinhos (`guizo`: a bola dourada, a fenda preta e oito espinhos de aço nas
    diagonais) nas pontas do capuz, na varinha e no bico das botas; o guizinho liso na gola e na saia.
  - A cabeça: o capuz partido com as costuras douradas (abre na boca do chapéu) e as três pontas duras como chifres, de
    cor trocada, com os anéis e o guizo; a máscara de porcelana (a armadura) do queixo em ponta à testa, sobre a esfera da
    cabeça (raio 0,07 no centro 0,7, medida), com os olhos acesos puxados pra cima, a marca em losango atravessando cada
    olho, as sobrancelhas bravas, a rachadura e o sorriso de ponta a ponta com os dentes de aço; a gola de pontas na
    frente e atrás (dos lados ficam as ombreiras), no osso do pescoço.
  - As ombreiras: a calota de losangos com o espinho grande curvando pra fora e duas lâminas de beira em pontas,
    desencontradas (`dentes`). As mãos: o braçal de losangos, a concha do cotovelo com o espinho, o punho da manopla em
    pontas e os quatro espinhos nos nós.
  - O peito: a couraça de losangos com a faixa dourada, a máscara sorridente no peito liso (`mascaraSorridente`: o
    losango preto com o aro, o rosto dourado, os olhos acesos, o sorriso e as três pontas), o cinto com a fivela em
    losango e a pedra, a túnica preta por baixo e a saia de pontas de duas cores com um guizinho em cada ponta (no
    cavalo, sem as de trás e mais curta); nas costas, a varinha de bobo atravessada (o cabo, os anéis, as presilhas, a
    bola de espinhos e a cabecinha mascarada), que sai com a capa (`soSemCapa`).
  - A calça partida com os três losangos da outra cor na coxa e a joelheira de espinho; as botas: a greva com dois
    losangos, a tira com a fivela e o bico de metal que sobe e enrola pra trás (uma seção achatada varrida na curva) com o
    guizo na ponta.
  - O Manto do Jester (`capa.ts`, `coringa`): até a canela, o forro preto, coberto de losangos pretos com o friso dourado
    (`emblema` com `forma: 'losangos'`, quatro na largura, de `tamanho` de altura, até a raiz dos dentes) e a barra em
    dentes iguais (`dentes`: as colunas pares até o fim, as ímpares mais curtas) com um guizo na ponta de cada dente
    (`guizos`, montados com a pele do pano na ponta: balançam com ele).
  - Uns 108 mil triângulos vestido inteiro (a Valquíria, uns 105 mil). Conferido fora do navegador, nas seis peças e nas
    duas cores, de perto, no rosto, sem o manto (a varinha), andando, correndo, no Comemorar, no cavalo e no expositor.
    Na tela, ainda não.
- O Centurião (`centuriao`, `armaduraDoCenturiao.ts`; pedido do usuário, 2/1/2027: "Faça uma armadura de centurião"; o
  desenho é nosso, o oficial das legiões antigas), as sete partes com a capa e a coleção dela. Deixa a mão e é couraça,
  mas não cobre o rosto (o elmo é aberto, fora de `COBREM_O_ROSTO`); os dois lados são iguais. As faleras (`falera`: o
  disco dourado, o aro e o miolo de prata) se repetem nas bochechas, nos ombros e no peito.
  - O elmo (a `cupula`, que abre na boca do chapéu) com a testeira dourada, as sobrancelhas em relevo e a aba na frente;
    a crista atravessada de orelha a orelha (o que diz que é oficial), em três camadas de crina com a beira desfiada, do
    lado do chapéu até acima da orelha (na torre não cabe: a boca dela é larga e baixa, e a crista sai); as bochechas por
    dentro da casca, com a dobradiça, as tachas e a falera; a nuca larga com as nervuras (abre menos nas pontas, senão
    vira uma asa dos lados); e o lenço no pescoço com o nó (no osso do pescoço).
  - As ombreiras: a calota de três lâminas com a falera e a manga da túnica; no osso do braço, as tiras de couro com a
    franja em duas camadas, só na frente, em cima e atrás (embaixo, o braço caído encosta no corpo).
  - As braçadeiras de couro com os anéis dourados, a chapa de bronze em cima e o cordão cruzado embaixo; a tira da mão.
  - A couraça de músculos (`relevoDaCouraca`: os peitorais, os seis gomos, o umbigo, as omoplatas) em duas metades com a
    dobradiça e as fivelas dos lados, as alças dos ombros; o arreio de couro com as seis faleras e os dois torques; o
    cinto de placas; o avental de seis tiras com as tachas e os pingentes; as tiras com franja da cintura em duas camadas
    (as de trás saem com a capa, `soSemCapa`: o pano passava por elas) e a túnica por baixo; e a vara de videira no cinto,
    na frente, à direita (no cavalo, sai, e os painéis de trás também).
  - A calça até o joelho com a barra de couro, a joelheira com a roseta; a greva de bronze nos dois terços da frente da
    canela, com a aresta, a palmeta e as correias de trás; a sandália de tiras.
  - O Manto do Centurião (`capa.ts`, `centuriao`): até a canela, com as pregas, os broches dourados e a coroa de louros
    bordada nas costas (`emblema` com `forma: 'louros'`: os dois ramos com as folhas em pares, o laço e as pontas).
  - Mais leve que as últimas: uns 90 mil triângulos o peão vestido inteiro (na mesma medida, a Valquíria 120 mil e o
    Jester 124 mil). Conferido fora do navegador, nas seis peças e nas duas cores, de perto, de lado, de costas com e
    sem o manto, andando, no Comemorar, no cavalo e no expositor. Na tela, ainda não.
- O peso das peças vestidas (pedido do usuário, 26/12: "o jogo parece estar bem pesado e lento agora, os movimentos o
  tempo de resposta"; e "priorize sempre a jogabilidade"). Medido fora do navegador:
  - A armadura juntada perdia o índice (`toNonIndexed`): três vértices por triângulo, cada um passando pela pele dos
    ossos no desenho e de novo na sombra. O peão de Paladino tinha 433 mil vértices (o peão sem nada, 28 mil), e o
    tabuleiro vestido passava de 5 milhões por quadro. Agora o tubo, a esfera e o cone guardam o índice (`comIndice`, em
    equipamentos.ts): o Paladino caiu pra 227 mil, o Jester de 355 pra 245 mil, sem mudar o desenho. O que sobra é a
    `placa`, facetada de propósito (a normal de cada triângulo): dividir os vértices dela mudaria o visual.
  - Juntar pelo `mergeGeometries` do three.js montava o índice numa lista comum, número por número. `juntarGeometrias`
    (juntarMalhas.ts) junta em arrays tipados de uma vez, no vestir e no `juntarMalhasPorMaterial`: vestir o peão de
    Jester caiu de uns 200 pra uns 110 ms.
  - O tabuleiro tirava as peças sem soltar nada: a geometria juntada de cada peça vestida ficava na placa de vídeo a cada
    tabuleiro novo (a partida nova, o replay, a prévia da Loja, a tela inicial). `soltarPeca` (juntarMalhas.ts) solta o
    que é só da peça (`juntas:`, `vestimenta:` e o corpo recortado, marcado com `daPeca`), o mixer e a textura dos ossos;
    a geometria do modelo, que as outras peças usam, fica. Chamado no `sincronizarPecas` (só na que ainda é filha do
    grupo das peças: a que está na maça ou voando termina como antes), na promoção, nas capturadas da mesa e nas
    cópias do Ás.
  - Na tela, ainda não medido: a placa de vídeo do celular é que diz quanto isso deu.
- O tronco do modelo debaixo das couraças (visto no Gatuno, 25/12, e corrigido em todas): o tronco é um cone preso só em
  dois anéis (0,31 no quadril e 0,61 no `Spine2`), e cada face virava uma corda reta quando o peito se curvava. A corda
  passava pela frente do peito da armadura, preso com o peso misturado (o `TRONCO`), que segue a curva. Medido
  (`w(1-w)` vezes a diferença dos dois ossos na aresta): na frente, uns 3 cm no andar, 4 na corrida, 5 no mortal e 7 a 8
  na reverência e no sacrifício. Com um peito de `COURACAS`, `refazerOLadoDoTronco` (equipamentos.ts) troca cada face do
  lado do cone por uma grade de 10 × 10 no mesmo lugar, presa com o mesmo peso misturado (as tampas e os anéis ficam, sem
  fresta na emenda; onde a roupa tem fresta, o corpo continua lá). E `dividirNaAltura` divide os triângulos mais altos
  que 3 cm das partes presas no `TRONCO`, que também seriam cordas (o cilindro do Brasão tinha uma face de 20 cm): uns
  2,6 mil triângulos a mais nas doze. Um peito novo que cobre o tronco entra em `COURACAS`, e isso já liga as duas coisas.
  Conferido fora do navegador, com o corpo pintado de magenta: as doze couraças andando, a reverência do peão, a corrida
  do bispo (com o tronco no detalhe) e o cavaleiro. Na tela, ainda não.
- As coleções de armadura (pedido do usuário, 19/12; `conta/colecoes.ts`): as partes que formam um conjunto, vistas
  juntas. Ficam em `colecoes` no catálogo (o nome e a opção de cada parte do corpo): o Tirano e o Cavaleiro (Elmo,
  Placas, Manoplas, Brasão, Grevas e Botas de ferro; escolha do usuário), o Médico da Peste e as cinco de 25/12 (Samurai,
  Viking, Faraó, Steampunk e Pirata) o Templário, o Assassino, o Paladino, o Gatuno, a Valquíria, o Jester e o Centurião, que levam a capa junto. Cada parte continua sendo uma armadura comum,
  comprada pras seis peças e vestida por peça e por cor; o servidor não lê as coleções.
  - Na Personalização, as coleções ficam na aba Coleções, embaixo da peça (`data-colecao`, com a barra de quantas partes
    a conta já tem e "Vestindo" na que a peça veste inteira). Tocar abre a coleção: a peça mostra o conjunto inteiro por cima do que veste (só a prévia), e embaixo, no
    lugar das opções da parte, as partes com o que já é da conta (`data-colecao-aberta`, `data-parte-da-colecao`),
    "Vestir o conjunto" (veste as partes que a conta tem e a peça ainda não veste, `data-vestir-colecao`) e "Comprar na
    Loja" com o preço do que falta (`data-comprar-colecao`). Tocar num quadrado fecha a coleção, e trocar de peça ou de
    cor também (bug visto pelo usuário, 25/12: a coleção ficava aberta, a outra peça aparecia com o conjunto na prévia e
    parecia que ele tinha sido vestido em todas; vestir sempre foi só na peça e na cor à vista).
  - "Comprar na Loja" abre a Loja na mesma peça com a coleção aberta (`lojaDaColecao` no MenuXadrez, `colecaoInicial`
    na Loja); o Voltar da Loja volta pra Personalização, na peça e na coleção de onde saiu. Pela barra, a Loja começa
    com as coleções fechadas.
  - Na Loja, a aba Armaduras mostra as coleções primeiro (`data-colecoes`), duas por linha (pedido do usuário,
    2/1/2027): fechada, o cartão em pé com a peça vestida com o conjunto (a vista `peça:colecao:nome` no palco),
    quantas partes tem, o preço do que falta e o "Ver"; aberta, ela ocupa a linha inteira e vai pro começo da linha em
    que estava (`ordemDasColecoes`), com a peça grande pra girar
    com o dedo, os cartões das partes e "Comprar o que falta" (`data-comprar-o-que-falta`), pelo preço somado, sem
    desconto (escolha do usuário): uma compra por parte, na ordem, parando no primeiro erro (as que saíram ficam). Uma
    coleção aberta por vez. Embaixo, "Outras armaduras": as que não fazem parte de nenhuma.
  - Conferido fora do navegador: as duas telas de verdade empacotadas com o esbuild-wasm, com um servidor e um WebGL
    falsos, no happy-dom (a prévia, vestir só o que falta vestir, o caminho pra Loja, comprar o que falta e o saldo).
    Na tela, ainda não.
- A capa é uma parte equipável e se mexe com a peça (pedido do usuário, 19/12; `pecas/capa.ts`). A parte `capa` do
  `corpo` tem o padrão (a capa do modelo: a rainha, o rei e o cavaleiro; o peão, a torre e o bispo ficam sem), o Manto
  (`manto`, com os broches na coroa), a Capa de guerra (`rasgada`, comprida, de barra rasgada) e o Manto real (`real`,
  larga, com o debrum na coroa, a gola de pele na palha e a pedra no broche); de 25/12, o Manto do Templário (`templario`), a Capa do Assassino (`assassino`), o Manto do Paladino (`paladino`), a Capa do Gatuno (`gatuno`) o Manto de Penas da Valquíria (`valquiria`) e o Manto do Jester (`coringa`, 26/12) e o Manto do Centurião (`centuriao`, 2/1/2027), ver acima. Nas cores da peça, pelos papéis.
  - É pano de verdade: uma grade de 5 × 5 ossos filhos do `Spine2`, no esqueleto da peça (como os dedos), e a malha
    pesada em quatro deles (`prepararCapa`). A capa de pano tira a do modelo do `Detalhe` (`ehACapaDoModelo`). A
    primeira linha fica presa nas costas, e a dobra de cima passa por cima dos ombros até o pescoço (`DOBRA`).
  - `atualizarCapas` (no laço do ChessBoard3D, depois da inércia, e em `vitrine.atualizar`) simula no mundo, em
    passos de 1/60 s: Verlet com gravidade (`GRAVIDADE`, no tamanho das peças), arrasto, a brisa, as varetas (de
    estrutura, de través e de dobra) e cápsulas nos ossos (o tronco, a cabeça, as coxas, as canelas, os braços e, no
    cavaleiro, o corpo do cavalo), mais o chão da peça. Na corrida ela levanta atrás; girando, abre. No congelamento
    para. Um salto grande da peça (a casa nova montada, mais de 0,7 do tamanho) a põe de novo em descanso.
  - O giro rápido (bug visto pelo usuário, 25/12: na Loja, girando a peça com o dedo, a capa atravessava o corpo). O pano
    ficava pra trás e enrolava em volta do corpo, passando pelo peito e pelos braços; o cartão que voltava à vista já
    girado dava o mesmo. Agora o corpo anda contínuo dentro do quadro (`mAntes`: o peito vai do quadro de antes ao de
    agora em passos de até 0,08 rad, com as cápsulas junto), e o pano sente no máximo `GIRO_SENTIDO` (6 rad/s, uma volta
    por segundo): o que passa disso ele acompanha duro, girando inteiro com o corpo, com a forma e o embalo que tinha.
    Conferido fora do navegador, com o suporte girando como na Loja (sozinho, o dedo rápido, muito rápido e o pulo de
    meia volta): o pano entrava até 0,10 no corpo e agora fica no 0,035 da capa parada (a dobra nos ombros); girando, a
    capa abre pro lado e, parado, cai atrás.
  - A capa não atravessa o corpo nem o que vai por cima dela (pedido do usuário, 2/1/2027: "a capa ainda está
    sobrepondo algumas coisas no jogo"). Antes, só as partículas batiam nas cápsulas, e o pano passava entre elas:
    - as arestas de estrutura também batem (`trechos`, `trechoParaFora`: o ponto mais perto entre a aresta e o eixo da
      cápsula, empurrado pelos dois lados pelo peso de cada ponta, no máximo um tanto por passo);
    - o plano do tronco (`PLANO_DO_TRONCO`): acima do quadril o pano não passa pra frente das costas, e acima dos ombros o
      plano vai pra trás da cabeça (no mortal, o pano passava pela cabeça). O contato é sem quique (o passo de antes é
      puxado junto), senão a capa ficava grudada no plano;
    - a aljava fica por cima da capa (afastada `AFASTA_DA_CAPA`, `aljavaNoLugar`, em arsenal/tipos.ts) e entra como
      cápsula (`colisores` da `aljava`, `CoisaPorCimaDaCapa` em `prepararCapa`): o pano passa por baixo dela;
    - a arma do golpe empurra o pano: enquanto o arsenal posa uma arma na mão, ela vira uma cápsula do cabo à ponta
      (`userData.armaNaCapa`, lida a cada quadro; a arma guardada não conta);
    - o cavalo que foge (`userData.semCavalo`, de `soltarOCavalo`) desliga a cápsula do corpo do cavalo: o cavaleiro
      jogado não fica com o pano em cima de um cavalo que não está mais ali;
    - cada cápsula tem a esfera que a envolve (`meio`, `alcance`), e o que está longe dela nem é conferido.

    Medido fora do navegador (os vértices da capa dentro das cápsulas do corpo, a Capa do Assassino nas seis peças e em
    todos os clipes): de milhares pra uns 40 somados; o mortal não tem mais nenhum, e o que sobra é a corrida (3, até
    0,037, na coxa) e a morte (deitada no chão). Custo: com 12 capas correndo, de 1,17 pra 1,39 ms por quadro.
  - O talabarte das armas das costas passa por cima dela e prende o que fica acima da tira (`prenderNaTira`): na torre
    sempre (menos a Espada Antiga, que fica debaixo da capa); no bispo, na rainha e no rei, só com a tira à vista. O perfil da capa (`perfilDaCapa`) diz onde a tira
    contorna as costas.
  - As cópias do `SkeletonUtils.clone` (o corte ao meio, o cavalo solto) levam os ossos da capa, sem a simulação. Os
    quadrados da Personalização ficam em 5 e 4 (no cavalo, 6 e 6). Custa uns 0,5 a 1 ms por quadro com 12 capas.
  - Conferido fora do navegador, com os modelos de verdade e quadros desenhados: a pele (índices e pesos), a capa do
    modelo tirada, o descanso preso ao `Spine2`, nada de NaN, a capa caindo, levantando na corrida e abrindo no giro, a
    folga das cápsulas e a tira por cima dela, nas três opções e no padrão de cada peça. Na tela, ainda não.
- A habilidade de todas as peças (o Ás, pedido do usuário, 18/12, e a Palma Celestial, 25/12) também é uma compra só pras seis: o preço fica em
  `habilidadesDeTodas` no catálogo (fora da `loja`), o nome entra em `habilidades.<peça>` de cada uma, e o item é
  `todas:golpe:<nome>` (`itemDaCompra`; `precoPraTodas` no servidor, que aceita também o `peça:golpe:<nome>`). O
  cadastro diz `peca: 'todas'` (`habilidadeDaPeca`). Na Loja, ela abre a aba Habilidades num grupo próprio, "Habilidades
  de todas as peças" (`data-habilidades-da-peca="todas"`), e o cartão diz "Todas as peças". Equipar continua por peça,
  em qualquer um dos três blocos. O cartão é o do peão (`p:golpe:as`), mas o "Ver em ação" sorteia a peça a cada vez,
  nunca a mesma da vez anterior, e joga a cena dela (`itemDaPrevia`, em `fluxo/previaDaLoja.ts`; pedido do usuário,
  18/12: ver a habilidade em peças diferentes).
- Brancas e pretas se vestem separadas (pedido do usuário, 13/12: a configuração de uma não vale pra outra). O banco
  guarda `{ brancas, pretas }` (`worker/src/vestimentas.ts`); a personalização de antes, de um bloco só, vale pras duas
  até a primeira mudança, que grava os dois blocos. `POST /perfil/personalizacao` leva a `cor`; sem ela (o site antigo),
  muda as duas. `/perfil` e a resposta da mudança trazem `personalizacaoPorCor` (e `personalizacao`, a das brancas, pro
  site antigo). No aparelho, `porCor` em `conta/personalizacao.ts`. O que se compra continua valendo pras duas cores. Na
  partida, quem joga veste o bloco da cor em que joga, e a sala manda ao outro o bloco da cor de cada um.
- A Personalização e a Loja mostram as peças e os equipamentos nas brancas ou nas pretas (pedido do usuário, 30/11): o
  seletor "Cor das peças" (`telas/SeletorDeCor.tsx`) fica nas duas telas, e a escolha é uma só pras duas, guardada no
  aparelho (`telas/corDaVitrine.ts`, `xadrezCaotico:corDaVitrine`). Na Personalização, ela diz qual bloco se edita
  (`data-bloco-da-cor`, com o aviso de que vale só praquela cor); a Loja mostra o item vestido no bloco da cor à vista. `montarVitrine` e `montarExpositor` recebem a cor
  (os materiais da facção, a marreta e os cajados do modelo); os símbolos das habilidades não mudam.
- Habilidade especial é uma parte própria (`golpe`, catálogo `habilidades`, por peça): o peão, com o
  retalhamento. Comprar não basta, tem de equipar na Personalização. O retalhamento deixou de ser da katana (pedido do
  usuário, 30/11; o preço continua 80 e quem comprou continua com ele): vale com qualquer arma. Com a katana, a espada ou
  as kunais na mão, o peão vai até a peça e corta com elas (com as kunais, não arremessa); sem arma, aparece na mão uma
  lâmina de energia na cor da facção (`laminaDeEnergia`, a lâmina da katana em luz, presa ao osso da mão), que some no
  fim.
  O expositor mostra o símbolo da habilidade (`src/tabuleiro/pecas/emblemas.ts`), não a arma: o do retalhamento é o desenho do
  usuário, três órbitas cruzadas (faixas achatadas e inclinadas, que de frente ficam grossas nas pontas como pincel) e
  dois cortes em crescente por cima. A compra continua sendo o item `p:golpe:retalhamento`.
- O iaido do retalhamento com a katana (pedido do usuário, 12/12, com a imagem de um peão samurai). Fica em
  `combate/iaido.ts`: as poses vão por cima do clipe, desfeitas e refeitas no laço, como a lança do cavalo.
  - Antes de ir até a vítima (`comIaido`, em lanceAnimado), o peão vira pra ela e carrega a habilidade
    (`posturaDoIaido`, 3,2 s): a base baixa e larga, o pé esquerdo à frente e o corpo virado (a saya pro lado da vítima),
    o tronco um pouco à frente; a mão direita no cabo e a esquerda segurando a saya perto da boca.
  - Um palmo da lâmina sai (`UM_POUCO`) correndo pela curva da saya: um círculo do raio do sori (`raioDaCurva`).
  - Ele inspira fundo (o peito, os ombros e a cabeça sobem) e solta o ar devagar, com o vapor saindo da boca (sprites
    `texturaBrilho` brancos).
  - O "ma": parado, tremendo em dois, com o brilho de anime na lâmina.
  - O saque inteiro, e daí ele segue como sempre.
  - Depois do golpe que decide, ele gira a katana duas vezes na mão, do lado do corpo (`girarAKatana`), e a guarda. O
    lance segue (`c.fim`) só com a katana guardada e a peça desfeita, ou 1,8 s depois de começar a guardar.

  A katana da mão é a de sempre: a mão vai aonde o cabo está, pela conta da pele. `vestirPeca` guarda em
  `userData.katanaDoPeao` a katana na mão e na saya, no espaço do modelo. O saque inteiro não dá pra fazer pela curva:
  o braço do peão (0,195) é mais curto que a lâmina (0,28). Ele é como no anime: o clarão na boca da saya e o arco do
  corte, a katana some 100 ms e volta já fora. O clipe `Desembainhar` entra por baixo a partir de 0,98 s, já com a
  lâmina fora, e termina na mesma base. No giro, a katana da mão some e uma cópia solta (`katanaSolta`, fora do
  esqueleto, nas cores da peça) gira em volta da pegada; no fim as duas coincidem.

  Os sons são `iaido:desliza`, `iaido:inspira`, `iaido:expira` e `katana:gira`. Conferido fora do navegador, nas
  brancas e nas pretas: a katana segue a saya sem erro, a mão alcança o cabo (0,17 do braço de 0,195), o fluxo vai até o
  `fim` e o lance cortado no meio não deixa nada pra trás. `testar-armas` confere os sons e a katana guardada no fim.
  Fotos: `SO=iaido node testes/fotos-armas.mjs`.
- A rainha tem o Puxão Divino (`q:golpe:puxao`, 500 óticoins), da descrição e do desenho do usuário, e ele vale com
  ou sem arma. Na captura ela não anda até a vítima, e a execução segue a mecânica de movimento do anime (pedido do
  usuário): o corpo inteiro das duas peças, de pose em pose, as poses paradas tremendo "em dois" (12 desenhos por
  segundo), o movimento rápido entre elas e um golpe fora do comum no meio:
  - base de luta: a rainha firma os pés (o esquerdo à frente), desce o corpo, recolhe a mão e torce o tronco,
    carregando; a palma acende com o brilho de anime ("tiin");
  - impulso: a mão aberta sai de uma vez (estalo, linhas de foco, a câmera fecha um pouco) e fica; a outra mão segura o
    antebraço pra firmar (com arma na mão, fica aberta pro lado);
  - a peça vem pelo ar acelerando, com anéis e linhas de velocidade, como quem levou uma pancada enorme: o peito na
    frente, os braços e as pernas jogados pra trás; a rainha é arrastada um pouco pra trás;
  - só a cabeça trava na mão: faísca, tranco e o tempo para 70 ms;
  - a hélice (o golpe fora do comum): o corpo segue no embalo e gira uma volta e meia preso pela cabeça, na frente da
    rainha, com o borrão atrás e o vento de cada meia volta, e para de pernas pro ar lá no alto;
  - o "ma": um instante parado no alto, tremendo, a rainha arqueada na ponta dos pés;
  - a pancada: em três, quatro desenhos a peça tomba pra longe da rainha e bate no chão deitada de peito pra cima (a
    cabeça na mão, os pés pra longe), esparramada; o quadro de impacto (a tela em negativo por 90 ms), as linhas de
    foco, a câmera abrindo, a poeira e a onda da marreta;
  - a rainha fica agachada na pose do golpe (o zanshin) e só depois se levanta, devagar;
  - o chão racha e cede numa cratera com o feitio do corpo, mais funda e mais larga quanto mais pesada a peça (peão 1,
    cavalo e bispo 3, torre 5, rainha 9); rachaduras e tremor crescem do mesmo jeito;
  - a peça é achatada deitada (pedido do usuário: nada de achatar de cima pra baixo em pé), fica um instante e a
    gravidade a puxa pra dentro do chão até sumir; o chão volta (o buraco fecha da borda pro meio) e só então a rainha
    anda até a casa.

  Fica em `combate/puxaoDivino.ts` (as duas peças) e `combate/cratera.ts` (o buraco e o afundar): a pose por cima
  do clipe, como a luta sem arma, desfeita e refeita a cada quadro no laço do ChessBoard3D. A rainha anda por poses-chave
  (`posesDaRainha`: as duas mãos, o tronco, o quanto agacha, os pés na base de luta), cada uma com a curva de chegada
  (`saida` é o estalo do anime, `entrada` a pancada) e, nas paradas, o tremor em dois; os pés ficam presos no chão
  (`levarPernaAte`) enquanto o corpo desce, e o lugar dela volta ao de antes no fim. A cratera não mexe no
  tabuleiro: é uma tigela embaixo do tampo e uma tampa que só escreve profundidade, desenhada antes das casas
  (`renderOrder` negativo), e a vítima é desenhada antes da tampa pra continuar à vista dentro do buraco. As rachaduras
  vão rentes ao tampo (`altura` 0,001), senão aparecem por cima do buraco.

  O símbolo (`emblemas.ts`) é a quarta versão do desenho do usuário (12/12, no lugar da de 21/11): dois elos sextavados
  abertos no meio, um de frente pro outro, com o estouro de riscos entre eles e as estrelas de quatro pontas no eixo; os
  anéis em elipse em cima e embaixo e os arcos dos lados. Traçado da imagem pixel a pixel, com os vãos brancos de dentro
  (`pecas/desenhos/puxao.json`, 93 partes, com `tracado`, bisel fino como o do Oito Encadeado).

  A base do som é o segundo áudio que o usuário mandou (22/11; o primeiro, um trecho dublado,
  virou uma entoação de quatro sílabas, trocada por este). O arquivo não entra no jogo, que é público e
  só tem som sintetizado: `puxao:chama` faz a mesma coisa, medida no áudio:
  - um zumbido grave numa nota só, 46,6 Hz, com a boca de um "ô" (o 2º harmônico é o mais forte; picos em 2-3, 6-7 e
    14-15, quase nada acima de 900 Hz). A onda é periódica (`ondaDoPuxao`), com o volume de cada harmônico medido
    (`HARMONICOS_DO_PUXAO`) e as fases de Schroeder, que deixam a onda uns 5 dB menos pontuda que uma dente de serra
    filtrada, e o limitador a deixa mais alta;
  - entra instável (um sopro grave e a nota descendo de 52 Hz) e firma em 0,45 s; depois cresce devagar, com os
    pontos do volume do áudio (-15 dB em 0,1 s até o máximo), até a pancada (1,85 s, `PANCADA_ATE`), e apaga em 0,3 s
    pra pancada passar.

  Por cima, só os toques de cada momento: o ar sugado (`puxao:arrasta`, sem os tons que subiam, que brigariam com a
  nota), o tranco da pegada (`puxao:agarra`, sem a cauda, que o zumbido cobre), o vento da hélice e a pancada.

  O som do Puxão é o que manda na habilidade (pedido do usuário, 22/11): alto o bastante pra se ouvir sem aumentar o
  volume. O áudio de referência é quase todo grave, que o celular não toca; no jogo, os harmônicos acima de 300 Hz
  sobem 9 dB (`REALCE_NO_CELULAR`) e os três primeiros descem 6 (`GRAVE_A_MENOS`). A nota grave se ouve mesmo assim,
  pela sequência dos harmônicos. Medido no que o celular toca (acima de 300 Hz), o zumbido cresce de -20 a -15 dB até
  a pancada. Na pancada, a vítima geme uma vez só: a pancada é a do Puxão (`puxao:esmaga`), sem o `esmagado` e sem o
  grunhido da rainha (`sentirImpacto` com `grunhido` falso), que pareciam a vítima de novo. `testar-armas` confere a
  voz única.

  As fotos de cada pose-chave saem de `SO=puxao,puxao-de-lado,puxao-de-cima,puxao-rainha node testes/fotos-armas.mjs`
  (a última compara a cratera da rainha com a do peão).
- O peão tem o Oito Encadeado (`p:golpe:dempsey`, 300 óticoins; o nome é do usuário, 26/12, no lugar do antigo), um
  golpe de boxe em desenho nosso. Luta com os punhos (`maosLivres` no cadastro): vai
  até a vítima sem sacar a arma, no alcance dos socos, e vale com qualquer arma.
  - Agachado na guarda alta, os olhos brilham ("tiin").
  - O aquecimento (pedido do usuário): duas voltas do oito sem bater, 2 s, o balanço crescendo, com o rastro de luz
    desenhando o ∞.
  - Os ganchos: o tronco descreve o oito deitado (sen φ de lado, sen 2φ de cima pra baixo) avançando; a cada ponta do
    balanço sai um gancho, esquerdo e direito alternados, começando no ritmo do aquecimento e acelerando (três voltas,
    seis ganchos, 2,4 s: mais lento que a primeira versão, pedido do usuário). Começa com o estalo de anime.
  - No meio do oito, a parada brusca, e a roda volta mais rápida.
  - A carga parada, tremendo em dois, o brilho no punho direito, e o gancho final com o corpo todo: o quadro de impacto,
    e a vítima sai voando pelo nocaute (força 2,2).
  - A vítima reage (`posarVitima`, pedido do usuário): no aquecimento levanta a guarda cobrindo o rosto, treme, recua uns
    passos e a cabeça acompanha o balanço; cada gancho joga a cabeça pro lado (uma mola) e o corpo gira junto, a guarda
    cai, ela cambaleia pro lado do golpe e os joelhos vão cedendo; depois do terceiro, tonta, o tronco roda devagar.
  - O impacto de cada gancho (pedido do usuário: no anime, o golpe é na cabeça): a faísca, o anel de impacto abrindo,
    o estouro de riscos e os respingos voando pra onde a cabeça vai (`anelDeImpacto`, `estouroDeRiscos` e
    `respingos`, em `efeitosDeAnime.ts`). Cada soco na cabeça (pedido do usuário, 27/11, `reacaoAoSoco`): ela estala pra trás em
    45 ms com o pescoço e o peito, fica lá tremendo até 140 ms, volta passando um pouco do ponto (um aceno pra frente, de
    quem sentiu) e dá uma sacudida curta, de quem tenta se recompor sem cair. Os socos seguidos somam, e cada um pesa mais
    que o anterior (`socosNaCabeca`); o tranco pro lado ficou menor, pra cabeça ir pra trás se ver.

  O símbolo é a terceira versão do desenho do usuário (12/12, no lugar da de 21/11): duas luvas de boxe se encontrando
  no meio, cada uma com o ∞ no dorso, as faíscas do choque entre elas e os anéis de vento em volta. É desenho de
  contorno, então cada parte preta sai da imagem com os buracos brancos de dentro (o contorno seguido pixel a pixel e
  simplificado), em `pecas/desenhos/dempsey.json`, com `tracado` e um bisel fino (`extrudarFino`) pra não fechar os vãos
  estreitos do punho.

  Fica em `combate/oitoEncadeado.ts` (as duas peças, por cima do clipe, desfeito e refeito no laço como o puxão). As fotos
  saem de `SO=dempsey,dempsey-de-lado node testes/fotos-armas.mjs`.
- O peão tem o Espiral Absoluto (`p:golpe:espiral`, 250 óticoins; a ideia, a descrição e um vídeo de referência são do
  usuário, 25/11). Luta com o corpo (`maosLivres`): vai até a vítima sem sacar a arma e vale com ou sem ela. Segue a
  mecânica do vídeo, com mudanças pedidas pelo usuário pra não ficar igual (no vídeo: faixas de tecido, o atacante
  surgindo atrás, a broca caindo reta, o oponente enterrado de cabeça).
  - O pé direito acende com o joelho recolhido, e o chute sobe até o queixo; a vítima sobe bem alto (o meio do corpo a
    4,6 vezes o tamanho dela; era 3,1, mais alto a pedido do usuário, 28/11), a cabeça pra trás.
  - O peão agacha e sobe atrás dela com um rastro de luz (`aoRastroDoSalto`) e a abraça pelas costas (um tranco no tempo).
  - No alto os dois viram de cabeça pra baixo e as fitas de luz na cor da facção enrolam a vítima inteira, com os braços
    presos no corpo (malhas filhas da vítima, liberadas no fim).
  - A broca: os dois caem girando, três voltas acelerando e a broca girando em volta dela mesma, em linha reta em cima
    da casa (28/11, pedido do usuário; antes descia num caminho em espiral), com o rastro de luz nos pés da vítima.
  - Perto do chão o peão solta, dá um mortal pra trás e cai meio agachado, de frente pra casa: os pés no chão, a mão
    direita no chão e a esquerda no ar. A vítima bate de cabeça (`aoColidir`: o golpe que decide), fica fincada um
    instante, tomba de costas e o chão cede numa cratera, como no Puxão (`aoDeitar`).
  - Fincada, a broca freia até o giro em que o tombo vai pra longe do peão (`giroDoTombo`): a cabeça fica na casa e o
    corpo deita do outro lado, então a cratera nunca abre debaixo do peão (antes, o tombo seguia o giro em que a broca
    parou e às vezes caía em cima dele).
  - O peão termina onde pousou, e o lance o leva dali pra casa. A câmera inclui o alto da subida e a queda
    (`espiral` em `areaDaLuta`). A câmera tremia (bug visto pelo usuário, 28/11): o peão, nas costas da vítima girando,
    fazia o acompanhamento de quem ataca ir e voltar. O `progresso` do acompanhamento agora só avança, em todo golpe.

  Os sons são `espiral:chute`, `espiral:salta`, `espiral:agarra`, `espiral:enrola`, `espiral:gira`, `espiral:colide` e
  `espiral:pouso`. O símbolo é o desenho do usuário (25/11): o redemoinho de nove braços afinando em ponta, formas
  cheias sem buracos, traçadas da imagem pixel a pixel e simplificadas (`pecas/desenhos/espiral.json`, bisel fino como o
  do Oito Encadeado). Fica em `combate/espiralAbsoluto.ts`; as fotos saem
  de `SO=espiral,espiral-de-lado node testes/fotos-armas.mjs`.
- O bispo tem a Prisão de Areia (`b:golpe:caixao`, 200 óticoins; a ideia e a descrição são do usuário, 29/11, num
  desenho próprio; o nome é do usuário, 26/12). De longe (`aDistancia`), com ou sem a arma: o bispo não sai do
  lugar e usa a mão esquerda (a direita fica com a arma).
  - A mão erguida pra peça, a palma acende ("tiin").
  - A areia se junta: 150 grãos saem do chão em volta, numa espiral, e vão formando, de baixo pra cima, um cristal de
    areia (textura de areia e as arestas na cor da facção) em volta da vítima, que se encolhe com medo, presa e tremendo. O cristal é o da logo
    (pedido do usuário, 29/11): um losango alto de sete faces de larguras diferentes, a ponta de cima mais longa, com
    dez fragmentos de cristal flutuando em volta, que estouram junto no aperto. Cresce por um plano de recorte que sobe
    (`corte`). O tamanho sai da peça de verdade, pra nada dela ficar pra fora (bug visto pelo usuário, 29/11, e de novo
    em 5/12, com um print: a lança do cavalo saía do cristal). `tamanhoDoCristal` pega os vértices com a pose do esqueleto
    (`updateMatrixWorld` na vítima: o `updateWorldMatrix` não refaz o inverso da ligação da malha, e a medida saía
    espelhada depois do descanso) no rumo do ataque, com o meio na metade da peça ao longo dele (o cristal fica no
    `centro`, não na casa) e de lado pelo maior dos dois lados (a espada do peão troca de lado ao ir pra bainha). Cada
    ponto é conferido contra a casca de verdade do cristal (o perfil das sete faces, `PERFIL`, e a corda entre as
    pontas de cada face, `cascaEm`, com o balanço do giro), com folga de 18% (`FOLGA`). O cristal estica no rumo mais
    comprido (até 1,5 vez, `ESTICADAS`) e a altura acompanha a largura (`PROPORCAO`), pra continuar com o feitio da
    logo; fica o mais baixo, e depois o de menos área. Conferido fora do navegador, peça por peça, contando os pontos da
    vítima fora do cristal por raios (0 no cavalo de lança, no peão, na torre e no bispo). No aperto ela some logo no
    começo do encolhimento. O vento da areia gira em volta (`redemoinhoDeAr`, cor de areia).
  - Formado, o cristal sobe um pouco (0,55 do tamanho da vítima: "uma distância não tão longe do chão") com ela dentro,
    e um terço dos grãos corre do chão até ele, como uma coluna de areia.
  - O "ma": parado no alto, tremendo, a mão estendida tremendo em dois.
  - O aperto: o bispo fecha a mão de uma vez e puxa o tronco; o cristal compacta (58% da largura, 82% da altura), a peça
    some esmagada dentro (o golpe que decide: `impactoDeAnime`, o estouro de riscos e o anel cor de areia, o tremor) e
    os grãos estouram pra fora e caem no tabuleiro.
  - O cristal se desfaz (desce e some) com a areia caindo, e o bispo segue pra casa.

  Fica em `combate/prisaoDeAreia.ts` (as duas peças por cima do clipe, desfeito e refeito no laço, como o Puxão). Os
  sons são `caixao:junta`, `caixao:sobe`, `caixao:aperta`, `caixao:esmaga` e `caixao:desfaz`. O símbolo é o
  desenho do usuário (29/11): o cristal grande em pé, quebrado em facetas, com os cristais menores e os grãos voando em
  volta, traçado da imagem pixel a pixel com os vãos brancos de dentro (`pecas/desenhos/caixao.json`, bisel fino como o
  do Oito Encadeado). A câmera inclui o alto do cristal (`caixao` em `areaDaLuta`). Fotos:
  `SO=caixao node testes/fotos-armas.mjs`.
- O cavalo tem o Trovão Divino (`n:golpe:trovao`, 300 óticoins; a ideia, a descrição e o preço são do usuário, 30/11). De longe (`aDistancia`: ele não galopa nem salta até a vítima), com ou sem a lança.
  Quem sobe e desce é o cavalo inteiro, com o cavaleiro.
  - O cavaleiro ergue o braço direito pro céu e a mão acende ("tiin", `trovao:invoca`).
  - Um relâmpago cai do céu no cavalo e os dois disparam pra cima (7 casas, acelerando, com o rastro de luz e as linhas
    de velocidade) até sumir; o salto é o do clipe `Mortal`, com o tempo posto a cada quadro (`CLIPE`: agachar e
    decolar de nariz pra cima; depois a descida de patas esticadas). Lá em cima o cavalo fica escondido.
  - A nuvem escura se forma em cima da vítima (16 bolhas achatadas, de dentro pra fora, respirando, com a sombra redonda
    no chão e relâmpagos curtos piscando dentro, cada vez mais seguidos), e o vento gira nela (`redemoinhoDeAr`). A
    vítima olha pra cima: a cabeça e o pescoço pra trás, o peito arqueado, os braços abertos de medo, tremendo em dois.
  - A vítima vira pro cavalo no começo, pro casco acertar o peito pela frente.
  - O salto de sempre do cavalo só vale sem habilidade (bug visto pelo usuário, 30/11: o ramo do salto, em lanceAnimado,
    vinha antes do das habilidades, e o Trovão nunca saía; o testar-armas, que pegaria isso, só roda à mão).
  - Uns segundos depois (3 s do começo), o relâmpago sai da nuvem e o cavalo desce dentro dele, reto e acelerando, num
    mergulho (o clipe parado em 0,85 s, o nariz um pouco pra baixo), com uma pata só no peito da vítima, a dianteira
    direita (pedido do usuário, 30/11): ela estica por IK de dois ossos (`Pata_DD` e `Canela_DD`, com o casco na ponta da
    canela, achado na malha), e a esquerda fica encolhida, na pose do topo do salto (`PATAS_ENCOLHIDAS`). O cavalo fica
    onde o casco cai no ponto da frente do peito (`PATA_DIREITA`, medidas no clipe). O golpe que decide (`impactoDeAnime`,
    o estouro de riscos, o anel, a onda, as rachaduras, o tremor). A vítima achata sob as patas, o chão cede numa
    cratera (`abrirCratera`) e a gravidade a engole; o cavalo afunda junto até o chão e anda até o meio da casa.
  - A eletricidade fica (pedido do usuário: "por um médio período de tempo"): `eletrizar` desenha arcos curtos em volta
    do cavalo e do cavaleiro por 7,5 s, piscando em dois e cada vez mais raros, com estalos (`trovao:estala`). Segue a
    peça aonde ela for (o grupo copia a matriz dela; não é filho dela, pra não entrar nas cópias e medições da peça) e
    some se ela sair do tabuleiro.

  O relâmpago (`criarRelampago`) é instanciado: o miolo branco azulado e o halo da cor da facção, em zigue-zague
  redesenhado em dois, com galhos curtos. Sem luz nova na cena (uma luz a mais recompila os materiais no celular): o
  clarão é o brilho da própria nuvem (`emissive`). Fica em `combate/trovaoDivino.ts`. Os sons são `trovao:invoca`,
  `trovao:sobe` (com o relincho), `trovao:nuvem`, `trovao:desce`, `trovao:esmaga` e `trovao:estala`. O símbolo é o
  desenho do usuário (30/11): o relâmpago em zigue-zague, com o vão branco correndo por dentro do tronco e os galhos finos
  pros lados, traçado da imagem pixel a pixel (`pecas/desenhos/trovao.json`, bisel fino como o do Oito Encadeado). A câmera inclui a nuvem
  (`trovao` em `areaDaLuta`); a subida sai da tela, como no anime. Fotos: `SO=trovao node testes/fotos-armas.mjs`.
- O rei tem a Presença do Rei (`k:golpe:presenca`, 200 óticoins; a ideia, a descrição e o preço são do usuário, 1/12).
  De longe (`aDistancia`), com ou sem o cetro: o rei não sai do lugar.
  - O rei estende a mão direita pra peça, de palma pra baixo, e ela acende ("tiin"); a mão vai descendo, tremendo, como
    se apertasse, e no esmagamento desce num tranco.
  - A gravidade cresce aos poucos no lugar da peça (`forcaDaGravidade`): o chão escurece, quatro anéis se fecham pro meio
    cada vez mais depressa, riscos caem do alto cada vez mais numerosos e o ar gira pra baixo (`redemoinhoDeAr`).
  - A peça vira pro rei e se curva pra ele; tenta reagir três vezes (`REAGE`: se ergue um pouco, tremendo, com o
    rangido e o gemido), mas não aguenta (cada tentativa sobe depressa e a queda acelera, a gravidade vencendo). Os
    joelhos cedem: as canelas deitam pra trás e o corpo desce o que elas deixam de ficar em pé (a borda da canela rente
    ao chão; deitada, o joelho fica à altura do raio dela, `JOELHO`), e as mãos vão dos joelhos pro chão.
  - A cabeça no chão (corrigido a pedido do usuário, 1/12: a cabeça "se unia ao peito"). Quem encosta é a esfera da
    cabeça (raio 0,07, centro 0,039 acima do osso, igual nas seis peças), de rosto pro chão, com o alto da cabeça e o
    chapéu, a mitra ou a coroa deitados pra frente, rente ao chão. Antes a conta levava o osso da cabeça (a base do
    crânio) ao chão: o tronco passava de 90° e a cabeça se dobrava pra baixo do peito, atravessando o chão. O resto do
    corpo acompanha: os joelhos se abrem (`ABRE_OS_JOELHOS`) e o quadril recua e desce pros calcanhares
    (`RECUO_DA_COXA`), com os joelhos no chão; as costas se endireitam (`ENDIREITA`) e o tronco afunda entre as coxas;
    o pescoço desce do peito até a cabeça (`PESCOCO_ABAIXO`); as mãos espalmam dos lados da cabeça, cotovelos pra fora.
    Com os joelhos juntos não dá: o tronco das peças é curto (0,17, a coxa 0,19) e a cabeça ia parar dentro das coxas.
    O tronco gira em volta do quadril até o pescoço chegar à altura certa (a conta, `giroAteAAltura`, com o corpo de
    agora). Os braços pendem pro chão antes da IK (o tronco passa de 90° e, do clipe, o braço ficaria quase do lado
    oposto ao alvo: o giro mais curto desvirava o braço de um quadro pro outro) e a mão não passa de `ALCANCE` do braço
    esticado (no fim do alcance, a IK jogava o cotovelo longe).
  - No cavalo, as pernas dobram (pedido do usuário, 11/12; antes ele só afundava): `posarCavalo`. Primeiro as da frente
    (já cedem um pouco na curva, `CEDE_NA_CURVA`): o pedaço de cima com o joelho pra frente e a canela deitando pra
    trás (`JOELHO_DO_CAVALO`, `CANELA_DO_CAVALO`), até os joelhos baterem no chão (`aoAjoelhar`, agora no cavalo
    também, no lugar dos joelhos da frente) com ele de focinho pra baixo; depois as de trás, ao contrário (joelho pra
    trás, canela pra frente), até deitar. A conta: cada junta de cima fica à altura do pedaço de cima inclinado mais a
    canela em pé (com a ponta do casco, `PONTA_DO_CASCO`) ou a grossura dela deitada (`CANELA_DEITADA`); a peça inclina
    em volta do lado (`asin` da diferença entre a frente e a de trás, sobre a distância entre elas) e desce até as
    juntas ficarem nessas alturas; as pernas giram no mundo descontando a inclinação. As medidas saem dos ossos no
    começo (`medirPernasDoCavalo`, no espaço da peça). Inclinado, ele ergue a cabeça (`CABECA_ERGUIDA`: senão o focinho
    entrava no chão); o pescoço baixa com o peso e o rabo vai pra entre as pernas. O corpo vai achatando aos poucos
    (`AMASSA`, `ESPALHA`, desde os joelhos no chão até o esmagamento; a cada reação ele se ergue um pouco), e o
    cavaleiro, curvado pro rei, deita e é apertado contra o pescoço do cavalo (`CAVALEIRO_DEITA`, `CAVALEIRO_CURVA`),
    com a cabeça de lado sobre ele (`CAVALEIRO_DE_LADO`) e os braços abraçando o pescoço. O giro da peça é refeito a
    cada quadro (`rotation.x` e `z` zerados antes de inclinar). Os ossos do cavalo entram nos guardados
    (`OSSOS_DO_CAVALO`), e a pose achatada é a de que o esmagamento parte. Fotos: `SO=presenca-cavalo`.
  - A gravidade aumenta de uma vez (3,4 s): a peça achata na pose em que estava (a pose fica guardada em `esmagada`; antes
    voltava pra do clipe, de pé, já achatada), o que encostava no chão vai pro fundo da cratera, e a gravidade a engole
    (o golpe que decide: `impactoDeAnime` no peito de agora, o anel, a onda, as rachaduras, o tremor).

  Fica em `combate/presencaDoRei.ts`. Os sons são `presenca:pesa`, `presenca:range` e `presenca:esmaga`. O símbolo é o
  desenho do usuário (1/12): a coroa com a cruz e o losango, sobre os anéis da gravidade, com os riscos caindo, traçado
  da imagem pixel a pixel (`pecas/desenhos/presenca.json`, bisel fino como o do Oito Encadeado). Fotos: `SO=presenca node testes/fotos-armas.mjs`.
- A torre tem o Coliseu (`r:golpe:coliseu`, 1000 óticoins; a ideia, a descrição, o desenho e o preço são do usuário,
  9/12). No próprio tabuleiro (pedido do usuário, 10/12: sem a arena, as estruturas sobem do chão enquanto a torre corre).
  De longe (`aDistancia`: o lance só a vira pra peça; a corrida é da habilidade), com a arma da torre ou, sem nenhuma,
  uma marreta que surge nas costas num brilho e some no fim. As duas peças por cima do clipe, no relógio do jogo
  (`combate/coliseu.ts`, desfeito e refeito no laço):
  - Cada arma acerta o peito do seu jeito (`GolpeDaArma`; pedido do usuário, 13/12): a marreta (e a dos Martelos, e a da
    habilidade) com a face; o machado com a lateral da lâmina (`deLado`: o cabo no mesmo balanço, um tanto pra
    esquerda, e a lâmina virada pro lado direito da torre, de chapa pra peça, sem cortar; no pouso, a chapa bate no
    chão); a maça com o cabo (`COM_O_CABO`: as duas mãos abertas no cabo deitado na frente da barriga, a bola longe, do
    lado direito, e o meio do cabo empurrado no peito; o pulo é só um impulso, `puloMinimo`), pra os espinhos não
    prenderem a peça. O ponto que encosta (`contatoNa`) dá a altura do pulo e onde a torre para.
  - O voo é escolhido antes (`escolherOVoo`): no rumo da corrida e 3,3 casas, se couber; senão, desviado (até 105°) e
    mais curto (até 1,8), pelo que sai do tabuleiro (a peça, a torre, o pé das colunas e as argolas nas casas ou na
    borda; as colunas deitadas podem passar um pouco da borda). As outras peças não contam (saem do tabuleiro, abaixo).
    O golpe já vem com parte do desvio (`DESVIO_NO_GOLPE`: a torre pula meio de lado), menos com a peça na beira, pra
    torre não pular de fora.
  - As outras peças não ficam no coliseu (pedido do usuário, 11/12): quando a muralha começa a subir, afundam nas casas
    (`moverOutras`, uma depois da outra a partir da torre, com um pouco de poeira) e somem embaixo do tampo; voltam do
    chão depois das colunas afundarem, cada uma na altura de antes. Paradas o tempo todo (`userData.foraDoColiseu`, que
    o `atualizarGestoRPG` respeita), e as aliadas comemoram só na volta (`comemorarAliadas` no fim, não no esmagamento).
    Com outro tabuleiro no meio, voltam na hora (`encerrar`).
  - O brilho nos olhos; a torre sai correndo em passadas longas e pesadas (pedido do usuário, 10/12: `PASSO` 0,8 do
    modelo, uns 2,5 passos por segundo, a 1,44 do tamanho por segundo: 2 × `RITMO_DAS_CORRIDAS`): o pé pisa à frente e fica parado no chão enquanto o
    corpo passa por cima, sai atrás e volta pelo alto com o joelho subindo; o corpo desce no meio do passo e sobe no voo
    (`passadaEm`). Correndo, saca a arma das costas por cima do ombro direito e a leva atravessada nas duas mãos
    (`CARREGA`). Perto demais (a peça vizinha), ela antes recua num pulinho pra tomar distância (`recuo`).
  - Enquanto ela corre, o tabuleiro vira coliseu: as outras peças afundam, a muralha sobe da mesa em volta dele (raio
    6,9, em 12 partes, uma depois da outra a partir do lado da torre, tremendo e assentando), e as duas colunas sobem do
    chão onde a peça vai cair (depois de as outras peças saírem), terminando logo depois do pulo. A parte da muralha
    entre a câmera e a luta esmaece (`partesNoCaminho`, com a câmera passada por `atualizarColiseus`): o material fica
    sempre transparente (trocar `transparent` recompilaria o programa).
  - A muralha é a fachada do Coliseu de Roma em pedra de verdade (pedido do usuário, 11/12; antes era um cilindro com a
    textura dos arcos), em `combate/muralhaDoColiseu.ts`: 72 vãos (seis por parte), três andares de arcos com a
    meia-coluna da ordem de cada um (toscana, jônica, coríntia: o capitel muda), a arquivolta com a pedra de fecho, as
    impostas, o entablamento com a cornija, os pedestais e o parapeito nos andares de cima; o ático com pilastras,
    janelinhas em vãos alternados, mísulas e a cornija grande (2,76 de altura). As colunas e as molduras saem das duas
    faces (a muralha é vista de dentro, do outro lado, e de fora, na frente). De um lado, a ruína (`RUINA`: quanto resta
    de cada vão, em andares), descendo em degraus com os pilares quebrados de alto irregular, e nas pontas o contraforte
    inclinado (`contraforte`). Cada vão é montado reto uma vez e curvado no raio (`curvar`: o ângulo é x/raio, as
    normais giram junto e a textura vai pela face que o vértice mostra); as partes inteiras dividem uma geometria (quatro
    no todo, 56 mil triângulos desenhados, 2 MB). A cor é a da armadura (o material); a dos vértices só escurece o que
    fica de lado e embaixo (os vãos dos arcos, a parte de baixo das cornijas), e a textura é o travertino em canvas
    (as fiadas, os buracos dos grampos arrancados e o escorrido da chuva). Montar tudo leva uns 110 ms: as partes são
    montadas aos poucos, uma por vez quando o navegador está à toa, depois que o aquecimento termina
    (`prepararMuralhaAosPoucos`, chamada no fim de `aquecerEfeitos`), pra o coliseu não travar ao começar. Começando
    junto com o aquecimento, ela o atrasava (no CI, de 45 s pra 67 s e até passar dos 120 s do teste).
  - O pulo com o impulso (`PULO`, 0,75 do tamanho antes do acerto): o martelo vai pra trás (`ATRAS`), passa por baixo
    (`EMBAIXO`) acelerando e sobe no peito da peça (`NO_PEITO`, a 0,64 da altura dela, `ALTURA_DO_PEITO`). A altura do pulo
    sai dessa conta: os pés quase na altura do peito dela. O martelo segue pro alto (`NO_ALTO`) e a torre voa no embalo até
    pousar perto de onde a peça cai, batendo o martelo no chão (`NO_CHAO`, a onda e as rachaduras). As poses do martelo
    são a ponta do cabo, o rumo dele e o tronco, no espaço da torre; as mãos vão às pegadas do cabo por IK, como na
    marretada.
  - A peça, que vira pra torre e se encolhe com os braços na frente do rosto ao ver o pulo, voa girando uma volta e um
    quarto pra trás (`GIRO_NO_AR`), com o rastro e a câmera acompanhando o voo, e cai de costas entre as colunas, quica e
    desliza (`DESLIZA`).
  - As colunas antigas, dos dois lados de onde a peça parou, à mesma distância (`AO_LADO`): a base de molduras e o
    capitel redondo no torno (`LatheGeometry`), o fuste com vinte caneluras e as rachaduras do desenho na textura (a
    pedra na cor da armadura da peça), os frisos dourados e o colarinho de ferro com o olhal. Cada uma fica numa faixa
    (`FAIXA`, à frente e atrás da peça), pra caírem lado a lado sem se atravessar: a da esquerda da torre pega o peito e a
    cabeça, a da direita as pernas. A torre guarda a arma e olha as colunas; a peça tenta se erguer, olhando pra uma e
    pra outra. A câmera passa a olhar as colunas de frente (`sensacao.enquadrar`, pela linha do voo), com a torre, a
    peça e onde elas caem.
  - As correntes (elos instanciados, cada um virado 90° do anterior, na cor da armadura): do olhal de cada coluna até
    uma argola no chão ao pé da outra (as duas cruzam em X, como no desenho do usuário) e dali enterradas até a frente
    da torre. A torre se abaixa, agarra as duas pontas e as arranca do chão (a poeira corre da mão até a argola) e recua
    até esticá-las. Os elos vão a passo fixo ao longo da corrente, presos no olhal: correm pela argola quando a mão puxa.
  - Os puxões seguem as mãos (pedido do usuário, 10/12: as correntes se movem com o que a torre puxa). Quatro, uma mão
    por vez (a esquerda segura a corrente da coluna da direita): a mão vai à frente pela corrente, que afrouxa e cai em
    curva; puxa de uma vez com o corpo todo, a corrente estica e o tranco corre por ela até o alto; e a torre dá um passo
    pra trás segurando o que puxou. A corrente tem o comprimento de quando foi esticada (do olhal à mão, pela argola):
    quando a mão passa dele, a coluna inclina pro lado da argola até a corrente caber (`puxarAsColunas`, só aumenta, até
    `INCLINACAO_MAXIMA`) e balança no tranco. A puxada inclina mais a coluna dela (uns 2,5° por puxão); o corpo indo pra
    trás puxa um pouco a outra. A sobra da corrente (a mão à frente) vira folga, metade em cada trecho.
  - No último, com o corpo todo pra trás e as mãos nos quadris, as colunas passam do ponto e tombam (acelerando),
    cruzando no ar, e caem em cima da peça (o golpe que decide: `impactoDeAnime`, as lascas de pedra, a onda, as
    rachaduras, o tremor). A corrente de cima mantém o comprimento na queda (a folga da parábola de mesmo arco,
    `folgaDoArco`) e a torre larga as pontas.
  - A peça achata deitada na pose em que estava (como na Presença), fica um segundo e afunda no chão com as colunas e as
    correntes, a muralha desce na mesa e as outras peças voltam; a torre fica onde terminou, de pé e virada só em volta do eixo de cima
    (`endireitarRumo`), e o lance a leva dali pra casa.

  Os sons são `coliseu:salta`, `coliseu:balanca`, `coliseu:acerta`, `coliseu:pousa`, `coliseu:muralha` (com a multidão
  crescendo), `coliseu:ergue`, `coliseu:assenta`, `coliseu:corrente`, `coliseu:arranca`, `coliseu:estica`,
  `coliseu:range`, `coliseu:tomba`, `coliseu:esmaga` (com a multidão) e `coliseu:afunda`, além de `marreta:saca` e
  `marreta:guarda`. As geometrias, as texturas e a pedra de cada cor são feitas uma vez (a muralha tem um material por
  parte, descartado no fim); os materiais entram no aquecimento (`objetosDoColiseuParaAquecer`). O símbolo é o desenho
  do usuário (9/12): as duas colunas caneladas, as correntes cruzadas, os brilhos de quatro pontas e os arcos, traçado
  da imagem (`pecas/desenhos/coliseu.json`, com `tracado` em emblemas.ts). Conferido fora do navegador em quadros
  desenhados, com as peças nas casas como no jogo (a corrida, o pulo, o acerto, as colunas, os puxões, a queda e a
  volta pra casa), das brancas e das pretas, com a peça vizinha, longe, na beira e no tabuleiro cheio (a posição do
  teste). Fotos: `SO=coliseu node testes/fotos-armas.mjs`.
- O Ás (`todas:golpe:as`, 1000 óticoins, uma compra pras seis peças; a ideia e o preço são do usuário, 18/12): de
  qualquer peça, de longe (`aDistancia`: o lance só a vira). O meio do tabuleiro vira uma quadra de vôlei e a captura é
  um ponto (`combate/asDoVolei.ts`, as peças por cima do clipe, no relógio do jogo, desfeito e refeito no laço como o
  Coliseu):
  - A quadra: 3 casas por 6 no meio do tabuleiro, a rede em z = 0 e cada time do lado dele (as brancas do lado da
    fileira 1). O piso laranja e a zona livre azul por cima das casas, as linhas se desenhando de ponta a ponta (as
    laterais, os fundos, a do meio e as de ataque, a 1 casa da rede) e a rede subindo do chão (os postes, a malha, as
    faixas e as antenas listradas). As outras peças afundam nas casas, como no Coliseu (`foraDoColiseu`), e voltam no fim.
  - Os jogadores (`Papel`; refeito a pedido do usuário, 18/12: uma peça de cada, pra ficar mais vistoso): quem captura
    é o atacante, na entrada de rede da esquerda (a posição 4); do time dele, uma peça de cada tipo que não é o dele, a
    mais perto de cada tipo (`umaDeCada`; faltando tipos, as mais perto, pelas casas, com desempate pela coluna e pela
    fileira). Os papéis vão pela quantidade (`papeisDoTime`): o levantador (a dama primeiro, `LEVANTA_PRIMEIRO`), dois
    passadores, o meio (a torre primeiro, `MEIO_PRIMEIRO`) e o terceiro passador; o cavalo por último. Do outro lado, a
    peça capturada saca e o time dela também tem uma peça de cada tipo (pedido do usuário, 18/12; antes eram só três):
    as duas mais altas fazem o bloqueio duplo (`BLOQUEIA_PRIMEIRO`, `papeisDaDefesa`) e as outras, a defesa
    (`defensor`, `LUGARES_DOS_DEFENSORES`): a 6 no meio do fundo, a 5 no fundo da esquerda e a 4 na rede, que recua pra
    linha de ataque com o levantamento. Longe da paralela: ficam na base, viradas pra bola, mais baixas desde o
    levantamento e com o passinho quando o atacante salta (`posarDefensor`). Com poucas peças: uma aliada levanta e o
    atacante recebe; sozinho, ele passa pra si mesmo num arco só; com uma peça do outro lado, o bloqueio é simples.
  - Sem armadura e sem arma na quadra (pedido do usuário, 18/12: a regra do vôlei, nada de acessórios): cada peça afunda
    na casa e quem sobe no lugar dela na quadra é uma cópia sem nada (`pecaSemEquipamento`, em montarPeca.ts: o modelo
    como vem, com as mãos de sempre), montada aos poucos, uma por quadro, enquanto as de verdade afundam
    (`montarCorpos`). A cópia é filha do grupo das peças (o mixer anda com as outras), com `poseDeHabilidade` e
    `foraDoColiseu`. No fim, cada cópia afunda na casa quando a quadra já está se desfazendo (`troca`), e a peça de
    verdade volta do chão, vestida (`moverPeca`). Quem capturou troca na roda e volta do chão já na casa da peça
    capturada (o lance só o vira). A cópia da peça capturada é a que voa no nocaute; quem chama a tira no fim do voo
    (`descartarCorpoDoAs`, que descarta só as malhas juntadas dela). Sem o modelo (a peça geométrica), joga a própria
    peça, com a arma nas costas, como antes.
  - O saque viagem forte (pedido do usuário, 18/12; `posarSacador`): a peça capturada começa atrás da linha de fundo
    (`LUGAR_DO_SAQUE`), desce a bola e o corpo, lança alta e pra frente com as duas mãos (a bola sobe a 1,67) e olha
    ela subir; as três passadas (com o som de cada uma), a fincada como a do corte, o salto pra frente (0,52 do
    tamanho, saindo de trás da linha e caindo dentro da quadra, `POUSO_DO_SAQUE`) e, no ar, o corpo do corte (o arco,
    o braço armado, `posarCorteNoAr`). No braço armado o tempo do Ás corre a 1/4 como no corte, com o brilho na mão
    na cor dela (`aoArmar` com `doSaque`). O toque: o estalo, as linhas de foco, a câmera fechando, o anel, os riscos
    e o vento na cor dela; a bola voa mais rápido (`SAQUE_NO_AR`, 560 ms) com o rastro na cor dela, passando a rede a
    1,16. Ela pousa agachada e corre pra defesa. A quadra enquadrada vai até atrás das linhas de fundo.
  - O ponto: a peça capturada saca num dos que recebem (o atacante e os passadores; o cavalo só sem outro), sorteado
    pelo tabuleiro (as peças e as casas num hash: igual nos dois aparelhos
    e no replay). Quem recebe (`posarReceptor`, pedido do usuário: mais dinâmico) dá o pulinho no saque, espera
    agachado pendendo pro lado, dá o passo largo, se joga de lado com os braços na manchete (o corpo quase deitado no
    toque, girando em volta do quadril: `quadril` no estado), cai deslizando, rola de costas uma volta em volta do
    comprimento (`rola`) e levanta empurrando o chão. Nada do corpo entra no chão (`quantoEntraNoChao` ergue a peça). O
    lado sorteado vira pro outro se o levaria longe da quadra (`planejarMergulho`). O cavalo só dá o passo e tomba um
    pouco. O levantador entra na rede, vira pra entrada de rede e levanta; o meio salta numa bola rápida que não vem (a
    finta).
  - O ataque (pedido do usuário: a postura e a ênfase): as três passadas, a fincada (agacha fundo, o tronco curvado, os
    braços bem pra trás, `PES_DA_FINCADA`), os braços vindo com tudo na saída do chão; no ar, a esquerda aponta a bola, a
    direita arma atrás da cabeça com o cotovelo alto, o tronco em arco e torcido (`torce`, em volta do eixo de cima), as
    pernas dobradas pra trás (o C). No braço armado o tempo do Ás corre a 1/4 (`LENTO`, entre `LENTO_DE` e `LENTO_ATE`
    antes do corte; o relógio próprio `relogio`), com o brilho na mão e as linhas de foco (`aoArmar`); o corte sai no
    tempo de sempre: o tronco estala pra frente e destorce, as pernas fecham (o canivete, `PES_NO_CORTE`) e a direita
    cruza o corpo. A câmera passa a olhar de lado pra linha do corte (`aoEnquadrarOAtaque`), no lado em que já está e
    puxada uns 26° pra trás de quem ataca: quem corta e quem leva a bolada grandes na tela.
  - A bolada é no rosto (pedido do usuário): `ROSTO`, o centro da esfera da cabeça e a bola encostando na frente. A
    peça capturada, que entrou na defesa (a posição 1), se ergue no susto com as mãos no peito, tarde demais pra cobrir
    o rosto (o golpe que decide); o `nocautear` (altura 0,8) a joga pra fora do tabuleiro.
  - A bola depois da cara segue a física (pedido do usuário), calculada passo a passo no começo (`calcularRebote`, 1 ms
    por passo, guardada a cada 10): volta da cara com a força de frente que a cabeça deixa (`QUIQUE_NA_CARA`) e pouco
    do raspão (`ATRITO_NA_CARA`), o rosto inclinado pra cima e um pouco pra fora da lateral; cai na gravidade das peças
    (4,5), quica no chão perdendo a força de cima (`QUIQUE_NO_CHAO`) e um pouco da de lado, bate na rede se chegar nela
    e, sem força pra quicar, rola freando até parar; passando da beira do tabuleiro, cai na mesa. Fica parada até a
    quadra se desfazer e some com ela. Cada quique tem o som pela força (`as:quica` a `as:quica4`).
  - Quem recebe é o atacante: o passe sobe mais (`PASSE_MAIS_ALTO`), pra ele levantar do chão e ir pras passadas.
  - Depois: o time corre pra uma roda no meio da quadra (cada um pega o lugar na ordem em que está em volta dela, pra
    os caminhos não se cruzarem) e comemora (o clipe `Comemorar`, um depois do outro). O time da peça capturada fica na
    quadra, de braços caídos e cabeça baixa (`desanimar`), e todas só voltam pra casa com a comemoração acabada (pedido
    do usuário, 18/12: antes, o bloqueio voltava logo). Voltam primeiro as da última fileira, que passam pelas casas
    dos peões, e cada uma sai quando o caminho dela fica longe de quem já vai e de quem já chegou
    (`voltarSemTrombar`, `FOLGA_NA_VOLTA`). A quadra se desfaz, a rede desce e as cópias trocam pelas peças de
    verdade. O lance segue com a festa acabada e o voo da peça terminado (os dois).
  - Os toques são contas, não física: cada voo da bola é um arco de gravidade (`noArco`) entre os pontos em que a mão (ou
    os antebraços) da peça vai estar naquela hora (`pontoDaPeca`, pelo mesmo `estadoDe` que posa a peça: `BOLA_NO_CORTE`,
    `BOLA_NO_TOQUE`, `BOLA_NA_MANCHETE`, `ROSTO`; no cavalo, mais alto, `NO_CAVALO`). O saque passa a rede com folga
    (`gravidadePraPassar`). O cavalo não agacha nem deita (só tomba um pouco no mergulho).
  - A câmera: a quadra inteira vista do fundo de um dos times (`quadra` em `areaDaLuta`, com o rumo de lado), o ataque de
    lado antes do levantamento, o voo da peça e a roda da festa (`enquadrar`).

  Os sons são `as:apito`, `as:quadra`, `as:lanca`, `as:saque`, `as:zune`, `as:manchete`, `as:mergulho`,
  `as:levanta`, `as:salta`, `as:bloqueio`, `as:corte`, `as:acerta`, `as:quica` (a `as:quica4`), `as:grito`, `as:festa` e
  `as:desce`. O símbolo é o desenho do usuário (18/12, no lugar do nosso): a bola de vôlei com os riscos de velocidade e
  os redemoinhos de vento acertando as seis peças, que voam com os raios do impacto, traçado da imagem pixel a pixel
  com os vãos brancos de dentro (`pecas/desenhos/as.json`, com `tracado`, escala 1/600). A quadra é montada a cada vez
  (descartada no fim); a bola, uma vez só; os materiais entram no aquecimento (`objetosDoAsParaAquecer`). Conferido fora do navegador com os modelos de verdade (as cópias montadas sem vestir), nas
  brancas e nas pretas, com o cavalo atacando, com poucas peças, sozinho e sem as cópias: o time com uma peça de cada, a
  mão em cada toque a 0,06 a 0,08 do centro da bola, a bola passando a rede (1,16 no saque, 1,26 no corte) e a 0,22 das
  mãos do bloqueio, o centro da bola a 0,125 do centro da cabeça no acerto (encostando, de frente), a bola voltando a
  1,37 de altura e quicando seis vezes (a força de 3,4 a 0,3) até parar dentro do tabuleiro, ninguém entrando no chão
  no mergulho, as cópias tiradas, as peças de volta nas casas, quem capturou de pé na casa da capturada e o lance
  cortado no meio sem deixar nada. `testar-armas` confere os sons na ordem (o peão e a torre). Fotos:
  `SO=as node testes/fotos-armas.mjs`.
- A Palma Celestial (`todas:golpe:palma`, 1000 óticoins, uma compra pras seis peças; pedido do usuário, 25/12: a palma gigante
  que desce do céu, num desenho nosso, e uma habilidade de campo, que usa boa parte do
  tabuleiro). Em inglês, "Celestial Palm". De qualquer peça, de longe (`aDistancia`: o lance só a vira). No próprio
  tabuleiro, as peças por cima do clipe, no relógio do jogo (`combate/palmaCelestial.ts`, desfeito e refeito no laço como o
  Ás), uns 8,2 s:
  - A saudação: a palma em pé na frente do peito acende (o "tiin"). As outras peças afundam nas casas, como no Coliseu
    (`foraDoColiseu`), e voltam do chão no fim; as aliadas comemoram na volta.
  - As nuvens se juntam bem alto (5,6) em cima da peça capturada, respirando; quem ataca agacha e salta pro céu pelo clipe
    `Mortal` (os tempos em `CLIPE` e `CLIPE_DO_CAVALO`), com o rastro, até sumir. A peça capturada vira pra quem atacou e
    olha pro céu, tremendo.
  - O céu abre: a coluna de luz dourada desce, a roda de luz gira no alto e a palma gigante se forma dentro dela (dourada,
    com a borda acesa, `materiaisDaPalma`), com uns 4,7 de comprido e 3,9 de largo (em casas), descendo até o "ma" (3,2 de altura). Quem atacou reaparece
    no ar atrás do pulso, a palma estendida pra baixo e a outra mão em pé no peito; os dois tremendo em dois. A câmera da
    luta olha de lado e de baixo (20° a 46°), e as nuvens do lado dela ficariam na frente da palma: as que tampam a palma
    parada no "ma", vistas da câmera (`tampaAPalma`, com a câmera passada por `atualizarPalmas`), se abrem de vez
    (encolhem até sumir) quando o céu abre, e não voltam.
  - A descida: a palma e quem ataca caem juntos, acelerando, com o vento; a palma esmaga a peça contra o tabuleiro (o
    golpe que decide: `impactoDeAnime`, os anéis, a onda, a poeira em volta da mão, as rachaduras e o tremor). Quem
    atacou pousa agachado atrás do pulso, com a palma no chão (o cavaleiro estende a mão pra frente).
  - A palma se desfaz em luz, subindo, e fica a marca funda da mão no tabuleiro, com a beira em brasa esfriando e a peça
    achatada no fundo, que a gravidade engole; a marca fecha da beira pro meio e as outras peças voltam.
  - A mão é uma conta (`distanciaDaMao`: a palma de cantos redondos e os cinco dedos, cápsulas afinando, unidas de leve).
    Dela saem a marca no chão, com o mesmo contorno (`regiaoDaMao`: a grade cortada pela conta; a tigela, a beira em
    brasa e a tampa da cratera, como em cratera.ts), e a palma gigante em 3D (`palmaGigante`: a palma extrudada com o
    bisel, os dedos, as juntas e as unhas). As formas da mão direita são feitas uma vez, no aquecimento
    (`objetosDaPalmaParaAquecer`, uns 300 ms); as da esquerda são o espelho delas (`espelhada`), pra não travar o lance.
  - Onde a mão cai (`ondeAPalmaCai`): 24 giros e 12 desvios da peça capturada (que fica sempre debaixo da palma), o que
    tem menos mão fora do tabuleiro (`BEIRA_DA_MARCA`), com um lugar pra quem ataca pousar dentro dele, perto do rumo do
    ataque. A mão é a direita; com uma arma na direita (`seguraArma`), a esquerda (`ladoDaPalma`). A câmera enquadra a
    mão, o pouso e o alto do "ma" (`areaDaPalma`, a `quadra` do lance).
  - Os sons são `palma:saudacao`, `palma:afundam`, `palma:nuvens`, `palma:salta`, `palma:ceu`, `palma:forma`,
    `palma:desce`, `palma:esmaga`, `palma:desfaz` e `palma:fecha`. O símbolo é o desenho do usuário (26/12, no lugar do
    nosso): a palma aberta saindo da manga, no círculo de riscos de vento, em pé (pedido do usuário, 26/12: deitada,
    com os dedos pra frente, não; `palma` gira o desenho um quarto de volta, os dedos pra cima), traçado da imagem pixel a pixel (`pecas/desenhos/palma.json`, com `tracado`, escala 1/470). A imagem tem a
    sombra da palma em cinza, que com o limiar de sempre virava mancha preta: foi traçada com o limiar 72.
  - Conferido fora do navegador, com os modelos de verdade e quadros desenhados: o peão no meio, a captura no canto e na
    beira, o rei e o cavalo de lança (a mão esquerda), vistos da câmera da luta (em perspectiva, de lado); a marca dentro
    do tabuleiro, a peça achatada no fundo, as outras de volta nas casas, nada sobrando na cena. `testar-armas` confere
    os sons na ordem (o peão e o cavalo). Fotos: `SO=palma node testes/fotos-armas.mjs`. Na tela, ainda não.
- Nas outras habilidades a vítima também reage: no Puxão, vê a rainha carregando, vira pra ela e se inclina pra trás com
  os braços na frente; puxada, resiste inclinada pra trás e arrastando os pés, se debatendo, até ser arrancada do chão
  (`ARRASTA_ATE`, `ARRANCA_ATE`). No Retalhamento, recua e cambaleia a cada corte, um pra cada lado (`sacudir`).
- Toda habilidade vira a vítima de frente pra quem ataca antes da pose dela (o Oito Encadeado, o Espiral, o Puxão, o Trovão e a
  Presença já viravam; a Expansão e a Prisão passaram a virar, 4/12). As poses da vítima (inclinada contra o vento,
  encolhida de medo, os braços pra trás) são no corpo dela: de lado ou de costas pra quem ataca, saíam tortas, e a
  habilidade "se distorcia vindo de certos ângulos" (visto pelo usuário). Conferido fora do navegador: cada habilidade
  rodada vindo de frente e na diagonal de trás (0° e 135°) dá as mesmas posições dos ossos no rumo do ataque (até o
  voo, que depende de onde fica a borda do tabuleiro).
- A peça capturada fica parada desde o começo do lance (pedido do usuário, 9/12: ela se mexia e a habilidade saía
  distorcida): `pararParaACaptura` (gestos.ts), chamado em lanceAnimado, a devolve ao descanso (o lugar e o giro da
  casa), corta as sequências e os clipes (só o Parado, inteiro, sem mistura) e marca `capturada`, que barra o gesto de
  vez em quando, o gesto amigável (também o que já estava marcado com atraso), a recusa, a comemoração e a inércia.
  Antes, só a pose da habilidade a protegia, e até ela começar (quem ataca guardando a katana, virando, andando) a
  vítima podia gesticular (o peão sacava a katana), seguir num mortal, fazer a recusa ao toque ou balançar na mola. A
  recusa também não sai com um lance andando (tocar na própria peça correndo pra capturar a tirava do caminho).
  `sincronizarPecas` tira a marca da peça que continua na casa. Conferido fora do navegador, com o mixer de verdade.
- A peça derrotada fica imóvel (`imobilizar`, em modelosRPG.ts; bug visto pelo usuário, 4/12: a esmagada continuava se
  mexendo): no golpe que decide (`impactoDeAnime`), no nocaute (`nocautear`) e na marretada (`esmagarPeca`), o clipe
  dela para onde está, sem gestos nem inércia; só a pose da habilidade (ou do voo) mexe nela até sumir. O tabuleiro tira
  a marca da peça que continua na casa (`sincronizarPecas`), pra uma captura cortada no meio não deixá-la parada.
- O cavalo como vítima (pedido do usuário, 4/12: "algumas habilidades não ocorrem de maneira padronizada no cavalo"). O
  cavalo é um cavaleiro com o esqueleto do Mixamo (`Hips` em diante) montado num esqueleto de cavalo (`Cavalo`, o corpo;
  `Pescoco`; `Cauda`; `Pata_DD`/`Canela_DD`… dianteira/traseira e direita/esquerda), cujos ossos vêm sem o prefixo
  `mixamorig` (`ossoRPG` também acha esses, só se forem ossos). Antes, toda reação ia no cavaleiro, como se fosse gente:
  - o corpo largado (`corpoLargado`, realismo.ts) deixa o cavaleiro de pernas na sela (soltas, atravessavam o cavalo) e
    joga as patas do cavalo pra trás e abertas, as canelas dobrando, o pescoço arqueado e o rabo arrastado
    (`cavaloLargado`); os ossos do cavalo entram em `OSSOS_DO_CORPO_LARGADO`, então todas as habilidades que largam o
    corpo (Puxão, Expansão, Espiral, Oito Encadeado, Prisão, lança, nocaute) já salvam e desfazem eles;
  - de frente, o golpe pega na cabeça do cavalo (`cabecaDoCavalo`, um ponto medido no espaço do osso do pescoço: segue o
    pescoço quando ele mexe), não na do cavaleiro, que fica lá atrás. Quem bate de perto para diante dela
    (`bordaDaVitima`, em lutaSemArma.ts: o cavalo visto de cima, 0,45 na frente, 0,32 atrás e 0,2 de lado; antes, 0,2 de
    qualquer lado, e o peão socava de dentro da cabeça do cavalo), e a câmera espera quem bate nessa parada;
  - no Oito Encadeado, os ganchos acertam a cabeça do cavalo: o pescoço dele estala pra trás, sacode e roda tonto, o cavaleiro
    só balança, e o corpo não cede (os cascos afundariam); no cambaleio (`sacudir`), o pescoço do cavalo vai pra trás
    junto; na Expansão, a parede da bolha encosta na borda do corpo do lado da rainha (na cabeça do cavalo de frente; antes
    a bolha a atravessava);
  - o Espiral, o Puxão, a Prisão, o Retalhamento e a Presença já pegavam o cavalo inteiro (conferido em quadros
    desenhados fora do navegador). No Trovão de cavalo contra cavalo, o casco mira o peito do cavaleiro, e o cavalo que
    desce passa rente à cabeça do de baixo.
- Toda habilidade segue o padrão de anime (`brilhoDeAnime`, `impulsoDeAnime` e `impactoDeAnime`, em
  `combate/habilidades.ts`): o brilho com o "tiin" no começo (os olhos, a palma, a lâmina), o impulso quando o golpe sai
  (estalo, linhas de foco, a câmera fechando) e, no golpe que decide, o quadro de impacto, as linhas de foco, a faísca e
  a câmera abrindo. Os sons são `anime:brilho` e `anime:estala`. Uma habilidade nova chama os três.
- O ar empurrado por tudo que gira (pedido do usuário, 28/11): `redemoinhoDeAr` (efeitosDeAnime.ts) é uma meia-lua de
  vento no plano do giro, girando pro mesmo lado, abrindo e sumindo; fica onde nasceu, então quem gira e anda deixa um
  rastro de redemoinho. A força (0 a 1) é a rapidez do giro: mais forte, maior e mais visível. Em toda habilidade:
  - Espiral: a cada meia volta da broca (que gira 4 vezes por volta da espiral, 12 na queda, acelerando; eram 2), em três
    alturas do corpo, pro lado em que ela gira (`aoVento`); no giro rápido, também o risco do vento passando;
  - Puxão: a cada quarto de volta da hélice, no meio do corpo, no plano dela (mais forte no meio do giro);
  - Oito Encadeado: a cada meia volta do oito, deitada no peito do peão, pro lado do balanço (`aoBalancar`), e a cada
    gancho, no queixo da vítima;
  - Retalhamento: a cada corte, no plano da lâmina, um pra cada lado;
  - Expansão: três meias-luas abrindo em volta da rainha quando a barreira explode.
- Os efeitos de anime ficam em `src/tabuleiro/combate/efeitosDeAnime.ts` (cada um já sai no tamanho do começo: sem
  isso, o primeiro quadro mostrava a faísca e o anel no tamanho 1, um clarão enorme) (`emDois`, `acaso` pro tremor desenho a
  desenho, `linhasDeVelocidade`, `faisca`, `criarLeque`, o borrão atrás do que gira) e, os de tela, na
  `SensacaoDaPartida` que o lance entrega a cada habilidade: `linhasDeFoco` (um canvas por cima do 3D, redesenhado em
  dois), `quadroDeImpacto` (filtro de negativo no canvas; nada com "menos movimento") e `socoNaCamera` (o campo de visão
  fecha ou abre e volta). Qualquer habilidade nova usa os mesmos.
- O realismo das ações (`src/tabuleiro/sensacao/realismo.ts`): `REALISMO` é a porcentagem de física de verdade (hoje
  70%; 100% seria um boneco de pano solto, 0% a peça dura de desenho animado), e menos movimento a reduz. `corpoLargado`
  põe a pose do corpo arrancado por cima do clipe (costas arqueadas, membros pra trás ou pra frente, abertos, tremulando)
  e `massaDaPeca` dá o peso de cada peça. Seguem o Puxão, o Oito Encadeado e o nocaute dos golpes simples. A peça com
  `userData.poseDeHabilidade` (as duas de uma habilidade, a vítima no ar) fica fora da inércia de quem anda e dos gestos.
- A rainha tem também a Expansão Divina (`q:golpe:empurrao`, 500 óticoins; a ideia, o bilhete e o símbolo são do
  usuário, 21/11). Luta com as mãos (`maosLivres`): vai até a vítima sem sacar a arma, e vale com qualquer arma. Do
  bilhete: a peça vai até a casa da outra e, as duas no mesmo lugar, carrega a habilidade como uma bolha de vento e
  repele a peça capturada pra fora do tabuleiro. De pose em pose, como o Puxão:
  - ela recolhe as palmas na frente do peito, uma de frente pra outra, e desce o corpo; o brilho de anime entre elas;
  - a bolha é uma barreira (pedido do usuário, 22/11): nasce entre as palmas e, em 0,6 s, cresce até cobrir a rainha
    inteira, do chão ao alto da cabeça (centro no meio do corpo, raio de 0,7 vez a altura dela; o tabuleiro corta a
    esfera embaixo, e ela fica pousada como uma cúpula). Nada a atravessa, de nenhum lado: a superfície é clara na borda
    e quase transparente no meio (um sombreador próprio, com faixas de vento girando), e correntes de vento correm por
    ela em todas as direções, com três anéis girando e o ar sugado de fora;
  - a parede da bolha chega na vítima e a empurra pra trás conforme cresce (a esfera cortada na altura do peito dela):
    ela resiste inclinada, os braços na frente do rosto, os pés escorregando, tremendo. Cheia, a rainha treme em dois;
  - o empurrão: as palmas saem de uma vez e a bolha se expande como uma onda (até 2,8 vezes) e some, com a onda no chão
    e a poeira em volta da rainha. A parede passa pela vítima (o golpe que decide: o quadro de impacto, o anel e os
    riscos no peito dela), e ela voa alto, por cima de tudo, até passar da beira e cair na mesa (`nocautear` com
    `foraDoTabuleiro`);
  - a rainha fica um instante com as palmas pra frente e volta.

  Fica em `combate/expansaoDivina.ts`; os sons são `empurrao:carrega`, `empurrao:solta` e `empurrao:estouro`. O
  símbolo (`EMBLEMAS.empurrao`) é a segunda imagem do usuário (12/12, no lugar da redesenhada da imagem de mangá de
  21/11): a bolha de vento, uma meia cúpula no chão com o núcleo de luz e os raios, as cinco setas pra fora com os
  riscos de velocidade, as nuvens, as estrelas de quatro pontas e a linha do chão. Traçado da imagem pixel a pixel
  (`pecas/desenhos/empurrao.json`, com `tracado`, bisel fino como o do Oito Encadeado). Fotos:
  `SO=empurrao,empurrao-de-lado node testes/fotos-armas.mjs`.
- Os blocos de habilidade (pedido do usuário): até três habilidades na mesma peça, e na captura quem joga escolhe qual
  usar.
  - O 1º bloco é grátis; o 2º custa 50 e o 3º, 70 óticoins, uma vez por peça (`peça:bloco:2`, `peça:bloco:3`, preços em
    `blocosDeHabilidade` no catálogo).
  - Toda peça com alguma habilidade tem os três blocos, como o peão (pedido do usuário, 29/11; antes, um bloco só era
    vendido quando a peça tinha habilidades pra ele): hoje as seis (o rei desde a Presença, a torre desde o Coliseu, 9/12).
    Uma peça sem nenhuma não teria bloco à venda até ganhar a primeira. O 3º pede o 2º antes (`falta-o-bloco-anterior`). O aparelho
    (`NA_LOJA`) e o servidor (`precoNaLoja`) seguem a mesma regra.
  - Cada bloco é uma parte da peça: `golpe`, `golpe2` e `golpe3`, com as mesmas opções. O servidor confere o bloco
    comprado (`bloco-bloqueado`) e a habilidade comprada (a parte `golpe` do catálogo vale pros três; até 18/12, a do
    2º e do 3º bloco passava sem a compra conferida). A mesma
    habilidade escolhida noutro bloco muda de bloco, no servidor e no aparelho.
  - A Personalização mostra os três blocos ao tocar em Habilidade; a Loja vende os blocos na aba Habilidades, depois
    das habilidades da peça, com o símbolo de placas (`emblemaDoBloco`). O nome do 2º e do 3º bloco é "Habilidade 2" e
    "Habilidade 3" (`rotuloDaParte`): `personalizacao.parte.golpe2` não existe, e pedir esse texto deixava a tela
    inteira escura até reabrir o jogo, com os blocos liberados (bug visto pelo usuário, 26/12, achado pelo registro de
    erros: "reading 'replace'" no `tradutor`).
  - Na captura (`tentarMover` no ChessBoard3D), "Como capturar?" antes do lance (pedido do usuário, 5/12: em toda
    captura, com a opção de desligar): as habilidades que podem sair (`habilidadesQuePodem`: a peça certa e a arma na
    mão) e os golpes de sempre (`golpesQuePodem`, `GOLPES_DA_CAPTURA` em conta/habilidades.ts): o "Golpe normal" (o
    da arma, só com uma na mão), os Socos e o Chute; o cavalo tem as Patas (o salto) no lugar das mãos. Pergunta com
    duas opções ou mais, com o último golpe daquela peça marcado (`jogo/ultimoGolpe.ts`, no aparelho; `data-marcada`),
    só pela borda: o texto "último" embaixo saiu (pedido do usuário, 9/12).
    Os símbolos são os da Loja (pedido do usuário, 9/12): a habilidade, o símbolo dela no pedestal; o golpe normal, a
    arma na mão, de três quartos (`pecas/retratoDoExpositor.ts`: o expositor desenhado num renderizador à parte, que
    fecha logo depois, e guardado como imagem; `data-retrato-do-golpe`). Os da vestimenta de quem joga são desenhados
    com antecedência (`agendarRetratos`, chamado em `sincronizarPecas`): 2,5 s depois, com o jogo parado, um por vez em
    tempo livre. Desenhados só na hora da pergunta, demoravam a aparecer (visto pelo usuário, 9/12). O que ainda faltar
    é desenhado logo depois de a pergunta aparecer. Os socos, o chute e as patas, que a Loja não vende, ficam com o
    sinal; sem WebGL (e nos testes sem desenho), todos.
    Desligado nas Configurações ("Escolher o golpe na captura", `config.escolherGolpe`), volta ao de antes: só
    pergunta com duas habilidades ou mais. Os socos, o chute e as patas deixam a habilidade e a arma de lado
    (`armaNoGolpe`, em lanceAnimado): a peça luta como quem não tem arma. O `jogar` dos testes joga como desligado;
    `jogar(de, para, true)` pergunta. A escolha vai em
    `executarLanceComAnimacao({ ..., habilidade })`; sem escolha vale a do primeiro bloco que pode. A máquina varia
    (`golpeDaMaquina`): a habilidade 6 em 10 vezes, quando tem; do resto, o golpe da arma 7 em 10, e as mãos. Na partida contra
    outra pessoa a habilidade (escolhida ou a única) vai no lance (`enviarLance(..., habilidade)`); o servidor só
    repassa se a peça a tem equipada num bloco, ou se é um golpe de sempre dela (`GOLPES_DE_SEMPRE`; as patas só no
    cavalo) (`habilidadeConferida`; se não confere, relê o banco uma vez, pra quem
    equipou depois de entrar) e o adversário vê a mesma (`andamento.habilidadesDaSala`, pelo número do lance). O lance
    sai antes do estado inteiro: ao contrário, o outro aparelho enfileiraria o lance sem a habilidade. Na promoção com
    captura, a peça da promoção vem antes.
  - A prévia da Loja tira os outros blocos, pra não perguntar.
- A bainha da katana fica mais inclinada (pedido do usuário, 30/11: "normalmente ambas ficam em um ângulo maior"): no
  modelo ela vinha 16° pra baixo e aberta 45° pra fora, e o braço esquerdo pendurado passava por dentro dela e da
  espada guardada. Ao carregar o modelo do peão, a saya e o cabo giram em volta da boca até 38° pra baixo e 32° pra fora
  (`pecas/bainha.ts`, uma vez: as peças clonadas usam a mesma geometria); a espada segue a mesma linha. A "postura de
  samurai" (a mão esquerda descansando na bainha, uma IK por cima do clipe) saiu a pedido do usuário (4/12): causava
  bugs na execução das habilidades. Sem ela, o braço pendurado pode voltar a cruzar a bainha.
- A katana fica na bainha quando a peça não vai usá-la (bug visto pelo usuário). Um gesto com a katana cortado no meio
  por um lance perdia a guarda: a nova sequência invalidava o "guardar" do fim do gesto, e a katana ficava na mão. Com
  ela na mão saíam o Oito Encadeado e os socos. Agora `embainharAntes` (lanceAnimado)
  guarda a katana antes:
  - das habilidades de longe e das de mãos livres;
  - dos socos e do chute;
  - do passo de sempre.

  Se a guarda não terminar em 1,6 s, segue sem ela. A vítima de qualquer captura perde a katana da mão na hora.
  `testar-armas` confere a katana voltando pra bainha (`sacarKatanaParaTeste`, `katanasNaMao`) e a escolha da
  habilidade (`escolherHabilidade`).
- As habilidades têm cadastro único: `src/conta/habilidades.ts` (`HABILIDADES`) diz de que peça é cada uma, se vai até
  a vítima (`corpoACorpo`) ou não (`aDistancia`), se pede uma arma na mão e se luta com as mãos (`maosLivres`: vai
  até a vítima sem sacar a arma). A animação de cada uma fica em
  `src/tabuleiro/combate/habilidades.ts` (`CAPTURAS`): ela recebe a cena, as duas peças, `sentirImpacto` e `fim`. O lance
  animado acha a habilidade de quem captura (`habilidadeDaCaptura`) e chama a captura dela. A Personalização e a Loja
  leem o cadastro: a explicação, o aviso da arma e o complemento "com a katana".

### A arena da habilidade

- Pedido do usuário, 9/12: as habilidades que pedem um campo maior que o tabuleiro lutam num campo próprio
  (`cena/arenaDaHabilidade.ts`). Das que havia, nenhuma passou pra ela (o usuário não viu necessidade). O Coliseu da
  torre foi a primeira (9/12) e voltou pro tabuleiro (10/12: o usuário preferiu as estruturas subindo do próprio chão);
  hoje nenhuma habilidade usa a arena, que fica pra próximas e pro `?arena=1`. Na mesma cena e no mesmo renderizador (outro contexto gráfico pesaria no celular de 4 GB), e as peças
  ficam onde estavam: a luta usa as coordenadas do tabuleiro, só ganha espaço em volta (o chão vai a 44 de raio, o céu a
  46).
- A passagem: a esfera de energia na cor da facção (`brilho` de `materiaisPorFaccao`) sai do peito de quem ataca e
  cresce engolindo o tabuleiro (opaca: o que fica dentro dela some); quando a borda passa da câmera, o clarão e a
  arena. O tabuleiro, a mesa, as coordenadas, os destaques e as outras peças ficam escondidos (só os que estavam à
  vista, e voltam no fim); ficam as luzes, as duas peças e as sombras de contato. A névoa e o fundo viram os da arena
  (o horizonte) e voltam. Na arena: o chão escuro com a grade das casas (as linhas caem nas do tabuleiro escondido e
  seguem até o horizonte), o sigilo aceso girando embaixo da luta (anéis, marcas, o octograma e oito círculos), o céu
  com o horizonte na cor da facção e as estrelas, e os brilhos subindo. Na volta, o céu se fecha num clarão, a esfera
  reaparece em volta da câmera e encolhe até quem atacou. Com "menos movimento", só o clarão, mais fraco.
- No lance (`lanceAnimado`), a luta inteira virou `lutar()`: na hora, ou depois de a arena abrir (`aoAbrir`, uns
  0,85 s depois do lance, com a câmera da luta começando ali). A arena fecha em `seguirParaDestino` (a vítima já saiu)
  e a peça anda pra casa com o tabuleiro de volta. Outro tabuleiro no meio (`vigente`) desfaz tudo na hora. As peças
  da arena não começam gesto (`userData.naArena`), o voo da vítima não cai na mesa (`chaoSemBeira`, em nocaute.ts) e
  a câmera não conta as peças escondidas como obstáculo. Os sons são `arena:abre` e `arena:fecha` (sem a medição do
  `medir-som`, que pede o Playwright; volumes na faixa dos outros). Os materiais entram na preparação dos programas
  (`objetosDaArenaParaAquecer`, em aquecerEfeitos).
- Pra ver a passagem sem habilidade de arena: `?arena=1` no endereço faz toda captura das peças de modelo passar por
  ela (`arenaDeTeste`; nos testes, `window.__comArena`). `testar-golpe-que-pesa` confere a captura na arena: abre, o
  tabuleiro some, fecha, volta e as peças terminam em ordem; a lógica (o que some e volta, a névoa, a desistência e a
  passagem calma) foi conferida também fora do navegador.
- A habilidade de arena: `arena: true` no cadastro (`conta/habilidades.ts`). A animação recebe a arena aberta
  (`c.arena`) e pode usar o espaço em volta à vontade: o cenário dela entra por `arena.adicionar`, que o tira e descarta
  (geometrias e materiais, não as texturas) quando a arena fecha. O que mexe no tampo (a cratera) é do tabuleiro, não
  da arena: cada uma cuida do chão dela. A luta pode ir longe: na volta, as peças que continuam no tabuleiro saem da
  arena no lugar em que entraram (`lugaresDeAntes`) e o lance as leva dali pra casa. A câmera pode reenquadrar no meio
  da luta (`sensacao.enquadrar(pontos, rumo)`, o `enquadrarLuta` com outros pontos).

### Como adicionar uma habilidade

1. **Catálogo** (`src/catalogos/personalizacao.json`): o nome em `habilidades.<peça>` e o preço em
   `loja.<peça>["golpe:<nome>"]`. O servidor lê o catálogo, então publica o servidor junto (`wrangler deploy`). A 2ª e a
   3ª habilidade de uma peça abrem sozinhas a venda do 2º e do 3º bloco dela. Uma habilidade de todas as peças vai em
   `habilidades.<peça>` das seis e o preço em `habilidadesDeTodas` (ver o Ás), com `peca: 'todas'` no cadastro.
2. **Cadastro** em `src/conta/habilidades.ts`: a peça, o alcance, a arma exigida e, se precisa de um campo maior que o
   tabuleiro, `arena: true` (ver "A arena da habilidade"). Uma arma nova exigida pede dois
   textos: o aviso na Personalização e o complemento na Loja.
3. **Animação** em `CAPTURAS` (`combate/habilidades.ts`): o padrão de anime (`brilhoDeAnime` no começo,
   `impulsoDeAnime` quando o golpe sai, `impactoDeAnime` no golpe que decide; `redemoinhoDeAr` em todo giro ou arco
   rápido, com a força da rapidez); no acerto, `c.sentirImpacto()` e, depois do
   congelamento, `c.fim()` quando a vítima já saiu (ou `nocautear`, que chama `fim`). Uma pose do corpo própria segue o
   puxão e o Oito Encadeado:
   - um módulo em `combate/`;
   - o começo marcado em `agoraDoJogo()`;
   - desfazer e atualizar no laço do ChessBoard3D.
   Quem gira a peça pelo quaternion devolve só o rumo no fim (`endireitarRumo`, em movimento.ts): virada pra -Z (as
   brancas), o Euler tirado do quaternion vem espelhado (x e z em π), e o `rotation.y` que o lance põe depois virava a
   peça ao contrário (a torre branca corria de costas pra casa depois do Coliseu, visto pelo usuário em 10/12). O
   `virarRPG` lê o rumo pelo quaternion (`rumoDaPeca`).
4. **Símbolo** em `EMBLEMAS` (`pecas/emblemas.ts`). Para um desenho do usuário: `node scripts/ferramentas/tracar-desenho.mjs
   imagem.png src/tabuleiro/pecas/desenhos/<nome>.json [limiar]` e `tracado(desenho, quadro)` (o centro do JSON e a
   escala, uns 1,5 dividido pelo lado maior do desenho: 1/820 num de 1200 px). O limiar (128 se não vier) é a média
   abaixo da qual o pixel é preto: com sombra cinza no desenho, um mais baixo (72, na Palma). Todas as partes saem numa malha só (`extrudarFino` com a lista de formas): um desenho por símbolo na Loja.
5. **Textos** `personalizacao.opcao.<nome>` e `personalizacao.habilidade.<nome>` nos três idiomas, e os sons em
   `SONS`.
6. **Testes:**
   - em `testes/testar-armas.mjs`, a captura com a habilidade vestida (`vestir: { <peça>: { golpe: '<nome>' } }`);
   - em `fotos-armas.mjs`, as fotos de cada fase;
   - `testar-golpe-que-pesa` acusa o que faltar do cadastro, da animação, do símbolo, do preço ou dos textos
     (`habilidadesIncompletas`).
   - o vídeo, antes de publicar (pedido do usuário, 18/12: conferir e corrigir antes de subir): a cena em `CENAS` de
     `testes/video-habilidade.mjs` e `HABILIDADE=<nome> IMPRIMIR=1 node testes/video-habilidade.mjs`. A captura inteira,
     na vista de jogo, em pé (720 × 1280), com o som, gravada quadro a quadro como a propaganda (o relógio parado, 32 ms
     por quadro; `__quadroAQuadro` vale também fora da propaganda, e `anotarSonsDoVideo` e `lanceAndando` são ganchos de
     teste). Sem placa de vídeo, só no CI: um ramo de teste troca o `testar-blitz.mjs` pelo gravador e os outros testes
     de tela por nada; o MP4 sai no log (`VIDEO`, em base64) e vai pra pasta Download do celular. O ramo é apagado depois.
- Toda peça começa sem arma: as armas aparecem só em quem liberou e vestiu. O adversário online veste o que comprou, e a
  máquina veste o sorteio da partida (ver abaixo).
  Peão: katana, espada, kunai, Ceifadora ou Nunchaku. Torre: marreta, machado (lâmina em meia-lua), maça ou os Martelos do Juízo. Cavalo: lança. Bispo: cajado, livro de
  magia ou Foice dos Caminhos. Rainha: cristal, lua ou Moinhos Gêmeos. Rei: cetro. (Pedido do usuário, 30/11: o cajado ficou só do bispo e o cristal só da rainha;
  a migração 0018 tirou as compras que deixaram de existir, todas vindas de conquistas, sem óticoin paga, devolvendo o que
  tivesse sido pago, e desvestiu quem as usava. O cajado de sempre da rainha e do rei, que vem no modelo, fica escondido.)
- O livro de magia do bispo (`b:arma:livro`, 100 óticoins; pedido do usuário, 30/11) não vai na mão: flutua ao lado dele,
  do lado esquerdo, na altura do peito, subindo e descendo devagar, entreaberto (`pecas/livroFlutuante.ts`: um grupo filho
  da peça, fora do esqueleto, posto a cada quadro por `moverLivros` no tabuleiro e `moverLivro` na vitrine). De 9 a 17 s,
  dá uma volta em torno da peça, abrindo no caminho; de 6 a 13 s, abre ali mesmo, as páginas um pouco pra cima, e seis
  folhas viram sozinhas (pedido do usuário). O miolo fica sempre virado pro bispo, como um livro que ele lê (pedido do
  usuário, 30/11): a lombada pra fora e as páginas pra dentro, então a lombada fica a 0,32 do meio, pra borda das folhas
  não encostar no braço; a capa das peças é a da metade de trás do grupo, a que fica de frente. Como os grimórios antigos: a capa de couro com duas molduras douradas, as
  cantoneiras, a lombada com quatro nervuras e as seis peças do xadrez em relevo (torre, rei e rainha em cima; bispo,
  cavalo e peão embaixo); por dentro, 50 folhas de cada lado riscadas na borda (umas 100) e a página com texto, um
  diagrama de tabuleiro e um círculo de feitiço (texturas desenhadas em canvas). As geometrias e os materiais são feitos uma
  vez e servem a todos os livros. Na captura (`combate/feiticoDoLivro.ts`), o livro voa pra frente do bispo e abre de todo
  virado pra vítima, três folhas viram depressa, o círculo do feitiço acende girando e a esfera de luz sai das páginas,
  com o rastro, e explode na vítima. Sons `livro:abre`, `livro:folheia` e `livro:feitico`. Na promoção, um livro
  fechado voa até o peito. Fotos: `SO=livro node testes/fotos-armas.mjs`.
- A kunai do peão (pedido do usuário, 29/11; `p:arma:kunai`, 30 óticoins) vai nas duas mãos: uma em cada mão
  (`kunaiNaMao`, em equipamentos.ts: o anel no fim do cabo, o cabo enrolado com duas faixas e a lâmina em folha) e as
  duas guardadas em bolsas próprias, uma em cada coxa (pedido do usuário: presas por duas tiras de couro em volta da
  perna, a bolsa por fora com a tampa e a fivela, e o cabo e o anel da kunai pra fora, inclinados; `kunaisNasBolsas`). Usa as camadas da
  espada (`naMao`/`naBainha`): aparecem e somem no sacar e guardar, e a katana e a bainha dela somem. A kunai é de longe
  (pedido do usuário, 29/11: "faça jus a isso"): na captura o peão não vai até a vítima, vira, saca as duas e arremessa
  uma de cada mão, a direita e logo depois a esquerda (`combate/kunaiArremessada.ts`). Cada uma voa reta e rápida (11
  casas por segundo), girando em volta do comprimento, com o rastro de luz e as linhas de velocidade, e crava no peito,
  presa na vítima (vai junto no nocaute). A primeira faz cambalear, a segunda derruba (`acerto`). Os sons: `kunai:saca`
  (dois raspões e o tilintar dos anéis), `kunai:arremessa` e `kunai:crava`. A bolsa mostra também o cabo de uma segunda
  kunai, que fica sempre. Pra não ficar escondida (pedido do usuário, 29/11), há também a bandoleira atravessada no peito,
  do ombro esquerdo ao quadril direito, com a fivela e três kunais de lâmina pra baixo (`kunaisNaBandoleira`; por cima
  da couraça quando ela está vestida), e as bolsas das coxas são maiores, com a tampa dourada. O expositor mostra o par cruzado
  em X (`parDeKunais`), pra ficar claro que são duas. Pesa 0,8 no golpe que pesa.
- A Ceifadora do peão (pedido do usuário, 12/12, com a imagem dele; `p:arma:ceifadora`, 70 óticoins): a foice curta
  dourada com a coroa de espinhos no dorso e o cabo enrolado, presa pelo pé do cabo a uma corrente com o aro de lâminas
  na outra ponta (`pecas/ceifadora.ts`: o referencial da foice tem o pé do cabo na origem, o cabo em +X até a cabeça,
  `CABO`, e a lâmina pendurada em -Y, com o fio virado pro cabo). Na mão direita, a lâmina pra baixo, a corrente
  enrolada no pulso e o aro atrás dele; guardada, no cinto, no lugar da katana (as camadas `naMao`/`naBainha`, como a
  espada). Nas cores da peça: a foice e as lâminas do aro na coroa, o fio na lâmina, o cabo e o anel do aro no detalhe, os
  cravos e o enrolado do cabo no brilho; a
  corrente é de elos instanciados (`elosPelaLinha`, cada um virado 90° do anterior). O expositor a mostra como na imagem
  (`ceifadoraSozinha`), com a corrente comprida em S, passando por baixo da lâmina até o aro (pedido do usuário, 13/12).
  - O golpe é de longe (`aDistancia`, como as kunais), em `combate/ceifadora.ts`, por cima do clipe e no relógio do jogo
    (desfeito e refeito no laço, como o iaido). A foice da mão some e uma solta (`foiceSoltaDaCeifadora`) faz o golpe,
    com o aro na palma e a corrente do aro ao pé do cabo; no fim a solta volta pro lugar da da mão e as duas trocam.
  - O giro: duas voltas de preparação e a terceira, o parafuso da capoeira (o salto girando, o corpo inclinado, a perna
    direita chutando e a esquerda recolhida). A foice vai na ponta da corrente, atrasada em relação à mão, a corrente
    saindo de 0,2 a 0,62 e o giro acelerando (`giroEm`), com o rastro de luz e o vento a cada meia volta.
  - O giro inclinado (pedido do usuário, 12/12: mais dinâmico): a órbita da foice é um plano inclinado em volta de um
    centro à altura do peito (`CENTRO_DO_GIRO`, `pontoDoGiro`). O ponto baixo fica parado no mundo, um quarto de volta
    antes do fim, e passa a um palmo do chão (`PE_NO_PONTO_BAIXO`); o alto fica do outro lado, à mesma distância do
    centro, então quanto mais a corrente sai, mais perto do chão e mais alto no ar. A inclinação cresce com o giro, e o
    vento gira no plano da órbita. A mão vai pro lado da foice (`maoNoGiro`), e o corpo rola pro lado dela, mais quando
    ela está no alto (`ROLA`, `ROLA_COM_A_FOICE`), um pouco pra trás e agachado. Os pés ficam presos no chão pela IK com
    peso inteiro (com meio peso, o pé do lado que desce entrava no tampo). Medido fora do navegador: a cabeça da foice
    vai de 0,11 a 1,16 de altura em volta do centro (0,63), e os pés ficam na altura de antes do golpe.
  - O recuo (pedido do usuário, 12/12: a captura do peão é sempre na casa vizinha, e o arremesso nunca aparecia): com as
    casas de trás do peão livres (até duas, em seguida), um sorteio decide se ele usa dali ou recua todas elas e usa de
    lá (`casaDoRecuo`, metade das vezes). O sorteio sai do lance (o número dele e as casas, num hash), pra dar o mesmo
    na partida online dos dois lados e no replay, sem guardar nada. Ele recua em pulinhos pra trás, um por casa, sem
    tirar os olhos da vítima (agacha, os pés no chão e os joelhos dobrando; no ar, as pernas recolhidas), com a
    Ceifadora na mão, e gira de lá. A câmera inclui a casa de onde ele sai e o giro em volta (`recuo` e `giro` em
    `areaDaLuta`), e o lance o leva de lá pra casa.
  - Até duas casas (`PERTO`): terminando o giro, ele ergue a mão e a foice
    passa por cima e desce num arco inclinado (`INCLINACAO_DO_ARCO`) até o chão. A corrente estica até a cabeça da foice
    passar no peito da vítima (o osso `Spine2`): quanto mais longe, mais comprida. A peça é cortada no plano do arco e
    a foice crava no tabuleiro (as rachaduras); ele puxa a corrente e ela volta pra mão.
  - Mais longe (depois do recuo): ele a arremessa no fim do terceiro giro, ela voa com a corrente
    esticando, engancha entre o ombro e o pescoço (entre os ossos `Neck` e o ombro do lado da mão dele, o `GANCHO` da
    lâmina ali), ele puxa e ela rasga o corpo na diagonal até o quadril do outro lado, e volta.
  - A peça cortada cai em duas pelo `cortarAoMeio` do machado, que aceita o plano do corte (`PlanoDoCorte`: a parte de
    cima escorrega ladeira abaixo e tomba pro lado dela). O lance segue com a peça fora e a Ceifadora guardada (ou 1,8 s
    depois de começar a guardar).

  Os sons são `ceifadora:saca`, `:gira`, `:solta`, `:crava`, `:corta`, `:chao` e `:recolhe` (os elos tilintando são
  `elos`, em sons.ts). Pesa 0,9 no golpe que pesa, e o retalhamento com ela corta com a foice. A câmera inclui o alto do
  arco (`alto` em `areaDaLuta`). Conferido fora do navegador, nas brancas e nas pretas: os dois ramos (perto e longe), o
  recuo de uma e de duas casas, o sorteio (metade das vezes, variando de lance pra lance), o corte, a volta pra mão, a
  peça virada pra vítima no fim e o lance cortado no meio sem deixar nada. Fotos:
  `SO=ceifadora,ceifadora-longe node testes/fotos-armas.mjs`; `testar-armas` confere os sons na ordem nos dois ramos (o
  dxe3 com a dama atrás, de perto; o d5xc6, que o sorteio faz recuar pra d3, de longe).
- Os Martelos do Juízo da torre (pedido do usuário, 12/12, com a imagem dele; `r:arma:martelos`, 90 óticoins): dois
  martelos de uma mão (`pedacosDoMartelo`, em `pecas/armasDaTorre.ts`: a cabeça em pé com as duas faces em leque e
  dentadas, o aro e a gema no meio, o cabo de aço com os anéis dourados, a pegada de corda e a ponta dourada). A forma é
  a da imagem, nas cores da peça; da imagem, que é de outro jogo, só a forma. Nas costas, em V
  (`matrizDoMarteloNasCostas`): o direito é o `armaDaTorreNasCostas` e o esquerdo, o `marteloEsquerdoNasCostas`. O
  expositor mostra o par em V (`parDeMartelos`).
  - O golpe (`combate/martelosDoJuizo.ts`, por cima do clipe e no relógio do jogo, desfeito e refeito no laço, como a
    Ceifadora). Refeito em 13/12, a pedido do usuário: um golpe só, no peito, e o arremesso seguindo a física.
    - As duas mãos sacam os martelos.
    - A torre corre com os dois até uma casa da peça (`DISTANCIA_DO_ARREMESSO`; de perto, fica onde está). A corrida é
      do golpe, no `RITMO_DAS_CORRIDAS`: o lance só a vira.
    - Parada, arremessa o esquerdo por baixo, num arco por cima da peça, e corre o resto atrás dele, até a peça ficar
      ao alcance da mão (`paradaDosMartelos`).
    - O direito bate no peito, por cima da cabeça. A peça é jogada pra trás (`RECUO_DA_VITIMA`) e cai de costas, de
      peito pra cima; o cavalo, comprido, tomba de lado.
  - Logo depois de ela bater no chão, o martelo arremessado cai em cima do peito, com o rastro de luz: a cabeça, os braços e
    as pernas dela sobem com o impacto, e o chão cede numa cratera, como no Puxão (`afundarNaCratera`, com `deLado` no
    cavalo, que achata no eixo que ficou de pé). O martelo quica e volta voando pra mão esquerda; a torre fica com os
    dois cruzados na frente do peito enquanto a peça afunda e guarda os dois nas costas. O lance segue com a peça fora e
    os martelos guardados.
  - O voo segue a física (`agendar`, `noVoo`).
    - A cabeça do martelo faz uma parábola, da mão até o peito da peça deitada, na gravidade no tamanho das peças:
      `GRAVIDADE`, 4,5 por s², porque a peça tem uns 0,8 de altura pra 1,75 m.
    - O tempo no ar vai do arremesso até logo depois de a peça cair (uns 1,3 a 1,5 s). O arco é o que cabe nele: sobe
      mais ou menos a altura da torre acima da mão.
    - Gira sempre na mesma rapidez, pra trás (o sentido do balanço por baixo): uma volta e o que falta pra pousar
      deitado, com a face pra baixo e o pé do cabo do lado da torre. No quique, sobra 30% da velocidade (`QUIQUE`); a
      volta pra mão continua mágica.
    - No balanço, a mão roda em volta do ombro acelerando e solta na frente, um pouco abaixo dele, onde o arco vai pra
      frente e pra cima (`noArremesso`). O martelo chega na saída girando na rapidez do voo, então a cabeça sai na
      velocidade da parábola, sem tranco. Medido: a direção da cabeça antes e depois de soltar muda de 20° a 28°.
  - Por que arremessar parada e a uma casa:
    - correndo, o martelo teria de sair mais devagar que a torre (o arco ainda está no ar quando ela para), e ela o
      passaria;
    - parada no alcance do golpe, a cabeça do martelo saía da mão já encostando na peça (a folga dava −0,07 no rei).
      Agora fica entre 0,15 (rei) e 0,31 (peão).
  - O golpe é medido na peça de pé quando começa (`montarGolpe`): a face no peito (no cavalo, na testa), a mão dentro do
    alcance do braço e o cabo entre as duas, em ângulo reto com o rumo da face. Armando e batendo, o martelo gira em
    volta de um ponto entre o ombro e a mão (`giradoNoGolpe`), pra a mão nunca sair do alcance.
  - O terceiro martelo (bug visto pelo usuário, 13/12): `juntarMalhas` deixava de fora da junção as camadas que somem e
    aparecem (`naMao`, `naBainha`, `nasCostas`, `suporte`), mas não a `nasCostas2`, a do martelo esquerdo nas costas.
    Ele virava parte do corpo e não sumia quando o martelo saía das costas: na luta, apareciam três. Uma camada nova
    que some e aparece entra nessa lista.
  - Os sons são `martelos:saca`, `:arremessa`, `:juizo` (lá no alto), `:peito`, `:desce`, `:esmaga` e `:pega`, e
    `marreta:guarda`. Pesa 1,3 no golpe que pesa, e a câmera inclui onde a peça cai e a descida do martelo
    (`martelos` em `areaDaLuta`). No Coliseu, a torre leva o martelo direito nas duas mãos, e o esquerdo fica nas costas.
  - Conferido fora do navegador, com a junção das malhas e em quadros desenhados:
    - de perto e de longe; a folga do martelo até a peça de pé no peão, no bispo, na rainha, no rei e no cavalo;
    - a aceleração no voo igual à gravidade, a face pra baixo no pouso e nunca mais de dois martelos à vista.

    `testar-armas` confere os sons na ordem e um golpe só nos dois casos: a1xa6, de longe, e h1xh2, num cavalo. Fotos:
    `SO=martelos,martelos-perto node testes/fotos-armas.mjs`.
- O Nunchaku do peão, os Moinhos Gêmeos da rainha (um par de tonfas) e a Foice dos Caminhos do bispo
  (pedido do usuário, 14/12, com três imagens de uma loja de outro jogo; o nunchaku se chamou Oito Encadeado e a foice,
  Foice do Ossário, até 15/12, quando o usuário pediu os nomes de hoje): `p:arma:nunchaku` (70), `q:arma:tonfa` (70) e
  `b:arma:foice` (120; preços do usuário, 14/12). Das imagens, só a forma; as cores são os papéis da peça. Os nomes são nossos (pedido do usuário,
  14/12: os das imagens são do outro jogo e não voltam); os ids e os arquivos continuam com o tipo da arma
  (`nunchaku`, `tonfa`, `foice`), que não aparece na tela. Cada uma tem um golpe próprio,
  em `combate/`, por cima do clipe e no relógio do jogo (desfeito e refeito no laço do ChessBoard3D, como a Ceifadora):
  a arma da mão some e uma solta (fora do esqueleto, `matrixAutoUpdate` falso, posta a cada quadro pelo osso × a conta
  da pele) faz o golpe; no fim as duas trocam de novo. O nunchaku e as tonfas vão até a peça (`chegarPerto`, com a
  `parada` delas em `areaDaLuta`); a foice é de longe (o bispo ataca de longe). As três valem só sem habilidade.
  - O nunchaku (`pecas/nunchaku.ts`): dois bastões de aço lisos de ponta redonda, a faixa escura e o anel canelado perto
    da corrente, a tampa com o olhal no pé e a corrente curta de elos (os da Ceifadora). Na mão direita, dobrado, os dois
    bastões juntos no punho e a corrente fazendo a volta na frente; guardado, no cinto do lado esquerdo, na linha da
    bainha da katana (as camadas `naMao`/`naBainha`, como a espada). O expositor o mostra dobrado, deitado.
    - O golpe (`combate/nunchaku.ts`; refeito a pedido do usuário, 15/12: a guarda das artes marciais, três golpes
      com o corpo todo e o cavalo de joelhos).
      - A guarda: sacado, a mão direita segura um bastão atravessado na frente do peito (`GUARDA_A`, `MAO_NA_GUARDA`)
        e o outro fica preso embaixo do braço esquerdo (`GUARDA_B`), com o cotovelo junto ao corpo
        (`COTOVELO_NA_GUARDA`) e a mão esquerda aberta na frente do peito. Vai até a peça assim e para no alcance
        (`alcanceDoNunchaku`, com a `bordaDaVitima`).
      - Os golpes (`T`, `GOLPES`): o bastão sai de baixo do braço e, agachando, bate de cima pra baixo vindo da direita,
        embaixo da costela (o choque: a peça se encolhe pro lado e leva a mão ali); rebate (`REBOTE`), passa por cima da
        cabeça do peão pro outro lado e vem de revés, no alto da costela do outro lado (ela cambaleia, os braços
        abertos); rebate de novo, passa por cima da cabeça pra direita e o peão gira o corpo inteiro com o nunchaku
        esticado atrás (`ATRAS_NO_GIRO`) e acerta a cabeça vindo da direita. Entre os golpes o bastão nunca atravessa a
        peça nem passa na frente dela (antes, seguindo o embalo, atravessava). Cada golpe gira o segundo bastão em volta
        de um eixo (`PREPARO`, `eixoDoGolpe`) até apontar pro ponto do acerto (`pontoDoAcerto`), e o peão avança o que
        falta pra corrente alcançar (`avancoPara`). O corpo vai por trilhas de pontos-chave (`trilhasDoCorpo`: o
        tronco torce e inclina, agacha, as duas mãos).
      - A finalização joga a peça uma casa (`acertar` com `distancia: 1`, a opção nova do `nocautear`), pra trás e pro
        lado do golpe, do jeito que ela estava: a pose da vítima se desfaz nos primeiros `DESFAZ_NO_VOO` ms do voo, por
        cima do corpo largado (antes, o cavalo ficava de pé de uma vez).
      - Depois, o oito rápido com o rastro de luz, o bastão volta pra baixo do braço (`pega`), a guarda um instante e
        o nunchaku dobra na mão pra ser guardado. O lance segue com a peça fora e o nunchaku guardado (ou 2 s depois do
        golpe final).
      - No cavalo, o primeiro golpe é na pata da frente, no joelho do lado direito do peão: as duas da frente dobram
        até os joelhos baterem no chão (`aoAjoelhar`, com o tremor), e o cavalo fica inclinado pra frente, de cabeça
        erguida. O cavaleiro, exposto, tenta se manter firme: as costas pra trás contra a inclinação, os braços abertos
        pro equilíbrio, balançando na sela; o segundo e o terceiro golpes são nele. As pernas dobram pela mesma conta da
        Presença do Rei, que saiu dela pra `combate/pernasDoCavalo.ts` (`medirPernasDoCavalo`, `posturaDoCavalo`,
        `dobrarAsPernas`).
      - No retalhamento ele fica no cinto (`semSacar`).
  - As tonfas (`pecas/tonfa.ts`): o bastão comprido de aço com a ponta redonda, a ponta curta canelada e o cabo de lado,
    também canelado, com o botão no fim. Uma em cada mão, o cabo atravessando o punho e o bastão ao longo do antebraço,
    por fora, com a ponta curta passando da mão. Não têm onde guardar: ficam sempre na mão, e nos socos e no chute não
    vão pras costas (`armaPrasCostas` pula a tonfa). O expositor mostra o par.
    - O golpe (`combate/tonfas.ts`): ela corre até a peça girando as duas em volta do cabo como hélices, a esquerda meia
      volta à frente e girando ao contrário. Perto (`ALCANCE`), a ponta curta da esquerda no rosto; a da direita gira
      (o bastão comprido sai pra frente da mão) e acerta a cabeça num gancho; e as duas juntas no peito, os bastões pra
      frente, que jogam a peça longe (força 2,1). Cada golpe dá um passo à frente (`AVANCO`). As tonfas giram de volta
      pro lugar e a pose solta.
  - A foice (`pecas/foiceDosCaminhos.ts`): o cabo comprido, com as amarras perto da cabeça e no pé; a cabeça de osso com
    os chifres pra trás; e a lâmina comprida e estreita, curvando de volta pro lado do cabo, com o fio do lado de dentro.
    Na mão esquerda do bispo, como o cajado (`matrizDaFoice`, presa ao antebraço, camada `naMao`), com a lâmina acima da
    cabeça dele. O expositor a mostra deitada, como na imagem. Uma geometria por papel (`pecasDaFoice`): quatro malhas
    na peça vestida.
    - O cabo é um galho de árvore antiga (pedido do usuário, 15/12; na palha): a linha torta (`meioDoGalho`, mais calma
      na pegada, de 0,4 a 0,6 do alto, onde a mão segura no clipe e no golpe), mais grosso no pé e alargando no alto
      (`raioDoGalho`); a casca em placas (`PLACAS`) com sulcos estreitos e fundos que torcem com o veio (`TORCAO`), as
      fibras e as rachas de través de cada placa (`casca`); três nós com a borda e o miolo do olho (`NOS`) e três tocos
      de galho quebrado com o colar, o corte torto e a lasca (`TOCOS`), todos fora da pegada. As amarras e a tampa do
      pé seguem o galho.
    - O destaque (pedido do usuário, 15/12: quando a foice vai ser usada, na arma ou na habilidade): o contorno de luz
      (ver "O contorno de luz das armas") da foice lisa (`destaqueDaFoice`: o galho sem a casca e a lâmina numa peça só;
      o corpo e o fio separados faziam riscos de luz em cima da lâmina). No golpe, preso à foice solta: acende com o
      brilho, pulsa a cada corte de vento e some com a foice voltando. Na habilidade, preso ao antebraço.
    - O golpe (`combate/foice.ts`; refeito a pedido do usuário, 15/12: a foice é do bispo, então o ataque é de longe,
      com cortes de vento). O bispo não sai do lugar (`armaDePerto` em lanceAnimado é só a tonfa): vira pra peça, a
      lâmina brilha e a foice passa pra mão direita. O golpe é de uma mão só: o braço do bispo é curto demais pra
      segurar o cabo com as duas e a lâmina na frente. A mão fica a `NA_MAO` da cabeça da foice; cada pose é a mão, o
      rumo do cabo e o da lâmina (`Estado`, `naPose`).
      - Três golpes (`ARCOS`, os tempos em `T`). O primeiro em diagonal: a foice erguida por cima do ombro direito desce
        cortando. Seguindo o embalo, a lâmina vai até embaixo, o cabo gira na mão pra ela ficar virada pra peça
        (`entreEstados` gira a lâmina em volta do cabo) e o segundo corta subindo. Depois ele ergue a foice inteira e dá
        duas voltas com ela por cima da cabeça (`noCone`, `ELEVACAO`, `VOLTAS`; o corpo pende pra esquerda, `PENDE`, e
        o cabo passa a 0,07 da mitra, medido) e desce no terceiro, com mais força (`freando`).
      - Cada golpe solta um corte de vento (`soltarVento`) quando o cabo aponta mais pra frente (`SOLTA`), do meio do
        fio. É uma meia-lua de luz na cor da peça (`combate/corteDeVento.ts`: três camadas somadas, o halo, a lâmina e o
        miolo branco, as pontas mais apagadas), que voa até a peça (`VELOCIDADE`), crescendo, com as linhas de
        velocidade, passa um pouco dela e some. Os dois primeiros têm o tamanho da lâmina e o terceiro, o da foice
        (`TAMANHO`). Onde acertam (`alvoDoCorte`): a perna direita (a coxa; no cavalo, a pata dianteira direita), o
        ombro esquerdo e, o terceiro, a diagonal do ombro esquerdo à virilha direita, deitado nela.
      - A vítima reage (`posarVitima`): no primeiro, a perna direita cede (o corpo desce e tomba pro lado dela, os pés
        no chão, o tronco se curva e a mão direita vai à coxa); no cavalo, as patas da frente dobram pela metade
        (`posturaDoCavalo`) e o cavaleiro balança. No segundo, o ombro esquerdo vai pra trás (o peito gira, a cabeça
        estala e o braço é jogado pra trás).
      - O terceiro corta a peça em duas na diagonal, e o vento joga as duas partes longe (`cortarAoMeio` com o `voo`
        do plano: `jogarAsPartes`, em efeitosDasArmas). A de cima voa girando e a de baixo tomba mais perto; as duas
        param antes da beira do tabuleiro, deslizam e somem.
      - O redemoinho de ar sai a cada golpe, no plano dele, e a cada meia volta do giro. No fim, a foice volta pra mão
        esquerda. Sem a foice solta, o golpe de sempre.
  - Os sons são `nunchaku:saca`, `:gira`, `:golpe`, `:ajoelha` (o cavalo caindo de joelhos, com o relincho), `:final`
    e `:pega`; `tonfa:gira`, `:golpe` e `:final`; `foice:ergue`,
    `:gira`, `:vento` (cada corte de vento que sai), `:acerta` e `:corta`. Os textos da Loja são `loja.acao.nunchaku`, `.tonfa` e `.foice`.
  - Conferido fora do navegador, em quadros desenhados (os módulos de verdade empacotados com o esbuild-wasm, com o
    relógio e o DOM falsos): os tempos de cada golpe, o acerto na cabeça e no peito, o corte na cintura, a arma de volta
    na mão, a pose de habilidade solta e nada sobrando na cena. A foice (15/12), contra o peão e o cavalo: os cortes
    voando e acertando os três pontos, as reações, o giro sem passar pela mitra e as duas partes jogadas. O nunchaku (15/12), contra o peão e o cavalo: a guarda
    vista dos quatro lados, os três acertos, o bastão passando por cima da cabeça, o cavalo de joelhos e a peça pousando
    a uma casa. Ainda sem `testar-armas` nem `fotos-armas`, que pedem o
    Playwright; a luta de mãos do bispo com a foice nas costas (`pendurarArmaNasCostas`) não foi vista.
- O arsenal (pedido do usuário, 27/12: "15 tipos de armas novas condizentes com o jogo, destinada a peça condizente,
  com detalhes focados na execução do movimento da arma"; os nomes, as formas e os golpes são nossos). Duas por peça e
  três na torre e na rainha (o peão ficou com uma: o Mangual Estrela saiu em 2/1/2027, o usuário não gostou dele), cada
  uma com o preço sugerido por nós (o usuário pode mudar), o nome e o `loja.acao`:
  - peão: Arco (`arco`, 60, de longe; era o Arco da Aurora, refeito em 2/1/2027, abaixo);
  - torre: Espada Antiga (`montante`, 80, guardada nas costas: a guarda alta e o corte que racha a peça e crava no
    chão; era o Montante do Bastião, refeita em 2/1/2027, abaixo), Escudo Muralha (`escudo`, 60: a face no peito, a beira no rosto e a carga) e Âncora Abissal (`ancora`, 100,
    nas costas: o giro, o arremesso que crava, a peça girada por cima da cabeça e afundada no chão);
  - cavalo: Sabre do Galope (`sabre`, 45), Boleadeiras do Vento (`boleadeira`, 60, de longe: as bolas enrolam nas
    pernas) e Bico de Corvo (`bicoDeCorvo`, 55: o martelo no elmo, o bico no ombro e a peça puxada pro lado do cavalo);
  - bispo: Turíbulo Sagrado (`incensario`, 70: o incensário na corrente, com o rastro de fumaça) e Báculo do Pastor
    (`baculo`, 60: a hélice, a volta presa no pescoço e o pé no peito);
  - rainha: Leques de Aço (`leques`, 90, em par: abrem num estalo, giram como lâminas e o da direita é atirado e volta),
    Chicote Real (`chicote`, 75: o estalo no ombro e o laço no pescoço) e Rapieira da Corte (`rapieira`, 65: a saudação,
    a guarda de lado, as estocadas, o molinete e a estocada longa);
  - rei: Tridente do Trono (`tridente`, 85: o molinete do lado do corpo, o pé no chão, as pontas no peito e a peça
    erguida espetada) e Alabarda do Rei (`alabarda`, 80: o giro do corpo inteiro rente ao chão e o machado de cima).

  Cada arma é um arquivo só de dados em `pecas/arsenal/` (a forma, onde descansa, o alcance e a coreografia: as poses-
  chave e os eventos de cada instante; tipos em `tipos.ts`, a lista em `index.ts`), e quem anda as poses é um motor só,
  `combate/arsenal.ts` (`golpearComArmaNova`, chamado por `golpearComArmaDoArsenal` no lanceAnimado), por cima do clipe e
  desfeito e refeito no laço como as outras. Cada pose diz a pegada (um ponto, ou o ponto da arma num lugar da vítima,
  `NoAlvo`), pra onde a arma aponta e o fio, a outra mão (um ponto, ou `cabo`, a segunda pegada), o tronco (`torce`,
  `inclina`, `tomba`), o agachar e a base dos pés (os pés ficam chatos no chão, pela IK das pernas), o giro da peça
  inteira (`vira`), o passo (`avanca`), a curva de chegada (o estalo do anime, `saida`) e o "ma" (`segura` com `treme`).
  As flexíveis (o turíbulo, a âncora, as boleadeiras, o chicote) têm a `cabeca` em cada pose: um ponto, uma
  volta (`Orbita`, o ângulo pelo tempo do golpe, sem salto entre as poses) ou um lugar da vítima com a `folga` do lado
  `de` (a bola encosta por fora, não entra na cabeça); a corrente e a corda são desenhadas a cada quadro
  (`flexiveis.ts`, instanciadas, caindo pelo peso e ficando pra trás da cabeça). Os eventos: o som, o brilho, o impulso,
  o rastro, o vento, o chão, o acerto (a vítima cambaleia), o `prende` (a vítima segue a arma, como no tridente e no
  laço do chicote), o projétil (crava na vítima ou volta pra mão) e o `final`, um só por arma (nocaute, corte no plano
  dado, tomba ou arremesso). A arma vestida fica na mão (ou guardada num osso) e some no golpe, quando a solta toma o
  lugar. Nas habilidades de longe e no Retalhamento (que corta com a lâmina de energia) a arma do arsenal some da mão e
  volta no fim. Os sons são os `arsenal:*` (e os `montante:*`, os da Espada Antiga), em sons.ts.

  O Arco (pedido do usuário, 2/1/2027: o nome só "Arco", maior, com um pouco de steampunk, a aljava nas costas, a flecha
  tirada dela sem distorcer, uma flecha só e maior, o encaixe e a puxada como um momento de concentração e precisão, o
  efeito de quem rompe a barreira do som e, no cavalo, o alvo no cavaleiro e o cavalo fugindo do tabuleiro):
  - o arco recurvo de braços longos (de ponta a ponta 0,52; o de antes, 0,41): o corpo de metal com a engrenagem acesa,
    o mostrador, a luneta e o apoio da flecha, a empunhadura de couro com os colares, as luvas de latão rebitadas nos
    braços, um pistão em cada braço e as polias dentadas nas pontas, de onde sai a corda;
  - a aljava (`aljava` na `ArmaNova`: o osso, o referencial e as partes), atravessada nas costas no `Spine2`, a boca
    atrás do ombro direito: o tubo de couro com as cintas e a boca de latão, a placa com a engrenagem e o mostrador, o
    cano de cobre, as argolas e quatro flechas saindo. Fica na camada fixa (também no golpe), com a tira por cima da capa
    (`talabarteDaAljava`, segurando o pano), e aparece ao lado do arco no expositor (`arsenalSozinho`). O peão com o arco
    e a aljava pesa uns 9 mil triângulos a mais (o arco 5 mil, a aljava 2,5 mil; a espada, mil);
  - o golpe (uns 3,6 s): a mão direita vai por cima do ombro até a aljava, o cotovelo pra cima (`dobraOutra`), e pega
    uma flecha (`pegaOutra`, `flecha` 0 → 0,5); tira pra cima (o braço do peão é curto pra tirá-la inteira: a flecha
    corre pelos dedos enquanto sai e volta pro encaixe a caminho da corda), a ponta sai pra trás das costas, passa por
    cima e desce pra frente do arco (`flecha` 1 → 2, no desenho da arma: girando pra trás, o lado do encaixe passa por
    cima do ombro, longe da cabeça); encaixa com calma, puxa devagar até o rosto respirando fundo (`iaido:inspira`, a
    catraca das polias em `arco:puxa`), a mira fecha na vítima (o evento `mira`: o fio de luz e o retículo girando e
    fechando) e ele segura tremendo; solta uma flecha só (`projetil` com `supersonico`): o cone de vapor e o anel de
    choque na saída, o estrondo (`arsenal:estrondo`), um anel a cada trecho do voo e os riscos do ar rasgado
    (`combate/barreiraDoSom.ts`), e a flecha crava no peito e joga a peça longe;
  - no cavalo (`miraNoCavaleiro`: os lugares saem dos ossos do cavaleiro), a mira e a flecha vão no peito do cavaleiro, e
    o `final` com `cavaloFoge` faz o lance soltar o cavalo (`soltarOCavalo`, como na maça) antes do nocaute: o cavaleiro
    voa sozinho e o cavalo foge a galope.

  A Espada Antiga (pedido do usuário, 2/1/2027: o nome no lugar de Montante do Bastião, o desenho a partir de uma imagem
  de uma espada grande nas costas, que deu só a forma, e um roteiro de saque: soltar as tiras, a espada subir pelo
  suporte, a mão ir ao cabo, a troca pra mão sem salto e o arco por cima do ombro). O id continua `montante` (o catálogo
  publicado e quem comprou):
  - a espada: a lâmina larga e reta como uma laje (0,086 de largura e 0,5 da pegada à ponta: 20% maior que a primeira,
    pedido do usuário no mesmo dia; `E` em montante.ts cresce a forma, as tiras, a pegada e as cápsulas juntas), com os dentes no fio, os riscos nas duas faces, o
    sulco fino e a ponta cortada em cinzel; a placa rebitada na base, a guarda grossa de cantos quebrados com as tachas e
    as duas argolas, o cabo comprido trançado de couro (duas hélices) e o pomo facetado de oito faces. Uns 2,4 mil
    triângulos; a torre vestida com ela, uns 15 mil (com a marreta, 17,8 mil; sem nada, 10,4 mil);
  - nas costas, na diagonal (o cabo acima do ombro direito, a ponta descendo pro quadril esquerdo e chegando nas costas),
    presa por duas tiras de couro com fivela (`guardada.saque.tiras`: o que fica, na camada fixa, e a aba da frente de
    cada uma, com a fivela, na camada da arma) no talabarte (`talabarteDaAljava` serve às duas);
  - debaixo da capa (pedido do usuário, 2/1/2027: a espada por cima da capa o tempo todo não seguia a física;
    `guardada.debaixoDaCapa`): o pano passa a 0,142 das costas (`fundoDe` com o mínimo da arma), a tira vai por baixo
    dele sem prendê-lo, e a capa esbarra em quatro cápsulas da espada (a lâmina, os dois fios e a guarda; capa.ts, os
    colisores com `daArma`). A capa parada começa por trás delas (`afastarDaArma`: o alto preso nos ombros passaria por
    baixo da guarda), os ossos ligados à capa lisa, e a malha acompanha. Parada, a capa cobre a lâmina (o cabo, o pomo e
    a ponta da guarda, mais largos que o alto dela, saem pelo ombro direito); andando, o pano balança e a lâmina aparece
    pela beira. No golpe, as cápsulas seguem a espada solta (`userData.matrizDaArmaNova`, posto pelo motor): ela sai de
    baixo do pano empurrando-o, e o pano volta a cobri-la no fim;
  - o saque (`guardada.saque`, no motor): as abas abrem girando em volta da dobradiça (as do golpe são soltas, presas ao
    osso, `colocarAbas`), a espada sobe 0,09 ao longo dela (`desliza`: a ponta sai da tira de baixo) enquanto a mão chega
    ao cabo, passa das costas pra mão em 35 ms (`troca`, a mistura de uma matriz pra outra, também na volta) e sai num
    arco por trás e por fora do ombro direito. A `folga` da coreografia gira a arma em volta da pegada, se preciso, pra a
    lâmina ficar longe da cabeça, do pescoço e do ombro esquerdo, no saque, na subida do chão e na volta (`afastarALamina`).
    No fim a espada desce pelo suporte e as abas fecham (`montante:solta`, `montante:desliza`, `montante:prende`);
  - medido fora do navegador (a espada maior): a lâmina a 0,19 da cabeça no arco do saque e a 0,145 na subida do chão; a
    ponta anda 3, 16 e 31 mm nos três quadros de 10 ms da troca, sem salto. A capa do Centurião parada, com a espada: o
    pano a 0,13 a 0,18 das costas, por cima dela (sem ela, 0,08 a 0,11). Fotos: o expositor, a torre vestida (com e sem
    capa, com o peito do Centurião), a capa parada e andando, de perto em três capas, e o saque com e sem capa.
  - o golpe com capa e as pernas (pedido do usuário, 2/1/2027: "certos bugs, tipo com a capa e a perna na hora da
    execução"). As abas das tiras abriam pra fora das costas (`angulo` -2) e furavam o pano do saque até a espada voltar.
    Com capa, cada aba abre deitada nas costas (`debaixoDaCapa` da aba: girando em volta da normal das costas, pra fora
    da lâmina, a de cima pro lado da ponta e a de baixo pro lado do cabo). Com a espada na mão, o pano descia até as
    costas e ficava por baixo das tiras e das abas abertas: as cápsulas do `suporte` (uma ao longo de onde a lâmina fica,
    uma em cada tira, uma em cada aba aberta, mais grossas que elas, porque a malha do pano passa entre os pontos da
    grade de uma cápsula fina) ficam presas ao osso e não seguem a espada, e o pano cai por cima delas. No corte, a base
    abre o que o corpo avança (0,24 e 0,26): o pé de trás fica plantado e o da frente dá a estocada. Medido fora do
    navegador: o pé escorregava 0,176 no golpe e agora dá passos (a base, a estocada, a volta); o pano dentro do corpo e
    da espada, de 0 a 2 pontos por quadro; as costas de perto, sem nada atravessando o pano.
  - a corrida e o golpe na prévia da Loja (pedido do usuário, 2/1/2027: "a torre ainda está com erro durante a corrida e
    a execução do golpe"). Correndo, o tronco inclina e a espada, presa no peito (`Spine2`), sai com a ponta pra trás das
    pernas (uns 0,2 além do quadril); as cápsulas empurravam o pano pro lado mais perto, ele passava pra dentro dela e a
    lâmina e a tira de baixo apareciam por cima da capa. Agora a arma guardada e o `suporte` são colisores de um lado só
    (`debaixo` e `umLado` em capa.ts, com a `frente` apontando pro corpo, o -Z da arma): o pano do lado do corpo, até 2,5
    raios, sai pro lado de fora, nos pontos (`paraFora`) e nos trechos (`trechoParaFora`). No golpe, com a espada na mão,
    vale o lado mais perto, como antes (ela sai de baixo do pano empurrando). Medido fora do navegador, a torre correndo
    com a espada e quatro capas: a espada por fora do pano, de 77 a 90 pontos por quadro pra 0; parada, andando e no
    golpe, como antes. O que sobra de espada à vista na corrida é o alto dela, pela beira da capa, no ombro direito.

  Os pés no motor das armas (2/1/2027, visto na Espada Antiga): iam presos à peça, e no passo à frente (`avanca`), na
  base aberta e no giro (`vira`) escorregavam pelo chão (a Espada Antiga 0,18, o escudo 0,49, a rapieira 0,41, a
  alabarda 0,21). Agora cada pé fica onde pisou (`passos` no golpe) e dá o passo quando o lugar dele daqui a um passo
  (`ondeFicaOPe`) fica longe (`PASSO`: 0,04 do tamanho, 170 ms, o pé subindo até 0,045, menos no passo curto), um pé por
  vez, o mais longe primeiro, e pisa onde vai estar um pouco depois (meio passo à frente), pra o avanço ser um passo só.
  Com as poses acabando, o pé volta pro lugar de sempre num passinho (a partir de 0,012), em vez de escorregar quando a
  pose se desfaz. O cavaleiro fica na sela (sem pés no chão). Medido fora do navegador, em todas as armas: o pé no chão
  escorrega no máximo 0,042 (a âncora; a Espada Antiga 0,018), o que conta também os passinhos de pé quase no chão; o
  resto são passos. O escudo, que avança o golpe inteiro, anda.
  O lugar de cada pé (`pes`, no espaço da peça) é o do Parado, não o de quando o golpe começa (`pesDoParado`: o primeiro
  quadro do clipe nas pernas e no quadril, lido e desfeito na hora), e cada passo pisa na altura do chão dele (`chao`).
  A peça chega andando ou correndo (`chegarPerto` em lanceAnimado: o golpe começa no mesmo quadro do `pararRPG`, com o
  Parado só começando a entrar): presa na passada, a torre da prévia ficava com um pé 0,21 no ar o golpe inteiro. Agora
  o pé que chegou no ar (mais de `noAr` acima do chão) pisa primeiro, mesmo perto do lugar, e o outro se ajeita logo
  depois: a torre para em dois passos (até 0,34 s) e o golpe segue. Fora da corrida, os números das armas são os de
  antes.

  O cotovelo e o pulso (pedido do usuário, 2/1/2027, "como quando a torre saca alguma arma das costas, quero que corrija
  isso também"). O braço das peças é de pedaços rígidos (o braço, o antebraço e a mão), e o que se via era a mão virada
  em volta do antebraço: com o cotovelo sempre pra fora e pra baixo, a mão que ia por cima do ombro até o cabo nas costas
  (o montante, a âncora) girava até meia volta. Agora, no motor, `levarAMao` escolhe o cotovelo entre doze lados em volta
  da reta do ombro ao pulso (`dobraComMenosTorcao`: a menor torção, sem dobrar demais o pulso nem entrar no tronco,
  preferindo o lado natural, `dobraDoCotovelo`, e andando aos poucos), e o que sobra é repartido entre o antebraço e o
  pulso (`repartirATorcao`). Na marreta, no machado e na maça da torre (marreta.ts), o cotovelo sobe com a mão acima do
  ombro (`dobraDoCotovelo`, em ossos.ts). Medido fora do navegador (a mão girada em volta do antebraço, no pior
  instante): o montante de 168° pra 89°, a âncora de 180° pra 88°; o arco fica em até 51°.

  Conferido fora do navegador, com os modelos de verdade e o motor de verdade quadro a quadro (o simulador desenha as
  malhas instanciadas): os golpes até o fim, com um `final` cada, nas peças certas, e a vítima presa fora do corpo de
  quem ataca (o cavalo também). Na tela, ainda não.
- O contorno de luz das armas (pedido do usuário, 15/12: primeiro a Foice dos Caminhos, depois as armas do tipo cajado,
  o cajado do bispo, o cristal e a lua da rainha e o cetro do rei; a torre não tem cajado). Quando a arma vai ser usada,
  um contorno na cor do brilho da peça envolve a arma toda (`pecas/contornoDeLuz.ts`): duas cascas da arma estufadas
  pela normal (`ESTUFA`), desenhadas só do lado de dentro e somadas. A arma esconde o meio, e sobra o contorno: o de
  dentro, fino e forte, tremendo em dois; o de fora, largo e fraco, pulsando. As cascas saem da geometria com os pontos
  juntos (`mergeVertices`), pra estufar sem abrir. Nos cajados, as cascas são das próprias malhas da mão
  (`contornoDasMalhas`, só os triângulos delas: o cajado do modelo divide os pontos com o corpo), com a pele delas, e
  seguem os ossos onde estiverem na cena.
  - `combate/destaqueDaArma.ts` (`destacarArmaNaMao`, atualizado no laço do ChessBoard3D): acende em 250 ms e some em
    300 ms depois de apagado, no relógio do jogo, e só com a arma à vista. No golpe dos cajados, do começo até o poder
    chegar na vítima (lanceAnimado, no ramo dos golpes de longe); nas habilidades com a arma na mão, até o `fim` delas
    (`comHabilidade`, menos nas de mãos livres, que penduram a arma nas costas), ou 12 s.
  - Os dois materiais (com e sem pele) entram no aquecimento. Conferido fora do navegador, em quadros desenhados: o
    contorno nas cinco armas, na mão, e nada sobrando depois de apagar.
- A katana é feita em código (pedido do usuário, 30/11: "siga o padrão de uma katana"; a do modelo era larga e afinava
  até a ponta, como uma cimitarra, com o cabo curto). A lâmina estreita de largura quase igual, com a curva leve pro dorso
  (sori) e a ponta angulada (kissaki); a habaki, a tsuba redonda, o cabo longo (um terço da lâmina) trançado em
  losangos, o menuki e o kashira; e a saya curva, de fio pra cima no obi, com o koiguchi, o kurikata, o sageo e o kojiri
  (`katanaNaMao`, `katanaNaBainha`, em equipamentos.ts). Na mão, segue o eixo e a guarda da katana do modelo
  (`baseDaKatanaNaMao`, lidos da pose de ligação), pra pegada dos clipes não mudar; guardada, segue a linha da bainha
  (bainha.ts). As malhas da katana do modelo ficam sempre escondidas; o sacar e o guardar trocam as camadas, como na
  espada.
- Toda arma segue as cores da peça (pedido do usuário, 30/11, também pras armas que vierem): as partes usam os papéis de
  `MateriaisDaPeca` (corpo, detalhe, dourado, brilho e o aço da lâmina), nunca uma cor fixa, pra arma das pretas sair
  diferente da das brancas. O livro de magia segue: a capa no corpo da peça e os enfeites no dourado (só as folhas são
  de papel).
- O peão sem arma não faz os movimentos da katana (bug visto pelo usuário, 29/11): a katana do modelo some, mas os dados
  do saque ficavam, e os gestos sacavam e guardavam com a mão vazia. Agora `espadaRPG.semLamina` (em `vestirPeca`) faz o
  sacar e o guardar não acontecerem, e ele só faz os gestos de mão livre (os outros são feitos segurando a espada).
- As peças têm mãos (pedido do usuário, 5/12; o modelo acabava no punho): `maosDeSempre`, em equipamentos.ts, a palma,
  os quatro dedos e o polegar, em blocos na cor do corpo. As manoplas e as garras ficam no lugar delas. A espada e as
  kunais andaram pra frente pra o cabo ficar dentro da mão.
- Os dedos se mexem (pedido do usuário, 12/12: "as mãos e os dedos devem se mover de acordo com tudo que for
  executado"), em `pecas/dedos.ts`. Cada dedo tem ossos próprios, filhos do osso da mão (três falanges nos quatro dedos,
  duas no polegar), no esqueleto da peça (o mesmo de todas as malhas, pra continuarem numa malha só, juntarMalhas.ts), e
  cada pedaço do dedo segue a falange dele (`prepararDedos`). A mão tem poses (`POSES`: solta, mole, segura, punho,
  corrida, aberta, espalmada, garra), e os dedos vão de uma pra outra a cada quadro (`atualizarDedos`, no laço do
  ChessBoard3D, depois de todas as poses; no congelamento ficam onde estão). A pose de cada mão é a pedida no quadro
  (`pedirMao`; `maoNoCabo` pra mão que vai a um cabo e o pega) ou a de sempre (`poseDeSempre`: o punho da luta de mãos,
  a mão que segura a arma, a peça derrotada de mão mole e o clipe que está tocando). Pedem as habilidades, as armas da
  torre, a Ceifadora, o iaido, as kunais, a lança, a montaria da promoção e o corpo largado (`corpoLargado` abre as
  mãos; quem chama pode pedir outra depois). Os ossos dos dedos não estão nos clipes: a pose fica até a próxima mudança.
- O punho fechado (pedido do usuário, 9/12: quem luta com os punhos fecha a mão): `fecharPunhos` (`pecas/punhos.ts`)
  marca `userData.punhosFechados`, e a pose de sempre das duas mãos vira o punho (os dedos dobram cada junta; antes, uma
  segunda mão já fechada aparecia no lugar da aberta). Fecham nos socos, no chute e no Oito Encadeado, e abrem no fim.
- A arma nas costas (pedido do usuário, 5/12): nos socos e no chute escolhidos com uma arma na mão, a do bispo, da
  rainha e do rei (cajado, cristal, lua, cetro; não têm bainha) vai pras costas, atravessada, com o enfeite pra cima, e
  volta pra mão quando a peça chega na casa (`chegou` em lanceAnimado). Fica em `pecas/armaNasCostas.ts`: as malhas da
  arma de mão são a camada `naMao` (`userData.armaNaMao`, fora da junção das malhas); elas somem e uma cópia parada
  vai pro osso do peito, na conta da pele (inverso da ligação do osso × volta pras costas × matriz de ligação). O cajado
  de sempre do bispo, que vem no modelo, é recortado pra uma malha própria (`separarDoModelo`); ela divide os vértices
  com o corpo, então a arma é medida pelos triângulos dela, não pela caixa da geometria. As do peão vão pra bainha e
  pras bolsas (`embainharAntes`), e a da torre já mora nas costas (ver "A torre carrega a arma nas costas"). A Expansão Divina da rainha, que luta com as palmas,
  também pendura a arma. `testar-armas` confere a cópia nas costas e a volta (`armasNasCostas`).
- O suporte das armas das costas (pedido do usuário, 8/12): um talabarte, a tira atravessada no tronco de um ombro ao
  quadril do outro lado, com a fivela no peito, e presilhas douradas (anel em volta da haste e o pé até a tira). Fica em
  `pecas/suporteNasCostas.ts`: a tira contorna o fecho convexo do corte do tronco em cada altura (o cone do corpo, a
  couraça e a placa do brasão, e a capa vestida, `perfilDaCapa` em capa.ts), numa reta na
  frente e outra nas costas, deitando em volta do tronco embaixo do ombro e em cima do quadril. Na torre ela vai sempre
  (é da parte `arma`): por baixo do cabo, na reta dele, e duas presilhas acima da pegada (`suporteDaArmaDaTorre`,
  `raioDoCaboDaTorre`). No bispo, na rainha e no rei, só na luta de mãos: a tira é a camada `suporte`, escondida
  (`userData.suporteNasCostas`, sem `parte`, pra a promoção não mostrar), e `pendurarArmaNasCostas` a mostra,
  mede nos triângulos da arma onde a haste cruza o meio das costas (`hasteNoMeio`), recua a arma pra fora da tira
  (por cima da capa) e põe ali a presilha. A tira cruza a arma em X, passando pelo ombro da mão da arma, e é de couro
  (a palha), porque a túnica dessas peças já é o detalhe; a da torre é o detalhe, como a bandoleira de kunais.
- As pernas no IK (pedido do usuário, 2/1/2027: a perna das peças às vezes bugava na execução de algumas habilidades).
  `levarPernaAte` (ossos.ts) era o IK de dois ossos geral, que dobrava o joelho pra qualquer lado: nas habilidades, o
  joelho virava até 53° pra fora da dobradiça, e o pé no chão ficava inclinado como a canela. Agora:
  - o joelho é uma dobradiça (`DOBRADICA_DO_JOELHO`, o x do osso da canela): o ângulo sai da lei dos cossenos e a canela
    só gira nele; a coxa aponta o tornozelo pro alvo e o joelho pro polo (`POLO_DO_JOELHO`: pra frente, um pouco pra
    cima e pra fora, 70% no quadril e 30% na peça);
  - o pé no chão (`peNoChao`: perto do chão da peça ou do tampo, pro pouso do Coliseu, em que a peça desce) fica
    assentado: a sola (`SOLA`, medida no Parado) deita no chão (`assentarOPe`), menos quando a canela deita (a ponta do
    pé, o calcanhar levantado);
  - com o peso pela metade (a pose entrando), o pé que está no chão não afunda: o peso sobe até ele ficar no chão
    (uma bisseção de 7 passos);
  - os pés (`LeftFoot`, `RightFoot`) entraram nas listas de ossos guardados de cada habilidade que mexe nas pernas
    (a luta sem arma, a marreta, o Espiral, o Puxão, o Coliseu, o Oito Encadeado, o Ás, a promoção e o corpo largado),
    pra a pose do pé ser desfeita a cada quadro.

  Medido fora do navegador, nas habilidades de verdade (o joelho fora da dobradiça, o joelho pra trás, o pé afundando e
  a sola inclinada no chão): o Coliseu de 18° pra 0 fora da dobradiça (a sola de 78° pra 38°, o pé de trás na ponta,
  no avanço do pouso), o Puxão de 19° pra 0 (o pé afundava 0,076, agora 0,015; a ponta do pé no alto, 65°, é a pose),
  os socos de 10° pra 0 (o joelho pra trás, de 4° pra 0), o chute de 9° pra 0; o iaido já era 0. Na tela, ainda não.
- Sem arma (`userData.arma === 'nenhuma'`), toda peça menos o cavalo, que pisoteia com as patas, vai até a vítima e luta
  com o corpo (`src/tabuleiro/combate/lutaSemArma.ts`): o soco ou a voadora, sorteados, com sons próprios (`chute:ar` no
  pulo, `soco` e `chute` no acerto). A pose vai osso por osso por cima do clipe, com o IK de dois ossos de
  `src/tabuleiro/pecas/ossos.ts` (o mesmo da marreta): antes dos clipes o quadro desfaz a pose (`desfazerPosesDasLutas`), e
  depois deles guarda o que o clipe deixou e posa de novo (`atualizarLutas`). O orbe do bispo e a onda do rei, que eram
  o ataque sem arma, ficaram sem uso no código.
- Os dois golpes são uma corrida com um pulo no fim (pedido do usuário, 9/12; antes, um jab e um direto, ou um chute de
  frente, parados). Quem bate corre desde a casa dela até acertar a vítima (pedido do usuário, 9/12; antes andava até
  perto e só corria o fim): vira pra vítima e sai correndo, acelerando em 0,4 s até 1,9 do tamanho por segundo (2,6 × `RITMO_DAS_CORRIDAS`)
  (`duracaoDaCorrida`, `andadoNaCorrida`), com os braços e as pernas no ritmo da passada (`PASSADA`); o pulo cobre o
  fim. A peça inteira (o lugar, o giro e, na voadora, a inclinação em volta dos pés) é da luta enquanto ela dura, e os
  ossos vão pelo IK:
  - o soco: no pulo, o joelho de trás sobe, a mão da frente aponta e o punho de trás fica puxado com o tronco torcido; no
    ar o tronco gira de uma vez e o punho vai na cabeça da vítima com o corpo todo, passando do ponto. Pousa adiante,
    agachado, e volta à guarda;
  - a voadora: os joelhos recolhem, o corpo deita pra trás (até 1,3 rad) e as duas pernas esticam juntas no peito da
    vítima; do peito, a peça quica pra trás, fica de pé no ar e pousa agachada.

  A vítima vai bem mais longe que antes (força 1,9 no soco e 2,1 na voadora). Os passos e o pouso fazem o som dos passos
  (`aoPisar`), e o enquadramento da luta inclui o caminho da corrida (`salto` em `areaDaLuta`). As fotos saem de
  `node testes/fotos-armas.mjs` (`golpe-pulo`, `socos-pulo`, `chute-rainha-voadora`, `chute-recolhe`).
- A vítima dos golpes simples (socos, chute, espada e katana sem habilidade, raio, poder do bispo, onda do rei, cristal) é
  jogada pela força (`src/tabuleiro/combate/nocaute.ts`, `nocautear`), não cai mais no lugar:
  - a distância sai da força do golpe e da razão das massas (`massaDaPeca`): a rainha arremessa o peão a mais de uma
    casa, o peão derruba a rainha quase no lugar. Quem precisa de uma distância certa passa `distancia` (o Nunchaku joga
    a uma casa); no lance, o `acertar` aceita `{ distancia, aoTerminar }`, e com o `aoTerminar` quem chamou decide
    quando o lance segue;
  - o voo parte do lugar e do giro em que a peça está (um cavalo inclinado voa inclinado);
  - o golpe acima do meio do corpo faz a peça girar pra trás no ar; os mais fortes dão uma cambalhota antes de cair;
  - a peça cai deitada, quica, desliza um pouco e fica estirada antes de sumir;
  - apanhando de frente, os membros vão pra frente; de costas, cai de cara;
  - uma peça no caminho segura o voo antes dela; perto da beira, cai na mesa.

  O `sacudir` (a primeira kunai, por exemplo) não derruba: a cabeça vai pra trás e a peça recua meio passo, tonta. Tudo anda no relógio do jogo: no
  congelamento do impacto, a vítima fica parada na pose da pancada e voa quando o tempo volta. O som de queda (`queda:<peça>`)
  toca quando ela bate no chão, não no golpe. As duas peças em pose ganham `userData.poseDeHabilidade`, que tira a
  inércia. As fotos saem de `SO=golpe,chute-rainha,golpe-peao,socos,chute node testes/fotos-armas.mjs`. A queda antiga
  (tombar no lugar, `animarQuedaEDesaparecimento`) saiu do código.
- O cavalo (pedido do usuário):
  - sem a lança, salta até a casa e, ainda no ar, quando a frente dele encosta na vítima (o `alcance` do salto, em
    `movimento.ts`), as patas da frente acertam o peito dela. A vítima, que vira pra ele ao ver o salto, voa pela força
    (`nocautear`, força 1,9, a massa do cavalo contra a dela) pro lado do salto, e ele pousa na casa. O salto anda no
    relógio do jogo: no congelamento do impacto, o cavalo para no ar junto. O arremesso antigo (`arremessarPeca`) saiu;
  - com a lança, o golpe é outro. A vítima vira pro cavalo, e ele vem a galope em linha reta (a caminhada mais rápida,
    no ritmo do galope: `deslocarRPG` com `galope`) até o alcance da lança (`paradaDaLanca`: a lança vai ao longo do
    antebraço e, mirada no peito, a ponta corre na linha do cotovelo ao peito). Ali ele recua um palmo mirando o
    antebraço no peito e investe; a ponta entra (o anel, os riscos e os respingos), e a vítima fica presa, curvada
    sobre a lança, tremendo em dois. Ele recua puxando a lança, e ela desaba pra frente ali mesmo e some
    (`combate/lancaDoCavalo.ts`; sons `golpe:lanca`, `lanca:perfura` e `lanca:puxa`). Ele anda o resto até a casa:
    o cavalo só salta acima de 1,5 casa (`SALTO_MINIMO`).

  Fotos: `SO=lanca,enquadra-lanca,cavalo node testes/fotos-armas.mjs`.
- O ataque da captura segue a arma (`src/tabuleiro/combate/efeitosDasArmas.ts`, cada um com som próprio em `sons.ts`):
  retalhamento (vários cortes e a peça em pedaços, só pra quem comprou), marreta (rachaduras desenhadas a cada
  pancada e o tabuleiro tremendo), machado (a peça cortada ao meio por plano de recorte; a metade de cima é cópia pelo
  `SkeletonUtils`, sem o userData, que tem o mixer), maça (a torre para no alcance do cabo inteiro, `alcanceDaMaca`, e o golpe para
  com a bola encostada no peito, `pancadaNoPeito`: a vítima vira de frente, o espinho da ponta do cabo entra no peito e o
  corpo fica encostado na bola, medido na frente do próprio modelo por um raio, `fundoDoPeito`, nunca com a bola por
  dentro dele; presa, vai junto com a maça, `poseDaMaca`, mole, com braços e pernas caindo pro chão e a cabeça tombada,
  `pendurar`, e cai ao sacudir; num cavalo, a maça pega
  o cavaleiro e o cavalo foge a galope e pula pra fora do tabuleiro, `soltarOCavalo`: a malha é dividida pelo osso que
  mais puxa cada vértice, os do Mixamo são do cavaleiro e os outros, do animal; os ossos da capa, `Capa…`, não têm o
  prefixo, mas são filhos do `Spine2`, então vão com o cavaleiro, `ossoDoCavaleiro`: bug visto pelo usuário, 2/1/2027, na
  flecha do arco, a capa ficava em cima do cavalo que fugia; o mesmo na maça e no cavalo sozinho da promoção,
  `esconderCavaleiro`), cajado (o raio), cristal (convocado a 75° do tabuleiro, dentro da casa), cetro (a bola de fogo
  que sai da mão do cetro e explode na peça, `lancarPoderDoBispo` com a saída e a cor do fogo; pedido do usuário, 1/12: a
  gravidade que afundava a peça virou a Presença do Rei, e `afundarPelaGravidade` ficou sem uso) e lua (tornado que a
  arremessa pra fora do tabuleiro). O recorte pede `renderer.localClippingEnabled`.
- A compra na Loja grava o item e tira as óticoins no mesmo lote: o item só entra se havia saldo (`INSERT ... SELECT ...
  WHERE oticoins >= preço`), e a moeda só sai se o item entrou (`changes()`). O preço pago fica na compra
  (`itens.preco`, migração 0018), e `/perfil` e a compra devolvem `pagos` (item → preço). Depois de comprado, o cartão
  continua mostrando o preço (pedido do usuário, 30/11): "✓ Comprado" com o que foi pago, ou "✓ Liberado" com o preço de
  hoje no que veio de graça (conquista, conta liberada) e no comprado antes de o preço ser guardado.
- Na aba, cada quadrado é um expositor: o equipamento sozinho, girando num pedestal (`src/tabuleiro/pecas/expositor.ts`),
  montado por `montarExpositor` (`tabuleiro/pecas/vitrine.ts`) e `equipamentoSozinho` (equipamentos.ts). O cajado de sempre
  é recortado do modelo; a katana é a feita em código (`katanaSozinha`: em pé, com a saya ao lado). A Loja usa o mesmo expositor: um canvas por cima dela desenha cada cartão no seu retângulo,
  e tocar no cartão abre o equipamento grande, pra girar.
- Os símbolos das habilidades e as placas dos blocos aparecem num medalhão (pedido do usuário, 12/12: no fundo escuro da
  Loja, o aço escuro do símbolo mal se via). `noMedalhao` (`pecas/medalhao.ts`, chamado em `montarExpositor`): um disco de
  pedra cor de marfim, com o aro e um filete dourados, e o símbolo em relevo nas duas faces (a cópia de trás virada pra
  se ler do lado certo; o símbolo fundo demais, como as órbitas do Retalhamento, é achatado até `RELEVO`). Atrás, a luz
  de vitrine:
  - o brilho, um sprite com o anel de luz em volta do disco, desenhado antes de tudo (na lista dos opacos, `renderOrder`
    -1, sem gravar profundidade, mistura própria): nunca passa por cima do disco, nem com ele de lado. Fica fora da
    medida do tamanho (`userData.foraDaMedida`, que `noSuporte` tira do grupo enquanto mede), e o medalhão ocupa 94% do
    tamanho (`userData.tamanhoNoSuporte`), pra o brilho caber no cartão;
  - a contraluz do expositor (`contraluz`, uma luz de trás e de cima) contorna o aro. Ela fica sempre na cena e só acende
    no que tem `userData.contraluz`: acender e apagar uma luz trocaria o programa dos materiais a cada cartão.

  Vale na Loja, na Personalização e nos retratos do "Como capturar?". O `emblemaDaHabilidade` continua sendo só o
  símbolo (o `habilidadesIncompletas` também o usa). Conferido fora do navegador, em quadros desenhados de cada símbolo
  e dos três blocos, de frente, girando, de lado e de costas.
- A peça vestida (a vitrine da Personalização e o "Ver na peça" da Loja) é enquadrada pelo eixo em que gira, não pelo
  meio da caixa dela, que a arma, o livro do bispo ou o corpo do cavalo puxam pro lado; a largura é a do giro inteiro
  (`giroDaCaixa`, `noSuporte(…, noEixo)`; bug visto pelo usuário, 1/12). Na Loja, o equipamento girado com o dedo volta
  a girar sozinho 3 s depois de solto, de onde ficou e começando devagar (pedido do usuário, 1/12), e o "Voltar para a
  Loja" é um botão dourado cheio, com a seta.
- A Loja não trava ao abrir e fechar (pedido do usuário, 25/12: abrir uma coleção ou um item, e voltar, dava uma travada).
  O palco (`usePalco`) refazia todos os itens a cada mudança da lista: as treze peças vestidas das coleções (uns 250 ms
  cada) e os expositores, uns 3 s de tela parada. Agora ele guarda o que montou (`montados`, pela chave do item com a cor
  e as escolhas da peça, `chaveDe`) e só monta o que entrou ou mudou; o que sai da lista é descartado. A montagem vai aos
  poucos, no laço do desenho (`montarAosPoucos`, até `MONTAR_POR_QUADRO_MS` por quadro e ao menos um): primeiro o que
  está à vista, depois o que fica a uma tela dele; o mais longe espera a rolagem. O que mudou continua à vista até o novo
  ficar pronto.
  - Cada peça gira sozinha com o dedo (pedido do usuário, 25/12: girar a peça sem girar o conjunto todo): o giro é por
    item (`girosRef`), e o automático, um só pra todos (`giroSozinhoRef`). No cartão, o arraste de lado (8 px, mais de
    lado que de pé, `giroComODedo(item, true)`) gira só aquela peça e não abre o item; o de pé rola a lista
    (`touch-pan-y`), e o toque abre. Na peça grande (a coleção aberta e o item aberto), qualquer arraste gira. Solta, ela
    volta a girar sozinha 3 s depois, de onde ficou, emendando no giro de todos aos poucos (`desvio`, `embalo`).
  - As partes de armadura são montadas uma vez (`umaVez`, em equipamentos.ts, em volta de `CABECA`, `OMBROS`, `MAOS`,
    `PEITO`, `CALCA` e `BOTAS`): a mesma parte, na mesma peça (`montar(tipo)`, só pra quem recebe a peça), devolve as
    mesmas geometrias, que ninguém altera (`geometriaComOssos` copia antes de mexer, e o descarte das peças só leva os
    materiais). Guarda até `VERTICES_GUARDADOS` (1,5 milhão), soltando a usada há mais tempo. Vestir a peça inteira de
    Valquíria caiu de uns 300 ms (a primeira vez) pra uns 135 (a capa, refeita a cada vez, é uns 40 deles).
  - A Personalização guarda as quatro últimas vitrines (`VITRINES_GUARDADAS`, pela peça, a cor e o que ela veste): abrir
    e fechar uma coleção, ou voltar pro que estava, não monta a peça de novo.
  - Conferido fora do navegador: o painel de verdade empacotado com o esbuild-wasm, com um WebGL falso e montagens de
    mentira cronometradas, no happy-dom. Abrir a Loja não monta nada de uma vez (um por quadro); abrir uma coleção monta
    só os sete expositores dela; fechar e abrir de novo, nada; abrir um item, só a peça vestida; voltar, nada. Longe da
    tela, só as coleções à vista. O arraste de lado gira só aquela peça e não abre; o de pé não gira; o toque abre. E as
    seis peças com a Valquíria, montadas com as partes guardadas, cada uma com o elmo aberto no chapéu dela. Na tela,
    ainda não.
- A prévia da Loja ("Ver em ação", pedido do usuário pra dar vontade de comprar): cada arma e habilidade tem o botão, no
  cartão e no item aberto. O menu some (fica montado, escondido, pra Loja voltar no item), o tabuleiro da tela inicial
  carrega uma posição pronta pra peça do item (`tabuleiro/fluxo/previaDaLoja.ts`, `CENAS`), veste a peça de quem joga com
  o item por cima do que ela já usa (`vestimentaDaPrevia`; a habilidade que pede arma vem com ela) e joga a captura de
  verdade. A câmera vai pra vista de jogo do lado da cena (`vista.irParaAcao`, o tabuleiro inteiro), e a captura usa a
  câmera da luta de sempre: chega perto com quem ataca e abre com o voo (27/11: antes ia direto de perto até a captura,
  o zoom antes do golpe, visto pelo usuário). Sem partida (nada salvo) e sem resposta da máquina; "Pular" volta
  na hora.
  - A volta é rápida (pedido do usuário, 2/1/2027: demorava pra voltar pra Loja, no fim e no Pular). Antes, a prévia
    montava e vestia de novo as 32 peças ao começar e ao acabar (`sincronizarPecas(true)`), e a Loja só voltava depois:
    no celular, com armaduras, segundos. Agora `encerrarPrevia` devolve a Loja na hora, e as peças se acertam dois
    quadros depois (a habilidade cortada no meio, como o Coliseu, o Ás e a Palma, devolve as peças dela no laço), com
    `sincronizarPecas(false, undefined, true)`. Ele aproveita a peça que segue na casa se estiver limpa (`pecaLimpa`:
    à vista, no chão da casa, de pé, inteira, sem habilidade nem queda), põe de volta no descanso e tira do grupo o que
    sobrou (a vítima voando, as cópias do Ás).
  - Ao começar, só a peça que ataca veste o item e é montada (`vesteNaPrevia`, a casa dela; as outras do mesmo tipo
    seguem com a roupa da tela inicial). As pretas vestem o mesmo da tela inicial (`adversarioDaPrevia`; antes, nada).
  - A peça que leva o golpe é sorteada a cada vez (pedido do usuário, 2/1/2027: ver as armas e as habilidades em peças
    diferentes): peão, cavalo, bispo, torre ou dama, nunca a mesma da vez anterior (`vitimaDaPrevia`). `montarACena`
    carrega a cena, tira a peça sorteada da casa de onde começou e a põe no lugar da vítima, e a que estava ali volta pra
    casa dela (o peão, numa coluna sem peão), pra não aparecerem duas damas; se o lance deixar de valer, fica a cena de
    sempre. Quem ataca continua o dono do item (a arma e a habilidade são de uma peça só); as de todas as peças também
    sorteiam quem ataca (`itemDaPrevia`). Conferido fora do navegador, com o chess.js: as 30 combinações valem, sem peça
    repetida.
  - No fim natural, a Loja volta 300 ms depois do lance (eram 900). O vídeo de propaganda monta tudo na hora, como antes
    (`encerrarPrevia(true)`).
  - `testar-golpe-que-pesa` confere o tempo do Pular até a Loja (menos de 2 s), as peças acertadas e que os cavalos do
    lado do rei seguem os mesmos (`idDaPeca`). Na tela do celular, ainda não medido.
  - De volta, o item aberto diz o que faz (`loja.acao.<arma>` ou o texto da habilidade), "Gostou? É seu por N",
  e, pra quem não tem as óticoins, as três conquistas
  mais perto de sair (`maisPerto`), pra dar vontade de jogar mais.
- O item aberto na Loja aparece vestido na peça (pedido do usuário, 29/11: mais chamativo): a vitrine da Personalização
  (`montarVitrine`) no palco da Loja, com o que a pessoa já escolheu e o item no lugar, girando e com a animação de
  descanso (o item com o final `#naPeca` no `usePalco`). "Ver só o item" volta pro expositor. As habilidades não mudam a
  peça parada, então ficam só com o "Ver em ação".
- A Loja tem três abas: Armaduras (as mesmas em toda peça, compradas uma vez pras seis; a peça escolhida em cima só
  muda em quem elas aparecem, e o cavalo mostra também a montaria), com atalhos no fim pras armas e habilidades daquela peça; Armas e
  Habilidades, cada uma numa lista só separada por peça, cada cartão com o retrato e o nome de quem usa. Cajado e
  cristal aparecem em cada peça que os usa, porque a compra é por peça; o retalhamento fica em Habilidades, com o
  símbolo dele. O canvas da Loja cobre só a faixa à vista de quem rola (`quemRola`), senão a lista das armas passaria
  do tamanho de canvas que um celular aceita.
- `src/tabuleiro/pecas/equipamentos.ts` monta as armaduras e armas: cada parte vira malha com esqueleto presa ao osso que cobre,
  medida no corpo em pose de braços abertos (igual nas seis peças). O que a parte nova substitui (ombreira redonda,
  cajado, sela, katana) some do modelo pela regra de `ESCONDER`, numa cópia da geometria.
- Os da cabeça (pedido do usuário, 6/12, das imagens dele; nas seis peças): o elmo; o chapéu de palha (`palha`, 90 pras
  seis peças); a máscara da serpente (`serpente`, 90); e o capacete da lua (`lunar`, 150; não `lua`, que já é a arma da rainha e o texto
  dela). O que diz qual peça é (o cone do peão e do cavalo, a ameia, a mitra, as coroas) fica sempre à vista:
  - o chapéu de palha é um cone largo e baixo cuja boca (`BOCA_DO_CHAPEU`, medida no modelo) fica logo por dentro do
    chapéu da peça, que sai por ela e vira a ponta. Por isso `CABECA` e `DO_CORPO` recebem a peça (`montar(tipo)`); sem
    ela (o expositor), o chapéu vem inteiro, com a ponta;
  - a máscara cobre a cabeça com o capuz; o capacete fica por baixo do chapéu da peça.
  - Sem textura nos equipamentos, a trama da palha é relevo (varetas e anéis). Os enfeites da máscara (o morcego da testa,
    as asas sob os óculos) e as lentes são placas dobradas em volta da cabeça (`placaNaCabeca`, em tiras estreitas pra
    seguir a curva).
  - O capacete da lua segue o desenho da imagem (pedido do usuário, 6/12; refeito em 7/12, "mais próximo do original"),
    só a parte de cima: a cúpula grande coberta de círculos (argola e ponto, chatos), aberta em cima na boca do chapéu de
    cada peça (`BOCA_DO_CHAPEU`, como o chapéu de palha), pra o que diz qual peça é sair por ela; a faixa em lua
    crescente só na frente (`FAIXA_DA_LUA`, `naFaixa`, `pontoDaFaixa`: meia elipse, reta no meio e subindo na curva 4
    até as pontas finas dos lados, com uma bolinha na ponta; de cima também é uma lua), com a listra e a beira de baixo;
    a franja recortada em volta da base da cúpula; e o colar de contas embaixo da faixa, nas posições da imagem. Fechada
    atrás, a faixa virava um anel visto de cima, como o jogo vê. O pano em volta saiu (pedido do usuário, 6/12: parecia
    um véu) e não volta; a máscara embaixo voltou (pedido do usuário, 8/12, "a parte de baixo do capacete com a máscara
    mas sem o véu"): o rosto escuro descendo até o peito e as placas em V dos lados, com a beira por dentro
    (`placaNaCabeca` num cone, `raioDoRosto`, presas entre o peito e a cabeça, `PESCOCO`). As cores são as do jogo
    (pedido do usuário, 6/12): cúpula na armadura, faixa e franja no detalhe, círculos, listra e beira no dourado da
    coroa, contas no brilho, o rosto no vidro, as placas na coroa e a beira delas no detalhe.
  - Os papéis `palha` (clara nas brancas, tostada nas pretas) e `vidro` (preto, igual nas duas) entraram em
    `MateriaisDaPeca`, pro que não é metal nem tecido. O resto segue as cores da peça.
  - A máscara da serpente e a do capacete da lua cobrem o rosto (`COBREM_O_ROSTO`): o visor que brilha na cara da torre
    some (`ESCONDER.rosto`, que guarda a joia da coroa da rainha, atrás da cabeça).
- Quem joga veste as próprias peças (`tabuleiro/pecas/vestimenta.ts`), com o bloco da cor em que joga; na tela inicial,
  as duas cores, cada uma com o seu bloco. Na partida contra outra
  pessoa, as peças do adversário vestem o que ele comprou e equipou (`vestimenta.adversario`, `escolhasDaCor`): pedido
  do usuário (25/11), pra quem não comprou ver as armas e as habilidades e ter vontade de jogar pra comprar. A sala lê a
  personalização dos dois no banco a cada conexão (`lerVestimentas` em `sala.ts`; o banco só guarda o que foi comprado)
  e manda a do outro em `vestimentaDoAdversario`. A marreta da torre muda em
  `criarMarreta`. A vitrine da aba tem renderizador próprio e é montada por `montarVitrine`.
- A câmera da vitrine da Personalização (pedido do usuário, 6/12 e 8/12: aproximar e rodar em volta da peça): a peça
  gira no próprio eixo (arraste de lado) e a câmera fica de frente, olhando um alvo de uma inclinação (arraste de cima
  pra baixo) e de uma distância (pinça, roda do mouse ou os botões − e +, até `ZOOM_MINIMO` da que mostra a peça
  inteira). Aproximando, o alvo anda pra onde estão os dedos (o ponto sob eles fica parado na tela), e dois dedos
  arrastam a vista; quanto mais longe, menos o alvo sai do meio, e afastada de todo a peça volta pro meio. Os gestos são
  ouvintes do DOM na caixa (a roda precisa de `passive: false`). Um toque rápido na peça (no retângulo do giro dela na
  tela) abre a vista de perto: só a peça, sem os quadrados e os traços, numa caixa mais alta (`data-de-perto`), com o
  "← Voltar". Trocar um equipamento mantém a câmera onde está, pra comparar de perto; trocar de peça, entrar ou sair da
  vista de perto, volta pro começo.
- A tela da Personalização (refeita a pedido do usuário, 25/12: com tanta armadura, a aba tinha ficado poluída; as
  13 coleções ficavam em cima da peça, e cada parte listava umas 17 opções, quase todas trancadas): em cima, as seis
  peças com o desenho de cada uma na cor à vista (o do registro de lances, `IconeDaPeca`) e, na mesma linha, o aviso
  curto da cor e o seletor (`SeletorDeCor` `compacto`); a vitrine logo embaixo; depois as abas Partes e Coleções
  (`data-abas-da-personalizacao`, `data-aba`). Em Partes, a parte do quadrado tocado, com o que veste à direita: o que a
  conta tem em botões, três por linha (`OpcoesDaParte`), e o resto recolhido em "Mais N na Loja"
  (`data-mais-na-loja`), que abre a lista trancada com o preço (`data-trancadas`), uma parte de cada vez (`lojaAberta`).
  Sem conta, sem nada liberado, a lista trancada fica à vista. A habilidade tem os três blocos, cada um assim. Em
  Coleções, os cartões (`ListaDeColecoes`) ou a coleção aberta, com "← Coleções" (`data-fechar-colecao`). Tocar num
  quadrado vai pra Partes, e trocar pra Partes fecha a coleção. Fotos no celular em pé:
  `node testes/fotos-tela-personalizacao.mjs` (com o simulador e o site no ar; `FOTOS_NO_LOG=1` põe no log), e no CI
  com "[fotos-personalizacao]" na mensagem do commit (o `testar-passeio-e-configuracoes` o chama). Conferida
  fora do navegador também (o painel de verdade no happy-dom): as abas, a lista recolhida, os blocos e as coleções.
- O tamanho da peça na vitrine (pedido do usuário, 25/12: as peças pequenas). `enquadrar` mede a peça com `medirAPeca`:
  só o que está à vista (`traverseVisible`), no espaço da peça (o giro dela não estica a caixa), e o raio do giro pelos
  cantos da caixa de cada parte. Antes, a caixa do grupo inteiro (`setFromObject`) contava as camadas escondidas: a
  katana da mão guardada esticava o raio do peão de 0,18 pra 0,67, e ele ocupava um quarto da altura. O giro inteiro
  pode chegar até o meio dos quadrados (parada, a peça cabe entre eles). Na conta, com a vitrine de um celular em pé:
  as cinco peças de pé ocupam 87% da altura (a altura é que manda), o cavalo 45% (o corpo comprido girando) e a torre
  com a marreta, 49% (o cabo sai na diagonal das costas).
- Os quadrados da vitrine ficam metade em cada coluna, a esquerda com o que sobrar (`linhasDaVitrine`): o corpo de cima
  à esquerda e o de baixo, a arma e a habilidade à direita (4 e 4); no cavalo, o cavaleiro inteiro à esquerda e a
  montaria, a arma e a habilidade à direita (6 e 5), as duas colunas no mesmo passo, a mais curta no meio da altura, e
  88 px por linha (`ALTURA_POR_QUADRADO`, uns 14 de folga entre um quadrado e outro). Pedido do usuário, 18/12: a
  esquerda tinha sempre 4, e no cavalo a direita ficava com 7, um encostado no outro. `testar-online` confere os 6 e 5
  e a folga.
- `testes/fotos-personalizacao.mjs` fotografa cada peça vestida: é como se confere se as partes encaixam.

## Conquistas e óticoins

- A óticoin é uma moeda 3D com o peão de um lado e o rei do outro: `node scripts/gerar-oticoin.mjs` gera em
  `public/oticoin` a fileira de quadros do giro e os dois lados parados, que o componente `Oticoin` mostra.
- Catálogo em `src/catalogos/conquistas.json`, também lido pelo Worker. Só contam partidas contra a máquina; as com amigos
  ficam de fora. Capturas, xeques, roques, ascensões (as promoções de quem joga, pelo `p` nas flags do lance) e vitórias
  saem das partidas salvas (`contarPartidas`); convites aceitos, o servidor conta. Ascensões: 20 pagam 10, 50 pagam 25,
  200 pagam 100 e 500 pagam 250 (pedido do usuário; as três últimas são a série do título Metamorfo). Uma medida nova entra no progresso guardado (`POST /conquistas/progresso` exige
  todas as medidas do catálogo): o site antigo em cache tem o progresso recusado em silêncio até atualizar.
- Títulos (pedido do usuário, 26/11): cada um sai de uma conquista com patamares, no modelo do Mobile Legends (27/11):
  a conquista sobe de patamar e o último dá o título. No catálogo (`titulos` em `conquistas.json`), `serie` é o nome da
  conquista e `conquistas`, os patamares em ordem, cada um uma conquista de sempre (paga e é recebida igual). O primeiro
  é a Ascensão, que dá o Metamorfo: `ascensoes-50`, `ascensoes-200` e `ascensoes-500`. A segunda, Peões (27/11), dá o Soberano
  dos Peões: `peoes-50` (5), `peoes-150` (15), `peoes-400` (40) e `peoes-1000` (100 óticoins). Os valores subiram
  (eram 2, 5, 15 e 50). Torres dá a Torre Suprema e Bispos, o Mago Ancestral: 30, 100 e 300 capturas, pagando 6, 50 e
  190 (eram 30, 60 e 180, pagando 4, 8 e 24). Quem já tinha recebido algum patamar das três
  séries recebeu a diferença uma vez, pela migração 0016 (pedido do usuário). Cavalos dá o Cavaleiro Real (50, 200
  e 250: 10, 50 e 100) e Rainhas, A Última Palavra (25, 70, 200 e 600: 20, 60, 180 e 530). Xeques dá o Estrategista (100,
  300, 500 e 1000: 40, 150, 250 e 600) e Vitórias, o REI (100, 250, 600 e 1000: 70, 200, 480 e 800; a de 200 vitórias
  saiu). Amigos dá o Coração de Ferro (convidar 1, 5 e 10: 10, 50 e 100; o primeiro pagava 5 e a diferença
  entrou na 0016; a de 50 convites saiu) e Roques, o Astuto (1, 15 e 50: 5, 100 e 300). A `ascensoes-20`, que sobrou
  solta, saiu (27/11: aparecia a Ascensão duas vezes, bug visto pelo usuário); quem a recebeu ficou com as óticoins.
  Hoje toda conquista é patamar de uma série, e o nível sem conquistas soltas não aparece no painel. As metas que mudaram viraram
  conquistas novas (`torres-60`/`-180` e `bispos-60`/`-180` → `-100`/`-300`; `cavalos-100` → `cavalos-200`; `rainhas-50`, `-150` e `-500` → `-70`, `-200` e `-600`): quem recebeu
  as antigas fica com o que ganhou e recebe as novas ao chegar nelas; as outras levaram a diferença na 0016. O painel de conquistas mostra
  cada série num cartão só, antes dos níveis (`ConquistaComPatamares`): o lugar da medalha (vazio por enquanto, até o
  usuário escolher o desenho; `data-medalha`), o patamar de agora em romano, um tracinho por patamar, a barra até o
  próximo com o prêmio dele e a recompensa final. As conquistas de uma série saem da lista dos níveis. A seção Títulos do
  Perfil mostra cada um com as conquistas que pede e, liberado, "Usar"/"Tirar". A escolha fica em `usuarios.titulo`
  (migração 0015); `POST /perfil/titulo` confere as conquistas recebidas (`titulo-bloqueado`; a conta com
  `tudo_liberado` usa todos) e `GET /perfil` devolve o título. O aparelho guarda uma cópia (`conta/titulos.ts`,
  `useMeuTitulo`) e confere com o servidor uma vez por visita. Na partida, a placa no alto (`PlacaDoJogador`, ao lado do
  Menu) mostra o nome e o título embaixo, contra a máquina e contra amigos; na partida online, a sala lê o título dos
  dois junto com a vestimenta (`titulos` na fotografia), e o amigo vê o seu embaixo do "Contra <nome>". Título novo:
  o grupo em `titulos`, o texto `titulo.<id>` nos três idiomas e publicar o servidor.
- O desafio por dificuldade (pedido do usuário, 13/12, o 1º passo das conquistas novas): a série Desafio conta as
  vitórias no Difícil e no Mestre (`vitoriasDificil`: 1, 10 e 50, pagando 10, 40 e 150; título Desafiante) e a série
  Mestre, só as do Mestre (`vitoriasMestre`: 1, 5 e 20, pagando 30, 80 e 250; título Caçador de Mestres). A partida de
  antes da escolha da dificuldade conta como Difícil, como no resto do jogo. Uma medida nova entra no tipo `Medida`, na
  `vazia` e no `contarPartida` (conta/conquistas.ts), no texto `conquistas.medida.<medida>` (e `<medida>Um`, pra meta 1)
  e na `contada` do `testar-servidor`; o servidor tira as medidas do catálogo.
- As jogadas especiais (pedido do usuário, 13/12, o 2º passo): uma coleção, não patamares (`colecao: true` no título):
  cada uma sai quando for feita, em qualquer ordem, e o título Virtuoso vem com as sete. O cartão é outro
  (`ConquistaDeColecao`, `data-colecao`): a lista inteira, cada uma com o ✓ e o prêmio. Contadas nos lances de quem
  joga (`contarPartida`): o en passant (10), o mate até o 20º lance da partida (10, `LANCE_DO_MATE_RELAMPAGO`), o mate
  com o cavalo (15), com o peão (20), a ascensão a cavalo (20), o mate com uma ascensão (25) e com o roque (50). O mate
  é da peça que andou (um mate descoberto pelo cavalo conta como do cavalo).
- Por conta própria (pedido do usuário, 13/12, o 3º passo): as vitórias do Intermediário pra cima sem a Dica nem o
  Desfazer (`vitoriasSemAjuda`, pelo `usouAjuda` da partida: 5, 25 e 100, pagando 10, 35 e 120; título Autodidata). No
  Difícil e no Mestre não há as duas, então toda vitória ali conta; a partida de antes do `usouAjuda` conta como sem
  ajuda, como no nível contra a máquina. O texto de cada conquista nos cartões quebra a linha em vez de cortar.
- Habilidades e Arsenal (pedido do usuário, 13/12, o 4º passo): as capturas de quem joga com uma habilidade, pelo golpe
  guardado de cada captura (`golpes`, só as partidas desde o replay; `capturasComHabilidade`: 25, 100 e 300, pagando
  15, 60 e 200; título Prodígio) e quantas habilidades diferentes já capturaram (`habilidadesDiferentes`: 3, 6 e 9,
  pagando 30, 80 e 200; título Versátil). As diferentes não se somam partida a partida: `contarPartida` devolve as
  habilidades usadas, e `contarPartidas` junta num conjunto. Os golpes de sempre (normal, socos, chute, patas) não contam.
- Vitória contra a máquina paga pela dificuldade: 1 no fácil, 2 no intermediário, 5 no difícil e 7 no Mestre (pedido do
  usuário, 12/12; eram 3 e 5; `PREMIO_DA_VITORIA`, no aparelho e no servidor; a escolha do novo jogo mostra o de cada
  uma) (`POST /vitorias/receber`,
  tabela `vitorias_pagas`). O servidor confere a partida salva na conta (terminada, vencida, com dificuldade) e paga cada
  uma uma vez só. A blitz paga igual. O aparelho manda ao abrir o menu, as mais antigas primeiro.
- No máximo 3 recompensas por hora, somando os modos (`RECOMPENSAS_POR_HORA`, nos dois lados; as conquistas ficam fora
  dessa conta, porque já pagam uma vez só): janela móvel de 60 minutos, contada em `vitorias_pagas` com `oticoins > 0`.
  A vitória que chega sem vaga fica registrada com valor 0 (sem prêmio) e não paga depois, senão quem vence muito em
  pouco tempo só receberia mais tarde. Cada vitória é um lote de três comandos (o recibo pago só entra se a contagem da
  hora, feita dentro do próprio comando, ainda tem vaga; a moeda com `changes()`; o recibo sem prêmio com `ON CONFLICT
  DO NOTHING`), então pedidos ao mesmo tempo não passam do teto. `GET /vitorias/recompensas` diz as da última hora: a
  taça (`recompensaDaVitoria`) pergunta antes de prometer e, sem vaga, diz a que horas volta a pagar; o menu avisa as
  vitórias que ficaram sem prêmio.
- Bilhete (`POST /partidas/bilhete`, tabela `bilhetes`, `conta/bilhete.ts`): o aparelho avisa quando a partida contra a
  máquina começa (até o 2º lance; sem conexão, tenta a cada lance). A vitória só paga se tiver bilhete da mesma
  dificuldade, se durou pelo menos 10 s + 1 s por lance, e se a posição final (`fen`, gravada na partida) é de verdade:
  a vez é da máquina, o número do lance bate com o PGN e é mate; na blitz, o tempo da máquina zerou, a partida durou
  pelo menos o tempo base e quem joga tinha peças para dar mate (`vitoriaConfere`). A que não confere fica com recibo
  sem prêmio (`invalidas`) e não volta. Só a posição final é conferida: refazer a partida passaria dos 10 ms. Sem
  bilhete, a taça diz que a partida começou sem conexão. Nos testes, `testes/vitorias-de-teste.mjs` grava bilhetes antigos.
- Sem internet (pedido do usuário, 4/12: a vitória jogada sem conexão não pagava e as conquistas não apareciam):
  - Bilhetes de reserva (`POST /bilhetes/reserva`, tabela `bilhetes_reserva`, migração 0020, `conta/bilhete.ts`): com
    internet, o aparelho guarda os bilhetes livres que o servidor emite (6 por conta; ele usa os de até 7 dias). A
    partida que passa do 2º lance sem o bilhete de sempre fica com o mais velho (`bilheteReserva`, que sobe pra nuvem com
    ela). Na vitória, o servidor confere o bilhete (desta conta, de até 30 dias, que nenhuma outra partida usou: fica
    marcado com ela) e o resto como sempre, com a duração tirada das horas da própria partida (`conferirReserva`). O
    aparelho devolve (`descartar`) os que ficaram com partidas perdidas ou que acabaram tendo o bilhete de sempre, e o
    servidor emite outros no lugar. Sem nenhum guardado (o jogo nunca abriu com internet), a vitória não paga.
  - O teto de 3 por hora conta a hora da vitória (`paga_em`): a de agora, e na que veio sem internet, a hora em que
    terminou (entre a hora do bilhete e agora). A vaga é conferida na hora antes e na hora depois dela: as vitórias
    jogadas sem conexão em horas diferentes, que chegam juntas, pagam como pagariam online.
  - Recebimento ao reconectar: o menu confere de novo quando a nuvem termina de subir as partidas
    (`useResumoDaNuvem`: conectado e sem pendentes); na partida, o tabuleiro recebe sozinho e avisa embaixo
    (`data-aviso-reconexao`).
  - "A receber": sem conexão, `verificarConquistas` não falha: devolve o progresso contado no aparelho, o saldo e as
    conquistas recebidas da última vez (`xadrezCaotico:contaConhecida:<conta>`) e o que vai entrar (`aReceber`: as
    vitórias com bilhete ainda não pagas e as conquistas alcançadas). O saldo mostra "+N a receber" (Conquistas, Perfil
    e Loja), as Conquistas avisam que estão sem conexão, e a taça diz "+N quando a internet voltar". Comprar continua
    precisando de internet: o saldo e os itens são do servidor.
  - Conferido fora do navegador: o servidor com o D1 emulado no SQLite do node (todas as migrações) e a lógica do
    aparelho contra ele, com a internet caindo e voltando. Os testes do servidor (`testar-servidor`) cobrem as reservas.
- O servidor não refaz as partidas (não cabe nos 10 ms): confia na contagem do aparelho, mas cada conquista paga uma vez
  só (tabela `conquistas`), então o máximo de uma conta é a soma do catálogo. O recibo e a moeda entram juntos no mesmo
  lote, com `changes()`.

## Pacotes de óticoins (retirados)

- A venda de óticoins pelo Mercado Pago (Checkout Pro) entrou e saiu no mesmo dia, 26/12. Saiu a pedido do usuário ("por
  enquanto vamos retirar essa parte de comprar óticoins da loja, e apague os registros que vinculem esses dados de
  Mercado Pago e o jogo"): a aba da Loja, as rotas do servidor (`/oticoins/*` e `/pagamentos/aviso`) e o texto da
  privacidade. A migração 0029 apaga a tabela `compras_de_oticoins` da 0028 (os pedidos, com os números de preferência
  e de pagamento) e as contagens do limite (`compra-oticoins:`, `aviso-mp:` em `tentativas`), e o aparelho apaga a anotação `xadrez:comprasPendentes` ao abrir (`main.tsx`). As óticoins que já
  tinham entrado nas contas ficam.
- O código está no histórico (3b5cf6a a d3ef180), pra quando voltar: aí entra uma migração nova com a tabela, não a 0028
  de novo. Os segredos `MERCADO_PAGO_TOKEN` e `MERCADO_PAGO_ASSINATURA` saem do Worker pelo painel do Cloudflare.

## Termos, privacidade e registros

Pedido do usuário, 2/1/2027: deixar o jogo pronto pros registros e, se quiserem vender, o mais perto de completo. O
roteiro pra eles (INPI, marca, classificação, lojas, LGPD, vender) fica em
`docs/registros-e-venda.md`; o que muda no código, aqui.

- `LICENSE`: todos os direitos reservados (o repositório é público só pra leitura), com as exceções de terceiros;
  `package.json` tem `"license": "UNLICENSED"`.
- Os textos: `textos/termos.ts` (termos de uso), `textos/privacidade.ts` e `textos/creditos.ts`, nos três idiomas, do
  tipo `Documento` (`textos/documentos.ts`: a data, a introdução e as seções, com `comoNoJogo` pras maiúsculas).
  `textos/responsavel.ts` tem `EMAIL_DO_JOGO` (null: o contato é a página de pedidos do repositório; com um e-mail, os
  textos e as páginas o mostram), `PAGINA_DO_PROJETO` e `VERSAO_DOS_TERMOS`. Idade: menos de 12 anos só com
  responsável. Nada de dados de quem cuida do jogo no repositório: o nome dos titulares entra só nos formulários.
- `telas/PainelDocumentos.tsx`: as abas Termos de uso, Privacidade e Créditos e licenças (`data-documentos`,
  `data-aba-documento`, `data-termos`, `data-privacidade`, `data-creditos`, `data-credito`, `data-licencas`). Abre pelas
  Configurações (a linha "Termos e privacidade", com os dois botões, e "Créditos e licenças") e, no criar a conta, pelos
  dois links do aceite (`data-aceite-privacidade`, `data-abrir-termos`, `data-abrir-privacidade`).
- As páginas públicas `termos.html` e `privacidade.html` (o endereço que as lojas pedem): os mesmos textos, montados
  por `src/paginas/documento.ts` sem React, no idioma do `?idioma=`, do jogo neste aparelho ou do navegador. O Vite as
  monta junto (`rollupOptions.input`, em vite.config.ts), e o service worker as serve sem internet.
- `npm run build` roda `scripts/gerar-licencas.mjs`, que grava `dist/licencas.txt` com a licença de cada biblioteca de
  produção (do package-lock), o Stockfish, as fontes e o Mixamo. Dependência nova sem crédito em `creditos.ts` faz o
  build falhar: acrescente a linha lá (o pacote, a licença e pra que serve).
- O aceite: criar a conta manda a versão (`termos`, no `POST /contas`) e o servidor guarda `usuarios.termos_versao` e
  `termos_aceitos_em` (migração 0030). `/perfil` devolve `termos`; a conferência da visita o anota (`conta/termos.ts`),
  e a tela inicial mostra o aviso (`data-aviso-termos`, com `data-ler-termos` e `data-aceitar-termos`) quando a versão
  aceita não é a de agora; o Aceito chama `POST /termos/aceitar`. As contas de antes (NULL) veem o aviso uma vez; o
  servidor antigo, que não manda o campo, não mostra nada. Mudou algo importante nos termos ou na privacidade: troque a
  data nos textos e a `VERSAO_DOS_TERMOS` (o servidor só aceita datas que já chegaram).
- O pacote pro registro do programa no INPI: `node scripts/registro/resumo-do-codigo.mjs [pasta]` (sem mudanças
  pendentes) grava o `git archive` do commit (sem `public/motor`, que é de terceiros) e o `resumo.txt` com o SHA-512 e
  a ficha; sai igual toda vez do mesmo commit. A pasta padrão é `../registro-do-codigo`, fora do repositório.
- Conferido fora do navegador: as páginas no happy-dom nos três idiomas, o aceite (a conta nova sem aviso, a de antes
  com aviso, o Aceito, o servidor antigo) e o gerador de licenças. `testar-servidor` confere as rotas e
  `testar-passeio-e-configuracoes`, as abas e os links do criar a conta. Na tela, ainda não.

## Erros, backup e testes no GitHub

- Registro de erros (`app/registroDeErros.ts`, `POST /erros`, tabela `erros`): mensagem, onde, versão (o nome do
  index-XXXX.js) e o navegador resumido; sem nome, ID ou IP. Repetidos somam em `vezes`, apagados em 30 dias. Ler com
  `npx wrangler d1 execute xadrez-caotico --remote --command "SELECT vezes, mensagem, onde, versao, navegador FROM erros ORDER BY visto_em DESC LIMIT 20"`.
- Backup: `scripts/backup-do-banco.ps1`, agendado no Windows ("Xadrez Caotico - backup do banco", domingo 20h, ou ao
  ligar se perdeu a hora), exporta o banco de produção para a pasta XYZ da conta do Windows e guarda as 9 últimas
  cópias. Leva uns 7 minutos neste notebook.
- `.github/workflows/testes.yml` roda lint, build, o teste do servidor e parte dos de tela a cada envio: a blitz, o
  registro de erros, o passeio, o adversário automático e o golpe que pesa. O `testar-online` e o `testar-armas` (e os
  outros) ficam fora: rodam só à mão, num computador com o simulador e o site no ar. Pra entrarem, o testes.yml precisa
  da linha deles, e mexer nele pede o token com a permissão `workflow`. O `deploy.yml` publica o servidor antes do site (desde 30/11; antes era à mão, pelo MCP da Cloudflare): o job
  `servidor` aplica as migrações novas do D1 (`wrangler d1 migrations apply --remote`) e roda o `wrangler deploy`, com
  os segredos do repositório `CLOUDFLARE_API_TOKEN` (token do login de desenvolvimento, limitado à conta de origem do
  servidor: Workers Scripts e D1, Edit) e `CLOUDFLARE_ACCOUNT_ID`, com o Node 22 (o wrangler 4 pede). Só age quando `worker/`,
  `src/catalogos` ou `src/jogo` mudaram desde a última publicação que deu certo (o passo "O servidor mudou?", pela API
  do GitHub; antes comparava só com o envio anterior, e um envio que só consertava testes deixou o servidor pra trás em
  1/12), ou rodado à mão (Actions → Run
  workflow; o token do celular tem Actions: write e dispara pela API). Os segredos passam por "Limpa os segredos", que
  tira espaços e quebras de linha (o ID da conta chegou com uma quebra de linha no fim e o wrangler recusou). Se ele falhar, o site não sai (em
  30/11 as migrações deram "database could not be found", 7404: a conta do segredo ou o acesso do token não é a conta de
  origem); sem os segredos, ele só avisa e o site segue, e o servidor sai à mão pelo MCP (em 30/11 os segredos chegaram vazios
  ao job: o servidor saiu pelo MCP, com o código publicado remendado só com as mudanças, em vez do pacote inteiro). O `deploy.yml` chama
  o testes.yml sem os de tela (`com_tela: false`) antes de publicar: os de tela dependem de tempo e às vezes falham no GitHub
  sem o jogo ter problema, e com o servidor já publicado o site não pode ficar esperando. Mexer em `.github/workflows`
  pede token com permissão de workflow no push (o token deste celular não tem).

## Ferramentas (`scripts/ferramentas/`)

Para trabalhar do celular, onde não há gh, curl, navegador nem wrangler. Nenhuma guarda token: o do GitHub vem do
`git credential fill` na hora.

- `github.mjs`: `runs`, `jobs <execução>`, `log <tarefa>`, `acompanhar <sha>` (espera as execuções do commit
  terminarem; sai com erro se alguma falhou) e `artefatos <execução> [pasta]`.
- `empacotar-servidor.mjs [pasta]`: empacota `worker/src/index.ts` com o esbuild-wasm (instalado em
  `~/.cache/xadrez-ferramentas` na primeira vez) e grava o `index.js`, as partes em gzip + base64 de 6000 caracteres e
  o `manifesto.json` com os SHA-256. Reproduz byte a byte o pacote publicado (conferido em 30/11 com o commit
  f136782), então o SHA do que está na Cloudflare diz de qual versão ele é.
- `tracar-desenho.mjs entrada.png saida.json`: o contorno de um desenho preto e branco no formato de
  `src/tabuleiro/pecas/desenhos/` (os emblemas 3D).

## Limites do plano gratuito da Cloudflare

10 ms de CPU por pedido; 100 mil pedidos por dia; D1 com 5 milhões de leituras e 100 mil escritas por dia. Por
isso o hash de senha pesado roda no aparelho, a leitura é incremental (`desde`) e a contagem de registros é
por amostragem. Não colocar trabalho pesado no servidor.

## Testes

Ver README. Armadilhas:

- Sem placa de vídeo, o 3D trava a página. Os testes definem `window.__semDesenho` e usam `polling` em
  `waitForFunction`, porque a espera padrão depende dos quadros. Fotos só com um navegador por vez.
- Foto de efeito (ataque, animação curta) com o relógio de verdade sai atrasada: cada quadro sem GPU leva mais de um
  segundo e o efeito já acabou. `testes/fotos-armas.mjs` para o relógio da página (`clock` do Playwright), anda com
  `runFor` sem desenhar e desenha só o quadro da foto; `pauseAt` precisa de folga, porque o relógio falso se adianta
  ao carregar. Com o relógio parado a máquina tem de ser a fácil (`carregarTeste(pgn, cor, 'facil')`): a difícil mede
  o tempo de pensar por esse relógio. `__sonsTocados` registra o som quando ele é pedido, mesmo o agendado pra depois.
- Encerrar o `wrangler dev` pelo TaskStop deixa `workerd` vivo no Windows, servindo a versão velha. Conferir
  com `Get-NetTCPConnection -LocalPort 8787`.
- Depois de horas no ar, o `wrangler dev` fica lento (pedidos de 5 a 12 s) e os testes com conta falham por tempo
  (convite, sincronização). Antes de investigar uma falha dessas, conferir os tempos no log dele e reiniciar
  (parar também o `workerd`).
- O limite de 5 contas por hora vale no simulador também: `LIMITE_CONTAS` em `worker/.dev.vars` afrouxa.
- O notebook entra em suspensão (tampa, botão) mesmo com a bateria de testes rodando: o teste que estava no meio falha
  por tempo. Conferir os eventos de energia do Windows antes de investigar uma falha que demorou horas.
- Pra testar o fim no tempo contra a máquina, abrir a partida e ajustar o relógio na mesma chamada (`abrirComRelogio` em
  `testar-blitz`): a máquina começa a pensar ao abrir, e um ajuste em outra chamada podia chegar depois de ela jogar
  (com a página ocupada sincronizando a conta). A causa principal da falha de vez em quando da blitz, porém, era do jogo
  (28/11): o relógio só começava a contar no primeiro tique do mostrador na tela, e com a página ocupada a máquina jogava
  antes dele, sem gastar tempo. Agora `carregarPgn` já começa a contar (`andarRelogioDaPartida` ao abrir).
- O relógio da blitz corre pelo tempo de tela, e sem placa de vídeo a chegada dos modelos e a preparação dos programas
  (`aquecerEfeitos`) travam a página por segundos, em quadros de mais de 1 s que não contam. O `testar-blitz` espera a
  página sossegar (`paginaSossegada`: os modelos chegaram e nenhuma preparação marcada ou em andamento) antes de medir:
  em 13/12, com mais peças vestidas na tela inicial, a preparação caiu na espera de 1,6 s e o tempo contado ficou em
  0,2 a 1 s.
- O passeio da primeira vez não aparece pro navegador automático (`navigator.webdriver`), a não ser com
  `window.__comPasseio`: senão cobriria os botões de todos os testes. A pergunta do nível, do mesmo jeito, com
  `window.__comPerguntaDoNivel`.
- Os textos de tela têm maiúscula só no começo (11/12): os testes procuram "Novo jogo", "Continuar partida" e assim por
  diante.
- Entrar em tela cheia leva segundos sem GPU e o canvas fica 12 px menor nesse meio-tempo: medir em laço.
- O Playwright não clica num elemento com `aria-disabled="true"`: espera ele ficar habilitado até o tempo acabar. O
  botão trancado com o cadeado (que a pessoa toca e vê o aviso) é tocado com `click({ force: true })`.
- No GitHub, com duas páginas do jogo abertas, o processo da placa simulada (as linhas do SwiftShader) fica nos quatro
  núcleos mesmo sem nenhuma página desenhar (medido em 13/12, pelo /proc e contando os desenhos de cada canvas: nenhum).
  Recarregar uma dessas páginas esperava por ele de 1 a 3 minutos; fechar e abrir outra da mesma conta leva uns 10 s
  (`abrirDeNovo`, no `testar-adversario-automatico`). As medições ficaram no commit 3183a89, pra reusar.
- O build de produção não tem `__semDesenho`: no teste do aplicativo, uma tela 3D por vez e o iPhone simulado em 1x,
  senão passa do tempo.
- A câmera do teste de convites é a falsa do Chrome (`--use-file-for-fake-video-capture`), com um .y4m montado a partir
  do QR Code que o jogo desenhou. Dependência nova pede reiniciar o Vite antes dos testes, senão ele recarrega a página
  no meio ao descobrir a dependência.
- O celular perde o contexto gráfico com a aba em segundo plano. Tudo que é desenhado na placa (o reflexo do ambiente)
  precisa ser refeito em `webglcontextrestored`, e os canvas das texturas usam `willReadFrequently` (`DESENHO_NA_MEMORIA`)
  pra ficar na memória comum. Os renderizadores à parte (a Loja, a Personalização e a taça do resultado) usam
  `reflexoDoAmbiente` (`tabuleiro/cena/reflexoDoAmbiente.ts`), que refaz o reflexo e entrega às cenas registradas: sem isso
  eles voltavam com as cores erradas (bug visto pelo usuário, 1/12; também a estrela dos efeitos de anime e o fundo da
  cratera não estavam na memória comum). `testes/testar-volta-da-aba.mjs` simula a perda; a queda do processo gráfico inteiro não dá pra simular aqui.

## Peças

Todas usam o mesmo esqueleto Mixamo, construído por `scripts/blender/importar_animacoes_mixamo.py` (Blender 5.2
sem interface). Os .fbx e o .blend ficam só nesta máquina e não vão pro git.

- Clipes: Parado, Gesto1/2, Walk, Attack1..N, Mortal, MortalTombo. Materiais: Corpo/Detalhe/Coroa/Brilho.
- Sem arma, as peças lutam com socos e chutes feitos em código (ver Personalização). O cavalo é um cavaleiro
  com ossos de cavalo e clipes procedurais. A torre usa a marreta feita em código (`posarNoCabo`, IK de dois
  ossos depois do mixer). O machado vai numa mão só (pedido do usuário, 5/12): a direita, perto da ponta do cabo, com a
  arma do lado dela (`LADO_DO_MACHADO`, `lugarDaPose`); a mão esquerda fica com o clipe.
- A torre carrega a arma nas costas (pedido do usuário, 6/12): com marreta, machado ou maça, a arma fica atravessada,
  a ponta do cabo atrás do quadril direito e a cabeça acima do ombro esquerdo, deitada (`matrizNasCostasDaTorre`). As
  peças da arma saem de `pecas/armasDaTorre.ts` (`pedacosDaArmaDaTorre`), as mesmas da arma da mão (`criarMarreta`), pra
  a que sai das costas ser igual. `vestirPeca` põe a cópia das costas no osso do peito, na camada `nasCostas` (fora da
  junção das malhas), e guarda as malhas e o lugar em `userData.armaDaTorreNasCostas`. Com o chapéu de palha, ela fica
  mais afastada (`ARMA_LONGE_DAS_COSTAS`), por fora da aba. A vitrine também mostra a arma
  nas costas, e a promoção faz ela voar até lá (`pecasDoEquipamento`).
  - Na captura (`quadroDaMarretada`, em combate/marreta.ts): a mão direita vai ao cabo nas costas (até 260 ms), saca a
    arma por cima do ombro direito até acima da cabeça, com a esquerda pegando junto (até 700 ms), bate (980 ms), e a
    arma volta por cima da cabeça e do ombro pras costas (`VOLTA_MS`), e a mão larga (`LARGA_MS`). A arma da mão é outra
    malha: ela aparece e a das costas some na hora da troca (`armaNaMao`), com os sons `marreta:saca` e
    `marreta:guarda`. O lugar das costas sai da conta da pele do peito no quadro (`lugarNasCostas`).
  - A torre só anda pra casa depois de guardar a arma (`depoisDeGuardarAArma`): andar começa outra sequência da peça,
    e isso cortaria a volta no meio.
- As interações amigáveis sorteadas (dois aliados trocando um gesto a cada 6 a 13 s) esperam o lance acabar
  (`lancesEmAndamento`): o gesto começa outra sequência na peça (`novaSequenciaRPG`), e uma captura que esperava a
  senha dela perdia o golpe e travava o jogo. A luta sem arma só para se outro jogo entrar (`vigente`).
- O AnimationMixer só reescreve um osso quando o valor do clipe muda: rotações somadas acumulam de quadro em
  quadro, então salve e restaure a pose a cada quadro (`salvarOssosDoGolpe`).
- Regras do usuário: cada tipo de peça tem golpes próprios; golpe só na captura, sorteado; mortais precisam parecer
  mortais de verdade. A rendição com honra (o peão capturado por outro peão se curvava e tombava entre pétalas, 15%
  das vezes) saiu em 26/11, a pedido do usuário; os clipes `Reverencia` e `Sacrificio` continuam nos modelos, sem uso.
- As corridas são mais lentas (pedido do usuário, 12/12: proporcionais à execução das habilidades): `RITMO_DAS_CORRIDAS`
  (0,72, em `animacoes/ritmoDasCorridas.ts`, um módulo à parte porque gestos → lutaSemArma → movimento → gestos é um
  ciclo de importação) multiplica a velocidade e o ritmo do clipe da corrida em `deslocarRPG` (o galope do cavalo também;
  a caminhada não), na luta sem arma e no Coliseu. Os Martelos do Juízo correm nele.
- Os passos soam quando o pé encosta no chão (`ouvidoDosPes`: o pé tem de subir de verdade antes de pisar de novo); o
  cavalo, sem esses ossos, galopa pela distância. O saque da katana e o da espada têm sons diferentes, no instante em
  que a lâmina sai da bainha.
- A recusa (clique na própria peça fora da vez) e o gesto amigável mexem na peça inteira e devolvem ela ao descanso
  no fim. O descanso fica guardado na peça enquanto uma delas roda (`comecarAnimacaoDoCorpo`): a que começa no meio de
  outra parte dele, e um lance, golpe, queda ou comemoração devolve a peça antes (`voltarAoDescanso`). Antes, cliques
  seguidos deixavam a peça fora do centro da casa.

## A máquina

- O Mestre (pedido do usuário, 9/12: competir com quem é profissional) é o Stockfish 19 lite de uma linha só, em
  WebAssembly (`public/motor/`, GPL-3: a licença e de onde veio no LEIA-ME de lá), num Web Worker falando UCI
  (`jogo/mestre.ts`): a posição em FEN e 1,2 s pra pensar (na blitz, o que o relógio deixa). Carrega no começo da
  partida (`aquecerMestre`), uma busca por vez; sem resposta em 4 s além do pedido, o motor é descartado e abre de novo.
  Sem o motor (sem internet na primeira vez), joga como o difícil sem o livro. Não alimenta o aprendizado e não aceita
  empate na frente (folga 0).
- As outras três dificuldades, escolhidas no "Novo jogo" e gravadas na partida (`dificuldade`; as antigas valem como difícil). O
  difícil é a máquina de sempre: livro, o que aprendeu e busca de até 6 lances em 0,9 s. O intermediário usa o livro,
  pensa 3 lances e em 20% das vezes sorteia entre os 3 melhores. O fácil pensa 1 lance, não usa o livro e em 40% das
  vezes joga qualquer lance. Só o difícil alimenta o aprendizado: os descuidos dos outros a ensinariam a jogar mal.
- O aprendizado é de cada conta (ou do convidado no aparelho), não da máquina de todos: fica no banco da conta e vai pro
  servidor com o id dela, só pra seguir a pessoa noutro aparelho. Fora do livro, um lance jogado naquela posição em 3
  partidas ou mais é repetido se o saldo não é negativo (vitória 2, empate 1, derrota -2; `lerAprendizado`). O de saldo
  negativo não é repetido e a busca desconta 80 centésimos dele na raiz (`DESCONTO_DO_LANCE_QUE_PERDE`): com outro
  quase tão bom ela tenta o outro, mas ainda joga ele se for bem melhor (salvar a dama). Antes ela repetia o lance que
  perdeu, e quem a vencesse 3 vezes do mesmo jeito repetia a receita pra sempre (visto em 8/12).
- Na busca, o melhor lance da profundidade anterior vai primeiro, senão o tempo acabando no meio de uma profundidade
  descartava o que já tinha sido achado (perdia mate em um). E o mate vale -100000 pra quem tem a vez, sem o sinal da
  cor: com ele, a máquina de brancas fugia de dar mate.
- Empate: contra a máquina, ela aceita se não estiver na frente além de uma folga por dificuldade, olhando dois lances
  (`maquinaAceitaEmpate`); fica gravado como "Empate por acordo". Entre amigos, a sala é o árbitro: um pedido por vez e
  um por lance de cada um, jogar recusa o pedido, e aceito termina com `motivo: 'acordo'`.

## Blitz

- Contra a máquina, o "Novo jogo" tem o modo: normal (sem relógio) ou blitz, no ritmo 3+2 (o do Mundial da FIDE), 5+0
  ou 5+3, lembrados em `config.modo` e `config.ritmo`. A partida grava `relogio: { ritmo, w, b }` (o que resta a cada
  lado no último lance); sem ele não há relógio.
- `src/jogo/relogio.ts` (`RelogioDeXadrez`): corre o tempo de quem tem a vez; quem joga ganha o acréscimo, a partir do
  primeiro lance. Quem zera perde ("Você venceu (tempo)" / "A máquina venceu (tempo)"), a não ser que o outro lado não
  consiga dar mate por nenhuma sequência legal, nem com ajuda (FIDE 6.9, `semMaterialParaMate`): aí é empate.
- Adaptações iguais pros dois lados: o relógio para enquanto a peça anda e golpeia (`lancesEmAndamento`, como quem
  aperta o relógio ao soltar a peça), com o jogo escondido e fora da partida (no menu o tempo é gravado e volta no
  "Continuar"). A máquina com menos de 20 s não faz a pausa e pensa no máximo 1/30 do que resta.
- Quem desconta é o tabuleiro (`andarRelogioDaPartida`, também ao abrir a partida, pra já começar a contar, e antes de
  cada lance: se zerou, o lance não sai); o
  `RelogioDaPartida.tsx`, no canto de cima, chama a cada 0,1 s e só desenha quando o que aparece muda.
- O tempo de quem joga corre pelo tempo de tela, não pelo relógio do aparelho (bug visto pelo usuário, 8/12: numa
  blitz a tela travou e o relógio continuou contando; nenhum erro no registro). `tabuleiro/fluxo/vigiaDaTela.ts` soma os
  quadros desenhados de verdade (`tempoDeTela`): um quadro que levou mais de 1 s não conta, nem os do contexto gráfico
  perdido. O da máquina continua no relógio do aparelho, porque a busca dela trava a tela de propósito (é o tempo dela);
  por isso o `RelogioDeXadrez` guarda de quem é o instante de partida (`desde.vez`) e não mistura as duas medidas. A
  vigia olha a cada segundo, com a página à vista: imagem sem quadro há 3 s, placa de vídeo perdida há 3 s ou um lance
  sem terminar há 30 s (`LANCE_PRESO_MS`, contando só o tempo à vista) mostram o aviso "O jogo travou" com o
  Recarregar (`data-imagem-parada`, `acoes.recarregar`: grava o tempo e recarrega; a partida volta pelo Continuar), e
  cada caso vai uma vez pro registro de erros ("vigia da tela: …", com a dificuldade, o ritmo, o último lance, os lances
  andando, de quem é a vez e a qualidade). O navegador automático dos testes não tem a vigia (só com
  `window.__comVigiaDaTela`): sem placa de vídeo e com o relógio parado nas fotos, o aviso cobriria a tela. O fim de
  cada lance (`terminar`, em lanceAnimado) vale uma vez só.
- Entre pessoas (partida amistosa com ritmo, revanche no mesmo ritmo, e o adversário automático), o relógio mora na
  sala (`worker/src/sala.ts`): cada lance desconta o tempo de quem jogou e soma o acréscimo; um alarme do Durable Object
  acorda a sala quando o tempo de quem tem a vez acaba. O primeiro lance de cada um não gasta tempo, mas tem de sair em
  1 minuto. O servidor manda `relogio: { restante, desde, agora }` com cada lance e o aparelho soma o que passou desde
  que chegou (`mostradorDaSala`), sem depender do relógio do aparelho. `ACELERAR_RELOGIO` em `worker/.dev.vars` (só no
  simulador) faz o relógio andar 30 vezes mais depressa nos testes.
- A máquina veste peças sorteadas (pedido do usuário, 26/11): cada partida nova contra ela sorteia, pra cada tipo de
  peça, a armadura parte por parte, a montaria do cavalo, a arma e a habilidade especial, entre todas as opções do
  catálogo (`conta/vestimentaDaMaquina.ts`); a habilidade que pede arma leva a arma junto. O sorteio fica gravado na
  partida (`vestimentaDaMaquina`, em `xadrezRepo.ts`): continuando a partida, a máquina veste o mesmo. Vai em
  `vestimenta.adversario` (só com partida aberta e sem sala), então as capturas da máquina usam a habilidade sorteada.
  As partidas de antes e as de teste (`carregarTeste`) ficam sem nada.
- Adversário automático (`POST/GET /fila`, tabela `fila`): a busca online, na escolha do novo jogo (ver "A busca online
  e o rating"). Só blitz. O aparelho pergunta a cada 2,5 s (`dados/procuraOnline.ts`); o
  par é reservado numa transação só (os dois lugares juntos) e a sala nasce antes de a fila mostrar o código. Quem
  bloqueou (ou foi bloqueado) não se encontra (tabela `bloqueios`); bloquear também desfaz a amizade e faz os convites
  responderem como se a pessoa não existisse. Denúncias (`POST /salas/:codigo/denunciar`, tabela `denuncias`, uma por
  pessoa em cada sala) se leem pelo wrangler. O id de ninguém sai do servidor: bloquear e denunciar vão pela sala.

## A busca online e o rating

Pedido do usuário, 13/12: deixar pronto pra quando a busca de adversário online abrir. A partida contra alguém
aleatório tem dois modos, a ranqueada (vale rating, como um ranking) e a clássica (não vale); um rating só por enquanto,
pra todos os ritmos.

- A escolha do novo jogo (`EscolhaDoNovoJogo.tsx`) começa por "Adversário": Máquina, Ranqueada e Clássica
  (`data-adversario-opcao`, lembrado em `config.adversario`). As duas online aparecem pra todos, trancadas com o cadeado
  (`data-trancada`, `aria-disabled`, "Em breve"): tocar só mostra o aviso (`data-aviso-do-cadeado`) e a máquina continua
  escolhida. Abrem com `?avancado=1` no endereço (`modoAvancado`, em `app/modoAvancado.ts`), que é o que os testes
  usam; pra abrir a todos, ela devolve true. Antes (26/11), a busca ficava escondida na aba Amigos, e saiu de lá.
- Online, a escolha mostra só o ritmo da blitz (`data-ritmo-automatico`, o mesmo `config.ritmo` da blitz contra a
  máquina), a explicação do modo e, na ranqueada, o meu rating (`data-meu-rating`, do `/perfil`); as cores são
  sorteadas. O botão vira "Procurar adversário" (`data-procurar`, precisa da conta), e a procura fica no lugar dele com o
  Parar (`data-procurando`) até achar: a escolha fecha e a partida abre (`abrirSala`). Sair da escolha tira da fila.
- O rating (`src/jogo/rating.ts`, que o servidor também importa) é o Elo da FIDE: todo mundo começa em 1200, nunca
  desce de 100, K 40 nas 30 primeiras ranqueadas, depois 20, e 10 a partir de 2400. Nas 10 primeiras aparece como
  provisório ("1200?", `ratingNaTela`).
- A fila separa os modos (`fila.ranqueada`, migração 0024; sem o campo, o site antigo, é clássica). A ranqueada junta o
  rating mais perto dentro de uma faixa que alarga com a espera de quem pergunta: 150, mais 100 a cada 10 s, e qualquer
  um depois de 60 s (`faixaDoRating`). A sala guarda o rating de cada um no começo (`ratings`, também em `salas`).
- A sala conta o rating no fim (`contarORating`, em sala.ts), com o rating de agora do banco, e grava a partida e os
  dois ratings no mesmo lote. Não conta (o fim diz por quê, `rating.porque`): com menos de 2 lances, a partida
  abandonada (`poucos-lances`), e a 4ª ranqueada da mesma dupla em 24 h (`mesma-dupla`, contra duas contas da mesma
  pessoa inflando uma delas). A clássica, a amistosa e a máquina não mexem no rating.
- Na partida: o rating ao lado do meu nome na placa (`data-meu-rating-na-partida`) e do nome do outro no "Contra"
  (`data-rating-do-adversario`); no fim, de quanto a quanto (verde se subiu, vermelho se desceu) ou por que não contou
  (`data-rating-no-fim`). O Perfil e o perfil do amigo mostram o rating depois da primeira ranqueada que contou
  (`RatingDoJogador`), e o histórico diz "Ranqueada +20" (`/salas` traz `ranqueada` e `minhaVariacao`).
- Testes: `testar-servidor` confere os modos separados, o ±20 entre dois de 1200, a abandonada e o rating no perfil e
  na lista; `testar-adversario-automatico`, o cadeado, os modos na tela, o rating na partida e a que não contou (lá o
  primeiro lance tem só 2 s, no relógio acelerado). A fila e a conta também foram conferidas fora do navegador, com o
  D1 no SQLite do node: a faixa, o mais perto, o limite da dupla e o 1800 que perde pro 1200 (−39).

## O nível contra a máquina

Pedido do usuário, 13/12 (a pergunta foi se valia uma pontuação própria contra a máquina; a resposta, sim, separada do
rating). Fica em `src/jogo/nivelContraMaquina.ts`.

- É a conta do rating (`variacaoDoRating`, com o mesmo K), com cada dificuldade como um adversário de força fixa
  (`FORCA_DA_MAQUINA`). Todo mundo começa em 800 (`NIVEL_INICIAL`), entre o Fácil e o Intermediário.
- É do aparelho: refeito a cada vez das partidas contra a máquina salvas (as da conta vão pra nuvem e voltam, então
  acompanha a conta), da mais antiga pra mais nova, sem nada guardado à parte. Mudar uma força refaz o nível de todo
  mundo. Não vai pro servidor nem pra ranking: a partida roda no aparelho, e o servidor só vê a posição final.
- Contam as partidas terminadas com um lance de cada lado pelo menos. Não contam:
  - as em andamento;
  - as que usaram a Dica ou o Desfazer (`usouAjuda`, marcado na hora, em `darDica` e `desfazer`; as de antes da marca
    contam como estão).

  A desistência é derrota, e as de antes da escolha da dificuldade valem como contra o Difícil.
- Onde aparece:
  - no Perfil (`NivelDoJogador`, `data-nivel-do-perfil`), só o meu, com quantas partidas contaram, a sugestão e a
    explicação;
  - na escolha do novo jogo, em cima das dificuldades (`data-nivel-contra-maquina`), com a sugerida marcada no cartão
    (`data-sugerida`): a mais forte em que a chance passa de 30%, depois de 5 partidas (`dificuldadeSugerida`);
  - na taça, de quanto a quanto (`data-nivel-no-fim`, com a variação), ou que não contou por causa da ajuda.

  Fica provisório ("1012?") nas 10 primeiras, como o rating. Os PGNs são contados sem montar o tabuleiro
  (`lancesNoPgn`; a partida que começa com as pretas tem o "1. ...").
- `testar-blitz` confere a taça: a derrota no tempo depois de "1. e4 e5" baixa o nível, e a vitória com um lance só não
  aparece. A conta (a ordem, a ajuda, a abandonada, a repetida, a taça e a sugestão) foi conferida fora do navegador.

## O golpe que pesa

A sensação de cada captura acompanha o peso dela: o valor da peça capturada e o peso da arma (`pesoDoGolpe`, de 0 a 1,
em `src/tabuleiro/sensacao/golpeQuePesa.ts`).

- **Congelamento no impacto (hitstop):** `sentirImpacto` congela por 40 a 130 ms os clipes das peças, a luta sem arma, a
  marreta e o puxão. Eles marcam o tempo em `agoraDoJogo()` (`sensacao/relogioDoJogo.ts`), que não anda congelado. A
  queda da vítima espera o congelamento (`depoisDoCongelamento`).
- **Tremor e vozes:** o tremor do tabuleiro e as vozes (o grunhido `voz:<peça>` e o gemido `dor:<peça>`, sintetizados
  em `sons.ts`) também saem de `sentirImpacto`. A marreta, o machado, a maça e o puxão têm o tremor deles.
- **Câmera, borda e ambiente:** `SensacaoDaPartida` (no ChessBoard3D) cuida disso:
  - a câmera chega perto da luta e volta (`vistaDaCamera.aproximarDaLuta`/`voltarDaLuta`); se a pessoa mexer, ela
    manda;
  - a borda escurece (`Vinheta.tsx`);
  - o mar e a música abaixam (`abafarAmbiente`);
  - nas trocas seguidas, cada captura soa um semitom acima (`andamento.capturasSeguidas`, `definirTomDosGolpes`).
- **Xeque no rei de quem joga:** a borda pulsa em vermelho, o ambiente abaixa e a câmera encosta no rei
  (`encostarNoRei`).
- **Blitz:** abaixo de 20 s, o coração bate (`RelogioDaPartida`); nos últimos 10 s, o tique sobe de tom.
- **Antecipação, continuação e inércia:** antes do golpe de perto, a peça recua um palmo e volta (`antecipar`); depois,
  dá um passo para trás (`continuarDoGolpe`). Andando, o tronco inclina e os braços ficam para trás, e ao parar o corpo
  passa do ponto e volta (`sensacao/inercia.ts`, uma mola). É a última pose do quadro, então é a primeira a ser
  desfeita: as poses saem na ordem contrária à que entraram. Toda mola anda em passos curtos (`andarMola`, em
  `sensacao/mola.ts`, de 1/120 s): num passo só por quadro ela ficava instável com o quadro longo, e no celular fraco
  com a qualidade alta (7 quadros por segundo ou menos) a peça que andou ficava se inclinando pra frente e pra trás sem
  parar, cada vez mais (bug visto pelo usuário, 9/12). A cabeça da vítima no Oito Encadeado usa a mesma conta (ali
  desandava já abaixo de 11 quadros por segundo). Mola nova: `andarMola`, nunca a conta de um passo por quadro.
- **Menos movimento** (Configurações, ou o sistema com movimento reduzido): sem câmera, sem tremor forte, sem borda
  pulsando, sem antecipação e sem inércia. O congelamento e as vozes ficam.
- **O que não foi feito:** o desfoque de fundo (precisaria de pós-processamento, pesado no celular).

## Promoção

- A peça nova nasce sem os equipamentos: `sincronizarPecas(false, casa)` monta só ela vestida `porParte` (cada
  equipamento numa malha própria, com `userData.parte`; nas outras peças não, por causa do desenho no celular), e
  `encaixarEquipamentos` (`tabuleiro/animacoes/promocao.ts`) faz cada um surgir em volta, voar até o osso em que se
  prende (`pecasDoEquipamento`, um pedaço por lado nos pares) e aparecer na peça ao chegar (som `encaixe`). O cajado de
  sempre, que vem no modelo, sai da mão já no clarão (`esconderPartes` com o tipo) e volta quando a cópia chegar
  (`cajadoQueVoa`): escondido só no começo do voo, ele aparecia na descida.
- Pedido do usuário: a peça só fica completa no fim, quando o último equipamento se encaixa. Por isso, quando a luz
  começa, o que o peão veste (as malhas `vestimenta:*` e a katana) acende e some nela (`desfazerEquipamentos`, com
  cópias dos materiais), e ele sobe sem nada.
- No cavalo, o peão continua peão (`peaoCavaleiro`, sem a katana) e recebe o equipamento do cavaleiro; o cavalo da
  casa chega sem ninguém (`esconderCavaleiro`) a galope, de fora do tabuleiro, numa curva até a casa, recebe a
  montaria e o peão monta (`montarNoCavalo`): pé no estribo e mãos na sela, impulso, a perna direita passa por cima da
  garupa, senta. Os pontos saem dos ossos do cavaleiro escondido; no fim ele volta e o peão sai, e o cavalo vira pro
  inimigo. A pose vai por cima do clipe com `animacoes/posturas.ts`, como a luta sem arma.
- O foco da ascensão (pedido do usuário): a câmera fecha na peça (`vista.focarNaPeca`, 95% do caminho e 40% da distância,
  na altura do corpo), a borda escurece e o ambiente abaixa (`sensacao.focarNaAscensao`). No clarão, a peça nova vira de
  frente pra câmera (`virarSuave` até `rumoDaCamera`), com linhas de foco e faísca, e recebe os equipamentos olhando pra
  quem joga, cada encaixe com uma faísca. No fim, a pose (`ascensao:pose`, brilho e linhas de foco), o foco solto e a
  peça volta a olhar pro rumo dela. No cavalo, a pose vem antes de o cavalo chegar. Fotos:
  `SO=ascensao node testes/fotos-armas.mjs`.

## Câmera

- A luta é vista sempre de uma altura boa (pedido do usuário, 1/12: de certos ângulos as habilidades ficavam
  deformadas): a câmera escolhe entre 20° e 46° acima do tabuleiro (`ALTURAS_DA_LUTA`, preferindo 30°), e a altura
  em que estava, quando quem ataca ainda vai andar até a vítima, é trazida pra essa faixa (`phiDaLuta`). As peças no
  caminho pesam menos na escolha (esmaecem de todo jeito); antes elas empurravam a câmera pro alto, olhando de cima.

- O enquadramento da luta (pedido do usuário: o golpe inteiro tem de aparecer sem a pessoa mexer na câmera). Antes a
  câmera só chegava um pouco mais perto do mesmo lado, e a habilidade ficava atrás de outras peças ou fora da tela.
  Agora o lance passa a área do golpe (`areaDaLuta`, em `sensacao/golpeQuePesa.ts`):
  - as duas peças do chão ao alto, com quem bate de perto já parado na frente da vítima;
  - onde a vítima cai, quando o golpe a joga;
  - o alto da hélice, no Puxão.

  `vista.enquadrarLuta` testa pontos de vista em volta (de lado pra linha da luta, girando 0,35 e 0,7 rad pros dois
  lados, de 30 a 66 graus de altura) e fica com o que olha mais de lado (uma peça não tampa a outra), com menos peças no
  caminho e girando menos a câmera, na menor distância em que todos os pontos cabem no miolo da tela (`FOLGA_DA_LUTA`),
  nunca mais perto que `DISTANCIA_MINIMA_DA_LUTA` (5,2): de perto demais o golpe ficava cortado e sem o tabuleiro em volta
  (pedido do usuário). As peças que
  ainda ficam no caminho esmaecem até a luta acabar (`cena/esmaecer.ts`, cópias dos materiais). Vale ver só as duas
  peças. A volta devolve o giro, a altura e o zoom de antes. Fotos da vista de jogo de sempre:
  `SO=enquadra-puxao,enquadra-retalho,enquadra-torre,enquadra-bispo node testes/fotos-armas.mjs` (`camera: null`).
- A câmera chega junto com quem ataca (pedido do usuário). Quem vai até a vítima sai de longe: a câmera escolhe o ponto
  de vista contando o lugar de onde a peça sai, começa mostrando o caminho todo e vai fechando no golpe conforme ela
  chega perto (`comeco` em `areaDaLuta`, com o quanto do caminho já andou; `acompanhar` na aproximação). Parada a
  peça, o enquadramento é o do golpe. O cavalo de lança para mais longe (`parada`), e na Expansão a área inclui a
  barreira em volta da rainha e o começo do voo pra fora do tabuleiro (`praFora`).
- Sem zoom antes do acompanhamento (bug visto pelo usuário, 25/11): o ponto de vista do caminho inteiro era calculado a
  partir da distância mínima da luta, então a câmera dava um zoom de uma vez e só depois acompanhava, e ficava parada no
  zoom enquanto a peça ainda guardava a katana ou virava. Agora, com quem ataca longe, ela só gira pro lado e centra o
  caminho, sem chegar mais perto do que estava; toda a aproximação vem do andar da peça (`progresso`). De novo em 27/11
  (visto pelo usuário): a troca do centro pro lugar da luta e a descida pra altura da luta faziam a vítima crescer uns 16%
  na tela com quem ataca ainda parado. Agora a câmera fica pelo menos tão longe da luta quanto estava e na altura de
  agora; a altura também muda só com o andar.
- O voo da vítima (pedido do usuário): a câmera abre conforme a peça arremessada se afasta, a mesma mecânica da chegada,
  ao contrário (`vista.acompanharVoo`). `nocautear` devolve o voo (onde cai, se sai do tabuleiro, o quanto já foi) e
  todo golpe que derruba passa por `sensacao.acompanharVoo`. Saindo do tabuleiro (a Expansão), a câmera chega à vista
  de antes da luta quando a vítima passa da beira; caindo no tabuleiro, abre pelo menos até a metade da volta à distância de antes (27/11: só abria se a queda não
  coubesse, e quase sempre cabia, então a câmera ficava parada no golpe).
- A tela inicial e a partida nova olham sempre pro meio do tabuleiro (`CENTRO` em `vistaDaCamera.ts`): o giro da câmera
  leva o centro de volta. Antes o centro ficava preso perto da última luta quando a pessoa encostava na câmera no meio
  da aproximação (no celular, todo toque conta), e o tabuleiro aparecia torto até na tela inicial (bug visto pelo
  usuário). Pegando a câmera no meio da luta, o centro desliza de volta (`recentrar`) sem mexer no giro nem no zoom.
  `testar-golpe-que-pesa` confere os dois.

## Tela de partida

- Não há tela normal: o jogo ocupa sempre a página inteira. A tela cheia do navegador não é mais pedida: o Chrome do
  celular mostra embaixo, cada vez que ela entra, "Para sair da tela cheia, arraste…", e nenhuma página tira esse
  aviso; o usuário pediu a parte de baixo limpa. Instalado, o jogo abre sem barras (`display: fullscreen` no manifest;
  no iPhone vale como `standalone`). A situação da partida, o convite esperando o amigo, o pedido de empate e a revanche
  ficam embaixo; o menu no canto de cima. Não há botão de som na partida (fica nas Configurações).
- A escolha do novo jogo (`EscolhaDoNovoJogo.tsx`, redesenhada a pedido do usuário, 12/12) segue as cores do jogo, como
  a pergunta do nível: o cartão escuro com a borda e o fio dourados. A dificuldade em quatro cartões, cada um com a força
  em tracinhos e o prêmio da vitória (a óticoin e o `PREMIO_DA_VITORIA`, `data-premio`); o modo num seletor de duas
  metades (o infinito e o raio) e os ritmos embaixo; a cor em dois cartões com o peão de marfim e o de ébano ("Você
  começa", "Você responde"). Cada escolha tem a explicação numa caixa embaixo (o prêmio também). O nome acessível dos
  botões continua sendo só o nome ("Fácil", "Brancas", pelo `aria-label`), que os testes procuram; o
  `testar-dificuldade` lê os nomes pelo `aria-label` e confere os prêmios.
- O fim da partida aparece no centro (`ResultadoDaPartida.tsx`): na vitória, uma taça 3D com renderizador próprio, na
  resolução da tela e transparente, pra não depender da qualidade do tabuleiro.
- A aba de lances (`PainelDeLances.tsx`) é uma lingueta na borda direita, com uma coluna pra cada lado.
  Quem joga a arrasta pra onde achar melhor (pedido do usuário, 2/1/2027): pela lingueta ou pelo alto da lista aberta
  (com o `data-mover-lances`, que também move pelas setas do teclado; o Home a devolve pra borda direita). Um toque
  parado abre e fecha; o dedo andando mais de 6 px arrasta. A menos de 24 px de uma borda, ela gruda nela
  (`data-lugar-dos-lances`: `direita`, `esquerda` ou `solta`), e a lista abre do lado com mais espaço, no meio da altura
  da lingueta, sem sair da caixa do tabuleiro. O lugar (o meio da lingueta, em frações da caixa) fica no aparelho
  (`xadrezCaotico:lugarDoRegistro`) e vale na partida, no replay e na outra orientação da tela. Conferido no happy-dom,
  com o painel de verdade e as medidas postas à mão (o toque, o arrasto, o clique depois do arrasto, grudar na borda, o
  alto da lista, a beira da caixa, o teclado e o lugar guardado). Na tela, ainda não.
  Cada lance aparece como a pessoa lê (`lanceEmPartes` e `LanceNaTela`; pedido do usuário, 4/12: "sinais e letras a
  mais"): o desenho da peça que andou, o peão também (pedido do usuário, 13/12), e a casa aonde ela foi. Saem os sinais
  da notação (x, +, #, =) e as letras que só desempatam (a coluna do peão que captura, a coluna ou a fila de onde a peça
  sai): `Nxf3+` vira cavalo f3, `exd5` vira peão d5, `Nbd2` vira cavalo d2. O roque é o rei indo pra casa dele (g1,
  c8); a promoção, o peão, a casa e a peça nova. A captura sublinha a casa, e o lance completo do chess.js fica na dica
  (`title`). O "melhor era" da análise do replay usa o mesmo (`MelhorLance`, em ControlesDoReplay).
- O desenho das peças (`IconeDaPeca.tsx`, `data-peca`) é feito aqui, em SVG de 24×24, não com os símbolos ♔♘ do
  Unicode, que cada aparelho desenha do jeito da fonte dele (o peão virava emoji em muitos celulares). A peça da cor de
  quem jogou: a branca clara com o contorno escuro, a preta escura com o contorno dourado, as duas legíveis no fundo do
  painel e no dourado do último lance. O nome da peça vai pro leitor de tela (`personalizacao.peca.<tipo>`).

## Qualidade

- A média é o padrão; no aparelho fraco (`navigator.deviceMemory` até 4, o celular de 4 GB), a baixa. A configuração
  inteira é gravada na primeira vez, então a alta de antes estava gravada até em quem nunca escolheu: a qualidade
  gravada só vale com `qualidadeEscolhida`, marcado quando a pessoa escolhe.
- Baixa: até 1,35 vez a tela no celular e a própria tela no computador (teto de 1,3 milhão de pixels), sem sombras, sem
  antisserrilhado, filtro de textura 4 (`filtroLeve`) e no máximo 30 quadros por segundo. Antes era 0,8 × até 1,25: no
  celular de tela densa a imagem era esticada 2 a 3 vezes e ficava embaçada (visto pelo usuário, 25/11). A resolução é
  dinâmica (`medirQuadro` no ChessBoard3D): abaixo de ~24 quadros por segundo desce 10% (até 70%) e, com folga por 3
  janelas seguidas, sobe. Mexe só no `setPixelRatio`, nunca no `onResize` da vista, que reenquadra a câmera. Média: até
  1,6 vez a tela, nunca abaixo dela, sombras de 1024 e no máximo 60 quadros por segundo. Alta: no mínimo Full HD,
  sombras de 2048 e também 60. O antisserrilhado e o filtro de textura só mudam ao abrir o jogo de novo.
- A Loja, a vitrine e a taça seguem a qualidade gravada (`desenhoDosPaineis`). Os testes forçam a baixa, e por isso
  gravam `qualidadeEscolhida: true` junto.
- A Loja e a Personalização desenham pelo `ritmoDoPainel`: nada escondidas (a Loja fica montada durante a prévia) e no
  máximo 60 por segundo (30 na baixa). Enquanto um painel desenha (`painelDesenhando`), o tabuleiro de fundo vai a 20
  quadros por segundo e a resolução dinâmica não mede.
- O ritmo dos quadros (pedido do usuário, 14/12: o celular, mesmo potente, esquentava jogando). Antes, a média e a alta
  desenhavam a cada atualização da tela, 120 vezes por segundo numa tela de 120 Hz, o tempo todo, e a qualidade
  automática nunca pegava o aparelho forte. Agora (`tetoDoQuadro`, no ChessBoard3D):
  - com algo se mexendo (um lance, uma luta, a promoção, a câmera em transição, `vista.emTransicao`) ou o dedo na tela
    (fora da tela inicial, onde o toque é nos botões), o teto da qualidade, 60 (30 na baixa), e mais 2 s depois, pra a
    câmera frear e o realce da escolha;
  - parado (esperando o lance, as peças só respirando) e na tela inicial, 30;
  - com a Loja ou a Personalização desenhando por cima, 20; com um painel do menu cobrindo a tela do celular, 10
    (`marcarPainelAberto`, avisado pelo menu, e `painelCobreATela`: abaixo de 640 de largura).

  O teto é por hora marcada (`app/ritmoDosQuadros.ts`): pular o quadro "se ainda não passou 1/teto" só acerta nas telas
  múltiplas do teto (numa de 90 Hz, o 60 virava 45). Conferido fora do navegador, em telas de 60, 90, 120 e 144 Hz
  simuladas com oscilação: a média fica no teto, a subida vale no quadro seguinte e a página travada não dá rajada.
  Abaixo de 30, a resolução dinâmica e a qualidade automática não medem.
- O renderizador do tabuleiro pede a placa de vídeo padrão (`powerPreference: 'default'`): com `high-performance`, o
  notebook de duas placas ligava a dedicada, que esquenta e gasta mais.
- O jogo leve sem perder o visual (pedido do usuário, 4/12). Medido fora do navegador: animar as 32 peças custa ~0,6 ms
  por quadro no celular (não é o gargalo); o que pesa no aparelho fraco é o número de desenhos por quadro.
  - Menos desenhos: na peça do tabuleiro, as malhas do mesmo material e do mesmo esqueleto viram uma
    (`pecas/juntarMalhas.ts`, depois de vestir em `montarPeca`): as do modelo (o corpo, os detalhes) e as dos
    equipamentos, 4 por peça. A cópia do modelo dá a cada malha um esqueleto próprio com os mesmos ossos: compara os
    ossos e as poses de ligação, não o objeto. Ficam de fora a arma na mão e na bainha (que acendem e apagam), a katana
    do modelo e a peça da promoção (`porParte`). A junta que tem o corpo guarda a marca `Corpo`. As 32 peças vestidas
    foram de 240 pra 162 desenhos, com a mesma imagem (2 pixels diferentes em 108 mil). As 64 casas viraram 2 malhas
    (claras e escuras): o pedaço da textura de cada uma (o deslocamento e o giro do veio, que iam num material por
    casa) fica gravado nas coordenadas de textura, com a mesma conta da textura (`setUvTransform`). As casas continuam
    no tabuleiro, invisíveis, pro clique (o raio acerta o que não aparece).
  - Vestir as peças rápido (pedido do usuário, 11/12: carregar os equipamentos mais rápido no celular). O site já fica
    todo no aparelho (o service worker), e o que pesava era o processador: montar as 32 peças levava ~3,1 s no celular
    (medido nele, fora do navegador), quase tudo em `vestirPeca`. Agora ~0,3 s, com a geometria idêntica (conferida em
    630 montagens: cada peça, cor, opção e tudo vestido, juntas, parte por parte e revestidas). O que mudou:
    - o osso de cada parte é achado uma vez (`indicesDosOssos`), e não procurado pelo nome em todos os ossos a cada
      vértice;
    - as formas básicas (`caixa`, `cilindro`, `esfera`, `cone`) são feitas uma vez por medida e cada peça leva uma cópia
      (`forma`);
    - a cópia de geometria é `new THREE.BufferGeometry().copy(...)`, nunca o `clone` de uma forma do three.js (o da caixa
      arredondada monta uma caixa padrão inteira antes de copiar por cima);
    - ao juntar as malhas (`prepararGeometria`), os atributos simples e o índice vão de uma vez, em arrays tipados.
  - O perfil pedido duas vezes juntas ao abrir o jogo (o que as peças vestem e o título) vira um pedido só
    (`lerMeuPerfil` divide o pedido a caminho), pra aliviar o servidor.
  - Os efeitos prontos antes da primeira luta (`cena/aquecerEfeitos.ts`): a primeira vez de cada combinação de objeto e
    material faz a placa de vídeo montar um programa, e no celular fraco a tela travava (a primeira habilidade, o
    esmaecer da primeira luta). Com o jogo parado, depois de as peças chegarem, monta-se um objeto de cada combinação
    que os efeitos usam (28, levantadas rodando todas as habilidades e armas fora do navegador) e o `compileAsync` prepara
    os programas, com as luzes, a névoa e o reflexo da cena; e de novo com uma luz a mais apagada, porque o cristal da
    rainha e a cerimônia da promoção acendem uma (o número de luzes muda o programa de todo material iluminado). Os
    materiais da preparação ficam guardados: o three.js apaga o programa que ninguém usa. Efeito novo com material
    diferente: incluir na lista. O `testar-golpe-que-pesa` (com o desenho ligado) confere que a primeira luta com
    habilidade não monta programa novo.
  - A espera dos programas tem limite (26/12: no CI, desde a Palma, uma em duas vezes a preparação não terminava, e
    quando termina leva 3 s). O `compileAsync` do three.js espera pra sempre o programa que nunca diz que ficou pronto
    (com a placa perdida no meio, ele responde nulo pra sempre), e a preparação ficava em andamento, segurando a tela de
    carregamento até os 25 s. No lugar dele, `prepararProgramas` faz a mesma espera com 20 s por etapa
    (`LIMITE_DA_ESPERA`), sai com a placa perdida (prepara de novo quando ela volta) e manda pro registro de erros o
    erro e a espera que passou do limite, com os materiais que faltaram (o de sombreador próprio, pelo tamanho dele).
    `__xadrez.aquecimento()` diz a etapa (`etapa`) e o que faltou (`demora`): o `testar-golpe-que-pesa` mostra os dois
    quando a preparação demora. A causa no CI ainda não foi vista: o próximo log diz a etapa.
  - Sombra de contato (`cena/sombraDeContato.ts`): sem a sombra de verdade (a leve), uma mancha suave sob cada peça,
    todas num desenho só, que encolhe com a peça no ar e some com ela afundando; o cavalo tem a mancha comprida. Com a
    sombra de verdade, ela é refeita a cada dois quadros quando o jogo está folgado (abaixo de ~40 por segundo, a cada
    quadro, senão ficaria atrás da peça que anda).
  - Efeitos mais leves (`sensacao/densidade.ts`): na leve, os de muitas partículas soltas (os pedaços do corte, a poeira
    e as lascas da marretada, as faíscas, o tornado, o vento da Expansão, os grãos e os fragmentos da Prisão, os riscos
    da Presença) saem com cerca de metade delas (`naDensidade`, com um mínimo por efeito).
  - Qualidade automática (`configXadrez.ts`): quem nunca escolheu a qualidade e não segura ~24 quadros por segundo na
    média por 3 janelas seguidas (depois dos primeiros 12 s) passa sozinho pra leve (`passarParaLeveAutomaticamente`);
    o aparelho lembra (`xadrez:leveAutomatico`), e as Configurações dizem que o jogo escolheu. Escolher à mão vale mais
    e a troca automática não conta como escolha.
- O celular de 4 GB na média (pedido do usuário, 26/12: "a jogabilidade em um jogo de qualidade média num celular
  Samsung A32 trava muito"; o A32 tem a placa de vídeo Mali-G52 de 2 núcleos). A média desenhava 1,6 vez a tela (quase
  um milhão de pixels no A32), a 60 por segundo, com a sombra VSM de 1024 refeita a cada quadro (apertado, o jogo a
  refazia sempre) e as peças vestidas inteiras: com 16 peças de armadura pesada, mais de 6 milhões de vértices por
  quadro contando a sombra. No aparelho fraco (`aparelhoFraco`, `FRACO` em montarCena.ts), a média agora tem:
  - a resolução da baixa (até 1,35 vez a tela, com o teto de pixels) com o ajuste dinâmico, 30 quadros por segundo
    (estável, esquenta menos) e os efeitos de partículas pela metade (`densidade` em `QUALIDADES`);
  - a sombra num mapa de 512, com o borrão proporcional e 8 amostras (`borraoDaSombra`): a mesma mancha na mesa;
  - as armaduras leves no tabuleiro (abaixo). Ficam as sombras e o antisserrilhado.

  Em todo aparelho, a sombra é refeita a cada quatro quadros com as peças paradas (ela não depende da câmera:
  `pecasSeMexendo`, pela conta do ritmo) e, no aparelho fraco, a cada dois mesmo apertado.
- As armaduras leves no tabuleiro (`pecas/detalhe.ts`): na baixa e na média do aparelho fraco (`detalheDoTabuleiro`,
  em configXadrez.ts), as peças do tabuleiro vestem com metade dos pedaços em cada direção (`DETALHE_LEVE`). Perguntam
  o detalhe (`quantosPedacos`) a `placa` e o `tubo` (armaduraDoTirano.ts), as esferas, os cilindros, os cones e as
  caixas arredondadas de equipamentos.ts, a `conta`, o `rebite` e a `caixa` de formasDeArmadura.ts; o `vestirPeca`
  monta no detalhe pedido (`detalhe`) as partes das armaduras, a montaria, as mãos de sempre e a capa. As armas ficam
  inteiras (as guardadas prontas servem à Loja), e a Loja, a Personalização e a peça da promoção também. O detalhe
  entra nas chaves das partes e das formas guardadas e na assinatura da vestimenta (mudou a qualidade, a peça é
  vestida de novo). Medido no peão: sem nada, de 28 mil pra 11 mil vértices (os dedos das mãos de sempre eram 17 mil);
  de Jester, de 245 mil pra 100 mil; de Paladino, de 227 mil pra 84 mil; de Tirano, de 89 mil pra 35 mil. Conferido
  fora do navegador: de perto, quase igual (as facetas um pouco maiores, os losangos no lugar), e na escala do
  tabuleiro, igual. Forma nova de armadura feita direto com o three.js entra no detalhe pelo `quantosPedacos`.
- `node testes/simular-celular-fraco.mjs` (com o site no ar) emula o celular de 4 GB (tela 360×800 a 2x, processador
  4 vezes mais lento, `LENTIDAO=` muda): a qualidade de partida, capturas com habilidades, a memória ao longo das
  partidas, a placa de vídeo perdida e devolvida, a aba congelada no meio do Puxão e a Loja por cima.

## Livro de aberturas

`public/chess/livro.json` (34.765 posições) sai de `games.pgn` (1000 partidas) por
`scripts/compilar-livro-xadrez.mjs`. O gerador usa Stockfish, que não fica no projeto. `?!` no PGN marca lance
fraco: a máquina responde a ele, mas nunca o joga.

## Som

Tudo sintetizado em `src/som/sons.ts`, sem arquivos de áudio. Foi medido, nunca ouvido: o ruído é sorteado e o
pico oscila, então deixe folga abaixo de 1,0.

- A saída (`cadeiaDeSaida`): efeitos (×1,5) e ambiente (×1,6) → volume escolhido (padrão 0,8) → limitador a -12 dB
  (ataque de 1 ms, senão o raio passava) → ×1,12. Ficou uns 11 dB acima do de antes, a pedido do usuário.
  `node testes/medir-som.mjs` renderiza cada som fora da tela por essa mesma cadeia, no volume máximo, sozinho e em
  grupo, e falha se algum pico passar de 0,98. Som novo ou reforço novo: rodar ele.
- **O tema (leitmotif)** é do usuário (4/12, feito por ele num aplicativo de música; o áudio dele não entra no
  projeto): três notas longas e ligadas, a tônica, a quarta acima e um tom abaixo dela, sem resolver. No áudio era
  Dó#–Fá#–Mi; no jogo vai meio tom acima, em Ré, o tom do resto (o grave do ambiente, o koto, a vitória): Ré–Sol–Fá,
  nas durações dele (`FRASE_DO_TEMA`). A voz (`vozDoTema`) é a do áudio, medida: o volume de cada harmônico
  (`HARMONICOS_DO_TEMA`, igual nas três notas: é o timbre, não um filtro), o vibrato de ±5 cents e o pulsar de volume a
  ~4,3 Hz, a primeira nota entrando em meio segundo e a frase diminuindo. O tema não leva a variação sorteada de altura
  (`s.v`): tem de casar com o Ré do ambiente. Onde ele aparece:
  - `inicio`: inteiro (`temaInteiro`), entrando por baixo das duas batidas;
  - `vitoria`: rápido e resolvido no agudo (Ré–Sol–Fá#), por cima dos acordes de Ré, Sol e Ré (afinados, sem `s.v`);
  - `derrota`: lento, e depois do Fá cai pra tônica;
  - o koto do ambiente toca o tema numa frase de cada `TEMA_NO_KOTO` (~uma vez por minuto), no ritmo dele encurtado;
  - só o salto de quarta, como assinatura: no `xeque` (Lá, depois Ré, por cima das batidas) e no `anime:brilho` (o
    "ti-tiin" do começo de toda habilidade).

- **O ambiente** (`iniciarAmbiente`, enquanto o tabuleiro está na tela): o mar calmo, o grave de fundo (Ré e Lá) e o koto.
  Nas Configurações, o volume dele se chama só "Música de fundo" (pedido do usuário, 4/12).
  O mar entrou no lugar do vento a pedido do usuário (4/12). É ruído filtrado: um murmúrio constante ao longe
  (`fundoDoMar`) e uma onda a cada 7 a 11 s (`INTERVALO_DAS_ONDAS`, cada uma com força sorteada, `ondaDoMar`): o
  corpo (o rumor da água vindo, com o filtro abrindo) cresce uns 3 s até a quebra, a espuma (o chiado agudo) espalha e
  some em uns 4 s com o filtro descendo, e o resto passa por baixo da onda seguinte (`RESTO_DA_ONDA`). A onda entra já
  audível: com a rampa exponencial desde o zero, só o último segundo se ouvia e o mar virava estouros com silêncio no
  meio. As ondas são marcadas `ONDAS_ADIANTE` segundos à frente no relógio do áudio (com a aba escondida ele para; com a
  página travada mais que isso, a onda atrasada não toca, pra não juntar ondas). Medido: uns 1,6 dB abaixo do vento de
  antes, oscilando uns 9 dB a cada onda, com 80% da energia entre 250 Hz e 4 kHz (o que o celular toca).

  Medido fora do navegador (o motor de Web Audio em JS `web-audio-engine`, com a normalização da onda corrigida: ele
  multiplicava pelo pico em vez de dividir, e o compressor dele não comprime): os picos antes do limitador ficaram iguais
  aos de antes (o mais alto do jogo, a marretada, está 7 dB acima), e as notas saem onde devem.
