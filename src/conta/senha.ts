// A senha nunca sai do aparelho: daqui vai só uma chave derivada dela. A conta é lenta de propósito
// (600 mil rodadas, o recomendado pela OWASP pra PBKDF2-SHA256): é isso que torna caro testar senhas.
// O servidor completa a proteção com um segredo dele (ver worker/src/conta.ts).

const RODADAS = 600000

/** Igual a `nomeParecido` do servidor: sem acento e em minúsculas. É o sal da chave e fica assim mesmo com os nomes
 * exatos (1/12: "Ana" e "ana" são contas diferentes): mudar o sal invalidaria as senhas de todo mundo, e cada conta já
 * tem o sal próprio no servidor. */
export function nomeDeBusca(nome: string): string {
  return nome
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .trim()
    .toLowerCase()
}

export async function derivarChave(nome: string, senha: string): Promise<string> {
  const codificador = new TextEncoder()
  const base = await crypto.subtle.importKey('raw', codificador.encode(senha.normalize('NFC')), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', iterations: RODADAS, salt: codificador.encode(`xadrez-caotico:v1:${nomeDeBusca(nome)}`) },
    base,
    256,
  )
  return btoa(String.fromCharCode(...new Uint8Array(bits)))
}
