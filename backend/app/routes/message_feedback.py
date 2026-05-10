"""
Rotas de telemetria de feedback em mensagens AI
"""

import logging

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from config.database import get_db
from models.user import User
from routes.auth import get_current_active_user
from schemas.message_feedback import (
    MessageFeedbackCreate,
    MessageFeedbackResponse,
    MessageFeedbackUpdate,
)
from services.agent import AgentService
from services.message_feedback import MessageFeedbackService

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api", tags=["Message Feedback"])


@router.post(
    "/message-feedback",
    response_model=MessageFeedbackResponse,
    status_code=status.HTTP_201_CREATED,
)
async def record_message_feedback(
    payload: MessageFeedbackCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Regista feedback do utilizador sobre uma mensagem do agente.

    Aceita ações `thumbs_up`, `thumbs_down` ou `regenerate`.
    O texto da resposta do agente é truncado a 4000 caracteres.
    """
    if not AgentService.user_has_agent_access(db, current_user.id, payload.agent_id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Sem acesso ao agente indicado",
        )

    feedback = MessageFeedbackService.record(db, current_user.id, payload)
    return feedback


@router.patch(
    "/message-feedback/{feedback_id}", response_model=MessageFeedbackResponse
)
async def update_message_feedback(
    feedback_id: int,
    payload: MessageFeedbackUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Atualiza o `metadata` de uma linha de feedback existente.
    Apenas o autor (user_id) pode atualizar a sua própria linha."""
    feedback = MessageFeedbackService.update_metadata(
        db, feedback_id, current_user.id, payload.metadata
    )
    if not feedback:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Feedback não encontrado",
        )
    return feedback


@router.get("/message-feedback", response_model=dict[str, str])
async def list_my_feedback_for_session(
    external_session_id: str = Query(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Devolve mapa {message_ref: action} com o último feedback (thumbs)
    deixado pelo utilizador autenticado na sessão indicada."""
    return MessageFeedbackService.list_user_session(
        db, current_user.id, external_session_id
    )
