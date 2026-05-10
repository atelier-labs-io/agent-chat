from typing import Optional

from sqlalchemy import func
from sqlalchemy.orm import Session

from models.message_feedback import MessageFeedback
from schemas.message_feedback import AGENT_RESPONSE_MAX, MessageFeedbackCreate


class MessageFeedbackService:
    @staticmethod
    def record(
        db: Session, user_id: int, payload: MessageFeedbackCreate
    ) -> MessageFeedback:
        agent_response = payload.agent_response
        if agent_response and len(agent_response) > AGENT_RESPONSE_MAX:
            agent_response = agent_response[:AGENT_RESPONSE_MAX]

        feedback = MessageFeedback(
            user_id=user_id,
            agent_id=payload.agent_id,
            external_session_id=payload.external_session_id,
            message_ref=payload.message_ref,
            action=payload.action,
            user_prompt=payload.user_prompt,
            agent_response=agent_response,
            extra_metadata=payload.metadata,
        )
        db.add(feedback)
        db.commit()
        db.refresh(feedback)
        return feedback

    @staticmethod
    def update_metadata(
        db: Session,
        feedback_id: int,
        user_id: int,
        metadata: Optional[dict],
    ) -> Optional[MessageFeedback]:
        """Atualiza apenas o campo metadata da linha indicada, se pertencer
        ao utilizador autenticado. Faz merge com metadata existente."""
        feedback = (
            db.query(MessageFeedback)
            .filter(
                MessageFeedback.id == feedback_id,
                MessageFeedback.user_id == user_id,
            )
            .first()
        )
        if not feedback:
            return None

        existing = feedback.extra_metadata or {}
        merged = {**existing, **(metadata or {})}
        feedback.extra_metadata = merged or None
        db.commit()
        db.refresh(feedback)
        return feedback

    @staticmethod
    def list_user_session(
        db: Session, user_id: int, session_id: str
    ) -> dict[str, str]:
        """Devolve {message_ref: latest_action} para o utilizador na sessão.
        Apenas thumbs_up / thumbs_down (regenerate não conta como estado UI).
        """
        sub = (
            db.query(
                MessageFeedback.message_ref,
                MessageFeedback.action,
                func.row_number()
                .over(
                    partition_by=MessageFeedback.message_ref,
                    order_by=MessageFeedback.created_at.desc(),
                )
                .label("rn"),
            )
            .filter(
                MessageFeedback.user_id == user_id,
                MessageFeedback.external_session_id == session_id,
                MessageFeedback.action.in_(["thumbs_up", "thumbs_down"]),
            )
            .subquery()
        )
        rows = (
            db.query(sub.c.message_ref, sub.c.action).filter(sub.c.rn == 1).all()
        )
        return {r[0]: r[1] for r in rows}
