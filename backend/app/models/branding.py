from sqlalchemy import (
    Column,
    DateTime,
    Integer,
    LargeBinary,
    String,
)
from sqlalchemy.orm import deferred
from sqlalchemy.sql import func

from config.database import Base


class BrandSettings(Base):
    """Configuração de marca (singleton — no máximo uma linha)."""

    __tablename__ = "brand_settings"

    id = Column(Integer, primary_key=True, index=True)
    app_name = Column(String(120), nullable=True)
    primary_color = Column(String(7), nullable=True)
    secondary_color = Column(String(7), nullable=True)
    # Escala de exibição dos logos em percentagem (50–200); None = 100%
    logo_scale = Column(Integer, nullable=True)
    created_at = Column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    def __str__(self):
        return f"BrandSettings(id={self.id}, app_name={self.app_name})"


class BrandAsset(Base):
    """Imagem de marca carregada pelo admin (logo_light, logo_dark, icon, favicon)."""

    __tablename__ = "brand_assets"

    id = Column(Integer, primary_key=True, index=True)
    kind = Column(String(32), unique=True, index=True, nullable=False)
    # deferred: os bytes só são carregados quando acedidos explicitamente
    content = deferred(Column(LargeBinary, nullable=False))
    mime = Column(String(64), nullable=False)
    size = Column(Integer, nullable=False)
    updated_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    def __str__(self):
        return f"BrandAsset(kind={self.kind}, mime={self.mime}, size={self.size})"
