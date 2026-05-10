FROM python:3.13-slim

RUN pip install uv

ENV UV_PROJECT_ENVIRONMENT=/opt/.venv

WORKDIR /app

COPY /app/pyproject.toml /app/uv.lock /app/entrypoint.sh ./

RUN uv sync --frozen --no-dev

RUN chmod +x /app/entrypoint.sh


CMD ["bash", "entrypoint.sh"]