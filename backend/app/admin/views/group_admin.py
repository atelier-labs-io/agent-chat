from sqladmin import ModelView
from sqladmin.filters import BooleanFilter

from models.groups import Group


class GroupAdmin(ModelView, model=Group):
    name = "Grupo"
    name_plural = "Grupos"
    icon = "fa-solid fa-users-rectangle"

    column_list = [
        Group.id,
        Group.name,
        Group.description,
        Group.is_active,
        Group.created_at,
    ]

    column_searchable_list = [Group.name, Group.description]
    column_filters = [BooleanFilter(Group.is_active)]
    column_sortable_list = [Group.id, Group.name, Group.created_at]

    form_excluded_columns = []
    form_widget_args = {"description": {"rows": 5}}

    form_ajax_refs = {
        "users": {
            "fields": ["email", "first_name"],
            "order_by": "email",
            "page_size": 10,
        },
        "agents": {
            "fields": ["name", "app_name"],
            "order_by": "name",
            "page_size": 10,
        },
    }

    can_create = True
    can_edit = True
    can_delete = True
    can_export = True
