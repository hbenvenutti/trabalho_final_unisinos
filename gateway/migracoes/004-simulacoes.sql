-- Histórico de simulações (D4). As recomendações guardam o peso alvo usado, porque a carteira pode mudar depois.
CREATE TABLE simulacao (
    id uuid PRIMARY KEY,
    carteira_id uuid NOT NULL REFERENCES carteira (id) ON DELETE CASCADE,
    aporte_centavos bigint NOT NULL CHECK (aporte_centavos > 0),
    aporte_minimo_centavos bigint CHECK (aporte_minimo_centavos >= 0),
    versao_algoritmo varchar(20) NOT NULL,
    criada_em timestamptz NOT NULL
);

CREATE INDEX simulacao_por_carteira ON simulacao (carteira_id, criada_em);

CREATE TABLE recomendacao (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    simulacao_id uuid NOT NULL REFERENCES simulacao (id) ON DELETE CASCADE,
    posicao integer NOT NULL,
    codigo_ativo varchar(12) NOT NULL,
    aporte_centavos bigint NOT NULL CHECK (aporte_centavos >= 0),
    peso_alvo_pontos_base integer NOT NULL CHECK (peso_alvo_pontos_base BETWEEN 0 AND 10000),
    peso_antes_pontos_base integer NOT NULL CHECK (peso_antes_pontos_base BETWEEN 0 AND 10000),
    peso_depois_pontos_base integer NOT NULL CHECK (peso_depois_pontos_base BETWEEN 0 AND 10000),
    UNIQUE (simulacao_id, posicao)
);
