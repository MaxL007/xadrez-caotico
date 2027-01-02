// A privacidade, em linguagem simples, nos idiomas do jogo (os termos de uso ficam em termos.ts). Quando mudar algo
// importante, troque a data de `atualizado` nos três idiomas e a `VERSAO_DOS_TERMOS` (responsavel.ts).

import { comoNoJogo, type Documento } from './documentos'
import type { Idioma } from './idiomas'

const PT: Documento = {
  atualizado: 'Atualizado em 02/01/2027',
  introducao:
    'O Xadrez Caótico é um jogo gratuito, sem anúncios e sem compras com dinheiro de verdade. Este texto explica o que o jogo guarda sobre você, para quê, por quanto tempo e como apagar.',
  secoes: [
    {
      titulo: 'Quem cuida dos seus dados',
      paragrafos: [
        'Os autores do Xadrez Caótico, que fazem e mantêm o jogo, são os responsáveis pelos seus dados (os controladores, pela LGPD). Os pedidos vão pelo contato no fim desta página.',
      ],
    },
    {
      titulo: 'Sem conta',
      paragrafos: ['Sem conta, as partidas contra a máquina e as configurações ficam só neste aparelho. Nada disso vai para o servidor.'],
    },
    {
      titulo: 'O que guardamos quando você cria uma conta',
      paragrafos: [
        'O nome de jogador e o ID, a foto de perfil (se você enviar uma), o avatar e a moldura.',
        'A senha e o código de recuperação, só embaralhados (com hash e sal): ninguém consegue lê-los, nem quem cuida do jogo.',
        'As partidas salvas, os amigos, as partidas com outras pessoas (com os lances), as óticoins, as conquistas, os itens e os equipamentos.',
        'Quando você esteve no jogo pela última vez, para a bolinha verde que seus amigos veem.',
        'A versão dos termos de uso e desta privacidade que você aceitou, e quando.',
        'Se você ligar os avisos com o jogo fechado: o endereço que o navegador cria para os avisos deste aparelho, o idioma, o fuso horário (para chamar você só de dia) e se você quer os lembretes para jogar. Desligar os avisos ou sair da conta neste aparelho apaga esses dados.',
        'Quem você bloqueou e as denúncias que você fez (quem, em que partida e o motivo). Se você excluir a conta, as denúncias que fez continuam, sem o seu nome.',
        'Não pedimos e-mail, telefone, endereço, data de nascimento nem o seu nome verdadeiro. Não use dados pessoais no nome de jogador.',
      ],
    },
    {
      titulo: 'Endereço de internet e erros',
      paragrafos: [
        'O endereço de internet (IP) serve só para limitar tentativas, como criar contas ou recuperar a senha em sequência. Ele fica guardado por até 1 hora.',
        'Quando algo quebra, o jogo envia um relatório com a mensagem do erro, a versão do jogo e o tipo de navegador, sem nome, sem ID e sem IP. Os relatórios são apagados em 30 dias.',
      ],
    },
    {
      titulo: 'Para que usamos',
      paragrafos: [
        'Só para o jogo funcionar: entrar na conta, salvar partidas, jogar com outras pessoas, pagar óticoins, avisar da sua vez e chamar você para jogar (se você ligar os avisos), impedir abusos e corrigir erros.',
        'Nada é vendido nem passado para anunciantes, e o jogo não tem rastreadores de publicidade.',
      ],
    },
    {
      titulo: 'Quem mais vê',
      paragrafos: [
        'Seus amigos veem seu nome, ID, foto, moldura, conquistas, se você está no jogo e as partidas entre vocês.',
        'No adversário automático, a outra pessoa vê seu nome, foto e moldura durante a partida.',
        'O jogo funciona com a Cloudflare (servidor e banco de dados), o GitHub Pages (o site) e o Google Fonts (as letras do site). Como em qualquer site, eles recebem o endereço de internet de quem acessa.',
        'Se o jogo passar para outra pessoa ou empresa, os dados vão junto, e esta privacidade continua valendo para quem o receber.',
      ],
    },
    {
      titulo: 'Por quanto tempo',
      paragrafos: [
        'Enquanto a conta existir. As sessões vencidas são apagadas todos os dias.',
        'Excluir a conta apaga na hora tudo o que está ligado a ela. As cópias de segurança do banco somem em até 2 meses.',
      ],
    },
    {
      titulo: 'Seus direitos',
      paragrafos: [
        'Pela Lei Geral de Proteção de Dados (LGPD), você pode ver, corrigir e apagar os seus dados.',
        'Seus dados estão no Perfil. A foto e a moldura mudam lá mesmo. Para apagar tudo: Configurações → Sua conta → Excluir minha conta.',
      ],
    },
    {
      titulo: 'Crianças',
      paragrafos: ['Quem tem menos de 12 anos só deve criar conta com a autorização e o acompanhamento de um responsável.'],
    },
    {
      titulo: 'Termos de uso',
      paragrafos: ['As regras de uso do jogo estão nos Termos de uso, na aba ao lado.'],
    },
    {
      titulo: 'Mudanças',
      paragrafos: ['Quando algo importante mudar, a data no alto muda e o jogo avisa quem tem conta, na tela inicial.'],
    },
  ],
}

