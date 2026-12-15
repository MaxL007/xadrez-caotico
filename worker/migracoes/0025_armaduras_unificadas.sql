-- As armaduras numa compra só, que vale pras seis peças (pedido do usuário, 15/12): o item passa a ser
-- 'todas:parte:opção', com o preço novo (`armaduras` no catálogo, a metade da soma dos seis preços de antes). Quem já
-- tinha comprado uma armadura pra alguma peça fica com ela em todas: ganha o item novo, com a data da primeira compra e
-- o que pagou somado (o que a Loja mostra em "Comprado"). As compras antigas, de uma peça só, ficam como estão (o
-- servidor também as aceita), e nada é devolvido.
INSERT OR IGNORE INTO itens (usuario_id, item, comprado_em, preco)
  SELECT usuario_id, 'todas:' || substr(item, 3), MIN(comprado_em), SUM(preco) FROM itens
  WHERE substr(item, 1, 2) IN ('p:', 'r:', 'n:', 'b:', 'q:', 'k:')
    AND substr(item, 3) IN (
      'cabeca:elmo', 'cabeca:palha', 'cabeca:serpente', 'cabeca:lunar', 'ombros:placas', 'ombros:espinhos',
      'maos:manoplas', 'maos:garras', 'peito:brasao', 'calca:grevas', 'botas:ferro'
    )
  GROUP BY usuario_id, substr(item, 3);
