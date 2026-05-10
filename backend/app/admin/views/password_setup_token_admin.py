from models.password_setup_token import PasswordSetupToken
from sqladmin import ModelView


class PasswordSetupTokenAdmin(ModelView, model=PasswordSetupToken):
    name = "Token de Ativação"
    name_plural = "Tokens de Ativação"
    icon = "fa-solid fa-key"

    column_list = [
        PasswordSetupToken.id,
        PasswordSetupToken.user_id,
        PasswordSetupToken.token,
        PasswordSetupToken.is_used,
        PasswordSetupToken.expires_at,
        PasswordSetupToken.created_at,
    ]

    column_searchable_list = [PasswordSetupToken.token]

    column_sortable_list = [
        PasswordSetupToken.id,
        PasswordSetupToken.user_id,
        PasswordSetupToken.is_used,
        PasswordSetupToken.expires_at,
        PasswordSetupToken.created_at,
    ]

    can_create = False
    can_edit = False
    can_delete = True
    can_view_details = True
    can_export = True

    page_size = 20