const EN: Documento = {
  atualizado: 'Updated on 2027-01-02',
  introducao:
    'Chaotic Chess is a free game, with no ads and no purchases with real money. This page explains what the game keeps about you, why, for how long and how to delete it.',
  secoes: [
    {
      titulo: 'Who is responsible for your data',
      paragrafos: [
        'The authors of Chaotic Chess, who make and run the game, are responsible for your data (the controllers, under Brazil’s LGPD). Requests go through the contact at the end of this page.',
      ],
    },
    {
      titulo: 'Without an account',
      paragrafos: ['Without an account, your games against the machine and your settings stay only on this device. None of it goes to the server.'],
    },
    {
      titulo: 'What we keep when you create an account',
      paragrafos: [
        'Your player name and ID, your profile picture (if you upload one), your avatar and your frame.',
        'Your password and recovery code, only in scrambled form (hashed and salted): nobody can read them, not even the people who run the game.',
        'Your saved games, friends, games with other people (with the moves), óticoins, achievements, items and equipment.',
        'When you were last in the game, for the green dot your friends see.',
        'The version of the terms of use and of this privacy policy you accepted, and when.',
        'If you turn on notifications with the game closed: the address your browser creates for this device’s notifications, the language, the time zone (so we only call you during the day) and whether you want reminders to play. Turning notifications off or signing out on this device deletes this data.',
        'Who you blocked and the reports you made (who, in which game and why). If you delete your account, the reports you made remain, without your name.',
        'We do not ask for your email, phone number, address, birth date or real name. Do not put personal data in your player name.',
      ],
    },
    {
      titulo: 'Internet address and errors',
      paragrafos: [
        'Your internet (IP) address is used only to limit repeated attempts, such as creating accounts or recovering a password over and over. It is kept for up to 1 hour.',
        'When something breaks, the game sends a report with the error message, the game version and the browser type, with no name, no ID and no IP. Reports are deleted after 30 days.',
      ],
    },
    {
      titulo: 'What we use it for',
      paragrafos: [
        'Only to make the game work: signing in, saving games, playing with other people, paying óticoins, telling you it is your turn and inviting you to play (if you turn on notifications), preventing abuse and fixing errors.',
        'Nothing is sold or handed to advertisers, and the game has no advertising trackers.',
      ],
    },
    {
      titulo: 'Who else sees it',
      paragrafos: [
        'Your friends see your name, ID, picture, frame, achievements, whether you are in the game and the games between you.',
        'With automatic matchmaking, the other player sees your name, picture and frame during the game.',
        'The game runs on Cloudflare (server and database), GitHub Pages (the website) and Google Fonts (the website fonts). Like any website, they receive the internet address of whoever visits.',
        'If the game passes to another person or company, the data goes with it, and this privacy policy still applies to whoever receives it.',
      ],
    },
    {
      titulo: 'For how long',
      paragrafos: [
        'For as long as the account exists. Expired sessions are deleted every day.',
        'Deleting your account immediately erases everything linked to it. Database backups are gone within 2 months.',
      ],
    },
    {
      titulo: 'Your rights',
      paragrafos: [
        'Under Brazil’s data protection law (LGPD), you can see, correct and delete your data.',
        'Your data is in your Profile, where you can also change your picture and frame. To delete everything: Settings → Your account → Delete my account.',
      ],
    },
    {
      titulo: 'Children',
      paragrafos: ['Children under 12 should only create an account with the permission and supervision of a parent or guardian.'],
    },
    {
      titulo: 'Terms of use',
      paragrafos: ['The rules for using the game are in the Terms of use, in the tab next to this one.'],
    },
    {
      titulo: 'Changes',
      paragrafos: ['When something important changes, the date at the top changes and the game tells everyone with an account, on the home screen.'],
    },
  ],
}

