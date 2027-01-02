// Os termos de uso, em linguagem simples, nos idiomas do jogo (a privacidade fica em privacidade.ts). Quando mudar algo
// importante, troque a data de `atualizado` nos três idiomas e a `VERSAO_DOS_TERMOS` (responsavel.ts): quem já tem
// conta vê o aviso e aceita de novo. A seção das compras diz que hoje o jogo não vende nada: quando vender, ela ganha
// as regras (docs/registros-e-venda.md).

import { comoNoJogo, type Documento } from './documentos'
import type { Idioma } from './idiomas'

const PT: Documento = {
  atualizado: 'Atualizado em 02/01/2027',
  introducao:
    'Estes são os termos de uso do Xadrez Caótico. Ao jogar ou criar uma conta, você concorda com eles e com a privacidade do jogo (na aba ao lado). São curtos de propósito: leia.',
  secoes: [
    {
      titulo: 'Quem oferece o jogo',
      paragrafos: ['O Xadrez Caótico é feito e mantido pelos autores do jogo ("nós"). O contato está no fim desta página.'],
    },
    {
      titulo: 'O jogo',
      paragrafos: [
        'O jogo é gratuito e sem anúncios. Sem conta, dá para jogar contra a máquina neste aparelho. A conta libera os amigos, as partidas com outras pessoas, a Loja, as conquistas e as partidas guardadas no servidor.',
      ],
    },
    {
      titulo: 'Idade',
      paragrafos: [
        'Quem tem menos de 12 anos só pode criar conta com a autorização e o acompanhamento de um responsável. De 12 a 17 anos, um responsável precisa saber e estar de acordo.',
        'O responsável responde pelo uso da conta de quem é menor de idade.',
      ],
    },
    {
      titulo: 'A sua conta',
      paragrafos: [
        'Cada conta é de uma pessoa. Não venda, empreste nem compartilhe a sua.',
        'Guarde a senha e o código de recuperação: o jogo não pede e-mail, então eles são o único jeito de voltar à conta. Nós não conseguimos recuperá-la por você.',
        'O nome de jogador e a foto não podem ser ofensivos, imitar outra pessoa nem mostrar dados pessoais.',
      ],
    },
    {
      titulo: 'Regras de convivência',
      paragrafos: [
        'Jogue limpo e trate bem as outras pessoas. Quem incomoda pode ser bloqueado e denunciado, pelo menu do adversário.',
        'Não tente trapacear, explorar falhas, jogar com programas no seu lugar nem atacar o servidor. Se achar uma falha, conte pra gente pelo contato: não a use.',
        'Quem desrespeitar estas regras pode perder óticoins e itens ganhos de forma errada, ou ter a conta suspensa ou apagada. Nos casos graves, sem aviso antes.',
      ],
    },
    {
      titulo: 'Óticoins e itens',
      paragrafos: [
        'As óticoins são a moeda do jogo e se ganham jogando. Elas e o que a Loja oferece (armas, armaduras, capas, habilidades, molduras) são uma licença de uso dentro do jogo, pessoal e intransferível.',
        'Não são dinheiro: não podem ser trocadas por dinheiro, vendidas nem passadas para outra conta, e não valem fora do jogo.',
        'Podemos ajustar preços, saldos e itens para manter o jogo justo ou corrigir erros (por exemplo, óticoins recebidas por uma falha).',
      ],
    },
    {
      titulo: 'Compras',
      paragrafos: [
        'Hoje o jogo não vende nada com dinheiro de verdade. Se um dia vender, as regras da compra (o preço, o que você recebe, o direito de arrependimento e a devolução) vão estar aqui antes, e quem tem conta vai ser avisado.',
      ],
    },
    {
      titulo: 'O que é nosso',
      paragrafos: [
        'O jogo, o código, os desenhos, as peças, as armaduras, as armas, os símbolos das habilidades, os textos, os sons e o nome Xadrez Caótico são dos autores e protegidos pelas leis de direitos autorais e de software.',
        'Você pode jogar, gravar e mostrar as suas partidas (em vídeos, transmissões e fotos). Não pode copiar o jogo, as peças ou os desenhos para outro jogo ou produto.',
        'O que é de terceiros (o motor do Mestre, as bibliotecas, as fontes) está em Créditos e licenças, na aba ao lado, com a licença de cada um.',
      ],
    },
    {
      titulo: 'O que você envia',
      paragrafos: [
        'O nome e a foto que você põe na conta continuam seus. Você autoriza o jogo a guardá-los e a mostrá-los aos seus amigos e adversários, só para o jogo funcionar. Não envie foto que não é sua nem de outra pessoa sem a autorização dela.',
      ],
    },
    {
      titulo: 'O jogo como está',
      paragrafos: [
        'O jogo pode mudar, ficar fora do ar ou perder dados numa falha, mesmo com as cópias de segurança. Fazemos o possível para que isso não aconteça, mas não garantimos que ele vai estar sempre no ar nem sem erros.',
        'Isso não tira nenhum direito que o Código de Defesa do Consumidor garante a você.',
      ],
    },
    {
      titulo: 'O fim da conta e do jogo',
      paragrafos: [
        'Você pode excluir a sua conta quando quiser (Configurações → Sua conta), e tudo o que está ligado a ela é apagado.',
        'Se o jogo for encerrado, avisaremos dentro dele com antecedência. Se o jogo passar para outra pessoa ou empresa, estes termos e a privacidade continuam valendo para quem o receber.',
      ],
    },
    {
      titulo: 'Mudanças nestes termos',
      paragrafos: [
        'Quando algo importante mudar, a data no alto muda e o jogo avisa quem tem conta, na tela inicial, para ler e aceitar. Quem não concordar pode excluir a conta.',
      ],
    },
    {
      titulo: 'Lei',
      paragrafos: ['Estes termos seguem as leis do Brasil. Num conflito, vale o foro do seu domicílio, como garante o Código de Defesa do Consumidor.'],
    },
  ],
}

