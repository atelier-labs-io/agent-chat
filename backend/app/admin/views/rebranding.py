"""
Área de Rebranding — permite trocar nome, cores e imagens de marca
sem tocar em código nem fazer rebuild.
"""

import json
import logging

from sqladmin import BaseView, expose
from starlette.responses import RedirectResponse

from config.database import SessionLocal
from services.branding import (
    ASSET_KINDS,
    MAX_ASSET_BYTES,
    BrandingService,
)

logger = logging.getLogger(__name__)

ASSET_LABELS = {
    "logo_light": "Logo (fundo claro)",
    "logo_dark": "Logo (fundo escuro)",
    "icon": "Ícone / avatar da IA",
    "favicon": "Favicon",
}


def _flash(request, message: str, category: str = "success") -> None:
    request.session["_flash_message"] = json.dumps(
        {"message": message, "category": category}
    )


class RebrandingView(BaseView):
    """Página de rebranding dinâmico"""

    name = "Rebranding"
    icon = "fa-solid fa-palette"

    @expose("/rebranding", methods=["GET", "POST"])
    async def rebranding(self, request):
        db = SessionLocal()
        try:
            if request.method == "POST":
                return await self._handle_post(request, db)

            settings = BrandingService.get_settings(db)
            asset_meta = BrandingService.list_asset_meta(db)
            assets = []
            for kind in ASSET_KINDS:
                meta = asset_meta.get(kind)
                version = int(meta.updated_at.timestamp()) if meta else 0
                assets.append(
                    {
                        "kind": kind,
                        "label": ASSET_LABELS[kind],
                        "custom": meta is not None,
                        "mime": meta.mime if meta else None,
                        "size": meta.size if meta else None,
                        "preview_url": f"/api/branding/assets/{kind}?v={version}",
                    }
                )
            uploaded_logos = [a for a in assets if a["kind"].startswith("logo_")]
            logos_incomplete = (
                sum(1 for a in uploaded_logos if a["custom"]) == 1
            )

            return await self.templates.TemplateResponse(
                request,
                "sqladmin/rebranding.html",
                context={
                    "settings": settings,
                    "assets": assets,
                    "logos_incomplete": logos_incomplete,
                    "max_asset_mb": MAX_ASSET_BYTES // (1024 * 1024),
                },
            )
        finally:
            db.close()

    async def _handle_post(self, request, db):
        form = await request.form()
        action = form.get("action", "save")
        redirect = RedirectResponse(url="/admin/rebranding", status_code=302)

        if action == "reset":
            BrandingService.reset(db)
            _flash(request, "Branding reposto para os valores por defeito.")
            return redirect

        try:
            BrandingService.upsert_settings(
                db,
                app_name=form.get("app_name"),
                primary_color=form.get("primary_color"),
                secondary_color=form.get("secondary_color"),
                logo_scale=form.get("logo_scale"),
            )
            updated = []
            for kind in ASSET_KINDS:
                upload = form.get(f"asset_{kind}")
                if upload is None or isinstance(upload, str) or not upload.filename:
                    continue
                content = await upload.read()
                BrandingService.upsert_asset(
                    db, kind, content, upload.content_type or ""
                )
                updated.append(ASSET_LABELS[kind])
        except ValueError as exc:
            db.rollback()
            _flash(request, str(exc), category="error")
            return redirect

        message = "Branding guardado."
        if updated:
            message += f" Imagens atualizadas: {', '.join(updated)}."
        _flash(request, message)
        return redirect
