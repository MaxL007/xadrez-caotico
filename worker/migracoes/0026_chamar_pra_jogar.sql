-- O chamado pra jogar (pedido do usuário, 26/12): um aviso com o jogo fechado pra quem não abre o jogo há umas horas,
-- no máximo um a cada 12 horas (worker/src/chamados.ts).
--
-- `aberto_em` é a última vez que o jogo esteve aberto e à vista (a presença grava junto com o `visto_em`, que volta a 0
-- quando a pessoa sai e não serve pra isso). Começa com o último uso da sessão, que é de até um dia antes.
-- `chamado_em` é o último chamado mandado.
ALTER TABLE usuarios ADD COLUMN aberto_em INTEGER;
ALTER TABLE usuarios ADD COLUMN chamado_em INTEGER;
UPDATE usuarios SET aberto_em = (SELECT MAX(usada_em) FROM sessoes WHERE sessoes.usuario_id = usuarios.id);

-- O fuso do aparelho (os minutos do getTimezoneOffset: 180 no horário de Brasília), pra chamar só de dia, e se a pessoa
-- quer os lembretes neste aparelho (as Configurações; os outros avisos continuam).
ALTER TABLE inscricoes_push ADD COLUMN fuso INTEGER;
ALTER TABLE inscricoes_push ADD COLUMN lembretes INTEGER NOT NULL DEFAULT 1;
