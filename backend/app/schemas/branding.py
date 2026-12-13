from typing import Optional

from pydantic import BaseModel


class BrandingColors(BaseModel):
    primary: Optional[str] = None
    secondary: Optional[str] = None


class BrandingAssets(BaseModel):
    logo_light: Optional[str] = None
    logo_dark: Optional[str] = None
    icon: Optional[str] = None
    favicon: Optional[str] = None
    version: int = 0


class BrandingPublicResponse(BaseModel):
    configured: bool
    app_name: Optional[str] = None
    colors: BrandingColors
    logo_scale: int = 100
    assets: BrandingAssets
