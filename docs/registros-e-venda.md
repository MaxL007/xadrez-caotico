# Registros e venda: o que já está pronto e o que falta

Um roteiro prático pra quando vocês forem registrar o jogo ou vender algo nele. Não é conselho jurídico: o que envolver
dinheiro (a empresa, os impostos, as compras) vale confirmar com um contador ou um advogado.

## O que o jogo já tem

- **A licença do repositório** (`LICENSE`): todos os direitos reservados. O código é público pra leitura, mas ninguém
  pode copiar nem usar. Se quiserem pôr o nome de vocês como titulares, é só trocar "os autores do Xadrez Caótico".
- **O pacote do código pro INPI**: `node scripts/registro/resumo-do-codigo.mjs [pasta]` grava o código do último
  commit num `.tar` (sem o Stockfish, que é de terceiros), o resumo digital SHA-512 dele e uma ficha com a versão, o
  commit, as datas e as linguagens. O pacote sai igual toda vez que é gerado do mesmo commit.
- **Os termos de uso e a privacidade** dentro do jogo (Configurações) e em páginas próprias no site
  (`termos.html` e `privacidade.html`), nos três idiomas. As lojas de aplicativos pedem o endereço da privacidade.
- **O aceite**: quem cria a conta aceita os termos e a privacidade, e o servidor guarda a versão e a data. Quando a
  versão muda (`VERSAO_DOS_TERMOS`, em `src/textos/responsavel.ts`), quem já tem conta vê um aviso na tela inicial,
  com Ler e Aceito, e o aceite novo também fica guardado. As contas criadas antes de 02/01/2027 veem o aviso uma vez.
- **Créditos e licenças** (Configurações): o que é de terceiros e a licença de cada um, com o texto inteiro das
  bibliotecas em `licencas.txt`, gerado no build.

## 1. Registro do programa no INPI (opcional, recomendado)

A lei já protege o programa desde que ele foi escrito. O registro serve de prova de quem é o autor e de quando.

1. Gerem o pacote: `node scripts/registro/resumo-do-codigo.mjs`. Guardem o `.tar` e o `resumo.txt` em dois lugares
   (um fora do computador). O INPI não recebe o código, só o resumo: o pacote guardado é a prova.
2. No site do INPI, no serviço de registro de programa de computador: emitam a guia (GRU) e paguem. Pessoa física,
   MEI e microempresa têm desconto.
3. Preencham o formulário eletrônico com o que está na ficha: o título (Xadrez Caótico), a data de criação (o primeiro
   commit é de 01/11/2026; se o jogo começou antes, vale a data de quando começou), as linguagens, o resumo SHA-512 e
   os autores e titulares (nome e CPF de cada um: isso não vai pro repositório). O campo de aplicação e o tipo de
   programa têm listas no próprio formulário (o jogo é entretenimento, um jogo).
4. Assinem a declaração de veracidade (o INPI aceita assinatura digital; confiram se a do gov.br serve) e enviem.

Quando o jogo mudar muito, dá pra registrar a versão nova do mesmo jeito. Não é obrigatório.

## 2. Registro da marca (o mais importante)

No Brasil, a marca é de quem pede primeiro. Sem o pedido, outra pessoa pode registrar "Xadrez Caótico" e impedir o uso.

1. Pesquisem o nome na busca de marcas do INPI (nomes iguais e parecidos, nas classes abaixo).
2. Escolham o tipo: **mista** (o nome com a logo da óticoin) costuma ser mais fácil de aprovar, porque "xadrez" é uma
   palavra comum. A imagem da logo está em `public/icones` (o INPI pede a imagem em JPG; convertam a de 512 px).
3. Peçam nas classes **9** (programa de computador, jogo baixável) e **41** (entretenimento, jogos online). Cada classe
   é uma guia.
4. Acompanhem a revista do INPI: o pedido é publicado, há um prazo pra oposição, e no fim paga-se a concessão. Leva
   um bom tempo, mas a proteção conta da data do pedido.

"Óticoin" também pode virar marca, se quiserem, mas não é urgente.

## 3. Classificação indicativa

Todo jogo distribuído no Brasil precisa de uma.

- **Nas lojas** (Google Play, App Store): sai do questionário IARC, na hora de publicar. Já vale pro Brasil.
- **No site**: autoclassificação no sistema do Ministério da Justiça (ClassInd).

O que responder, do jeito que o jogo é hoje:

- violência de fantasia entre peças de xadrez estilizadas: golpes, quedas, a peça cortada ao meio (as duas metades, sem
  nada dentro), esmagada e afundando no chão, raios e explosões. Sem sangue: as gotas dos golpes são brancas (suor);
