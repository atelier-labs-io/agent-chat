import os

from jinja2 import ChoiceLoader, FileSystemLoader
from sqladmin import Admin
from sqladmin.authentication import login_required
from sqlalchemy.orm import joinedload

from config.database import SessionLocal
from models.agents import Agent, AgentSuggestion, UserAgent
from models.groups import Group
from models.user import User


class CustomAdmin(Admin):
    """Admin customizado com dashboard e templates personalizados"""

    def __init__(self, *args, **kwargs):
        templates_dir = kwargs.pop("templates_dir", None)
        super().__init__(*args, **kwargs)
        if templates_dir:
            custom_loader = FileSystemLoader(templates_dir)
            self.templates.env.loader = ChoiceLoader(
                [custom_loader, self.templates.env.loader]
            )

    @login_required
    async def index(self, request):
        """Página inicial com estatísticas"""
        db = SessionLocal()
        try:
            stats = {
                "users_total": db.query(User).count(),
                "users_active": db.query(User).filter(User.is_active).count(),
                "agents_total": db.query(Agent).count(),
                "agents_active": db.query(Agent).filter(Agent.is_active).count(),
                "groups_total": db.query(Group).count(),
                "suggestions_total": db.query(AgentSuggestion).count(),
                "suggestions_active": db.query(AgentSuggestion)
                .filter(AgentSuggestion.is_active)
                .count(),
            }

            # Atividades recentes
            recent_users = (
                db.query(User).order_by(User.created_at.desc()).limit(5).all()
            )
            recent_associations = (
                db.query(UserAgent)
                .options(joinedload(UserAgent.user), joinedload(UserAgent.agent))
                .order_by(UserAgent.created_at.desc())
                .limit(5)
                .all()
            )
            recent_agents = (
                db.query(Agent).order_by(Agent.created_at.desc()).limit(5).all()
            )
            recent_groups = (
                db.query(Group).order_by(Group.created_at.desc()).limit(5).all()
            )
        finally:
            db.close()

        # Resolve a URL do frontend (independente da porta de dev).
        # Ordem: cookie do SSO → Referer → env → fallback do hostname com :5173.
        # Qualquer candidato que aponte para o próprio backend é ignorado.
        from urllib.parse import urlparse

        backend_netloc = request.url.netloc

        def origin_from(url: str | None) -> str:
            if not url:
                return ""
            parsed = urlparse(url)
            if not (parsed.scheme and parsed.netloc):
                return ""
            if parsed.netloc == backend_netloc:
                return ""  # aponta para o próprio backend → inútil
            return f"{parsed.scheme}://{parsed.netloc}"

        frontend_url = (
            origin_from(request.cookies.get("frontend_origin"))
            or origin_from(request.headers.get("referer"))
            or origin_from(os.getenv("FRONTEND_URL"))
        )
        if not frontend_url:
            # Último recurso: mesmo hostname do backend, mas com a porta padrão do Vite.
            host_only = backend_netloc.split(":")[0]
            frontend_url = f"http://{host_only}:5173"

        return await self.templates.TemplateResponse(
            request,
            "sqladmin/index.html",
            context={
                "stats": stats,
                "frontend_url": frontend_url,
                "recent_users": recent_users,
                "recent_associations": recent_associations,
                "recent_agents": recent_agents,
                "recent_groups": recent_groups,
            },
        )
