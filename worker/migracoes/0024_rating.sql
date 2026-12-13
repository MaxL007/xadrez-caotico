-- O rating das partidas ranqueadas (pedido do usuário, 13/12): o Elo de cada conta e quantas partidas ranqueadas ela
-- já jogou (as primeiras mudam mais e aparecem como provisórias). Só a partida ranqueada do adversário automático conta.
ALTER TABLE usuarios ADD COLUMN rating INTEGER NOT NULL DEFAULT 1200;
ALTER TABLE usuarios ADD COLUMN partidas_ranqueadas INTEGER NOT NULL DEFAULT 0;

-- A fila separa quem procura uma ranqueada de quem procura uma clássica (sem rating).
ALTER TABLE fila ADD COLUMN ranqueada INTEGER NOT NULL DEFAULT 0;
DROP INDEX IF EXISTS fila_por_ritmo;
CREATE INDEX fila_por_modo ON fila(ritmo, ranqueada, sala_codigo, entrou_em);

-- A sala ranqueada guarda o rating de cada um no começo e o quanto mudou no fim (nulo: não contou, porque foi
-- abandonada antes de cada um jogar ou porque a mesma dupla já passou do limite do dia).
ALTER TABLE salas ADD COLUMN ranqueada INTEGER NOT NULL DEFAULT 0;
ALTER TABLE salas ADD COLUMN rating_brancas INTEGER;
ALTER TABLE salas ADD COLUMN rating_pretas INTEGER;
ALTER TABLE salas ADD COLUMN variacao_brancas INTEGER;
ALTER TABLE salas ADD COLUMN variacao_pretas INTEGER;