- sem palavrão, sem conteúdo sexual, sem drogas, sem apostas;
- interação online: amigos, nome e foto de perfil, partidas entre pessoas. Sem bate-papo; dá pra bloquear e denunciar;
- moeda do jogo (as óticoins) ganha jogando. Sem compras com dinheiro (se isso mudar, a resposta muda);
- sem anúncios e sem rastreadores de publicidade.

## 4. Lojas de aplicativos

O site já é um aplicativo instalável (PWA). Pra Google Play, o caminho comum é empacotar o PWA (Trusted Web Activity,
com a ferramenta Bubblewrap). Vão precisar de:

- a conta de desenvolvedor do Google (paga uma vez);
- o endereço da privacidade: `<endereço do site>/privacidade.html`;
- o formulário de segurança dos dados: o que o jogo guarda está na própria privacidade. Em resumo: nome de jogador e
  ID, foto opcional, partidas, amigos, compras com óticoins, bloqueios e denúncias; o endereço dos avisos do aparelho e
  o fuso horário, só com os avisos ligados; o IP por até 1 hora (limite de tentativas); relatórios de erro sem nome.
  Nada disso é compartilhado com terceiros pra publicidade, tudo vai cifrado (HTTPS) e dá pra apagar pela própria
  conta. Sem e-mail, sem localização, sem contatos;
- o Stockfish (o motor do Mestre) é GPL v3: quem distribui o jogo tem de oferecer o código dele. O jogo já publica a
  licença e o endereço do código em `public/motor/` (e nos Créditos); numa loja, mantenham os dois junto;
- a classificação (o IARC, acima);
- os ícones (em `public/icones`) e as imagens da loja (o vídeo de propaganda e as fotos saem de
  `?propaganda`, ver CLAUDE.md).

## 5. Dados pessoais (LGPD)

- Pronto: a privacidade explica o que é guardado, pra quê, por quanto tempo e como apagar; excluir a conta apaga tudo;
  as senhas não saem do aparelho; o jogo não pede e-mail, telefone nem nome verdadeiro.
- Falta decidir: **um contato pra pedidos sobre dados**. Hoje é a página do projeto no GitHub, que é pública. Pra
  publicar de verdade, o ideal é um e-mail só do jogo. Ele entra em `EMAIL_DO_JOGO` (`src/textos/responsavel.ts`), e
  os termos, a privacidade e as páginas do site passam a mostrá-lo.
- Crianças: menores de 12 anos só com a autorização de um responsável (está nos termos e na privacidade). A lei de 2025
  de proteção de crianças no ambiente digital (o ECA Digital) proíbe caixas de recompensa aleatórias em jogos que
  crianças usam: a Loja vende itens com preço fixo, o que é outra coisa. Se um dia entrar algo sorteado, confiram antes.

## 6. Pra vender (itens ou óticoins)

O jogo hoje é gratuito e não vende nada com dinheiro. A venda de óticoins pelo Mercado Pago chegou a existir e foi
retirada em 26/12/2026; o código está no histórico (commits 3b5cf6a a d3ef180) e volta com uma migração nova.

Antes de religar:

- **Quem vende**: um CNPJ (MEI serve pra começar, se a atividade couber) e a conta do meio de pagamento no nome dele.
- **Nota fiscal e impostos**: com o contador.
- **Código de Defesa do Consumidor**: compra pela internet tem 7 dias de arrependimento. Pra item digital usado na hora,
  a regra é discutida; uma política comum é devolver as óticoins compradas que ainda não foram gastas. Escrevam a
  política nos termos (a seção "Compras" já existe e diz que hoje não há venda).
- **Preço claro** antes de pagar, e o que exatamente a pessoa recebe.
- **Menores**: pagamento só com o meio de pagamento de um adulto; nada sorteado.
- Os termos e a privacidade mudam (o meio de pagamento passa a receber dados): troquem a versão (`VERSAO_DOS_TERMOS`),
  e quem já tem conta vê o aviso e aceita de novo.

## 7. Se quiserem vender o jogo inteiro

O que um comprador vai querer ver, e onde está:

- quem é o dono: a licença, o registro do programa e o da marca (acima);
- que nada é copiado: os desenhos são do projeto, e o que é de terceiros está em Créditos e licenças;
- o código e a documentação: o repositório e o `CLAUDE.md`, que explica cada parte do jogo;
- as contas e os dados: no Cloudflare (o servidor e o banco) e no GitHub (o site). Passar o jogo adiante é transferir
  essas contas, e os dados das pessoas vão junto; a privacidade avisa que isso pode acontecer.
