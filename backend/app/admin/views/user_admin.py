import json
import logging

from config.auth_settings import EMAIL_ENABLED
from config.database import SessionLocal
from models.user import User
from services.auth import AuthService
from services.email import EmailService
from services.password_setup_token import PasswordSetupTokenService
from sqladmin import ModelView, action
from sqladmin.filters import BooleanFilter
from starlette.requests import Request
from starlette.responses import RedirectResponse

logger = logging.getLogger(__name__)


class UserAdmin(ModelView, model=User):
    name = "Utilizador"
    name_plural = "Utilizadores"
    icon = "fa-solid fa-user"

    column_list = [
        User.id,
        User.email,
        User.first_name,
        User.last_name,
        User.group_names,
        User.is_active,
        User.is_admin,
        User.created_at,
    ]

    column_searchable_list = [User.email, User.first_name, User.last_name]

    column_filters = [
        BooleanFilter(User.is_active),
        BooleanFilter(User.is_admin),
        BooleanFilter(User.must_change_password),
    ]

    column_sortable_list = [User.id, User.email, User.created_at]

    column_labels = {
        User.must_change_password: "Enviar token de ativação",
        User.group_names: "Grupos",
    }

    column_details_exclude_list = [User.hashed_password, User.user_agents]
    form_excluded_columns = [
        User.hashed_password,
        User.user_agents,
        User.password_setup_tokens,
        User.created_at,
        User.updated_at,
        User.is_verified,
    ]

    form_args = {
        "must_change_password": {
            "label": "Gerar e enviar token de ativação",
        },
    }

    form_ajax_refs = {
        "groups": {
            "fields": ["name"],
            "order_by": "name",
            "page_size": 10,
        }
    }

    can_create = True
    can_edit = True
    can_delete = True
    can_view_details = True
    can_export = True

    page_size = 20

    async def on_model_change(self, data, model, is_created, request):
        """Hook executado antes de salvar o modelo"""
        if not is_created:
            return

        send_activation = data.get("must_change_password", False)

        if send_activation:
            logger.info(f"[UserAdmin] Criando utilizador com ativação por email: {model.email}")
            model.hashed_password = None
            model.is_verified = False
            request.state.send_activation = True
        else:
            password = AuthService.generate_random_password()
            logger.info(f"[UserAdmin] Criando utilizador com senha gerada: {model.email}")
            model.hashed_password = AuthService.hash_password(password)
            model.is_verified = True
            model.must_change_password = False
            request.state.send_activation = False
            request.state.generated_password = password


    async def after_model_change(self, data, model, is_created, request):
        """Hook executado após salvar o modelo"""
        if not is_created:
            return

        send_activation = getattr(request.state, "send_activation", False)
        if send_activation and not EMAIL_ENABLED:
            db = SessionLocal()
            try:
                db.query(User).filter(User.id == model.id).delete()
                db.commit()
            finally:
                db.close()
            logger.warning(
                f"[UserAdmin] Tentativa de enviar token de ativação para {model.email}, "
                f"mas o envio de email está desativado."
            )
            flash_data = json.dumps(
                {
                    "message": (
                        "Utilizador não pode ser criado, porque o envio de email está desativado. "
                        "Defina EMAIL_ENABLED=true para ativar ou crie o utilizador sem a geração de token"
                        " para gerar password aleatória."
                    ),
                    "category": "error",
                }
            )
            request.session["_flash_message"] = flash_data
            return
        
        if send_activation:
            db = SessionLocal()
            try:
                token = PasswordSetupTokenService.create_token(db, model.id)
                activation_link = PasswordSetupTokenService.build_activation_link(token.token)

                email_sent = await EmailService.send_activation_email(
                    email=model.email,
                    first_name=model.first_name,
                    activation_link=activation_link,
                )

                if email_sent:
                    message = (
                        f"Utilizador criado com sucesso! "
                        f"Link de ativação enviado para '{model.email}'."
                    )
                else:
                    message = (
                        f"Utilizador criado, mas falha ao enviar email "
                        f"de ativação para '{model.email}'."
                    )
            finally:
                db.close()

            flash_data = json.dumps({"message": message, "category": "success"})
        else:
            password = getattr(request.state, "generated_password", None)
            message = (
                f"Utilizador '{model.email}' criado com sucesso! "
                f"Senha gerada: {password}"
            )
            flash_data = json.dumps({"message": message, "category": "success"})

        request.session["_flash_message"] = flash_data

    @action(
        name="send_activation_email",
        label="Reenviar Link de Ativação",
        confirmation_message="Enviar novo link de ativação para os utilizadores selecionados?",
        add_in_detail=EMAIL_ENABLED,
        add_in_list=EMAIL_ENABLED,
    )
    async def action_send_activation_email(self, request: Request):
        """Cria novo token e envia email de ativação"""
        if not EMAIL_ENABLED:
            flash_data = json.dumps(
                {
                    "message": "Envio de email está desativado. Defina EMAIL_ENABLED=true para ativar.",
                    "category": "error",
                }
            )
            request.session["_flash_message"] = flash_data
            return RedirectResponse(
                request.url_for("admin:list", identity=self.identity),
                status_code=302,
            )

        pks = request.query_params.get("pks", "").split(",")
        pks = [pk for pk in pks if pk]

        if not pks:
            return RedirectResponse(
                request.url_for("admin:list", identity=self.identity),
                status_code=302,
            )

        db = SessionLocal()
        try:
            success_count = 0
            error_count = 0

            for pk in pks:
                try:
                    user_id = int(pk)
                    user = db.query(User).filter(User.id == user_id).first()

                    if not user:
                        logger.warning(f"[UserAdmin] Utilizador {pk} não encontrado")
                        error_count += 1
                        continue

                    token = PasswordSetupTokenService.create_token(db, user_id)
                    activation_link = PasswordSetupTokenService.build_activation_link(token.token)

                    email_sent = await EmailService.send_activation_email(
                        email=user.email,
                        first_name=user.first_name,
                        activation_link=activation_link,
                    )

                    if email_sent:
                        success_count += 1
                        logger.info(
                            f"[UserAdmin] Link de ativação enviado para {user.email}"
                        )
                    else:
                        error_count += 1
                        logger.error(
                            f"[UserAdmin] Falha ao enviar email para {user.email}"
                        )

                except (ValueError, Exception) as e:
                    error_count += 1
                    logger.error(f"[UserAdmin] Erro ao processar utilizador {pk}: {e}")

            if success_count > 0 and error_count == 0:
                flash_data = json.dumps(
                    {
                        "message": f"Link de ativação enviado para {success_count} utilizador(es)",
                        "category": "success",
                    }
                )
            elif success_count > 0 and error_count > 0:
                flash_data = json.dumps(
                    {
                        "message": f"Enviado para {success_count}, falhou para {error_count} utilizador(es)",
                        "category": "warning",
                    }
                )
            else:
                flash_data = json.dumps(
                    {
                        "message": "Falha ao enviar emails. Verifique as configurações SMTP.",
                        "category": "error",
                    }
                )

            request.session["_flash_message"] = flash_data

        finally:
            db.close()

        return RedirectResponse(
            request.url_for("admin:list", identity=self.identity),
            status_code=302,
        )
