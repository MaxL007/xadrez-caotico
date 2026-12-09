-- O bônus do tutorial (pedido do usuário, 9/12): 20 óticoins pra quem termina as aulas da entrada do jogo, uma vez por
-- conta. A hora em que foi pago fica na conta: com ela, o pedido seguinte não paga de novo.
ALTER TABLE usuarios ADD COLUMN tutorial_pago_em INTEGER;
