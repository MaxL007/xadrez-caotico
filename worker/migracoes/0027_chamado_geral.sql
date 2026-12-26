-- O chamado geral (worker/src/chamados.ts): um aviso pra todo mundo com os lembretes ligados, uma vez, de dia no aparelho
-- de cada um. Cada linha é um chamado, com o texto em CHAMADOS_GERAIS (push.ts) pelo id; vale até `vale_ate`.
CREATE TABLE chamados_gerais (
  id TEXT PRIMARY KEY,
  criado_em INTEGER NOT NULL,
  vale_ate INTEGER NOT NULL
);

-- o primeiro (pedido do usuário, 26/12: "mande uma primeira notificação assim que subir ao GitHub chamando os jogadores
-- para jogar uma partida"); dois dias, pra quem está de noite receber na manhã seguinte
INSERT INTO chamados_gerais (id, criado_em, vale_ate)
VALUES ('estreia', CAST(strftime('%s', 'now') AS INTEGER) * 1000, (CAST(strftime('%s', 'now') AS INTEGER) + 2 * 24 * 60 * 60) * 1000);
