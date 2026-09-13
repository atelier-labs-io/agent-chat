# Agent Chat

Plataforma whitelabel de chat conversacional com agentes de IA. Backend em FastAPI (auth + admin + proxy para um serviço de agente externo) e frontend em React 19 + Vite + Tailwind v4 + shadcn/ui.

> Este repositório é uma base **whitelabel**. Para customizar a marca (nome, logos, cores, e-mails) consulte [BRANDING.md](./BRANDING.md).

## Estrutura

```
agent-chat/
├── backend/
│   ├── app/                # FastAPI app (PYTHONPATH=app, imports "bare")
│   │   ├── main.py
│   │   ├── routes/         # auth, chat (proxy), agent, group, analytics, message_feedback
│   │   ├── services/
│   │   ├── models/         # SQLAlchemy
│   │   ├── schemas/        # Pydantic
│   │   ├── admin/          # SQLAdmin em /admin
│   │   ├── alembic/
│   │   └── pyproject.toml
│   ├── Dockerfile
│   └── entrypoint.sh
├── frontend/               # React 19 + Vite + Tailwind v4 + shadcn/ui
│   ├── src/
│   ├── index.html
│   └── Dockerfile
├── nginx/                  # proxy opcional para produção
├── docker-compose.yml
├── Makefile
├── agent.env               # variáveis de ambiente (copie de .env.example)
├── BRANDING.md             # pontos de customização da marca
└── CLAUDE.md               # contexto técnico/arquitetural para Claude Code
```

## Início rápido (Docker)

```bash
cp .env.example agent.env
# edite agent.env com suas credenciais

make dev          # postgres + backend + frontend
make logs-backend # acompanhar logs
```

- Backend: <http://localhost:8002>
- Frontend (dev): <http://localhost:5173>
- Frontend (build): <http://localhost:3000>
- Admin SQLAdmin: <http://localhost:8002/admin>

## Desenvolvimento local sem Docker

### Backend (a partir de `backend/app/`)

```bash
cd backend/app
uv sync
uv run alembic upgrade head
uv run fastapi dev main.py        # :8000
```

> O `entrypoint.sh` define `PYTHONPATH=$(pwd)`, por isso os imports são *bare* (`from routes.auth import ...`). Não use `from app.routes.auth ...`.

### Frontend (a partir de `frontend/`)

```bash
cd frontend
npm install
npm run dev      # :5173
```

## Comandos úteis

```bash
# Backend
uv run ruff check .
uv run ruff format .
uv run pytest
uv run alembic revision --autogenerate -m "msg"

# Frontend
npm run lint
npm run build

# Make
make dev | make prod | make logs-backend | make exec-postgres
```

## Variáveis de ambiente

Ver [`.env.example`](./.env.example). Essenciais:

| Variável | Descrição |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `SECRET_KEY` | Chave HS256 para JWT (gerar uma forte em produção) |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | Expiração do access token (default 30) |
| `AGENT_CHAT_API_URL` | URL do serviço de agente externo (proxy de chat) |
| `AGENT_CHAT_TIMEOUT` | Timeout das chamadas ao agente externo |
| `CORS_ORIGINS` | Lista JSON de origens permitidas (vazia → regex `.*` em dev) |
| `EMAIL_ENABLED` | Habilita o envio de e-mails transacionais |
| `FRONTEND_URL` | URL pública do frontend (fallback para o link "Ir para o Chat" no admin) |
| `FRONTEND_URL_EMAIL` | URL pública do frontend (usada nos e-mails) |
| `AGENT_APP_ENVIRONMENT` | `production` → `fastapi run` com workers; senão `fastapi dev` |
| `AGENT_APP_NUMBER_WORKERS` | Nº de workers em produção (default 4) |
| `VITE_API_URL` | URL do backend visto pelo frontend (embutido no bundle em build time) |
| `VITE_GA_MEASUREMENT_ID` | (opcional) Google Analytics |
| `VITE_CLARITY_PROJECT_ID` | (opcional) Microsoft Clarity |

## Arquitetura — visão rápida

- **Auth**: JWT (HS256) — login, refresh, register, password setup tokens. `get_current_active_user` é a dependência compartilhada.
- **Chat**: o backend é um **proxy HTTP** para um serviço externo de agente (`AGENT_CHAT_API_URL`). Cada agente tem `app_name` + `api_token` no banco; o proxy injeta `Authorization: Bearer` e passa o usuário como `user_id = email`.
- **Admin**: SQLAdmin em `/admin`, exclusivo para `is_admin=True`. Reusa o JWT secret.
- **SSO chat → admin**: o endpoint `POST /auth/admin-session` gera um cookie HttpOnly *stateless* (JWT 8 h) que o SQLAdmin reconhece em `authenticate()` — sem depender de estado em memória, sobrevive a restarts e múltiplos workers. A Origin do chat é gravada em um cookie auxiliar `frontend_origin` para que o botão "Ir para o Chat" volte à URL correta independentemente da porta de dev.
- **Telemetria**: feedback (👍 / 👎 / regenerate + comentário) por mensagem AI; dashboard de analytics em `/analytics` (admin).

## Idioma

UI, mensagens de erro e mensagens de commit estão em **pt-BR**. Mantenha quando contribuir.

## Padrões de commit

Conventional Commits em pt-BR: `feat(chat): …`, `fix(auth): …`, `chore(makefile): …`.

## Contribuição

1. Fork ou crie um branch (`git checkout -b feat/nova-funcionalidade`).
2. Faça commits seguindo o padrão acima.
3. Abra um Pull Request descrevendo o que mudou e por quê.

## Licença

MIT — ver [LICENSE](./LICENSE) (se aplicável ao seu uso).
