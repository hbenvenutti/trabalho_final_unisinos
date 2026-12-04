-- Modelo de dados do D4. Nome, e-mail e demais dados pessoais ficam somente no Keycloak.
CREATE TABLE usuario (
    id uuid PRIMARY KEY,
    criado_em timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE carteira (
    id uuid PRIMARY KEY,
    usuario_id uuid NOT NULL REFERENCES usuario (id) ON DELETE CASCADE,
    nome varchar(80) NOT NULL,
    criada_em timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX carteira_por_usuario ON carteira (usuario_id);

CREATE TABLE ativo (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    carteira_id uuid NOT NULL REFERENCES carteira (id) ON DELETE CASCADE,
    posicao integer NOT NULL,
    codigo varchar(12) NOT NULL,
    valor_atual_centavos bigint NOT NULL CHECK (valor_atual_centavos >= 0),
    peso_alvo_pontos_base integer NOT NULL CHECK (peso_alvo_pontos_base BETWEEN 0 AND 10000),
    UNIQUE (carteira_id, codigo)
);