const EN: Documento = {
  atualizado: 'Updated on 2027-01-02',
  introducao:
    'These are the terms of use of Chaotic Chess. By playing or creating an account, you agree to them and to the game’s privacy policy (in the next tab). They are short on purpose: please read them.',
  secoes: [
    {
      titulo: 'Who provides the game',
      paragrafos: ['Chaotic Chess is made and run by the authors of the game ("we"). The contact is at the end of this page.'],
    },
    {
      titulo: 'The game',
      paragrafos: [
        'The game is free and has no ads. Without an account, you can play against the machine on this device. An account unlocks friends, games with other people, the Shop, achievements and games saved on the server.',
      ],
    },
    {
      titulo: 'Age',
      paragrafos: [
        'Children under 12 may only create an account with the permission and supervision of a parent or guardian. From 12 to 17, a parent or guardian must know and agree.',
        'The parent or guardian is responsible for how a minor’s account is used.',
      ],
    },
    {
      titulo: 'Your account',
      paragrafos: [
        'Each account belongs to one person. Do not sell, lend or share yours.',
        'Keep your password and recovery code safe: the game does not ask for an email, so they are the only way back into your account. We cannot recover it for you.',
        'Your player name and picture cannot be offensive, impersonate someone else or show personal data.',
      ],
    },
    {
      titulo: 'Fair play',
      paragrafos: [
        'Play fair and treat other people well. Anyone who bothers you can be blocked and reported from the opponent menu.',
        'Do not try to cheat, exploit bugs, let a program play for you or attack the server. If you find a bug, tell us through the contact: do not use it.',
        'Breaking these rules may cost you óticoins and items gained the wrong way, or get your account suspended or deleted. In serious cases, without prior notice.',
      ],
    },
    {
      titulo: 'Óticoins and items',
      paragrafos: [
        'Óticoins are the game’s currency and are earned by playing. They and what the Shop offers (weapons, armor, capes, abilities, frames) are a personal, non-transferable license to use them in the game.',
        'They are not money: they cannot be exchanged for money, sold or moved to another account, and they have no value outside the game.',
        'We may adjust prices, balances and items to keep the game fair or to fix errors (for example, óticoins received through a bug).',
      ],
    },
    {
      titulo: 'Purchases',
      paragrafos: [
        'Today the game sells nothing for real money. If it ever does, the purchase rules (the price, what you get, the right of withdrawal and refunds) will be here first, and everyone with an account will be told.',
      ],
    },
    {
      titulo: 'What is ours',
      paragrafos: [
        'The game, its code, artwork, pieces, armor, weapons, ability symbols, texts, sounds and the name Chaotic Chess belong to the authors and are protected by copyright and software laws.',
        'You may play, record and show your games (in videos, streams and pictures). You may not copy the game, its pieces or its artwork into another game or product.',
        'Third-party parts (the Master engine, the libraries, the fonts) are listed in Credits and licenses, in the next tab, with their licenses.',
      ],
    },
    {
      titulo: 'What you upload',
      paragrafos: [
        'The name and picture you put on your account remain yours. You allow the game to keep them and show them to your friends and opponents, only to make the game work. Do not upload a picture that is not yours, or of someone else without their permission.',
      ],
    },
    {
      titulo: 'The game as it is',
      paragrafos: [
        'The game may change, go offline or lose data in a failure, even with backups. We do our best to prevent that, but we do not guarantee it will always be online or free of errors.',
        'This does not take away any right that consumer protection law gives you.',
      ],
    },
    {
      titulo: 'Closing your account and the game',
      paragrafos: [
        'You can delete your account whenever you want (Settings → Your account), and everything linked to it is erased.',
        'If the game shuts down, we will announce it in the game in advance. If the game passes to another person or company, these terms and the privacy policy still apply to whoever receives it.',
      ],
    },
    {
      titulo: 'Changes to these terms',
      paragrafos: [
        'When something important changes, the date at the top changes and the game tells everyone with an account, on the home screen, to read and accept. If you do not agree, you can delete your account.',
      ],
    },
    {
      titulo: 'Law',
      paragrafos: ['These terms follow the laws of Brazil. In a dispute, the courts where you live apply, as Brazil’s consumer protection code guarantees.'],
    },
  ],
}

