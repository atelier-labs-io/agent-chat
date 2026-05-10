from sqladmin import ModelView
from sqladmin.filters import BooleanFilter

from models.agents import Agent


class AgentAdmin(ModelView, model=Agent):
    name = "Agente"
    name_plural = "Agentes"
    icon = "fa-solid fa-robot"

    column_list = [
        Agent.id,
        Agent.name,
        Agent.app_name,
        Agent.api_url,
        Agent.is_active,
        Agent.default_timeout,
        Agent.max_retries,
    ]

    column_formatters = {
        Agent.api_token: lambda m, a: "***" + m.api_token[-4:] if m.api_token else ""
    }

    column_searchable_list = [Agent.name, Agent.app_name, Agent.description]
    column_filters = [BooleanFilter(Agent.is_active)]

    column_details_exclude_list = [Agent.user_agents]
    form_excluded_columns = [Agent.user_agents]
    form_widget_args = {"api_token": {"type": "password"}, "description": {"rows": 5}}

    form_ajax_refs = {
        "groups": {
            "fields": ["name"],
            "order_by": "name",
            "page_size": 10,
        },
    }

    can_create = True
    can_edit = True
    can_delete = True
    can_export = True
