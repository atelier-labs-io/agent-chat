"""
Rotas públicas de branding dinâmico — consumidas pelo frontend e pelo SQLAdmin.
Sem autenticação: a Home e o Login (públicos) precisam da marca.
"""

import logging

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from config.database import get_db
from schemas.branding import BrandingPublicResponse
from services.branding import ASSET_KINDS, DEFAULT_ASSET_FILES, BrandingService

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/branding", tags=["Branding"])


@router.get("", response_model=BrandingPublicResponse)
async def get_branding(response: Response, db: Session = Depends(get_db)):
    """Configuração de marca ativa (nome, cores e URLs versionadas dos assets)."""
    response.headers["Cache-Control"] = "no-store"
    return BrandingService.build_public_payload(db)


@router.get("/assets/{kind}")
async def get_branding_asset(
    kind: str, request: Request, db: Session = Depends(get_db)
):
    """Imagem de marca: bytes do banco se enviada, senão o arquivo padrão."""
    if kind not in ASSET_KINDS:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tipo de imagem desconhecido",
        )

    asset = BrandingService.get_asset(db, kind)
    if not asset:
        default_file = DEFAULT_ASSET_FILES[kind]
        if not default_file.is_file():
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Imagem não encontrada",
            )
        # Sem versão na URL quando serve o default → cache curta revalidável
        return FileResponse(
            default_file, headers={"Cache-Control": "no-cache"}
        )

    etag = f'"{int(asset.updated_at.timestamp())}"'
    versioned = "v" in request.query_params
    headers = {
        # Cache imutável só nas URLs versionadas (?v=epoch, usadas pelo
        # frontend). O SQLAdmin consome as URLs sem versão (logo_url, favicon,
        # login) — essas revalidam por ETag para refletirem novos uploads.
        "Cache-Control": (
            "public, max-age=31536000, immutable" if versioned else "no-cache"
        ),
        "ETag": etag,
        "X-Content-Type-Options": "nosniff",
    }
    if asset.mime == "image/svg+xml":
        # SVG enviado pelo usuário em um endpoint público: nunca executar scripts
        headers["Content-Security-Policy"] = "script-src 'none'; sandbox"

    if request.headers.get("if-none-match") == etag:
        return Response(status_code=status.HTTP_304_NOT_MODIFIED, headers=headers)

    return Response(content=asset.content, media_type=asset.mime, headers=headers)


@router.get("/theme.css")
async def get_branding_theme_css(db: Session = Depends(get_db)):
    """CSS de override do SQLAdmin gerado a partir das cores configuradas."""
    css = BrandingService.build_admin_css(BrandingService.get_settings(db))
    return Response(
        content=css,
        media_type="text/css",
        headers={"Cache-Control": "no-cache"},
    )