const ES: Documento = {
  atualizado: 'Actualizado el 02/01/2027',
  introducao:
    'Estos son los términos de uso de Ajedrez Caótico. Al jugar o crear una cuenta, aceptas estos términos y la privacidad del juego (en la pestaña de al lado). Son cortos a propósito: léelos.',
  secoes: [
    {
      titulo: 'Quién ofrece el juego',
      paragrafos: ['Ajedrez Caótico lo hacen y mantienen los autores del juego ("nosotros"). El contacto está al final de esta página.'],
    },
    {
      titulo: 'El juego',
      paragrafos: [
        'El juego es gratuito y no tiene anuncios. Sin cuenta, puedes jugar contra la máquina en este dispositivo. La cuenta habilita los amigos, las partidas con otras personas, la Tienda, los logros y las partidas guardadas en el servidor.',
      ],
    },
    {
      titulo: 'Edad',
      paragrafos: [
        'Quien tenga menos de 12 años solo puede crear una cuenta con el permiso y el acompañamiento de un responsable. De 12 a 17 años, un responsable debe saberlo y estar de acuerdo.',
        'El responsable responde por el uso de la cuenta de quien es menor de edad.',
      ],
    },
    {
      titulo: 'Tu cuenta',
      paragrafos: [
        'Cada cuenta es de una persona. No vendas, prestes ni compartas la tuya.',
        'Guarda la contraseña y el código de recuperación: el juego no pide correo, así que son la única forma de volver a la cuenta. Nosotros no podemos recuperarla por ti.',
        'El nombre de jugador y la foto no pueden ser ofensivos, imitar a otra persona ni mostrar datos personales.',
      ],
    },
    {
      titulo: 'Reglas de convivencia',
      paragrafos: [
        'Juega limpio y trata bien a las demás personas. Quien moleste puede ser bloqueado y denunciado desde el menú del rival.',
        'No intentes hacer trampa, aprovechar fallos, dejar que un programa juegue por ti ni atacar el servidor. Si encuentras un fallo, cuéntanoslo por el contacto: no lo uses.',
        'Quien no respete estas reglas puede perder óticoins y objetos ganados de forma indebida, o tener la cuenta suspendida o eliminada. En los casos graves, sin aviso previo.',
      ],
    },
    {
      titulo: 'Óticoins y objetos',
      paragrafos: [
        'Las óticoins son la moneda del juego y se ganan jugando. Ellas y lo que ofrece la Tienda (armas, armaduras, capas, habilidades, marcos) son una licencia de uso dentro del juego, personal e intransferible.',
        'No son dinero: no se pueden cambiar por dinero, vender ni pasar a otra cuenta, y no valen fuera del juego.',
        'Podemos ajustar precios, saldos y objetos para mantener el juego justo o corregir errores (por ejemplo, óticoins recibidas por un fallo).',
      ],
    },
    {
      titulo: 'Compras',
      paragrafos: [
        'Hoy el juego no vende nada con dinero real. Si algún día lo hace, las reglas de la compra (el precio, lo que recibes, el derecho de arrepentimiento y la devolución) estarán aquí antes, y quien tenga cuenta será avisado.',
      ],
    },
    {
      titulo: 'Lo que es nuestro',
      paragrafos: [
        'El juego, el código, los dibujos, las piezas, las armaduras, las armas, los símbolos de las habilidades, los textos, los sonidos y el nombre Ajedrez Caótico son de los autores y están protegidos por las leyes de derechos de autor y de software.',
        'Puedes jugar, grabar y mostrar tus partidas (en videos, transmisiones y fotos). No puedes copiar el juego, las piezas ni los dibujos en otro juego o producto.',
        'Lo que es de terceros (el motor del Maestro, las bibliotecas, las fuentes) está en Créditos y licencias, en la pestaña de al lado, con la licencia de cada uno.',
      ],
    },
    {
      titulo: 'Lo que envías',
      paragrafos: [
        'El nombre y la foto que pones en la cuenta siguen siendo tuyos. Autorizas al juego a guardarlos y a mostrarlos a tus amigos y rivales, solo para que el juego funcione. No envíes una foto que no sea tuya, ni de otra persona sin su permiso.',
      ],
    },
    {
      titulo: 'El juego tal como está',
      paragrafos: [
        'El juego puede cambiar, quedar fuera de línea o perder datos en una falla, incluso con las copias de seguridad. Hacemos lo posible para que no pase, pero no garantizamos que esté siempre en línea ni sin errores.',
        'Esto no quita ningún derecho que la ley de protección al consumidor te garantiza.',
      ],
    },
    {
      titulo: 'El fin de la cuenta y del juego',
      paragrafos: [
        'Puedes eliminar tu cuenta cuando quieras (Ajustes → Tu cuenta), y todo lo que está ligado a ella se borra.',
        'Si el juego se cierra, lo avisaremos dentro del juego con anticipación. Si el juego pasa a otra persona o empresa, estos términos y la privacidad siguen valiendo para quien lo reciba.',
      ],
    },
    {
      titulo: 'Cambios en estos términos',
      paragrafos: [
        'Cuando algo importante cambie, la fecha de arriba cambia y el juego avisa a quien tiene cuenta, en la pantalla inicial, para leer y aceptar. Quien no esté de acuerdo puede eliminar la cuenta.',
      ],
    },
    {
      titulo: 'Ley',
      paragrafos: ['Estos términos siguen las leyes de Brasil. En un conflicto, vale el fuero de tu domicilio, como garantiza el Código de Defensa del Consumidor de Brasil.'],
    },
  ],
}

export const TERMOS: Record<Idioma, Documento> = { 'pt-BR': comoNoJogo(PT), en: comoNoJogo(EN), es: comoNoJogo(ES) }
