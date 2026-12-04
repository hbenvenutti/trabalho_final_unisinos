-- Carteira de exemplo do usuário de demonstração, com códigos de ativo fictícios.
-- A variável usuario_demo é o identificador do usuário no Keycloak, informado por aplicar-seed.sh.
INSERT INTO usuario (id)
VALUES (:'usuario_demo')
ON CONFLICT (id) DO NOTHING;

INSERT INTO carteira (id, usuario_id, nome)
VALUES ('d0000000-0000-4000-8000-000000000001', :'usuario_demo', 'Carteira de exemplo')
ON CONFLICT (id) DO NOTHING;

INSERT INTO ativo (carteira_id, posicao, codigo, valor_atual_centavos, peso_alvo_pontos_base)
VALUES
    ('d0000000-0000-4000-8000-000000000001', 0, 'ACAO-A', 450000, 3000),
    ('d0000000-0000-4000-8000-000000000001', 1, 'ACAO-B', 150000, 2000),
    ('d0000000-0000-4000-8000-000000000001', 2, 'FUNDO-C', 250000, 2500),
    ('d0000000-0000-4000-8000-000000000001', 3, 'TITULO-D', 150000, 2500)
ON CONFLICT (carteira_id, codigo) DO NOTHING;
