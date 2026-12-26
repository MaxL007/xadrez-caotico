-- Os pacotes de óticoins pelo Mercado Pago saíram do jogo (pedido do usuário, 26/12: "por enquanto vamos retirar essa
-- parte de comprar óticoins da loja, e apague os registros que vinculem esses dados de Mercado Pago e o jogo"). A tabela
-- da 0028 sai inteira, com os pedidos e os números de preferência e de pagamento do Mercado Pago. As óticoins que já
-- tinham entrado nas contas ficam.
DROP TABLE IF EXISTS compras_de_oticoins;
-- E as contagens do limite das compras (por conta) e dos avisos do Mercado Pago (pelo endereço de quem chamou).
DELETE FROM tentativas WHERE chave LIKE 'compra-oticoins:%' OR chave LIKE 'aviso-mp:%';
