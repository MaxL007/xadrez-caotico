-- Os pacotes de óticoins pagos pelo Mercado Pago (src/catalogos/oticoins.json, worker/src/pagamentos.ts). Uma linha
-- por pedido: aberta quando o jogo cria o pagamento, paga quando o Mercado Pago confirma (e as óticoins entram, uma vez
-- só), devolvida se o pagamento for estornado depois. Sem dado de quem pagou: isso fica com o Mercado Pago.
CREATE TABLE compras_de_oticoins (
  id TEXT PRIMARY KEY,
  usuario_id TEXT NOT NULL,
  pacote TEXT NOT NULL,
  oticoins INTEGER NOT NULL,
  centavos INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'aberta',
  situacao_mp TEXT,
  preferencia_id TEXT,
  pagamento_id TEXT,
  criada_em INTEGER NOT NULL,
  paga_em INTEGER,
  conferida_em INTEGER
);
CREATE INDEX compras_de_oticoins_por_usuario ON compras_de_oticoins (usuario_id, criada_em);
