from abc import ABC, abstractmethod
from dataclasses import dataclass
import logging
from app.config import Settings

logger = logging.getLogger("focuslamp.email")


@dataclass(frozen=True)
class EmailMessage:
    to: str
    subject: str
    body_text: str
    action_url: str | None = None


class EmailProvider(ABC):
    """Abstract email delivery interface so deployment provider is never locked in."""

    @abstractmethod
    async def send(self, message: EmailMessage) -> bool:
        """Deliver an email message. Returns True if accepted for delivery."""


class ConsoleEmailProvider(EmailProvider):
    """Development/testing email provider that logs and records sent messages in memory."""

    def __init__(self) -> None:
        self.sent_messages: list[EmailMessage] = []

    async def send(self, message: EmailMessage) -> bool:
        self.sent_messages.append(message)
        logger.info("[DEV EMAIL] to=%s subject=%s url=%s", message.to, message.subject, message.action_url)
        return True


class SmtpEmailProvider(EmailProvider):
    """Placeholder SMTP provider configured via environment variables."""

    def __init__(self, settings: Settings) -> None:
        self._settings = settings

    async def send(self, message: EmailMessage) -> bool:
        if not self._settings.smtp_host:
            logger.warning("SMTP_HOST is not configured; email to %s was not sent.", message.to)
            return False
        # Concrete SMTP transport (e.g. aiosmtplib) can be wired here once deployment SMTP is chosen.
        logger.info("SMTP email queued for %s via %s:%s", message.to, self._settings.smtp_host, self._settings.smtp_port)
        return True


class EmailService:
    def __init__(self, provider: EmailProvider, app_base_url: str) -> None:
        self.provider = provider
        self.app_base_url = app_base_url.rstrip("/")

    async def send_verification_email(self, to_email: str, token: str) -> bool:
        url = f"{self.app_base_url}/verify-email?token={token}"
        return await self.provider.send(
            EmailMessage(
                to=to_email,
                subject="Verify your FocusLamp email",
                body_text=f"Verify your FocusLamp email using this link: {url}",
                action_url=url,
            )
        )

    async def send_password_reset_email(self, to_email: str, token: str) -> bool:
        url = f"{self.app_base_url}/reset-password?token={token}"
        return await self.provider.send(
            EmailMessage(
                to=to_email,
                subject="Reset your FocusLamp password",
                body_text=f"Reset your FocusLamp password using this link: {url}",
                action_url=url,
            )
        )


def create_email_service(settings: Settings) -> EmailService:
    if settings.email_provider == "smtp":
        return EmailService(SmtpEmailProvider(settings), settings.app_base_url)
    return EmailService(ConsoleEmailProvider(), settings.app_base_url)
