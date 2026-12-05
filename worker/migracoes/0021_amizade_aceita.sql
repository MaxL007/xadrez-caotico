-- Quem fez a amizade valer e quando (pedido do usuário, 5/12: quem convidou não ficava sabendo do aceite). `aceita_por`
-- é quem confirmou o pedido, ou quem abriu o link de alguém que já tinha convidado; o outro lado recebe o aviso no
-- aparelho e na tela inicial (`aceitouEm` na lista de amigos). O id fica no servidor, como todo id interno. As
-- amizades de antes ficam sem: não há o que avisar.
ALTER TABLE amizades ADD COLUMN aceita_em INTEGER;
ALTER TABLE amizades ADD COLUMN aceita_por TEXT;
