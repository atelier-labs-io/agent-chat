# Imagem de produção do backend (Kubernetes): código e venv dentro da imagem.
# O backend/Dockerfile continua a servir o docker compose local (código por volume).
FROM python:3.13-slim
COPY --from=ghcr.io/astral-sh/uv:0.12.21 /uv /usr/local/bin/uv
ENV UV_PROJECT_ENVIRONMENT=/opt/.venv \
    UV_NO_SYNC=1 \
    PYTHONPATH=/app \
    PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1
WORKDIR /app
COPY backend/app/ ./
RUN uv sync --frozen --no-dev \
    && useradd --uid 1000 --create-home chat && chown -R chat:chat /app
USER 1000
EXPOSE 8000
# Igual ao entrypoint.sh em produção (fastapi run com N workers).
CMD ["sh", "-c", "exec uv run fastapi run main.py --port 8000 --workers \"${AGENT_APP_NUMBER_WORKERS:-4}\""]
