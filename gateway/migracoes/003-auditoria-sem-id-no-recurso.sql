-- A exportação gravava o id do usuário no recurso, que sobreviveria à exclusão da conta.
UPDATE auditoria SET recurso = 'dados' WHERE acao = 'dados.exportados';
