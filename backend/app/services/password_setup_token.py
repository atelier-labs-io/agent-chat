import logging
import secrets
from datetime import datetime, timedelta, timezone
from typing import Optional

from config.auth_settings import FRONTEND_URL_EMAIL
from models.password_setup_token import PasswordSetupToken
from sqlalchemy.orm import Session

logger = logging.getLogger(__name__)

SETUP_PASSWORD_PATH = "/setup-password"


class PasswordSetupTokenService:

    @staticmethod
    def build_activation_link(token_str: str) -> str:
        """Constrói o link de ativação/recuperação a partir do token."""
        return f"{FRONTEND_URL_EMAIL}{SETUP_PASSWORD_PATH}?token={token_str}"

    @staticmethod
    def create_token(db: Session, user_id: int) -> PasswordSetupToken:
        """Cria token de ativação, invalidando tokens anteriores do utilizador"""
        # Invalida tokens anteriores
        PasswordSetupTokenService.invalidate_all_for_user(db, user_id)

        token_str = secrets.token_urlsafe(48)
        expires_at = datetime.now(timezone.utc) + timedelta(hours=48)

        token = PasswordSetupToken(
            user_id=user_id,
            token=token_str,
            expires_at=expires_at,
        )
        db.add(token)
        db.commit()
        db.refresh(token)

        return token

    @staticmethod
    def validate_token(db: Session, token_str: str) -> Optional[PasswordSetupToken]:
        """Valida token — não usado e não expirado"""
        token = (
            db.query(PasswordSetupToken)
            .filter(
                PasswordSetupToken.token == token_str,
                PasswordSetupToken.is_used == False,
                PasswordSetupToken.expires_at > datetime.now(timezone.utc),
            )
            .first()
        )
        return token

    @staticmethod
    def invalidate_token(db: Session, token_id: int) -> None:
        """Marca token como usado"""
        token = (
            db.query(PasswordSetupToken)
            .filter(PasswordSetupToken.id == token_id)
            .first()
        )
        if token:
            token.is_used = True
            db.commit()

    @staticmethod
    def invalidate_all_for_user(db: Session, user_id: int) -> None:
        """Invalida todos os tokens ativos do utilizador"""
        db.query(PasswordSetupToken).filter(
            PasswordSetupToken.user_id == user_id,
            PasswordSetupToken.is_used == False,
        ).update({"is_used": True})
        db.commit()
