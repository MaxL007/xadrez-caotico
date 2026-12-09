// Toda palavra começa com maiúscula, em todos os textos do jogo (pedido do usuário, 9/12). Vale pro texto dos idiomas
// antes de entrar o que vem de fora (o nome de quem joga, o ID, o link ficam como foram escritos) e pros textos da
// privacidade e dos avisos. Ficam como estão:
// - as casas do tabuleiro (e4, h8), que se escrevem em minúscula;
// - as unidades depois de um número ou de um campo de número (3 s, 5 min, `{segundos} s`);
// - o que vem grudado em outra coisa: o resto de uma palavra com hífen ou apóstrofo (lê-los, don't), o nome de um
//   campo `{nome}`, a extensão (.json) e o endereço (https://).

const CASA = /^[a-h][1-8]$/
const UNIDADE = /^(ms|s|min|h)$/
const PALAVRA = /(^|[^\p{L}\p{N}'’{.\-/:_@])(\p{Ll}[\p{L}\p{M}\p{N}]*)/gu

export function comMaiusculas(texto: string): string {
  return texto.replace(PALAVRA, (tudo, antes: string, palavra: string, onde: number) => {
    if (CASA.test(palavra)) return tudo
    // depois de um número, ou de um campo que vira número (`{minutos} min`: a maiúscula vem antes dos valores)
    if (UNIDADE.test(palavra) && /[\d}]\s?$/.test(texto.slice(0, onde + antes.length))) return tudo
    if (texto.startsWith('://', onde + antes.length + palavra.length)) return tudo
    return antes + palavra[0].toLocaleUpperCase() + palavra.slice(1)
  })
}
