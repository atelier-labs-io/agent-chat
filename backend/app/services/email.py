"""
Serviço de envio de emails via SMTP (smtplib)
"""

import logging
import os
import smtplib
from email.message import EmailMessage

logger = logging.getLogger(__name__)

FOOTER = (
    "\n\n--\n"
    "Este email foi enviado automaticamente pelo sistema Agent Chat.\n"
)


def _send_email(to: str, subject: str, text_body: str) -> bool:
    """Envia um email em texto corrido (plain text) via SMTP."""
    smtp_host = os.getenv("SMTP_HOST", "smtp-mail.outlook.com")
    smtp_port = int(os.getenv("SMTP_PORT", "587"))
    smtp_user = os.getenv("SMTP_USER", "")
    smtp_password = os.getenv("SMTP_PASSWORD", "")
    use_tls = os.getenv("SMTP_USE_TLS", "true").lower() == "true"

    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = smtp_user
    msg["To"] = to
    msg.set_content(text_body, subtype="plain", charset="utf-8")

    try:
        with smtplib.SMTP(smtp_host, smtp_port) as server:
            if use_tls:
                server.starttls()
            server.login(smtp_user, smtp_password)
            server.send_message(msg)
        return True
    except Exception as e:
        logger.error(f"[EmailService] Erro SMTP ao enviar email para {to}: {e}")
        return False


class EmailService:
    """Serviço para envio de emails"""

    @staticmethod
    async def send_password_email(email: str, first_name: str, password: str) -> bool:
        """
        Envia email com a nova senha temporária
        """
        frontend_url = os.getenv("FRONTEND_URL", "http://localhost:5173")

        text_body = (
            f"Olá {first_name},\n\n"
            "Uma nova senha de acesso foi gerada para sua conta no sistema Agent Chat.\n\n"
            f"Sua nova senha temporária é: {password}\n\n"
            "Importante: por motivos de segurança, você precisará alterar esta senha "
            "no seu primeiro login.\n\n"
            "Para acessar o sistema, use o seguinte link:\n"
            f"{frontend_url}\n\n"
            "Se você não solicitou esta alteração, entre em contato com o administrador."
            f"{FOOTER}"
        )

        try:
            result = _send_email(email, "Nova senha de acesso - Agent Chat", text_body)
            if result:
                logger.info(f"[EmailService] Email de senha enviado para {email}")
            return result
        except Exception as e:
            logger.error(f"[EmailService] Erro ao enviar email para {email}: {e}")
            return False

    @staticmethod
    async def send_activation_email(
        email: str, first_name: str, activation_link: str
    ) -> bool:
        """
        Envia email de ativação de conta
        """
        text_body = (
            f"Olá {first_name},\n\n"
            "Bem-vindo ao sistema Agent Chat!\n\n"
            "Uma conta foi criada para você. Para definir sua senha, "
            "acesse o seguinte link:\n"
            f"{activation_link}\n\n"
            "O link de ativação é válido por 48 horas. Após esse período, "
            "será necessário solicitar um novo link.\n\n"
            "Se você não solicitou esta conta, ignore este email."
            f"{FOOTER}"
        )

        try:
            result = _send_email(email, "Ativação de Conta - Agent Chat", text_body)
            if result:
                logger.info(f"[EmailService] Email de ativação enviado para {email}")
            return result
        except Exception as e:
            logger.error(f"[EmailService] Erro ao enviar email para {email}: {e}")
            return False

    @staticmethod
    async def send_recovery_email(
        email: str, first_name: str, recovery_link: str
    ) -> bool:
        """
        Envia email de recuperação de senha
        """
        text_body = (
            f"Olá {first_name},\n\n"
            "Recebemos uma solicitação para recuperar sua senha no sistema Agent Chat.\n\n"
            "Para definir uma nova senha, acesse o seguinte link:\n"
            f"{recovery_link}\n\n"
            "O link de recuperação é válido por 48 horas. Após esse período, "
            "será necessário solicitar um novo link.\n\n"
            "Se você não solicitou esta recuperação, ignore este email."
            f"{FOOTER}"
        )

        try:
            result = _send_email(
                email, "Recuperação de Senha - Agent Chat", text_body
            )
            if result:
                logger.info(f"[EmailService] Email de recuperação enviado para {email}")
            return result
        except Exception as e:
            logger.error(f"[EmailService] Erro ao enviar email para {email}: {e}")
            return False
