import os
from datetime import timedelta

from config.auth_settings import EMAIL_ENABLED
from config.database import get_db
from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.responses import JSONResponse
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from models.user import User
from schemas.agent import AgentSummary, SuggestionSummary
from schemas.user import (PasswordChange, RefreshTokenRequest, Token,
                          UserAgentInfo, UserCreate, UserCreateResponse, UserLogin,
                          UserResponse, UserUpdate, SetupPassword, SetupTokenResponse,
                          ForgotPassword)
from services.agent import AgentService
from services.auth import AuthService
from services.email import EmailService
from services.password_setup_token import PasswordSetupTokenService
from sqlalchemy.orm import Session

# Configuração do roteador
router = APIRouter(prefix="/auth", tags=["Authentication"])

# Configuração OAuth2
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/login")


# Dependency para obter usuário atual
async def get_current_user(
    token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)
) -> User:
    """Dependency para obter usuário atual através do token"""
    # Verificar e decodificar token
    token_data = AuthService.verify_token(token)

    # Buscar usuário no banco
    user = AuthService.get_user_by_id(db, token_data.user_id)

    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Usuário não encontrado",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Conta desativada"
        )

    return user


# Dependency para usuário ativo
async def get_current_active_user(
    current_user: User = Depends(get_current_user),
) -> User:
    """Dependency para garantir que usuário está ativo"""
    if not current_user.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Usuário inativo"
        )
    return current_user


async def get_current_admin_user(
    current_user: User = Depends(get_current_user),
) -> User:
    if not current_user.is_admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Acesso negado: privilégios de administrador são necessários",
        )
    return current_user


@router.post(
    "/register",
    response_model=UserCreateResponse,
    status_code=status.HTTP_201_CREATED,
)
async def register_user(user_data: UserCreate, db: Session = Depends(get_db)):
    """
    Registra um novo usuário no sistema.

    Comportamento:
    - **send_activation_email=true**: Cria o usuário sem senha e envia e-mail com link de ativação
      (requer EMAIL_ENABLED=true)
    - **send_activation_email=false** (default): Se a senha for enviada, ela é usada.
      Se não for enviada, gera uma senha aleatória e a retorna na resposta.
    """
    try:
        if user_data.send_activation_email:
            if not EMAIL_ENABLED:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Envio de email está desativado (EMAIL_ENABLED=false). "
                           "Não é possível enviar token de ativação.",
                )

            user = AuthService.create_user(
                db=db,
                email=user_data.email,
                first_name=user_data.first_name,
                last_name=user_data.last_name,
                password=None,
            )

            token = PasswordSetupTokenService.create_token(db, user.id)
            activation_link = PasswordSetupTokenService.build_activation_link(token.token)

            email_sent = await EmailService.send_activation_email(
                email=user.email,
                first_name=user.first_name,
                activation_link=activation_link,
            )

            return UserCreateResponse(
                user=UserResponse.from_orm(user),
                activation_email_sent=email_sent,
                message="Usuário criado. Link de ativação enviado por e-mail."
                if email_sent
                else "Usuário criado, mas houve falha ao enviar o e-mail de ativação.",
            )

        # Sem envio de e-mail — usa a senha informada ou gera uma
        generated_password = None
        password = user_data.password
        if not password:
            password = AuthService.generate_random_password()
            generated_password = password

        user = AuthService.create_user(
            db=db,
            email=user_data.email,
            first_name=user_data.first_name,
            last_name=user_data.last_name,
            password=password,
        )

        return UserCreateResponse(
            user=UserResponse.from_orm(user),
            generated_password=generated_password,
            message="Usuário criado com sucesso."
            if not generated_password
            else "Usuário criado com senha gerada automaticamente.",
        )

    except HTTPException:
        raise
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Erro interno do servidor",
        )


