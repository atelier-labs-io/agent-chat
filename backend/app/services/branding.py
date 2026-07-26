"""
Serviço de branding dinâmico — settings (nome + cores) e assets (imagens)
persistidos em base de dados, com fallback para os ficheiros estáticos.
"""

import re
from pathlib import Path
from typing import Optional

from sqlalchemy.orm import Session, undefer

from models.branding import BrandAsset, BrandSettings

ASSET_KINDS = ("logo_light", "logo_dark", "icon", "favicon")

ALLOWED_MIMES = {
    "image/png",
    "image/svg+xml",
    "image/jpeg",
    "image/webp",
}

MAX_ASSET_BYTES = 2 * 1024 * 1024  # 2 MB

# Limites da escala de exibição dos logos (percentagem)
LOGO_SCALE_MIN = 50
LOGO_SCALE_MAX = 200

HEX_RE = re.compile(r"^#[0-9a-fA-F]{6}$")

_STATICS_DIR = Path(__file__).resolve().parent.parent / "admin" / "statics"

# Ficheiros servidos quando o kind não tem upload em DB (defaults atuais)
DEFAULT_ASSET_FILES = {
    "logo_light": _STATICS_DIR / "logo-light.png",
    "logo_dark": _STATICS_DIR / "logo-dark.png",
    "icon": _STATICS_DIR / "icon.svg",
    "favicon": _STATICS_DIR / "favicon.svg",
}

_MAGIC_SNIFFERS = {
    "image/png": lambda b: b.startswith(b"\x89PNG\r\n\x1a\n"),
    "image/jpeg": lambda b: b.startswith(b"\xff\xd8\xff"),
    "image/webp": lambda b: b[:4] == b"RIFF" and b[8:12] == b"WEBP",
    "image/svg+xml": lambda b: b"<svg" in b[:4096].lower(),
}


