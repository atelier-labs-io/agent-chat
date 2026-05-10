from sqladmin import ModelView
from sqladmin.filters import BooleanFilter

from models.agents import UserAgent


class UserAgentAdmin(ModelView, model=UserAgent):
    name = "Associação"
    name_plural = "Associações"
    icon = "fa-solid fa-link"

    column_list = [
        UserAgent.id,
        UserAgent.user_name,
        UserAgent.agent_name,
        UserAgent.is_default,
        UserAgent.created_at,
    ]

    column_labels = {
        UserAgent.user_name: "Utilizador",
        UserAgent.agent_name: "Agente",
    }

    form_ajax_refs = {
        "user": {"fields": ["email", "first_name"], "page_size": 10},
        "agent": {"fields": ["name", "app_name"], "page_size": 10},
    }

    column_filters = [BooleanFilter(UserAgent.is_default)]

    can_create = True
    can_edit = True
    can_delete = True
    can_export = True
