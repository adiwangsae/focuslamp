from typing import Annotated
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import JSONResponse
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from analytics.behavior import summarize_sessions
from app.config import Settings, get_settings
from app.database import get_db
from app.security import get_current_user
from models.db_models import ChatConversation, ChatMessage, Device, FocusSession, User
from routers.sessions import _to_session_record
from schemas.models import AiChatRequest, AiChatResponse
from services.ai_service import AiProviderError, generate_focusmate_reply
from services.gamification_service import calculate_session_xp, calculate_streak_info, get_level_info

router = APIRouter()


@router.get("/recommendation")
async def get_recommendation(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> dict[str, object]:
    res = await db.execute(select(FocusSession).where(FocusSession.user_id == current_user.id))
    records = [_to_session_record(r) for r in res.scalars().all()]
    # Honest status until an evaluated ML model artifact is trained and verified in Phase 4
    return {
        "available": False,
        "status": "unavailable",
        "reason_en": "ML recommendation model is not yet trained and evaluated for production use.",
        "reason_id": "Model rekomendasi ML belum dilatih dan dievaluasi untuk penggunaan produksi.",
        "sample_count": len(records),
        "recommended_minutes": None,
    }


@router.get("/conversations")
async def list_conversations(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> list[dict[str, object]]:
    conv_res = await db.execute(
        select(ChatConversation)
        .where(ChatConversation.user_id == current_user.id)
        .order_by(ChatConversation.updated_at.desc())
    )
    convs = conv_res.scalars().all()
    out: list[dict[str, object]] = []
    for conv in convs:
        msg_res = await db.execute(
            select(ChatMessage)
            .where(ChatMessage.conversation_id == conv.id, ChatMessage.user_id == current_user.id)
            .order_by(ChatMessage.created_at.asc())
        )
        out.append(
            {
                "id": conv.id,
                "title": conv.title,
                "created_at": conv.created_at.isoformat(),
                "updated_at": conv.updated_at.isoformat(),
                "messages": [
                    {
                        "id": m.id,
                        "role": m.role,
                        "content": m.content,
                        "status": m.status,
                        "error_code": m.error_code,
                        "created_at": m.created_at.isoformat(),
                    }
                    for m in msg_res.scalars().all()
                ],
            }
        )
    return out


@router.post("/chat", response_model=AiChatResponse)
async def chat_endpoint(
    payload: AiChatRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> AiChatResponse | JSONResponse:
    conv_id = payload.conversation_id
    conv: ChatConversation | None = None
    if conv_id:
        conv_res = await db.execute(
            select(ChatConversation).where(
                ChatConversation.id == conv_id,
                ChatConversation.user_id == current_user.id,
            )
        )
        conv = conv_res.scalar_one_or_none()
        if conv is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found.")
    else:
        title = payload.message.strip()[:42]
        conv = ChatConversation(user_id=current_user.id, title=title or "New conversation")
        db.add(conv)
        await db.flush()

    history_res = await db.execute(
        select(ChatMessage)
        .where(
            ChatMessage.conversation_id == conv.id,
            ChatMessage.user_id == current_user.id,
            ChatMessage.status == "sent",
        )
        .order_by(ChatMessage.created_at.asc())
    )
    history = [(m.role, m.content) for m in history_res.scalars().all()]

    user_msg = ChatMessage(
        conversation_id=conv.id,
        user_id=current_user.id,
        role="user",
        content=payload.message.strip(),
        status="sent",
    )
    db.add(user_msg)
    await db.flush()

    sess_res = await db.execute(select(FocusSession).where(FocusSession.user_id == current_user.id))
    records = [_to_session_record(r) for r in sess_res.scalars().all()]
    summary = summarize_sessions(records)
    total_xp = sum(calculate_session_xp(r.actual_focus_seconds, r.status) for r in records)
    lvl = get_level_info(total_xp)
    streak = calculate_streak_info(records)

    dev_res = await db.execute(select(Device).where(Device.user_id == current_user.id))
    devices = dev_res.scalars().all()
    any_connected = any(d.connected for d in devices)

    context_summary = "\n".join(
        [
            f"User first name: {current_user.name.split()[0] if current_user.name.split() else 'Student'}",
            f"Recorded sessions: {summary.total_sessions} total ({summary.completed_sessions} completed, completion rate {summary.completion_rate}%)",
            f"Total focus time: {summary.total_focus_minutes} minutes (average block {summary.average_session_minutes} min)",
            f"Streak: {streak.current_streak} day(s) current, {streak.longest_streak} day(s) longest, monthly recoveries remaining: {streak.recoveries_remaining}/3",
            f"Gamification: Level {lvl.level}, {total_xp} XP",
            f"Device FL-01: {'Connected' if any_connected else 'No device connected (Software Study Timer mode)'}",
        ]
    )

    try:
        reply_text, model_name = await generate_focusmate_reply(
            settings=settings,
            message=payload.message,
            language=payload.language,
            history=history,
            context_summary=context_summary,
        )
    except AiProviderError as exc:
        err_msg = ChatMessage(
            conversation_id=conv.id,
            user_id=current_user.id,
            role="assistant",
            content=exc.message,
            status="error",
            error_code=exc.code,
        )
        db.add(err_msg)
        await db.commit()
        return JSONResponse(
            status_code=exc.status_code,
            content={"ok": False, "code": exc.code, "error": exc.message, "conversation_id": conv.id},
        )

    ai_msg = ChatMessage(
        conversation_id=conv.id,
        user_id=current_user.id,
        role="assistant",
        content=reply_text,
        status="sent",
    )
    db.add(ai_msg)
    await db.commit()

    return AiChatResponse(
        ok=True,
        conversation_id=conv.id,
        message_id=ai_msg.id,
        reply=reply_text,
        model=model_name,
    )
