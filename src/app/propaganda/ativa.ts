// O modo de gravar o vídeo de propaganda (pedido do usuário, 16/12): `?propaganda` no endereço. O jogo abre como
// sempre, mas o painel do vídeo cobre a tela, o tabuleiro desenha no tamanho do vídeo e as configurações ficam as do
// vídeo (a qualidade alta, o som ligado e todo o movimento), sem gravar nada nas da pessoa. Este arquivo é pequeno de
// propósito: o resto do modo só é baixado quando ele está ligado.

export const PROPAGANDA = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('propaganda')
