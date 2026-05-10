from sqladmin import ModelView
from sqladmin.filters import BooleanFilter

from models.agents import AgentSuggestion


class AgentSuggestionAdmin(ModelView, model=AgentSuggestion):
    name = "Sugestão"
    name_plural = "Sugestões"
    icon = "fa-solid fa-lightbulb"

    column_list = [
        AgentSuggestion.id,
        AgentSuggestion.name,
        AgentSuggestion.agent_id,
        AgentSuggestion.is_active,
    ]

    column_searchable_list = [AgentSuggestion.name, AgentSuggestion.description]
    column_filters = [BooleanFilter(AgentSuggestion.is_active)]

    form_widget_args = {"description": {"rows": 4}}

    form_ajax_refs = {"agent": {"fields": ["name", "app_name"], "page_size": 10}}

    can_create = True
    can_edit = True
    can_delete = True
    can_export = True