class BrandingService:
    @staticmethod
    def normalize_hex(value: Optional[str]) -> Optional[str]:
        """Normaliza uma cor hex ("#AABBCC" ou "AABBCC") para "#aabbcc".

        Devolve None para valores vazios; levanta ValueError se inválida.
        """
        if value is None:
            return None
        value = value.strip()
        if not value:
            return None
        if not value.startswith("#"):
            value = f"#{value}"
        if not HEX_RE.match(value):
            raise ValueError(f"Cor inválida: {value!r}. Use o formato #RRGGBB.")
        return value.lower()

    @staticmethod
    def normalize_scale(value) -> Optional[int]:
        """Escala dos logos em percentagem (50–200).

        Devolve None para valores vazios (= 100%); levanta ValueError se
        não for inteiro ou estiver fora do intervalo.
        """
        if value is None:
            return None
        value = str(value).strip()
        if not value:
            return None
        try:
            scale = int(value)
        except ValueError as exc:
            raise ValueError(
                f"Tamanho dos logos inválido: {value!r}. Use um número inteiro."
            ) from exc
        if not LOGO_SCALE_MIN <= scale <= LOGO_SCALE_MAX:
            raise ValueError(
                "Tamanho dos logos fora do intervalo "
                f"({LOGO_SCALE_MIN}–{LOGO_SCALE_MAX}%)."
            )
        return scale

    @staticmethod
    def get_settings(db: Session) -> Optional[BrandSettings]:
        return db.query(BrandSettings).first()

    @staticmethod
    def upsert_settings(
        db: Session,
        app_name: Optional[str],
        primary_color: Optional[str],
        secondary_color: Optional[str],
        logo_scale: Optional[str] = None,
    ) -> BrandSettings:
        primary = BrandingService.normalize_hex(primary_color)
        secondary = BrandingService.normalize_hex(secondary_color)
        scale = BrandingService.normalize_scale(logo_scale)
        app_name = (app_name or "").strip()[:120] or None

        settings = db.query(BrandSettings).first()
        if not settings:
            settings = BrandSettings()
            db.add(settings)
        settings.app_name = app_name
        settings.primary_color = primary
        settings.secondary_color = secondary
        settings.logo_scale = scale
        db.commit()
        db.refresh(settings)
        return settings

    @staticmethod
    def upsert_asset(
        db: Session, kind: str, content: bytes, mime: str
    ) -> BrandAsset:
        if kind not in ASSET_KINDS:
            raise ValueError(f"Tipo de imagem desconhecido: {kind!r}.")
        mime = (mime or "").lower().split(";")[0].strip()
        if mime not in ALLOWED_MIMES:
            raise ValueError(
                "Formato não suportado. Use PNG, SVG, JPEG ou WEBP."
            )
        if not content:
            raise ValueError("Ficheiro vazio.")
        if len(content) > MAX_ASSET_BYTES:
            raise ValueError(
                f"Ficheiro demasiado grande (máximo {MAX_ASSET_BYTES // (1024 * 1024)} MB)."
            )
        if not _MAGIC_SNIFFERS[mime](content):
            raise ValueError(
                "O conteúdo do ficheiro não corresponde ao formato declarado."
            )

        asset = db.query(BrandAsset).filter(BrandAsset.kind == kind).first()
        if not asset:
            asset = BrandAsset(kind=kind)
            db.add(asset)
        asset.content = content
        asset.mime = mime
        asset.size = len(content)
        db.commit()
        db.refresh(asset)
        return asset

    @staticmethod
    def get_asset(db: Session, kind: str) -> Optional[BrandAsset]:
        """Devolve o asset com os bytes carregados (coluna deferred)."""
        return (
            db.query(BrandAsset)
            .options(undefer(BrandAsset.content))
            .filter(BrandAsset.kind == kind)
            .first()
        )

    @staticmethod
    def list_asset_meta(db: Session) -> dict[str, BrandAsset]:
        """Metadados (sem bytes) de todos os assets carregados, por kind."""
        return {a.kind: a for a in db.query(BrandAsset).all()}

    @staticmethod
    def reset(db: Session) -> None:
        """Apaga settings e assets — a app volta aos defaults estáticos."""
        db.query(BrandAsset).delete()
        db.query(BrandSettings).delete()
        db.commit()

    @staticmethod
    def build_public_payload(db: Session) -> dict:
        settings = BrandingService.get_settings(db)
        assets = BrandingService.list_asset_meta(db)

        asset_urls: dict[str, Optional[str]] = {}
        versions = []
        for kind in ASSET_KINDS:
            asset = assets.get(kind)
            if asset:
                epoch = int(asset.updated_at.timestamp())
                versions.append(epoch)
                asset_urls[kind] = f"/api/branding/assets/{kind}?v={epoch}"
            else:
                asset_urls[kind] = None

        if settings:
            versions.append(int(settings.updated_at.timestamp()))

        has_settings = bool(
            settings
            and (
                settings.app_name
                or settings.primary_color
                or settings.secondary_color
                or settings.logo_scale
            )
        )
        configured = has_settings or bool(assets)

        return {
            "configured": configured,
            "app_name": settings.app_name if settings else None,
            "colors": {
                "primary": settings.primary_color if settings else None,
                "secondary": settings.secondary_color if settings else None,
            },
            "logo_scale": (settings.logo_scale if settings else None) or 100,
            "assets": {**asset_urls, "version": max(versions) if versions else 0},
        }

    @staticmethod
    def build_admin_css(settings: Optional[BrandSettings]) -> str:
        """CSS de override do SQLAdmin gerado a partir das cores configuradas."""
        if not settings or not settings.primary_color:
            return ""
        primary = settings.primary_color
        secondary = settings.secondary_color or primary
        return (
            ".btn-primary {"
            f" background-color: {primary} !important;"
            f" border-color: {primary} !important; }}\n"
            ".btn-primary:hover, .btn-primary:focus {"
            f" background-color: {secondary} !important;"
            f" border-color: {secondary} !important; }}\n"
        )