@router.post("/login", response_model=Token)
async def login_user(
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(get_db),
):
    """
    Autentica usuário e retorna token de acesso

    - **username**: Email do usuário
    - **password**: Senha do usuário
    """
    # Autenticar usuário (username é o email neste caso)
    user = AuthService.authenticate_user(
        db=db, email=form_data.username, password=form_data.password
    )

    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Email ou senha incorretos",
            headers={"WWW-Authenticate": "Bearer"},
        )

    # Criar tokens de acesso e refresh
    token_data = {"sub": user.email, "user_id": user.id}
    access_token_expires = timedelta(minutes=AuthService.get_token_expires_in() // 60)
    access_token = AuthService.create_access_token(
        data=token_data,
        expires_delta=access_token_expires,
    )
    refresh_token = AuthService.create_refresh_token(data=token_data)

    return Token(
        access_token=access_token,
        refresh_token=refresh_token,
        token_type="bearer",
        expires_in=AuthService.get_token_expires_in(),
        user=build_user_response(user, db),
    )


@router.post("/login-json", response_model=Token)
async def login_user_json(user_data: UserLogin, db: Session = Depends(get_db)):
    """
    Autentica usuário usando JSON e retorna token de acesso

    - **email**: Email do usuário
    - **password**: Senha do usuário
    """
    # Autenticar usuário
    user = AuthService.authenticate_user(
        db=db, email=user_data.email, password=user_data.password
    )

    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Email ou senha incorretos",
            headers={"WWW-Authenticate": "Bearer"},
        )

    # Criar tokens de acesso e refresh
    token_data = {"sub": user.email, "user_id": user.id}
    access_token_expires = timedelta(minutes=AuthService.get_token_expires_in() // 60)
    access_token = AuthService.create_access_token(
        data=token_data,
        expires_delta=access_token_expires,
    )
    refresh_token = AuthService.create_refresh_token(data=token_data)

    return Token(
        access_token=access_token,
        refresh_token=refresh_token,
        token_type="bearer",
        expires_in=AuthService.get_token_expires_in(),
        user=build_user_response(user, db),
    )


@router.get("/me", response_model=UserResponse)
async def get_current_user_profile(
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    """
    Retorna informações do perfil do usuário autenticado
    """
    return build_user_response(current_user, db)


@router.put("/me", response_model=UserResponse)
async def update_user_profile(
    user_update: UserUpdate,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    """
    Atualiza informações do perfil do usuário autenticado

    - **first_name**: Novo nome (opcional)
    - **last_name**: Novo sobrenome (opcional)
    - **email**: Novo email (opcional)
    """
    # Verificar se o e-mail já está em uso (se informado)
    if user_update.email and user_update.email != current_user.email:
        existing_user = AuthService.get_user_by_email(db, user_update.email)
        if existing_user:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Email já está em uso",
            )

    # Atualizar campos informados
    if user_update.email:
        current_user.email = user_update.email
    if user_update.first_name:
        current_user.first_name = user_update.first_name
    if user_update.last_name:
        current_user.last_name = user_update.last_name

    db.commit()
    db.refresh(current_user)

    return build_user_response(current_user, db)


@router.post("/change-password")
async def change_password(
    password_data: PasswordChange,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    """
    Altera a senha do usuário autenticado

    - **current_password**: Senha atual
    - **new_password**: Nova senha (mínimo 6 caracteres)
    """
    # Verificar senha atual
    if not AuthService.verify_password(
        password_data.current_password, current_user.hashed_password
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Senha atual incorreta",
        )

    # Atualizar senha
    current_user.hashed_password = AuthService.hash_password(password_data.new_password)

    # Remove flag de obrigatoriedade de troca de senha
    if current_user.must_change_password:
        current_user.must_change_password = False

    db.commit()

    return {"message": "Senha alterada com sucesso"}


@router.post("/logout")
async def logout_user(current_user: User = Depends(get_current_active_user)):
    """
    Endpoint de logout (informativo - o token deve ser removido no frontend)
    """
    return {"message": "Logout realizado com sucesso"}


@router.post("/admin-session")
async def create_admin_session(
    request: Request,
    current_user: User = Depends(get_current_admin_user),
):
    """
    Cria cookie HttpOnly stateless (JWT assinado) para auto-login no painel admin.
    Funciona com múltiplos workers/restarts pois não depende de estado em memória.
    Também grava a Origin do chat em um cookie auxiliar para que o painel saiba
    para onde voltar (independente da porta do frontend).
    """
    admin_token = AuthService.create_access_token(
        data={"sub": current_user.email, "user_id": current_user.id},
        expires_delta=timedelta(hours=8),
    )

    is_production = os.getenv("ENVIRONMENT", "development") == "production"

    # Origin do chat (ex.: http://localhost:5174). Cai para Referer se ausente.
    frontend_origin = request.headers.get("origin") or ""
    if not frontend_origin:
        referer = request.headers.get("referer", "")
        if referer:
            from urllib.parse import urlparse
            parsed = urlparse(referer)
            if parsed.scheme and parsed.netloc:
                frontend_origin = f"{parsed.scheme}://{parsed.netloc}"

    response = JSONResponse(content={"ok": True})
    response.set_cookie(
        key="admin_session",
        value=admin_token,
        httponly=True,
        secure=is_production,
        samesite="lax",
        max_age=28800,
        path="/admin",
    )
    if frontend_origin:
        response.set_cookie(
            key="frontend_origin",
            value=frontend_origin,
            httponly=False,
            secure=is_production,
            samesite="lax",
            max_age=28800,
            path="/admin",
        )

    return response


@router.post("/refresh", response_model=Token)
async def refresh_access_token(
    body: RefreshTokenRequest,
    db: Session = Depends(get_db),
):
    """
    Renova o access token usando um refresh token válido.
    Retorna novos access_token e refresh_token.
    """
    # Verificar refresh token
    token_data = AuthService.verify_refresh_token(body.refresh_token)

    # Buscar usuário
    user = AuthService.get_user_by_id(db, token_data.user_id)
    if user is None or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Usuário não encontrado ou inativo",
        )

    # Criar novos tokens
    token_payload = {"sub": user.email, "user_id": user.id}
    access_token_expires = timedelta(minutes=AuthService.get_token_expires_in() // 60)
    access_token = AuthService.create_access_token(
        data=token_payload,
        expires_delta=access_token_expires,
    )
    new_refresh_token = AuthService.create_refresh_token(data=token_payload)

    return Token(
        access_token=access_token,
        refresh_token=new_refresh_token,
        token_type="bearer",
        expires_in=AuthService.get_token_expires_in(),
        user=build_user_response(user, db),
    )


@router.get("/verify-token")
async def verify_token(
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    """
    Verifica se o token atual é válido
    """
    user_response = build_user_response(current_user, db)
    return {
        "valid": True,
        "user_id": current_user.id,
        "email": current_user.email,
        "first_name": current_user.first_name,
        "last_name": current_user.last_name,
        "agents": [agent.model_dump() for agent in user_response.agents],
    }


def build_user_response(user: User, db: Session) -> UserResponse:
    agents = []
    seen_agent_ids = set()

    # Agentes atribuídos diretamente ao usuário
    for user_agent in user.user_agents:
        if user_agent.agent and user_agent.agent.is_active:
            seen_agent_ids.add(user_agent.agent.id)
            suggestions = AgentService.list_agent_suggestions(db, user_agent.agent.id)
            suggestion_summaries = [
                SuggestionSummary(
                    id=s.id,
                    name=s.name,
                    description=s.description,
                )
                for s in suggestions
            ]
            agents.append(
                UserAgentInfo(
                    agent_id=user_agent.agent.id,
                    agent=AgentSummary(
                        id=user_agent.agent.id,
                        name=user_agent.agent.name,
                        app_name=user_agent.agent.app_name,
                        suggestions=suggestion_summaries,
                    ),
                    is_default=user_agent.is_default,
                )
            )

    # Agentes herdados dos grupos (calculados dinamicamente)
    from services.group import GroupService

    group_agents = GroupService.get_user_agents_from_groups(db, user.id)
    for agent in group_agents:
        if agent.id not in seen_agent_ids:
            suggestions = AgentService.list_agent_suggestions(db, agent.id)
            suggestion_summaries = [
                SuggestionSummary(
                    id=s.id,
                    name=s.name,
                    description=s.description,
                )
                for s in suggestions
            ]
            agents.append(
                UserAgentInfo(
                    agent_id=agent.id,
                    agent=AgentSummary(
                        id=agent.id,
                        name=agent.name,
                        app_name=agent.app_name,
                        suggestions=suggestion_summaries,
                    ),
                    is_default=False,
                )
            )

    user_response = UserResponse.from_orm(user)
    user_response.agents = agents
    return user_response


@router.post("/forgot-password")
async def forgot_password(data: ForgotPassword, db: Session = Depends(get_db)):
    """
    Envia e-mail de recuperação de senha (endpoint público, sem auth).
    Retorna sempre sucesso para não revelar se o e-mail existe no sistema.
    """
    if not EMAIL_ENABLED:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Envio de email está desativado.",
        )

    user = AuthService.get_user_by_email(db, data.email)

    if user and user.is_active:
        setup_token = PasswordSetupTokenService.create_token(db, user.id)

        activation_link = PasswordSetupTokenService.build_activation_link(setup_token.token)

        await EmailService.send_recovery_email(
            email=user.email,
            first_name=user.first_name,
            recovery_link=activation_link,
        )

    return {"message": "Se o e-mail existir no sistema, você receberá um link de recuperação."}


@router.get("/verify-setup-token", response_model=SetupTokenResponse)
async def verify_setup_token(token: str, db: Session = Depends(get_db)):
    """
    Verifica se o token de ativação é válido (endpoint público, sem auth)
    """
    setup_token = PasswordSetupTokenService.validate_token(db, token)
    if not setup_token:
        return SetupTokenResponse(valid=False)

    return SetupTokenResponse(
        valid=True,
        email=setup_token.user.email,
        first_name=setup_token.user.first_name,
    )


@router.post("/setup-password")
async def setup_password(data: SetupPassword, db: Session = Depends(get_db)):
    """
    Define a senha do usuário usando o token de ativação (endpoint público)
    """
    setup_token = PasswordSetupTokenService.validate_token(db, data.token)
    if not setup_token:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Token inválido ou expirado",
        )

    user = setup_token.user
    user.hashed_password = AuthService.hash_password(data.password)
    user.is_verified = True
    user.must_change_password = False

    PasswordSetupTokenService.invalidate_token(db, setup_token.id)
    db.commit()

    return {"message": "Senha definida com sucesso"}
