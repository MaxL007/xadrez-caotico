// A maiúscula vai no começo de cada texto e de cada frase; as outras letras seguem as regras normais, como foram escritas
// (pedido do usuário, 11/12, no lugar da maiúscula em toda palavra de 9/12). Vale pro texto dos idiomas antes de entrar o
// que vem de fora (o nome de quem joga, o ID, o link ficam como foram escritos) e pros textos da privacidade e dos avisos.
// Ficam como estão:
// - o texto que já começa com número, campo ou sinal ("+1 pela vitória", "{nome} chamou você"): a frase já começou;
// - as casas do tabuleiro (e4, h8), que se escrevem em minúscula, mesmo depois de um ponto ("1. e4");
// - o endereço (https://) e a extensão (.json), que não têm espaço depois do ponto.
// Os pedaços que entram no meio de outra frase ("com as {cor}") ficam fora: `MEIO_DE_FRASE`, no `tradutor`.

const CASA = /^[a-h][1-8]$/
const ABRE = `[\\s"'“‘«¿¡(]*`
// o começo do texto, ou o fim de uma frase (. ! ? e as reticências, com espaço depois) ou uma linha nova
const COMECO = new RegExp(`(^${ABRE}|[.!?…]["'”’»)]?\\s+${ABRE}|\\n${ABRE})(\\p{Ll}[\\p{L}\\p{M}\\p{N}]*)`, 'gu')

export function comMaiusculas(texto: string): string {
  return texto.replace(COMECO, (tudo, antes: string, palavra: string, onde: number) => {
    if (CASA.test(palavra)) return tudo
    if (texto.startsWith('://', onde + antes.length + palavra.length)) return tudo
    return antes + palavra[0].toLocaleUpperCase() + palavra.slice(1)
  })
}
