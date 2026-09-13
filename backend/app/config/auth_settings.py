"""
Configurações de autenticação e e-mail da aplicação.
"""

import os

from dotenv import load_dotenv

load_dotenv()


def _get_bool(key: str, default: str = "false") -> bool:
    return os.getenv(key, default).lower() in ("true", "1", "yes")


def _require(key: str) -> str:
    """Retorna o valor da variável de ambiente ou lança erro se não estiver definida."""
    value = os.getenv(key)
    if not value:
        raise RuntimeError(
            f"Variável de ambiente obrigatória '{key}' não está definida. "
            f"Verifique o arquivo .env ou as variáveis de ambiente do sistema."
        )
    return value


EMAIL_ENABLED: bool = _get_bool("EMAIL_ENABLED", "false")

FRONTEND_URL_EMAIL: str | None = None
if EMAIL_ENABLED:
    FRONTEND_URL_EMAIL = _require("FRONTEND_URL_EMAIL")

EMAIL_LOGO_URL: str = os.getenv("EMAIL_LOGO_URL", "")
