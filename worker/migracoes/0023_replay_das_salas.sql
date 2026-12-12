-- O replay das partidas com amigos (pedido do usuário, 12/12): o golpe de cada captura (o índice do lance → a habilidade
-- ou o golpe de sempre, como o servidor conferiu) e o que as peças de cada cor vestiam, gravados quando a partida acaba.
-- As partidas de antes ficam sem: o replay usa o que as peças vestem agora.
ALTER TABLE salas ADD COLUMN golpes TEXT;
ALTER TABLE salas ADD COLUMN vestimentas TEXT;
