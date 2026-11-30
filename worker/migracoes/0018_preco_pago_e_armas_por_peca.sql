-- O preço pago em cada compra da Loja (pedido do usuário, 30/11: continuar vendo o preço depois de comprar). Daqui pra
-- frente a compra grava o preço (`comprarItem`). As de antes: as armas que vieram das conquistas (0017, gravadas com o
-- instante da conquista) não custaram nada; as outras ficam sem preço, e a Loja mostra o preço de hoje.
ALTER TABLE itens ADD COLUMN preco INTEGER;
UPDATE itens SET preco = 0
  WHERE EXISTS (SELECT 1 FROM conquistas c WHERE c.usuario_id = itens.usuario_id AND c.recebida_em = itens.comprado_em);

-- O cajado ficou só do bispo e o cristal só da rainha (pedido do usuário, 30/11). Quem pagou por um deles numa peça que
-- não o usa mais recebe as óticoins de volta (35, o preço de então; em 30/11 todos tinham vindo de conquistas, sem
-- custo), a compra sai e a arma que estava vestida volta a nada.
UPDATE usuarios SET oticoins = oticoins + (
    SELECT COALESCE(SUM(COALESCE(i.preco, 35)), 0) FROM itens i
    WHERE i.usuario_id = usuarios.id AND i.item IN ('q:arma:cajado', 'k:arma:cajado', 'b:arma:cristal', 'k:arma:cristal')
  )
  WHERE id IN (SELECT usuario_id FROM itens WHERE item IN ('q:arma:cajado', 'k:arma:cajado', 'b:arma:cristal', 'k:arma:cristal'));
DELETE FROM itens WHERE item IN ('q:arma:cajado', 'k:arma:cajado', 'b:arma:cristal', 'k:arma:cristal');
UPDATE usuarios SET personalizacao = json_remove(personalizacao, '$.q.arma')
  WHERE json_valid(personalizacao) AND json_extract(personalizacao, '$.q.arma') = 'cajado';
UPDATE usuarios SET personalizacao = json_remove(personalizacao, '$.k.arma')
  WHERE json_valid(personalizacao) AND json_extract(personalizacao, '$.k.arma') IN ('cajado', 'cristal');
UPDATE usuarios SET personalizacao = json_remove(personalizacao, '$.b.arma')
  WHERE json_valid(personalizacao) AND json_extract(personalizacao, '$.b.arma') = 'cristal';
