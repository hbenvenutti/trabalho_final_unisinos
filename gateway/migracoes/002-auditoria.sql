-- Trilha de auditoria (D4): quem, o quê e quando, sem valores financeiros nem dados pessoais.
-- Se o usuário for apagado, os registros ficam e deixam de apontar para ele.
CREATE TABLE auditoria (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    usuario_id uuid REFERENCES usuario (id) ON DELETE SET NULL,
    acao varchar(40) NOT NULL,
    recurso varchar(80) NOT NULL,
    registrada_em timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX auditoria_por_usuario ON auditoria (usuario_id);
