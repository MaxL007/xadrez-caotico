-- Os nomes passam a valer exatamente como foram escritos (pedido do usuário, 1/12: "Ana", "ana", "ana silva" e
-- "ana.silva" são nomes diferentes; o ID de jogador é que é único pra achar alguém). A coluna nome_busca, única, passa a
-- guardar o nome exato; a forma parecida de antes (sem acento, em minúsculas) vai pra nome_parecido, sem ser única: com
-- ela, entrar, recuperar a senha e convidar pelo nome ainda acham a conta quando só uma tem aquele nome parecido.
-- Os nomes de antes eram únicos na forma parecida, então são únicos também exatos (a troca não esbarra em ninguém).
ALTER TABLE usuarios ADD COLUMN nome_parecido TEXT;
UPDATE usuarios SET nome_parecido = nome_busca;
UPDATE usuarios SET nome_busca = nome;
CREATE INDEX usuarios_por_nome_parecido ON usuarios (nome_parecido);