const ES: Documento = {
  atualizado: 'Actualizado el 02/01/2027',
  introducao:
    'Ajedrez Caótico es un juego gratuito, sin anuncios y sin compras con dinero real. Este texto explica qué guarda el juego sobre ti, para qué, por cuánto tiempo y cómo borrarlo.',
  secoes: [
    {
      titulo: 'Quién cuida tus datos',
      paragrafos: [
        'Los autores de Ajedrez Caótico, que hacen y mantienen el juego, son los responsables de tus datos (los controladores, según la LGPD de Brasil). Los pedidos van por el contacto al final de esta página.',
      ],
    },
    {
      titulo: 'Sin cuenta',
      paragrafos: ['Sin cuenta, las partidas contra la máquina y los ajustes quedan solo en este dispositivo. Nada de eso va al servidor.'],
    },
    {
      titulo: 'Qué guardamos cuando creas una cuenta',
      paragrafos: [
        'Tu nombre de jugador y tu ID, tu foto de perfil (si subes una), tu avatar y tu marco.',
        'La contraseña y el código de recuperación, solo cifrados (con hash y sal): nadie puede leerlos, ni siquiera quienes cuidan el juego.',
        'Las partidas guardadas, los amigos, las partidas con otras personas (con las jugadas), las óticoins, los logros, los objetos y el equipamiento.',
        'La última vez que estuviste en el juego, para el punto verde que ven tus amigos.',
        'La versión de los términos de uso y de esta privacidad que aceptaste, y cuándo.',
        'Si activas los avisos con el juego cerrado: la dirección que el navegador crea para los avisos de este dispositivo, el idioma, la zona horaria (para llamarte solo de día) y si quieres los recordatorios para jugar. Desactivar los avisos o cerrar sesión en este dispositivo borra estos datos.',
        'A quién bloqueaste y las denuncias que hiciste (a quién, en qué partida y el motivo). Si eliminas tu cuenta, las denuncias que hiciste siguen, sin tu nombre.',
        'No pedimos correo, teléfono, dirección, fecha de nacimiento ni tu nombre real. No pongas datos personales en tu nombre de jugador.',
      ],
    },
    {
      titulo: 'Dirección de internet y errores',
      paragrafos: [
        'La dirección de internet (IP) sirve solo para limitar intentos, como crear cuentas o recuperar la contraseña una y otra vez. Se guarda hasta 1 hora.',
        'Cuando algo falla, el juego envía un informe con el mensaje del error, la versión del juego y el tipo de navegador, sin nombre, sin ID y sin IP. Los informes se borran en 30 días.',
      ],
    },
    {
      titulo: 'Para qué lo usamos',
      paragrafos: [
        'Solo para que el juego funcione: entrar en la cuenta, guardar partidas, jugar con otras personas, pagar óticoins, avisarte de tu turno e invitarte a jugar (si activas los avisos), evitar abusos y corregir errores.',
        'Nada se vende ni se entrega a anunciantes, y el juego no tiene rastreadores de publicidad.',
      ],
    },
    {
      titulo: 'Quién más lo ve',
      paragrafos: [
        'Tus amigos ven tu nombre, ID, foto, marco, logros, si estás en el juego y las partidas entre ustedes.',
        'Con el rival automático, la otra persona ve tu nombre, foto y marco durante la partida.',
        'El juego funciona con Cloudflare (servidor y base de datos), GitHub Pages (el sitio) y Google Fonts (las letras del sitio). Como en cualquier sitio, reciben la dirección de internet de quien entra.',
        'Si el juego pasa a otra persona o empresa, los datos van con él, y esta privacidad sigue valiendo para quien lo reciba.',
      ],
    },
    {
      titulo: 'Por cuánto tiempo',
      paragrafos: [
        'Mientras la cuenta exista. Las sesiones vencidas se borran todos los días.',
        'Eliminar la cuenta borra al instante todo lo que está ligado a ella. Las copias de seguridad de la base de datos desaparecen en hasta 2 meses.',
      ],
    },
    {
      titulo: 'Tus derechos',
      paragrafos: [
        'Según la ley brasileña de protección de datos (LGPD), puedes ver, corregir y borrar tus datos.',
        'Tus datos están en el Perfil, donde también cambias la foto y el marco. Para borrarlo todo: Ajustes → Tu cuenta → Eliminar mi cuenta.',
      ],
    },
    {
      titulo: 'Niños',
      paragrafos: ['Quien tenga menos de 12 años solo debe crear una cuenta con el permiso y el acompañamiento de un responsable.'],
    },
    {
      titulo: 'Términos de uso',
      paragrafos: ['Las reglas de uso del juego están en los Términos de uso, en la pestaña de al lado.'],
    },
    {
      titulo: 'Cambios',
      paragrafos: ['Cuando algo importante cambie, la fecha de arriba cambia y el juego avisa a quien tiene cuenta, en la pantalla inicial.'],
    },
  ],
}

export const PRIVACIDADE: Record<Idioma, Documento> = { 'pt-BR': comoNoJogo(PT), en: comoNoJogo(EN), es: comoNoJogo(ES) }
