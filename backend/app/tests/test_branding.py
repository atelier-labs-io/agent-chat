import pytest

from services.branding import MAX_ASSET_BYTES, BrandingService

PNG_BYTES = b"\x89PNG\r\n\x1a\n" + b"\x00" * 32
SVG_BYTES = b'<svg xmlns="http://www.w3.org/2000/svg"></svg>'


# ---------------------------------------------------------------- validações


def test_normalize_hex_aceita_com_e_sem_cardinal():
    assert BrandingService.normalize_hex("#8DC63F") == "#8dc63f"
    assert BrandingService.normalize_hex("8DC63F") == "#8dc63f"
    assert BrandingService.normalize_hex("") is None
    assert BrandingService.normalize_hex(None) is None


def test_normalize_hex_rejeita_invalidos():
    for invalid in ["zzz", "#12345", "#1234567", "rgb(1,2,3)"]:
        with pytest.raises(ValueError):
            BrandingService.normalize_hex(invalid)


def test_upsert_asset_rejeita_mime_nao_suportado(db):
    with pytest.raises(ValueError):
        BrandingService.upsert_asset(db, "icon", PNG_BYTES, "application/pdf")


def test_upsert_asset_rejeita_kind_desconhecido(db):
    with pytest.raises(ValueError):
        BrandingService.upsert_asset(db, "banner", PNG_BYTES, "image/png")


def test_upsert_asset_rejeita_ficheiro_grande(db):
    oversized = PNG_BYTES + b"\x00" * MAX_ASSET_BYTES
    with pytest.raises(ValueError):
        BrandingService.upsert_asset(db, "icon", oversized, "image/png")


def test_upsert_asset_rejeita_magic_bytes_errados(db):
    # PDF renomeado para PNG
    with pytest.raises(ValueError):
        BrandingService.upsert_asset(db, "icon", b"%PDF-1.4 fake", "image/png")


# ------------------------------------------------------------ payload público


def test_branding_vazio_devolve_configured_false(client):
    response = client.get("/api/branding")
    assert response.status_code == 200
    assert response.headers["cache-control"] == "no-store"
    data = response.json()
    assert data["configured"] is False
    assert data["app_name"] is None
    assert data["assets"]["logo_light"] is None
    assert data["assets"]["version"] == 0


def test_branding_configurado_devolve_urls_versionadas(client, db):
    BrandingService.upsert_settings(db, "Nossa Marca", "#0E7C4A", "0A5C37")
    BrandingService.upsert_asset(db, "logo_light", PNG_BYTES, "image/png")

    data = client.get("/api/branding").json()
    assert data["configured"] is True
    assert data["app_name"] == "Nossa Marca"
    assert data["colors"] == {"primary": "#0e7c4a", "secondary": "#0a5c37"}
    assert data["assets"]["logo_light"].startswith("/api/branding/assets/logo_light?v=")
    assert data["assets"]["logo_dark"] is None
    assert data["assets"]["version"] > 0


# ------------------------------------------------------------------- assets


def test_asset_sem_upload_devolve_default_estatico(client):
    for kind in ("logo_light", "logo_dark", "icon", "favicon"):
        response = client.get(f"/api/branding/assets/{kind}")
        assert response.status_code == 200, kind
        assert response.headers["cache-control"] == "no-cache"


def test_asset_kind_desconhecido_devolve_404(client):
    assert client.get("/api/branding/assets/banner").status_code == 404


def test_asset_com_upload_devolve_bytes_e_etag(client, db):
    BrandingService.upsert_asset(db, "icon", SVG_BYTES, "image/svg+xml")

    response = client.get("/api/branding/assets/icon")
    assert response.status_code == 200
    assert response.content == SVG_BYTES
    assert response.headers["content-type"].startswith("image/svg+xml")
    # Sem ?v= (admin: logo_url, favicon, login) é revalidado por ETag para
    # refletir novos uploads sem hard reload
    assert response.headers["cache-control"] == "no-cache"
    # SVG público: nunca executar scripts
    assert "sandbox" in response.headers["content-security-policy"]

    etag = response.headers["etag"]
    not_modified = client.get(
        "/api/branding/assets/icon", headers={"If-None-Match": etag}
    )
    assert not_modified.status_code == 304

    # URL versionada (frontend): cache imutável de longa duração
    versioned = client.get("/api/branding/assets/icon?v=123")
    assert "immutable" in versioned.headers["cache-control"]


def test_logo_scale_valida_e_expoe_no_payload(client, db):
    # Sem configuração → 100%
    assert client.get("/api/branding").json()["logo_scale"] == 100

    BrandingService.upsert_settings(db, None, None, None, logo_scale="150")
    data = client.get("/api/branding").json()
    assert data["logo_scale"] == 150
    assert data["configured"] is True

    # Fora do intervalo ou não-inteiro → erro; vazio → None (=100%)
    with pytest.raises(ValueError):
        BrandingService.normalize_scale("30")
    with pytest.raises(ValueError):
        BrandingService.normalize_scale("abc")
    assert BrandingService.normalize_scale("") is None
    assert BrandingService.normalize_scale(150) == 150


def test_theme_css_reflete_cores(client, db):
    assert client.get("/api/branding/theme.css").text == ""

    BrandingService.upsert_settings(db, None, "#0E7C4A", "#0A5C37")
    css = client.get("/api/branding/theme.css").text
    assert ".btn-primary" in css
    assert "#0e7c4a" in css
    assert "#0a5c37" in css


# --------------------------------------------------------------------- reset


def test_reset_apaga_tudo(client, db):
    BrandingService.upsert_settings(db, "Marca", "#0E7C4A", None)
    BrandingService.upsert_asset(db, "favicon", SVG_BYTES, "image/svg+xml")

    BrandingService.reset(db)

    data = client.get("/api/branding").json()
    assert data["configured"] is False
    assert data["assets"]["favicon"] is None
