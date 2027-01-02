-- O aceite dos termos de uso e da privacidade (src/textos/termos.ts, privacidade.ts): a versão (a data dos textos,
-- VERSAO_DOS_TERMOS em src/textos/responsavel.ts) e quando a conta aceitou. Ao criar a conta e, nas contas que já
-- existem, pelo aviso da tela inicial (POST /termos/aceitar). As contas de antes ficam sem (NULL) e veem o aviso.
ALTER TABLE usuarios ADD COLUMN termos_versao TEXT;
ALTER TABLE usuarios ADD COLUMN termos_aceitos_em INTEGER;
