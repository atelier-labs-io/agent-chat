import json

from config.database import SessionLocal
from models.user import User
from services.auth import AuthService
from sqladmin.authentication import AuthenticationBackend
from starlette.requests import Request


def add_login_error(request: Request, message: str):
    """Adiciona uma mensagem de erro de login na sessão"""
    flash_data = json.dumps({"message": message, "category": "error"})
    request.session["_flash_message"] = flash_data


class AdminAuthBackend(AuthenticationBackend):
    async def login(self, request: Request) -> bool:
        form = await request.form()

        # Tenta diferentes nomes de campos que o SQLAdmin pode usar
        username = form.get("username") or form.get("email")
        password = form.get("password")

        if not username or not password:
            add_login_error(request, "Por favor, preencha o email e a senha.")
            return False

        db = SessionLocal()
        try:
            # Primeiro verifica se o usuário existe
            user = db.query(User).filter_by(email=username).first()

            if not user:
                add_login_error(request, "Email ou senha incorretos.")
                return False

            # Verifica a senha
            if not AuthService.verify_password(password, user.hashed_password):
                add_login_error(request, "Email ou senha incorretos.")
                return False

            # Verifica se está ativo
            if not user.is_active:
                add_login_error(request, "Esta conta está desativada.")
                return False

            # Verifica se é admin
            if not user.is_admin:
                add_login_error(
                    request,
                    "Acesso negado. Apenas administradores podem acessar o painel de administração.",
                )
                return False

            # Login bem-sucedido - cria token JWT para a sessão
            token = AuthService.create_access_token(
                data={"sub": username, "user_id": user.id}
            )
            request.session.update({"token": token})
            return True

        except Exception:
            add_login_error(request, "Erro ao processar o login. Tente novamente.")
            return False
        finally:
            db.close()

    async def logout(self, request: Request) -> bool:
        request.session.clear()
        return True

    async def authenticate(self, request: Request) -> bool:
        # 1. Cookie HttpOnly stateless (JWT) — SSO a partir do chat
        admin_session_token = request.cookies.get("admin_session")
        if admin_session_token:
            db = SessionLocal()
            try:
                token_data = AuthService.verify_token(admin_session_token)
                user = db.query(User).filter_by(email=token_data.email).first()
                if user and user.is_admin and user.is_active:
                    return True
            except Exception:
                pass
            finally:
                db.close()

        # 2. Fallback: token na sessão (login manual via formulário SQLAdmin)
        token = request.session.get("token")

        if not token:
            return False

        db = SessionLocal()
        try:
            token_data = AuthService.verify_token(token)
            user = db.query(User).filter_by(email=token_data.email).first()
            return user and user.is_admin
        except Exception:
            return False
        finally:
            db.close()
