from sqlalchemy import (
    Column,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from config.database import Base


class MessageFeedback(Base):
    __tablename__ = "message_feedback"
    __table_args__ = (
        Index("ix_message_feedback_user_action", "user_id", "action"),
        Index("ix_message_feedback_agent_action", "agent_id", "action"),
        Index("ix_message_feedback_session", "external_session_id"),
    )

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    agent_id = Column(
        Integer, ForeignKey("agents.id", ondelete="CASCADE"), nullable=False
    )
    external_session_id = Column(String(255), nullable=False)
    message_ref = Column(String(255), nullable=False)
    action = Column(String(32), nullable=False)
    user_prompt = Column(Text, nullable=True)
    agent_response = Column(Text, nullable=True)
    extra_metadata = Column("metadata", JSONB, nullable=True)
    created_at = Column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    user = relationship("User")
    agent = relationship("Agent")

    def __str__(self):
        return f"MessageFeedback(id={self.id}, action={self.action})"
