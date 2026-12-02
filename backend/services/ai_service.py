import asyncio
import logging
from typing import Sequence
from app.config import Settings

logger = logging.getLogger("focuslamp.ai")


class AiProviderError(Exception):
    def __init__(self, status_code: int, code: str, message: str) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.code = code
        self.message = message


def build_system_instruction(language: str, context_summary: str) -> str:
    lang_rule = (
        "Respond exclusively in natural, warm, professional Indonesian (Bahasa Indonesia)."
        if language == "id"
        else "Respond exclusively in clear, warm, professional English."
    )
    return "\n".join(
        [
            "You are FocusMate AI, the study habit assistant inside FocusLamp.",
            lang_rule,
            "Tone: warm, empathetic, informative, calm, encouraging, and concise (2-4 short paragraphs max). Never childish or robotic.",
            "Strict truthfulness rules:",
            "- Base any user-specific remarks ONLY on the verified context summary below. Never invent statistics, sensor readings, model accuracies, or external citations.",
            "- Physical sensors (desk proximity & phone dock) measure physical presence and phone placement—never claim they directly measure mental or cognitive attention.",
            "- If totalSessions < 3, explicitly note that personalized behavioral patterns need at least 3 logged sessions before making strong habit inferences, while still answering general study questions helpfully.",
            "- When no physical device is connected, do not fabricate sensor readings, ambient light levels, dock telemetry, or ML classification results.",
            "",
            "Verified user & device context summary:",
            context_summary,
        ]
    )


async def generate_focusmate_reply(
    *,
    settings: Settings,
    message: str,
    language: str,
    history: Sequence[tuple[str, str]],
    context_summary: str,
) -> tuple[str, str]:
    api_key = settings.gemini_api_key.strip()
    if not api_key or api_key == "MY_GEMINI_API_KEY":
        raise AiProviderError(
            status_code=503,
            code="AI_UNAVAILABLE",
            message=(
                "Layanan AI sedang tidak tersedia sementara."
                if language == "id"
                else "AI service temporarily unavailable."
            ),
        )

    try:
        from google import genai
        from google.genai import types
    except ImportError as exc:
        logger.error("google-genai package is not installed: %s", exc)
        raise AiProviderError(
            status_code=503,
            code="AI_UNAVAILABLE",
            message="AI provider SDK not installed.",
        ) from exc

    contents: list[types.Content] = []
    for role, text in history[-8:]:
        clean = text.strip()
        if not clean:
            continue
        mapped_role = "model" if role == "assistant" else "user"
        if not contents and mapped_role != "user":
            continue
        if contents and contents[-1].role == mapped_role:
            contents[-1].parts.append(types.Part.from_text(text=clean))
        else:
            contents.append(types.Content(role=mapped_role, parts=[types.Part.from_text(text=clean)]))

    if contents and contents[-1].role == "user":
        contents.pop()
    contents.append(types.Content(role="user", parts=[types.Part.from_text(text=message.strip())]))

    client = genai.Client(api_key=api_key)
    sys_instruction = build_system_instruction(language, context_summary)

    def _call_sync() -> str:
        resp = client.models.generate_content(
            model=settings.gemini_model,
            contents=contents,
            config=types.GenerateContentConfig(
                system_instruction=sys_instruction,
            ),
        )
        return (resp.text or "").strip()

    try:
        reply_text = await asyncio.wait_for(asyncio.to_thread(_call_sync), timeout=25.0)
    except asyncio.TimeoutError as exc:
        raise AiProviderError(
            status_code=504,
            code="AI_TIMEOUT",
            message="AI service request timed out." if language == "en" else "Permintaan AI melebihi batas waktu.",
        ) from exc
    except Exception as exc:
        msg = str(exc)
        upper = msg.upper()
        status_code = getattr(exc, "status_code", None) or getattr(exc, "code", None)
        logger.warning("Gemini API error (status=%s): %s", status_code, msg)

        if status_code in (401, 403) or "401" in msg or "403" in msg or "API_KEY_INVALID" in upper or "PERMISSION_DENIED" in upper:
            raise AiProviderError(
                status_code=401,
                code="AI_AUTH_ERROR",
                message=(
                    "Autentikasi layanan AI gagal. Periksa validitas kunci API pada server."
                    if language == "id"
                    else "AI service authentication failed. Please check the server API key."
                ),
            ) from exc

        if status_code == 404 or "404" in msg or "NOT_FOUND" in upper:
            raise AiProviderError(
                status_code=404,
                code="AI_MODEL_NOT_FOUND",
                message=(
                    "Model AI yang dikonfigurasi tidak ditemukan atau tidak tersedia."
                    if language == "id"
                    else "The configured AI model was not found or is unavailable."
                ),
            ) from exc

        if status_code == 429 or "429" in msg or "RESOURCE_EXHAUSTED" in upper or "QUOTA" in upper:
            raise AiProviderError(
                status_code=429,
                code="AI_RATE_LIMITED",
                message=(
                    "Batas permintaan atau kuota AI tercapai. Coba lagi beberapa saat."
                    if language == "id"
                    else "AI request rate limit or quota reached. Please try again shortly."
                ),
            ) from exc

        raise AiProviderError(
            status_code=503,
            code="AI_UNAVAILABLE",
            message=(
                "Layanan AI mengalami gangguan sementara. Silakan coba lagi."
                if language == "id"
                else "AI service is temporarily unavailable. Please try again."
            ),
        ) from exc

    if not reply_text:
        raise AiProviderError(
            status_code=502,
            code="AI_EMPTY_RESPONSE",
            message="AI service returned an empty response.",
        )

    return reply_text, settings.gemini_model
