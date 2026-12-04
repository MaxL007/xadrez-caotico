-- Os bilhetes de reserva (pedido do usuário, 4/12: a vitória jogada sem internet não pagava óticoins). Enquanto há
-- conexão, o aparelho guarda alguns bilhetes emitidos aqui; a partida contra a máquina que começa sem internet usa um
-- deles no lugar do bilhete do começo. Quando a vitória chega, o servidor confere que o bilhete é desta conta e ainda
-- não foi usado por outra partida, e marca a partida nele (`partida_id`). O aparelho descarta os que usou em partidas
-- que não venceu (`partida_id` vazio), pra liberar a vaga de um novo.
CREATE TABLE IF NOT EXISTS bilhetes_reserva (
  id TEXT PRIMARY KEY,
  usuario_id TEXT NOT NULL,
  criado_em INTEGER NOT NULL,
  partida_id TEXT
);

CREATE INDEX IF NOT EXISTS bilhetes_reserva_por_usuario ON bilhetes_reserva (usuario_id, partida_id, criado_em);
