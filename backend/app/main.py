import logging
import os
import time

from fastapi import FastAPI, HTTPException, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from fastapi.responses import JSONResponse
from starlette.middleware.sessions import SessionMiddleware

from admin import create_admin
from routes.agent import router, suggestion_router, user_agent_router
from routes.analytics import router as analytics_router
from routes.auth import router as auth_router
from routes.branding import router as branding_router
from routes.chat import router as chat_router
from routes.group import router as group_router
from routes.group import user_group_router
from routes.message_feedback import router as message_feedback_router

# Configuração de logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


# Criar aplicação FastAPI
app = FastAPI(
    title="Agent Chat API",
    description="API de autenticação para o sistema Agent Chat",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
)

# Configuração CORS — allow_origin_regex=".*" reflete qualquer Origin no header
# (compatível com allow_credentials, ao contrário de allow_origins=["*"]).
# Para restringir em produção, troca para allow_origins=[...] com a lista exata.
app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=".*",
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)

# Middleware de segurança para hosts confiáveis
app.add_middleware(
    TrustedHostMiddleware,
    # allowed_hosts=["localhost", "127.0.0.1", "*.localhost"],
    allowed_hosts=["*"],
)

# Middleware de sessão (necessário para SQLAdmin)
app.add_middleware(
    SessionMiddleware,
    secret_key=os.getenv("SECRET_KEY", "dev-secret-key"),
)


# Middleware para forçar HTTPS scheme quando atrás de reverse proxy
# Garante que o SQLAdmin gere URLs com https:// nos formulários
@app.middleware("http")
async def force_https_scheme(request: Request, call_next):
    if request.headers.get("x-forwarded-proto") == "https":
        request.scope["scheme"] = "https"
    return await call_next(request)


# Inicializa SQLAdmin
admin = create_admin(app)


# Middleware para logging de requisições
@app.middleware("http")
async def log_requests(request: Request, call_next):
    start_time = time.time()

    # Log da requisição
    logger.info(
        f"Requisição: {request.method} {request.url} "
        f"| scheme={request.scope.get('scheme')} "
        f"| x-forwarded-proto={request.headers.get('x-forwarded-proto', 'N/A')}"
    )

    response = await call_next(request)

    # Log da resposta
    process_time = time.time() - start_time
    logger.info(f"Resposta: {response.status_code} - Tempo: {process_time:.4f}s")

    return response


# Middleware para tratamento de erros globais
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.error(f"Erro não tratado: {exc}")
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": "Erro interno do servidor"},
    )


# Middleware para tratamento de erros HTTP
@app.exception_handler(HTTPException)
async def http_exception_handler(request: Request, exc: HTTPException):
    return JSONResponse(status_code=exc.status_code, content={"detail": exc.detail})


# Incluir rotas de autenticação
app.include_router(auth_router)

# Incluir rotas de chat
app.include_router(chat_router)

app.include_router(router)

app.include_router(user_agent_router)

app.include_router(suggestion_router)

app.include_router(group_router)

app.include_router(user_group_router)

app.include_router(message_feedback_router)

app.include_router(analytics_router)

app.include_router(branding_router)


# Rota de health check
@app.get("/health", tags=["Health"])
async def health_check():
    """
    Endpoint para verificar se a API está funcionando
    """
    return {
        "status": "ok",
        "message": "Agent Chat API está funcionando",
        "version": "1.0.0",
    }


# Rota raiz
@app.get("/", tags=["Root"])
async def root():
    """
    Endpoint raiz da API
    """
    return {
        "message": "Bem-vindo à API do Agent Chat",
        "docs": "/docs",
        "redoc": "/redoc",
        "health": "/health",
    }


# Configurações de segurança adiccionais
@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response = await call_next(request)

    # Headers de segurança
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["X-XSS-Protection"] = "1; mode=block"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"

    return response
