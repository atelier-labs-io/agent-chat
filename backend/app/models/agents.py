from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    ForeignKey,
    Integer,
    String,
    UniqueConstraint,
    select,
)
from sqlalchemy.orm import column_property, relationship
from sqlalchemy.sql import func

from config.database import Base


class Agent(Base):
    __tablename__ = "agents"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), nullable=False)
    api_url = Column(String(1024), nullable=False)
    api_token = Column(String(1024), nullable=False)
    app_name = Column(String(255), nullable=True)
    description = Column(String(1024), nullable=True)
    default_timeout = Column(Integer, default=120)
    max_retries = Column(Integer, default=3)
    is_active = Column(Boolean, default=True, index=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    user_agents = relationship("UserAgent", back_populates="agent")
    groups = relationship("Group", secondary="agent_groups", back_populates="agents")

    def __str__(self):
        return self.name


class UserAgent(Base):
    __tablename__ = "user_agents"
    __table_args__ = (UniqueConstraint("user_id", "agent_id", name="uix_user_agent"),)

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    agent_id = Column(
        Integer, ForeignKey("agents.id", ondelete="CASCADE"), nullable=False
    )
    is_default = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    user = relationship("User", back_populates="user_agents")
    agent = relationship("Agent", back_populates="user_agents", lazy="joined")

    def __str__(self):
        return f"User {self.user_id} - Agent {self.agent_id}"


from models.user import User  # noqa: E402

UserAgent.user_name = column_property(
    select(User.email).where(User.id == UserAgent.user_id).correlate(UserAgent).scalar_subquery()
)
UserAgent.agent_name = column_property(
    select(Agent.name).where(Agent.id == UserAgent.agent_id).correlate(UserAgent).scalar_subquery()
)


class AgentSuggestion(Base):
    __tablename__ = "agent_suggestions"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), nullable=False)
    agent_id = Column(
        Integer, ForeignKey("agents.id", ondelete="CASCADE"), nullable=True
    )
    description = Column(String(1024), nullable=True)
    is_active = Column(Boolean, default=True, index=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    agent = relationship("Agent", lazy="joined")
