import os
from pathlib import Path

from starlette.staticfiles import StaticFiles

from admin.auth import AdminAuthBackend
from admin.custom import CustomAdmin
from admin.views import (
    AgentAdmin,
    AgentSuggestionAdmin,
    DashboardView,
    GroupAdmin,
    PasswordSetupTokenAdmin,
    RebrandingView,
    UserAdmin,
    UserAgentAdmin,
)
from config.database import engine


def create_admin(app):
    """Cria e configura o painel administrativo SQLAdmin"""
    admin_dir = Path(__file__).parent

    # Montar statics customizados
    app.mount(
        "/admin-assets",
        StaticFiles(directory=str(admin_dir / "statics")),
        name="admin_assets",
    )

    # Criar admin
    admin = CustomAdmin(
        app,
        engine,
        title="Agent Chat Admin",
        base_url="/admin",
        authentication_backend=AdminAuthBackend(
            secret_key=os.getenv("SECRET_KEY", "dev-secret-key")
        ),
        templates_dir=str(admin_dir / "templates"),
        # Endpoint dinâmico: serve o upload do rebranding ou o default estático
        logo_url="/api/branding/assets/logo_dark",
    )

    # Registrar views
    admin.add_view(DashboardView)
    admin.add_view(RebrandingView)
    admin.add_view(UserAdmin)
    admin.add_view(GroupAdmin)
    admin.add_view(AgentAdmin)
    admin.add_view(UserAgentAdmin)
    admin.add_view(AgentSuggestionAdmin)
    admin.add_view(PasswordSetupTokenAdmin)

    return admin
