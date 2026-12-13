"""
Serviço de envio de emails via SMTP (smtplib)
"""

import logging
import os
import smtplib
from email.headerregistry import Address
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
    from_email = os.getenv("SMTP_FROM_EMAIL", "") or smtp_user
    from_name = os.getenv("SMTP_FROM_NAME", "")

    msg = EmailMessage()
    msg["Subject"] = subject
    if from_name:
        username, _, domain = from_email.partition("@")
        msg["From"] = Address(from_name, username, domain)
    else:
        msg["From"] = from_email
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
            "Foi gerada uma nova senha de acesso para a sua conta no sistema Agent Chat.\n\n"
            f"A sua nova senha temporária é: {password}\n\n"
            "Importante: por razões de segurança, será solicitado que altere esta senha "
            "no seu primeiro login.\n\n"
            "Para aceder ao sistema, utilize o seguinte link:\n"
            f"{frontend_url}\n\n"
            "Se não solicitou esta alteração, por favor contacte o administrador."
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
            "Foi criada uma conta para si. Para definir a sua palavra-passe, "
            "aceda ao seguinte link:\n"
            f"{activation_link}\n\n"
            "O link de ativação é válido por 48 horas. Após esse período, "
            "será necessário solicitar um novo link.\n\n"
            "Se não solicitou esta conta, por favor ignore este email."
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
        Envia email de recuperação de palavra-passe
        """
        text_body = (
            f"Olá {first_name},\n\n"
            "Recebemos um pedido para recuperar a sua palavra-passe no sistema Agent Chat.\n\n"
            "Para definir uma nova palavra-passe, aceda ao seguinte link:\n"
            f"{recovery_link}\n\n"
            "O link de recuperação é válido por 48 horas. Após esse período, "
            "será necessário solicitar um novo link.\n\n"
            "Se não solicitou esta recuperação, por favor ignore este email."
            f"{FOOTER}"
        )

        try:
            result = _send_email(
                email, "Recuperação de Palavra-passe - Agent Chat", text_body
            )
            if result:
                logger.info(f"[EmailService] Email de recuperação enviado para {email}")
            return result
        except Exception as e:
            logger.error(f"[EmailService] Erro ao enviar email para {email}: {e}")
            return False
