// A densidade dos efeitos (pedido do usuário, 4/12: o jogo leve no celular fraco sem perder a jogabilidade). Na
// qualidade leve, os efeitos feitos de muitas partículas soltas (os pedaços do corte, a poeira e as lascas da marretada,
// as faíscas, o vento do Empurrão, os grãos do Caixão, os riscos da Presença) saem com cerca de metade delas: cada uma
// é um desenho a mais por quadro, e o efeito continua o mesmo, só menos cheio. O tabuleiro define pela qualidade.

let densidade = 1

export function definirDensidadeDosEfeitos(valor: number) {
  densidade = Math.min(1, Math.max(0.2, valor))
}

/** Quantas das `n` partículas de um efeito saem agora: na densidade da qualidade, nunca menos que `minimo`. */
export function naDensidade(n: number, minimo = 1): number {
  return Math.max(Math.min(n, minimo), Math.round(n * densidade))
}
