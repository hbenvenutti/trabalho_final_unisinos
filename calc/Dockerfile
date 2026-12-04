FROM python:3.12-slim AS base

WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1


FROM base AS testes

COPY requirements.txt requirements-dev.txt ./

RUN pip install --no-cache-dir -r requirements-dev.txt

COPY . .

USER nobody

CMD ["pytest", "-q", "-p", "no:cacheprovider"]


FROM base AS servico

COPY requirements.txt ./

RUN pip install --no-cache-dir -r requirements.txt

COPY motor_de_calculo ./motor_de_calculo

USER nobody

CMD ["uvicorn", "motor_de_calculo.api.principal:aplicacao", "--host", "0.0.0.0", "--port", "8000"]
